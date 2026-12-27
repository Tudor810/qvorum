package com.qvorum.server.service.management;

import com.qvorum.server.dto.billing.InvoiceDto;
import com.qvorum.server.dto.management.ApprovalRequestDto;
import com.qvorum.server.dto.management.DecisionRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.ApprovalRequest;
import com.qvorum.server.model.ApprovalStatus;
import com.qvorum.server.model.ApprovalType;
import com.qvorum.server.model.Invoice;
import com.qvorum.server.model.NotificationType;
import com.qvorum.server.model.Vote;
import com.qvorum.server.repository.ApprovalRequestRepository;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.InvoiceRepository;
import com.qvorum.server.repository.VoteRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.CurrentAssociation;
import com.qvorum.server.service.community.NotificationService;
import com.qvorum.server.service.community.VoteService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ApprovalService {

    private final ApprovalRequestRepository approvalRequestRepository;
    private final VoteRepository voteRepository;
    private final InvoiceRepository invoiceRepository;
    private final AssociationRepository associationRepository;
    private final VoteService voteService;
    private final CurrentAssociation currentAssociation;
    private final NotificationService notificationService;

    public ApprovalService(
            ApprovalRequestRepository approvalRequestRepository,
            VoteRepository voteRepository,
            InvoiceRepository invoiceRepository,
            AssociationRepository associationRepository,
            VoteService voteService,
            CurrentAssociation currentAssociation,
            NotificationService notificationService) {
        this.approvalRequestRepository = approvalRequestRepository;
        this.voteRepository = voteRepository;
        this.invoiceRepository = invoiceRepository;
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
                .map(this::toDto)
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

        boolean approved = decision.decision() == ApprovalStatus.APPROVED;
        if (request.getType() == ApprovalType.EXPENSE) {
            decideExpense(request, approved);
        } else {
            decideVoteResult(request, approved);
        }
        return toDto(request);
    }

    private void decideExpense(ApprovalRequest request, boolean approved) {
        Invoice invoice = findInvoice(request);
        invoice.decide(approved);
        notifyAdministrator(
                request,
                titleOf(approved, invoice.getSupplier() + ", invoice " + invoice.getNumber()),
                describe(approved, "this invoice", request.getReason()));
    }

    private void decideVoteResult(ApprovalRequest request, boolean approved) {
        Vote vote = findVote(request);
        String title = titleOf(approved, vote.getTitle());
        String message = describe(approved, "the result of this vote", request.getReason());
        voteService.publishDecision(vote, approved, title, message);
        notifyAdministrator(request, title, message);
    }

    private static String titleOf(boolean approved, String subject) {
        return (approved ? "Approved: " : "Rejected: ") + subject;
    }

    private static void checkDecision(DecisionRequest decision) {
        if (decision.decision() == ApprovalStatus.PENDING) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose to approve or reject.");
        }
        if (decision.decision() == ApprovalStatus.REJECTED && decision.reason() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A reason is required when rejecting.");
        }
    }

    private static String describe(boolean approved, String subject, String reason) {
        String decision = "The president " + (approved ? "approved " : "rejected ") + subject + ".";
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

    private Invoice findInvoice(ApprovalRequest request) {
        return invoiceRepository.findById(request.getInvoiceId()).orElseThrow();
    }

    private ApprovalRequestDto toDto(ApprovalRequest request) {
        return request.getType() == ApprovalType.EXPENSE
                ? ApprovalRequestDto.from(request, InvoiceDto.from(findInvoice(request)), null)
                : ApprovalRequestDto.from(request, null, voteService.countResults(findVote(request)));
    }
}
