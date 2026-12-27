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
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "issue_reports")
public class IssueReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long associationId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "apartment_id")
    private Apartment apartment;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "service_company_id")
    private ServiceCompany serviceCompany;

    @Enumerated(EnumType.STRING)
    private IssueCategory category;

    private String description;

    private String photoPath;

    @Enumerated(EnumType.STRING)
    private IssueStatus status;

    private LocalDateTime createdAt;

    @OneToMany(cascade = CascadeType.ALL)
    @JoinColumn(name = "issue_id", nullable = false)
    @OrderBy("id")
    private List<IssueStatusChange> history = new ArrayList<>();

    protected IssueReport() {
    }

    public IssueReport(Apartment apartment, IssueCategory category, String description, String photoPath) {
        this.associationId = apartment.getAssociation().getId();
        this.apartment = apartment;
        this.category = category;
        this.description = description;
        this.photoPath = photoPath;
        this.status = IssueStatus.NEW;
        this.createdAt = LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS);
        this.history.add(new IssueStatusChange(status, null, createdAt));
    }

    public void assign(ServiceCompany company, String comment) {
        this.serviceCompany = company;
        moveTo(IssueStatus.IN_PROGRESS, comment);
    }

    public void moveTo(IssueStatus newStatus, String comment) {
        this.status = newStatus;
        this.history.add(new IssueStatusChange(
                newStatus, comment, LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS)));
    }

    public Long getId() { return id; }
    public Long getAssociationId() { return associationId; }
    public Apartment getApartment() { return apartment; }
    public ServiceCompany getServiceCompany() { return serviceCompany; }
    public IssueCategory getCategory() { return category; }
    public String getDescription() { return description; }
    public String getPhotoPath() { return photoPath; }
    public IssueStatus getStatus() { return status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public List<IssueStatusChange> getHistory() { return history; }
}
