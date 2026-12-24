package com.tokyo.onlineshop.productservices.repository;

import com.tokyo.onlineshop.productservices.entity.ProductFlashSale;
import com.tokyo.onlineshop.productservices.enums.FlashSaleStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProductFlashSaleRepository extends JpaRepository<ProductFlashSale, UUID> {
    Optional<ProductFlashSale> findByProductUnit_Id(UUID unitId);

    /** Compares dates as well as status, because the scheduler only updates status once an hour. */
    @Query("""
            SELECT fs FROM ProductFlashSale fs
            JOIN FETCH fs.productUnit u
            JOIN FETCH u.product p
            LEFT JOIN FETCH p.productImageList
            LEFT JOIN FETCH p.category
            LEFT JOIN FETCH p.brand
            LEFT JOIN FETCH p.productGroup
            WHERE fs.status IN :statuses
              AND fs.startFlashSaleDate <= :now
              AND fs.endFlashSaleDate > :now
            ORDER BY fs.endFlashSaleDate, p.name, u.convertQuantity
            """)
    List<ProductFlashSale> findRunning(@Param("statuses") List<FlashSaleStatus> statuses, @Param("now") LocalDateTime now);

    @Query("""
            SELECT fs FROM ProductFlashSale fs
            JOIN FETCH fs.productUnit u
            WHERE u.id IN :unitIds
              AND fs.status IN :statuses
              AND fs.startFlashSaleDate <= :now
              AND fs.endFlashSaleDate > :now
            """)
    List<ProductFlashSale> findRunningForUnits(@Param("unitIds") Collection<UUID> unitIds,
                                               @Param("statuses") List<FlashSaleStatus> statuses,
                                               @Param("now") LocalDateTime now);

    List<ProductFlashSale> findAllByStatusAndStartFlashSaleDateLessThanEqual(FlashSaleStatus status, LocalDateTime now);
    List<ProductFlashSale> findAllByStatusAndEndFlashSaleDateLessThanEqual(FlashSaleStatus status, LocalDateTime now);
}
