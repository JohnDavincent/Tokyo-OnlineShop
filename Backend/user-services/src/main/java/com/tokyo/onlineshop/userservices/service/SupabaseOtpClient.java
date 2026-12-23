package com.tokyo.onlineshop.userservices.service;

import com.tokyo.common.exception.BadRequestException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;

/**
 * Sends and checks phone codes with Supabase Auth, which delivers them through the SMS provider set in its dashboard.
 * Off until SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are set. The session Supabase returns is not used.
 */
@Slf4j
@Component
public class SupabaseOtpClient {

    private final RestClient client;
    private final String channel;
    private final boolean enabled;

    @Autowired
    public SupabaseOtpClient(
            @Value("${app.supabase.url:}") String url,
            @Value("${app.supabase.publishable-key:}") String key,
            @Value("${app.supabase.otp-channel:sms}") String channel
    ) {
        this(RestClient.builder().requestFactory(requestFactory()), url, key, channel);
    }

    SupabaseOtpClient(RestClient.Builder builder, String url, String key, String channel) {
        this.enabled = !url.isBlank() && !key.isBlank();
        this.channel = channel;
        this.client = builder
                .baseUrl(url.replaceAll("/+$", "") + "/auth/v1")
                .defaultHeader("apikey", key)
                .build();
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void send(String phoneNumber) {
        try {
            post("/otp", Map.of("phone", toE164(phoneNumber), "channel", channel));
        } catch (RestClientResponseException e) {
            throw failure("send", e);
        } catch (ResourceAccessException e) {
            throw unreachable(e);
        }
    }

    /** Returns false when the code is wrong or expired. */
    public boolean verify(String phoneNumber, String code) {
        try {
            // Supabase uses type "sms" for WhatsApp codes too.
            post("/verify", Map.of("type", "sms", "phone", toE164(phoneNumber), "token", code));
            return true;
        } catch (RestClientResponseException e) {
            if (e.getStatusCode().value() == 400 || e.getStatusCode().value() == 403) return false;
            throw failure("verify", e);
        } catch (ResourceAccessException e) {
            throw unreachable(e);
        }
    }

    /** 0812... and 62812... become +62812... */
    static String toE164(String phoneNumber) {
        String digits = phoneNumber == null ? "" : phoneNumber.replaceAll("\\D", "");
        if (digits.startsWith("0")) digits = "62" + digits.substring(1);
        if (!digits.matches("628\\d{7,11}")) throw new BadRequestException("Nomor HP tidak valid");
        return "+" + digits;
    }

    private void post(String path, Map<String, String> body) {
        client.post().uri(path).contentType(MediaType.APPLICATION_JSON).body(body).retrieve().toBodilessEntity();
    }

    private static BadRequestException failure(String action, RestClientResponseException e) {
        log.error("Supabase OTP {} failed: {} {}", action, e.getStatusCode().value(), e.getResponseBodyAsString());
        return new BadRequestException(e.getStatusCode().value() == 429
                ? "Terlalu sering meminta kode. Tunggu sebentar, lalu coba lagi."
                : "Kode OTP belum bisa diproses. Coba lagi nanti.");
    }

    private static BadRequestException unreachable(ResourceAccessException e) {
        log.error("Supabase OTP is unreachable", e);
        return new BadRequestException("Kode OTP belum bisa diproses. Coba lagi nanti.");
    }

    private static JdkClientHttpRequestFactory requestFactory() {
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(10));
        return factory;
    }
}
