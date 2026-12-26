package com.qvorum.server.service.billing;

import com.qvorum.server.dto.billing.BillItemDto;
import com.qvorum.server.dto.billing.PaymentDto;
import com.qvorum.server.dto.billing.ReceiptDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.BillStatus;
import com.qvorum.server.model.Payment;
import com.qvorum.server.model.PaymentStatus;
import com.qvorum.server.repository.BillItemRepository;
import com.qvorum.server.repository.PaymentRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.ApartmentAccess;
import com.qvorum.server.service.support.CsvFile;
import java.time.YearMonth;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class BillService {

    private final BillItemRepository billItemRepository;
    private final PaymentRepository paymentRepository;
    private final ApartmentAccess apartmentAccess;

    public BillService(
            BillItemRepository billItemRepository,
            PaymentRepository paymentRepository,
            ApartmentAccess apartmentAccess) {
        this.billItemRepository = billItemRepository;
        this.paymentRepository = paymentRepository;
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

    public CsvFile exportPayments(AuthenticatedUser currentUser, Long apartmentId) {
        CsvFile file = new CsvFile("qvorum-payments.csv",
                "Month", "Amount (RON)", "Method", "Status", "Receipt number", "Paid at");
        for (PaymentDto payment : listPayments(currentUser, apartmentId)) {
            file.addRow(
                    payment.month().toString(),
                    CsvFile.lei(payment.amount()),
                    payment.method().name(),
                    payment.status().name(),
                    payment.receiptNumber(),
                    payment.paidAt() == null ? null : payment.paidAt().toString());
        }
        return file;
    }

    public ReceiptDto getReceipt(AuthenticatedUser currentUser, Long paymentId) {
        Payment payment = paymentRepository.findByIdAndStatus(paymentId, PaymentStatus.SUCCEEDED)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Receipt not found."));
        apartmentAccess.findForBilling(currentUser, payment.getBillItem().getApartment().getId());
        return ReceiptDto.from(payment);
    }
}
