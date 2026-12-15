package com.tokyo.onlineshop.transactionservices.service;


import com.tokyo.common.exception.BadRequestException;
import com.tokyo.common.exception.NotFoundException;
import com.tokyo.onlineshop.transactionservices.client.UserClient;
import com.tokyo.onlineshop.transactionservices.dto.AddTransactionAddressResponseDto;
import com.tokyo.onlineshop.transactionservices.dto.GetUserAddressDto;
import com.tokyo.onlineshop.transactionservices.entity.Transaction;
import com.tokyo.onlineshop.transactionservices.entity.TransactionAddress;
import com.tokyo.onlineshop.transactionservices.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class TransactionAddressServiceImp implements TransactionAddressService{


    private final UserClient userClient;
    private final TransactionRepository transactionRepository;

    @Override
    public AddTransactionAddressResponseDto getUserAddress(UUID transactionId, UUID addressId, boolean requiresAddress) {
        List<GetUserAddressDto> listUserAddress = userClient.userAddressList(getAuthorizationHeader());
        log.info("Fetched {} user addresses from user-service for transaction {}", listUserAddress == null ? 0 : listUserAddress.size(), transactionId);
        GetUserAddressDto selected = (listUserAddress == null ? List.<GetUserAddressDto>of() : listUserAddress)
                .stream()
                .filter(address -> addressId == null
                        ? Boolean.TRUE.equals(address.getIsDefaultShipping())
                        : addressId.equals(address.getAddressId()))
                .findFirst()
                .orElse(null);

        if (selected == null) {
            if (requiresAddress) {
                throw new NotFoundException("Address is not found");
            }
            return null;
        }

        TransactionAddress userAddress = TransactionAddress.builder()
                .recipientName(selected.getRecipientName())
                .recipientPhone(selected.getRecipientPhoneNumber())
                .addressLine(selected.getAddress())
                .city(selected.getCity())
                .addressLabel(selected.getLabel())
                .postalCode(selected.getPostalCode())
                .deliveryNotes(selected.getNotes())
                .province(selected.getProvince())
                .isDefaultAddress(Boolean.TRUE.equals(selected.getIsDefaultShipping()))
                .build();
        Transaction transaction = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new NotFoundException("No transaction found for id " + transactionId));
        transaction.setDeliveryAddress(userAddress);
        transactionRepository.save(transaction);


        return AddTransactionAddressResponseDto.builder()
                .recipientName(userAddress.getRecipientName())
                .recipientPhoneNumber(userAddress.getRecipientPhone())
                .label(userAddress.getAddressLabel())
                .notes(userAddress.getDeliveryNotes())
                .address(userAddress.getAddressLine())
                .postalCode(userAddress.getPostalCode())
                .city(userAddress.getCity())
                .province(userAddress.getProvince())
                .build();

    }

    private String getAuthorizationHeader() {
        ServletRequestAttributes attributes = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attributes == null) {
            throw new BadRequestException("Authorization header is not available");
        }

        String authorizationHeader = attributes.getRequest().getHeader(HttpHeaders.AUTHORIZATION);
        if (authorizationHeader == null || authorizationHeader.isBlank()) {
            throw new BadRequestException("Authorization header is required");
        }

        return authorizationHeader;
    }
}
