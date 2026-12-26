package com.qvorum.server.controller;

import com.qvorum.server.dto.management.CollectionDto;
import com.qvorum.server.dto.management.ConsumptionDto;
import com.qvorum.server.dto.management.ExpenseDto;
import com.qvorum.server.model.MeterType;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.management.StatisticsService;
import java.time.YearMonth;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/statistics")
@PreAuthorize("hasAnyRole('ADMINISTRATOR', 'PRESIDENT')")
public class StatisticsController {

    private final StatisticsService statisticsService;

    public StatisticsController(StatisticsService statisticsService) {
        this.statisticsService = statisticsService;
    }

    @GetMapping("/consumption")
    public List<ConsumptionDto> consumption(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) YearMonth from,
            @RequestParam(required = false) YearMonth to,
            @RequestParam(required = false) MeterType meterType) {
        return statisticsService.consumption(currentUser, from, to, meterType);
    }

    @GetMapping("/expenses")
    public List<ExpenseDto> expenses(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) YearMonth from,
            @RequestParam(required = false) YearMonth to) {
        return statisticsService.expenses(currentUser, from, to);
    }

    @GetMapping("/collections")
    public List<CollectionDto> collections(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) YearMonth from,
            @RequestParam(required = false) YearMonth to) {
        return statisticsService.collections(currentUser, from, to);
    }
}
