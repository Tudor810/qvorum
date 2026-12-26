package com.qvorum.server.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "bill_items")
public class BillItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "bill_id")
    private MaintenanceBill bill;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "apartment_id")
    private Apartment apartment;

    private long arrears;

    private long penalties;

    private long total;

    @Enumerated(EnumType.STRING)
    private BillItemStatus status;

    @OneToMany(cascade = CascadeType.PERSIST)
    @JoinColumn(name = "bill_item_id", nullable = false)
    @OrderBy("id")
    private List<BillLine> lines = new ArrayList<>();

    protected BillItem() {
    }

    public BillItem(MaintenanceBill bill, Apartment apartment, long arrears, long penalties, List<BillLine> lines) {
        this.bill = bill;
        this.apartment = apartment;
        this.arrears = arrears;
        this.penalties = penalties;
        this.lines.addAll(lines);
        this.total = arrears + penalties + lines.stream().mapToLong(BillLine::getAmount).sum();
        this.status = BillItemStatus.UNPAID;
    }

    public long getOwnCosts() {
        return total - arrears - penalties;
    }

    public void markPaid() {
        this.status = BillItemStatus.PAID;
    }

    public Long getId() { return id; }
    public MaintenanceBill getBill() { return bill; }
    public Apartment getApartment() { return apartment; }
    public long getArrears() { return arrears; }
    public long getPenalties() { return penalties; }
    public long getTotal() { return total; }
    public BillItemStatus getStatus() { return status; }
    public List<BillLine> getLines() { return lines; }
}
