package com.qvorum.server.service.account;

import com.qvorum.server.dto.account.ChangeCredentialsRequest;
import com.qvorum.server.dto.account.ChangePasswordRequest;
import com.qvorum.server.dto.account.UpdateProfileRequest;
import com.qvorum.server.dto.account.UserDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.integration.EmailService;
import com.qvorum.server.integration.SmsService;
import com.qvorum.server.model.User;
import com.qvorum.server.monitoring.ClientRegistry;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class AccountService {

    private final UserRepository userRepository;
    private final PendingRegistrations pendingRegistrations;
    private final PasswordEncoder passwordEncoder;
    private final ClientRegistry clientRegistry;
    private final EmailService emailService;
    private final SmsService smsService;
    private final TransactionTemplate transactionTemplate;

    public AccountService(
            UserRepository userRepository,
            PendingRegistrations pendingRegistrations,
            PasswordEncoder passwordEncoder,
            ClientRegistry clientRegistry,
            EmailService emailService,
            SmsService smsService,
            TransactionTemplate transactionTemplate) {
        this.userRepository = userRepository;
        this.pendingRegistrations = pendingRegistrations;
        this.passwordEncoder = passwordEncoder;
        this.clientRegistry = clientRegistry;
        this.emailService = emailService;
        this.smsService = smsService;
        this.transactionTemplate = transactionTemplate;
    }

    @Transactional(readOnly = true)
    public UserDto getProfile(AuthenticatedUser currentUser) {
        return userRepository.findById(currentUser.userId())
                .map(UserDto::from)
                .orElseThrow(AccountService::accountNoLongerExists);
    }

    @Transactional
    public UserDto updateProfile(AuthenticatedUser currentUser, UpdateProfileRequest request) {
        User user = findAndLockUser(currentUser);
        user.updateDetails(request.firstName().trim(), request.lastName().trim(), request.phone());
        return UserDto.from(user);
    }

    public void changePassword(AuthenticatedUser currentUser, ChangePasswordRequest request) {
        PasswordRules.check(request.newPassword());
        transactionTemplate.executeWithoutResult(transaction -> {
            User user = findAndLockUser(currentUser);
            checkCurrentPassword(user, request.currentPassword());
            setNewPassword(user, request.currentPassword(), request.newPassword());
        });
        clientRegistry.disconnectOtherSessions(currentUser.userId(), currentUser.clientId());
    }

    public void changeCredentials(AuthenticatedUser currentUser, ChangeCredentialsRequest request) {
        if (request.newEmail() == null && request.newPassword() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a new email or a new password.");
        }
        if (request.newPassword() != null) {
            PasswordRules.check(request.newPassword());
        }
        transactionTemplate.executeWithoutResult(transaction -> saveAndConfirmCredentials(currentUser, request));
        clientRegistry.disconnectOtherSessions(currentUser.userId(), currentUser.clientId());
    }

    private void saveAndConfirmCredentials(AuthenticatedUser currentUser, ChangeCredentialsRequest request) {
        User user = findAndLockUser(currentUser);
        String previousEmail = user.getEmail();
        checkCurrentPassword(user, request.currentPassword());

        if (request.newPassword() != null) {
            setNewPassword(user, request.currentPassword(), request.newPassword());
        }
        if (request.newEmail() != null) {
            setNewEmail(user, request.newEmail());
        }
        sendConfirmation(user, previousEmail, request);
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
        if (!pendingRegistrations.makeEmailAvailable(newEmail)) {
            throw emailAlreadyUsed();
        }
        user.changeEmail(newEmail);
        try {
            userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            throw emailAlreadyUsed();
        }
    }

    private void sendConfirmation(User user, String previousEmail, ChangeCredentialsRequest request) {
        StringBuilder body = new StringBuilder("Hello,\n\n");
        if (request.newEmail() != null) {
            body.append("The email of your Qvorum account was changed to ").append(request.newEmail()).append(".\n");
        }
        if (request.newPassword() != null) {
            body.append("The password of your Qvorum account was changed.\n");
        }
        body.append("\nIf you did not make this change, contact your administrator.\n");

        emailService.send(user.getEmail(), "Your Qvorum login details were changed", body.toString());
        if (request.newEmail() != null) {
            emailService.send(previousEmail, "Your Qvorum login details were changed", body.toString());
        }
        if (user.getPhone() != null) {
            smsService.send(user.getPhone(), "Your Qvorum login details were changed. "
                    + "If you did not make this change, contact your administrator.");
        }
    }

    private User findAndLockUser(AuthenticatedUser currentUser) {
        return userRepository.findAndLockById(currentUser.userId())
                .orElseThrow(AccountService::accountNoLongerExists);
    }

    private void checkCurrentPassword(User user, String currentPassword) {
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Current password is wrong.");
        }
    }

    private static ApiException accountNoLongerExists() {
        return new ApiException(HttpStatus.NOT_FOUND, "The account no longer exists.");
    }

    private static ApiException emailAlreadyUsed() {
        return new ApiException(HttpStatus.CONFLICT, "This email is already used.");
    }
}
