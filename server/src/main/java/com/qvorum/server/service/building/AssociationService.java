package com.qvorum.server.service.building;

import com.qvorum.server.dto.building.AssociationDto;
import com.qvorum.server.dto.building.AssociationRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.Staircase;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.StaircaseRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.account.PendingRegistrations;
import com.qvorum.server.service.support.NaturalOrder;
import com.qvorum.server.service.support.RetryingTransaction;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssociationService {

    private static final BigDecimal MAX_PENALTY_RATE = new BigDecimal("0.2");

    private final AssociationRepository associationRepository;
    private final StaircaseRepository staircaseRepository;
    private final UserRepository userRepository;
    private final AssociationStaircases associationStaircases;
    private final PendingRegistrations pendingRegistrations;
    private final RetryingTransaction retryingTransaction;

    public AssociationService(
            AssociationRepository associationRepository,
            StaircaseRepository staircaseRepository,
            UserRepository userRepository,
            AssociationStaircases associationStaircases,
            PendingRegistrations pendingRegistrations,
            RetryingTransaction retryingTransaction) {
        this.associationRepository = associationRepository;
        this.staircaseRepository = staircaseRepository;
        this.userRepository = userRepository;
        this.associationStaircases = associationStaircases;
        this.pendingRegistrations = pendingRegistrations;
        this.retryingTransaction = retryingTransaction;
    }

    @Transactional(readOnly = true)
    public List<AssociationDto> list(AuthenticatedUser currentUser) {
        return toDtos(associationRepository.findByAdministratorIdOrderByIdDesc(currentUser.userId()));
    }

    public AssociationDto add(AuthenticatedUser currentUser, AssociationRequest request) {
        return retryingTransaction.execute(() ->
                toDto(create(userRepository.getReferenceById(currentUser.userId()), request)));
    }

    public AssociationDto edit(AuthenticatedUser currentUser, Long id, AssociationRequest request) {
        return retryingTransaction.execute(() -> {
            Association association = associationRepository
                    .findAndLockByIdAndAdministratorId(id, currentUser.userId())
                    .orElseThrow(() -> new ApiException(
                            HttpStatus.FORBIDDEN, "You are not allowed to do this."));
            checkRules(request, id);
            association.edit(request.name(), request.address(), request.fiscalCode(), request.iban(),
                    request.dueDay(), request.readingStartDay(), request.readingEndDay(), request.penaltyRate(),
                    request.graceDays(), request.approvalThreshold());
            associationStaircases.replace(association, request.staircases());
            return toDto(association);
        });
    }

    public Association create(User administrator, AssociationRequest request) {
        checkRules(request, null);
        Association association = associationRepository.save(new Association(
                administrator, request.name(), request.address(), request.fiscalCode(), request.iban(),
                request.dueDay(), request.readingStartDay(), request.readingEndDay(), request.penaltyRate(),
                request.graceDays(), request.approvalThreshold()));
        associationStaircases.replace(association, request.staircases());
        return association;
    }

    private void checkRules(AssociationRequest request, Long ownId) {
        if (request.penaltyRate().compareTo(MAX_PENALTY_RATE) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The penalty cannot exceed 0.2% per day.");
        }
        if (request.readingStartDay() > request.readingEndDay()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The reading period cannot end before it starts.");
        }
        if (!pendingRegistrations.makeFiscalCodeAvailable(request.fiscalCode(), ownId)) {
            throw new ApiException(HttpStatus.CONFLICT, "This fiscal code is already registered.");
        }
    }

    private AssociationDto toDto(Association association) {
        return toDtos(List.of(association)).getFirst();
    }

    private List<AssociationDto> toDtos(List<Association> associations) {
        Map<Long, List<Staircase>> staircases = staircaseRepository
                .findByAssociationIdIn(associations.stream().map(Association::getId).toList()).stream()
                .sorted(Comparator.comparing(staircase -> NaturalOrder.key(staircase.getName())))
                .collect(Collectors.groupingBy(staircase -> staircase.getAssociation().getId()));
        return associations.stream()
                .map(association -> AssociationDto.from(
                        association, staircases.getOrDefault(association.getId(), List.of())))
                .toList();
    }
}
