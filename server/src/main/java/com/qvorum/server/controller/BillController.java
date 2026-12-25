package com.qvorum.server.controller;

import com.qvorum.server.dto.BillItemDto;
import com.qvorum.server.dto.PaymentDto;
import com.qvorum.server.dto.ReceiptDto;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.BillService;
import java.nio.charset.StandardCharsets;
import java.time.YearMonth;
import java.util.List;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class BillController {

    private static final MediaType CSV = new MediaType("text", "csv", StandardCharsets.UTF_8);

    private static final String CSV_FILE =
            ContentDisposition.attachment().filename("qvorum-payments.csv").build().toString();

    private final BillService billService;

    public BillController(BillService billService) {
        this.billService = billService;
    }

    @GetMapping("/apartments/{apartmentId}/bills")
    public List<BillItemDto> listBills(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long apartmentId) {
        return billService.listBills(currentUser, apartmentId);
    }

    @GetMapping("/apartments/{apartmentId}/bills/{month}")
    public BillItemDto getBill(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long apartmentId,
            @PathVariable YearMonth month) {
        return billService.getBill(currentUser, apartmentId, month);
    }

    @GetMapping("/apartments/{apartmentId}/payments")
    public List<PaymentDto> listPayments(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long apartmentId) {
        return billService.listPayments(currentUser, apartmentId);
    }

    @GetMapping("/apartments/{apartmentId}/payments/export")
    public ResponseEntity<String> exportPayments(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long apartmentId) {
        return ResponseEntity.ok()
                .contentType(CSV)
                .header(HttpHeaders.CONTENT_DISPOSITION, CSV_FILE)
                .body(billService.exportPayments(currentUser, apartmentId));
    }

    @GetMapping("/payments/{paymentId}/receipt")
    public ReceiptDto getReceipt(
            @AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long paymentId) {
        return billService.getReceipt(currentUser, paymentId);
    }
}
