package com.qvorum.server.dto.account;

import com.qvorum.server.dto.building.AssociationRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

public record RegisterRequest(
        @NotNull(message = "Enter your details.")
        @Valid
        AdministratorRequest administrator,

        @NotNull(message = "Enter the details of the association.")
        @Valid
        AssociationRequest association) {
}
