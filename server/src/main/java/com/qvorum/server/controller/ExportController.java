package com.qvorum.server.controller;

import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.management.ExportService;
import java.time.LocalDate;
import java.time.YearMonth;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/exports")
@PreAuthorize("hasRole('ADMINISTRATOR')")
public class ExportController {

    private final ExportService exportService;

    public ExportController(ExportService exportService) {
        this.exportService = exportService;
    }

    @GetMapping("/bill")
    public ResponseEntity<String> exportBill(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @RequestParam YearMonth month) {
        return CsvResponse.of(exportService.exportBill(currentUser, month));
    }

    @GetMapping("/payments")
    public ResponseEntity<String> exportPayments(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return CsvResponse.of(exportService.exportPayments(currentUser, from, to));
    }

    @GetMapping("/arrears")
    public ResponseEntity<String> exportArrears(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return CsvResponse.of(exportService.exportArrears(currentUser, date));
    }
}
