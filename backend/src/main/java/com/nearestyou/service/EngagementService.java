package com.nearestyou.service;

import com.nearestyou.dto.NearestYouDtos.*;
import com.nearestyou.entity.*;
import com.nearestyou.exception.ApiException;
import com.nearestyou.repository.*;
import com.nearestyou.security.UserPrincipal;
import com.nearestyou.websocket.LiveChatBroker;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Service
public class EngagementService {

    private final FavoriteRepository favoriteRepo;
    private final MessageRepository messageRepo;
    private final JobApplicationRepository appRepo;
    private final ReviewRepository reviewRepo;
    private final ServiceListingRepository listingRepo;
    private final BusinessRepository businessRepo;
    private final CustomerOrderRepository orderRepo;
    private final BookingRepository bookingRepo;
    private final DeliveryRequestRepository deliveryRepo;
    private final UserAccountRepository userRepo;
    private final ProviderRegistrationRepository providerRepo;
    private final ServiceContractRepository contractRepo;
    private final PaymentTransactionRepository paymentRepo;
    private final DeliveryGroupRepository deliveryGroupRepo;
    private final DeliveryGroupStopRepository deliveryGroupStopRepo;
    private final LiveChatBroker liveChatBroker;

    public EngagementService(
            FavoriteRepository favoriteRepo,
            MessageRepository messageRepo,
            JobApplicationRepository appRepo,
            ReviewRepository reviewRepo,
            ServiceListingRepository listingRepo,
            BusinessRepository businessRepo,
            CustomerOrderRepository orderRepo,
            BookingRepository bookingRepo,
            DeliveryRequestRepository deliveryRepo,
            UserAccountRepository userRepo,
            ProviderRegistrationRepository providerRepo,
            ServiceContractRepository contractRepo,
            PaymentTransactionRepository paymentRepo,
            DeliveryGroupRepository deliveryGroupRepo,
            DeliveryGroupStopRepository deliveryGroupStopRepo,
            LiveChatBroker liveChatBroker
    ) {
        this.favoriteRepo = favoriteRepo;
        this.messageRepo = messageRepo;
        this.appRepo = appRepo;
        this.reviewRepo = reviewRepo;
        this.listingRepo = listingRepo;
        this.businessRepo = businessRepo;
        this.orderRepo = orderRepo;
        this.bookingRepo = bookingRepo;
        this.deliveryRepo = deliveryRepo;
        this.userRepo = userRepo;
        this.providerRepo = providerRepo;
        this.contractRepo = contractRepo;
        this.paymentRepo = paymentRepo;
        this.deliveryGroupRepo = deliveryGroupRepo;
        this.deliveryGroupStopRepo = deliveryGroupStopRepo;
        this.liveChatBroker = liveChatBroker;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getUserWorkspace(String uid) {
        List<Business> owned = businessRepo.findByOwnerUidOrderByIdAsc(uid);
        Set<Long> ownedIds = new HashSet<>();
        for (Business b : owned) ownedIds.add(b.getId());

        List<CustomerOrder> myOrders = orderRepo.findByCustomerUidOrderByCreatedAtDesc(uid);
        Set<Long> myOrderIds = new HashSet<>();
        for (CustomerOrder o : myOrders) myOrderIds.add(o.getId());

        List<Booking> myBookings = bookingRepo.findByCustomerUidOrderByCreatedAtDesc(uid);
        Set<Long> myBookingIds = new HashSet<>();
        for (Booking b : myBookings) myBookingIds.add(b.getId());

        List<Message> scopedMessages = messageRepo.findScopedMessagesDesc(
                List.of(uid),
                nonEmptyLongs(ownedIds),
                nonEmptyLongs(myOrderIds),
                nonEmptyLongs(myBookingIds)
        );

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("orders", myOrders);
        out.put("bookings", myBookings);
        out.put("deliveries", deliveryRepo.findByCustomerUidOrderByCreatedAtDesc(uid));
        out.put("applications", appRepo.findByApplicantUidOrderByCreatedAtDesc(uid));
        out.put("favorites", favoriteRepo.findByUserUidOrderByCreatedAtDesc(uid));
        out.put("messages", scopedMessages);
        out.put("contracts", contractRepo.findByClientUidOrServiceGiverUidOrderByUpdatedAtDesc(uid, uid));
        out.put("ownedBusinesses", owned);
        List<DeliveryGroupStop> myGroupStops = deliveryGroupStopRepo.findByCustomerUidOrderByCreatedAtDesc(uid);
        Set<Long> myGroupIds = new LinkedHashSet<>();
        for (DeliveryGroupStop s : myGroupStops) myGroupIds.add(s.getDeliveryGroupId());
        List<DeliveryGroup> myDeliveryGroups = myGroupIds.isEmpty() ? List.of() : deliveryGroupRepo.findAllById(myGroupIds);
        out.put("deliveryGroupStops", myGroupStops);
        out.put("deliveryGroups", myDeliveryGroups);
        return out;
    }

    @Transactional(readOnly = true)
    public boolean canAccessThread(UserPrincipal principal, String threadKey) {
        if (principal == null || threadKey == null || threadKey.isBlank()) return false;
        if (principal.isAdmin()) return true;

        String uid = principal.uid();
        if (threadKey.startsWith("order:")) {
            Long orderId = parsePositiveLong(threadKey.substring("order:".length()));
            if (orderId == null) return false;
            Optional<CustomerOrder> orderOpt = orderRepo.findById(orderId);
            if (orderOpt.isEmpty()) return false;
            CustomerOrder order = orderOpt.get();
            if (uid.equals(order.getCustomerUid())) return true;
            return businessRepo.findById(order.getBusinessId())
                    .map(b -> uid.equals(b.getOwnerUid()))
                    .orElse(false);
        }

        if (threadKey.startsWith("booking:")) {
            Long bookingId = parsePositiveLong(threadKey.substring("booking:".length()));
            if (bookingId == null) return false;
            Optional<Booking> bookingOpt = bookingRepo.findById(bookingId);
            if (bookingOpt.isEmpty()) return false;
            Booking booking = bookingOpt.get();
            if (uid.equals(booking.getCustomerUid())) return true;
            return businessRepo.findById(booking.getBusinessId())
                    .map(b -> uid.equals(b.getOwnerUid()))
                    .orElse(false);
        }

        if (threadKey.startsWith("contact:")) {
            String[] parts = threadKey.split(":", 4);
            if (parts.length < 4) return false;
            Long businessId = parsePositiveLong(parts[1]);
            String customerUid = parts[3];
            if (businessId == null || customerUid.isBlank()) return false;
            Optional<Business> bizOpt = businessRepo.findById(businessId);
            if (bizOpt.isEmpty()) return false;
            Business biz = bizOpt.get();
            if (customerUid.equals(biz.getOwnerUid())) return false;
            return uid.equals(customerUid) || uid.equals(biz.getOwnerUid());
        }

        return false;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getThreadMessages(UserPrincipal principal, String threadKey) {
        if (!canAccessThread(principal, threadKey)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Permission denied for this conversation.");
        }

        List<Message> messages = new ArrayList<>();
        if (threadKey.startsWith("order:")) {
            Long orderId = parsePositiveLong(threadKey.substring("order:".length()));
            if (orderId != null) {
                Set<Long> seen = new HashSet<>();
                for (Message m : messageRepo.findByThreadKeyOrderByCreatedAtAsc(threadKey)) {
                    if (seen.add(m.getId())) messages.add(m);
                }
                for (Message m : messageRepo.findByOrderIdOrderByCreatedAtAsc(orderId)) {
                    if (seen.add(m.getId())) messages.add(m);
                }
            }
        } else if (threadKey.startsWith("booking:")) {
            Long bookingId = parsePositiveLong(threadKey.substring("booking:".length()));
            if (bookingId != null) {
                Set<Long> seen = new HashSet<>();
                for (Message m : messageRepo.findByThreadKeyOrderByCreatedAtAsc(threadKey)) {
                    if (seen.add(m.getId())) messages.add(m);
                }
                for (Message m : messageRepo.findByBookingIdOrderByCreatedAtAsc(bookingId)) {
                    if (seen.add(m.getId())) messages.add(m);
                }
            }
        } else {
            messages.addAll(messageRepo.findByThreadKeyOrderByCreatedAtAsc(threadKey));
        }

        messages.sort(Comparator.comparing(Message::getCreatedAt));

        Map<String, Object> partner = resolveThreadPartnerPresence(principal, threadKey, messages);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("threadKey", threadKey);
        result.put("messages", messages);
        result.put("otherPartyUid", partner.get("otherPartyUid"));
        result.put("otherPartyName", partner.get("otherPartyName"));
        result.put("otherPartyLastSeenAt", partner.get("otherPartyLastSeenAt"));
        result.put("otherPartyActiveLastMinute", partner.get("otherPartyActiveLastMinute"));
        return result;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getChatThreads(UserPrincipal principal) {
        String uid = principal.uid();
        List<Business> owned = businessRepo.findByOwnerUidOrderByIdAsc(uid);
        Set<Long> ownedBizIds = new HashSet<>();
        for (Business b : owned) ownedBizIds.add(b.getId());

        List<CustomerOrder> myOrders = orderRepo.findByCustomerUidOrderByCreatedAtDesc(uid);
        Set<Long> myOrderIds = new HashSet<>();
        for (CustomerOrder o : myOrders) myOrderIds.add(o.getId());

        List<Booking> myBookings = bookingRepo.findByCustomerUidOrderByCreatedAtDesc(uid);
        Set<Long> myBookingIds = new HashSet<>();
        for (Booking b : myBookings) myBookingIds.add(b.getId());

        List<Message> relevantMessages = principal.isAdmin()
                ? messageRepo.findAllByOrderByCreatedAtAsc()
                : messageRepo.findScopedMessagesAsc(
                        List.of(uid),
                        nonEmptyLongs(ownedBizIds),
                        nonEmptyLongs(myOrderIds),
                        nonEmptyLongs(myBookingIds)
                );

        Set<Long> neededBizIds = new HashSet<>(ownedBizIds);
        Set<Long> neededListingIds = new HashSet<>();
        Set<Long> neededOrderIds = new HashSet<>(myOrderIds);
        Set<Long> neededBookingIds = new HashSet<>(myBookingIds);
        Set<String> neededUserUids = new HashSet<>();

        for (Message m : relevantMessages) {
            if (m.getBusinessId() != null) neededBizIds.add(m.getBusinessId());
            if (m.getListingId() != null) neededListingIds.add(m.getListingId());
            if (m.getOrderId() != null) neededOrderIds.add(m.getOrderId());
            if (m.getBookingId() != null) neededBookingIds.add(m.getBookingId());
            if (m.getSenderUid() != null && !m.getSenderUid().isBlank()) neededUserUids.add(m.getSenderUid());
            if (m.getRecipientUid() != null && !m.getRecipientUid().isBlank()) neededUserUids.add(m.getRecipientUid());
        }

        Map<Long, Business> bizMap = new HashMap<>();
        for (Business b : owned) bizMap.put(b.getId(), b);
        neededBizIds.removeAll(bizMap.keySet());
        if (!neededBizIds.isEmpty()) {
            for (Business b : businessRepo.findAllById(neededBizIds)) bizMap.put(b.getId(), b);
        }
        for (Business b : bizMap.values()) {
            if (b.getOwnerUid() != null && !b.getOwnerUid().isBlank()) neededUserUids.add(b.getOwnerUid());
        }

        Map<Long, ServiceListing> listingMap = new HashMap<>();
        if (!neededListingIds.isEmpty()) {
            for (ServiceListing l : listingRepo.findAllById(neededListingIds)) listingMap.put(l.getId(), l);
        }

        Map<Long, CustomerOrder> orderMap = new HashMap<>();
        for (CustomerOrder o : myOrders) orderMap.put(o.getId(), o);
        neededOrderIds.removeAll(orderMap.keySet());
        if (!neededOrderIds.isEmpty()) {
            for (CustomerOrder o : orderRepo.findAllById(neededOrderIds)) orderMap.put(o.getId(), o);
        }
        for (CustomerOrder o : orderMap.values()) {
            if (o.getCustomerUid() != null && !o.getCustomerUid().isBlank()) neededUserUids.add(o.getCustomerUid());
        }

        Map<Long, Booking> bookingMap = new HashMap<>();
        for (Booking b : myBookings) bookingMap.put(b.getId(), b);
        neededBookingIds.removeAll(bookingMap.keySet());
        if (!neededBookingIds.isEmpty()) {
            for (Booking b : bookingRepo.findAllById(neededBookingIds)) bookingMap.put(b.getId(), b);
        }
        for (Booking b : bookingMap.values()) {
            if (b.getCustomerUid() != null && !b.getCustomerUid().isBlank()) neededUserUids.add(b.getCustomerUid());
        }

        Map<String, UserAccount> userMap = new HashMap<>();
        if (!neededUserUids.isEmpty()) {
            List<UserAccount> matchedUsers = new ArrayList<>();
            matchedUsers.addAll(userRepo.findByUidIn(neededUserUids));
            matchedUsers.addAll(userRepo.findByFirebaseUidIn(neededUserUids));
            for (UserAccount u : matchedUsers) {
                if (u.getUid() != null) userMap.put(u.getUid(), u);
                if (u.getFirebaseUid() != null) userMap.putIfAbsent(u.getFirebaseUid(), u);
            }
        }

        Map<String, List<Message>> grouped = new LinkedHashMap<>();
        for (Message m : relevantMessages) {
            String key = resolveCanonicalThreadKey(m, bizMap.get(m.getBusinessId()));
            grouped.computeIfAbsent(key, k -> new ArrayList<>()).add(m);
        }

        List<Map<String, Object>> threads = new ArrayList<>();
        for (Map.Entry<String, List<Message>> entry : grouped.entrySet()) {
            String key = entry.getKey();
            List<Message> msgs = entry.getValue();
            if (msgs.isEmpty()) continue;
            Message last = msgs.get(msgs.size() - 1);
            Business biz = bizMap.get(last.getBusinessId());
            ServiceListing listing = last.getListingId() != null ? listingMap.get(last.getListingId()) : null;
            CustomerOrder order = last.getOrderId() != null ? orderMap.get(last.getOrderId()) : null;
            Booking booking = last.getBookingId() != null ? bookingMap.get(last.getBookingId()) : null;

            String customerUid = null;
            if (order != null) {
                customerUid = order.getCustomerUid();
            } else if (booking != null) {
                customerUid = booking.getCustomerUid();
            } else if (key.startsWith("contact:")) {
                String[] parts = key.split(":", 4);
                if (parts.length >= 4) customerUid = parts[3];
            }
            if (customerUid == null) {
                customerUid = (biz != null && !biz.getOwnerUid().equals(last.getSenderUid()))
                        ? last.getSenderUid()
                        : last.getRecipientUid();
            }

            boolean viewerIsBusinessOwner = biz != null && uid.equals(biz.getOwnerUid());
            String otherPartyUid = viewerIsBusinessOwner
                    ? customerUid
                    : (biz != null ? biz.getOwnerUid() : last.getRecipientUid());
            UserAccount otherUser = otherPartyUid != null ? userMap.get(otherPartyUid) : null;
            String otherPartyName = viewerIsBusinessOwner
                    ? (otherUser != null ? otherUser.getFullName()
                        : (order != null ? order.getCustomerName()
                        : (booking != null ? booking.getCustomerName() : last.getSenderName())))
                    : (biz != null ? biz.getBusinessName() : "Provider");

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("threadKey", key);
            item.put("threadType", order != null ? "ORDER" : booking != null ? "BOOKING" : "SERVICE_CONTACT");
            item.put("businessId", last.getBusinessId());
            item.put("businessName", biz != null ? biz.getBusinessName() : "Service Provider");
            item.put("listingId", last.getListingId());
            item.put("listingTitle", listing != null ? listing.getTitle() : null);
            item.put("orderId", last.getOrderId());
            item.put("orderNumber", order != null ? order.getOrderNumber() : null);
            item.put("orderStatus", order != null ? order.getOrderStatus() : null);
            item.put("bookingId", last.getBookingId());
            item.put("bookingReference", booking != null ? booking.getBookingReference() : null);
            item.put("otherPartyUid", otherPartyUid);
            item.put("otherPartyName", otherPartyName);
            item.put("otherPartyLastSeenAt", otherUser != null ? otherUser.getLastSeenAt() : null);
            item.put("otherPartyActiveLastMinute", otherUser != null && otherUser.isActiveLastMinute());
            item.put("viewerIsOwner", viewerIsBusinessOwner);
            item.put("messageCount", msgs.size());
            item.put("lastMessage", last);
            threads.add(item);
        }

        threads.sort((a, b) -> {
            Message ma = (Message) a.get("lastMessage");
            Message mb = (Message) b.get("lastMessage");
            return mb.getCreatedAt().compareTo(ma.getCreatedAt());
        });
        return threads;
    }

    @Transactional
    public Map<String, Object> toggleFavorite(String uid, Long listingId) {
        Optional<Favorite> existing = favoriteRepo.findByUserUidAndListingId(uid, listingId);
        if (existing.isPresent()) {
            favoriteRepo.delete(existing.get());
            return Map.of("saved", false);
        }
        Favorite fav = new Favorite();
        fav.setUserUid(uid);
        fav.setListingId(listingId);
        favoriteRepo.save(fav);
        return Map.of("saved", true);
    }

    @Transactional
    public Message sendMessage(UserPrincipal principal, SendMessageRequest req) {
        String rawBody = req.body() != null ? req.body().trim() : "";
        String requestedType = req.messageType() != null && !req.messageType().isBlank()
                ? req.messageType().trim().toUpperCase(Locale.ROOT)
                : "TEXT";
        String audioDataUrl = req.audioDataUrl() != null ? req.audioDataUrl().trim() : "";
        boolean isVoiceMessage = "VOICE".equals(requestedType) || !audioDataUrl.isEmpty();
        Integer audioDurationSeconds = null;
        String body = rawBody;

        if (isVoiceMessage) {
            if (audioDataUrl.isEmpty()
                    || !audioDataUrl.regionMatches(true, 0, "data:audio/", 0, "data:audio/".length())
                    || !audioDataUrl.contains(";base64,")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Valid audio recording data is required for voice messages.");
            }
            if (audioDataUrl.length() > 3_500_000) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Voice recording is too large. Please keep recordings under 60 seconds.");
            }
            int duration = req.audioDurationSeconds() != null ? Math.max(0, Math.min(300, req.audioDurationSeconds())) : 0;
            audioDurationSeconds = duration > 0 ? duration : null;
            if (body.isEmpty()) {
                body = duration > 0
                        ? String.format(Locale.US, "Voice message (%d:%02d)", duration / 60, duration % 60)
                        : "Voice message";
            }
            requestedType = "VOICE";
        } else {
            if (body.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Message cannot be empty.");
            }
            requestedType = "TEXT";
            audioDataUrl = null;
        }

        String uid = principal.uid();
        Long resolvedOrderId = req.orderId();
        Long resolvedBookingId = req.bookingId();
        Long resolvedBusinessId = req.businessId();
        Long resolvedListingId = req.listingId();
        String resolvedThreadKey = (req.threadKey() != null && !req.threadKey().isBlank())
                ? req.threadKey().trim()
                : null;

        if (resolvedThreadKey != null) {
            if (resolvedThreadKey.startsWith("order:") && resolvedOrderId == null) {
                resolvedOrderId = parsePositiveLong(resolvedThreadKey.substring("order:".length()));
            } else if (resolvedThreadKey.startsWith("booking:") && resolvedBookingId == null) {
                resolvedBookingId = parsePositiveLong(resolvedThreadKey.substring("booking:".length()));
            }
        }

        String recipientUid = req.recipientUid();
        Business biz = null;

        if (resolvedOrderId != null) {
            CustomerOrder order = orderRepo.findById(resolvedOrderId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Order not found."));
            biz = businessRepo.findById(order.getBusinessId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Business not found."));
            boolean allowed = principal.isAdmin()
                    || uid.equals(order.getCustomerUid())
                    || uid.equals(biz.getOwnerUid());
            if (!allowed) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Permission denied for this order chat.");
            }
            resolvedBusinessId = biz.getId();
            resolvedThreadKey = "order:" + order.getId();
            recipientUid = uid.equals(order.getCustomerUid()) ? biz.getOwnerUid() : order.getCustomerUid();
        } else if (resolvedBookingId != null) {
            Booking booking = bookingRepo.findById(resolvedBookingId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service request not found."));
            biz = businessRepo.findById(booking.getBusinessId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Business not found."));
            boolean allowed = principal.isAdmin()
                    || uid.equals(booking.getCustomerUid())
                    || uid.equals(biz.getOwnerUid());
            if (!allowed) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Permission denied for this service chat.");
            }
            resolvedBusinessId = biz.getId();
            if (resolvedListingId == null) resolvedListingId = booking.getListingId();
            resolvedThreadKey = "booking:" + booking.getId();
            recipientUid = uid.equals(booking.getCustomerUid()) ? biz.getOwnerUid() : booking.getCustomerUid();
        } else {
            if (resolvedThreadKey != null && resolvedThreadKey.startsWith("contact:")) {
                String[] parts = resolvedThreadKey.split(":", 4);
                if (parts.length < 4) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid conversation key.");
                }
                Long keyBizId = parsePositiveLong(parts[1]);
                Long keyListingId = parsePositiveLong(parts[2]);
                String customerUid = parts[3];
                if (keyBizId == null || customerUid.isBlank()) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid conversation key.");
                }
                if (resolvedBusinessId == null) resolvedBusinessId = keyBizId;
                if (resolvedListingId == null && keyListingId != null && keyListingId > 0) {
                    resolvedListingId = keyListingId;
                }
                biz = businessRepo.findById(resolvedBusinessId)
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service provider not found."));
                if (customerUid.equals(biz.getOwnerUid())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot send a message to yourself on your own advertisement.");
                }
                boolean allowed = principal.isAdmin() || uid.equals(customerUid) || uid.equals(biz.getOwnerUid());
                if (!allowed) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Permission denied for this conversation.");
                }
                recipientUid = uid.equals(biz.getOwnerUid()) ? customerUid : biz.getOwnerUid();
            } else {
                if (resolvedBusinessId == null && resolvedListingId != null) {
                    ServiceListing listing = listingRepo.findById(resolvedListingId)
                            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Listing not found."));
                    resolvedBusinessId = listing.getBusinessId();
                }
                if (resolvedBusinessId == null) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Business or order target is required.");
                }
                biz = businessRepo.findById(resolvedBusinessId)
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Business not found."));
                if (uid.equals(biz.getOwnerUid())
                        && (recipientUid == null || recipientUid.isBlank() || recipientUid.trim().equals(uid))) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot send a message to yourself on your own advertisement.");
                }
                String customerUid = uid.equals(biz.getOwnerUid()) && recipientUid != null && !recipientUid.isBlank()
                        ? recipientUid.trim()
                        : uid;
                long listingSegment = resolvedListingId != null ? resolvedListingId : 0L;
                resolvedThreadKey = "contact:" + biz.getId() + ":" + listingSegment + ":" + customerUid;
                if (recipientUid == null || recipientUid.isBlank()) {
                    recipientUid = uid.equals(biz.getOwnerUid()) ? customerUid : biz.getOwnerUid();
                }
            }
        }

        if (recipientUid != null && recipientUid.trim().equals(uid)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot send a message to yourself.");
        }

        String senderRole = principal.isAdmin()
                ? "ADMIN"
                : (biz != null && uid.equals(biz.getOwnerUid()) ? "PROVIDER" : "CUSTOMER");

        Message msg = new Message();
        msg.setSenderUid(uid);
        msg.setSenderName(principal.account().getFullName());
        msg.setSenderRole(senderRole);
        msg.setRecipientUid(recipientUid);
        msg.setBusinessId(resolvedBusinessId);
        msg.setListingId(resolvedListingId);
        msg.setOrderId(resolvedOrderId);
        msg.setBookingId(resolvedBookingId);
        msg.setThreadKey(resolvedThreadKey);
        msg.setBody(body);
        msg.setMessageType(requestedType);
        msg.setAudioDataUrl(audioDataUrl);
        msg.setAudioDurationSeconds(audioDurationSeconds);

        Message saved = messageRepo.save(msg);
        String ownerUid = biz != null ? biz.getOwnerUid() : null;
        liveChatBroker.broadcastMessage(saved, uid, recipientUid, ownerUid);
        return saved;
    }

    private String resolveCanonicalThreadKey(Message m, Business biz) {
        if (m.getThreadKey() != null && !m.getThreadKey().isBlank()) return m.getThreadKey();
        if (m.getOrderId() != null) return "order:" + m.getOrderId();
        if (m.getBookingId() != null) return "booking:" + m.getBookingId();
        long listingSegment = m.getListingId() != null ? m.getListingId() : 0L;
        String customerUid = (biz != null && biz.getOwnerUid().equals(m.getSenderUid()) && m.getRecipientUid() != null)
                ? m.getRecipientUid()
                : m.getSenderUid();
        return "contact:" + m.getBusinessId() + ":" + listingSegment + ":" + customerUid;
    }

    private Long parsePositiveLong(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            long val = Long.parseLong(raw.trim());
            return val >= 0 ? val : null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    @Transactional
    public JobApplication submitJobApplication(UserPrincipal principal, Long listingId, CreateJobApplicationRequest req) {
        ServiceListing listing = listingRepo.findById(listingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job vacancy not found."));
        if (!"JOB".equalsIgnoreCase(listing.getListingType())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Listing is not a job vacancy.");
        }
        Business jobBiz = businessRepo.findById(listing.getBusinessId()).orElse(null);
        if (jobBiz != null && principal.uid().equals(jobBiz.getOwnerUid())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot apply to your own job advertisement.");
        }
        if (appRepo.existsByListingIdAndApplicantUid(listingId, principal.uid())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You have already submitted an application for this job vacancy.");
        }

        JobApplication app = new JobApplication();
        app.setListingId(listing.getId());
        app.setBusinessId(listing.getBusinessId());
        app.setApplicantUid(principal.uid());
        app.setApplicantName(req.applicantName().trim());
        app.setApplicantPhone(req.applicantPhone().trim());
        app.setSkills(req.skills().trim());
        app.setExperienceYears(req.experienceYears() != null ? req.experienceYears() : 1);
        app.setExpectedCompensation(req.expectedCompensation().setScale(2, RoundingMode.HALF_UP));
        app.setCoverLetter(req.coverLetter().trim());
        app.setApplicationStatus("SUBMITTED");
        JobApplication saved = appRepo.save(app);
        if (jobBiz != null) {
            liveChatBroker.broadcastApplicationEvent(saved, jobBiz, listing.getTitle(), principal.uid(), "SUBMITTED");
        }
        return saved;
    }

    @Transactional
    public JobApplication updateApplicationStatus(UserPrincipal principal, Long appId, String applicationStatus) {
        JobApplication app = appRepo.findById(appId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job application not found."));
        Business biz = businessRepo.findById(app.getBusinessId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Business not found."));
        if (!principal.isAdmin() && !biz.getOwnerUid().equals(principal.uid())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Permission denied: only the hiring business owner or admin can update applicant status.");
        }
        app.setApplicationStatus(applicationStatus);
        JobApplication saved = appRepo.save(app);
        String listingTitle = listingRepo.findById(saved.getListingId())
                .map(ServiceListing::getTitle)
                .orElse("Job Vacancy");
        liveChatBroker.broadcastApplicationEvent(saved, biz, listingTitle, principal.uid(), "STATUS_UPDATED");
        return saved;
    }

    @Transactional
    public Review submitVerifiedReview(UserPrincipal principal, CreateReviewRequest req) {
        String ref = req.transactionRef().trim();
        boolean ownsOrder = orderRepo.findByOrderNumberAndCustomerUid(ref, principal.uid()).isPresent();
        boolean ownsBooking = bookingRepo.findByBookingReferenceAndCustomerUid(ref, principal.uid()).isPresent();
        if (!ownsOrder && !ownsBooking) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "BR-016 Violation: You can only review transactions belonging to your account.");
        }
        if (reviewRepo.existsByTransactionRefAndCustomerUid(ref, principal.uid())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You have already submitted a review for this transaction reference.");
        }

        Review review = new Review();
        review.setCustomerUid(principal.uid());
        review.setCustomerName(principal.account().getFullName());
        review.setBusinessId(req.businessId());
        review.setListingId(req.listingId());
        review.setTransactionRef(ref);
        review.setRating(Math.min(5, Math.max(1, req.rating())));
        review.setComment(req.comment().trim());
        Review saved = reviewRepo.save(review);

        recalculateRatings(req.businessId(), req.listingId());
        return saved;
    }

    private void recalculateRatings(Long businessId, Long listingId) {
        List<Review> bizReviews = reviewRepo.findByBusinessId(businessId);
        if (!bizReviews.isEmpty()) {
            double avg = bizReviews.stream().mapToInt(Review::getRating).average().orElse(4.8);
            businessRepo.findById(businessId).ifPresent(b -> {
                b.setRatingAvg(BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP));
                b.setRatingCount(bizReviews.size());
                businessRepo.save(b);
            });
        }
        if (listingId != null) {
            List<Review> lstReviews = reviewRepo.findByListingId(listingId);
            if (!lstReviews.isEmpty()) {
                double avg = lstReviews.stream().mapToInt(Review::getRating).average().orElse(4.8);
                listingRepo.findById(listingId).ifPresent(l -> {
                    l.setRatingAvg(BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP));
                    l.setRatingCount(lstReviews.size());
                    listingRepo.save(l);
                });
            }
        }
    }

    @Transactional(readOnly = true)
    public List<ServiceContract> getContracts(UserPrincipal principal, String threadKey, Long listingId) {
        if (threadKey != null && !threadKey.isBlank()) {
            if (!canAccessThread(principal, threadKey)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Permission denied for this conversation's contracts.");
            }
            List<ServiceContract> byThread = contractRepo.findByThreadKeyOrderByCreatedAtDesc(threadKey.trim());
            if (listingId != null) {
                return byThread.stream().filter(c -> listingId.equals(c.getListingId())).toList();
            }
            return byThread;
        }
        String uid = principal.uid();
        List<ServiceContract> list = principal.isAdmin()
                ? contractRepo.findAllByOrderByUpdatedAtDesc()
                : contractRepo.findByClientUidOrServiceGiverUidOrderByUpdatedAtDesc(uid, uid);
        if (listingId != null) {
            return list.stream().filter(c -> listingId.equals(c.getListingId())).toList();
        }
        return list;
    }

    @Transactional
    public ServiceContract createContractOffer(UserPrincipal principal, CreateContractOfferRequest req) {
        String callerUid = principal.uid();
        ServiceListing listing = req.listingId() != null
                ? listingRepo.findById(req.listingId()).orElse(null)
                : null;
        Long resolvedBusinessId = req.businessId() != null
                ? req.businessId()
                : (listing != null ? listing.getBusinessId() : null);

        String resolvedThreadKey = (req.threadKey() != null && !req.threadKey().isBlank())
                ? req.threadKey().trim()
                : null;
        Long resolvedBookingId = req.bookingId();
        String threadCustomerUid = null;

        if (resolvedThreadKey != null) {
            if (resolvedThreadKey.startsWith("booking:") && resolvedBookingId == null) {
                resolvedBookingId = parsePositiveLong(resolvedThreadKey.substring("booking:".length()));
            } else if (resolvedThreadKey.startsWith("contact:")) {
                String[] parts = resolvedThreadKey.split(":", 4);
                if (parts.length >= 4) {
                    if (resolvedBusinessId == null) resolvedBusinessId = parsePositiveLong(parts[1]);
                    if (listing == null) {
                        Long lid = parsePositiveLong(parts[2]);
                        if (lid != null && lid > 0) listing = listingRepo.findById(lid).orElse(null);
                    }
                    threadCustomerUid = parts[3];
                }
            }
        }

        Booking booking = resolvedBookingId != null
                ? bookingRepo.findById(resolvedBookingId).orElse(null)
                : null;
        if (booking != null) {
            if (resolvedBusinessId == null) resolvedBusinessId = booking.getBusinessId();
            if (listing == null && booking.getListingId() != null) {
                listing = listingRepo.findById(booking.getListingId()).orElse(null);
            }
            threadCustomerUid = booking.getCustomerUid();
        }

        if (resolvedBusinessId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Target service provider or listing is required for a contract offer.");
        }

        Business biz = businessRepo.findById(resolvedBusinessId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service provider not found."));
        String serviceGiverUid = biz.getOwnerUid();
        boolean callerIsServiceGiver = callerUid.equals(serviceGiverUid);

        if (callerIsServiceGiver) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Contract offers must be initialized by the client contacting the job seeker or service provider from their advertisement."
            );
        }

        String clientUid = callerUid;
        if (threadCustomerUid != null && !threadCustomerUid.isBlank() && !threadCustomerUid.equals(callerUid)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the client in this conversation can initiate a contract offer.");
        }

        if (clientUid.equals(serviceGiverUid)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot create a contract offer with yourself.");
        }

        String normalizedType = req.contractType().trim().toUpperCase(Locale.ROOT);
        if (!Set.of("ONE_TIME_CONTRACT", "FULL_TIME", "PER_HOUR", "PER_DAY", "PER_MONTH").contains(normalizedType)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported contract type.");
        }

        BigDecimal agreedAmount = req.agreedAmount();
        if ("PER_HOUR".equals(normalizedType) && req.hourlyRate() != null && req.estimatedHours() != null && req.estimatedHours() > 0) {
            BigDecimal computed = req.hourlyRate().multiply(BigDecimal.valueOf(req.estimatedHours()));
            if (agreedAmount == null || agreedAmount.compareTo(BigDecimal.ZERO) <= 0) {
                agreedAmount = computed;
            }
        }
        if (agreedAmount == null || agreedAmount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Contract amount must be greater than 0 ETB.");
        }

        String paymentSchedule = (req.paymentSchedule() != null && !req.paymentSchedule().isBlank())
                ? req.paymentSchedule().trim().toUpperCase(Locale.ROOT)
                : ("FULL_TIME".equals(normalizedType) || "PER_MONTH".equals(normalizedType) ? "MONTHLY" : "ON_COMPLETION");

        if (resolvedThreadKey == null) {
            long listingSegment = listing != null ? listing.getId() : 0L;
            resolvedThreadKey = "contact:" + biz.getId() + ":" + listingSegment + ":" + clientUid;
        }

        String serviceGiverName = resolveProviderDisplayName(serviceGiverUid, biz);
        String clientName = resolveUserDisplayName(clientUid, booking != null ? booking.getCustomerName() : "Client");
        String contractRef = "NY-CTR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);

        ServiceContract contract = new ServiceContract();
        contract.setContractReference(contractRef);
        contract.setThreadKey(resolvedThreadKey);
        contract.setBusinessId(biz.getId());
        contract.setListingId(listing != null ? listing.getId() : null);
        contract.setBookingId(booking != null ? booking.getId() : null);
        contract.setServiceGiverUid(serviceGiverUid);
        contract.setServiceGiverName(serviceGiverName);
        contract.setClientUid(clientUid);
        contract.setClientName(clientName);
        contract.setOfferedByUid(callerUid);
        contract.setOfferedByRole(callerIsServiceGiver ? "PROVIDER" : "CUSTOMER");
        contract.setContractType(normalizedType);
        contract.setTitle(req.title().trim());
        contract.setScopeSummary(req.scopeSummary().trim());
        contract.setDeliverables(req.deliverables() != null && !req.deliverables().isBlank() ? req.deliverables().trim() : null);
        contract.setPaymentSchedule(paymentSchedule);
        contract.setAgreedAmount(agreedAmount.setScale(2, RoundingMode.HALF_UP));
        contract.setHourlyRate(req.hourlyRate() != null ? req.hourlyRate().setScale(2, RoundingMode.HALF_UP) : null);
        contract.setEstimatedHours(req.estimatedHours());
        contract.setStartDate(req.startDate() != null && !req.startDate().isBlank() ? req.startDate().trim() : null);
        contract.setEndDate(req.endDate() != null && !req.endDate().isBlank() ? req.endDate().trim() : null);
        contract.setStatus("OFFERED");

        ServiceContract saved = contractRepo.save(contract);

        postContractThreadMessage(
                principal,
                saved,
                "Contract Offer (" + contractRef + "): " + saved.getTitle() + " · " + saved.getContractType().replace("_", " ")
                        + " · " + saved.getAgreedAmount() + " ETB (" + saved.getPaymentSchedule().replace("_", " ") + ")"
        );
        liveChatBroker.broadcastContractEvent(saved, saved.getClientUid(), saved.getServiceGiverUid(), principal.uid());
        return saved;
    }

    @Transactional
    public ServiceContract respondToContract(UserPrincipal principal, Long contractId, RespondContractRequest req) {
        ServiceContract contract = contractRepo.findById(contractId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Contract offer not found."));

        String uid = principal.uid();
        boolean isParticipant = uid.equals(contract.getClientUid()) || uid.equals(contract.getServiceGiverUid());
        if (!principal.isAdmin() && !isParticipant) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Permission denied for this service contract.");
        }

        String action = req.action().trim().toUpperCase(Locale.ROOT);
        String currentStatus = contract.getStatus();
        String timelineBody;

        switch (action) {
            case "ACCEPT" -> {
                if (!Set.of("OFFERED", "COUNTERED").contains(currentStatus)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Only pending or countered offers can be accepted.");
                }
                if (!principal.isAdmin() && uid.equals(contract.getOfferedByUid())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot accept your own contract offer. Wait for the other party to accept.");
                }
                contract.setStatus("ACCEPTED");
                contract.setAcceptedAt(Instant.now());
                timelineBody = "Contract Accepted (" + contract.getContractReference() + "): " + contract.getTitle()
                        + " locked at " + contract.getAgreedAmount() + " ETB.";
            }
            case "COUNTER" -> {
                if (!Set.of("OFFERED", "COUNTERED").contains(currentStatus)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Only active offers can be countered.");
                }
                if (!principal.isAdmin() && uid.equals(contract.getOfferedByUid())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Wait for the other party to respond before sending another counter-offer.");
                }
                if (req.counterAmount() == null || req.counterAmount().compareTo(BigDecimal.ZERO) <= 0) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Counter-offer amount must be greater than 0 ETB.");
                }
                contract.setAgreedAmount(req.counterAmount().setScale(2, RoundingMode.HALF_UP));
                if (req.nextPaymentSchedule() != null && !req.nextPaymentSchedule().isBlank()) {
                    contract.setPaymentSchedule(req.nextPaymentSchedule().trim().toUpperCase(Locale.ROOT));
                }
                if (req.deliverables() != null && !req.deliverables().isBlank()) {
                    contract.setDeliverables(req.deliverables().trim());
                }
                if (req.counterNotes() != null && !req.counterNotes().isBlank()) {
                    contract.setCounterNotes(req.counterNotes().trim());
                }
                contract.setOfferedByUid(uid);
                contract.setOfferedByRole(uid.equals(contract.getServiceGiverUid()) ? "PROVIDER" : "CUSTOMER");
                contract.setStatus("COUNTERED");
                timelineBody = "Contract Counter-Offer (" + contract.getContractReference() + "): Proposed "
                        + contract.getAgreedAmount() + " ETB"
                        + (contract.getCounterNotes() != null ? " — " + contract.getCounterNotes() : "");
            }
            case "DECLINE" -> {
                if (!Set.of("OFFERED", "COUNTERED").contains(currentStatus)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Only pending or countered offers can be declined.");
                }
                if (!principal.isAdmin() && uid.equals(contract.getOfferedByUid())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Use Cancel to withdraw your own offer.");
                }
                contract.setStatus("DECLINED");
                if (req.counterNotes() != null && !req.counterNotes().isBlank()) {
                    contract.setCounterNotes(req.counterNotes().trim());
                }
                timelineBody = "Contract Declined (" + contract.getContractReference() + ")"
                        + (contract.getCounterNotes() != null ? ": " + contract.getCounterNotes() : ".");
            }
            case "CANCEL" -> {
                if (!Set.of("OFFERED", "COUNTERED").contains(currentStatus)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Accepted or finished contracts cannot be cancelled here.");
                }
                if (!principal.isAdmin() && !uid.equals(contract.getOfferedByUid())) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Only the sender can withdraw this offer.");
                }
                contract.setStatus("CANCELLED");
                timelineBody = "Contract Offer Withdrawn (" + contract.getContractReference() + ").";
            }
            case "START" -> {
                if (!"ACCEPTED".equals(currentStatus)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Contract must be accepted before starting work.");
                }
                contract.setStatus("ACTIVE");
                timelineBody = "Contract Work Started (" + contract.getContractReference() + ").";
            }
            case "COMPLETE" -> {
                if (!Set.of("ACCEPTED", "ACTIVE").contains(currentStatus)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Only accepted or active contracts can be marked completed.");
                }
                contract.setStatus("COMPLETED");
                contract.setCompletedAt(Instant.now());
                timelineBody = "Contract Completed (" + contract.getContractReference() + "): " + contract.getTitle() + ".";
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid contract action: " + action);
        }

        ServiceContract saved = contractRepo.save(contract);
        postContractThreadMessage(principal, saved, timelineBody);
        liveChatBroker.broadcastContractEvent(saved, saved.getClientUid(), saved.getServiceGiverUid(), principal.uid());
        return saved;
    }

    private void postContractThreadMessage(UserPrincipal principal, ServiceContract contract, String body) {
        String senderUid = principal.uid();
        String recipientUid = senderUid.equals(contract.getClientUid())
                ? contract.getServiceGiverUid()
                : contract.getClientUid();
        String senderRole = principal.isAdmin()
                ? "ADMIN"
                : (senderUid.equals(contract.getServiceGiverUid()) ? "PROVIDER" : "CUSTOMER");

        Message msg = new Message();
        msg.setSenderUid(senderUid);
        msg.setSenderName(principal.account().getFullName());
        msg.setSenderRole(senderRole);
        msg.setRecipientUid(recipientUid);
        msg.setBusinessId(contract.getBusinessId());
        msg.setListingId(contract.getListingId());
        msg.setBookingId(contract.getBookingId());
        msg.setThreadKey(contract.getThreadKey());
        msg.setBody(body);

        Message savedMsg = messageRepo.save(msg);
        liveChatBroker.broadcastMessage(savedMsg, senderUid, recipientUid, contract.getServiceGiverUid());
    }

    private Map<String, Object> resolveThreadPartnerPresence(
            UserPrincipal principal,
            String threadKey,
            List<Message> messages
    ) {
        String viewerUid = principal.uid();
        String otherPartyUid = null;
        String fallbackName = null;

        if (threadKey.startsWith("order:")) {
            Long orderId = parsePositiveLong(threadKey.substring("order:".length()));
            if (orderId != null) {
                Optional<CustomerOrder> orderOpt = orderRepo.findById(orderId);
                if (orderOpt.isPresent()) {
                    CustomerOrder order = orderOpt.get();
                    Business biz = businessRepo.findById(order.getBusinessId()).orElse(null);
                    if (biz != null && viewerUid.equals(biz.getOwnerUid())) {
                        otherPartyUid = order.getCustomerUid();
                        fallbackName = order.getCustomerName();
                    } else if (biz != null) {
                        otherPartyUid = biz.getOwnerUid();
                        fallbackName = biz.getBusinessName();
                    }
                }
            }
        } else if (threadKey.startsWith("booking:")) {
            Long bookingId = parsePositiveLong(threadKey.substring("booking:".length()));
            if (bookingId != null) {
                Optional<Booking> bookingOpt = bookingRepo.findById(bookingId);
                if (bookingOpt.isPresent()) {
                    Booking booking = bookingOpt.get();
                    Business biz = businessRepo.findById(booking.getBusinessId()).orElse(null);
                    if (biz != null && viewerUid.equals(biz.getOwnerUid())) {
                        otherPartyUid = booking.getCustomerUid();
                        fallbackName = booking.getCustomerName();
                    } else if (biz != null) {
                        otherPartyUid = biz.getOwnerUid();
                        fallbackName = biz.getBusinessName();
                    }
                }
            }
        } else if (threadKey.startsWith("contact:")) {
            String[] parts = threadKey.split(":", 4);
            if (parts.length >= 4) {
                Long businessId = parsePositiveLong(parts[1]);
                String customerUid = parts[3];
                Business biz = businessId != null ? businessRepo.findById(businessId).orElse(null) : null;
                if (biz != null) {
                    if (viewerUid.equals(biz.getOwnerUid())) {
                        otherPartyUid = customerUid;
                    } else {
                        otherPartyUid = biz.getOwnerUid();
                        fallbackName = biz.getBusinessName();
                    }
                }
            }
        }

        if (otherPartyUid == null && messages != null) {
            for (Message m : messages) {
                if (!viewerUid.equals(m.getSenderUid())) {
                    otherPartyUid = m.getSenderUid();
                    fallbackName = m.getSenderName();
                    break;
                } else if (m.getRecipientUid() != null && !viewerUid.equals(m.getRecipientUid())) {
                    otherPartyUid = m.getRecipientUid();
                    break;
                }
            }
        }

        UserAccount otherUser = null;
        if (otherPartyUid != null && !otherPartyUid.isBlank()) {
            final String lookupUid = otherPartyUid;
            otherUser = userRepo.findByUid(lookupUid)
                    .orElseGet(() -> userRepo.findByFirebaseUid(lookupUid).orElse(null));
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("otherPartyUid", otherPartyUid);
        out.put("otherPartyName", otherUser != null ? otherUser.getFullName() : fallbackName);
        out.put("otherPartyLastSeenAt", otherUser != null ? otherUser.getLastSeenAt() : null);
        out.put("otherPartyActiveLastMinute", otherUser != null && otherUser.isActiveLastMinute());
        return out;
    }

    private String resolveProviderDisplayName(String uid, Business biz) {
        UserAccount acc = userRepo.findByUid(uid)
                .orElseGet(() -> userRepo.findByFirebaseUid(uid).orElse(null));
        if (acc != null && acc.getFullName() != null && !acc.getFullName().isBlank()
                && !"Nearest You User".equalsIgnoreCase(acc.getFullName().trim())) {
            return acc.getFullName().trim();
        }
        ProviderRegistration reg = providerRepo.findFirstByUserUidOrderByUpdatedAtDesc(uid).orElse(null);
        if (reg != null && reg.getFullName() != null && !reg.getFullName().isBlank()) {
            return reg.getFullName().trim();
        }
        return biz != null ? biz.getBusinessName() : "Service Giver";
    }

    private String resolveUserDisplayName(String uid, String fallback) {
        UserAccount acc = userRepo.findByUid(uid)
                .orElseGet(() -> userRepo.findByFirebaseUid(uid).orElse(null));
        if (acc != null && acc.getFullName() != null && !acc.getFullName().isBlank()) {
            return acc.getFullName().trim();
        }
        return fallback;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getPendingNotifications(UserPrincipal principal) {
        String uid = principal.uid();
        Set<String> myUids = new HashSet<>();
        if (uid != null && !uid.isBlank()) myUids.add(uid);
        if (principal.account() != null && principal.account().getFirebaseUid() != null
                && !principal.account().getFirebaseUid().isBlank()) {
            myUids.add(principal.account().getFirebaseUid());
        }

        Instant sevenDaysAgo = Instant.now().minus(Duration.ofDays(7));
        Instant oneDayAgo = Instant.now().minus(Duration.ofDays(1));
        List<Map<String, Object>> items = new ArrayList<>();

        List<Business> owned = businessRepo.findByOwnerUidOrderByIdAsc(uid);
        List<Long> ownedBizIds = new ArrayList<>();
        Map<Long, Business> bizMap = new HashMap<>();
        for (Business b : owned) {
            ownedBizIds.add(b.getId());
            bizMap.put(b.getId(), b);
        }

        List<CustomerOrder> ownedOrders = ownedBizIds.isEmpty()
                ? List.of()
                : orderRepo.findByBusinessIdInOrderByCreatedAtDesc(ownedBizIds);
        List<Booking> ownedBookings = ownedBizIds.isEmpty()
                ? List.of()
                : bookingRepo.findByBusinessIdInOrderByCreatedAtDesc(ownedBizIds);
        List<JobApplication> ownedApps = ownedBizIds.isEmpty()
                ? List.of()
                : appRepo.findByBusinessIdInOrderByCreatedAtDesc(ownedBizIds);
        List<CustomerOrder> myOrders = orderRepo.findByCustomerUidOrderByCreatedAtDesc(uid);
        List<Booking> myBookings = bookingRepo.findByCustomerUidOrderByCreatedAtDesc(uid);
        List<JobApplication> myApps = appRepo.findByApplicantUidOrderByCreatedAtDesc(uid);

        Set<Long> neededBizIds = new HashSet<>();
        Set<Long> neededListingIds = new HashSet<>();
        for (Booking b : ownedBookings) {
            if (b.getListingId() != null) neededListingIds.add(b.getListingId());
        }
        for (JobApplication a : ownedApps) {
            if (a.getListingId() != null) neededListingIds.add(a.getListingId());
        }
        for (CustomerOrder o : myOrders) {
            if (o.getBusinessId() != null && !bizMap.containsKey(o.getBusinessId())) neededBizIds.add(o.getBusinessId());
        }
        for (Booking b : myBookings) {
            if (b.getBusinessId() != null && !bizMap.containsKey(b.getBusinessId())) neededBizIds.add(b.getBusinessId());
            if (b.getListingId() != null) neededListingIds.add(b.getListingId());
        }
        for (JobApplication a : myApps) {
            if (a.getBusinessId() != null && !bizMap.containsKey(a.getBusinessId())) neededBizIds.add(a.getBusinessId());
            if (a.getListingId() != null) neededListingIds.add(a.getListingId());
        }

        if (!neededBizIds.isEmpty()) {
            for (Business b : businessRepo.findAllById(neededBizIds)) bizMap.put(b.getId(), b);
        }
        Map<Long, ServiceListing> listingMap = new HashMap<>();
        if (!neededListingIds.isEmpty()) {
            for (ServiceListing l : listingRepo.findAllById(neededListingIds)) listingMap.put(l.getId(), l);
        }

        // 1. Incoming latest messages per conversation thread where counterparty spoke last
        for (Map<String, Object> th : getChatThreads(principal)) {
            if (!(th.get("lastMessage") instanceof Message last)) continue;
            if (myUids.contains(last.getSenderUid())) continue;
            if (last.getCreatedAt() != null && last.getCreatedAt().isBefore(sevenDaysAgo)) continue;
            boolean viewerIsOwner = Boolean.TRUE.equals(th.get("viewerIsOwner"));
            String threadKey = String.valueOf(th.get("threadKey"));
            String body = last.getBody() != null ? last.getBody() : "";
            String preview = body.length() > 96 ? body.substring(0, 93) + "..." : body;
            String senderLabel = last.getSenderName() != null ? last.getSenderName() : "User";
            items.add(buildNotificationMap(
                    "msg:" + last.getId(),
                    "message",
                    "New Message · " + senderLabel,
                    preview,
                    viewerIsOwner ? "business" : "activity",
                    "MESSAGES",
                    threadKey,
                    "Open Message",
                    last.getCreatedAt() != null ? last.getCreatedAt() : Instant.now()
            ));
        }

        // 2. Order Receiver (business owner) actionable orders
        if (!ownedBizIds.isEmpty()) {
            for (CustomerOrder o : ownedOrders) {
                if (myUids.contains(o.getCustomerUid())) continue;
                String st = o.getOrderStatus() != null ? o.getOrderStatus().toUpperCase(Locale.ROOT) : "";
                boolean isRequest = "REQUESTED".equals(st) || "PENDING".equals(st);
                boolean isRecentImmediate = o.isImmediateAcceptance() && "ACCEPTED".equals(st)
                        && o.getCreatedAt() != null && o.getCreatedAt().isAfter(oneDayAgo);
                if (!isRequest && !isRecentImmediate) continue;
                items.add(buildNotificationMap(
                        "order:" + o.getId() + ":" + st,
                        "offer",
                        (isRequest ? "New Order Request · " : "New Immediate Order · ") + o.getOrderNumber(),
                        o.getCustomerName() + " · " + o.getTotalAmount() + " ETB (" + o.getFulfillmentType() + ")",
                        "business",
                        "ORDERS",
                        "order:" + o.getId(),
                        isRequest ? "Review Order" : "Open Orders",
                        o.getCreatedAt() != null ? o.getCreatedAt() : Instant.now()
                ));
            }

            // 3. Service Receiver (business owner) bookings
            for (Booking b : ownedBookings) {
                if (myUids.contains(b.getCustomerUid())) continue;
                String st = b.getBookingStatus() != null ? b.getBookingStatus().toUpperCase(Locale.ROOT) : "";
                boolean isPending = "PENDING".equals(st);
                boolean isRecentConfirmed = ("CONFIRMED".equals(st) || "QUOTED".equals(st))
                        && b.getCreatedAt() != null && b.getCreatedAt().isAfter(oneDayAgo);
                if (!isPending && !isRecentConfirmed) continue;
                ServiceListing lst = listingMap.get(b.getListingId());
                String titleLabel = lst != null ? lst.getTitle() : b.getBookingType();
                items.add(buildNotificationMap(
                        "booking:" + b.getId() + ":" + st,
                        "offer",
                        "Service Request · " + b.getBookingReference(),
                        b.getCustomerName() + " requested " + titleLabel + " (" + b.getAgreedPrice() + " ETB)",
                        "business",
                        "BOOKINGS",
                        "booking:" + b.getId(),
                        "View Request",
                        b.getCreatedAt() != null ? b.getCreatedAt() : Instant.now()
                ));
            }

            // 4. Employer submitted job applications
            for (JobApplication a : ownedApps) {
                if (!"SUBMITTED".equalsIgnoreCase(a.getApplicationStatus())) continue;
                if (a.getCreatedAt() != null && a.getCreatedAt().isBefore(sevenDaysAgo)) continue;
                ServiceListing lst = listingMap.get(a.getListingId());
                items.add(buildNotificationMap(
                        "app:" + a.getId() + ":" + a.getApplicationStatus(),
                        "offer",
                        "New Job Application · " + a.getApplicantName(),
                        (lst != null ? lst.getTitle() : "Job Vacancy") + " · Expected " + a.getExpectedCompensation() + " ETB",
                        "business",
                        "RECRUITMENT",
                        null,
                        "Review Applicant",
                        a.getCreatedAt() != null ? a.getCreatedAt() : Instant.now()
                ));
            }
        }

        // 5. Requester (customer) order updates
        for (CustomerOrder o : myOrders) {
            if (o.getCreatedAt() != null && o.getCreatedAt().isBefore(sevenDaysAgo)) continue;
            String st = o.getOrderStatus() != null ? o.getOrderStatus().toUpperCase(Locale.ROOT) : "";
            if (!Set.of("ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "REJECTED", "COMPLETED").contains(st)) {
                continue;
            }
            Business biz = bizMap.get(o.getBusinessId());
            String bizName = biz != null ? biz.getBusinessName() : "Seller";
            String detail = "REJECTED".equals(st)
                    ? bizName + (o.getRejectionReason() != null ? ": " + o.getRejectionReason() : " declined the order.")
                    : bizName + " · " + st.replace("_", " ")
                    + (o.getEstimatedReadyMinutes() != null ? " (Ready ~" + o.getEstimatedReadyMinutes() + "m)" : "");
            items.add(buildNotificationMap(
                    "order:" + o.getId() + ":" + st,
                    "REJECTED".equals(st) ? "error" : "offer",
                    "Order " + st.replace("_", " ") + " · " + o.getOrderNumber(),
                    detail,
                    "activity",
                    "ORDERS",
                    "order:" + o.getId(),
                    "View Order",
                    o.getCreatedAt() != null ? o.getCreatedAt() : Instant.now()
            ));
        }

        // 6. Requester (customer) booking updates
        for (Booking b : myBookings) {
            if (b.getCreatedAt() != null && b.getCreatedAt().isBefore(sevenDaysAgo)) continue;
            String st = b.getBookingStatus() != null ? b.getBookingStatus().toUpperCase(Locale.ROOT) : "";
            if (!Set.of("QUOTED", "CONFIRMED", "COMPLETED", "CANCELLED").contains(st)) continue;
            Business biz = bizMap.get(b.getBusinessId());
            ServiceListing lst = listingMap.get(b.getListingId());
            String titleLabel = lst != null ? lst.getTitle() : b.getBookingType();
            items.add(buildNotificationMap(
                    "booking:" + b.getId() + ":" + st,
                    "offer",
                    ("QUOTED".equals(st) ? "Quote Received · " : "Booking " + st + " · ") + b.getBookingReference(),
                    (biz != null ? biz.getBusinessName() : "Provider") + " · " + titleLabel + " (" + b.getAgreedPrice() + " ETB)",
                    "activity",
                    "BOOKINGS",
                    "booking:" + b.getId(),
                    "View Booking",
                    b.getCreatedAt() != null ? b.getCreatedAt() : Instant.now()
            ));
        }

        // 7. Pending contracts from counterparty
        for (ServiceContract c : contractRepo.findByClientUidOrServiceGiverUidOrderByUpdatedAtDesc(uid, uid)) {
            if (myUids.contains(c.getOfferedByUid())) continue;
            if (c.getUpdatedAt() != null && c.getUpdatedAt().isBefore(sevenDaysAgo)) continue;
            if (!Set.of("OFFERED", "COUNTERED").contains(c.getStatus().toUpperCase(Locale.ROOT))) continue;
            boolean viewerIsOwner = myUids.contains(c.getServiceGiverUid());
            items.add(buildNotificationMap(
                    "contract:" + c.getId() + ":" + c.getStatus(),
                    "offer",
                    "Contract " + c.getStatus() + " · " + c.getContractReference(),
                    c.getTitle() + " · " + c.getAgreedAmount() + " ETB",
                    viewerIsOwner ? "business" : "activity",
                    "MESSAGES",
                    c.getThreadKey(),
                    "Open Contract",
                    c.getUpdatedAt() != null ? c.getUpdatedAt() : Instant.now()
            ));
        }

        // 8. Applicant job status updates
        for (JobApplication a : myApps) {
            if (a.getCreatedAt() != null && a.getCreatedAt().isBefore(sevenDaysAgo)) continue;
            if ("SUBMITTED".equalsIgnoreCase(a.getApplicationStatus())) continue;
            Business biz = bizMap.get(a.getBusinessId());
            ServiceListing lst = listingMap.get(a.getListingId());
            items.add(buildNotificationMap(
                    "app:" + a.getId() + ":" + a.getApplicationStatus(),
                    "REJECTED".equalsIgnoreCase(a.getApplicationStatus()) ? "error" : "offer",
                    "Application " + a.getApplicationStatus().replace("_", " "),
                    (lst != null ? lst.getTitle() : "Job") + " · " + (biz != null ? biz.getBusinessName() : "Employer"),
                    "activity",
                    "JOBS",
                    null,
                    "View Application",
                    a.getCreatedAt() != null ? a.getCreatedAt() : Instant.now()
            ));
        }

        // 9. Paid settlements received by provider / business owner / driver
        Map<Long, PaymentTransaction> receiverPayments = new LinkedHashMap<>();
        if (!ownedBizIds.isEmpty()) {
            for (PaymentTransaction ptx : paymentRepo.findByBusinessIdInOrderByCreatedAtDesc(ownedBizIds)) {
                receiverPayments.put(ptx.getId(), ptx);
            }
        }
        for (PaymentTransaction ptx : paymentRepo.findByProviderUidOrderByCreatedAtDesc(uid)) {
            receiverPayments.put(ptx.getId(), ptx);
        }
        for (PaymentTransaction ptx : receiverPayments.values()) {
            if (!"PAID".equalsIgnoreCase(ptx.getStatus())) continue;
            if (myUids.contains(ptx.getCustomerUid())) continue;
            Instant ts = ptx.getPaidAt() != null ? ptx.getPaidAt() : ptx.getCreatedAt();
            if (ts != null && ts.isBefore(sevenDaysAgo)) continue;
            boolean isDispatch = "DELIVERY".equalsIgnoreCase(ptx.getTransactionType())
                    || "RIDE".equalsIgnoreCase(ptx.getTransactionType());
            String payer = ptx.getCustomerName() != null && !ptx.getCustomerName().isBlank()
                    ? ptx.getCustomerName() : "Customer";
            Map<String, Object> notif = buildNotificationMap(
                    "payment-received:" + ptx.getTxRef(),
                    "offer",
                    "Payment Received · " + ptx.getReferenceCode(),
                    payer + " paid " + ptx.getGrossAmount() + " ETB via " + ptx.getGateway()
                            + " (Your Net: " + ptx.getProviderAmount() + " ETB).",
                    isDispatch ? "delivery" : "business",
                    isDispatch ? "DRIVER" : "PAYOUTS",
                    null,
                    "Open Payment Details",
                    ts != null ? ts : Instant.now()
            );
            notif.put("paymentTxRef", ptx.getTxRef());
            items.add(notif);
        }

        items.sort(Comparator.comparingLong(m -> ((Number) m.getOrDefault("createdAtMs", 0L)).longValue()));
        if (items.size() > 20) {
            return items.subList(items.size() - 20, items.size());
        }
        return items;
    }

    private Map<String, Object> buildNotificationMap(
            String eventId,
            String kind,
            String title,
            String message,
            String actionTarget,
            String targetTab,
            String threadKey,
            String actionLabel,
            Instant timestamp
    ) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("eventId", eventId);
        out.put("kind", kind);
        out.put("title", title);
        out.put("message", message);
        out.put("actionTarget", actionTarget);
        out.put("targetTab", targetTab);
        out.put("threadKey", threadKey);
        out.put("actionLabel", actionLabel);
        out.put("createdAt", timestamp.toString());
        out.put("createdAtMs", timestamp.toEpochMilli());
        return out;
    }

    private Collection<Long> nonEmptyLongs(Collection<Long> ids) {
        return (ids == null || ids.isEmpty()) ? List.of(-1L) : ids;
    }
}
