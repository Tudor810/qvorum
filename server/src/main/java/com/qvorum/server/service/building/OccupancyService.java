package com.qvorum.server.service.building;

import com.qvorum.server.dto.building.OccupancyDto;
import com.qvorum.server.dto.building.OccupancyRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.OccupancyDeclaration;
import com.qvorum.server.repository.AssociationRepository;
import com.qvorum.server.repository.OccupancyDeclarationRepository;
import com.qvorum.server.security.AuthenticatedUser;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OccupancyService {

    private final OccupancyDeclarationRepository declarationRepository;
    private final AssociationRepository associationRepository;
    private final ApartmentAccess apartmentAccess;

    public OccupancyService(
            OccupancyDeclarationRepository declarationRepository,
            AssociationRepository associationRepository,
            ApartmentAccess apartmentAccess) {
        this.declarationRepository = declarationRepository;
        this.associationRepository = associationRepository;
        this.apartmentAccess = apartmentAccess;
    }

    @Transactional(readOnly = true)
    public OccupancyDto getCurrent(AuthenticatedUser currentUser, Long apartmentId) {
        Apartment apartment = apartmentAccess.find(currentUser, apartmentId);
        return declarationRepository.findFirstByApartmentIdOrderByIdDesc(apartment.getId())
                .map(OccupancyDto::from)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "The number of occupants was not declared yet."));
    }

    @Transactional
    public OccupancyDto declare(AuthenticatedUser currentUser, Long apartmentId, OccupancyRequest request) {
        Apartment apartment = apartmentAccess.find(currentUser, apartmentId);
        if (request.occupants() < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The number of occupants cannot be negative.");
        }
        if (request.validFrom().getDayOfMonth() != 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose the first day of a month.");
        }
        Long associationId = apartment.getAssociation().getId();
        associationRepository.findAndShareById(associationId);
        if (declarationRepository.isBilledFrom(associationId, request.validFrom())) {
            throw new ApiException(HttpStatus.CONFLICT, "This month is already billed.");
        }
        return OccupancyDto.from(declarationRepository.save(
                new OccupancyDeclaration(apartment.getId(), request.occupants(), request.validFrom())));
    }
}
