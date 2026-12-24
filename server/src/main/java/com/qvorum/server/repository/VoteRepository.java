package com.qvorum.server.repository;

import com.qvorum.server.model.Vote;
import com.qvorum.server.model.VoteStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VoteRepository extends JpaRepository<Vote, Long> {

    @EntityGraph(attributePaths = "options")
    List<Vote> findByAssociationIdOrderByCreatedAtDescIdDesc(Long associationId);

    @EntityGraph(attributePaths = "options")
    List<Vote> findByAssociationIdAndStatusOrderByCreatedAtDescIdDesc(Long associationId, VoteStatus status);

    Optional<Vote> findByIdAndAssociationId(Long id, Long associationId);
}
