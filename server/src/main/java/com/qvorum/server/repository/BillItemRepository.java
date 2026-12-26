package com.qvorum.server.repository;

import com.qvorum.server.model.BillItem;
import com.qvorum.server.model.BillItemStatus;
import com.qvorum.server.model.BillStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BillItemRepository extends JpaRepository<BillItem, Long> {

    @EntityGraph(attributePaths = {"bill", "apartment", "lines", "lines.invoice"})
    List<BillItem> findByApartmentIdAndBillStatusOrderByBillMonthDesc(Long apartmentId, BillStatus status);

    Optional<BillItem> findByApartmentIdAndBillStatusAndBillMonth(
            Long apartmentId, BillStatus status, LocalDate month);

    @EntityGraph(attributePaths = {"bill", "apartment.staircase", "lines", "lines.invoice"})
    List<BillItem> findByBillId(Long billId);

    @EntityGraph(attributePaths = "bill")
    List<BillItem> findByBillAssociationIdAndBillStatusAndStatusAndBillMonthBefore(
            Long associationId, BillStatus billStatus, BillItemStatus status, LocalDate month);

    boolean existsByApartmentId(Long apartmentId);
}
