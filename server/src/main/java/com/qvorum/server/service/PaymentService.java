package com.qvorum.server.service;

import com.qvorum.server.dto.OnlinePaymentDto;
import com.qvorum.server.dto.OnlinePaymentRequest;
import com.qvorum.server.dto.PaymentDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.integration.PaymentGateway;
import com.qvorum.server.integration.PaymentGateway.CardPayment;
import com.qvorum.server.integration.PaymentGateway.CardStatus;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.BillItem;
import com.qvorum.server.model.BillItemStatus;
import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.Payment;
import com.qvorum.server.model.PaymentMethod;
import com.qvorum.server.model.PaymentStatus;
import com.qvorum.server.repository.ApartmentRepository;
import com.qvorum.server.repository.BillItemRepository;
import com.qvorum.server.repository.PaymentRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.function.Consumer;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class PaymentService {

    private static final long MIN_ONLINE_AMOUNT = 200;

    private final PaymentRepository paymentRepository;
    private final BillItemRepository billItemRepository;
    private final ApartmentRepository apartmentRepository;
    private final UserRepository userRepository;
    private final ApartmentAccess apartmentAccess;
    private final PaymentGateway paymentGateway;
    private final TransactionTemplate transactionTemplate;

    public PaymentService(
            PaymentRepository paymentRepository,
            BillItemRepository billItemRepository,
            ApartmentRepository apartmentRepository,
            UserRepository userRepository,
            ApartmentAccess apartmentAccess,
            PaymentGateway paymentGateway,
            TransactionTemplate transactionTemplate) {
        this.paymentRepository = paymentRepository;
        this.billItemRepository = billItemRepository;
        this.apartmentRepository = apartmentRepository;
        this.userRepository = userRepository;
        this.apartmentAccess = apartmentAccess;
        this.paymentGateway = paymentGateway;
        this.transactionTemplate = transactionTemplate;
    }

    public OnlinePaymentDto start(AuthenticatedUser currentUser, OnlinePaymentRequest request) {
        Optional<OnlinePaymentDto> started = transactionTemplate.execute(
                transaction -> continueOrCreate(currentUser, request.billItemId()));
        return started.orElseThrow(PaymentService::alreadyPaid);
    }

    @Transactional
    public PaymentDto confirm(AuthenticatedUser currentUser, Long paymentId) {
        Apartment apartment = lockOwnApartment(currentUser);
        Payment payment = paymentRepository.findByIdAndBillItemApartmentId(paymentId, apartment.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Payment not found."));
        if (payment.isWaitingForCard()) {
            updateFromGateway(payment);
        }
        return PaymentDto.from(payment);
    }

    public List<Long> findWaitingPaymentIds() {
        return paymentRepository.findIdsByMethodAndStatus(PaymentMethod.CARD, PaymentStatus.PENDING);
    }

    public void settleIfFinished(Long paymentId) {
        withWaitingPayment(paymentId, this::settleIfFinished);
    }

    public void endWaitingPayments(Long associationId) {
        findWaitingPaymentIds(associationId)
                .forEach(paymentId -> withWaitingPayment(paymentId, this::settleOrCancel));
    }

    public boolean hasWaitingPayments(Long associationId) {
        return !findWaitingPaymentIds(associationId).isEmpty();
    }

    private List<Long> findWaitingPaymentIds(Long associationId) {
        return paymentRepository.findIdsByAssociation(associationId, PaymentMethod.CARD, PaymentStatus.PENDING);
    }

    private void withWaitingPayment(Long paymentId, Consumer<Payment> action) {
        transactionTemplate.executeWithoutResult(transaction -> {
            Long apartmentId = paymentRepository.findApartmentIdOf(paymentId);
            apartmentRepository.findAndLockById(apartmentId).orElseThrow();
            paymentRepository.findById(paymentId).filter(Payment::isWaitingForCard).ifPresent(action);
        });
    }

    private void settleOrCancel(Payment payment) {
        CardPayment cardPayment = paymentGateway.find(payment.getStripePaymentId());
        if (cardPayment.status() == CardStatus.WAITING) {
            paymentGateway.cancel(cardPayment.id());
            payment.fail();
        } else {
            applyStatus(payment, cardPayment);
        }
    }

    private void settleIfFinished(Payment payment) {
        CardPayment cardPayment = paymentGateway.find(payment.getStripePaymentId());
        if (cardPayment.status() != CardStatus.DECLINED) {
            applyStatus(payment, cardPayment);
        }
    }

    private Optional<OnlinePaymentDto> continueOrCreate(AuthenticatedUser currentUser, Long billItemId) {
        Apartment apartment = lockOwnApartment(currentUser);
        String payerName = userRepository.findById(currentUser.userId()).orElseThrow().getFullName();
        BillItem item = findPayableItem(apartment, billItemId);
        for (Payment earlier : paymentRepository.findByBillItemIdAndStatus(item.getId(), PaymentStatus.PENDING)) {
            CardPayment cardPayment = updateFromGateway(earlier);
            if (earlier.getStatus() == PaymentStatus.SUCCEEDED) {
                return Optional.empty();
            }
            if (earlier.getStatus() == PaymentStatus.PENDING) {
                earlier.changePayer(payerName);
                return Optional.of(toDto(earlier, cardPayment));
            }
        }
        CardPayment cardPayment = paymentGateway.start(item.getTotal());
        Payment payment = paymentRepository.save(Payment.byCard(item, cardPayment.id(), payerName));
        return Optional.of(toDto(payment, cardPayment));
    }

    private Apartment lockOwnApartment(AuthenticatedUser currentUser) {
        Long apartmentId = apartmentAccess.findOwn(currentUser).getId();
        return apartmentRepository.findAndLockById(apartmentId).orElseThrow();
    }

    private BillItem findPayableItem(Apartment apartment, Long billItemId) {
        List<BillItem> publishedItems = billItemRepository
                .findByApartmentIdAndBillStatusOrderByBillMonthDesc(apartment.getId(), BillStatus.PUBLISHED);
        BillItem item = publishedItems.stream()
                .filter(candidate -> candidate.getId().equals(billItemId))
                .findFirst()
                .orElseThrow(() -> new ApiException(
                        HttpStatus.FORBIDDEN, "You can only pay the bills of your apartment."));
        if (item.getStatus() == BillItemStatus.PAID) {
            throw alreadyPaid();
        }
        BillItem newestUnpaid = publishedItems.stream()
                .filter(candidate -> candidate.getStatus() == BillItemStatus.UNPAID)
                .findFirst()
                .orElse(item);
        if (!newestUnpaid.getId().equals(item.getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "This bill is included in a newer one.");
        }
        if (item.getTotal() < MIN_ONLINE_AMOUNT) {
            throw new ApiException(HttpStatus.CONFLICT, "Bills under 2.00 RON cannot be paid online.");
        }
        return item;
    }

    private CardPayment updateFromGateway(Payment payment) {
        CardPayment cardPayment = paymentGateway.find(payment.getStripePaymentId());
        applyStatus(payment, cardPayment);
        return cardPayment;
    }

    private void applyStatus(Payment payment, CardPayment cardPayment) {
        if (cardPayment.status() == CardStatus.SUCCEEDED) {
            payment.succeed();
            markBillsPaid(payment.getBillItem());
        } else if (cardPayment.status() == CardStatus.DECLINED) {
            paymentGateway.cancel(cardPayment.id());
            payment.fail();
        } else if (cardPayment.status() == CardStatus.CANCELED) {
            payment.fail();
        }
    }

    private void markBillsPaid(BillItem paidItem) {
        LocalDate paidMonth = paidItem.getBill().getMonth();
        billItemRepository
                .findByApartmentIdAndBillStatusOrderByBillMonthDesc(
                        paidItem.getApartment().getId(), BillStatus.PUBLISHED)
                .stream()
                .filter(item -> !item.getBill().getMonth().isAfter(paidMonth))
                .forEach(BillItem::markPaid);
    }

    private static OnlinePaymentDto toDto(Payment payment, CardPayment cardPayment) {
        return new OnlinePaymentDto(payment.getId(), cardPayment.clientSecret(), payment.getAmount());
    }

    private static ApiException alreadyPaid() {
        return new ApiException(HttpStatus.CONFLICT, "This bill is already paid.");
    }
}
