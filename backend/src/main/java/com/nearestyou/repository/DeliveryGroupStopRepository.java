package com.nearestyou.repository;

import com.nearestyou.entity.DeliveryGroupStop;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface DeliveryGroupStopRepository extends JpaRepository<DeliveryGroupStop, Long> {
    List<DeliveryGroupStop> findByDeliveryGroupIdOrderByStopSequenceAscIdAsc(Long deliveryGroupId);
    List<DeliveryGroupStop> findByDeliveryGroupIdInOrderByDeliveryGroupIdAscStopSequenceAscIdAsc(Collection<Long> deliveryGroupIds);
    Optional<DeliveryGroupStop> findByOrderId(Long orderId);
    Optional<DeliveryGroupStop> findByDeliveryRequestId(Long deliveryRequestId);
    List<DeliveryGroupStop> findByCustomerUidOrderByCreatedAtDesc(String customerUid);
}
