package com.qvorum.server.dto.community;

import com.qvorum.server.model.IssueCategory;
import com.qvorum.server.model.ServiceCompany;

public record ServiceCompanyDto(Long id, String name, IssueCategory domain, String email, String phone) {

    public static ServiceCompanyDto from(ServiceCompany company) {
        return new ServiceCompanyDto(
                company.getId(), company.getName(), company.getDomain(), company.getEmail(), company.getPhone());
    }
}
