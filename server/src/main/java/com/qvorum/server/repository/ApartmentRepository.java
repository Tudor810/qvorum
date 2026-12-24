package com.qvorum.server.repository;

import com.qvorum.server.model.Apartment;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApartmentRepository extends JpaRepository<Apartment, Long> {

    Optional<Apartment> findByIdAndAssociationId(Long id, Long associationId);

    long countByAssociationId(Long associationId);
}
