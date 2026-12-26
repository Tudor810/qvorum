package com.qvorum.server.service.community;

import com.qvorum.server.dto.community.BallotRequest;
import com.qvorum.server.dto.community.VoteDto;
import com.qvorum.server.dto.community.VoteRequest;
import com.qvorum.server.dto.community.VoteResultsDto;
import com.qvorum.server.dto.community.VoteResultsDto.OptionResultDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.ApprovalRequest;
import com.qvorum.server.model.Ballot;
import com.qvorum.server.model.NotificationType;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.model.Vote;
import com.qvorum.server.model.VoteOption;
import com.qvorum.server.model.VoteStatus;
import com.qvorum.server.repository.ApartmentRepository;
import com.qvorum.server.repository.ApprovalRequestRepository;
import com.qvorum.server.repository.BallotRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.repository.VoteRepository;
import com.qvorum.server.security.AuthenticatedUser;
import com.qvorum.server.service.building.ApartmentAccess;
import com.qvorum.server.service.building.CurrentAssociation;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class VoteService {

    private final VoteRepository voteRepository;
    private final BallotRepository ballotRepository;
    private final ApartmentRepository apartmentRepository;
    private final UserRepository userRepository;
    private final CurrentAssociation currentAssociation;
    private final ApartmentAccess apartmentAccess;
    private final ApprovalRequestRepository approvalRequestRepository;
    private final NotificationService notificationService;

    public VoteService(
            VoteRepository voteRepository,
            BallotRepository ballotRepository,
            ApartmentRepository apartmentRepository,
            UserRepository userRepository,
            CurrentAssociation currentAssociation,
            ApartmentAccess apartmentAccess,
            ApprovalRequestRepository approvalRequestRepository,
            NotificationService notificationService) {
        this.voteRepository = voteRepository;
        this.ballotRepository = ballotRepository;
        this.apartmentRepository = apartmentRepository;
        this.userRepository = userRepository;
        this.currentAssociation = currentAssociation;
        this.apartmentAccess = apartmentAccess;
        this.approvalRequestRepository = approvalRequestRepository;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public List<VoteDto> list(AuthenticatedUser currentUser, VoteStatus status) {
        Long associationId = currentAssociation.getId(currentUser);
        List<Vote> votes = status == null
                ? voteRepository.findByAssociationIdOrderByCreatedAtDescIdDesc(associationId)
                : voteRepository.findByAssociationIdAndStatusOrderByCreatedAtDescIdDesc(associationId, status);
        Map<Long, Long> myOptions = findMyOptions(currentUser);
        return votes.stream()
                .map(vote -> VoteDto.from(vote, myOptions.get(vote.getId())))
                .toList();
    }

    @Transactional
    public VoteDto create(AuthenticatedUser currentUser, VoteRequest request) {
        List<String> options = request.options().stream().map(String::trim).toList();
        checkOptions(options);
        if (!request.deadline().isAfter(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The deadline must be in the future.");
        }
        Vote vote = voteRepository.save(new Vote(
                currentAssociation.getId(currentUser), request.title().trim(), request.description().trim(),
                options, LocalDateTime.ofInstant(request.deadline(), ZoneOffset.UTC),
                request.validationThreshold()));
        notifyResidents(vote, vote.getTitle(), vote.getDescription());
        return VoteDto.from(vote, null);
    }

    @Transactional
    public VoteDto close(AuthenticatedUser currentUser, Long voteId) {
        Vote vote = voteRepository
                .findAndLockByIdAndAssociationId(voteId, currentAssociation.getId(currentUser))
                .orElseThrow(VoteService::voteNotFound);
        if (vote.getStatus() != VoteStatus.ACTIVE) {
            throw new ApiException(HttpStatus.CONFLICT, "The vote is already closed.");
        }
        vote.close((int) apartmentRepository.countByAssociationId(vote.getAssociationId()));
        approvalRequestRepository.save(ApprovalRequest.forVoteResult(vote));
        return VoteDto.from(vote, null);
    }

    private static void checkOptions(List<String> options) {
        if (options.size() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Add at least 2 options.");
        }
        long different = options.stream().map(String::toLowerCase).distinct().count();
        if (different < options.size()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Each option must be different.");
        }
    }

    private void notifyResidents(Vote vote, String title, String message) {
        for (User resident : userRepository.findByAssociationIdAndRolesContaining(
                vote.getAssociationId(), Role.RESIDENT)) {
            notificationService.send(
                    resident.getId(), NotificationType.NEW_VOTE, title, message, vote.getId());
        }
    }

    @Transactional
    public VoteDto cast(AuthenticatedUser currentUser, Long voteId, BallotRequest request) {
        Apartment apartment = apartmentAccess.findOwn(currentUser);
        Vote vote = voteRepository
                .findAndShareByIdAndAssociationId(voteId, currentAssociation.getId(currentUser))
                .orElseThrow(VoteService::voteNotFound);
        if (!vote.isOpen()) {
            throw new ApiException(HttpStatus.CONFLICT, "The vote is closed.");
        }
        if (!vote.hasOption(request.optionId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This option does not exist.");
        }
        int saved = ballotRepository.saveIfFirst(
                vote.getId(), request.optionId(), apartment.getId(), LocalDateTime.now(ZoneOffset.UTC));
        if (saved == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "Your apartment has already voted.");
        }
        return VoteDto.from(vote, request.optionId());
    }

    @Transactional(readOnly = true)
    public VoteResultsDto getResults(AuthenticatedUser currentUser, Long voteId) {
        return countResults(findVote(currentUser, voteId));
    }

    public void publishDecision(Vote vote, boolean approved, String title, String message) {
        vote.decide(approved);
        notifyResidents(vote, title, message);
    }

    public VoteResultsDto countResults(Vote vote) {
        List<Ballot> ballots = ballotRepository.findByVoteId(vote.getId());
        long eligible = vote.getEligibleApartments().map(Integer::longValue)
                .orElseGet(() -> apartmentRepository.countByAssociationId(vote.getAssociationId()));
        boolean thresholdMet = eligible > 0 && ballots.size() * 100L >= vote.getValidationThreshold() * eligible;
        return new VoteResultsDto(
                vote.getId(),
                eligible,
                ballots.size(),
                percent(ballots.size(), eligible),
                thresholdMet,
                vote.getOptions().stream().map(option -> countOption(option, ballots)).toList(),
                vote.getStatus());
    }

    private static OptionResultDto countOption(VoteOption option, List<Ballot> ballots) {
        long count = ballots.stream().filter(ballot -> ballot.getOptionId().equals(option.getId())).count();
        return new OptionResultDto(option.getId(), option.getText(), count, percent(count, ballots.size()));
    }

    private static double percent(long part, long whole) {
        return whole == 0 ? 0 : Math.round(part * 1000.0 / whole) / 10.0;
    }

    private Vote findVote(AuthenticatedUser currentUser, Long voteId) {
        return voteRepository.findByIdAndAssociationId(voteId, currentAssociation.getId(currentUser))
                .orElseThrow(VoteService::voteNotFound);
    }

    private static ApiException voteNotFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "Vote not found.");
    }

    private Map<Long, Long> findMyOptions(AuthenticatedUser currentUser) {
        return userRepository.findById(currentUser.userId())
                .map(User::getApartment)
                .map(apartment -> ballotRepository.findByApartmentId(apartment.getId()))
                .orElse(List.of())
                .stream()
                .collect(Collectors.toMap(Ballot::getVoteId, Ballot::getOptionId));
    }
}
