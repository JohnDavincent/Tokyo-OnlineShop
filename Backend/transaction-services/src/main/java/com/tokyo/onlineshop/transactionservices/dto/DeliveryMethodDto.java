package com.tokyo.onlineshop.transactionservices.dto;

public record DeliveryMethodDto(String code, String label, String description, boolean requiresAddress) {
}
