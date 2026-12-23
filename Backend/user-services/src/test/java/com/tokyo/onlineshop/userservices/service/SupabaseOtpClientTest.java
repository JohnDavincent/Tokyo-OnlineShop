package com.tokyo.onlineshop.userservices.service;

import com.tokyo.common.exception.BadRequestException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class SupabaseOtpClientTest {

    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    private final SupabaseOtpClient client = new SupabaseOtpClient(builder, "https://ref.supabase.co/", "key", "sms");

    @Test
    void sendsToTheInternationalNumber() {
        server.expect(requestTo("https://ref.supabase.co/auth/v1/otp"))
                .andExpect(header("apikey", "key"))
                .andExpect(content().json("{\"phone\":\"+6281234567890\",\"channel\":\"sms\"}"))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        client.send("081234567890");
        server.verify();
    }

    @Test
    void acceptsARightCodeAndRejectsAWrongOne() {
        server.expect(requestTo("https://ref.supabase.co/auth/v1/verify"))
                .andExpect(content().json("{\"type\":\"sms\",\"phone\":\"+6281234567890\",\"token\":\"123456\"}"))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://ref.supabase.co/auth/v1/verify")).andRespond(withStatus(HttpStatus.FORBIDDEN));
        assertTrue(client.verify("081234567890", "123456"));
        assertFalse(client.verify("081234567890", "000000"));
    }

    @Test
    void aBadKeyOrRateLimitIsNotTreatedAsAWrongCode() {
        server.expect(anything()).andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        server.expect(anything()).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        assertThrows(BadRequestException.class, () -> client.verify("081234567890", "123456"));
        assertThrows(BadRequestException.class, () -> client.send("081234567890"));
    }

    @Test
    void rejectsNumbersOutsideIndonesiaAndIsOffWithoutKeys() {
        assertThrows(BadRequestException.class, () -> SupabaseOtpClient.toE164("+14155550100"));
        assertEquals("+6281234567890", SupabaseOtpClient.toE164("+62 812-3456-7890"));
        assertFalse(new SupabaseOtpClient(RestClient.builder(), "", "", "sms").isEnabled());
    }
}
