package com.qvorum.server.controller;

import com.qvorum.server.dto.IssueDto;
import com.qvorum.server.dto.IssueRequest;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.IssueService;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/issues")
public class IssueController {

    private final IssueService issueService;

    public IssueController(IssueService issueService) {
        this.issueService = issueService;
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
    @PreAuthorize("hasRole('RESIDENT')")
    public List<IssueDto> listOwn(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return issueService.listOwn(currentUser);
    }

    @GetMapping("/{id}")
    public IssueDto get(@AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        return issueService.get(currentUser, id);
    }
}
