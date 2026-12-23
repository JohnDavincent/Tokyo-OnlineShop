package com.tokyo.onlineshop.productservices.repository;

import com.tokyo.onlineshop.productservices.entity.ProductGroup;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ProductGroupRepository extends JpaRepository<ProductGroup, UUID> {
    Optional<ProductGroup> findBySlug(String slug);
}
