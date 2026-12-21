package com.tokyo.onlineshop.productservices.service;

import com.tokyo.common.dto.BaseResponse;
import com.tokyo.common.exception.BadRequestException;
import com.tokyo.common.exception.ConflictException;
import com.tokyo.common.exception.NotFoundException;
import com.tokyo.common.ProductionStatus;
import com.tokyo.onlineshop.productservices.dto.request.CreateCategoryRequest;
import com.tokyo.onlineshop.productservices.dto.response.CategoryListResponse;
import com.tokyo.onlineshop.productservices.dto.response.CreateCategoryImageResponse;
import com.tokyo.onlineshop.productservices.dto.response.CreateCategoryResponse;
import com.tokyo.onlineshop.productservices.dto.response.GetSubCategoryListResponse;
import com.tokyo.onlineshop.productservices.entity.Category;
import com.tokyo.onlineshop.productservices.helper.ImageFileHelper;
import com.tokyo.onlineshop.productservices.projection.SubCategoryProjection;
import com.tokyo.onlineshop.productservices.repository.CategoryRepository;
import com.tokyo.onlineshop.productservices.repository.ProductRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CategoryServiceImp implements CategoryService{

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final ImageFileHelper helper;

    @Value("${app.upload.dir-pc}")
    private String uploadDir;


    @Transactional
    @Override
    public BaseResponse CreateCategory(CreateCategoryRequest request) {
        if(request == null || request.getName() == null || request.getName().isBlank()){
            throw new BadRequestException("Please fill the field!");
        }

        if(categoryRepository.existsByName(request.getName())){
           throw new ConflictException("Category already register with that name");
        }


        String normalize = request.getName().strip();
        String slug = normalize.toLowerCase(Locale.ROOT).replaceAll("//s+","-");

        Category createCategory = Category.builder()
                .name(request.getName())
                .status(ProductionStatus.AVAILABLE)
                .imageurl("")
                .slug(slug)
                .build();

        if(request.getParent_id() != null) {
            if (!categoryRepository.existsById(request.getParent_id())) {
                throw new NotFoundException("Parent category not found");
            }
            createCategory.setParentId(request.getParent_id());

        }
        categoryRepository.save(createCategory);

        return BaseResponse.builder()
                .status(HttpStatus.CREATED.value())
                .code(HttpStatus.CREATED)
                .message("Category created successfully")
                .data(toResponse(createCategory))
                .build();
    }

    @Override
    @Transactional
    public BaseResponse updateCategory(UUID id, String name) {
        if (name == null || name.isBlank() || name.strip().length() > 255) {
            throw new BadRequestException("Category name must contain 1 to 255 characters");
        }
        String newName = name.strip();
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Category not found"));
        if (!newName.equals(category.getName())) {
            String slug = newName.toLowerCase(Locale.ROOT);
            if (categoryRepository.existsByNameAndIdNot(newName, id)
                    || categoryRepository.existsBySlugAndIdNot(slug, id)) {
                throw new ConflictException("Category already exists");
            }
            category.setName(newName);
            category.setSlug(slug);
        }

        return BaseResponse.builder()
                .status(HttpStatus.OK.value())
                .code(HttpStatus.OK)
                .message("Category updated successfully")
                .data(toResponse(category))
                .build();
    }

    private CreateCategoryResponse toResponse(Category category) {
        return CreateCategoryResponse.builder()
                .id(category.getId())
                .name(category.getName())
                .status(category.getStatus())
                .ParentCategory(category.getParentId())
                .slug(category.getSlug())
                .imageUrl(category.getImageurl())
                .build();
    }

    @Override
    public BaseResponse createImage(UUID categoryId, MultipartFile file) {
        Category existParentCategory = categoryRepository.findById(categoryId).orElseThrow(() -> new NotFoundException("Category Not Found"));
        try{
            Path uploadPath = Paths.get(uploadDir);
            Files.createDirectories(uploadPath);
            String fileName = helper.createImageFileName(existParentCategory.getSlug(),file);
            String url = "/image/category/" + fileName;
            Path target = uploadPath.resolve(fileName);
            file.transferTo(target.toFile());

            existParentCategory.setImageurl(url);

            categoryRepository.save(existParentCategory);
        }catch(IOException e){
            throw new BadRequestException("Failed to save the image");
        }

        CreateCategoryImageResponse data = CreateCategoryImageResponse.builder()
                .categoryName(existParentCategory.getName())
                .imageUrl(existParentCategory.getImageurl())
                .build();

        return BaseResponse.builder()
                .status(HttpStatus.CREATED.value())
                .code(HttpStatus.CREATED)
                .message("Category image added successfully")
                .data(data)
                .build();
    }

    @Override
    public BaseResponse getCategoryList() {
       List<Category> mainCategory = categoryRepository.getCategoryList();
       if(mainCategory == null || mainCategory.isEmpty()){
           throw new NotFoundException("Category is not found");
       }

       List<CategoryListResponse> data = mainCategory.stream()
               .map(category ->
                       {
                           return  CategoryListResponse.builder()
                                   .id(category.getId())
                                   .categoryName(category.getName())
                                   .imageUrl(category.getImageurl())
                                   .altText(category.getAlt_text())
                                   .build();
                       }
                 ).toList();

        return BaseResponse.builder()
                .status(HttpStatus.OK.value())
                .code(HttpStatus.OK)
                .message("Categories retrieved successfully")
                .data(data)
                .build();
    }

    @Override
    public BaseResponse getSubCategoryList(UUID parentId) {
        List<SubCategoryProjection> subCategoryList = categoryRepository.getSubCategoryBasedOnTheParent(parentId);
        if(subCategoryList == null || subCategoryList.isEmpty()){
            throw new NotFoundException("Sub category is empty");
        }
        List<GetSubCategoryListResponse> data = subCategoryList.stream()
                .map(subcategory -> GetSubCategoryListResponse.builder()
                        .subCategory(subcategory.getSubCategory())
                        .id(subcategory.getId())
                        .build()
                ).toList();

        return BaseResponse.builder()
                .status(HttpStatus.OK.value())
                .code(HttpStatus.OK)
                .message("Subcategories retrieved successfully")
                .data(data)
                .build();
    }

}
