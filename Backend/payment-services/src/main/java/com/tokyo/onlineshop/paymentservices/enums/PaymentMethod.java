package com.tokyo.onlineshop.paymentservices.enums;

public enum PaymentMethod {
    BANK_TRANSFER,
    QRIS,
    E_WALLET,
    COD,
    TOKYO_POINT;

    public boolean requiresTransferProof() {
        return this == BANK_TRANSFER || this == E_WALLET;
    }
}
