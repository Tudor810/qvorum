package com.qvorum.server.service.management;

import com.qvorum.server.dto.management.DeadlineDto;
import com.qvorum.server.dto.management.DeadlineRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Deadline;
import com.qvorum.server.repository.DeadlineRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.CurrentAssociation;
import com.qvorum.server.service.building.MeterService;
import com.qvorum.server.service.support.Period;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DeadlineService {

    private final DeadlineRepository deadlineRepository;
    private final CurrentAssociation currentAssociation;

    public DeadlineService(DeadlineRepository deadlineRepository, CurrentAssociation currentAssociation) {
        this.deadlineRepository = deadlineRepository;
        this.currentAssociation = currentAssociation;
    }

    @Transactional(readOnly = true)
    public List<DeadlineDto> list(AuthenticatedUser currentUser, LocalDate from, LocalDate to) {
        Long associationId = currentAssociation.getId(currentUser);
        Period.check(from, to);
        return deadlineRepository
                .findByAssociationIdAndDueDateBetweenOrderByDueDateAscIdAsc(associationId, from, to).stream()
                .map(DeadlineDto::from)
                .toList();
    }

    @Transactional
    public DeadlineDto add(AuthenticatedUser currentUser, DeadlineRequest request) {
        Long associationId = currentAssociation.getId(currentUser);
        checkDate(request.dueDate());
        return DeadlineDto.from(deadlineRepository.save(new Deadline(
                associationId, request.title(), request.description(), request.dueDate(), request.type(),
                request.remindDaysBefore())));
    }

    @Transactional
    public DeadlineDto edit(AuthenticatedUser currentUser, Long id, DeadlineRequest request) {
        Deadline deadline = findAndLock(currentUser, id);
        if (!request.dueDate().equals(deadline.getDueDate())) {
            checkDate(request.dueDate());
        }
        deadline.edit(
                request.title(), request.description(), request.dueDate(), request.type(),
                request.remindDaysBefore());
        return DeadlineDto.from(deadline);
    }

    @Transactional
    public void delete(AuthenticatedUser currentUser, Long id) {
        deadlineRepository.delete(findAndLock(currentUser, id));
    }

    private static void checkDate(LocalDate dueDate) {
        if (!dueDate.isAfter(LocalDate.now(MeterService.BUILDING_TIME))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The date must be in the future.");
        }
        if (!dueDate.isBefore(Period.LATEST)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose a date before the year 2100.");
        }
    }

    private Deadline findAndLock(AuthenticatedUser currentUser, Long id) {
        return deadlineRepository.findAndLockByIdAndAssociationId(id, currentAssociation.getId(currentUser))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Deadline not found."));
    }
}
