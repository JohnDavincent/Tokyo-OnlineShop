package com.tokyo.onlineshop.transactionservices.service;

import com.tokyo.onlineshop.transactionservices.dto.AddTransactionDetailResponseDto;
import com.tokyo.onlineshop.transactionservices.dto.CartDetailDto;
import com.tokyo.onlineshop.transactionservices.entity.Transaction;
import com.tokyo.onlineshop.transactionservices.entity.TransactionDetail;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Service
public class TransactionDetailServiceImp implements TransactionDetailService {

    @Override
    public List<AddTransactionDetailResponseDto> addTransactionDetail(Transaction transaction, List<CartDetailDto> cartItems) {
        List<TransactionDetail> details = new ArrayList<>();
        List<AddTransactionDetailResponseDto> response = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (CartDetailDto item : cartItems) {
            BigDecimal subtotal = item.getPrice().multiply(BigDecimal.valueOf(item.getQuantity()));
            details.add(TransactionDetail.builder()
                    .productName(item.getProductName())
                    .productId(item.getProductId())
                    .productUnitId(item.getProductUnitId())
                    .quantity(item.getQuantity())
                    .productUnit(item.getProductUnit())
                    .price(item.getPrice())
                    .subtotal(subtotal)
                    .transaction(transaction)
                    .build());
            response.add(AddTransactionDetailResponseDto.builder()
                    .productName(item.getProductName())
                    .quantity(item.getQuantity())
                    .productUnit(item.getProductUnit())
                    .price(item.getPrice())
                    .subTotal(subtotal)
                    .build());
            total = total.add(subtotal);
        }
        transaction.setTransactionDetailList(details);
        transaction.setGrandTotal(total);
        return response;
    }
}
