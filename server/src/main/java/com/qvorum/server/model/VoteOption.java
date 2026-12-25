package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "vote_options")
public class VoteOption {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String text;

    protected VoteOption() {
    }

    public VoteOption(String text) {
        this.text = text;
    }

    public Long getId() { return id; }
    public String getText() { return text; }
}
