package com.qvorum.server.repository;

import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.MaintenanceBill;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface MaintenanceBillRepository extends JpaRepository<MaintenanceBill, Long> {

    boolean existsByAssociationIdAndStatusAndMonthGreaterThanEqual(
            Long associationId, BillStatus status, LocalDate month);

    Optional<MaintenanceBill> findByAssociationIdAndMonth(Long associationId, LocalDate month);

    Optional<MaintenanceBill> findByIdAndAssociationId(Long id, Long associationId);

    @Modifying
    @Query("DELETE FROM MaintenanceBill bill WHERE bill.associationId = :associationId "
            + "AND bill.month IN :months AND bill.status = com.qvorum.server.model.BillStatus.DRAFT")
    void deleteDrafts(Long associationId, Collection<LocalDate> months);
}
