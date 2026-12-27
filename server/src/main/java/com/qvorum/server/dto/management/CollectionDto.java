package com.qvorum.server.dto.management;

import java.time.YearMonth;

public record CollectionDto(YearMonth month, long collected, long outstanding) {
}
