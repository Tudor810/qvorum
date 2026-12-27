package com.qvorum.server.repository;

import com.qvorum.server.model.ApprovalRequest;
import com.qvorum.server.model.ApprovalStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface ApprovalRequestRepository extends JpaRepository<ApprovalRequest, Long> {

    List<ApprovalRequest> findByAssociationIdAndStatusOrderByCreatedAtDescIdDesc(
            Long associationId, ApprovalStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ApprovalRequest> findAndLockByIdAndAssociationId(Long id, Long associationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<ApprovalRequest> findAndLockByInvoiceId(Long invoiceId);
}
