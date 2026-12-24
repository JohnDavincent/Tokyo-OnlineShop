package com.tokyo.onlineshop.productservices.service;

import com.tokyo.common.dto.BaseResponse;
import com.tokyo.common.exception.BadRequestException;
import com.tokyo.common.exception.ConflictException;
import com.tokyo.common.exception.NotFoundException;
import com.tokyo.common.ProductionStatus;
import com.tokyo.onlineshop.productservices.dto.request.CreateUnitRequest;
import com.tokyo.onlineshop.productservices.dto.response.CreateUnitResponse;
import com.tokyo.onlineshop.productservices.dto.response.GetProductUnitResponse;
import com.tokyo.onlineshop.productservices.entity.Product;
import com.tokyo.onlineshop.productservices.entity.ProductFlashSale;
import com.tokyo.onlineshop.productservices.entity.ProductUnit;
import com.tokyo.onlineshop.productservices.enums.FlashSaleStatus;
import com.tokyo.onlineshop.productservices.repository.ProductFlashSaleRepository;
import com.tokyo.onlineshop.productservices.repository.ProductRepository;
import com.tokyo.onlineshop.productservices.repository.ProductUnitRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Slf4j
@RequiredArgsConstructor
public class ProductUnitServiceImp implements ProductUnitService{

    private final ProductUnitRepository productUnitRepository;
    private final ProductRepository productRepository;
    private final ProductFlashSaleRepository flashSaleRepository;

    @Override
    public BaseResponse createUnit(UUID productId, List<CreateUnitRequest> request) {

        if(request == null){
            throw new BadRequestException("Field must be fill");
        }
        Product product = productRepository.findById(productId).orElseThrow(() -> new NotFoundException("Product not found!!"));
        List<ProductUnit> unitList = new ArrayList<>();

        for(CreateUnitRequest unit : request){
            if(productUnitRepository.existsByUnitAndQuantity(
                    unit.getUnit(),
                    unit.getConvertQuantity(),
                    productId)
            ){
                throw new ConflictException("unit Already Exists");
            }
            ProductUnit createUnit = ProductUnit.builder()
                    .convertQuantity(unit.getConvertQuantity())
                    .status(ProductionStatus.AVAILABLE)
                    .unitBasePrice(unit.getBasePrice())
                    .unitSellPrice(unit.getSellPrice())
                    .unit(unit.getUnit())
                    .product(product)
                    .build();

            product.addProductUnit(createUnit);
            productUnitRepository.save(createUnit);

            unitList.add(createUnit);
        }

        List<CreateUnitResponse> data = unitList.stream()
                .map(unit -> {
                    return CreateUnitResponse.builder()
                            .convertUnit(unit.getConvertQuantity())
                            .basePrice(unit.getUnitBasePrice())
                            .sellPrice(unit.getUnitSellPrice())
                            .unit(unit.getUnit())
                            .build();
                }).collect(Collectors.toList());

        return BaseResponse.builder()
                .status(HttpStatus.CREATED.value())
                .code(HttpStatus.CREATED)
                .message("Product units created successfully")
                .data(data)
                .build();

    }


    @Override
    public List<GetProductUnitResponse> getUnit(List<UUID> id, UUID productId) {
        List<GetProductUnitResponse> unitListResponse = new ArrayList<>();
        Map<UUID, ProductFlashSale> salesByUnit = flashSaleRepository.findRunningForUnits(id,
                        List.of(FlashSaleStatus.ACTIVE, FlashSaleStatus.SCHEDULED),
                        LocalDateTime.now(ProductFlashSale.STORE_ZONE)).stream()
                .collect(Collectors.toMap(sale -> sale.getProductUnit().getId(), sale -> sale));
        for(UUID unitId : id){
            ProductUnit unit  = productUnitRepository.findByIdAndProduct_Id(unitId,productId).orElseThrow(() -> new NotFoundException("Product unit not found"));
            ProductFlashSale sale = salesByUnit.get(unitId);
            GetProductUnitResponse dto = GetProductUnitResponse.builder()
                    .unitId(unit.getId())
                    .unit(unit.getUnit())
                    .status(unit.getStatus())
                    .price(sale != null ? sale.getFlashSalePrice() : unit.getUnitSellPrice())
                    .originalPrice(unit.getUnitSellPrice())
                    .isFlashSale(sale != null)
                    .flashSaleEndDate(sale != null
                            ? sale.getEndFlashSaleDate().atZone(ProductFlashSale.STORE_ZONE).toOffsetDateTime()
                            : null)
                    .build();

            unitListResponse.add(dto);
        }

        return unitListResponse;
    }
}
