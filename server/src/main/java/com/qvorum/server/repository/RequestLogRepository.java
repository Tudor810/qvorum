package com.qvorum.server.repository;

import com.qvorum.server.model.RequestLog;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface RequestLogRepository extends JpaRepository<RequestLog, Long> {

    @Query("""
            select e from RequestLog e
            where e.occurredAt >= :start and e.occurredAt < :end
              and (:clientId is null or e.clientId = :clientId)
            order by e.occurredAt desc, e.id desc
            """)
    List<RequestLog> findNewestFirst(LocalDateTime start, LocalDateTime end, String clientId, Limit limit);

    @Query("""
            select count(e) from RequestLog e
            where e.occurredAt >= :start and e.occurredAt < :end
              and (:clientId is null or e.clientId = :clientId)
            """)
    long countEvents(LocalDateTime start, LocalDateTime end, String clientId);
}
