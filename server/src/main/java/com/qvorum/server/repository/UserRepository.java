package com.qvorum.server.repository;

import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

/**
 * repository: database access through Spring Data JPA. One interface per entity;
 * Spring generates the implementation from the method names.
 */
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findFirstByEmailIgnoreCase(String email);

    Optional<User> findByApartmentId(Long apartmentId);

    List<User> findByApartmentIdIn(Collection<Long> apartmentIds);

    boolean existsByApartmentId(Long apartmentId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findAndLockFirstByEmailIgnoreCase(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findAndLockById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findAndLockByVerificationTokenHash(String verificationTokenHash);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findAndLockByIdAndAssociationId(Long id, Long associationId);

    @EntityGraph(attributePaths = {"roles", "apartment.staircase"})
    List<User> findByAssociationId(Long associationId);

    List<User> findByAssociationIdAndRolesContaining(Long associationId, Role role);
}
