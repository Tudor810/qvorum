package com.qvorum.server.dto.community;

import com.qvorum.server.model.AnnouncementRead;
import com.qvorum.server.model.User;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

public record AnnouncementReadsDto(int totalResidents, List<ReadDto> reads) {

    public record ReadDto(Long userId, String name, String apartmentNumber, Instant readAt) {

        public static ReadDto from(AnnouncementRead read) {
            User user = read.getUser();
            return new ReadDto(
                    user.getId(),
                    user.getFirstName() + " " + user.getLastName(),
                    user.getApartment() == null ? null : user.getApartment().getNumber(),
                    read.getReadAt().toInstant(ZoneOffset.UTC));
        }
    }
}
