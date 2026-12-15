package com.tokyo.common.event;

import com.tokyo.common.enums.DeliveryMethod;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Emitted after a checkout transaction is persisted. payment-services listens for
 * this and opens a payment window for the order.
 */
public record TransactionCreatedEvent(
        UUID transactionId,
        String orderId,
        UUID userId,
        BigDecimal grandTotal,
        LocalDateTime createdAt,
        DeliveryMethod deliveryMethod,
        String paymentChannelCode
) {
    public TransactionCreatedEvent(UUID transactionId, String orderId, UUID userId,
                                   BigDecimal grandTotal, LocalDateTime createdAt) {
        this(transactionId, orderId, userId, grandTotal, createdAt, null, null);
    }
}
