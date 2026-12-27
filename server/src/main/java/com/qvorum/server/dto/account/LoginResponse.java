package com.qvorum.server.dto.account;

/** Matches AuthResponse in shared/src/types. */
public record LoginResponse(String token, UserDto user) {
}
