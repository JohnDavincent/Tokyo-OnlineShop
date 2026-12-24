package com.tokyo.onlineshop.productservices;

import com.tokyo.onlineshop.productservices.entity.ProductFlashSale;
import com.tokyo.onlineshop.productservices.entity.ProductUnit;
import com.tokyo.onlineshop.productservices.repository.*;
import com.tokyo.onlineshop.productservices.service.ProductUnitServiceImp;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FlashSaleUnitPriceTests {

    @Mock ProductUnitRepository unitRepository;
    @Mock ProductRepository productRepository;
    @Mock ProductFlashSaleRepository flashSaleRepository;
    @InjectMocks ProductUnitServiceImp service;

    @Test
    void onlyTheUnitOnSaleGetsTheFlashPrice() {
        UUID productId = UUID.randomUUID();
        ProductUnit pcs = ProductUnit.builder().id(UUID.randomUUID()).unit("pcs").unitSellPrice(new BigDecimal("10000")).build();
        ProductUnit box = ProductUnit.builder().id(UUID.randomUUID()).unit("box").unitSellPrice(new BigDecimal("100000")).build();
        when(unitRepository.findByIdAndProduct_Id(pcs.getId(), productId)).thenReturn(Optional.of(pcs));
        when(unitRepository.findByIdAndProduct_Id(box.getId(), productId)).thenReturn(Optional.of(box));
        when(flashSaleRepository.findRunningForUnits(any(), any(), any())).thenReturn(List.of(ProductFlashSale.builder()
                .productUnit(box).flashSalePrice(new BigDecimal("80000"))
                .endFlashSaleDate(LocalDateTime.of(2026, 12, 25, 20, 0)).build()));

        var units = service.getUnit(List.of(pcs.getId(), box.getId()), productId);

        assertFalse(units.get(0).getIsFlashSale());
        assertEquals(new BigDecimal("10000"), units.get(0).getPrice());
        assertTrue(units.get(1).getIsFlashSale());
        assertEquals(new BigDecimal("80000"), units.get(1).getPrice());
        assertEquals(new BigDecimal("100000"), units.get(1).getOriginalPrice());
        assertEquals("2026-12-25T20:00+07:00", units.get(1).getFlashSaleEndDate().toString());
    }
}
