package com.qvorum.server.controller;

import com.qvorum.server.dto.community.BallotRequest;
import com.qvorum.server.dto.community.VoteDto;
import com.qvorum.server.dto.community.VoteRequest;
import com.qvorum.server.dto.community.VoteResultsDto;
import com.qvorum.server.model.VoteStatus;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.community.VoteService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/votes")
public class VoteController {

    private final VoteService voteService;

    public VoteController(VoteService voteService) {
        this.voteService = voteService;
    }

    @GetMapping
    public List<VoteDto> list(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) VoteStatus status) {
        return voteService.list(currentUser, status);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    @ResponseStatus(HttpStatus.CREATED)
    public VoteDto create(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody VoteRequest request) {
        return voteService.create(currentUser, request);
    }

    @PostMapping("/{id}/close")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public VoteDto close(@AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        return voteService.close(currentUser, id);
    }

    @PostMapping("/{id}/ballots")
    @PreAuthorize("hasRole('RESIDENT')")
    @ResponseStatus(HttpStatus.CREATED)
    public VoteDto cast(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody BallotRequest request) {
        return voteService.cast(currentUser, id, request);
    }

    @GetMapping("/{id}/results")
    public VoteResultsDto getResults(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        return voteService.getResults(currentUser, id);
    }
}
