package com.qvorum.server.repository;

import java.math.BigDecimal;
import java.time.LocalDate;

public record MonthlyConsumption(LocalDate month, BigDecimal value) {
}
