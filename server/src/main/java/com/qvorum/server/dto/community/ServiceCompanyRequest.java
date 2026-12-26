package com.qvorum.server.dto.community;

import com.qvorum.server.model.IssueCategory;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ServiceCompanyRequest(
        @NotBlank(message = "Enter the name of the company.")
        @Size(max = 150, message = "Use at most 150 characters.")
        String name,

        @NotNull(message = "Choose a domain.")
        IssueCategory domain,

        @NotNull(message = "Enter the email address.")
        @Email(regexp = "[^\\s@]+@[^\\s@]+\\.[^\\s@]+", message = "Enter a valid email address.")
        @Size(max = 255, message = "Enter a valid email address.")
        String email,

        @NotNull(message = "Enter the phone number.")
        @Pattern(regexp = "\\+?([\\s.-]*\\d){9,15}", message = "Enter a valid phone number.")
        @Size(max = 20, message = "Enter a valid phone number.")
        String phone) {
}
