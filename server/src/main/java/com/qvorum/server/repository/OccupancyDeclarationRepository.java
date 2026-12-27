package com.qvorum.server.repository;

import com.qvorum.server.model.OccupancyDeclaration;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OccupancyDeclarationRepository extends JpaRepository<OccupancyDeclaration, Long> {

    Optional<OccupancyDeclaration> findFirstByApartmentIdOrderByIdDesc(Long apartmentId);

    @Query("SELECT declaration FROM OccupancyDeclaration declaration WHERE declaration.id IN "
            + "(SELECT MAX(other.id) FROM OccupancyDeclaration other "
            + "WHERE other.apartmentId IN :apartmentIds AND other.validFrom <= :month GROUP BY other.apartmentId)")
    List<OccupancyDeclaration> findDeclarationsValidIn(LocalDate month, Collection<Long> apartmentIds);

    @Query(value = "SELECT EXISTS (SELECT 1 FROM maintenance_bills WHERE association_id = :associationId "
            + "AND status = 'PUBLISHED' AND month >= :month)", nativeQuery = true)
    boolean isBilledFrom(Long associationId, LocalDate month);
}
