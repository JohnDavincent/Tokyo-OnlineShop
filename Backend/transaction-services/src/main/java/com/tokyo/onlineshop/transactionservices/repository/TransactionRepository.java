package com.tokyo.onlineshop.transactionservices.repository;
import com.tokyo.onlineshop.transactionservices.entity.Transaction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, UUID>, JpaSpecificationExecutor<Transaction> {
    @Query(
            """
            SELECT t.dailyTransactionNumber
            FROM Transaction t
            ORDER BY t.createdAt DESC
            LIMIT 1
            """
    )
    Integer findLastDailyTransaction();
    @Query(value = "SELECT 1 FROM pg_advisory_xact_lock(hashtext('tokyo-go.order-number'))", nativeQuery = true)
    int lockOrderNumber();

    Optional<Transaction> findByUserIdAndOrderId(UUID userId, String orderId);

    // Both schemas are in the same PostgreSQL database. Consume the exact cart
    // snapshot in the order transaction so rollback also restores the cart.
    @Modifying
    @Query(value = """
            DELETE FROM cart_service.cart_details item
            USING cart_service.carts cart
            WHERE cart.id = item.cart_id AND cart.user_id = :userId
              AND item.id = :itemId AND item.product_id = :productId
              AND item.product_unit_id = :unitId AND item.quantity = :quantity
              AND item.unit_price = :price
            """, nativeQuery = true)
    int consumeCartItem(@Param("userId") UUID userId, @Param("itemId") UUID itemId,
                        @Param("productId") UUID productId, @Param("unitId") UUID unitId,
                        @Param("quantity") int quantity, @Param("price") BigDecimal price);
}


