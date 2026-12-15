package com.tokyo.onlineshop.paymentservices.service;

import com.tokyo.common.dto.BaseResponse;
import com.tokyo.common.dto.PagingResponse;
import com.tokyo.common.event.PaymentCompletedEvent;
import com.tokyo.common.event.PaymentOutcome;
import com.tokyo.common.event.TransactionCreatedEvent;
import com.tokyo.common.exception.BadRequestException;
import com.tokyo.common.exception.ForbiddenException;
import com.tokyo.common.exception.NotFoundException;
import com.tokyo.onlineshop.paymentservices.config.PaymentProperties;
import com.tokyo.onlineshop.paymentservices.dto.AdminPaymentListDto;
import com.tokyo.onlineshop.paymentservices.dto.ConfirmPaymentRequest;
import com.tokyo.onlineshop.paymentservices.dto.PaymentChannelDto;
import com.tokyo.onlineshop.paymentservices.dto.PaymentInboxCountDto;
import com.tokyo.onlineshop.paymentservices.dto.PaymentResponseDto;
import com.tokyo.onlineshop.paymentservices.dto.RejectPaymentRequest;
import com.tokyo.onlineshop.paymentservices.entity.Payment;
import com.tokyo.onlineshop.paymentservices.enums.PaymentStatus;
import com.tokyo.onlineshop.paymentservices.repository.PaymentRepository;
import com.tokyo.onlineshop.paymentservices.specification.PaymentSpecification;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentServiceImp implements PaymentService {

    private final PaymentRepository repository;
    private final PaymentProperties properties;
    private final ApplicationEventPublisher eventPublisher;
    private final PaymentProofStorageService proofStorage;

    /* ------------------------------------------------------------------
     * Inbound: a checkout happened
     * ------------------------------------------------------------------ */

    @Transactional
    @Override
    public void openPaymentWindow(TransactionCreatedEvent event) {
        // Kafka delivers at least once, so a replay must not open a second window.
        if (repository.existsByTransactionId(event.transactionId())) {
            log.info("Payment already exists for transaction {}, ignoring duplicate event", event.transactionId());
            return;
        }

        Payment payment = Payment.builder()
                .transactionId(event.transactionId())
                .orderId(event.orderId())
                .userId(event.userId())
                .amount(event.grandTotal())
                .deliveryMethod(event.deliveryMethod())
                .status(PaymentStatus.WAITING_PAYMENT)
                .expiresAt(LocalDateTime.now().plusMinutes(properties.getExpiryMinutes()))
                .build();

        findChannel(event.paymentChannelCode()).ifPresent(channel -> applyChannel(payment, channel));
        repository.save(payment);
        log.info("Opened payment window for order {} (expires {})", payment.getOrderId(), payment.getExpiresAt());
    }

    /* ------------------------------------------------------------------
     * Customer facing
     * ------------------------------------------------------------------ */

    @Override
    public BaseResponse getChannels() {
        return ok(enabledChannels().stream().map(this::toChannelDto).toList(), "Payment channels retrieved successfully");
    }

    @Transactional
    @Override
    public BaseResponse getPaymentByTransaction(UUID transactionId) {
        Payment payment = repository.findByTransactionIdForUpdate(transactionId)
                .orElseThrow(() -> new NotFoundException("No payment found for this transaction"));

        requireOwner(payment);
        lapseIfOverdue(payment);

        return ok(toResponse(payment), "Payment retrieved successfully");
    }

    @Transactional
    @Override
    public BaseResponse selectMethod(UUID paymentId, String channelCode) {
        Payment payment = repository.findByIdForUpdate(paymentId)
                .orElseThrow(() -> new NotFoundException("Payment not found"));

        requireOwner(payment);
        lapseIfOverdue(payment);

        if (payment.getStatus() != PaymentStatus.WAITING_PAYMENT) {
            throw new BadRequestException("This payment can no longer be changed");
        }

        PaymentProperties.Channel channel = findChannel(channelCode)
                .orElseThrow(() -> new BadRequestException("Unknown payment channel: " + channelCode));

        applyChannel(payment, channel);
        repository.save(payment);

        return ok(toResponse(payment), "Payment method selected");
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    @Override
    public BaseResponse uploadTransferProof(UUID paymentId, MultipartFile file) {
        Payment payment = repository.findByIdForUpdate(paymentId)
                .orElseThrow(() -> new NotFoundException("Payment not found"));

        requireOwner(payment, false);
        lapseIfOverdue(payment);
        if (payment.getStatus() != PaymentStatus.WAITING_PAYMENT) {
            throw new BadRequestException("This payment can no longer be changed");
        }

        PaymentProofStorageService.StoredProof proof = proofStorage.store(
                paymentId, file, payment.getProofImagePath());
        payment.setProofImagePath(proof.filename());
        payment.setProofContentType(proof.contentType());
        payment.setProofFileSize(proof.size());
        payment.setProofUploadedAt(LocalDateTime.now());
        repository.save(payment);
        return ok(toResponse(payment), "Transfer proof photo uploaded");
    }

    @Transactional
    @Override
    public ResponseEntity<Resource> getTransferProof(UUID paymentId) {
        Payment payment = repository.findByIdForUpdate(paymentId)
                .orElseThrow(() -> new NotFoundException("Payment not found"));
        requireOwner(payment);

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType(payment.getProofContentType() == null
                        ? MediaType.APPLICATION_OCTET_STREAM_VALUE : payment.getProofContentType()))
                .body(proofStorage.load(payment.getProofImagePath()));
    }

    @Transactional
    @Override
    public BaseResponse confirmPayment(UUID paymentId, ConfirmPaymentRequest request) {
        Payment payment = repository.findByIdForUpdate(paymentId)
                .orElseThrow(() -> new NotFoundException("Payment not found"));

        requireOwner(payment);
        lapseIfOverdue(payment);

        if (payment.getStatus() == PaymentStatus.EXPIRED) {
            throw new BadRequestException("The payment window has closed for this order");
        }
        if (payment.getStatus() != PaymentStatus.WAITING_PAYMENT) {
            throw new BadRequestException("This payment has already been submitted");
        }
        if (payment.getMethod() == null) {
            throw new BadRequestException("Choose a payment method first");
        }

        if (payment.getMethod().requiresTransferProof() && payment.getProofImagePath() == null) {
            throw new BadRequestException("Upload transfer proof photo before confirming payment");
        }

        payment.setStatus(PaymentStatus.WAITING_CONFIRMATION);
        payment.setSubmittedAt(LocalDateTime.now());
        if (request != null) {
            payment.setPayerName(blankToNull(request.getPayerName()));
            payment.setPayerNote(blankToNull(request.getNote()));
        }
        repository.save(payment);

        log.info("Order {} submitted for admin confirmation", payment.getOrderId());
        return ok(toResponse(payment), "Payment submitted. Waiting for admin confirmation.");
    }

    /* ------------------------------------------------------------------
     * Admin facing
     * ------------------------------------------------------------------ */

    @Override
    public BaseResponse getAdminPaymentList(int currentPage, int pageSize, String status, String keyword) {
        // The inbox defaults to what actually needs a decision.
        String effectiveStatus = (status == null || status.isBlank())
                ? PaymentStatus.WAITING_CONFIRMATION.name()
                : status;

        Specification<Payment> spec = Specification.allOf(
                PaymentSpecification.hasStatus(effectiveStatus),
                PaymentSpecification.searchKeyword(keyword)
        );

        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt");
        Page<Payment> page = repository.findAll(spec, PageRequest.of(Math.max(currentPage - 1, 0), pageSize, sort));

        List<AdminPaymentListDto> items = page.getContent().stream()
                .map(this::toAdminDto)
                .toList();

        PagingResponse response = PagingResponse.builder()
                .items(items)
                .currentPage(currentPage)
                .pageSize(pageSize)
                .totalPages(page.getTotalPages())
                .totalItems(page.getTotalElements())
                .build();

        return ok(response, "Payment list retrieved successfully");
    }

    @Override
    public BaseResponse getAdminPaymentDetail(UUID paymentId) {
        Payment payment = repository.findById(paymentId)
                .orElseThrow(() -> new NotFoundException("Payment not found"));
        return ok(toAdminDto(payment), "Payment detail retrieved successfully");
    }

    @Override
    public BaseResponse getAdminPaymentByTransaction(UUID transactionId) {
        Payment payment = repository.findByTransactionId(transactionId)
                .orElseThrow(() -> new NotFoundException("No payment found for this transaction"));
        return ok(toAdminDto(payment), "Payment detail retrieved successfully");
    }

    @Override
    public BaseResponse getInboxCount() {
        PaymentInboxCountDto data = PaymentInboxCountDto.builder()
                .waitingConfirmation(repository.countByStatus(PaymentStatus.WAITING_CONFIRMATION))
                .waitingPayment(repository.countByStatus(PaymentStatus.WAITING_PAYMENT))
                .build();
        return ok(data, "Inbox count retrieved successfully");
    }

    @Transactional
    @Override
    public BaseResponse approvePayment(UUID paymentId) {
        Payment payment = requireReviewable(paymentId);

        payment.setStatus(PaymentStatus.PAID);
        payment.setReviewedAt(LocalDateTime.now());
        payment.setReviewedBy(currentUser());
        repository.save(payment);

        publishOutcome(payment, PaymentOutcome.APPROVED, null);

        log.info("Order {} approved by {}", payment.getOrderId(), payment.getReviewedBy());
        return ok(toAdminDto(payment), "Payment approved");
    }

    @Transactional
    @Override
    public BaseResponse rejectPayment(UUID paymentId, RejectPaymentRequest request) {
        Payment payment = requireReviewable(paymentId);

        String reason = request == null ? null : blankToNull(request.getReason());

        payment.setStatus(PaymentStatus.REJECTED);
        payment.setReviewedAt(LocalDateTime.now());
        payment.setReviewedBy(currentUser());
        payment.setRejectionReason(reason);
        repository.save(payment);

        publishOutcome(payment, PaymentOutcome.REJECTED, reason);

        log.info("Order {} rejected by {}", payment.getOrderId(), payment.getReviewedBy());
        return ok(toAdminDto(payment), "Payment rejected");
    }

    /* ------------------------------------------------------------------
     * Expiry sweep
     * ------------------------------------------------------------------ */

    @Transactional
    @Override
    public int expireOverduePayments() {
        List<Payment> overdue = repository.findAllByStatusAndExpiresAtBefore(
                PaymentStatus.WAITING_PAYMENT, LocalDateTime.now());

        for (Payment payment : overdue) {
            markExpired(payment);
        }

        return overdue.size();
    }

    /* ------------------------------------------------------------------
     * Helpers
     * ------------------------------------------------------------------ */

    private Payment requireReviewable(UUID paymentId) {
        Payment payment = repository.findById(paymentId)
                .orElseThrow(() -> new NotFoundException("Payment not found"));

        if (payment.getStatus() != PaymentStatus.WAITING_CONFIRMATION) {
            throw new BadRequestException("Only payments waiting for confirmation can be reviewed");
        }
        return payment;
    }

    /**
     * Marks a lapsed window expired the moment anyone looks at it, so a customer
     * never sees a live pay-now screen for a window the sweep has not reached yet.
     */
    private void lapseIfOverdue(Payment payment) {
        if (payment.isExpired(LocalDateTime.now())) {
            markExpired(payment);
        }
    }

    private void markExpired(Payment payment) {
        payment.setStatus(PaymentStatus.EXPIRED);
        payment.setReviewedAt(LocalDateTime.now());
        payment.setReviewedBy("SYSTEM");
        payment.setRejectionReason("Payment window expired");
        repository.save(payment);
        publishOutcome(payment, PaymentOutcome.EXPIRED, "Payment window expired");
    }

    private void publishOutcome(Payment payment, PaymentOutcome outcome, String reason) {
        eventPublisher.publishEvent(new PaymentCompletedEvent(
                payment.getId(),
                payment.getTransactionId(),
                payment.getOrderId(),
                payment.getUserId(),
                outcome,
                reason,
                payment.getReviewedBy(),
                LocalDateTime.now()
        ));
    }

    private void requireOwner(Payment payment) {
        requireOwner(payment, true);
    }

    private void requireOwner(Payment payment, boolean allowAdmin) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || authentication.getName() == null) {
            throw new ForbiddenException("Please login first");
        }

        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        if (allowAdmin && isAdmin) {
            return;
        }

        if (!payment.getUserId().toString().equals(authentication.getName())) {
            throw new ForbiddenException("You are not authorized to view this payment");
        }
    }

    private String currentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication == null ? "SYSTEM" : authentication.getName();
    }

    private List<PaymentProperties.Channel> enabledChannels() {
        return properties.getChannels().stream()
                .filter(PaymentProperties.Channel::isEnabled)
                .toList();
    }

    private Optional<PaymentProperties.Channel> findChannel(String code) {
        return enabledChannels().stream()
                .filter(channel -> channel.getCode().equalsIgnoreCase(code))
                .findFirst();
    }

    private void applyChannel(Payment payment, PaymentProperties.Channel channel) {
        payment.setMethod(channel.getMethod());
        payment.setChannelCode(channel.getCode());
        payment.setChannelLabel(channel.getLabel());
        payment.setChannelAccount(channel.getAccountNumber());
    }

    private PaymentChannelDto toChannelDto(PaymentProperties.Channel channel) {
        return PaymentChannelDto.builder()
                .code(channel.getCode())
                .method(channel.getMethod())
                .requiresProof(channel.getMethod().requiresTransferProof())
                .label(channel.getLabel())
                .accountNumber(channel.getAccountNumber())
                .accountName(channel.getAccountName())
                .qrImageUrl(channel.getQrImageUrl())
                .instruction(channel.getInstruction())
                .build();
    }

    private PaymentResponseDto toResponse(Payment payment) {
        PaymentChannelDto selected = findChannel(payment.getChannelCode())
                .map(this::toChannelDto)
                .orElse(null);

        long secondsRemaining = payment.getStatus() == PaymentStatus.WAITING_PAYMENT
                ? Math.max(0, Duration.between(LocalDateTime.now(), payment.getExpiresAt()).getSeconds())
                : 0;

        return PaymentResponseDto.builder()
                .paymentId(payment.getId())
                .transactionId(payment.getTransactionId())
                .orderId(payment.getOrderId())
                .amount(payment.getAmount())
                .status(payment.getStatus())
                .method(payment.getMethod())
                .channelCode(payment.getChannelCode())
                .requiresProof(payment.getMethod() != null && payment.getMethod().requiresTransferProof())
                .deliveryMethod(payment.getDeliveryMethod())
                .proofImageUrl(payment.getProofImagePath() == null ? null
                        : "/tokyo/gropup/payment/" + payment.getId() + "/proof")
                .proofUploadedAt(payment.getProofUploadedAt())
                .expiresAt(payment.getExpiresAt())
                .secondsRemaining(secondsRemaining)
                .submittedAt(payment.getSubmittedAt())
                .reviewedAt(payment.getReviewedAt())
                .rejectionReason(payment.getRejectionReason())
                .payerName(payment.getPayerName())
                .payerNote(payment.getPayerNote())
                .selectedChannel(selected)
                .availableChannels(enabledChannels().stream().map(this::toChannelDto).toList())
                .build();
    }

    private AdminPaymentListDto toAdminDto(Payment payment) {
        return AdminPaymentListDto.builder()
                .paymentId(payment.getId())
                .transactionId(payment.getTransactionId())
                .orderId(payment.getOrderId())
                .amount(payment.getAmount())
                .status(payment.getStatus())
                .method(payment.getMethod())
                .channelLabel(payment.getChannelLabel())
                .deliveryMethod(payment.getDeliveryMethod())
                .proofImageUrl(payment.getProofImagePath() == null ? null
                        : "/tokyo/gropup/ad-min/payment/" + payment.getId() + "/proof")
                .proofUploadedAt(payment.getProofUploadedAt())
                .payerName(payment.getPayerName())
                .payerNote(payment.getPayerNote())
                .submittedAt(payment.getSubmittedAt())
                .expiresAt(payment.getExpiresAt())
                .createdAt(payment.getCreatedAt())
                .reviewedAt(payment.getReviewedAt())
                .reviewedBy(payment.getReviewedBy())
                .rejectionReason(payment.getRejectionReason())
                .build();
    }

    private BaseResponse ok(Object data, String message) {
        return BaseResponse.builder()
                .status(HttpStatus.OK.value())
                .code(HttpStatus.OK)
                .message(message)
                .data(data)
                .build();
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
