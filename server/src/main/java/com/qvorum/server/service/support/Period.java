package com.qvorum.server.service.support;

import com.qvorum.server.exception.ApiException;
import com.qvorum.server.service.building.MeterService;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.springframework.http.HttpStatus;

public final class Period {

    static final LocalDate EARLIEST = LocalDate.of(2000, 1, 1);
    public static final LocalDate LATEST = LocalDate.of(2100, 1, 1);

    private Period() {
    }

    public static void check(LocalDate from, LocalDate to) {
        if (from == null || to == null || from.isAfter(to) || from.isBefore(EARLIEST) || to.isAfter(LATEST)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The period is invalid.");
        }
    }

    public static LocalDateTime startOf(LocalDate day) {
        return LocalDateTime.ofInstant(day.atStartOfDay(MeterService.BUILDING_TIME).toInstant(), ZoneOffset.UTC);
    }
}
