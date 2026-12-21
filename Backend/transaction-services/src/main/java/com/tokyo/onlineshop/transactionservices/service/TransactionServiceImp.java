package com.tokyo.onlineshop.transactionservices.service;

import com.tokyo.common.dto.BaseResponse;
import com.tokyo.common.dto.PagingResponse;
import com.tokyo.common.enums.DeliveryMethod;
import com.tokyo.common.event.PaymentCompletedEvent;
import com.tokyo.common.event.TransactionCreatedEvent;
import com.tokyo.common.exception.BadRequestException;
import com.tokyo.common.exception.ForbiddenException;
import com.tokyo.common.exception.NotFoundException;
import com.tokyo.onlineshop.transactionservices.client.CartClient;
import com.tokyo.onlineshop.transactionservices.client.ProductClient;
import com.tokyo.onlineshop.transactionservices.dto.AddTransactionAddressResponseDto;
import com.tokyo.onlineshop.transactionservices.dto.AddTransactionDetailResponseDto;
import com.tokyo.onlineshop.transactionservices.dto.AddTransactionRequest;
import com.tokyo.onlineshop.transactionservices.dto.AddTransactionResponseDto;
import com.tokyo.onlineshop.transactionservices.dto.CartDetailDto;
import com.tokyo.onlineshop.transactionservices.dto.GetTransactionDetailResponseDto;
import com.tokyo.onlineshop.transactionservices.dto.GetTransactionListDto;
import com.tokyo.onlineshop.transactionservices.dto.IncrementSoldRequest;
import com.tokyo.onlineshop.transactionservices.dto.TransactionAddressResponseDto;
import com.tokyo.onlineshop.transactionservices.entity.Transaction;
import com.tokyo.onlineshop.transactionservices.entity.TransactionAddress;
import com.tokyo.onlineshop.transactionservices.enums.TransactionStatus;
import com.tokyo.onlineshop.transactionservices.repository.TransactionRepository;
import com.tokyo.onlineshop.transactionservices.specification.TransactionSpecification;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@RequiredArgsConstructor
@Service
public class TransactionServiceImp implements TransactionService{

    private final TransactionRepository repository;
    private final TransactionDetailService transactionDetailService;
    private final TransactionAddressService transactionAddressService;
    private final CartClient client;
    private final ProductClient productClient;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    @Override
    public BaseResponse createTransaction(AddTransactionRequest request) {
        DeliveryMethod deliveryMethod = request == null || request.getDeliveryMethod() == null
                ? DeliveryMethod.PICKUP : request.getDeliveryMethod();
        UUID addressId = request == null ? null : request.getAddressId();
        String paymentChannelCode = request == null ? null : request.getPaymentChannelCode();
        if (paymentChannelCode != null && paymentChannelCode.length() > 50) {
            throw new BadRequestException("Payment channel code is too long");
        }

        UUID userId = UUID.fromString(SecurityContextHolder.getContext().getAuthentication().getName());
        List<CartDetailDto> checkoutItems = checkoutItems(request == null ? null : request.getCartItems());
        for (CartDetailDto item : checkoutItems) {
            if (repository.consumeCartItem(userId, item.getCartDetailId(), item.getProductId(),
                    item.getProductUnitId(), item.getQuantity(), item.getPrice()) != 1) {
                throw new BadRequestException("Keranjang berubah. Periksa kembali barang pilihan Anda.");
            }
        }
        repository.lockOrderNumber();
        LocalDate date = LocalDate.now();
        Integer lastNumberDailyOrder = repository.findLastDailyTransaction();
        int nextNumber = lastNumberDailyOrder == null ? 1 : lastNumberDailyOrder + 1;


        Transaction transaction = Transaction.builder()
                .orderId(createOrderId(date,nextNumber))
                .userId(userId)
                .dailyTransactionNumber(nextNumber)
                .deliveryMethod(deliveryMethod)
                .paymentChannelCode(paymentChannelCode)
                .status(TransactionStatus.WAITING_PAYMENT)
                .build();

        repository.save(transaction);

        List<AddTransactionDetailResponseDto> transactionDetailList = transactionDetailService.addTransactionDetail(transaction, checkoutItems);
        AddTransactionAddressResponseDto address = transactionAddressService.getUserAddress(
                transaction.getId(), addressId, deliveryMethod.isRequiresAddress());
        Transaction savedTransaction = repository.findById(transaction.getId())
                .orElseThrow(() -> new NotFoundException("Transaction not found"));

        AddTransactionResponseDto data =  AddTransactionResponseDto.builder()
                .transactionId(savedTransaction.getId())
                .orderId(savedTransaction.getOrderId())
                .status(savedTransaction.getStatus())
                .deliveryMethod(savedTransaction.getDeliveryMethod())
                .paymentChannelCode(savedTransaction.getPaymentChannelCode())
                .GrandTotal(savedTransaction.getGrandTotal())
                .userAddress(address)
                .transactionDetail(transactionDetailList)
                .build();

        // Handed to Kafka only after this transaction commits; payment-services
        // picks it up and opens the payment window.
        eventPublisher.publishEvent(new TransactionCreatedEvent(
                savedTransaction.getId(),
                savedTransaction.getOrderId(),
                savedTransaction.getUserId(),
                savedTransaction.getGrandTotal(),
                LocalDateTime.now(),
                savedTransaction.getDeliveryMethod(),
                savedTransaction.getPaymentChannelCode()
        ));

        return BaseResponse.builder()
                .code(HttpStatus.CREATED)
                .status(HttpStatus.CREATED.value())
                .message("Transaction Record saved")
                .data(data)
                .build();
    }

    private List<CartDetailDto> checkoutItems(List<AddTransactionRequest.CartItem> selection) {
        Map<UUID, AddTransactionRequest.CartItem> requested = new HashMap<>();
        if (selection != null) {
            for (AddTransactionRequest.CartItem item : selection) {
                if (item == null || item.cartDetailId() == null || item.quantity() == null || item.price() == null
                        || requested.putIfAbsent(item.cartDetailId(), item) != null) {
                    throw new BadRequestException("Pilihan barang tidak valid.");
                }
            }
        }
        List<CartDetailDto> items = client.getCartDetail(getAuthorizationHeader()).stream()
                .filter(item -> selection == null || requested.containsKey(item.getCartDetailId()))
                .sorted(Comparator.comparing(CartDetailDto::getCartDetailId))
                .toList();
        if (items.isEmpty() || (selection != null && requested.size() != items.size())) {
            throw new BadRequestException("Periksa kembali barang pilihan di keranjang.");
        }
        for (CartDetailDto item : items) {
            if (item.getQuantity() == null || item.getQuantity() < 1 || item.getPrice() == null
                    || item.getProductName() == null || item.getProductUnit() == null) {
                throw new BadRequestException("Periksa kembali barang pilihan di keranjang.");
            }
            AddTransactionRequest.CartItem expected = requested.get(item.getCartDetailId());
            if (expected != null && (!expected.quantity().equals(item.getQuantity())
                    || expected.price().compareTo(item.getPrice()) != 0)) {
                throw new BadRequestException("Harga atau jumlah berubah. Periksa kembali ringkasan pesanan.");
            }
        }
        return items;
    }

    private String createOrderId(LocalDate date, int number){
        String prefix = "TOKGO";
        String dateText = date.format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String sequence = String.format("%05d",number);
        return prefix + "-" + dateText + "-" + sequence;
    }

    private String getAuthorizationHeader() {
        ServletRequestAttributes attributes = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attributes == null) {
            throw new BadRequestException("Authorization header is not available");
        }

        String authorizationHeader = attributes.getRequest().getHeader(HttpHeaders.AUTHORIZATION);
        if (authorizationHeader == null || authorizationHeader.isBlank()) {
            throw new BadRequestException("Authorization header is required");
        }

        return authorizationHeader;
    }

    @Transactional
    @Override
    public BaseResponse getTransactionDetail(UUID transactionId) {
        String userId = SecurityContextHolder.getContext().getAuthentication().getName();
        Transaction transaction = repository.findById(transactionId)
                .orElseThrow(() -> new NotFoundException("Transaction not found"));

        if (!transaction.getUserId().equals(UUID.fromString(userId))) {
            throw new ForbiddenException("You are not authorized to view this transaction");
        }

        TransactionAddress address = transaction.getDeliveryAddress();
        TransactionAddressResponseDto addressDto = null;
        if (address != null) {
            addressDto = TransactionAddressResponseDto.builder()
                    .recipientName(address.getRecipientName())
                    .recipientPhone(address.getRecipientPhone())
                    .addressLine(address.getAddressLine())
                    .city(address.getCity())
                    .province(address.getProvince())
                    .postalCode(address.getPostalCode())
                    .addressLabel(address.getAddressLabel())
                    .deliveryNotes(address.getDeliveryNotes())
                    .build();
        }

        List<AddTransactionDetailResponseDto> items = transaction.getTransactionDetailList().stream()
                .map(detail -> AddTransactionDetailResponseDto.builder()
                        .productName(detail.getProductName())
                        .quantity(detail.getQuantity())
                        .productUnit(detail.getProductUnit())
                        .price(detail.getPrice())
                        .subTotal(detail.getSubtotal())
                        .build()
                ).toList();

        GetTransactionDetailResponseDto data = GetTransactionDetailResponseDto.builder()
                .transactionId(transaction.getId())
                .orderId(transaction.getOrderId())
                .status(transaction.getStatus())
                .deliveryMethod(transaction.getDeliveryMethod())
                .paymentChannelCode(transaction.getPaymentChannelCode())
                .grandTotal(transaction.getGrandTotal())
                .address(addressDto)
                .items(items)
                .build();

        return BaseResponse.builder()
                .status(HttpStatus.OK.value())
                .code(HttpStatus.OK)
                .data(data)
                .message("Transaction detail retrieved successfully")
                .build();
    }

    @Override
    public BaseResponse getTransactionList(int currentPage, int pageSize, String startDate, String endDate) {
        String userId = SecurityContextHolder.getContext().getAuthentication().getName();
        if(userId == null){
            throw new ForbiddenException("Please Login first to see the transaction");
        }

        Sort sort = Sort.by(Sort.Direction.DESC,"createdAt");
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");
        Specification<Transaction> spec = (root, query, cb) -> cb.conjunction();
        spec = spec.and(TransactionSpecification.hasUserId(UUID.fromString(userId)));


        if(startDate != null || endDate != null){
            spec = spec.and(TransactionSpecification.hasDate(LocalDate.parse(startDate,formatter), LocalDate.parse(endDate,formatter)));
        }


        Page<Transaction> transactionList = repository.findAll(spec,PageRequest.of(currentPage - 1,pageSize,sort));
        List<GetTransactionListDto> dtoList = transactionList.getContent().stream()
                .map(t -> GetTransactionListDto.builder()
                        .transactionId(t.getId())
                        .orderId(t.getOrderId())
                        .status(t.getStatus())
                        .deliveryMethod(t.getDeliveryMethod())
                        .grandTotal(t.getGrandTotal())
                        .build()
                ).toList();

        PagingResponse response = PagingResponse.builder()
                .items(dtoList)
                .currentPage(currentPage)
                .pageSize(pageSize)
                .totalPages(transactionList.getTotalPages())
                .totalItems(transactionList.getTotalElements())
                .build();

        return BaseResponse.builder()
                .status(HttpStatus.OK.value())
                .code(HttpStatus.OK)
                .data(response)
                .message("data retrieved successfully")
                .build();
    }

    @Override
    public BaseResponse getAdminTransactionList(int currentPage, int pageSize, String startDate, String endDate, String status, String keyword) {
        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt");
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");
        Specification<Transaction> spec = (root, query, cb) -> cb.conjunction();
        
        if (startDate != null && !startDate.isBlank() || endDate != null && !endDate.isBlank()) {
            LocalDate start = startDate != null && !startDate.isBlank() ? LocalDate.parse(startDate, formatter) : null;
            LocalDate end = endDate != null && !endDate.isBlank() ? LocalDate.parse(endDate, formatter) : null;
            spec = spec.and(TransactionSpecification.hasDate(start, end));
        }

        spec = spec.and(TransactionSpecification.hasStatus(status));
        spec = spec.and(TransactionSpecification.searchKeyword(keyword));

        Page<Transaction> transactionList = repository.findAll(spec, PageRequest.of(currentPage - 1, pageSize, sort));
        
        List<com.tokyo.onlineshop.transactionservices.dto.GetAdminTransactionListDto> dtoList = transactionList.getContent().stream()
                .map(t -> {
                    String customerName = t.getDeliveryAddress() != null ? t.getDeliveryAddress().getRecipientName() : "";
                    String customerPhone = t.getDeliveryAddress() != null ? t.getDeliveryAddress().getRecipientPhone() : "";
                    int itemCount = t.getTransactionDetailList() == null ? 0 : 
                        t.getTransactionDetailList().stream().mapToInt(com.tokyo.onlineshop.transactionservices.entity.TransactionDetail::getQuantity).sum();
                    
                    return com.tokyo.onlineshop.transactionservices.dto.GetAdminTransactionListDto.builder()
                            .transactionId(t.getId())
                            .orderId(t.getOrderId())
                            .status(t.getStatus())
                            .deliveryMethod(t.getDeliveryMethod())
                            .grandTotal(t.getGrandTotal())
                            .customerName(customerName)
                            .customerPhone(customerPhone)
                            .createdAt(t.getCreatedAt())
                            .itemCount(itemCount)
                            .build();
                }).toList();

        PagingResponse response = PagingResponse.builder()
                .items(dtoList)
                .currentPage(currentPage)
                .pageSize(pageSize)
                .totalPages(transactionList.getTotalPages())
                .totalItems(transactionList.getTotalElements())
                .build();

        return BaseResponse.builder()
                .status(HttpStatus.OK.value())
                .code(HttpStatus.OK)
                .data(response)
                .message("Admin transaction list retrieved successfully")
                .build();
    }

    @Transactional
    @Override
    public BaseResponse getAdminTransactionDetail(UUID transactionId) {
        Transaction transaction = repository.findById(transactionId)
                .orElseThrow(() -> new NotFoundException("Transaction not found"));

        TransactionAddress address = transaction.getDeliveryAddress();
        TransactionAddressResponseDto addressDto = null;
        if (address != null) {
            addressDto = TransactionAddressResponseDto.builder()
                    .recipientName(address.getRecipientName())
                    .recipientPhone(address.getRecipientPhone())
                    .addressLine(address.getAddressLine())
                    .city(address.getCity())
                    .province(address.getProvince())
                    .postalCode(address.getPostalCode())
                    .addressLabel(address.getAddressLabel())
                    .deliveryNotes(address.getDeliveryNotes())
                    .build();
        }

        List<AddTransactionDetailResponseDto> items = transaction.getTransactionDetailList().stream()
                .map(detail -> AddTransactionDetailResponseDto.builder()
                        .productName(detail.getProductName())
                        .quantity(detail.getQuantity())
                        .productUnit(detail.getProductUnit())
                        .price(detail.getPrice())
                        .subTotal(detail.getSubtotal())
                        .build()
                ).toList();

        GetTransactionDetailResponseDto data = GetTransactionDetailResponseDto.builder()
                .transactionId(transaction.getId())
                .orderId(transaction.getOrderId())
                .status(transaction.getStatus())
                .deliveryMethod(transaction.getDeliveryMethod())
                .paymentChannelCode(transaction.getPaymentChannelCode())
                .grandTotal(transaction.getGrandTotal())
                .address(addressDto)
                .items(items)
                .build();

        return BaseResponse.builder()
                .status(HttpStatus.OK.value())
                .code(HttpStatus.OK)
                .data(data)
                .message("Admin transaction detail retrieved successfully")
                .build();
    }

    /**
     * Applies the payment decision that arrived over Kafka. Stock is only counted
     * as sold here, once the money has actually been confirmed by an admin.
     */
    @Transactional
    @Override
    public void applyPaymentOutcome(PaymentCompletedEvent event) {
        Transaction transaction = repository.findById(event.transactionId())
                .orElseThrow(() -> new NotFoundException("Transaction not found: " + event.transactionId()));

        if (isFinal(transaction.getStatus())) {
            log.info("Order {} is already {}, ignoring {} event",
                    transaction.getOrderId(), transaction.getStatus(), event.outcome());
            return;
        }

        switch (event.outcome()) {
            case APPROVED -> {
                incrementSoldQuietly(transaction);
                transaction.setStatus(TransactionStatus.SUCCESS);
            }
            case REJECTED -> {
                transaction.setStatus(TransactionStatus.FAILED);
                transaction.setCancelledAt(event.occurredAt());
                transaction.setCancelledBy(event.reviewedBy() == null ? "ADMIN" : event.reviewedBy());
            }
            case EXPIRED -> {
                transaction.setStatus(TransactionStatus.EXPIRED);
                transaction.setCancelledAt(event.occurredAt());
                transaction.setCancelledBy("SYSTEM");
            }
        }

        repository.save(transaction);
        log.info("Order {} moved to {}", transaction.getOrderId(), transaction.getStatus());
    }

    private boolean isFinal(TransactionStatus status) {
        return status == TransactionStatus.SUCCESS
                || status == TransactionStatus.FAILED
                || status == TransactionStatus.EXPIRED;
    }

    /**
     * A failure to bump the sold counter must not leave a paid order stuck in limbo,
     * so it is logged rather than rolled back.
     */
    private void incrementSoldQuietly(Transaction transaction) {
        List<IncrementSoldRequest> soldItems = transaction.getTransactionDetailList().stream()
                .map(detail -> IncrementSoldRequest.builder()
                        .productId(detail.getProductId())
                        .quantity(detail.getQuantity())
                        .build())
                .toList();

        if (soldItems.isEmpty()) {
            log.warn("Order {} has no items to count as sold", transaction.getOrderId());
            return;
        }

        try {
            productClient.incrementTotalSold(soldItems);
        } catch (Exception e) {
            log.error("[ProductClient] failed to increment sold counters for order {}", transaction.getOrderId(), e);
        }
    }
}
