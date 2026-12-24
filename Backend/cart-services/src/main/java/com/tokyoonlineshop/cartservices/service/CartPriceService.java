package com.tokyoonlineshop.cartservices.service;

import com.tokyoonlineshop.cartservices.client.ProductClient;
import com.tokyoonlineshop.cartservices.dto.GetProductUnitResponse;
import com.tokyoonlineshop.cartservices.entity.CartDetail;
import com.tokyoonlineshop.cartservices.repository.CartDetailRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

/** Keeps saved cart prices equal to the current price, so flash sales start and end in the cart too. */
@Service
@RequiredArgsConstructor
public class CartPriceService {

    private final CartDetailRepository cartDetailRepository;
    private final ProductClient productClient;

    public Map<UUID, GetProductUnitResponse> currentUnits(List<CartDetail> items) {
        Map<UUID, List<UUID>> unitIdsByProduct = items.stream()
                .collect(Collectors.groupingBy(
                        CartDetail::getProductId,
                        Collectors.mapping(CartDetail::getProductUnitId, Collectors.toList())
                ));
        return unitIdsByProduct.entrySet().stream()
                .flatMap(entry -> productClient.getUnit(entry.getValue(), entry.getKey()).stream())
                .collect(Collectors.toMap(GetProductUnitResponse::getUnitId, unit -> unit, (first, second) -> first));
    }

    /** Saves prices that changed and returns the cart items as they are now. */
    public List<CartDetail> refresh(UUID cartId, List<CartDetail> items, Map<UUID, GetProductUnitResponse> units) {
        boolean changed = false;
        for (CartDetail item : items) {
            GetProductUnitResponse unit = units.get(item.getProductUnitId());
            if (unit == null || unit.getPrice() == null) continue;
            BigDecimal subTotal = unit.getPrice().multiply(BigDecimal.valueOf(item.getQuantity()));
            if (unit.getPrice().compareTo(item.getUnitPrice()) != 0
                    || item.getSubTotal() == null || subTotal.compareTo(item.getSubTotal()) != 0) {
                cartDetailRepository.updatePrice(item.getId(), unit.getPrice());
                changed = true;
            }
        }
        return changed ? cartDetailRepository.findByCart_Id(cartId) : items;
    }
}
