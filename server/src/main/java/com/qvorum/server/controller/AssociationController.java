package com.qvorum.server.controller;

import com.qvorum.server.dto.building.AssociationDto;
import com.qvorum.server.dto.building.AssociationRequest;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.AssociationService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/associations")
@PreAuthorize("hasRole('ADMINISTRATOR')")
public class AssociationController {

    private final AssociationService associationService;

    public AssociationController(AssociationService associationService) {
        this.associationService = associationService;
    }

    @GetMapping
    public List<AssociationDto> list(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return associationService.list(currentUser);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AssociationDto add(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody AssociationRequest request) {
        return associationService.add(currentUser, request);
    }

    @PutMapping("/{id}")
    public AssociationDto edit(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody AssociationRequest request) {
        return associationService.edit(currentUser, id, request);
    }
}
