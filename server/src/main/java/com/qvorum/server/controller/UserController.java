package com.qvorum.server.controller;

import com.qvorum.server.dto.account.CreateUserRequest;
import com.qvorum.server.dto.account.EditUserRequest;
import com.qvorum.server.dto.account.UserCredentialsRequest;
import com.qvorum.server.dto.account.UserDto;
import com.qvorum.server.model.Role;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.account.UserService;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/users")
@PreAuthorize("hasRole('ADMINISTRATOR')")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public List<UserDto> list(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) Role role) {
        return userService.list(currentUser, role);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserDto create(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody CreateUserRequest request) {
        return userService.create(currentUser, request);
    }

    @PutMapping("/{id}")
    public UserDto edit(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody EditUserRequest request) {
        return userService.edit(currentUser, id, request);
    }

    @PutMapping("/{id}/credentials")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changeCredentials(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody UserCredentialsRequest request) {
        userService.changeCredentials(currentUser, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser currentUser, @PathVariable Long id) {
        userService.delete(currentUser, id);
    }
}
