package com.qvorum.server.repository;

import com.qvorum.server.model.Invoice;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {

    List<Invoice> findByAssociationIdOrderByMonthDescIdDesc(Long associationId);

    List<Invoice> findByAssociationIdAndMonthOrderByIdDesc(Long associationId, LocalDate month);

    List<Invoice> findByAssociationIdAndMonthOrderById(Long associationId, LocalDate month);

    Optional<Invoice> findByIdAndAssociationId(Long id, Long associationId);
}
