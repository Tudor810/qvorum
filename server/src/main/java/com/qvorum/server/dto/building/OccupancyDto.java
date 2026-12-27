package com.qvorum.server.dto.building;

import com.qvorum.server.model.OccupancyDeclaration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;

public record OccupancyDto(Long apartmentId, int occupants, LocalDate validFrom, Instant declaredAt) {

    public static OccupancyDto from(OccupancyDeclaration declaration) {
        return new OccupancyDto(
                declaration.getApartmentId(),
                declaration.getOccupants(),
                declaration.getValidFrom(),
                declaration.getDeclaredAt().toInstant(ZoneOffset.UTC));
    }
}
