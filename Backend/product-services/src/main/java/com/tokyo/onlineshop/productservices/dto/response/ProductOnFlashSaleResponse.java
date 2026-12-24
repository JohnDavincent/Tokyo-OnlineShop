package com.tokyo.onlineshop.productservices.dto.response;

import lombok.*;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

/** One flash sale card: a product in a single quantity type (pcs, pack, box). */
@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class ProductOnFlashSaleResponse {
    private UUID flashSaleId;
    private UUID productId;
    private String productName;
    private String imageUrl;
    private Integer stock;
    private UUID unitId;
    private String unit;
    private Integer convertQuantity;
    private BigDecimal originalPrice;
    private BigDecimal flashSalePrice;
    private OffsetDateTime startDate;
    private OffsetDateTime endDate;
}
