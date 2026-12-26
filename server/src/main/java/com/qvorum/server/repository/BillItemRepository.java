package com.qvorum.server.repository;

import com.qvorum.server.model.BillItem;
import com.qvorum.server.model.BillItemStatus;
import com.qvorum.server.model.BillStatus;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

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

    @EntityGraph(attributePaths = {"bill", "apartment.staircase", "lines", "lines.invoice"})
    @Query("SELECT item FROM BillItem item WHERE item.bill.associationId = :associationId "
            + "AND item.bill.status = com.qvorum.server.model.BillStatus.PUBLISHED AND item.bill.dueDate < :date "
            + "AND (item.status = com.qvorum.server.model.BillItemStatus.UNPAID OR (item.total > 0 AND "
            + "(SELECT MIN(payment.paidAt) FROM Payment payment "
            + "WHERE payment.status = com.qvorum.server.model.PaymentStatus.SUCCEEDED "
            + "AND payment.billItem.apartment = item.apartment "
            + "AND payment.billItem.bill.month >= item.bill.month) >= :endOfDate)) "
            + "ORDER BY item.bill.month DESC")
    List<BillItem> findLateItemsAt(Long associationId, LocalDate date, LocalDateTime endOfDate);

    @Query("SELECT item.apartment.id FROM BillItem item WHERE item.id = :id "
            + "AND item.bill.associationId = :associationId AND item.bill.status = :billStatus")
    Optional<Long> findApartmentIdOf(Long id, Long associationId, BillStatus billStatus);

    @Query("SELECT new com.qvorum.server.repository.MonthlyCollection(item.bill.month, "
            + "SUM(CASE WHEN item.status = com.qvorum.server.model.BillItemStatus.PAID "
            + "THEN item.total - item.arrears - item.penalties ELSE 0 END), "
            + "SUM(CASE WHEN item.status = com.qvorum.server.model.BillItemStatus.UNPAID "
            + "THEN item.total - item.arrears - item.penalties ELSE 0 END)) "
            + "FROM BillItem item WHERE item.bill.associationId = :associationId AND item.bill.status = :billStatus "
            + "AND item.bill.month BETWEEN :from AND :to GROUP BY item.bill.month")
    List<MonthlyCollection> sumCollections(Long associationId, BillStatus billStatus, LocalDate from, LocalDate to);

    boolean existsByApartmentId(Long apartmentId);
}
