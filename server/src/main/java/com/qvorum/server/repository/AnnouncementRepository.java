package com.qvorum.server.repository;

import com.qvorum.server.model.Announcement;
import com.qvorum.server.model.AnnouncementType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {

    List<Announcement> findByAssociationIdOrderByPublishedAtDescIdDesc(Long associationId);

    List<Announcement> findByAssociationIdAndTypeOrderByPublishedAtDescIdDesc(
            Long associationId, AnnouncementType type);

    Optional<Announcement> findByIdAndAssociationId(Long id, Long associationId);
}
