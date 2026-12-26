package com.qvorum.server.controller;

import com.qvorum.server.dto.community.AssignmentRequest;
import com.qvorum.server.dto.community.IssueDto;
import com.qvorum.server.dto.community.IssueRequest;
import com.qvorum.server.dto.community.IssueStatusRequest;
import com.qvorum.server.model.IssueCategory;
import com.qvorum.server.model.IssueStatus;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.community.IssueManagementService;
import com.qvorum.server.service.community.IssueService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/issues")
public class IssueController {

    private final IssueService issueService;
    private final IssueManagementService issueManagementService;

    public IssueController(IssueService issueService, IssueManagementService issueManagementService) {
        this.issueService = issueService;
        this.issueManagementService = issueManagementService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('RESIDENT')")
    @ResponseStatus(HttpStatus.CREATED)
    public IssueDto report(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @ModelAttribute IssueRequest request) {
        return issueService.report(currentUser, request);
    }

    @GetMapping
    public List<IssueDto> list(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) IssueStatus status,
            @RequestParam(required = false) IssueCategory category,
            @RequestParam(defaultValue = "false") boolean mine) {
        return issueService.list(currentUser, status, category, mine);
    }

    @PutMapping("/{id}/assignment")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public IssueDto assign(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody AssignmentRequest request) {
        return issueManagementService.assign(currentUser, id, request);
    }

    @PutMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public IssueDto changeStatus(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody IssueStatusRequest request) {
        return issueManagementService.changeStatus(currentUser, id, request);
    }

    @GetMapping("/{id}")
    public IssueDto get(@AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        return issueService.get(currentUser, id);
    }
}
