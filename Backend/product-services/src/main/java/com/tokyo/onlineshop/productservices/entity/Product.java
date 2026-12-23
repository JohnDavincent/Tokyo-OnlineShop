package com.tokyo.onlineshop.productservices.entity;

import com.tokyo.common.entity.BaseEntity;
import com.tokyo.common.ProductionStatus;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@AllArgsConstructor
@NoArgsConstructor
@Data
@Builder
@EqualsAndHashCode(callSuper = true)
@Entity
@Table(name = "products")
public class Product extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "product_name")
    private String name;

    @Column(name = "sku")
    private String sku;

    @Column(name = "description")
    private String description;

    @Column(name = "stock")
    private Integer stock;

    @Column(name = "base_wight_unit")
    private Integer baseWeightUnit;

    @Column(name = "base_unit")
    private String baseUnit;

    @Column(name = "is_featured_page")
    private boolean isFeaturedPage;

    @Enumerated(EnumType.STRING)
    @Column(name = "Product_status")
    private ProductionStatus status;

    @Column(name = "total_sold")
    @Builder.Default
    private Long totalSold = 0L;

    @Column(name = "new_marked_at")
    private LocalDateTime newMarkedAt;

    @Column(name = "is_hot")
    @Builder.Default
    private Boolean isHot = false;

    @OneToMany(mappedBy = "product", fetch = FetchType.LAZY,cascade = {CascadeType.PERSIST,CascadeType.MERGE})
    private List<ProductUnit> productUnitList = new ArrayList<>();

    @OneToMany(mappedBy = "product", fetch = FetchType.LAZY, cascade = {CascadeType.PERSIST,CascadeType.MERGE})
    private List<ProductImage> productImageList = new ArrayList<>();

    @ManyToOne
    @JoinColumn(name = "categories_id")
    private Category category;

    @ManyToOne
    @JoinColumn(name = "brands_id")
    private Brand brand;

    @ManyToOne
    @JoinColumn(name = "product_group_id")
    private ProductGroup productGroup;

    @Column(name = "variant_name")
    private String variantName;

    @Builder.Default
    @Column(name = "is_flash_sale")
    private Boolean isFlashSale = false;

    public void addProductUnit(ProductUnit unit){
        productUnitList.add(unit);
    }

    public void addProductImage(ProductImage image){
        productImageList.add(image);
    }


}
