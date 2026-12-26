package com.qvorum.server.dto.community;

import com.qvorum.server.model.VoteStatus;
import java.util.List;

public record VoteResultsDto(
        Long voteId,
        long eligible,
        long ballots,
        double turnout,
        boolean thresholdMet,
        List<OptionResultDto> options,
        VoteStatus status) {

    public record OptionResultDto(Long id, String text, long ballots, double percent) {
    }
}
