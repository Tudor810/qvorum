package com.qvorum.server.service.billing;

import com.qvorum.server.dto.billing.CashPaymentRequest;
import com.qvorum.server.dto.billing.PaymentDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.BillItem;
import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.Payment;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.ApartmentRepository;
import com.qvorum.server.repository.BillItemRepository;
import com.qvorum.server.repository.PaymentRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.CurrentAssociation;
import com.qvorum.server.service.building.MeterService;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class CashPaymentService {

    private final PaymentService paymentService;
    private final PaymentRepository paymentRepository;
    private final BillItemRepository billItemRepository;
    private final ApartmentRepository apartmentRepository;
    private final UserRepository userRepository;
    private final CurrentAssociation currentAssociation;
    private final TransactionTemplate transactionTemplate;

    public CashPaymentService(
            PaymentService paymentService,
            PaymentRepository paymentRepository,
            BillItemRepository billItemRepository,
            ApartmentRepository apartmentRepository,
            UserRepository userRepository,
            CurrentAssociation currentAssociation,
            TransactionTemplate transactionTemplate) {
        this.paymentService = paymentService;
        this.paymentRepository = paymentRepository;
        this.billItemRepository = billItemRepository;
        this.apartmentRepository = apartmentRepository;
        this.userRepository = userRepository;
        this.currentAssociation = currentAssociation;
        this.transactionTemplate = transactionTemplate;
    }

    public PaymentDto record(AuthenticatedUser currentUser, CashPaymentRequest request) {
        Long apartmentId = billItemRepository
                .findApartmentIdOf(
                        request.billItemId(), currentAssociation.getId(currentUser), BillStatus.PUBLISHED)
                .orElseThrow(CashPaymentService::billNotFound);
        transactionTemplate.executeWithoutResult(transaction -> findItem(apartmentId, request));
        paymentService.endWaitingPaymentsOfApartment(apartmentId);
        return transactionTemplate.execute(transaction -> save(apartmentId, request));
    }

    private PaymentDto save(Long apartmentId, CashPaymentRequest request) {
        Apartment apartment = apartmentRepository.findAndLockById(apartmentId)
                .orElseThrow(CashPaymentService::billNotFound);
        BillItem item = findItem(apartmentId, request);
        if (paymentService.hasWaitingPaymentsOfApartment(apartmentId)) {
            throw new ApiException(HttpStatus.CONFLICT, "Somebody is paying right now. Try again in a moment.");
        }
        Payment payment = paymentRepository.save(Payment.inCash(item, findPayerName(apartment)));
        payment.succeed(LocalDateTime.ofInstant(request.paidAt(), ZoneOffset.UTC));
        paymentService.markBillsPaid(item);
        return PaymentDto.from(payment);
    }

    private BillItem findItem(Long apartmentId, CashPaymentRequest request) {
        BillItem item = paymentService.findPayableItem(apartmentId, request.billItemId())
                .orElseThrow(CashPaymentService::billNotFound);
        checkDate(request.paidAt(), item);
        return item;
    }

    private static void checkDate(Instant paidAt, BillItem item) {
        LocalDate paymentDay = dayOf(paidAt);
        if (paymentDay.isAfter(LocalDate.now(MeterService.BUILDING_TIME))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The payment date cannot be in the future.");
        }
        LocalDateTime publishedAt = item.getBill().getPublishedAt();
        if (publishedAt != null && paymentDay.isBefore(dayOf(publishedAt.toInstant(ZoneOffset.UTC)))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The payment cannot be older than the bill.");
        }
    }

    private static LocalDate dayOf(Instant time) {
        return LocalDate.ofInstant(time, MeterService.BUILDING_TIME);
    }

    private String findPayerName(Apartment apartment) {
        return userRepository.findByApartmentId(apartment.getId())
                .map(User::getFullName)
                .orElse("Apartment " + apartment.getNumber());
    }

    private static ApiException billNotFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "Bill not found.");
    }
}
