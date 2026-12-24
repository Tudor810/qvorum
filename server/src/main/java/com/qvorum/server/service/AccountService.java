package com.qvorum.server.service;

import com.qvorum.server.dto.ChangeCredentialsRequest;
import com.qvorum.server.dto.ChangePasswordRequest;
import com.qvorum.server.dto.UpdateProfileRequest;
import com.qvorum.server.dto.UserDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.integration.EmailService;
import com.qvorum.server.integration.SmsService;
import com.qvorum.server.model.User;
import com.qvorum.server.monitoring.ClientRegistry;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import java.nio.charset.StandardCharsets;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class AccountService {

    private static final String STRONG_PASSWORD = "(?=.*[A-Za-z])(?=.*\\d).{8,}";
    private static final int MAX_PASSWORD_BYTES = 72;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final ClientRegistry clientRegistry;
    private final EmailService emailService;
    private final SmsService smsService;
    private final TransactionTemplate transactionTemplate;

    public AccountService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            ClientRegistry clientRegistry,
            EmailService emailService,
            SmsService smsService,
            TransactionTemplate transactionTemplate) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.clientRegistry = clientRegistry;
        this.emailService = emailService;
        this.smsService = smsService;
        this.transactionTemplate = transactionTemplate;
    }

    @Transactional(readOnly = true)
    public UserDto getProfile(AuthenticatedUser currentUser) {
        return UserDto.from(findUser(currentUser));
    }

    @Transactional
    public UserDto updateProfile(AuthenticatedUser currentUser, UpdateProfileRequest request) {
        User user = findUser(currentUser);
        user.updateDetails(request.firstName().trim(), request.lastName().trim(), request.phone());
        return UserDto.from(user);
    }

    @Transactional
    public void changePassword(AuthenticatedUser currentUser, ChangePasswordRequest request) {
        checkPasswordRules(request.newPassword());
        User user = findUser(currentUser);
        checkCurrentPassword(user, request.currentPassword());
        setNewPassword(user, request.currentPassword(), request.newPassword());
        clientRegistry.disconnectOtherSessions(user.getId(), currentUser.clientId());
    }

    public void changeCredentials(AuthenticatedUser currentUser, ChangeCredentialsRequest request) {
        if (request.newEmail() == null && request.newPassword() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a new email or a new password.");
        }
        if (request.newPassword() != null) {
            checkPasswordRules(request.newPassword());
        }
        transactionTemplate.executeWithoutResult(transaction -> saveAndConfirmCredentials(currentUser, request));
        clientRegistry.disconnectOtherSessions(currentUser.userId(), currentUser.clientId());
    }

    private void saveAndConfirmCredentials(AuthenticatedUser currentUser, ChangeCredentialsRequest request) {
        User user = findUser(currentUser);
        String previousEmail = user.getEmail();
        checkCurrentPassword(user, request.currentPassword());

        if (request.newPassword() != null) {
            setNewPassword(user, request.currentPassword(), request.newPassword());
        }
        if (request.newEmail() != null) {
            setNewEmail(user, request.newEmail());
        }
        sendConfirmation(previousEmail, user.getPhone(), request);
    }

    private void setNewPassword(User user, String currentPassword, String newPassword) {
        if (newPassword.equals(currentPassword)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "The new password must be different from the current one.");
        }
        user.changePassword(passwordEncoder.encode(newPassword));
    }

    private void setNewEmail(User user, String newEmail) {
        if (newEmail.equalsIgnoreCase(user.getEmail())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This is already your email.");
        }
        if (userRepository.existsByEmailIgnoreCase(newEmail)) {
            throw emailAlreadyUsed();
        }
        user.changeEmail(newEmail);
        try {
            userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            throw emailAlreadyUsed();
        }
    }

    private void sendConfirmation(String email, String phone, ChangeCredentialsRequest request) {
        StringBuilder body = new StringBuilder("Hello,\n\n");
        if (request.newEmail() != null) {
            body.append("The email of your Qvorum account was changed to ").append(request.newEmail()).append(".\n");
        }
        if (request.newPassword() != null) {
            body.append("The password of your Qvorum account was changed.\n");
        }
        body.append("\nIf you did not make this change, contact your administrator.\n");

        emailService.send(email, "Your Qvorum login details were changed", body.toString());
        if (phone != null) {
            smsService.send(phone, "Your Qvorum login details were changed. "
                    + "If you did not make this change, contact your administrator.");
        }
    }

    private User findUser(AuthenticatedUser currentUser) {
        return userRepository.findById(currentUser.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "The account no longer exists."));
    }

    private void checkCurrentPassword(User user, String currentPassword) {
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Current password is wrong.");
        }
    }

    private static void checkPasswordRules(String newPassword) {
        if (!newPassword.matches(STRONG_PASSWORD)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Use at least 8 characters, with a letter and a digit.");
        }
        if (newPassword.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Use at most 72 characters.");
        }
    }

    private static ApiException emailAlreadyUsed() {
        return new ApiException(HttpStatus.CONFLICT, "This email is already used.");
    }
}
