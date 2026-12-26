package com.qvorum.server.repository;

import java.time.LocalDate;

public record MonthlyCollection(LocalDate month, Long collected, Long outstanding) {
}
