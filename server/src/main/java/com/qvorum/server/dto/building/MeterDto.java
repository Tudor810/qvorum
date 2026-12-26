package com.qvorum.server.dto.building;

import com.qvorum.server.model.Meter;
import com.qvorum.server.model.MeterType;

public record MeterDto(Long id, MeterType type, String serialNumber, MeterReadingDto lastReading) {

    public static MeterDto from(Meter meter, MeterReadingDto lastReading) {
        return new MeterDto(meter.getId(), meter.getType(), meter.getSerialNumber(), lastReading);
    }
}
