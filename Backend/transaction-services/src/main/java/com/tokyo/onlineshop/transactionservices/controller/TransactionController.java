package com.tokyo.onlineshop.transactionservices.controller;

import com.tokyo.common.enums.DeliveryMethod;
import com.tokyo.common.dto.BaseResponse;
import com.tokyo.onlineshop.transactionservices.dto.AddTransactionRequest;
import com.tokyo.onlineshop.transactionservices.dto.DeliveryMethodDto;
import com.tokyo.onlineshop.transactionservices.service.TransactionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/tokyo/gropup/transaction")
public class TransactionController {

    private final TransactionService transactionService;

    @PostMapping()
    ResponseEntity<BaseResponse> createTransaction(@RequestBody(required = false) AddTransactionRequest request){
        BaseResponse response = transactionService.createTransaction(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/delivery-methods")
    ResponseEntity<BaseResponse> getDeliveryMethods() {
        List<DeliveryMethodDto> methods = Arrays.stream(DeliveryMethod.values())
                .map(method -> new DeliveryMethodDto(method.name(), method.getLabel(),
                        method.getDescription(), method.isRequiresAddress()))
                .toList();
        return ResponseEntity.ok(BaseResponse.builder()
                .status(HttpStatus.OK.value())
                .code(HttpStatus.OK)
                .message("Delivery methods retrieved successfully")
                .data(methods)
                .build());
    }

    @GetMapping("list")
    ResponseEntity<BaseResponse> getTransactionList(
            @RequestParam(name = "currentPage", defaultValue = "1") int currentPage,
            @RequestParam(name = "pageSize",defaultValue = "10") int pageSize,
            @RequestParam(name = "startDate", required = false) String startDate,
            @RequestParam(name = "endDate", required = false) String endDate
    ){
        BaseResponse response = transactionService.getTransactionList(currentPage,pageSize,startDate,endDate);
        return new ResponseEntity<>(response,response.code());
    }

    @GetMapping("/{transactionId}")
    ResponseEntity<BaseResponse> getTransactionDetail(@PathVariable UUID transactionId) {
        BaseResponse response = transactionService.getTransactionDetail(transactionId);
        return new ResponseEntity<>(response, response.code());
    }
}
