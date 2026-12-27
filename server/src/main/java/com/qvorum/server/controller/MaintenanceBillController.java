package com.qvorum.server.controller;

import com.qvorum.server.dto.billing.BillRequest;
import com.qvorum.server.dto.billing.MaintenanceBillDto;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.billing.BillPublishingService;
import jakarta.validation.Valid;
import java.time.YearMonth;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/bills")
public class MaintenanceBillController {

    private final BillPublishingService billPublishingService;

    public MaintenanceBillController(BillPublishingService billPublishingService) {
        this.billPublishingService = billPublishingService;
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    @ResponseStatus(HttpStatus.CREATED)
    public MaintenanceBillDto generate(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody BillRequest request) {
        return billPublishingService.generate(currentUser, request);
    }

    @GetMapping("/{month}")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR', 'PRESIDENT')")
    public MaintenanceBillDto get(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable YearMonth month) {
        return billPublishingService.get(currentUser, month);
    }

    @PostMapping("/{id}/publish")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public MaintenanceBillDto publish(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        return billPublishingService.publish(currentUser, id);
    }
}
