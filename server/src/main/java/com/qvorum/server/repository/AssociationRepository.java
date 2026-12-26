package com.qvorum.server.repository;

import com.qvorum.server.model.Association;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface AssociationRepository extends JpaRepository<Association, Long> {

    boolean existsByIdAndAdministratorId(Long id, Long administratorId);

    @Lock(LockModeType.PESSIMISTIC_READ)
    Optional<Association> findAndShareById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Association> findAndLockByIdAndAdministratorId(Long id, Long administratorId);

    List<Association> findByAdministratorIdOrderByIdDesc(Long administratorId);

    Optional<Association> findFirstByFiscalCodeIn(Collection<String> fiscalCodes);

    void deleteByAdministratorId(Long administratorId);
}
