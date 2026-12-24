package com.tokyoonlineshop.cartservices.dto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Builder
@Data
public class CartListItemResponse {
    private UUID cartId;
    private UUID productId;
    private UUID cartDetailId;
    private String productUrl;
    private String productName;
    private String productUnit;
    private int quantity;
    /** What the customer pays now: the flash sale price while a sale is running. */
    private BigDecimal price;
    private BigDecimal originalPrice;
    private Boolean isFlashSale;
    private OffsetDateTime flashSaleEndDate;
    private BigDecimal subTotal;
    private BigDecimal grandTotal;
}
