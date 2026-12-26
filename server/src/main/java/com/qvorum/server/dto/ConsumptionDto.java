package com.qvorum.server.dto;

import java.math.BigDecimal;
import java.time.YearMonth;

public record ConsumptionDto(YearMonth month, BigDecimal value, String unit) {
}
