package com.qvorum.server.controller;

import com.qvorum.server.dto.OnlinePaymentDto;
import com.qvorum.server.dto.OnlinePaymentRequest;
import com.qvorum.server.dto.PaymentDto;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.PaymentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/online")
    @PreAuthorize("hasRole('RESIDENT')")
    @ResponseStatus(HttpStatus.CREATED)
    public OnlinePaymentDto start(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody OnlinePaymentRequest request) {
        return paymentService.start(currentUser, request);
    }

    @PostMapping("/{id}/confirm")
    @PreAuthorize("hasRole('RESIDENT')")
    public PaymentDto confirm(@AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        return paymentService.confirm(currentUser, id);
    }
}
