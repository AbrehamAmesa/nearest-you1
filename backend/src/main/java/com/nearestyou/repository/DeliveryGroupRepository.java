package com.nearestyou.repository;

import com.nearestyou.entity.DeliveryGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface DeliveryGroupRepository extends JpaRepository<DeliveryGroup, Long> {
    List<DeliveryGroup> findAllByOrderByCreatedAtDesc();
    List<DeliveryGroup> findByStatusOrderByCreatedAtDesc(String status);
    List<DeliveryGroup> findByStatusInOrderByCreatedAtDesc(Collection<String> statuses);
    List<DeliveryGroup> findByStatusAndWaitExpiresAtBefore(String status, Instant cutoff);
    List<DeliveryGroup> findByDriverUidOrderByCreatedAtDesc(String driverUid);

    @Modifying
    @Query("UPDATE DeliveryGroup g SET g.status = 'ASSIGNED', g.driverUid = :driverUid, g.driverName = :driverName, " +
           "g.driverLat = COALESCE(:driverLat, g.driverLat), g.driverLng = COALESCE(:driverLng, g.driverLng), " +
           "g.driverLocationUpdatedAt = :now, g.assignedAt = :now, g.dispatchedAt = COALESCE(g.dispatchedAt, :now) " +
           "WHERE g.id = :id AND g.status = 'READY_FOR_DISPATCH' AND g.driverUid IS NULL")
    int claimGroupAtomically(
            @Param("id") Long id,
            @Param("driverUid") String driverUid,
            @Param("driverName") String driverName,
            @Param("driverLat") BigDecimal driverLat,
            @Param("driverLng") BigDecimal driverLng,
            @Param("now") Instant now
    );
}
