package com.qvorum.server.repository;

import com.qvorum.server.model.AnnouncementRead;
import java.util.List;
import java.util.Set;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AnnouncementReadRepository extends JpaRepository<AnnouncementRead, AnnouncementRead.Key> {

    @Query("SELECT r.id.announcementId FROM AnnouncementRead r WHERE r.user.id = :userId")
    Set<Long> findAnnouncementIdsReadBy(Long userId);

    @Query("SELECT r FROM AnnouncementRead r JOIN FETCH r.user u LEFT JOIN FETCH u.apartment "
            + "WHERE r.id.announcementId = :announcementId ORDER BY r.readAt DESC")
    List<AnnouncementRead> findReadsOf(Long announcementId);
}
