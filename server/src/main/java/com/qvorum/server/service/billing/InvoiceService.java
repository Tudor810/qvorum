package com.qvorum.server.service.billing;

import com.qvorum.server.dto.billing.InvoiceDto;
import com.qvorum.server.dto.billing.InvoiceRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.ApprovalRequest;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.Invoice;
import com.qvorum.server.model.InvoiceDetails;
import com.qvorum.server.model.InvoiceStatus;
import com.qvorum.server.model.MeterType;
import com.qvorum.server.model.SplitMethod;
import com.qvorum.server.repository.ApprovalRequestRepository;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.InvoiceRepository;
import com.qvorum.server.repository.MaintenanceBillRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.CurrentAssociation;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InvoiceService {

    private final InvoiceRepository invoiceRepository;
    private final ApprovalRequestRepository approvalRequestRepository;
    private final MaintenanceBillRepository billRepository;
    private final AssociationRepository associationRepository;
    private final CurrentAssociation currentAssociation;

    public InvoiceService(
            InvoiceRepository invoiceRepository,
            ApprovalRequestRepository approvalRequestRepository,
            MaintenanceBillRepository billRepository,
            AssociationRepository associationRepository,
            CurrentAssociation currentAssociation) {
        this.invoiceRepository = invoiceRepository;
        this.approvalRequestRepository = approvalRequestRepository;
        this.billRepository = billRepository;
        this.associationRepository = associationRepository;
        this.currentAssociation = currentAssociation;
    }

    @Transactional(readOnly = true)
    public List<InvoiceDto> list(AuthenticatedUser currentUser, YearMonth month) {
        Long associationId = currentAssociation.getId(currentUser);
        List<Invoice> invoices = month == null
                ? invoiceRepository.findByAssociationIdOrderByMonthDescIdDesc(associationId)
                : invoiceRepository.findByAssociationIdAndMonthOrderByIdDesc(associationId, month.atDay(1));
        return invoices.stream().map(InvoiceDto::from).toList();
    }

    @Transactional
    public InvoiceDto add(AuthenticatedUser currentUser, InvoiceRequest request) {
        InvoiceDetails details = toDetails(request);
        Association association = findAndLockAssociation(currentUser);
        checkNotPublished(association, Set.of(details.month()));
        billRepository.deleteDrafts(association.getId(), Set.of(details.month()));
        Invoice invoice = invoiceRepository.save(
                new Invoice(association.getId(), details, statusFor(association, details)));
        askForApprovalIfNeeded(invoice);
        return InvoiceDto.from(invoice);
    }

    @Transactional
    public InvoiceDto edit(AuthenticatedUser currentUser, Long id, InvoiceRequest request) {
        InvoiceDetails details = toDetails(request);
        Association association = findAndLockAssociation(currentUser);
        List<ApprovalRequest> earlierRequests = approvalRequestRepository.findAndLockByInvoiceId(id);
        Invoice invoice = findInvoice(association, id);
        Set<LocalDate> months = Set.copyOf(List.of(invoice.getMonth(), details.month()));
        checkNotPublished(association, months);
        if (!details.equals(invoice.getDetails())) {
            billRepository.deleteDrafts(association.getId(), months);
            approvalRequestRepository.deleteAll(earlierRequests);
            invoice.edit(details, statusFor(association, details));
            askForApprovalIfNeeded(invoice);
        }
        return InvoiceDto.from(invoice);
    }

    @Transactional
    public void delete(AuthenticatedUser currentUser, Long id) {
        Association association = findAndLockAssociation(currentUser);
        approvalRequestRepository.deleteAll(approvalRequestRepository.findAndLockByInvoiceId(id));
        Invoice invoice = findInvoice(association, id);
        checkNotPublished(association, Set.of(invoice.getMonth()));
        billRepository.deleteDrafts(association.getId(), Set.of(invoice.getMonth()));
        invoiceRepository.delete(invoice);
    }

    private static InvoiceDetails toDetails(InvoiceRequest request) {
        String category = request.category().trim();
        if (request.splitMethod() == SplitMethod.CONSUMPTION) {
            category = MeterType.forInvoiceCategory(category)
                    .map(MeterType::getInvoiceCategory)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST,
                            "For a split by consumption, choose Cold water, Hot water or Gas."));
        }
        return new InvoiceDetails(
                request.supplier().trim(), request.number().trim(), request.issueDate(),
                request.month().atDay(1), category, request.amount(), request.splitMethod());
    }

    private void checkNotPublished(Association association, Set<LocalDate> months) {
        for (LocalDate month : months) {
            if (billRepository.existsByAssociationIdAndStatusAndMonthGreaterThanEqual(
                    association.getId(), BillStatus.PUBLISHED, month)) {
                throw new ApiException(HttpStatus.CONFLICT, "The bill for this month is already published.");
            }
        }
    }

    private static InvoiceStatus statusFor(Association association, InvoiceDetails details) {
        return details.amount() > association.getApprovalThreshold()
                ? InvoiceStatus.PENDING_APPROVAL
                : InvoiceStatus.VALID;
    }

    private void askForApprovalIfNeeded(Invoice invoice) {
        if (invoice.getStatus() == InvoiceStatus.PENDING_APPROVAL) {
            approvalRequestRepository.save(ApprovalRequest.forExpense(invoice));
        }
    }

    private Association findAndLockAssociation(AuthenticatedUser currentUser) {
        return associationRepository
                .findAndLockByIdAndAdministratorId(currentAssociation.getId(currentUser), currentUser.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "You are not allowed to do this."));
    }

    private Invoice findInvoice(Association association, Long id) {
        return invoiceRepository.findByIdAndAssociationId(id, association.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Invoice not found."));
    }
}
