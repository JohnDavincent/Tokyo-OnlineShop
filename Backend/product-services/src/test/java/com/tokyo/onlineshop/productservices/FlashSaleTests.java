package com.tokyo.onlineshop.productservices;

import com.tokyo.common.exception.BadRequestException;
import com.tokyo.common.exception.ConflictException;
import com.tokyo.onlineshop.productservices.dto.request.FlashSaleRequest;
import com.tokyo.onlineshop.productservices.dto.request.ListFlashSaleRequest;
import com.tokyo.onlineshop.productservices.dto.response.ProductOnFlashSaleResponse;
import com.tokyo.onlineshop.productservices.entity.Product;
import com.tokyo.onlineshop.productservices.entity.ProductFlashSale;
import com.tokyo.onlineshop.productservices.entity.ProductUnit;
import com.tokyo.onlineshop.productservices.enums.FlashSaleStatus;
import com.tokyo.onlineshop.productservices.repository.*;
import com.tokyo.onlineshop.productservices.service.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FlashSaleTests {

    @Mock ProductRepository productRepository;
    @Mock BrandRepository brandRepository;
    @Mock ProductGroupRepository productGroupRepository;
    @Mock ProductFlashSaleRepository flashSaleRepository;
    @Mock CategoryRepository categoryRepository;
    @Mock ProductUnitRepository productUnitRepository;
    @Mock ProductImageRepository productImageRepository;
    @Mock ProductUnitService productUnitService;
    @Mock ProductImageService productImageService;
    @InjectMocks ProductServiceImp service;

    private final LocalDateTime now = LocalDateTime.now(ProductFlashSale.STORE_ZONE);
    private final Product product = Product.builder().id(UUID.randomUUID()).name("Oreo")
            .productImageList(new ArrayList<>()).build();
    private final ProductUnit box = ProductUnit.builder().id(UUID.randomUUID()).unit("box").convertQuantity(12)
            .unitSellPrice(new BigDecimal("100000")).product(product).build();

    private ProductFlashSale sale(FlashSaleStatus status, LocalDateTime start, LocalDateTime end) {
        return ProductFlashSale.builder().id(UUID.randomUUID()).productUnit(box).status(status)
                .flashSalePrice(new BigDecimal("80000")).startFlashSaleDate(start).endFlashSaleDate(end).build();
    }

    private void create(LocalDateTime start, LocalDateTime end) {
        when(productRepository.findById(product.getId())).thenReturn(Optional.of(product));
        when(productUnitRepository.findByProduct_Id(product.getId())).thenReturn(List.of(box));
        service.addFlashSaleProduct(product.getId(), new FlashSaleRequest(List.of(ListFlashSaleRequest.builder()
                .unitId(box.getId()).flashSalePrice(new BigDecimal("75000"))
                .flashSaleStart(start).flashSaleEndDate(end).build())));
    }

    @Test
    void finishedSaleRowIsReused() {
        // Still marked ACTIVE because the hourly job has not run yet.
        ProductFlashSale old = sale(FlashSaleStatus.ACTIVE, now.minusDays(2), now.minusMinutes(5));
        when(flashSaleRepository.findByProductUnit_Id(box.getId())).thenReturn(Optional.of(old));
        when(flashSaleRepository.save(any())).thenAnswer(call -> call.getArgument(0));

        create(now.plusHours(1), now.plusDays(1));

        verify(flashSaleRepository).save(old);
        assertEquals(FlashSaleStatus.SCHEDULED, old.getStatus());
        assertEquals(new BigDecimal("75000"), old.getFlashSalePrice());
    }

    @Test
    void unitWithUnfinishedSaleIsRejected() {
        when(flashSaleRepository.findByProductUnit_Id(box.getId()))
                .thenReturn(Optional.of(sale(FlashSaleStatus.SCHEDULED, now.plusHours(1), now.plusDays(1))));
        assertThrows(ConflictException.class, () -> create(null, now.plusDays(3)));
        verify(flashSaleRepository, never()).save(any());
    }

    @Test
    void endDateInThePastIsRejected() {
        when(flashSaleRepository.findByProductUnit_Id(box.getId())).thenReturn(Optional.empty());
        assertThrows(BadRequestException.class, () -> create(now.minusDays(2), now.minusMinutes(1)));
    }

    @Test
    void endingRunningScheduledAndFinishedSales() {
        ProductFlashSale running = sale(FlashSaleStatus.ACTIVE, now.minusHours(1), now.plusHours(1));
        ProductFlashSale upcoming = sale(FlashSaleStatus.SCHEDULED, now.plusHours(1), now.plusHours(2));
        when(flashSaleRepository.findById(running.getId())).thenReturn(Optional.of(running));
        when(flashSaleRepository.findById(upcoming.getId())).thenReturn(Optional.of(upcoming));

        service.endFlashSale(running.getId());
        service.endFlashSale(upcoming.getId());

        assertEquals(FlashSaleStatus.ENDED, running.getStatus());
        assertEquals(FlashSaleStatus.CANCELLED, upcoming.getStatus());
        assertThrows(ConflictException.class, () -> service.endFlashSale(running.getId()));
    }

    @Test
    void listReturnsOneCardPerUnitWithStoreTimezone() {
        when(flashSaleRepository.findRunning(any(), any()))
                .thenReturn(List.of(sale(FlashSaleStatus.ACTIVE, now.minusHours(1), now.plusHours(1))));

        var card = (ProductOnFlashSaleResponse) ((List<?>) service.getRunningFlashSales().data()).getFirst();

        assertEquals("box", card.getUnit());
        assertEquals(new BigDecimal("100000"), card.getOriginalPrice());
        assertEquals(new BigDecimal("80000"), card.getFlashSalePrice());
        assertEquals(ZoneOffset.ofHours(7), card.getEndDate().getOffset());
    }
}
