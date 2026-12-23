package com.tokyo.onlineshop.userservices.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class RegisterRequest {

    @NotBlank(message = "Nama wajib diisi")
    @Size(min = 3, message = "Nama minimal 3 karakter")
    private String name;

    @NotNull(message = "PIN wajib diisi")
    @Pattern(regexp = "[0-9]{6}", message = "PIN harus 6 digit angka")
    private String pin;

    @NotNull(message = "Konfirmasi PIN wajib diisi")
    private String confirmationPin;

    @NotNull(message = "Nomor telepon wajib diisi")
    @Pattern(regexp = "08[0-9]{8,11}", message = "Nomor telepon harus diawali 08 dan terdiri dari 10-13 digit")
    private String phoneNumber;
}
