package com.qvorum.server.repository;

import com.qvorum.server.model.Apartment;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface ApartmentRepository extends JpaRepository<Apartment, Long> {

    Optional<Apartment> findByIdAndAssociationId(Long id, Long associationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Apartment> findAndLockById(Long id);

    long countByAssociationId(Long associationId);
}
