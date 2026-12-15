package com.tokyo.onlineshop.paymentservices.service;

import com.tokyo.common.dto.BaseResponse;
import com.tokyo.common.event.TransactionCreatedEvent;
import com.tokyo.onlineshop.paymentservices.dto.ConfirmPaymentRequest;
import com.tokyo.onlineshop.paymentservices.dto.RejectPaymentRequest;

import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

public interface PaymentService {

    /** Opens a payment window for a freshly created transaction. Idempotent. */
    void openPaymentWindow(TransactionCreatedEvent event);

    BaseResponse getChannels();

    BaseResponse getPaymentByTransaction(UUID transactionId);

    BaseResponse selectMethod(UUID paymentId, String channelCode);

    BaseResponse uploadTransferProof(UUID paymentId, MultipartFile file);

    ResponseEntity<Resource> getTransferProof(UUID paymentId);

    BaseResponse confirmPayment(UUID paymentId, ConfirmPaymentRequest request);

    BaseResponse getAdminPaymentList(int currentPage, int pageSize, String status, String keyword);

    BaseResponse getAdminPaymentDetail(UUID paymentId);

    /** Lets the admin order screen show the payment attached to an order. */
    BaseResponse getAdminPaymentByTransaction(UUID transactionId);

    BaseResponse getInboxCount();

    BaseResponse approvePayment(UUID paymentId);

    BaseResponse rejectPayment(UUID paymentId, RejectPaymentRequest request);

    /** Sweeps windows that lapsed without a confirmation. Returns how many were closed. */
    int expireOverduePayments();
}
