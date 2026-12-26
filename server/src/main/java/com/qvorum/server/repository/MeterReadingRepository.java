package com.qvorum.server.repository;

import com.qvorum.server.model.MeterReading;
import com.qvorum.server.model.MeterType;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MeterReadingRepository extends JpaRepository<MeterReading, Long> {

    List<MeterReading> findByMeterIdOrderByMonthDesc(Long meterId);

    Optional<MeterReading> findFirstByMeterIdOrderByMonthDesc(Long meterId);

    Optional<MeterReading> findFirstByMeterIdAndMonthBeforeOrderByMonthDesc(Long meterId, LocalDate month);

    Optional<MeterReading> findByMeterIdAndMonth(Long meterId, LocalDate month);

    List<MeterReading> findByMeterIdInAndMonth(Collection<Long> meterIds, LocalDate month);

    @Query("SELECT new com.qvorum.server.repository.MonthlyConsumption(reading.month, SUM(reading.consumption)) "
            + "FROM MeterReading reading JOIN Meter meter ON meter.id = reading.meterId "
            + "WHERE meter.apartment.association.id = :associationId AND meter.type = :type "
            + "AND reading.month BETWEEN :from AND :to GROUP BY reading.month")
    List<MonthlyConsumption> sumConsumption(Long associationId, MeterType type, LocalDate from, LocalDate to);

    boolean existsByMeterId(Long meterId);

    @Query("SELECT reading FROM MeterReading reading WHERE reading.meterId IN :meterIds AND reading.month = "
            + "(SELECT MAX(other.month) FROM MeterReading other WHERE other.meterId = reading.meterId)")
    List<MeterReading> findLastReadingsOf(Collection<Long> meterIds);
}
