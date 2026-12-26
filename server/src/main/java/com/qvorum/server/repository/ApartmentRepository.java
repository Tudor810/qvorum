package com.qvorum.server.repository;

import com.qvorum.server.model.Apartment;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface ApartmentRepository extends JpaRepository<Apartment, Long> {

    Optional<Apartment> findByIdAndAssociationId(Long id, Long associationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Apartment> findAndLockById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Apartment> findAndLockByIdAndAssociationId(Long id, Long associationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<Apartment> findAndLockByAssociationIdOrderById(Long associationId);

    @EntityGraph(attributePaths = "staircase")
    List<Apartment> findByAssociationId(Long associationId);

    Optional<Apartment> findFirstByAssociationIdAndNumberIgnoreCase(Long associationId, String number);

    @Query(value = "SELECT r.photo_path FROM meter_readings r JOIN meters m ON m.id = r.meter_id "
            + "WHERE m.apartment_id = :apartmentId AND r.photo_path IS NOT NULL "
            + "UNION ALL SELECT i.photo_path FROM issue_reports i "
            + "WHERE i.apartment_id = :apartmentId AND i.photo_path IS NOT NULL", nativeQuery = true)
    List<String> findPhotoPathsOf(Long apartmentId);

    boolean existsByStaircaseId(Long staircaseId);

    long countByAssociationId(Long associationId);
}
