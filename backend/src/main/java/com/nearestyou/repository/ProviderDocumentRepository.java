package com.nearestyou.repository;

import com.nearestyou.entity.ProviderDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface ProviderDocumentRepository extends JpaRepository<ProviderDocument, Long> {
    List<ProviderDocument> findByRegistrationIdOrderByIdAsc(Long registrationId);
    List<ProviderDocument> findByRegistrationIdInOrderByRegistrationIdAscIdAsc(Collection<Long> registrationIds);

    @Modifying(clearAutomatically = false, flushAutomatically = true)
    @Query("DELETE FROM ProviderDocument d WHERE d.registrationId = :registrationId")
    void deleteByRegistrationId(@Param("registrationId") Long registrationId);

    @Modifying(clearAutomatically = false, flushAutomatically = true)
    @Query("DELETE FROM ProviderDocument d WHERE d.requirementId = :requirementId")
    void deleteByRequirementId(@Param("requirementId") Long requirementId);
}
