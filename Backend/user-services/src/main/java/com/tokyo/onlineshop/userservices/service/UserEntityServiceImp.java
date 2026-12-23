package com.tokyo.onlineshop.userservices.service;

import com.tokyo.common.exception.BadRequestException;
import com.tokyo.common.exception.ConflictException;
import com.tokyo.common.exception.NotFoundException;
import com.tokyo.onlineshop.userservices.Membership;
import com.tokyo.onlineshop.userservices.Status;
import com.tokyo.onlineshop.userservices.dto.RegisterRequest;
import com.tokyo.onlineshop.userservices.dto.UserDataResponse;
import com.tokyo.onlineshop.userservices.entity.UserEntity;
import com.tokyo.onlineshop.userservices.repository.AddressRepository;
import com.tokyo.onlineshop.userservices.repository.UserRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserEntityServiceImp implements UserEntityService{

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AddressRepository addressRepository;

    @Transactional
    @Override
    public void register(RegisterRequest request) {
        if (!request.getPin().equals(request.getConfirmationPin())) {
            throw new BadRequestException("PIN dan konfirmasi PIN tidak sama");
        }

        // Phone ownership is not proven here, so an existing account must never be overwritten.
        if (userRepository.existsByPhoneNumber(request.getPhoneNumber())) {
            throw new ConflictException("Nomor ini sudah terdaftar");
        }

        UserEntity newUser = new UserEntity();
        newUser.setName(request.getName());
        newUser.setPhoneNumber(request.getPhoneNumber());
        newUser.setCreatedAt(LocalDateTime.now());
        newUser.setPinHash(passwordEncoder.encode(request.getPin()));
        newUser.setMembership(Membership.REGULAR);
        newUser.setStatus(Status.VERIFIED);

        userRepository.save(newUser);
    }

    @Override
    public UserDataResponse getUserProfile() {
        String userId = SecurityContextHolder.getContext().getAuthentication().getName();
        if(userId == null){
            throw new NotFoundException("User not found");
        }

        UserEntity user = userRepository.findById(UUID.fromString(userId)).orElseThrow(() -> new NotFoundException("User not found"));
        List<String> listAddressList = addressRepository.listAllUserAddress(UUID.fromString(userId));
        return  UserDataResponse.builder()
                .username(user.getName())
                .membership(user.getMembership())
                .phoneNumber(user.getPhoneNumber())
                .address(listAddressList)
                .build();
    }
}
