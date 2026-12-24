package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

@Entity
@Table(name = "occupancy_declarations")
public class OccupancyDeclaration {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long apartmentId;

    private int occupants;

    private LocalDate validFrom;

    private LocalDateTime declaredAt;

    protected OccupancyDeclaration() {
    }

    public OccupancyDeclaration(Long apartmentId, int occupants, LocalDate validFrom) {
        this.apartmentId = apartmentId;
        this.occupants = occupants;
        this.validFrom = validFrom;
        this.declaredAt = LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS);
    }

    public Long getId() { return id; }
    public Long getApartmentId() { return apartmentId; }
    public int getOccupants() { return occupants; }
    public LocalDate getValidFrom() { return validFrom; }
    public LocalDateTime getDeclaredAt() { return declaredAt; }
}
