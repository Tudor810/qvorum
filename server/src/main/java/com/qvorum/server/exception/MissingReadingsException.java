package com.qvorum.server.exception;

import java.util.List;

public class MissingReadingsException extends RuntimeException {

    private final List<String> apartments;

    public MissingReadingsException(List<String> apartments) {
        super("Some apartments have no meter readings.");
        this.apartments = List.copyOf(apartments);
    }

    public List<String> getApartments() {
        return apartments;
    }
}
