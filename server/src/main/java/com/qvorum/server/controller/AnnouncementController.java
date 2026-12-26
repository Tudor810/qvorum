package com.qvorum.server.controller;

import com.qvorum.server.dto.community.AnnouncementDto;
import com.qvorum.server.dto.community.AnnouncementReadsDto;
import com.qvorum.server.dto.community.AnnouncementRequest;
import com.qvorum.server.dto.community.EditAnnouncementRequest;
import com.qvorum.server.model.AnnouncementType;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.community.AnnouncementService;
import jakarta.validation.Valid;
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
@RequestMapping("/announcements")
public class AnnouncementController {

    private final AnnouncementService announcementService;

    public AnnouncementController(AnnouncementService announcementService) {
        this.announcementService = announcementService;
    }

    @GetMapping
    public List<AnnouncementDto> list(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) AnnouncementType type) {
        return announcementService.list(currentUser, type);
    }

    @GetMapping("/{id}")
    public AnnouncementDto get(@AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        return announcementService.get(currentUser, id);
    }

    @PostMapping("/{id}/read")
    @PreAuthorize("hasRole('RESIDENT')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void confirmRead(@AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        announcementService.confirmRead(currentUser, id);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    @ResponseStatus(HttpStatus.CREATED)
    public AnnouncementDto publish(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody AnnouncementRequest request) {
        return announcementService.publish(currentUser, request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public AnnouncementDto edit(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody EditAnnouncementRequest request) {
        return announcementService.edit(currentUser, id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        announcementService.delete(currentUser, id);
    }

    @GetMapping("/{id}/reads")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR', 'PRESIDENT')")
    public AnnouncementReadsDto getReads(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        return announcementService.getReads(currentUser, id);
    }
}
