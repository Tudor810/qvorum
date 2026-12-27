package com.qvorum.server.controller;

import com.qvorum.server.dto.billing.InvoiceDto;
import com.qvorum.server.dto.billing.InvoiceRequest;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.billing.InvoiceService;
import jakarta.validation.Valid;
import java.time.YearMonth;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/invoices")
public class InvoiceController {

    private final InvoiceService invoiceService;

    public InvoiceController(InvoiceService invoiceService) {
        this.invoiceService = invoiceService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMINISTRATOR', 'PRESIDENT')")
    public List<InvoiceDto> list(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) YearMonth month) {
        return invoiceService.list(currentUser, month);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    @ResponseStatus(HttpStatus.CREATED)
    public InvoiceDto add(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody InvoiceRequest request) {
        return invoiceService.add(currentUser, request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public InvoiceDto edit(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody InvoiceRequest request) {
        return invoiceService.edit(currentUser, id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        invoiceService.delete(currentUser, id);
    }
}
