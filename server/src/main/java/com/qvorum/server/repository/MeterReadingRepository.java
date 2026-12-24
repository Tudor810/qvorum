package com.qvorum.server.repository;

import com.qvorum.server.model.MeterReading;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MeterReadingRepository extends JpaRepository<MeterReading, Long> {

    List<MeterReading> findByMeterIdOrderByMonthDesc(Long meterId);

    Optional<MeterReading> findFirstByMeterIdOrderByMonthDesc(Long meterId);

    Optional<MeterReading> findFirstByMeterIdAndMonthBeforeOrderByMonthDesc(Long meterId, LocalDate month);

    Optional<MeterReading> findByMeterIdAndMonth(Long meterId, LocalDate month);
}
