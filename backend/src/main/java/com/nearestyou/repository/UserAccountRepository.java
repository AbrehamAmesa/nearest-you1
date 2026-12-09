package com.nearestyou.repository;

import com.nearestyou.entity.UserAccount;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserAccountRepository extends JpaRepository<UserAccount, Long> {
    Optional<UserAccount> findByUid(String uid);
    Optional<UserAccount> findByFirebaseUid(String firebaseUid);
    Optional<UserAccount> findByEmailIgnoreCase(String email);
    Optional<UserAccount> findFirstByEmailIgnoreCase(String email);
    List<UserAccount> findByUidIn(Collection<String> uids);
    List<UserAccount> findByFirebaseUidIn(Collection<String> firebaseUids);
    List<UserAccount> findAllByOrderByCreatedAtDesc();

    @Modifying
    @Query("UPDATE UserAccount u SET u.lastSeenAt = :lastSeenAt WHERE u.uid = :uid")
    int updateLastSeenAtByUid(@Param("uid") String uid, @Param("lastSeenAt") Instant lastSeenAt);
}
