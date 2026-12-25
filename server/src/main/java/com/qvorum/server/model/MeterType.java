package com.qvorum.server.model;

import java.util.Arrays;
import java.util.Optional;

/** The kinds of meters a resident submits readings for. Stored as text in meters.type. */
public enum MeterType {
    COLD_WATER("Cold water"),
    HOT_WATER("Hot water"),
    GAS("Gas");

    private final String invoiceCategory;

    MeterType(String invoiceCategory) {
        this.invoiceCategory = invoiceCategory;
    }

    public static Optional<MeterType> forInvoiceCategory(String category) {
        return Arrays.stream(values())
                .filter(type -> type.invoiceCategory.equalsIgnoreCase(category))
                .findFirst();
    }

    public String getInvoiceCategory() { return invoiceCategory; }
}
