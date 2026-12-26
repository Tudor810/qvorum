package com.qvorum.server.dto.community;

import com.qvorum.server.model.Vote;
import com.qvorum.server.model.VoteOption;
import com.qvorum.server.model.VoteStatus;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

public record VoteDto(
        Long id,
        String title,
        String description,
        List<OptionDto> options,
        Instant deadline,
        int validationThreshold,
        VoteStatus status,
        Long myOptionId) {

    public record OptionDto(Long id, String text) {

        public static OptionDto from(VoteOption option) {
            return new OptionDto(option.getId(), option.getText());
        }
    }

    public static VoteDto from(Vote vote, Long myOptionId) {
        return new VoteDto(
                vote.getId(),
                vote.getTitle(),
                vote.getDescription(),
                vote.getOptions().stream().map(OptionDto::from).toList(),
                vote.getDeadline().toInstant(ZoneOffset.UTC),
                vote.getValidationThreshold(),
                vote.getStatus(),
                myOptionId);
    }
}
