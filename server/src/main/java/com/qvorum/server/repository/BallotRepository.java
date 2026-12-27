package com.qvorum.server.repository;

import com.qvorum.server.model.Ballot;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface BallotRepository extends JpaRepository<Ballot, Long> {

    List<Ballot> findByVoteId(Long voteId);

    List<Ballot> findByApartmentId(Long apartmentId);

    boolean existsByApartmentId(Long apartmentId);

    @Modifying
    @Query(value = "INSERT INTO ballots (vote_id, option_id, apartment_id, cast_at) "
            + "VALUES (:voteId, :optionId, :apartmentId, :castAt) "
            + "ON CONFLICT (vote_id, apartment_id) DO NOTHING", nativeQuery = true)
    int saveIfFirst(Long voteId, Long optionId, Long apartmentId, LocalDateTime castAt);
}
