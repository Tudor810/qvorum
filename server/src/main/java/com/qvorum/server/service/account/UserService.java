package com.qvorum.server.service.account;

import com.qvorum.server.dto.account.CreateUserRequest;
import com.qvorum.server.dto.account.EditUserRequest;
import com.qvorum.server.dto.account.UserCredentialsRequest;
import com.qvorum.server.dto.account.UserDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.monitoring.ClientRegistry;
import com.qvorum.server.repository.ApartmentRepository;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.ApartmentService;
import com.qvorum.server.service.building.CurrentAssociation;
import com.qvorum.server.service.support.RetryingTransaction;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class UserService {

    private static final Comparator<User> PRESIDENT_FIRST_THEN_BY_APARTMENT = Comparator
            .comparing((User user) -> !user.hasRole(Role.PRESIDENT))
            .thenComparing(User::getApartment, Comparator.nullsLast(ApartmentService.BY_STAIRCASE_AND_NUMBER));

    private final UserRepository userRepository;
    private final ApartmentRepository apartmentRepository;
    private final AssociationRepository associationRepository;
    private final CurrentAssociation currentAssociation;
    private final PendingRegistrations pendingRegistrations;
    private final AccountMessages accountMessages;
    private final PasswordEncoder passwordEncoder;
    private final ClientRegistry clientRegistry;
    private final TransactionTemplate transactionTemplate;
    private final RetryingTransaction retryingTransaction;

    public UserService(
            UserRepository userRepository,
            ApartmentRepository apartmentRepository,
            AssociationRepository associationRepository,
            CurrentAssociation currentAssociation,
            PendingRegistrations pendingRegistrations,
            AccountMessages accountMessages,
            PasswordEncoder passwordEncoder,
            ClientRegistry clientRegistry,
            TransactionTemplate transactionTemplate,
            RetryingTransaction retryingTransaction) {
        this.userRepository = userRepository;
        this.apartmentRepository = apartmentRepository;
        this.associationRepository = associationRepository;
        this.currentAssociation = currentAssociation;
        this.pendingRegistrations = pendingRegistrations;
        this.accountMessages = accountMessages;
        this.passwordEncoder = passwordEncoder;
        this.clientRegistry = clientRegistry;
        this.transactionTemplate = transactionTemplate;
        this.retryingTransaction = retryingTransaction;
    }

    @Transactional(readOnly = true)
    public List<UserDto> list(AuthenticatedUser currentUser, Role role) {
        return userRepository.findByAssociationId(currentAssociation.getId(currentUser)).stream()
                .filter(user -> role == null || user.hasRole(role))
                .sorted(PRESIDENT_FIRST_THEN_BY_APARTMENT)
                .map(UserDto::from)
                .toList();
    }

    public UserDto create(AuthenticatedUser currentUser, CreateUserRequest request) {
        if (request.role() == Role.ADMINISTRATOR) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose the role resident or president.");
        }
        String temporaryPassword = TemporaryPassword.generate();
        String passwordHash = passwordEncoder.encode(temporaryPassword);
        return retryingTransaction.execute(() -> {
            User user = save(findAndLockAssociation(currentUser), request, passwordHash);
            accountMessages.sendWelcome(user, temporaryPassword);
            return UserDto.from(user);
        });
    }

    public UserDto edit(AuthenticatedUser currentUser, Long id, EditUserRequest request) {
        return retryingTransaction.execute(() -> {
            User user = findAndLock(currentUser, id);
            user.updateDetails(request.firstName().trim(), request.lastName().trim(), request.phone());
            moveToApartment(user, request.apartmentId());
            return UserDto.from(user);
        });
    }

    public void changeCredentials(AuthenticatedUser currentUser, Long id, UserCredentialsRequest request) {
        if (request.newEmail() == null && !request.resetPassword()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a new email or reset the password.");
        }
        String temporaryPassword = TemporaryPassword.generate();
        String passwordHash = passwordEncoder.encode(temporaryPassword);
        retryingTransaction.execute(() -> {
            User user = findAndLock(currentUser, id);
            String previousEmail = user.getEmail();
            if (request.newEmail() != null) {
                changeEmail(user, request.newEmail());
            }
            if (request.resetPassword()) {
                user.useTemporaryPassword(passwordHash);
            }
            userRepository.flush();
            announceChange(user, previousEmail, request, temporaryPassword);
            return user;
        });
        clientRegistry.disconnectAllSessions(id);
    }

    public void delete(AuthenticatedUser currentUser, Long id) {
        transactionTemplate.executeWithoutResult(transaction ->
                userRepository.delete(findAndLock(currentUser, id)));
        clientRegistry.disconnectAllSessions(id);
    }

    private User save(Association association, CreateUserRequest request, String passwordHash) {
        checkEmailIsFree(request.email());
        if (request.role() == Role.PRESIDENT && hasPresident(association)) {
            throw new ApiException(HttpStatus.CONFLICT, "The association already has a president.");
        }
        User user = new User(request.firstName().trim(), request.lastName().trim(), request.email(),
                passwordHash, Set.of(request.role()));
        user.updateDetails(user.getFirstName(), user.getLastName(), request.phone());
        user.joinAssociation(association);
        moveToApartment(user, request.apartmentId());
        return userRepository.saveAndFlush(user);
    }

    private boolean hasPresident(Association association) {
        return !userRepository.findByAssociationIdAndRolesContaining(association.getId(), Role.PRESIDENT).isEmpty();
    }

    private void moveToApartment(User user, Long apartmentId) {
        if (apartmentId == null) {
            if (!user.hasRole(Role.PRESIDENT)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Choose an apartment.");
            }
            user.moveToApartment(null);
            return;
        }
        Apartment apartment = apartmentRepository
                .findAndLockByIdAndAssociationId(apartmentId, user.getAssociation().getId())
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST, "Choose an apartment of this association."));
        boolean hasAnotherAccount = userRepository.findByApartmentId(apartmentId)
                .filter(resident -> !resident.getId().equals(user.getId()))
                .isPresent();
        if (hasAnotherAccount) {
            throw new ApiException(HttpStatus.CONFLICT, "The apartment already has an account.");
        }
        user.moveToApartment(apartment);
    }

    private void changeEmail(User user, String newEmail) {
        if (newEmail.equalsIgnoreCase(user.getEmail())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The account already has this email.");
        }
        checkEmailIsFree(newEmail);
        user.changeEmail(newEmail);
    }

    private void checkEmailIsFree(String email) {
        if (!pendingRegistrations.makeEmailAvailable(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "This email is already used.");
        }
    }

    private void announceChange(
            User user, String previousEmail, UserCredentialsRequest request, String temporaryPassword) {
        if (request.resetPassword()) {
            accountMessages.sendNewPassword(user, temporaryPassword);
        }
        if (request.newEmail() != null) {
            accountMessages.announceEmailChange(user, user.getEmail());
            accountMessages.announceEmailChange(user, previousEmail);
        }
        accountMessages.announceChangeBySms(user);
    }

    private Association findAndLockAssociation(AuthenticatedUser currentUser) {
        return associationRepository
                .findAndLockByIdAndAdministratorId(currentAssociation.getId(currentUser), currentUser.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "You are not allowed to do this."));
    }

    private User findAndLock(AuthenticatedUser currentUser, Long id) {
        return userRepository.findAndLockByIdAndAssociationId(id, currentAssociation.getId(currentUser))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Account not found."));
    }
}
