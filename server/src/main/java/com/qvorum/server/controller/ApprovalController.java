package com.qvorum.server.controller;

import com.qvorum.server.dto.management.ApprovalRequestDto;
import com.qvorum.server.dto.management.DecisionRequest;
import com.qvorum.server.model.ApprovalStatus;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.management.ApprovalService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/approvals")
public class ApprovalController {

    private final ApprovalService approvalService;

    public ApprovalController(ApprovalService approvalService) {
        this.approvalService = approvalService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('PRESIDENT', 'ADMINISTRATOR')")
    public List<ApprovalRequestDto> list(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(defaultValue = "PENDING") ApprovalStatus status) {
        return approvalService.list(currentUser, status);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('PRESIDENT')")
    public ApprovalRequestDto decide(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody DecisionRequest request) {
        return approvalService.decide(currentUser, id, request);
    }
}
