package com.qvorum.server.service;

import com.qvorum.server.dto.community.NotificationDto;

public record NotificationCreated(Long userId, NotificationDto notification) {
}
