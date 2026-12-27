package com.qvorum.server.service.building;

import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class CurrentAssociation {

    private static final String HEADER = "X-Association-Id";

    private final HttpServletRequest request;
    private final AssociationRepository associationRepository;
    private final UserRepository userRepository;

    public CurrentAssociation(
            HttpServletRequest request,
            AssociationRepository associationRepository,
            UserRepository userRepository) {
        this.request = request;
        this.associationRepository = associationRepository;
        this.userRepository = userRepository;
    }

    public Long getId(AuthenticatedUser currentUser) {
        return currentUser.hasRole(Role.ADMINISTRATOR)
                ? selectedAssociationOf(currentUser)
                : ownAssociationOf(currentUser);
    }

    private Long selectedAssociationOf(AuthenticatedUser administrator) {
        Long associationId = readHeader();
        if (!associationRepository.existsByIdAndAdministratorId(associationId, administrator.userId())) {
            throw notAllowed();
        }
        return associationId;
    }

    private Long ownAssociationOf(AuthenticatedUser currentUser) {
        return userRepository.findById(currentUser.userId())
                .map(User::getAssociation)
                .map(Association::getId)
                .orElseThrow(CurrentAssociation::notAllowed);
    }

    private Long readHeader() {
        try {
            return Long.valueOf(request.getHeader(HEADER));
        } catch (NumberFormatException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Select an association.");
        }
    }

    private static ApiException notAllowed() {
        return new ApiException(HttpStatus.FORBIDDEN, "You are not allowed to do this.");
    }
}
