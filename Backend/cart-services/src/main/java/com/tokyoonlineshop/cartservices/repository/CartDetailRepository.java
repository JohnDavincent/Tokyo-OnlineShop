package com.tokyoonlineshop.cartservices.repository;

import com.tokyoonlineshop.cartservices.entity.CartDetail;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public interface CartDetailRepository extends JpaRepository<CartDetail, UUID> {

    boolean existsByProductId(UUID productId);

    List<CartDetail> findByCart_Id(UUID cartId);
    void deleteAllByCart_userId(UUID userId);

    /** Touches only the price, so a quantity changed at the same moment is not overwritten. */
    @Transactional
    @Modifying(clearAutomatically = true)
    @Query("UPDATE CartDetail c SET c.unitPrice = :price, c.subTotal = c.quantity * :price WHERE c.id = :id")
    void updatePrice(@Param("id") UUID id, @Param("price") BigDecimal price);
}
