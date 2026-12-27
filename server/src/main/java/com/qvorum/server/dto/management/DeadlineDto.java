package com.qvorum.server.dto.management;

import com.qvorum.server.model.Deadline;
import com.qvorum.server.model.DeadlineType;
import java.time.LocalDate;

public record DeadlineDto(
        Long id,
        String title,
        String description,
        LocalDate dueDate,
        DeadlineType type,
        int remindDaysBefore) {

    public static DeadlineDto from(Deadline deadline) {
        return new DeadlineDto(
                deadline.getId(), deadline.getTitle(), deadline.getDescription(), deadline.getDueDate(),
                deadline.getType(), deadline.getRemindDaysBefore());
    }
}
