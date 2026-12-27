package com.qvorum.server.controller;

import com.qvorum.server.dto.management.DeadlineDto;
import com.qvorum.server.dto.management.DeadlineRequest;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.management.DeadlineService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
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
@RequestMapping("/deadlines")
@PreAuthorize("hasRole('ADMINISTRATOR')")
public class DeadlineController {

    private final DeadlineService deadlineService;

    public DeadlineController(DeadlineService deadlineService) {
        this.deadlineService = deadlineService;
    }

    @GetMapping
    public List<DeadlineDto> list(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return deadlineService.list(currentUser, from, to);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DeadlineDto add(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody DeadlineRequest request) {
        return deadlineService.add(currentUser, request);
    }

    @PutMapping("/{id}")
    public DeadlineDto edit(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody DeadlineRequest request) {
        return deadlineService.edit(currentUser, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        deadlineService.delete(currentUser, id);
    }
}
