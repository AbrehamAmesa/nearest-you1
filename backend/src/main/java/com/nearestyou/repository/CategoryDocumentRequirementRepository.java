package com.nearestyou.repository;

import com.nearestyou.entity.CategoryDocumentRequirement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CategoryDocumentRequirementRepository extends JpaRepository<CategoryDocumentRequirement, Long> {
    List<CategoryDocumentRequirement> findByCategoryIdOrderByIdAsc(Long categoryId);
    List<CategoryDocumentRequirement> findAllByOrderByCategoryIdAscIdAsc();
    List<CategoryDocumentRequirement> findByDocumentTypeId(Long documentTypeId);
    boolean existsByCategoryIdAndDocumentTypeId(Long categoryId, Long documentTypeId);
    long countByDocumentTypeId(Long documentTypeId);

    @Modifying(clearAutomatically = false, flushAutomatically = true)
    @Query("DELETE FROM CategoryDocumentRequirement r WHERE r.categoryId = :categoryId")
    void deleteByCategoryId(@Param("categoryId") Long categoryId);
}
