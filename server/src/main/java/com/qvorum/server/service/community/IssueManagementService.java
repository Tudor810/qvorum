package com.qvorum.server.service.community;

import com.qvorum.server.dto.community.AssignmentRequest;
import com.qvorum.server.dto.community.IssueDto;
import com.qvorum.server.dto.community.IssueStatusRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.integration.EmailService;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.IssueCategory;
import com.qvorum.server.model.IssueReport;
import com.qvorum.server.model.IssueStatus;
import com.qvorum.server.model.NotificationType;
import com.qvorum.server.model.ServiceCompany;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.IssueReportRepository;
import com.qvorum.server.repository.ServiceCompanyRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.CurrentAssociation;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class IssueManagementService {

    private final IssueReportRepository issueRepository;
    private final ServiceCompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final IssueService issueService;
    private final CurrentAssociation currentAssociation;
    private final NotificationService notificationService;
    private final EmailService emailService;

    public IssueManagementService(
            IssueReportRepository issueRepository,
            ServiceCompanyRepository companyRepository,
            UserRepository userRepository,
            IssueService issueService,
            CurrentAssociation currentAssociation,
            NotificationService notificationService,
            EmailService emailService) {
        this.issueRepository = issueRepository;
        this.companyRepository = companyRepository;
        this.userRepository = userRepository;
        this.issueService = issueService;
        this.currentAssociation = currentAssociation;
        this.notificationService = notificationService;
        this.emailService = emailService;
    }

    @Transactional
    public IssueDto assign(AuthenticatedUser currentUser, Long issueId, AssignmentRequest request) {
        Long associationId = currentAssociation.getId(currentUser);
        IssueReport issue = findAndLockIssue(issueId, associationId);
        ServiceCompany company = companyRepository
                .findAndShareByIdAndAssociationId(request.serviceCompanyId(), associationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
        if (issue.getStatus() == IssueStatus.RESOLVED) {
            throw changeNotAllowed();
        }
        String comment = "Assigned to " + company.getName() + "."
                + (request.note() == null ? "" : " " + request.note());
        issue.assign(company, comment);
        issueRepository.flush();
        sendToCompany(issue, company, request.note());
        notifyResident(issue, comment);
        return issueService.toDto(issue);
    }

    @Transactional
    public IssueDto changeStatus(AuthenticatedUser currentUser, Long issueId, IssueStatusRequest request) {
        IssueReport issue = findAndLockIssue(issueId, currentAssociation.getId(currentUser));
        if (!isNextStatus(issue.getStatus(), request.status())) {
            throw changeNotAllowed();
        }
        issue.moveTo(request.status(), request.comment());
        notifyResident(issue, request.comment());
        return issueService.toDto(issue);
    }

    private static boolean isNextStatus(IssueStatus current, IssueStatus next) {
        return switch (current) {
            case NEW -> next == IssueStatus.IN_PROGRESS;
            case IN_PROGRESS -> next == IssueStatus.RESOLVED;
            case RESOLVED -> false;
        };
    }

    private void sendToCompany(IssueReport issue, ServiceCompany company, String note) {
        try {
            emailService.send(
                    company.getEmail(), "Issue report: " + nameOf(issue.getCategory()),
                    describe(issue, company, note));
        } catch (ApiException emailFailed) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "The email to the company could not be sent.");
        }
    }

    private static String describe(IssueReport issue, ServiceCompany company, String note) {
        Apartment apartment = issue.getApartment();
        Association association = apartment.getAssociation();
        User administrator = association.getAdministrator();
        String contact = Stream.of(administrator.getFullName(), administrator.getPhone(), administrator.getEmail())
                .filter(detail -> detail != null)
                .collect(Collectors.joining(", "));
        return """
                Hello %s,

                %s asks you to handle this issue.

                Address: %s
                Apartment: %s (staircase %s, floor %d)
                Category: %s
                Description: %s
                %s
                Please contact the administrator to agree on the visit: %s
                """.formatted(
                company.getName(), association.getName(), association.getAddress(), apartment.getNumber(),
                apartment.getStaircase().getName(), apartment.getFloor(), nameOf(issue.getCategory()),
                issue.getDescription(), note == null ? "" : "Note: " + note + "\n", contact);
    }

    private static String nameOf(IssueCategory category) {
        return switch (category) {
            case PLUMBING -> "Plumbing";
            case ELECTRICAL -> "Electrical";
            case ELEVATOR -> "Elevator";
            case OTHER -> "Other";
        };
    }

    private void notifyResident(IssueReport issue, String comment) {
        String title = issue.getStatus() == IssueStatus.RESOLVED
                ? "Your issue is resolved"
                : "Your issue is in progress";
        userRepository.findByApartmentId(issue.getApartment().getId()).ifPresent(resident ->
                notificationService.send(
                        resident.getId(), NotificationType.ISSUE_UPDATE, title,
                        comment == null ? issue.getDescription() : comment, issue.getId()));
    }

    private IssueReport findAndLockIssue(Long issueId, Long associationId) {
        return issueRepository.findAndLockByIdAndAssociationId(issueId, associationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Issue not found."));
    }

    private static ApiException changeNotAllowed() {
        return new ApiException(HttpStatus.CONFLICT, "This status change is not allowed.");
    }
}
