package com.qvorum.server.service.billing;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public final class Penalty {

    private static final int PERCENT_DECIMALS = 2;

    private Penalty() {
    }

    public static long calculate(
            long amountDue, BigDecimal percentPerDay, LocalDate dueDate, int graceDays, LocalDate today) {
        long daysLate = Math.max(0, ChronoUnit.DAYS.between(dueDate.plusDays(graceDays), today));
        long penalty = BigDecimal.valueOf(amountDue)
                .multiply(percentPerDay.movePointLeft(PERCENT_DECIMALS))
                .multiply(BigDecimal.valueOf(daysLate))
                .setScale(0, RoundingMode.HALF_UP)
                .longValueExact();
        return Math.min(penalty, amountDue);
    }
}
