package com.qvorum.server.dto.building;

import com.qvorum.server.model.Apartment;
import java.math.BigDecimal;
import java.util.List;

public record ApartmentDto(
        Long id,
        Long staircaseId,
        String number,
        int floor,
        BigDecimal area,
        BigDecimal share,
        int occupants,
        List<MeterDto> meters,
        String residentName) {

    public static ApartmentDto from(
            Apartment apartment, int occupants, List<MeterDto> meters, String residentName) {
        return new ApartmentDto(
                apartment.getId(), apartment.getStaircase().getId(), apartment.getNumber(), apartment.getFloor(),
                apartment.getArea(), apartment.getShare(), occupants, meters, residentName);
    }
}
