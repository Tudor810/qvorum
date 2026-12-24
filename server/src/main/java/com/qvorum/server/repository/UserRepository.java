package com.qvorum.server.repository;

import com.qvorum.server.model.Role;
import com.qvorum.server.model.User;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * repository: database access through Spring Data JPA. One interface per entity;
 * Spring generates the implementation from the method names.
 */
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByApartmentId(Long apartmentId);

    List<User> findByApartmentIdIn(Collection<Long> apartmentIds);

    boolean existsByApartmentId(Long apartmentId);

    boolean existsByEmailIgnoreCase(String email);

    List<User> findByAssociationIdAndRolesContaining(Long associationId, Role role);
}
