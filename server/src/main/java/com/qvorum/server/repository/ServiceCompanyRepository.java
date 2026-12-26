package com.qvorum.server.repository;

import com.qvorum.server.model.ServiceCompany;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface ServiceCompanyRepository extends JpaRepository<ServiceCompany, Long> {

    List<ServiceCompany> findByAssociationId(Long associationId);

    @Lock(LockModeType.PESSIMISTIC_READ)
    Optional<ServiceCompany> findAndShareByIdAndAssociationId(Long id, Long associationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ServiceCompany> findAndLockByIdAndAssociationId(Long id, Long associationId);
}
