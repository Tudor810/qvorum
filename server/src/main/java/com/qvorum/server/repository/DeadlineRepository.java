package com.qvorum.server.repository;

import com.qvorum.server.model.Deadline;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface DeadlineRepository extends JpaRepository<Deadline, Long> {

    List<Deadline> findByAssociationIdAndDueDateBetweenOrderByDueDateAscIdAsc(
            Long associationId, LocalDate from, LocalDate to);

    List<Deadline> findByRemindedAtIsNullAndDueDateGreaterThanEqualOrderById(LocalDate today);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Deadline> findAndLockById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Deadline> findAndLockByIdAndAssociationId(Long id, Long associationId);
}
