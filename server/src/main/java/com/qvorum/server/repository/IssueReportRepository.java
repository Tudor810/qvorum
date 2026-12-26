package com.qvorum.server.repository;

import com.qvorum.server.model.IssueReport;
import com.qvorum.server.model.IssueStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface IssueReportRepository extends JpaRepository<IssueReport, Long> {

    @EntityGraph(attributePaths = {"apartment", "serviceCompany", "history"})
    List<IssueReport> findByApartmentIdOrderByCreatedAtDescIdDesc(Long apartmentId);

    @EntityGraph(attributePaths = {"apartment", "serviceCompany", "history"})
    List<IssueReport> findByAssociationIdOrderByCreatedAtDescIdDesc(Long associationId);

    Optional<IssueReport> findByIdAndAssociationId(Long id, Long associationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<IssueReport> findAndLockByIdAndAssociationId(Long id, Long associationId);

    boolean existsByServiceCompanyIdAndStatus(Long serviceCompanyId, IssueStatus status);
}
