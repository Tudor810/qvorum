package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

@Entity
@Table(name = "payments")
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "bill_item_id")
    private BillItem billItem;

    private long amount;

    @Enumerated(EnumType.STRING)
    private PaymentMethod method;

    @Enumerated(EnumType.STRING)
    private PaymentStatus status;

    private String stripePaymentId;

    private String receiptNumber;

    private LocalDateTime paidAt;

    private String payerName;

    protected Payment() {
    }

    public static Payment byCard(BillItem billItem, String stripePaymentId, String payerName) {
        Payment payment = new Payment();
        payment.billItem = billItem;
        payment.amount = billItem.getTotal();
        payment.method = PaymentMethod.CARD;
        payment.status = PaymentStatus.PENDING;
        payment.stripePaymentId = stripePaymentId;
        payment.payerName = payerName;
        return payment;
    }

    public static Payment inCash(BillItem billItem, String payerName) {
        Payment payment = new Payment();
        payment.billItem = billItem;
        payment.amount = billItem.getTotal();
        payment.method = PaymentMethod.CASH;
        payment.status = PaymentStatus.PENDING;
        payment.payerName = payerName;
        return payment;
    }

    public void changePayer(String newPayerName) {
        this.payerName = newPayerName;
    }

    public boolean isWaitingForCard() {
        return method == PaymentMethod.CARD && status == PaymentStatus.PENDING;
    }

    public void succeed(LocalDateTime paymentTime) {
        this.status = PaymentStatus.SUCCEEDED;
        this.receiptNumber = "QV-" + id;
        this.paidAt = paymentTime.truncatedTo(ChronoUnit.MILLIS);
    }

    public void fail() {
        this.status = PaymentStatus.FAILED;
    }

    public Long getId() { return id; }
    public BillItem getBillItem() { return billItem; }
    public long getAmount() { return amount; }
    public PaymentMethod getMethod() { return method; }
    public PaymentStatus getStatus() { return status; }
    public String getStripePaymentId() { return stripePaymentId; }
    public String getReceiptNumber() { return receiptNumber; }
    public LocalDateTime getPaidAt() { return paidAt; }
    public String getPayerName() { return payerName; }
}
