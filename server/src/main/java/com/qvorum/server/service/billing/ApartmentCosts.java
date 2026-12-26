package com.qvorum.server.service.billing;

import com.qvorum.server.model.BillItem;
import java.util.Map;
import java.util.stream.Collectors;

public record ApartmentCosts(
        Long apartmentId, long arrears, long penalties, Map<Long, Long> amountsByInvoice) {

    public static ApartmentCosts of(BillItem item) {
        return new ApartmentCosts(
                item.getApartment().getId(),
                item.getArrears(),
                item.getPenalties(),
                item.getLines().stream().collect(Collectors.toMap(
                        line -> line.getInvoice().getId(), line -> line.getAmount())));
    }
}
