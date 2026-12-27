package com.qvorum.server.service.building;

import com.qvorum.server.dto.building.MeterRequest;
import com.qvorum.server.exception.ApiException;
import com.qvorum.server.model.Apartment;
import com.qvorum.server.model.Meter;
import com.qvorum.server.repository.MeterReadingRepository;
import com.qvorum.server.repository.MeterRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class ApartmentMeters {

    private final MeterRepository meterRepository;
    private final MeterReadingRepository readingRepository;

    public ApartmentMeters(MeterRepository meterRepository, MeterReadingRepository readingRepository) {
        this.meterRepository = meterRepository;
        this.readingRepository = readingRepository;
    }

    public void replace(Apartment apartment, List<MeterRequest> requests) {
        Map<Long, Meter> installed = new HashMap<>();
        meterRepository.findAndLockByApartmentIdAndRemovedAtIsNull(apartment.getId())
                .forEach(meter -> installed.put(meter.getId(), meter));

        removeMissing(installed, requests);
        for (MeterRequest request : requests) {
            if (request.id() == null) {
                install(apartment, request);
            } else {
                edit(Optional.ofNullable(installed.remove(request.id()))
                        .orElseThrow(ApartmentMeters::notInApartment), request);
            }
        }
    }

    private void removeMissing(Map<Long, Meter> installed, List<MeterRequest> requests) {
        Set<Long> keptIds = requests.stream()
                .map(MeterRequest::id)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        for (Meter meter : installed.values()) {
            if (!keptIds.contains(meter.getId())) {
                remove(meter);
            }
        }
        meterRepository.flush();
    }

    private void remove(Meter meter) {
        if (readingRepository.existsByMeterId(meter.getId())) {
            meter.remove();
        } else {
            meterRepository.delete(meter);
        }
    }

    private void install(Apartment apartment, MeterRequest request) {
        String serialNumber = request.serialNumber().trim();
        Optional<Meter> existing = meterRepository.findFirstBySerialNumberIgnoreCase(serialNumber);
        if (existing.isEmpty()) {
            meterRepository.save(new Meter(apartment, request.type(), serialNumber));
        } else if (canBeRestored(existing.get(), apartment, request)) {
            existing.get().restore();
        } else {
            throw alreadyExists(serialNumber);
        }
    }

    private static boolean canBeRestored(Meter meter, Apartment apartment, MeterRequest request) {
        return meter.isRemoved()
                && meter.getApartment().getId().equals(apartment.getId())
                && meter.getType() == request.type();
    }

    private void edit(Meter meter, MeterRequest request) {
        String serialNumber = request.serialNumber().trim();
        boolean usedByAnother = meterRepository.findFirstBySerialNumberIgnoreCase(serialNumber)
                .filter(found -> !found.getId().equals(meter.getId()))
                .isPresent();
        if (usedByAnother) {
            throw alreadyExists(serialNumber);
        }
        if (meter.getType() != request.type() && readingRepository.existsByMeterId(meter.getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "The type of a meter with readings cannot be changed.");
        }
        meter.edit(request.type(), serialNumber);
    }

    private static ApiException alreadyExists(String serialNumber) {
        return new ApiException(HttpStatus.CONFLICT, "Meter " + serialNumber + " already exists.");
    }

    private static ApiException notInApartment() {
        return new ApiException(HttpStatus.BAD_REQUEST, "This meter does not belong to the apartment.");
    }
}
