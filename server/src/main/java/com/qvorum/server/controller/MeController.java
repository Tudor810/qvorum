package com.qvorum.server.controller;

import com.qvorum.server.dto.account.ChangeCredentialsRequest;
import com.qvorum.server.dto.account.ChangePasswordRequest;
import com.qvorum.server.dto.account.UpdateProfileRequest;
import com.qvorum.server.dto.account.UserDto;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.account.AccountService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/me")
public class MeController {

    private final AccountService accountService;

    public MeController(AccountService accountService) {
        this.accountService = accountService;
    }

    @GetMapping
    public UserDto getProfile(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return accountService.getProfile(currentUser);
    }

    @PutMapping
    public UserDto updateProfile(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody UpdateProfileRequest request) {
        return accountService.updateProfile(currentUser, request);
    }

    @PutMapping("/credentials")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changeCredentials(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody ChangeCredentialsRequest request) {
        accountService.changeCredentials(currentUser, request);
    }

    @PutMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody ChangePasswordRequest request) {
        accountService.changePassword(currentUser, request);
    }
}
