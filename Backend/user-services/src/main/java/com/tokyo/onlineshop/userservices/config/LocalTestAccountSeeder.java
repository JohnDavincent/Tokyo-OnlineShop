package com.tokyo.onlineshop.userservices.config;

import com.tokyo.onlineshop.userservices.Membership;
import com.tokyo.onlineshop.userservices.Status;
import com.tokyo.onlineshop.userservices.entity.Address;
import com.tokyo.onlineshop.userservices.entity.AdminAccount;
import com.tokyo.onlineshop.userservices.entity.UserEntity;
import com.tokyo.onlineshop.userservices.repository.AddressRepository;
import com.tokyo.onlineshop.userservices.repository.AdminRepository;
import com.tokyo.onlineshop.userservices.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Seeds deterministic local-only verification accounts for AI coding agents.
 * Active strictly under the "local" Spring profile.
 */
@Slf4j
@Component
@Profile("local")
@RequiredArgsConstructor
public class LocalTestAccountSeeder implements ApplicationRunner {

    private final UserRepository userRepository;
    private final AddressRepository addressRepository;
    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${AGENT_CUSTOMER_EMAIL:agent.customer@local.test}")
    private String customerEmailLabel;

    @Value("${AGENT_CUSTOMER_PHONE:089999000001}")
    private String customerPhone;

    @Value("${AGENT_CUSTOMER_PIN:123456}")
    private String customerPin;

    @Value("${AGENT_ADMIN_EMAIL:agent.admin@local.test}")
    private String adminEmail;

    @Value("${AGENT_ADMIN_PASSWORD:LocalAdmin123!}")
    private String adminPassword;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        seedCustomer();
        seedAdmin();
    }

    private void seedCustomer() {
        UserEntity customer = userRepository.findByPhoneNumber(customerPhone)
                .orElseGet(() -> {
                    LocalDateTime now = LocalDateTime.now();
                    UserEntity created = UserEntity.builder()
                            .name(customerEmailLabel)
                            .phoneNumber(customerPhone)
                            .pinHash(passwordEncoder.encode(customerPin))
                            .status(Status.VERIFIED)
                            .membership(Membership.REGULAR)
                            .phoneVerifiedAt(now)
                            .createdAt(now)
                            .updatedAt(now)
                            .build();
                    log.info("Seeded local verification customer: {} ({})", customerEmailLabel, customerPhone);
                    return userRepository.save(created);
                });

        if (addressRepository.listAllUserAddressData(customer.getId()).isEmpty()) {
            Address defaultAddress = Address.builder()
                    .user(customer)
                    .label("Local Test Address")
                    .recipientName(customerEmailLabel)
                    .recipientPhoneNumber(customerPhone)
                    .address("Jl. Verifikasi Lokal No. 1")
                    .city("Jakarta Selatan")
                    .province("DKI Jakarta")
                    .postalCode("12190")
                    .notes("Seeded for local E2E verification")
                    .isDefaultShipping(true)
                    .build();
            addressRepository.save(defaultAddress);
        }
    }

    private void seedAdmin() {
        if (adminRepository.findByEmail(adminEmail).isEmpty()) {
            LocalDateTime now = LocalDateTime.now();
            AdminAccount admin = AdminAccount.builder()
                    .name("Local Agent Admin")
                    .email(adminEmail)
                    .passwordHash(passwordEncoder.encode(adminPassword))
                    .status(Status.VERIFIED)
                    .createdAt(now)
                    .updatedAt(now)
                    .build();
            adminRepository.save(admin);
            log.info("Seeded local verification admin: {}", adminEmail);
        }
    }
}
