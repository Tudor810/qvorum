package com.qvorum.server.service.building;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Association;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class ReadingPeriodTest {

    @ParameterizedTest
    @CsvSource({
        "31, 31, 2026-01-31", "31, 31, 2026-04-30", "31, 31, 2026-02-28", "30, 31, 2028-02-29",
        "1, 5, 2026-02-01", "1, 5, 2026-02-05", "25, 31, 2026-02-28"
    })
    void periodIsOpen(int startDay, int endDay, LocalDate today) {
        assertThatCode(() -> MeterService.checkPeriodIsOpen(association(startDay, endDay), today))
                .doesNotThrowAnyException();
    }

    @ParameterizedTest
    @CsvSource({"31, 31, 2026-01-30", "31, 31, 2026-04-29", "30, 31, 2028-02-28", "1, 5, 2026-02-06", "5, 9, 2026-02-04"})
    void periodIsClosed(int startDay, int endDay, LocalDate today) {
        assertThatThrownBy(() -> MeterService.checkPeriodIsOpen(association(startDay, endDay), today))
                .isInstanceOf(ApiException.class)
                .hasMessage("The reading period is closed.");
    }

    private static Association association(int startDay, int endDay) {
        return new Association(null, "Test", "Test street", "1", "1", 20, startDay, endDay, BigDecimal.ZERO, 0, 0);
    }
}
