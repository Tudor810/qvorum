package com.qvorum.server.dto.building;

import com.qvorum.server.model.MeterReading;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;

public record MeterReadingDto(
        Long id,
        Long meterId,
        YearMonth month,
        BigDecimal value,
        BigDecimal consumption,
        String photoUrl,
        Instant submittedAt) {

    public static MeterReadingDto from(MeterReading reading, String photoUrl) {
        return new MeterReadingDto(
                reading.getId(),
                reading.getMeterId(),
                YearMonth.from(reading.getMonth()),
                reading.getValue(),
                reading.getConsumption(),
                photoUrl,
                reading.getSubmittedAt().toInstant(ZoneOffset.UTC));
    }
}
