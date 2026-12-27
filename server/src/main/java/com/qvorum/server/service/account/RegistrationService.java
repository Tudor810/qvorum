package com.qvorum.server.service.account;

import com.qvorum.server.dto.account.AdministratorRequest;
import com.qvorum.server.dto.account.LoginResponse;
import com.qvorum.server.dto.account.RegisterRequest;
import com.qvorum.server.dto.account.RegisterResponse;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.integration.EmailService;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.monitoring.ClientDevice;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.service.building.AssociationService;
import com.qvorum.server.service.support.RetryingTransaction;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class RegistrationService {

    private static final Duration LINK_VALIDITY = Duration.ofHours(24);
    private static final int TOKEN_BYTES = 32;

    private final UserRepository userRepository;
    private final AssociationService associationService;
    private final PendingRegistrations pendingRegistrations;
    private final AuthService authService;
    private final EmailService emailService;
    private final PasswordEncoder passwordEncoder;
    private final TransactionTemplate transactionTemplate;
    private final RetryingTransaction retryingTransaction;
    private final String webUrl;
    private final SecureRandom random = new SecureRandom();

    public RegistrationService(
            UserRepository userRepository,
            AssociationService associationService,
            PendingRegistrations pendingRegistrations,
            AuthService authService,
            EmailService emailService,
            PasswordEncoder passwordEncoder,
            TransactionTemplate transactionTemplate,
            RetryingTransaction retryingTransaction,
            @Value("${qvorum.web-url}") String webUrl) {
        this.userRepository = userRepository;
        this.associationService = associationService;
        this.pendingRegistrations = pendingRegistrations;
        this.authService = authService;
        this.emailService = emailService;
        this.passwordEncoder = passwordEncoder;
        this.transactionTemplate = transactionTemplate;
        this.retryingTransaction = retryingTransaction;
        this.webUrl = webUrl;
    }

    public RegisterResponse register(RegisterRequest request) {
        PasswordRules.check(request.administrator().password());
        String passwordHash = passwordEncoder.encode(request.administrator().password());
        String token = createToken();
        return retryingTransaction.execute(() -> {
            User administrator = createAdministrator(request.administrator(), passwordHash, hash(token));
            associationService.create(administrator, request.association());
            sendLink(administrator.getEmail(), token);
            return new RegisterResponse("Check your email to activate the account.");
        });
    }

    public LoginResponse verifyEmail(String token, ClientDevice device) {
        User administrator = transactionTemplate.execute(transaction -> {
            User user = userRepository.findAndLockByVerificationTokenHash(hash(token))
                    .filter(RegistrationService::isLinkStillValid)
                    .orElseThrow(() -> new ApiException(
                            HttpStatus.BAD_REQUEST, "The link is invalid or has expired."));
            user.confirmEmail();
            return user;
        });
        return authService.startSession(administrator, device);
    }

    private User createAdministrator(AdministratorRequest request, String passwordHash, String tokenHash) {
        if (!pendingRegistrations.makeEmailAvailable(request.email())) {
            throw new ApiException(HttpStatus.CONFLICT, "This email is already registered.");
        }
        User administrator = new User(request.firstName().trim(), request.lastName().trim(), request.email(),
                passwordHash, Set.of(Role.ADMINISTRATOR));
        administrator.updateDetails(administrator.getFirstName(), administrator.getLastName(), request.phone());
        administrator.changePassword(passwordHash);
        administrator.requireEmailConfirmation(tokenHash);
        return userRepository.saveAndFlush(administrator);
    }

    private void sendLink(String email, String token) {
        emailService.send(email, "Confirm your Qvorum account", """
                Hello,

                Open this link to activate your Qvorum account. It is valid for 24 hours:

                %s/verify-email?token=%s

                If you did not create this account, ignore this email.
                """.formatted(webUrl, token));
    }

    private static boolean isLinkStillValid(User user) {
        return LocalDateTime.now().isBefore(user.getCreatedAt().plus(LINK_VALIDITY));
    }

    private String createToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is not available", e);
        }
    }
}
