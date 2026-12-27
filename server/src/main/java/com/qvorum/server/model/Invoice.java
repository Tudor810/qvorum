package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "invoices")
public class Invoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long associationId;

    private String supplier;

    private String number;

    private LocalDate issueDate;

    private LocalDate month;

    private String category;

    private long amount;

    @Enumerated(EnumType.STRING)
    private SplitMethod splitMethod;

    @Enumerated(EnumType.STRING)
    private InvoiceStatus status;

    protected Invoice() {
    }

    public Invoice(Long associationId, InvoiceDetails details, InvoiceStatus status) {
        this.associationId = associationId;
        edit(details, status);
    }

    public void edit(InvoiceDetails details, InvoiceStatus newStatus) {
        this.supplier = details.supplier();
        this.number = details.number();
        this.issueDate = details.issueDate();
        this.month = details.month();
        this.category = details.category();
        this.amount = details.amount();
        this.splitMethod = details.splitMethod();
        this.status = newStatus;
    }

    public InvoiceDetails getDetails() {
        return new InvoiceDetails(supplier, number, issueDate, month, category, amount, splitMethod);
    }

    public void decide(boolean approved) {
        this.status = approved ? InvoiceStatus.VALID : InvoiceStatus.REJECTED;
    }

    public Long getId() { return id; }
    public Long getAssociationId() { return associationId; }
    public String getSupplier() { return supplier; }
    public String getNumber() { return number; }
    public LocalDate getMonth() { return month; }
    public String getCategory() { return category; }
    public long getAmount() { return amount; }
    public SplitMethod getSplitMethod() { return splitMethod; }
    public InvoiceStatus getStatus() { return status; }
}
