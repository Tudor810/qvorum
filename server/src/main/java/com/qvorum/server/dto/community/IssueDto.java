package com.qvorum.server.dto.community;

import com.qvorum.server.model.IssueCategory;
import com.qvorum.server.model.IssueReport;
import com.qvorum.server.model.IssueStatus;
import com.qvorum.server.model.IssueStatusChange;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

public record IssueDto(
        Long id,
        String apartmentNumber,
        IssueCategory category,
        String description,
        String photoUrl,
        IssueStatus status,
        ServiceCompanyDto serviceCompany,
        Instant createdAt,
        List<StatusChangeDto> history) {

    public record StatusChangeDto(IssueStatus status, String comment, Instant changedAt) {

        public static StatusChangeDto from(IssueStatusChange change) {
            return new StatusChangeDto(
                    change.getStatus(), change.getComment(), change.getChangedAt().toInstant(ZoneOffset.UTC));
        }
    }

    public static IssueDto from(IssueReport issue, String photoUrl) {
        return new IssueDto(
                issue.getId(),
                issue.getApartment().getNumber(),
                issue.getCategory(),
                issue.getDescription(),
                photoUrl,
                issue.getStatus(),
                issue.getServiceCompany() == null ? null : ServiceCompanyDto.from(issue.getServiceCompany()),
                issue.getCreatedAt().toInstant(ZoneOffset.UTC),
                issue.getHistory().stream().map(StatusChangeDto::from).toList());
    }
}
