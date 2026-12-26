package com.qvorum.server.repository;

import com.qvorum.server.model.MeterReading;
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

    boolean existsByMeterId(Long meterId);

    @Query("SELECT reading FROM MeterReading reading WHERE reading.meterId IN :meterIds AND reading.month = "
            + "(SELECT MAX(other.month) FROM MeterReading other WHERE other.meterId = reading.meterId)")
    List<MeterReading> findLastReadingsOf(Collection<Long> meterIds);
}
