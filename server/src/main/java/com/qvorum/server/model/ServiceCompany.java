package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "service_companies")
public class ServiceCompany {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long associationId;

    private String name;

    @Enumerated(EnumType.STRING)
    private IssueCategory domain;

    private String email;

    private String phone;

    protected ServiceCompany() {
    }

    public ServiceCompany(Long associationId, String name, IssueCategory domain, String email, String phone) {
        this.associationId = associationId;
        edit(name, domain, email, phone);
    }

    public void edit(String newName, IssueCategory newDomain, String newEmail, String newPhone) {
        this.name = newName;
        this.domain = newDomain;
        this.email = newEmail;
        this.phone = newPhone;
    }

    public Long getId() { return id; }
    public Long getAssociationId() { return associationId; }
    public String getName() { return name; }
    public IssueCategory getDomain() { return domain; }
    public String getEmail() { return email; }
    public String getPhone() { return phone; }
}
