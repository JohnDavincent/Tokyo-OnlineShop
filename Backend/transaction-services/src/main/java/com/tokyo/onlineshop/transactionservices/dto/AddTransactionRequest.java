package com.tokyo.onlineshop.transactionservices.dto;

import com.tokyo.common.enums.DeliveryMethod;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AddTransactionRequest {
    private UUID addressId;
    private DeliveryMethod deliveryMethod;
    private String paymentChannelCode;
    private List<CartItem> cartItems;

    public record CartItem(UUID cartDetailId, Integer quantity, BigDecimal price) {}
}
