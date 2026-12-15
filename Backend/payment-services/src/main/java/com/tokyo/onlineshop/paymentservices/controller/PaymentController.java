package com.tokyo.onlineshop.paymentservices.controller;

import com.tokyo.common.dto.BaseResponse;
import com.tokyo.common.exception.BadRequestException;
import com.tokyo.onlineshop.paymentservices.dto.ConfirmPaymentRequest;
import com.tokyo.onlineshop.paymentservices.dto.SelectPaymentMethodRequest;
import com.tokyo.onlineshop.paymentservices.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MultipartHttpServletRequest;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/tokyo/gropup/payment")
public class PaymentController {

    private final PaymentService paymentService;

    @GetMapping("/channels")
    public ResponseEntity<BaseResponse> getChannels() {
        BaseResponse response = paymentService.getChannels();
        return new ResponseEntity<>(response, response.code());
    }

    @GetMapping("/transaction/{transactionId}")
    public ResponseEntity<BaseResponse> getPaymentByTransaction(@PathVariable UUID transactionId) {
        BaseResponse response = paymentService.getPaymentByTransaction(transactionId);
        return new ResponseEntity<>(response, response.code());
    }

    @PostMapping("/{paymentId}/method")
    public ResponseEntity<BaseResponse> selectMethod(
            @PathVariable UUID paymentId,
            @Valid @RequestBody SelectPaymentMethodRequest request
    ) {
        BaseResponse response = paymentService.selectMethod(paymentId, request.getChannelCode());
        return new ResponseEntity<>(response, response.code());
    }

    @PostMapping(path = "/{paymentId}/proof", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<BaseResponse> uploadProof(
            @PathVariable UUID paymentId, MultipartHttpServletRequest request) {
        List<MultipartFile> files = request.getMultiFileMap().values().stream()
                .flatMap(List::stream)
                .toList();
        if (files.size() > 1) {
            throw new BadRequestException("Only one transfer proof photo is allowed");
        }
        if (files.isEmpty()) {
            throw new BadRequestException("Transfer proof photo is required");
        }
        MultipartFile file = files.getFirst();
        if (!"file".equals(file.getName()) && !"proof".equals(file.getName())) {
            throw new BadRequestException("Transfer proof photo must use the 'file' or 'proof' part");
        }

        BaseResponse response = paymentService.uploadTransferProof(paymentId, file);
        return new ResponseEntity<>(response, response.code());
    }

    @GetMapping("/{paymentId}/proof")
    public ResponseEntity<Resource> getProof(@PathVariable UUID paymentId) {
        return paymentService.getTransferProof(paymentId);
    }

    @PostMapping("/{paymentId}/confirm")
    public ResponseEntity<BaseResponse> confirmPayment(
            @PathVariable UUID paymentId,
            @Valid @RequestBody(required = false) ConfirmPaymentRequest request
    ) {
        BaseResponse response = paymentService.confirmPayment(paymentId, request);
        return new ResponseEntity<>(response, response.code());
    }
}
