package com.tokyo.onlineshop.transactionservices.service;


import com.tokyo.onlineshop.transactionservices.dto.AddTransactionAddressResponseDto;

import java.util.UUID;

public interface TransactionAddressService {

    AddTransactionAddressResponseDto getUserAddress(UUID transactionId, UUID addressId, boolean requiresAddress);
}
