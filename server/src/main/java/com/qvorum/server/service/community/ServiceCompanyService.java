package com.qvorum.server.service.community;

import com.qvorum.server.dto.community.ServiceCompanyDto;
import com.qvorum.server.dto.community.ServiceCompanyRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.IssueStatus;
import com.qvorum.server.model.ServiceCompany;
import com.qvorum.server.repository.IssueReportRepository;
import com.qvorum.server.repository.ServiceCompanyRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.CurrentAssociation;
import java.util.Comparator;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServiceCompanyService {

    private static final Comparator<ServiceCompany> BY_NAME = Comparator
            .comparing(ServiceCompany::getName, String.CASE_INSENSITIVE_ORDER)
            .thenComparing(ServiceCompany::getId);

    private final ServiceCompanyRepository companyRepository;
    private final IssueReportRepository issueRepository;
    private final CurrentAssociation currentAssociation;

    public ServiceCompanyService(
            ServiceCompanyRepository companyRepository,
            IssueReportRepository issueRepository,
            CurrentAssociation currentAssociation) {
        this.companyRepository = companyRepository;
        this.issueRepository = issueRepository;
        this.currentAssociation = currentAssociation;
    }

    @Transactional(readOnly = true)
    public List<ServiceCompanyDto> list(AuthenticatedUser currentUser) {
        return companyRepository.findByAssociationId(currentAssociation.getId(currentUser)).stream()
                .sorted(BY_NAME)
                .map(ServiceCompanyDto::from)
                .toList();
    }

    @Transactional
    public ServiceCompanyDto add(AuthenticatedUser currentUser, ServiceCompanyRequest request) {
        return ServiceCompanyDto.from(companyRepository.save(new ServiceCompany(
                currentAssociation.getId(currentUser), request.name().trim(), request.domain(), request.email(),
                request.phone())));
    }

    @Transactional
    public ServiceCompanyDto edit(AuthenticatedUser currentUser, Long id, ServiceCompanyRequest request) {
        ServiceCompany company = findAndLock(currentUser, id);
        company.edit(request.name().trim(), request.domain(), request.email(), request.phone());
        return ServiceCompanyDto.from(company);
    }

    @Transactional
    public void delete(AuthenticatedUser currentUser, Long id) {
        ServiceCompany company = findAndLock(currentUser, id);
        if (issueRepository.existsByServiceCompanyIdAndStatus(id, IssueStatus.IN_PROGRESS)) {
            throw new ApiException(HttpStatus.CONFLICT, "The company has issues in progress.");
        }
        companyRepository.delete(company);
    }

    private ServiceCompany findAndLock(AuthenticatedUser currentUser, Long id) {
        return companyRepository.findAndLockByIdAndAssociationId(id, currentAssociation.getId(currentUser))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Company not found."));
    }
}
