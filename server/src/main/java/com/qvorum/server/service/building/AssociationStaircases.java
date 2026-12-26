package com.qvorum.server.service.building;

import com.qvorum.server.dto.building.StaircaseRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Association;
import com.qvorum.server.model.Staircase;
import com.qvorum.server.repository.ApartmentRepository;
import com.qvorum.server.repository.StaircaseRepository;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class AssociationStaircases {

    private final StaircaseRepository staircaseRepository;
    private final ApartmentRepository apartmentRepository;

    public AssociationStaircases(
            StaircaseRepository staircaseRepository, ApartmentRepository apartmentRepository) {
        this.staircaseRepository = staircaseRepository;
        this.apartmentRepository = apartmentRepository;
    }

    public void replace(Association association, List<StaircaseRequest> requests) {
        checkNamesAreDifferent(requests);
        Map<Long, Staircase> existing = new HashMap<>();
        staircaseRepository.findByAssociationIdIn(List.of(association.getId()))
                .forEach(staircase -> existing.put(staircase.getId(), staircase));

        removeMissing(existing, requests);
        rename(existing, requests);
        requests.stream()
                .filter(request -> request.id() == null)
                .forEach(request -> staircaseRepository.save(new Staircase(association, request.name())));
    }

    private static void checkNamesAreDifferent(List<StaircaseRequest> requests) {
        Set<String> names = new HashSet<>();
        for (StaircaseRequest request : requests) {
            if (!names.add(request.name().toLowerCase())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Each staircase needs a different name.");
            }
        }
    }

    private void removeMissing(Map<Long, Staircase> existing, List<StaircaseRequest> requests) {
        Set<Long> keptIds = requests.stream()
                .map(StaircaseRequest::id)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        for (Staircase staircase : existing.values()) {
            if (!keptIds.contains(staircase.getId())) {
                remove(staircase);
            }
        }
        staircaseRepository.flush();
    }

    private void remove(Staircase staircase) {
        if (apartmentRepository.existsByStaircaseId(staircase.getId())) {
            throw new ApiException(
                    HttpStatus.CONFLICT, "Staircase " + staircase.getName() + " still has apartments.");
        }
        staircaseRepository.delete(staircase);
    }

    private void rename(Map<Long, Staircase> existing, List<StaircaseRequest> requests) {
        Map<Staircase, String> newNames = new HashMap<>();
        for (StaircaseRequest request : requests) {
            if (request.id() != null) {
                Staircase staircase = Optional.ofNullable(existing.remove(request.id()))
                        .orElseThrow(AssociationStaircases::notInAssociation);
                if (!staircase.getName().equals(request.name())) {
                    newNames.put(staircase, request.name());
                }
            }
        }
        newNames.keySet().forEach(staircase -> staircase.rename("~" + staircase.getId()));
        staircaseRepository.flush();
        newNames.forEach(Staircase::rename);
        staircaseRepository.flush();
    }

    private static ApiException notInAssociation() {
        return new ApiException(HttpStatus.BAD_REQUEST, "This staircase does not belong to the association.");
    }
}
