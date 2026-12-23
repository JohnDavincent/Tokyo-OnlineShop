package com.tokyo.onlineshop.productservices;

import com.tokyo.onlineshop.productservices.dto.request.CreateProductRequest;
import com.tokyo.onlineshop.productservices.dto.request.CreateUnitRequest;
import com.tokyo.onlineshop.productservices.entity.*;
import com.tokyo.onlineshop.productservices.repository.*;
import com.tokyo.onlineshop.productservices.service.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductVariantTests {

    @Mock ProductRepository productRepository;
    @Mock BrandRepository brandRepository;
    @Mock ProductGroupRepository productGroupRepository;
    @Mock ProductFlashSaleRepository productFlashSaleRepository;
    @Mock CategoryRepository categoryRepository;
    @Mock ProductUnitRepository productUnitRepository;
    @Mock ProductImageRepository productImageRepository;
    @Mock ProductUnitService productUnitService;
    @Mock ProductImageService productImageService;
    @InjectMocks ProductServiceImp service;

    @Test
    void updateLinksKeepsAndClearsGroup() {
        UUID id = UUID.randomUUID();
        UUID ref = UUID.randomUUID();
        Product product = Product.builder().id(id).build();
        Category category = Category.builder().id(ref).name("Biskuit").build();
        when(productRepository.findById(id)).thenReturn(Optional.of(product));
        when(brandRepository.findById(ref)).thenReturn(Optional.of(Brand.builder().id(ref).build()));
        when(categoryRepository.findById(ref)).thenReturn(Optional.of(category));
        when(categoryRepository.findByParentIdAndName(ref, "Biskuit")).thenReturn(category);
        when(productGroupRepository.findBySlug("oreo-mini")).thenReturn(Optional.empty());
        when(productGroupRepository.save(any())).thenAnswer(call -> call.getArgument(0));
        CreateProductRequest request = CreateProductRequest.builder()
                .name("Oreo Strawberry").sku("OREO-1").brand(ref).category(ref).subCategory("Biskuit")
                .unitList(List.of(new CreateUnitRequest()))
                .groupName(" Oreo / Mini ").variantName("Strawberry")
                .build();

        service.updateProduct(id, request, null);
        assertEquals("oreo-mini", product.getProductGroup().getSlug());
        assertEquals("Strawberry", product.getVariantName());

        request.setGroupName(null);
        request.setVariantName(null);
        service.updateProduct(id, request, null);
        assertNotNull(product.getProductGroup());
        assertEquals("Strawberry", product.getVariantName());

        request.setGroupName("");
        request.setVariantName("");
        service.updateProduct(id, request, null);
        assertNull(product.getProductGroup());
        assertNull(product.getVariantName());
    }
}
