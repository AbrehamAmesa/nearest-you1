package com.nearestyou.repository;

import com.nearestyou.entity.ProviderDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ProviderDocumentRepository extends JpaRepository<ProviderDocument, Long> {
    List<ProviderDocument> findByRegistrationIdOrderByIdAsc(Long registrationId);
    List<ProviderDocument> findByRegistrationIdInOrderByRegistrationIdAscIdAsc(Collection<Long> registrationIds);
    void deleteByRegistrationId(Long registrationId);
    void deleteByRequirementId(Long requirementId);
}
