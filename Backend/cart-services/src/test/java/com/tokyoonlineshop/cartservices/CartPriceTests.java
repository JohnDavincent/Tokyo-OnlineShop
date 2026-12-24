package com.tokyoonlineshop.cartservices;

import com.tokyoonlineshop.cartservices.client.ProductClient;
import com.tokyoonlineshop.cartservices.dto.GetProductUnitResponse;
import com.tokyoonlineshop.cartservices.entity.Cart;
import com.tokyoonlineshop.cartservices.entity.CartDetail;
import com.tokyoonlineshop.cartservices.repository.*;
import com.tokyoonlineshop.cartservices.service.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CartPriceTests {

    @Mock CartRepository cartRepository;
    @Mock CartDetailRepository cartDetailRepository;
    @Mock ProductClient productClient;

    private final UUID productId = UUID.randomUUID();
    private final UUID cartId = UUID.randomUUID();

    @AfterEach
    void logout() {
        SecurityContextHolder.clearContext();
    }

    private CartDetail item(String price, int quantity) {
        return CartDetail.builder().id(UUID.randomUUID()).productId(productId).productUnitId(UUID.randomUUID())
                .quantity(quantity).unitPrice(new BigDecimal(price))
                .subTotal(new BigDecimal(price).multiply(BigDecimal.valueOf(quantity))).build();
    }

    private Map<UUID, GetProductUnitResponse> priced(CartDetail item, String price) {
        return Map.of(item.getProductUnitId(), GetProductUnitResponse.builder()
                .unitId(item.getProductUnitId()).price(new BigDecimal(price)).build());
    }

    @Test
    void onlyChangedPricesAreSaved() {
        CartPriceService service = new CartPriceService(cartDetailRepository, productClient);
        CartDetail item = item("100000", 2);

        // Same price written with decimals must not count as a change.
        assertSame(item, service.refresh(cartId, List.of(item), priced(item, "100000.00")).getFirst());
        verifyNoInteractions(cartDetailRepository);

        CartDetail onSale = item("80000", 2);
        when(cartDetailRepository.findByCart_Id(cartId)).thenReturn(List.of(onSale));
        assertSame(onSale, service.refresh(cartId, List.of(item), priced(item, "80000")).getFirst());
        verify(cartDetailRepository).updatePrice(item.getId(), new BigDecimal("80000"));
    }

    @Test
    void quantityChangesOnlyTheChosenUnitAndItsSubtotal() {
        UUID userId = UUID.randomUUID();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(userId.toString(), null, List.of()));
        CartDetail pcs = item("10000", 1);
        CartDetail box = item("80000", 1);
        when(cartRepository.findByUserId(userId)).thenReturn(Optional.of(
                Cart.builder().id(cartId).cartDetails(new ArrayList<>(List.of(pcs, box))).build()));
        CartServiceImp service = new CartServiceImp(cartRepository, cartDetailRepository, productClient,
                new CartPriceService(cartDetailRepository, productClient));

        service.updateCartQuantity(productId, box.getId(), 3);

        assertEquals(1, pcs.getQuantity());
        assertEquals(3, box.getQuantity());
        assertEquals(new BigDecimal("240000"), box.getSubTotal());
    }
}
