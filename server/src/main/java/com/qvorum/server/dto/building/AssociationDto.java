package com.qvorum.server.dto.building;

import com.qvorum.server.model.Association;
import com.qvorum.server.model.Staircase;
import java.math.BigDecimal;
import java.util.List;

public record AssociationDto(
        Long id,
        String name,
        String address,
        String fiscalCode,
        String iban,
        int dueDay,
        int readingStartDay,
        int readingEndDay,
        BigDecimal penaltyRate,
        int graceDays,
        long approvalThreshold,
        List<StaircaseDto> staircases) {

    public record StaircaseDto(Long id, String name) {
    }

    public static AssociationDto from(Association association, List<Staircase> staircases) {
        return new AssociationDto(
                association.getId(), association.getName(), association.getAddress(),
                association.getFiscalCode(), association.getIban(), association.getDueDay(),
                association.getReadingStartDay(), association.getReadingEndDay(),
                association.getPenaltyRate(), association.getGraceDays(), association.getApprovalThreshold(),
                staircases.stream()
                        .map(staircase -> new StaircaseDto(staircase.getId(), staircase.getName()))
                        .toList());
    }
}
