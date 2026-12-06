package com.nearestyou.repository;

import com.nearestyou.entity.Message;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface MessageRepository extends JpaRepository<Message, Long> {
    List<Message> findAllByOrderByCreatedAtDesc();
    List<Message> findAllByOrderByCreatedAtAsc();
    List<Message> findByThreadKeyOrderByCreatedAtAsc(String threadKey);
    List<Message> findByOrderIdOrderByCreatedAtAsc(Long orderId);
    List<Message> findByBookingIdOrderByCreatedAtAsc(Long bookingId);

    @Query("""
            SELECT m FROM Message m
            WHERE m.senderUid IN :uids
               OR m.recipientUid IN :uids
               OR m.businessId IN :bizIds
               OR m.orderId IN :orderIds
               OR m.bookingId IN :bookingIds
            ORDER BY m.createdAt ASC
            """)
    List<Message> findScopedMessagesAsc(
            @Param("uids") Collection<String> uids,
            @Param("bizIds") Collection<Long> bizIds,
            @Param("orderIds") Collection<Long> orderIds,
            @Param("bookingIds") Collection<Long> bookingIds
    );

    @Query("""
            SELECT m FROM Message m
            WHERE m.senderUid IN :uids
               OR m.recipientUid IN :uids
               OR m.businessId IN :bizIds
               OR m.orderId IN :orderIds
               OR m.bookingId IN :bookingIds
            ORDER BY m.createdAt DESC
            """)
    List<Message> findScopedMessagesDesc(
            @Param("uids") Collection<String> uids,
            @Param("bizIds") Collection<Long> bizIds,
            @Param("orderIds") Collection<Long> orderIds,
            @Param("bookingIds") Collection<Long> bookingIds
    );
}
