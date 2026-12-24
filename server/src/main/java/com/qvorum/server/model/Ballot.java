package com.qvorum.server.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "ballots")
public class Ballot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long voteId;

    private Long optionId;

    private Long apartmentId;

    private LocalDateTime castAt;

    protected Ballot() {
    }

    public Long getId() { return id; }
    public Long getVoteId() { return voteId; }
    public Long getOptionId() { return optionId; }
    public Long getApartmentId() { return apartmentId; }
    public LocalDateTime getCastAt() { return castAt; }
}
