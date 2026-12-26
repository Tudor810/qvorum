package com.qvorum.server.service.community;

import com.qvorum.server.dto.community.IssueDto;
import com.qvorum.server.dto.community.IssueRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.IssueCategory;
import com.qvorum.server.model.IssueReport;
import com.qvorum.server.model.IssueStatus;
import com.qvorum.server.model.NotificationType;
import com.qvorum.server.model.Role;
import com.qvorum.server.repository.IssueReportRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.ApartmentAccess;
import com.qvorum.server.service.building.CurrentAssociation;
import com.qvorum.server.service.support.FileStorageService;
import com.qvorum.server.service.support.PhotoLinks;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class IssueService {

    private static final String PHOTO_FOLDER = "issue-reports";

    private final IssueReportRepository issueRepository;
    private final ApartmentAccess apartmentAccess;
    private final CurrentAssociation currentAssociation;
    private final NotificationService notificationService;
    private final FileStorageService fileStorage;
    private final PhotoLinks photoLinks;

    public IssueService(
            IssueReportRepository issueRepository,
            ApartmentAccess apartmentAccess,
            CurrentAssociation currentAssociation,
            NotificationService notificationService,
            FileStorageService fileStorage,
            PhotoLinks photoLinks) {
        this.issueRepository = issueRepository;
        this.apartmentAccess = apartmentAccess;
        this.currentAssociation = currentAssociation;
        this.notificationService = notificationService;
        this.fileStorage = fileStorage;
        this.photoLinks = photoLinks;
    }

    @Transactional
    public IssueDto report(AuthenticatedUser currentUser, IssueRequest request) {
        Apartment apartment = apartmentAccess.findOwn(currentUser);
        if (request.description() == null || request.description().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The description is required.");
        }
        IssueReport issue = issueRepository.save(new IssueReport(
                apartment,
                IssueCategory.valueOf(request.category()),
                request.description().trim(),
                storePhoto(request.photo())));
        notifyAdministrator(issue);
        return toDto(issue);
    }

    @Transactional(readOnly = true)
    public List<IssueDto> list(
            AuthenticatedUser currentUser, IssueStatus status, IssueCategory category, boolean mine) {
        return findVisible(currentUser, mine).stream()
                .filter(issue -> status == null || issue.getStatus() == status)
                .filter(issue -> category == null || issue.getCategory() == category)
                .map(this::toDto)
                .toList();
    }

    private List<IssueReport> findVisible(AuthenticatedUser currentUser, boolean mine) {
        if (mine || !seesWholeBuilding(currentUser)) {
            return issueRepository.findByApartmentIdOrderByCreatedAtDescIdDesc(
                    apartmentAccess.findOwn(currentUser).getId());
        }
        return issueRepository.findByAssociationIdOrderByCreatedAtDescIdDesc(
                currentAssociation.getId(currentUser));
    }

    private static boolean seesWholeBuilding(AuthenticatedUser currentUser) {
        return currentUser.hasRole(Role.ADMINISTRATOR) || currentUser.hasRole(Role.PRESIDENT);
    }

    @Transactional(readOnly = true)
    public IssueDto get(AuthenticatedUser currentUser, Long id) {
        IssueReport issue = issueRepository
                .findByIdAndAssociationId(id, currentAssociation.getId(currentUser))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Issue not found."));
        if (!seesWholeBuilding(currentUser)) {
            apartmentAccess.find(currentUser, issue.getApartment().getId());
        }
        return toDto(issue);
    }

    private String storePhoto(MultipartFile photo) {
        return photo == null || photo.isEmpty() ? null : fileStorage.store(photo, PHOTO_FOLDER);
    }

    private void notifyAdministrator(IssueReport issue) {
        Apartment apartment = issue.getApartment();
        notificationService.send(
                apartment.getAssociation().getAdministrator().getId(),
                NotificationType.ISSUE_UPDATE,
                "New issue report from apartment " + apartment.getNumber(),
                issue.getDescription(),
                issue.getId());
    }

    IssueDto toDto(IssueReport issue) {
        return IssueDto.from(issue, photoLinks.create(issue.getPhotoPath()));
    }
}
