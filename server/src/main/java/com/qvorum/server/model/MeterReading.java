package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

@Entity
@Table(name = "meter_readings")
public class MeterReading {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long meterId;

    private LocalDate month;

    private BigDecimal value;

    private BigDecimal consumption;

    private String photoPath;

    private LocalDateTime submittedAt;

    protected MeterReading() {
    }

    public MeterReading(Long meterId, LocalDate month) {
        this.meterId = meterId;
        this.month = month;
    }

    public void record(BigDecimal newValue, BigDecimal newConsumption, String newPhotoPath) {
        this.value = newValue;
        this.consumption = newConsumption;
        this.photoPath = newPhotoPath;
        this.submittedAt = LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS);
    }

    public Long getId() { return id; }
    public Long getMeterId() { return meterId; }
    public LocalDate getMonth() { return month; }
    public BigDecimal getValue() { return value; }
    public BigDecimal getConsumption() { return consumption; }
    public String getPhotoPath() { return photoPath; }
    public LocalDateTime getSubmittedAt() { return submittedAt; }
}
