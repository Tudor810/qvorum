package com.qvorum.server.controller;

import com.qvorum.server.dto.building.OccupancyDto;
import com.qvorum.server.dto.building.OccupancyRequest;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.OccupancyService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/apartments/{apartmentId}/occupancy")
public class OccupancyController {

    private final OccupancyService occupancyService;

    public OccupancyController(OccupancyService occupancyService) {
        this.occupancyService = occupancyService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('RESIDENT', 'ADMINISTRATOR')")
    public OccupancyDto getCurrent(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long apartmentId) {
        return occupancyService.getCurrent(currentUser, apartmentId);
    }

    @PutMapping
    @PreAuthorize("hasRole('RESIDENT')")
    public OccupancyDto declare(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long apartmentId,
            @Valid @RequestBody OccupancyRequest request) {
        return occupancyService.declare(currentUser, apartmentId, request);
    }
}
