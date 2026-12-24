package com.qvorum.server.repository;

import com.qvorum.server.model.Payment;
import com.qvorum.server.model.PaymentStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    @EntityGraph(attributePaths = {"billItem", "billItem.bill"})
    List<Payment> findByBillItemApartmentIdOrderByIdDesc(Long apartmentId);

    List<Payment> findByBillItemIdAndStatus(Long billItemId, PaymentStatus status);

    Optional<Payment> findByIdAndBillItemApartmentId(Long id, Long apartmentId);

    Optional<Payment> findByIdAndStatus(Long id, PaymentStatus status);
}
