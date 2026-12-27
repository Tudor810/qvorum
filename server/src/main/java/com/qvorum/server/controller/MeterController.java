package com.qvorum.server.controller;

import com.qvorum.server.dto.building.MeterDto;
import com.qvorum.server.dto.building.MeterReadingDto;
import com.qvorum.server.dto.building.ReadingRequest;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.MeterService;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class MeterController {

    private final MeterService meterService;

    public MeterController(MeterService meterService) {
        this.meterService = meterService;
    }

    @GetMapping("/apartments/{apartmentId}/meters")
    @PreAuthorize("hasAnyRole('RESIDENT', 'ADMINISTRATOR')")
    public List<MeterDto> listMeters(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long apartmentId) {
        return meterService.listMeters(currentUser, apartmentId);
    }

    @GetMapping("/meters/{meterId}/readings")
    @PreAuthorize("hasAnyRole('RESIDENT', 'ADMINISTRATOR')")
    public List<MeterReadingDto> listReadings(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long meterId) {
        return meterService.listReadings(currentUser, meterId);
    }

    @PostMapping(path = "/meters/{meterId}/readings", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('RESIDENT')")
    @ResponseStatus(HttpStatus.CREATED)
    public MeterReadingDto submitReading(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long meterId,
            @Valid @ModelAttribute ReadingRequest request) {
        return meterService.submitReading(currentUser, meterId, request);
    }
}
