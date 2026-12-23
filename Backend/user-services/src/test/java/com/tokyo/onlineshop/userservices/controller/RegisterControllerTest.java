package com.tokyo.onlineshop.userservices.controller;

import com.tokyo.common.exception.GlobalExceptionHandler;
import com.tokyo.onlineshop.userservices.entity.UserEntity;
import com.tokyo.onlineshop.userservices.repository.AddressRepository;
import com.tokyo.onlineshop.userservices.repository.UserRepository;
import com.tokyo.onlineshop.userservices.service.OtpVerificationService;
import com.tokyo.onlineshop.userservices.service.UserEntityServiceImp;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class RegisterControllerTest {

    private final UserRepository userRepository = mock(UserRepository.class);
    private final OtpVerificationService otpService = mock(OtpVerificationService.class);
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder(4);
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        var service = new UserEntityServiceImp(userRepository, passwordEncoder, mock(AddressRepository.class));
        mvc = MockMvcBuilders.standaloneSetup(new RegisterController(otpService, service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void registersWithoutOtp() throws Exception {
        register("081234567890", "123456", "123456").andExpect(status().isOk());

        ArgumentCaptor<UserEntity> saved = ArgumentCaptor.forClass(UserEntity.class);
        verify(userRepository).save(saved.capture());
        assertEquals("081234567890", saved.getValue().getPhoneNumber());
        assertTrue(passwordEncoder.matches("123456", saved.getValue().getPinHash()));
        assertNull(saved.getValue().getPhoneVerifiedAt());
        verifyNoInteractions(otpService);
    }

    @ParameterizedTest
    @CsvSource({
            "081234567890, 123456, 654321",
            "081234567890, 12345, 12345",
            "081234567890, abcdef, abcdef",
            "0812345, 123456, 123456",
            "+6281234567890, 123456, 123456",
            "0812345abcde, 123456, 123456"
    })
    void rejectsInvalidInput(String phone, String pin, String confirmationPin) throws Exception {
        register(phone, pin, confirmationPin)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());
        verify(userRepository, never()).save(any());
    }

    @Test
    void rejectsMissingConfirmationPin() throws Exception {
        send("{\"name\":\"Budi\",\"phoneNumber\":\"081234567890\",\"pin\":\"123456\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Konfirmasi PIN wajib diisi"));
    }

    @Test
    void neverOverwritesExistingAccount() throws Exception {
        when(userRepository.existsByPhoneNumber("081234567890")).thenReturn(true);
        register("081234567890", "123456", "123456").andExpect(status().isConflict());
        verify(userRepository, never()).save(any());
    }

    private ResultActions register(String phone, String pin, String confirmationPin) throws Exception {
        return send("{\"name\":\"Budi\",\"phoneNumber\":\"%s\",\"pin\":\"%s\",\"confirmationPin\":\"%s\"}"
                .formatted(phone, pin, confirmationPin));
    }

    private ResultActions send(String body) throws Exception {
        return mvc.perform(post("/tokyo/register").contentType(MediaType.APPLICATION_JSON).content(body));
    }
}
