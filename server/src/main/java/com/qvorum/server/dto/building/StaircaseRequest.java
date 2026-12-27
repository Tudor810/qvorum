package com.qvorum.server.dto.building;

import com.fasterxml.jackson.annotation.JsonCreator;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record StaircaseRequest(
        Long id,

        @NotBlank(message = "Enter the name of the staircase.")
        @Size(max = 20, message = "Use at most 20 characters.")
        String name) {

    @JsonCreator(mode = JsonCreator.Mode.PROPERTIES)
    public StaircaseRequest {
        name = name == null ? null : name.trim();
    }

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public static StaircaseRequest named(String name) {
        return new StaircaseRequest(null, name);
    }
}
