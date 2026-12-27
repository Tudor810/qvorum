package com.qvorum.server.service.building;

import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import com.qvorum.server.repository.ApartmentRepository;
import com.qvorum.server.repository.UserRepository;
import com.qvorum.server.security.AuthenticatedUser;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class ApartmentAccess {

    private final CurrentAssociation currentAssociation;
    private final ApartmentRepository apartmentRepository;
    private final UserRepository userRepository;

    public ApartmentAccess(
            CurrentAssociation currentAssociation,
            ApartmentRepository apartmentRepository,
            UserRepository userRepository) {
        this.currentAssociation = currentAssociation;
        this.apartmentRepository = apartmentRepository;
        this.userRepository = userRepository;
    }

    public Apartment find(AuthenticatedUser currentUser, Long apartmentId) {
        return currentUser.hasRole(Role.ADMINISTRATOR)
                ? findInBuilding(currentUser, apartmentId)
                : findOwn(currentUser, apartmentId);
    }

    public Apartment findForBilling(AuthenticatedUser currentUser, Long apartmentId) {
        boolean seesWholeBuilding = currentUser.hasRole(Role.ADMINISTRATOR) || currentUser.hasRole(Role.PRESIDENT);
        return seesWholeBuilding ? findInBuilding(currentUser, apartmentId) : findOwn(currentUser, apartmentId);
    }

    public Apartment findOwn(AuthenticatedUser currentUser) {
        return userRepository.findById(currentUser.userId())
                .map(User::getApartment)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.FORBIDDEN, "Your account is not linked to an apartment."));
    }

    private Apartment findInBuilding(AuthenticatedUser currentUser, Long apartmentId) {
        return apartmentRepository
                .findByIdAndAssociationId(apartmentId, currentAssociation.getId(currentUser))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Apartment not found."));
    }

    private Apartment findOwn(AuthenticatedUser currentUser, Long apartmentId) {
        Apartment apartment = findOwn(currentUser);
        if (!apartment.getId().equals(apartmentId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only access your own apartment.");
        }
        return apartment;
    }
}
