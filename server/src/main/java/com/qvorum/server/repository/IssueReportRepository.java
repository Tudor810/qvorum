package com.qvorum.server.repository;

import com.qvorum.server.model.IssueReport;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IssueReportRepository extends JpaRepository<IssueReport, Long> {

    @EntityGraph(attributePaths = {"apartment", "serviceCompany", "history"})
    List<IssueReport> findByApartmentIdOrderByCreatedAtDescIdDesc(Long apartmentId);

    Optional<IssueReport> findByIdAndAssociationId(Long id, Long associationId);
}
