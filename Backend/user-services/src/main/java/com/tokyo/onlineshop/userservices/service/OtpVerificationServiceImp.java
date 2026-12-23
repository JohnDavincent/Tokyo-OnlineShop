package com.tokyo.onlineshop.userservices.service;

import com.tokyo.common.exception.BadRequestException;
import com.tokyo.common.exception.ConflictException;
import com.tokyo.common.exception.NotFoundException;
import com.tokyo.onlineshop.userservices.Purpose;
import com.tokyo.onlineshop.userservices.Status;
import com.tokyo.onlineshop.userservices.dto.RequestOtpDto;
import com.tokyo.onlineshop.userservices.dto.VerifyOtpRequest;
import com.tokyo.onlineshop.userservices.entity.OtpVerification;
import com.tokyo.onlineshop.userservices.repository.OtpVerificationRepository;
import com.tokyo.onlineshop.userservices.repository.UserRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Random;


@Slf4j
@Service
@RequiredArgsConstructor
public class OtpVerificationServiceImp implements OtpVerificationService {

    private final PasswordEncoder passwordEncoder;
    private final OtpVerificationRepository otpVerificationRepo;
    private static final int MAX_ATTEMPTS = 5;
    private final OtpSender otpSender;
    private final SupabaseOtpClient supabaseOtp;
    private final UserRepository userRepository;

    @Transactional
    @Override
    public void requestOtp(RequestOtpDto otpVerifiedRequest) {
        // Checked here as well as in register, so no paid SMS goes to a number that cannot register.
        userRepository.findByPhoneNumber(otpVerifiedRequest.getPhoneNumber())
                .filter(user -> user.getStatus() == Status.VERIFIED && user.getPhoneVerifiedAt() != null)
                .ifPresent(user -> { throw new ConflictException("Nomor ini sudah terdaftar"); });

        LocalDateTime now = LocalDateTime.now();
        otpVerificationRepo.expireUnusedOtps(otpVerifiedRequest.getPhoneNumber(), Purpose.REGISTER, now);

        // Supabase creates and keeps its own code; the row still tracks expiry, attempts and use.
        String code = supabaseOtp.isEnabled() ? null : generateOtp();
        OtpVerification otpVerification = OtpVerification.builder()
                .codeHash(code == null ? "SUPABASE" : passwordEncoder.encode(code))
                .phoneNumber(otpVerifiedRequest.getPhoneNumber())
                .purpose(Purpose.REGISTER)
                .resendCount(0)
                .attemptCount(0)
                .createdAt(now)
                .expiresAt(now.plusMinutes(3))
                .build();

        otpVerificationRepo.save(otpVerification);
        if (code == null) supabaseOtp.send(otpVerifiedRequest.getPhoneNumber());
        else otpSender.sendOtp(otpVerifiedRequest.getPhoneNumber(),code);
    }

    // A wrong code must not roll back, or the attempt count is never saved.
    @Transactional(dontRollbackOn = BadRequestException.class)
    @Override
    public void verifiedUserOtpCode(VerifyOtpRequest response) {
        OtpVerification otp = otpVerificationRepo.findTopByPhoneNumberAndUsedAtIsNullAndPurposeOrderByCreatedAtDesc(response.getPhoneNumber(),Purpose.REGISTER)
                .orElseThrow(() -> new NotFoundException("Kode OTP tidak ditemukan. Minta kode baru."));

        if(otp.getExpiresAt().isBefore(LocalDateTime.now())){
            throw new BadRequestException("Kode OTP sudah kedaluwarsa. Minta kode baru.");
        }

        int currentCount = otp.getAttemptCount() == null ? 0 : otp.getAttemptCount();

        if(currentCount >= 3){
            throw new BadRequestException("Terlalu banyak percobaan. Minta kode baru.");
        }

        boolean matches = supabaseOtp.isEnabled()
                ? supabaseOtp.verify(response.getPhoneNumber(), response.getCode())
                : passwordEncoder.matches(response.getCode(), otp.getCodeHash());
        if(!matches){
            otp.setAttemptCount(currentCount + 1);
            otpVerificationRepo.save(otp);
            throw new BadRequestException("Kode OTP salah.");
        }

        otp.setUsedAt(LocalDateTime.now());
        otpVerificationRepo.save(otp);
    }

    public String generateOtp(){
        int value = 100000 + new Random().nextInt(900000);
        return String.valueOf(value);
    }


}
