package com.qvorum.server.repository;

import com.qvorum.server.model.OccupancyDeclaration;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OccupancyDeclarationRepository extends JpaRepository<OccupancyDeclaration, Long> {

    Optional<OccupancyDeclaration> findFirstByApartmentIdOrderByIdDesc(Long apartmentId);

    @Query(value = "SELECT EXISTS (SELECT 1 FROM maintenance_bills WHERE association_id = :associationId "
            + "AND status = 'PUBLISHED' AND month >= :month)", nativeQuery = true)
    boolean isBilledFrom(Long associationId, LocalDate month);
}
