package com.tokyo.onlineshop.productservices.service;

import com.tokyo.common.dto.BaseResponse;
import com.tokyo.onlineshop.productservices.dto.request.CreateBrandRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.RequestBody;

import java.util.UUID;

public interface BrandService {
    BaseResponse createBrand(@Valid @RequestBody CreateBrandRequest request);
    BaseResponse updateBrand(UUID id, String name);
    BaseResponse getBrandList();
}
