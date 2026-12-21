package com.tokyo.onlineshop.transactionservices.service;

import com.tokyo.onlineshop.transactionservices.dto.AddTransactionDetailResponseDto;
import com.tokyo.onlineshop.transactionservices.dto.CartDetailDto;
import com.tokyo.onlineshop.transactionservices.entity.Transaction;

import java.util.List;

public interface TransactionDetailService {
    List<AddTransactionDetailResponseDto> addTransactionDetail(Transaction transaction, List<CartDetailDto> cartItems);
}
