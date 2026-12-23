package com.tokyo.onlineshop.productservices.dto;

import com.tokyo.common.ProductionStatus;

import java.util.UUID;

public record ProductVariantCard(
        UUID productId,
        String productName,
        String variantName,
        String description,
        ProductionStatus status,
        String url,
        String altText
) {}
