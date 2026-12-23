package com.tokyo.onlineshop.productservices.repository;

import com.tokyo.onlineshop.productservices.ImageStatus;
import com.tokyo.onlineshop.productservices.entity.ProductImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ProductImageRepository extends JpaRepository<ProductImage, UUID> {
    public boolean existsByUrl(String url);

    @Query(
            """
            SELECT pi.url
            FROM ProductImage pi
            WHERE pi.product.id = :productId
            ORDER BY pi.isPrimary DESC NULLS LAST
            LIMIT 1
            """
    )
    String getUrl(UUID productId);

    void deleteByProduct_Id(UUID productId);

}
