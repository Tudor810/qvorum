package com.qvorum.server.controller;

import com.qvorum.server.dto.billing.ArrearsRowDto;
import com.qvorum.server.dto.billing.BillItemDto;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.billing.ArrearsService;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/arrears")
@PreAuthorize("hasAnyRole('ADMINISTRATOR', 'PRESIDENT')")
public class ArrearsController {

    private final ArrearsService arrearsService;

    public ArrearsController(ArrearsService arrearsService) {
        this.arrearsService = arrearsService;
    }

    @GetMapping
    public List<ArrearsRowDto> list(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return arrearsService.list(currentUser, date);
    }

    @GetMapping("/{apartmentId}")
    public List<BillItemDto> get(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long apartmentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return arrearsService.get(currentUser, apartmentId, date);
    }
}
