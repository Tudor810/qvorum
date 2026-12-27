package com.qvorum.server.service.billing;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class PenaltyTest {

    @ParameterizedTest
    @CsvSource({
        "21000, 0.2, 2026-10-20, 30, 2026-10-20, 0",
        "21000, 0.2, 2026-10-20, 30, 2026-11-19, 0",
        "21000, 0.2, 2026-10-20, 30, 2026-11-20, 42",
        "21000, 0.2, 2026-10-20, 30, 2026-12-05, 672",
        "20782, 0.2, 2026-10-20, 30, 2026-12-05, 665",
        "21000, 0.15, 2026-10-20, 0, 2026-10-30, 315",
        "21000, 0, 2026-10-20, 0, 2027-10-20, 0",
        "125, 0.2, 2026-10-20, 0, 2026-10-22, 1",
        "21000, 0.2, 2026-01-20, 30, 2028-01-20, 21000",
        "21000, 0.2, 2026-10-20, 30, 2026-10-01, 0"
    })
    void penaltyGrowsWithEachDayAfterTheGracePeriodUpToTheAmount(
            long amount, BigDecimal rate, LocalDate dueDate, int graceDays, LocalDate today, long expected) {
        assertThat(Penalty.calculate(amount, rate, dueDate, graceDays, today)).isEqualTo(expected);
    }
}
