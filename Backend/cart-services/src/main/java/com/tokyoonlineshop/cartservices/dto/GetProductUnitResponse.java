package com.tokyoonlineshop.cartservices.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import com.tokyo.common.ProductionStatus;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class GetProductUnitResponse {
    private UUID unitId;
    private String unit;
    /** What the customer pays now: the flash sale price while a sale is running. */
    private BigDecimal price;
    private BigDecimal originalPrice;
    private Boolean isFlashSale;
    private OffsetDateTime flashSaleEndDate;
    private ProductionStatus status;



}
