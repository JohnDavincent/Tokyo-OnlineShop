package com.tokyo.onlineshop.transactionservices.service;

import com.tokyo.common.enums.DeliveryMethod;
import com.tokyo.common.event.TransactionCreatedEvent;
import com.tokyo.common.exception.BadRequestException;
import com.tokyo.common.exception.NotFoundException;
import com.tokyo.onlineshop.transactionservices.client.CartClient;
import com.tokyo.onlineshop.transactionservices.client.ProductClient;
import com.tokyo.onlineshop.transactionservices.client.UserClient;
import com.tokyo.onlineshop.transactionservices.dto.AddTransactionRequest;
import com.tokyo.onlineshop.transactionservices.dto.AddTransactionResponseDto;
import com.tokyo.onlineshop.transactionservices.dto.CartDetailDto;
import com.tokyo.onlineshop.transactionservices.dto.GetUserAddressDto;
import com.tokyo.onlineshop.transactionservices.entity.Transaction;
import com.tokyo.onlineshop.transactionservices.repository.TransactionRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TransactionServiceImpTest {

    @Mock
    private TransactionRepository repository;
    @Mock
    private UserClient userClient;
    @Mock
    private CartClient cartClient;
    @Mock
    private ProductClient productClient;
    @Mock
    private ApplicationEventPublisher events;

    private static final String AUTHORIZATION = "Bearer test-token";
    private static final BigDecimal ITEM_SUBTOTAL = new BigDecimal("35000");
    private final UUID transactionId = UUID.randomUUID();
    private final UUID userId = UUID.randomUUID();
    private final AtomicReference<Transaction> saved = new AtomicReference<>();
    private TransactionServiceImp service;

    @BeforeEach
    void setUp() {
        var request = new MockHttpServletRequest();
        request.addHeader(HttpHeaders.AUTHORIZATION, AUTHORIZATION);
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(userId.toString(), null, List.of()));

        service = new TransactionServiceImp(repository, new TransactionDetailServiceImp(),
                new TransactionAddressServiceImp(userClient, repository), cartClient, productClient, events);
    }

    private CartDetailDto cartItem(String name) {
        return CartDetailDto.builder().cartDetailId(UUID.randomUUID()).productId(UUID.randomUUID())
                .productUnitId(UUID.randomUUID()).productName(name).productUnit("pcs")
                .quantity(1).price(ITEM_SUBTOTAL).subTotal(BigDecimal.ZERO).build();
    }

    private void prepareOrder(CartDetailDto selectedCartItem) {
        when(repository.consumeCartItem(userId, selectedCartItem.getCartDetailId(), selectedCartItem.getProductId(),
                selectedCartItem.getProductUnitId(), selectedCartItem.getQuantity(), selectedCartItem.getPrice())).thenReturn(1);
        when(repository.save(any(Transaction.class))).thenAnswer(invocation -> {
            Transaction transaction = invocation.getArgument(0);
            transaction.setId(transactionId);
            saved.set(transaction);
            return transaction;
        });
    }

    @AfterEach
    void clearRequest() {
        RequestContextHolder.resetRequestAttributes();
        SecurityContextHolder.clearContext();
    }

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void defaultsToPickupWithoutSavedAddress(boolean omitBody) {
        CartDetailDto item = cartItem("Kopi");
        when(cartClient.getCartDetail(AUTHORIZATION)).thenReturn(List.of(item));
        prepareOrder(item);
        when(userClient.userAddressList(AUTHORIZATION)).thenReturn(List.of());
        when(repository.findById(transactionId)).thenAnswer(invocation -> Optional.of(saved.get()));

        AddTransactionResponseDto response = (AddTransactionResponseDto)
                service.createTransaction(omitBody ? null : new AddTransactionRequest()).data();

        assertEquals(DeliveryMethod.PICKUP, response.getDeliveryMethod());
        assertEquals(DeliveryMethod.PICKUP, saved.get().getDeliveryMethod());
        assertNull(saved.get().getDeliveryAddress());
        assertNull(response.getUserAddress());
        assertEvent(DeliveryMethod.PICKUP, null);
    }

    @ParameterizedTest
    @EnumSource(value = DeliveryMethod.class, names = {"LOCAL_DELIVERY", "OUTSIDE_DELIVERY"})
    void savesDeliveryMethodAddressAndChannelAndEmitsThem(DeliveryMethod method) {
        CartDetailDto item = cartItem("Kopi");
        when(cartClient.getCartDetail(AUTHORIZATION)).thenReturn(List.of(item));
        prepareOrder(item);
        GetUserAddressDto address = new GetUserAddressDto();
        address.setIsDefaultShipping(true);
        address.setPostalCode("75325");
        when(userClient.userAddressList(AUTHORIZATION)).thenReturn(List.of(address));
        when(repository.findById(transactionId)).thenAnswer(invocation -> Optional.of(saved.get()));

        AddTransactionResponseDto response = (AddTransactionResponseDto)
                service.createTransaction(new AddTransactionRequest(null, method, "BNI", null)).data();

        assertEquals(method, saved.get().getDeliveryMethod());
        assertEquals("BNI", saved.get().getPaymentChannelCode());
        assertEquals(method, response.getDeliveryMethod());
        assertEquals("BNI", response.getPaymentChannelCode());
        assertEquals("75325", response.getUserAddress().getPostalCode());
        assertEvent(method, "BNI");
    }

    @Test
    void deliveryWithoutAddressDoesNotPublishAnOrder() {
        CartDetailDto item = cartItem("Kopi");
        when(cartClient.getCartDetail(AUTHORIZATION)).thenReturn(List.of(item));
        prepareOrder(item);
        when(userClient.userAddressList(AUTHORIZATION)).thenReturn(List.of());

        assertThrows(NotFoundException.class, () -> service.createTransaction(
                new AddTransactionRequest(null, DeliveryMethod.LOCAL_DELIVERY, null, null)));
        verifyNoInteractions(events);
    }

    @Test
    void checksOutOnlySelectedCartRows() {
        CartDetailDto selected = cartItem("Kopi");
        CartDetailDto remaining = cartItem("Teh");
        when(cartClient.getCartDetail(AUTHORIZATION)).thenReturn(List.of(selected, remaining));
        prepareOrder(selected);
        when(userClient.userAddressList(AUTHORIZATION)).thenReturn(List.of());
        when(repository.findById(transactionId)).thenAnswer(invocation -> Optional.of(saved.get()));

        var request = AddTransactionRequest.builder().cartItems(List.of(new AddTransactionRequest.CartItem(
                selected.getCartDetailId(), selected.getQuantity(), selected.getPrice()))).build();
        var response = (AddTransactionResponseDto) service.createTransaction(request).data();

        assertEquals(List.of("Kopi"), response.getTransactionDetail().stream().map(detail -> detail.getProductName()).toList());
        assertEquals(ITEM_SUBTOTAL, response.getGrandTotal());
        verify(repository, never()).consumeCartItem(eq(userId), eq(remaining.getCartDetailId()), any(), any(), anyInt(), any());
    }

    @Test
    void rejectsAStaleReviewBeforeWriting() {
        CartDetailDto item = cartItem("Kopi");
        when(cartClient.getCartDetail(AUTHORIZATION)).thenReturn(List.of(item));
        var request = AddTransactionRequest.builder().cartItems(List.of(new AddTransactionRequest.CartItem(
                item.getCartDetailId(), item.getQuantity() + 1, item.getPrice()))).build();

        assertThrows(BadRequestException.class, () -> service.createTransaction(request));
        verifyNoInteractions(repository, events);
    }

    private void assertEvent(DeliveryMethod method, String channelCode) {
        var capture = ArgumentCaptor.forClass(TransactionCreatedEvent.class);
        verify(events).publishEvent(capture.capture());
        assertEquals(method, capture.getValue().deliveryMethod());
        assertEquals(channelCode, capture.getValue().paymentChannelCode());
        assertEquals(ITEM_SUBTOTAL, capture.getValue().grandTotal());
    }
}
