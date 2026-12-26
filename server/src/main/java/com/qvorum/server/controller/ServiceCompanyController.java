package com.qvorum.server.controller;

import com.qvorum.server.dto.community.ServiceCompanyDto;
import com.qvorum.server.dto.community.ServiceCompanyRequest;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.community.ServiceCompanyService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/service-companies")
@PreAuthorize("hasRole('ADMINISTRATOR')")
public class ServiceCompanyController {

    private final ServiceCompanyService companyService;

    public ServiceCompanyController(ServiceCompanyService companyService) {
        this.companyService = companyService;
    }

    @GetMapping
    public List<ServiceCompanyDto> list(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return companyService.list(currentUser);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ServiceCompanyDto add(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody ServiceCompanyRequest request) {
        return companyService.add(currentUser, request);
    }

    @PutMapping("/{id}")
    public ServiceCompanyDto edit(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody ServiceCompanyRequest request) {
        return companyService.edit(currentUser, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        companyService.delete(currentUser, id);
    }
}
