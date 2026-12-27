package com.qvorum.server.repository;

import com.qvorum.server.model.Payment;
import com.qvorum.server.model.PaymentMethod;
import com.qvorum.server.model.PaymentStatus;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    @EntityGraph(attributePaths = {"billItem", "billItem.bill"})
    List<Payment> findByBillItemApartmentIdOrderByIdDesc(Long apartmentId);

    @EntityGraph(attributePaths = {"billItem.bill", "billItem.apartment"})
    List<Payment> findByBillItemApartmentAssociationIdAndStatusAndPaidAtGreaterThanEqualAndPaidAtLessThanOrderByPaidAtAscIdAsc(
            Long associationId, PaymentStatus status, LocalDateTime from, LocalDateTime before);

    List<Payment> findByBillItemIdAndStatus(Long billItemId, PaymentStatus status);

    Optional<Payment> findByIdAndBillItemApartmentId(Long id, Long apartmentId);

    @Query("SELECT payment.id FROM Payment payment "
            + "WHERE payment.method = :method AND payment.status = :status ORDER BY payment.id")
    List<Long> findIdsByMethodAndStatus(PaymentMethod method, PaymentStatus status);

    @Query("SELECT payment.id FROM Payment payment "
            + "WHERE payment.billItem.apartment.association.id = :associationId "
            + "AND payment.method = :method AND payment.status = :status ORDER BY payment.id")
    List<Long> findIdsByAssociation(Long associationId, PaymentMethod method, PaymentStatus status);

    @Query("SELECT payment.id FROM Payment payment WHERE payment.billItem.apartment.id = :apartmentId "
            + "AND payment.method = :method AND payment.status = :status ORDER BY payment.id")
    List<Long> findIdsByApartment(Long apartmentId, PaymentMethod method, PaymentStatus status);

    @Query("SELECT payment.billItem.apartment.id FROM Payment payment WHERE payment.id = :id")
    Long findApartmentIdOf(Long id);

    Optional<Payment> findByIdAndStatus(Long id, PaymentStatus status);
}
