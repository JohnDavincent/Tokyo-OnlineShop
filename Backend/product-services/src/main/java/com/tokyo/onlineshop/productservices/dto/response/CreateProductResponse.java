package com.tokyo.onlineshop.productservices.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@AllArgsConstructor
@NoArgsConstructor
@Builder
@Data
public class CreateProductResponse {

    private UUID id;
    private String name;
    private String sku;
    private Integer stock;
    private Integer baseWeight;
    private String brand;
    private String category;
    private String subCategory;
    private String description;
    private List<CreateImageResponse> imageList;
    private List<CreateUnitResponse> unitList;
}
