package com.qvorum.server.service;

import com.qvorum.server.dto.BallotRequest;
import com.qvorum.server.dto.VoteDto;
import com.qvorum.server.dto.VoteResultsDto;
import com.qvorum.server.dto.VoteResultsDto.OptionResultDto;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.Ballot;
import com.qvorum.server.model.User;
import com.qvorum.server.model.Vote;
import com.qvorum.server.model.VoteOption;
import com.qvorum.server.model.VoteStatus;
import com.qvorum.server.repository.ApartmentRepository;
import com.qvorum.server.repository.BallotRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.repository.VoteRepository;
import com.qvorum.server.security.AuthenticatedUser;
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

    public VoteService(
            VoteRepository voteRepository,
            BallotRepository ballotRepository,
            ApartmentRepository apartmentRepository,
            UserRepository userRepository,
            CurrentAssociation currentAssociation,
            ApartmentAccess apartmentAccess) {
        this.voteRepository = voteRepository;
        this.ballotRepository = ballotRepository;
        this.apartmentRepository = apartmentRepository;
        this.userRepository = userRepository;
        this.currentAssociation = currentAssociation;
        this.apartmentAccess = apartmentAccess;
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
    public VoteDto cast(AuthenticatedUser currentUser, Long voteId, BallotRequest request) {
        Apartment apartment = apartmentAccess.findOwn(currentUser);
        Vote vote = findVote(currentUser, voteId);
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
        Vote vote = findVote(currentUser, voteId);
        List<Ballot> ballots = ballotRepository.findByVoteId(vote.getId());
        long eligible = apartmentRepository.countByAssociationId(vote.getAssociationId());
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
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vote not found."));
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
