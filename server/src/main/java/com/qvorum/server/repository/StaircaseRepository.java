package com.qvorum.server.repository;

import com.qvorum.server.model.Staircase;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StaircaseRepository extends JpaRepository<Staircase, Long> {

    Optional<Staircase> findByIdAndAssociationId(Long id, Long associationId);
}
