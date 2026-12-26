package com.qvorum.server.repository;

import com.qvorum.server.model.Invoice;
import com.qvorum.server.model.InvoiceStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {

    List<Invoice> findByAssociationIdOrderByMonthDescIdDesc(Long associationId);

    List<Invoice> findByAssociationIdAndMonthOrderByIdDesc(Long associationId, LocalDate month);

    List<Invoice> findByAssociationIdAndMonthOrderById(Long associationId, LocalDate month);

    Optional<Invoice> findByIdAndAssociationId(Long id, Long associationId);

    @Query("SELECT new com.qvorum.server.repository.CategoryAmount(MIN(invoice.category), SUM(invoice.amount)) "
            + "FROM Invoice invoice WHERE invoice.associationId = :associationId AND invoice.status = :status "
            + "AND invoice.month BETWEEN :from AND :to GROUP BY LOWER(invoice.category) "
            + "ORDER BY SUM(invoice.amount) DESC, LOWER(invoice.category)")
    List<CategoryAmount> sumByCategory(Long associationId, InvoiceStatus status, LocalDate from, LocalDate to);
}
