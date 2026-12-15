package com.tokyo.onlineshop.paymentservices.service;

import com.tokyo.common.enums.DeliveryMethod;
import com.tokyo.common.event.TransactionCreatedEvent;
import com.tokyo.common.exception.BadRequestException;
import com.tokyo.common.exception.ForbiddenException;
import com.tokyo.common.exception.NotFoundException;
import com.tokyo.onlineshop.paymentservices.config.PaymentProperties;
import com.tokyo.onlineshop.paymentservices.controller.PaymentController;
import com.tokyo.onlineshop.paymentservices.dto.PaymentResponseDto;
import com.tokyo.onlineshop.paymentservices.entity.Payment;
import com.tokyo.onlineshop.paymentservices.enums.PaymentMethod;
import com.tokyo.onlineshop.paymentservices.enums.PaymentStatus;
import com.tokyo.onlineshop.paymentservices.repository.PaymentRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.mock.web.MockMultipartHttpServletRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceImpTest {

    @Mock
    private PaymentRepository repository;

    @Mock
    private ApplicationEventPublisher events;

    @TempDir
    private Path uploadDir;

    private PaymentProperties properties;
    private PaymentServiceImp service;
    private Payment payment;

    @BeforeEach
    void setUp() {
        properties = new PaymentProperties();
        properties.setProofUploadDir(uploadDir.toString());
        service = new PaymentServiceImp(repository, properties, events, new PaymentProofStorageService(properties));
        payment = Payment.builder()
                .id(UUID.randomUUID())
                .userId(UUID.randomUUID())
                .status(PaymentStatus.WAITING_PAYMENT)
                .expiresAt(LocalDateTime.now().plusMinutes(30))
                .build();
        authenticate(payment.getUserId().toString(), "ROLE_USER");
    }

    @AfterEach
    void clearAuthentication() {
        SecurityContextHolder.clearContext();
    }

    private void authenticate(String user, String role) {
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(user, null,
                        List.of(new SimpleGrantedAuthority(role))));
    }

    private void findPayment() {
        when(repository.findByIdForUpdate(payment.getId())).thenReturn(Optional.of(payment));
    }

    private MockMultipartFile file(String type, String bytes) {
        return new MockMultipartFile("file", "../../original", type, HexFormat.of().parseHex(bytes));
    }

    @ParameterizedTest
    @CsvSource({"image/png,89504e470d0a1a0a,png", "image/jpeg,ffd8ff,jpg",
            "image/jpg,ffd8ff,jpg", "image/webp,524946460000000057454250,webp"})
    void acceptsOneImageAndServesIt(String type, String bytes, String ext) throws Exception {
        findPayment();
        MockMultipartFile photo = file(type, bytes);
        PaymentResponseDto response = (PaymentResponseDto) service.uploadTransferProof(payment.getId(), photo).data();

        assertTrue(payment.getProofImagePath().startsWith("proof-" + payment.getId() + "-"));
        assertTrue(payment.getProofImagePath().endsWith("." + ext));
        assertEquals(photo.getSize(), payment.getProofFileSize());
        assertNotNull(response.getProofUploadedAt());
        assertEquals("/tokyo/gropup/payment/" + payment.getId() + "/proof", response.getProofImageUrl());
        verify(repository).save(payment);
        var proof = service.getTransferProof(payment.getId());
        assertEquals(payment.getProofContentType(), proof.getHeaders().getContentType().toString());
        try (var stream = proof.getBody().getInputStream()) {
            assertArrayEquals(photo.getBytes(), stream.readAllBytes());
        }
    }

    @Test
    void rejectsMoreThanTwoMegabytes() {
        findPayment();
        MockMultipartFile photo = new MockMultipartFile(
                "file", "proof.png", "image/png", new byte[2_097_153]);
        assertThrows(BadRequestException.class, () -> service.uploadTransferProof(payment.getId(), photo));
        verify(repository, never()).save(any());
    }

    @ParameterizedTest
    @CsvSource({"text/plain,89504e470d0a1a0a", "image/png,ffd8ff", "image/jpeg,abcd",
            "image/webp,524946460000000000000000"})
    void rejectsNonImageTypesAndSpoofedSignatures(String type, String bytes) {
        findPayment();
        assertThrows(BadRequestException.class,
                () -> service.uploadTransferProof(payment.getId(), file(type, bytes)));
        verify(repository, never()).save(any());
    }

    @Test
    void rejectsMultiplePartsAcrossDifferentNames() {
        var request = new MockMultipartHttpServletRequest();
        request.addFile(file("image/jpeg", "ffd8ff"));
        request.addFile(new MockMultipartFile("other", "second.jpg", "image/jpeg", new byte[0]));

        BadRequestException error = assertThrows(BadRequestException.class,
                () -> new PaymentController(service).uploadProof(payment.getId(), request));
        assertEquals("Only one transfer proof photo is allowed", error.getMessage());
        verifyNoInteractions(repository);
    }

    @Test
    void acceptsSingleProofAliasAndRejectsEmptyFile() {
        findPayment();
        var controller = new PaymentController(service);
        var request = new MockMultipartHttpServletRequest();
        request.addFile(new MockMultipartFile("proof", "proof.jpg", "image/jpeg", new byte[0]));
        assertThrows(BadRequestException.class, () -> controller.uploadProof(payment.getId(), request));

        var valid = new MockMultipartHttpServletRequest();
        valid.addFile(new MockMultipartFile("proof", "proof.jpg", "image/jpeg", HexFormat.of().parseHex("ffd8ff")));
        assertTrue(controller.uploadProof(payment.getId(), valid).getStatusCode().is2xxSuccessful());
    }

    @Test
    void replacingProofDeletesOldFileAfterCommit() {
        verifyReplacementCleanup(TransactionSynchronization.STATUS_COMMITTED);
    }

    @Test
    void rollingBackReplacementPreservesOldFile() {
        verifyReplacementCleanup(TransactionSynchronization.STATUS_ROLLED_BACK);
    }

    private void verifyReplacementCleanup(int completionStatus) {
        findPayment();
        service.uploadTransferProof(payment.getId(), file("image/png", "89504e470d0a1a0a"));
        Path original = uploadDir.resolve(payment.getProofImagePath());

        TransactionSynchronizationManager.initSynchronization();
        try {
            service.uploadTransferProof(payment.getId(), file("image/jpeg", "ffd8ff"));
            Path replacement = uploadDir.resolve(payment.getProofImagePath());
            assertNotEquals(original, replacement);
            assertTrue(Files.exists(original));
            assertTrue(Files.exists(replacement));
            for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) {
                sync.afterCompletion(completionStatus);
            }
            boolean committed = completionStatus == TransactionSynchronization.STATUS_COMMITTED;
            assertEquals(!committed, Files.exists(original));
            assertEquals(committed, Files.exists(replacement));
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void readsOnlyForOwnerOrAdminAndUploadsOnlyForOwner() {
        findPayment();
        assertThrows(NotFoundException.class, () -> service.getTransferProof(payment.getId()));
        service.uploadTransferProof(payment.getId(), file("image/jpeg", "ffd8ff"));

        authenticate(UUID.randomUUID().toString(), "ROLE_USER");
        assertThrows(ForbiddenException.class, () -> service.getTransferProof(payment.getId()));
        authenticate("admin@example.test", "ROLE_ADMIN");
        assertNotNull(service.getTransferProof(payment.getId()).getBody());
        assertThrows(ForbiddenException.class,
                () -> service.uploadTransferProof(payment.getId(), file("image/jpeg", "ffd8ff")));
    }

    @Test
    void rejectsUploadsAfterWindowLapses() {
        findPayment();
        payment.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        assertThrows(BadRequestException.class,
                () -> service.uploadTransferProof(payment.getId(), file("image/jpeg", "ffd8ff")));
        assertEquals(PaymentStatus.EXPIRED, payment.getStatus());
        assertNull(payment.getProofImagePath());
    }

    @ParameterizedTest
    @EnumSource(value = PaymentMethod.class, names = {"BANK_TRANSFER", "E_WALLET"})
    void transferMethodsRequireProofToConfirm(PaymentMethod method) {
        findPayment();
        payment.setMethod(method);
        var error = assertThrows(BadRequestException.class, () -> service.confirmPayment(payment.getId(), null));
        assertEquals("Upload transfer proof photo before confirming payment", error.getMessage());

        service.uploadTransferProof(payment.getId(), file("image/jpeg", "ffd8ff"));
        service.confirmPayment(payment.getId(), null);
        assertEquals(PaymentStatus.WAITING_CONFIRMATION, payment.getStatus());
    }

    @ParameterizedTest
    @EnumSource(value = PaymentMethod.class, names = {"QRIS", "COD", "TOKYO_POINT"})
    void otherMethodsConfirmWithoutProof(PaymentMethod method) {
        findPayment();
        payment.setMethod(method);
        service.confirmPayment(payment.getId(), null);
        assertEquals(PaymentStatus.WAITING_CONFIRMATION, payment.getStatus());
    }

    @ParameterizedTest
    @CsvSource({"true,BNI,true", "false,BNI,false", "true,UNKNOWN,false"})
    void opensWindowWithDeliveryMethodAndOnlyPreselectsAnEnabledChannel(
            boolean enabled, String code, boolean selected) {
        PaymentProperties.Channel channel = new PaymentProperties.Channel();
        channel.setCode("BNI");
        channel.setMethod(PaymentMethod.BANK_TRANSFER);
        channel.setLabel("BNI");
        channel.setAccountNumber("0919 6577 25");
        channel.setEnabled(enabled);
        properties.setChannels(List.of(channel));

        service.openPaymentWindow(new TransactionCreatedEvent(UUID.randomUUID(), "TOKGO-1",
                payment.getUserId(), BigDecimal.TEN, LocalDateTime.now(), DeliveryMethod.LOCAL_DELIVERY, code));

        ArgumentCaptor<Payment> saved = ArgumentCaptor.forClass(Payment.class);
        verify(repository).save(saved.capture());
        assertEquals(DeliveryMethod.LOCAL_DELIVERY, saved.getValue().getDeliveryMethod());
        assertEquals(selected ? PaymentMethod.BANK_TRANSFER : null, saved.getValue().getMethod());
        assertEquals(selected ? "BNI" : null, saved.getValue().getChannelCode());
        assertEquals(selected ? "BNI" : null, saved.getValue().getChannelLabel());
        assertEquals(selected ? "0919 6577 25" : null, saved.getValue().getChannelAccount());
    }
}
