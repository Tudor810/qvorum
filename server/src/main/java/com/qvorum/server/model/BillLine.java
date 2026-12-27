package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "bill_lines")
public class BillLine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "invoice_id")
    private Invoice invoice;

    private long amount;

    protected BillLine() {
    }

    public BillLine(Invoice invoice, long amount) {
        this.invoice = invoice;
        this.amount = amount;
    }

    public Long getId() { return id; }
    public Invoice getInvoice() { return invoice; }
    public long getAmount() { return amount; }
}
