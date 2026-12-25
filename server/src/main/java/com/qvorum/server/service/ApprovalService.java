package com.qvorum.server.service;

import com.qvorum.server.dto.ApprovalRequestDto;
import com.qvorum.server.dto.DecisionRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.ApprovalRequest;
import com.qvorum.server.model.ApprovalStatus;
import com.qvorum.server.model.NotificationType;
import com.qvorum.server.model.Vote;
import com.qvorum.server.repository.ApprovalRequestRepository;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.VoteRepository;
import com.qvorum.server.security.AuthenticatedUser;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ApprovalService {

    private final ApprovalRequestRepository approvalRequestRepository;
    private final VoteRepository voteRepository;
    private final AssociationRepository associationRepository;
    private final VoteService voteService;
    private final CurrentAssociation currentAssociation;
    private final NotificationService notificationService;

    public ApprovalService(
            ApprovalRequestRepository approvalRequestRepository,
            VoteRepository voteRepository,
            AssociationRepository associationRepository,
            VoteService voteService,
            CurrentAssociation currentAssociation,
            NotificationService notificationService) {
        this.approvalRequestRepository = approvalRequestRepository;
        this.voteRepository = voteRepository;
        this.associationRepository = associationRepository;
        this.voteService = voteService;
        this.currentAssociation = currentAssociation;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public List<ApprovalRequestDto> list(AuthenticatedUser currentUser, ApprovalStatus status) {
        return approvalRequestRepository
                .findByAssociationIdAndStatusOrderByCreatedAtDescIdDesc(
                        currentAssociation.getId(currentUser), status)
                .stream()
                .map(request -> toDto(request, findVote(request)))
                .toList();
    }

    @Transactional
    public ApprovalRequestDto decide(AuthenticatedUser currentUser, Long id, DecisionRequest decision) {
        checkDecision(decision);
        ApprovalRequest request = approvalRequestRepository
                .findAndLockByIdAndAssociationId(id, currentAssociation.getId(currentUser))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Request not found."));
        if (request.getStatus() != ApprovalStatus.PENDING) {
            throw new ApiException(HttpStatus.CONFLICT, "This request is already decided.");
        }
        request.decide(decision.decision(), decision.reason());

        Vote vote = findVote(request);
        boolean approved = decision.decision() == ApprovalStatus.APPROVED;
        String title = (approved ? "Approved: " : "Rejected: ") + vote.getTitle();
        String message = describe(approved, decision.reason());
        voteService.publishDecision(vote, approved, title, message);
        notifyAdministrator(request, title, message);
        return toDto(request, vote);
    }

    private static void checkDecision(DecisionRequest decision) {
        if (decision.decision() == ApprovalStatus.PENDING) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose to approve or reject.");
        }
        if (decision.decision() == ApprovalStatus.REJECTED && decision.reason() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A reason is required when rejecting.");
        }
    }

    private static String describe(boolean approved, String reason) {
        String decision = approved
                ? "The president approved the result of this vote."
                : "The president rejected the result of this vote.";
        return reason == null ? decision : decision + " Reason: " + reason;
    }

    private void notifyAdministrator(ApprovalRequest request, String title, String message) {
        Long administratorId = associationRepository.findById(request.getAssociationId()).orElseThrow()
                .getAdministrator().getId();
        notificationService.send(
                administratorId, NotificationType.APPROVAL_RESULT, title, message, request.getId());
    }

    private Vote findVote(ApprovalRequest request) {
        return voteRepository.findById(request.getVoteId()).orElseThrow();
    }

    private ApprovalRequestDto toDto(ApprovalRequest request, Vote vote) {
        return ApprovalRequestDto.from(request, voteService.countResults(vote));
    }
}
