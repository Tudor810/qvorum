package com.qvorum.server.repository;

import com.qvorum.server.model.Meter;
import com.qvorum.server.model.MeterType;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface MeterRepository extends JpaRepository<Meter, Long> {

    List<Meter> findByApartmentIdAndRemovedAtIsNullOrderById(Long apartmentId);

    List<Meter> findByApartmentIdInAndRemovedAtIsNullOrderById(Collection<Long> apartmentIds);

    List<Meter> findByApartmentAssociationIdAndTypeIn(Long associationId, Collection<MeterType> types);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<Meter> findAndLockByApartmentIdAndRemovedAtIsNull(Long apartmentId);

    Optional<Meter> findFirstBySerialNumberIgnoreCase(String serialNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Meter> findAndLockByIdAndRemovedAtIsNull(Long id);
}
