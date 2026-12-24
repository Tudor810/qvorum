package com.qvorum.server.service;

import com.qvorum.server.dto.BillItemDto;
import com.qvorum.server.dto.PaymentDto;
import com.qvorum.server.dto.ReceiptDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.Payment;
import com.qvorum.server.model.PaymentStatus;
import com.qvorum.server.repository.BillItemRepository;
import com.qvorum.server.repository.PaymentRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class BillService {

    private static final String CSV_HEADER = "Month,Amount (RON),Method,Status,Receipt number,Paid at";
    private static final String CSV_LINE_END = "\r\n";

    private final BillItemRepository billItemRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final ApartmentAccess apartmentAccess;

    public BillService(
            BillItemRepository billItemRepository,
            PaymentRepository paymentRepository,
            UserRepository userRepository,
            ApartmentAccess apartmentAccess) {
        this.billItemRepository = billItemRepository;
        this.paymentRepository = paymentRepository;
        this.userRepository = userRepository;
        this.apartmentAccess = apartmentAccess;
    }

    public List<BillItemDto> listBills(AuthenticatedUser currentUser, Long apartmentId) {
        Apartment apartment = apartmentAccess.findForBilling(currentUser, apartmentId);
        return billItemRepository
                .findByApartmentIdAndBillStatusOrderByBillMonthDesc(apartment.getId(), BillStatus.PUBLISHED)
                .stream()
                .map(BillItemDto::from)
                .toList();
    }

    public BillItemDto getBill(AuthenticatedUser currentUser, Long apartmentId, YearMonth month) {
        Apartment apartment = apartmentAccess.findForBilling(currentUser, apartmentId);
        return billItemRepository
                .findByApartmentIdAndBillStatusAndBillMonth(
                        apartment.getId(), BillStatus.PUBLISHED, month.atDay(1))
                .map(BillItemDto::from)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "The bill is not published yet."));
    }

    public List<PaymentDto> listPayments(AuthenticatedUser currentUser, Long apartmentId) {
        Apartment apartment = apartmentAccess.findForBilling(currentUser, apartmentId);
        return paymentRepository.findByBillItemApartmentIdOrderByIdDesc(apartment.getId()).stream()
                .map(PaymentDto::from)
                .toList();
    }

    public String exportPayments(AuthenticatedUser currentUser, Long apartmentId) {
        StringBuilder csv = new StringBuilder(CSV_HEADER).append(CSV_LINE_END);
        for (PaymentDto payment : listPayments(currentUser, apartmentId)) {
            csv.append(toCsvLine(payment)).append(CSV_LINE_END);
        }
        return csv.toString();
    }

    public ReceiptDto getReceipt(AuthenticatedUser currentUser, Long paymentId) {
        Payment payment = paymentRepository.findByIdAndStatus(paymentId, PaymentStatus.SUCCEEDED)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Receipt not found."));
        Apartment apartment = apartmentAccess.findForBilling(
                currentUser, payment.getBillItem().getApartment().getId());
        return ReceiptDto.from(payment, findPayerName(apartment));
    }

    private String findPayerName(Apartment apartment) {
        return userRepository.findByApartmentId(apartment.getId())
                .map(user -> user.getFirstName() + " " + user.getLastName())
                .orElse("Apartment " + apartment.getNumber());
    }

    private static String toCsvLine(PaymentDto payment) {
        return String.join(",",
                payment.month().toString(),
                BigDecimal.valueOf(payment.amount(), 2).toPlainString(),
                payment.method().name(),
                payment.status().name(),
                payment.receiptNumber() == null ? "" : payment.receiptNumber(),
                payment.paidAt() == null ? "" : payment.paidAt().toString());
    }
}
