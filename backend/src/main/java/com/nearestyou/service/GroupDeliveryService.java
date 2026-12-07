package com.nearestyou.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nearestyou.dto.NearestYouDtos.*;
import com.nearestyou.entity.*;
import com.nearestyou.exception.ApiException;
import com.nearestyou.repository.*;
import com.nearestyou.security.UserPrincipal;
import com.nearestyou.websocket.LiveChatBroker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class GroupDeliveryService {

    private static final Logger log = LoggerFactory.getLogger(GroupDeliveryService.class);
    private static final double EARTH_RADIUS_KM = 6371.0;
    private static final Pattern ROAD_PATTERN = Pattern.compile(
            "(?i)\\b([A-Za-z0-9\\s'-]{2,42}?(?:road|rd|street|st|avenue|ave|boulevard|blvd|corridor|highway|ring\\s*road|square|circle|way))\\b"
    );

    private final DeliveryGroupRepository groupRepo;
    private final DeliveryGroupStopRepository stopRepo;
    private final CustomerOrderRepository orderRepo;
    private final DeliveryRequestRepository deliveryRepo;
    private final BusinessRepository businessRepo;
    private final PlatformSettingRepository settingRepo;
    private final KnownLocationRepository knownLocationRepo;
    private final ProviderRegistrationRepository providerRepo;
    private final UserAccountRepository userRepo;
    private final PaymentTransactionRepository paymentRepo;
    private final CommissionRecordRepository commissionRepo;
    private final AuditLogRepository auditLogRepo;
    private final PaymentGatewayService paymentGatewayService;
    private final LiveChatBroker liveChatBroker;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(3))
            .build();
    private final Map<String, RoadResolution> reverseGeocodeCache = new ConcurrentHashMap<>();

    public GroupDeliveryService(
            DeliveryGroupRepository groupRepo,
            DeliveryGroupStopRepository stopRepo,
            CustomerOrderRepository orderRepo,
            DeliveryRequestRepository deliveryRepo,
            BusinessRepository businessRepo,
            PlatformSettingRepository settingRepo,
            KnownLocationRepository knownLocationRepo,
            ProviderRegistrationRepository providerRepo,
            UserAccountRepository userRepo,
            PaymentTransactionRepository paymentRepo,
            CommissionRecordRepository commissionRepo,
            AuditLogRepository auditLogRepo,
            PaymentGatewayService paymentGatewayService,
            LiveChatBroker liveChatBroker
    ) {
        this.groupRepo = groupRepo;
        this.stopRepo = stopRepo;
        this.orderRepo = orderRepo;
        this.deliveryRepo = deliveryRepo;
        this.businessRepo = businessRepo;
        this.settingRepo = settingRepo;
        this.knownLocationRepo = knownLocationRepo;
        this.providerRepo = providerRepo;
        this.userRepo = userRepo;
        this.paymentRepo = paymentRepo;
        this.commissionRepo = commissionRepo;
        this.auditLogRepo = auditLogRepo;
        this.paymentGatewayService = paymentGatewayService;
        this.liveChatBroker = liveChatBroker;
    }

    public record GroupPolicyConfig(
            boolean enabled,
            double maxGroupingDistanceKm,
            double maxDetourRatio,
            int maxOrdersPerGroup,
            int maxWaitMinutes,
            String feeSharingRule,
            double routeDiscountFactor,
            int minSavingsPercent,
            List<String> eligibleRoads,
            List<String> eligibleZones
    ) {}

    public record RoadResolution(String roadName, String normalizedRoadKey, String subCity) {}

    public record RouteComputeResult(double distanceKm, int estimatedMinutes, List<List<Double>> polyline) {}

    @Transactional(readOnly = true)
    public GroupPolicyConfig getPolicyConfig() {
        Map<String, Object> raw = settingRepo.findBySettingKey("group_delivery_policy")
                .map(PlatformSetting::getSettingValue)
                .orElse(Map.of());

        boolean enabled = !(raw.get("enabled") instanceof Boolean b) || b;
        double maxDist = clamp(toDouble(raw.get("maxGroupingDistanceKm"), 3.5), 0.5, 25.0);
        double maxDetour = clamp(toDouble(raw.get("maxDetourRatio"), 1.35), 1.05, 2.50);
        int maxOrders = Math.max(2, Math.min(12, toInt(raw.get("maxOrdersPerGroup"), 5)));
        int maxWait = Math.max(2, Math.min(60, toInt(raw.get("maxWaitMinutes"), 12)));
        String rule = raw.get("feeSharingRule") != null
                ? String.valueOf(raw.get("feeSharingRule")).trim().toUpperCase(Locale.ROOT)
                : "EQUAL_SPLIT";
        if (!Set.of("EQUAL_SPLIT", "DISTANCE_WEIGHTED", "BASE_PLUS_MARGINAL").contains(rule)) {
            rule = "EQUAL_SPLIT";
        }
        double discountFactor = clamp(toDouble(raw.get("routeDiscountFactor"), 0.72), 0.35, 0.95);
        int minSavingsPct = Math.max(5, Math.min(60, toInt(raw.get("minSavingsPercent"), 10)));
        List<String> roads = toStringList(raw.get("eligibleRoads"));
        List<String> zones = toStringList(raw.get("eligibleZones"));
        return new GroupPolicyConfig(enabled, maxDist, maxDetour, maxOrders, maxWait, rule, discountFactor, minSavingsPct, roads, zones);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPublicPolicyMap() {
        GroupPolicyConfig cfg = getPolicyConfig();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("enabled", cfg.enabled());
        out.put("maxGroupingDistanceKm", cfg.maxGroupingDistanceKm());
        out.put("maxDetourRatio", cfg.maxDetourRatio());
        out.put("maxOrdersPerGroup", cfg.maxOrdersPerGroup());
        out.put("maxWaitMinutes", cfg.maxWaitMinutes());
        out.put("feeSharingRule", cfg.feeSharingRule());
        out.put("routeDiscountFactor", cfg.routeDiscountFactor());
        out.put("minSavingsPercent", cfg.minSavingsPercent());
        out.put("eligibleRoads", cfg.eligibleRoads());
        out.put("eligibleZones", cfg.eligibleZones());
        return out;
    }

    @Transactional
    public PlatformSetting updateGroupDeliveryPolicy(UserPrincipal admin, GroupDeliveryPolicyRequest req) {
        GroupPolicyConfig cur = getPolicyConfig();
        boolean enabled = req.enabled() != null ? req.enabled() : cur.enabled();
        double maxDist = req.maxGroupingDistanceKm() != null ? clamp(req.maxGroupingDistanceKm(), 0.5, 25.0) : cur.maxGroupingDistanceKm();
        double maxDetour = req.maxDetourRatio() != null ? clamp(req.maxDetourRatio(), 1.05, 2.50) : cur.maxDetourRatio();
        int maxOrders = req.maxOrdersPerGroup() != null ? Math.max(2, Math.min(12, req.maxOrdersPerGroup())) : cur.maxOrdersPerGroup();
        int maxWait = req.maxWaitMinutes() != null ? Math.max(2, Math.min(60, req.maxWaitMinutes())) : cur.maxWaitMinutes();
        String rule = (req.feeSharingRule() != null && !req.feeSharingRule().isBlank())
                ? req.feeSharingRule().trim().toUpperCase(Locale.ROOT)
                : cur.feeSharingRule();
        if (!Set.of("EQUAL_SPLIT", "DISTANCE_WEIGHTED", "BASE_PLUS_MARGINAL").contains(rule)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Fee sharing rule must be EQUAL_SPLIT, DISTANCE_WEIGHTED, or BASE_PLUS_MARGINAL.");
        }
        double discountFactor = req.routeDiscountFactor() != null ? clamp(req.routeDiscountFactor(), 0.35, 0.95) : cur.routeDiscountFactor();
        int minSavingsPct = req.minSavingsPercent() != null ? Math.max(5, Math.min(60, req.minSavingsPercent())) : cur.minSavingsPercent();
        List<String> roads = req.eligibleRoads() != null ? sanitizeList(req.eligibleRoads()) : cur.eligibleRoads();
        List<String> zones = req.eligibleZones() != null ? sanitizeList(req.eligibleZones()) : cur.eligibleZones();

        Map<String, Object> nextVal = new LinkedHashMap<>();
        nextVal.put("enabled", enabled);
        nextVal.put("maxGroupingDistanceKm", round2(maxDist));
        nextVal.put("maxDetourRatio", round2(maxDetour));
        nextVal.put("maxOrdersPerGroup", maxOrders);
        nextVal.put("maxWaitMinutes", maxWait);
        nextVal.put("feeSharingRule", rule);
        nextVal.put("routeDiscountFactor", round2(discountFactor));
        nextVal.put("minSavingsPercent", minSavingsPct);
        nextVal.put("eligibleRoads", roads);
        nextVal.put("eligibleZones", zones);

        PlatformSetting setting = settingRepo.findBySettingKey("group_delivery_policy")
                .orElseGet(PlatformSetting::new);
        setting.setSettingKey("group_delivery_policy");
        setting.setSettingValue(nextVal);
        PlatformSetting saved = settingRepo.save(setting);

        AuditLog logEntry = new AuditLog();
        logEntry.setActorUid(admin.uid());
        logEntry.setActorEmail(admin.email());
        logEntry.setAction("GROUP_DELIVERY_POLICY_UPDATED");
        logEntry.setEntityType("platform_settings");
        logEntry.setEntityId("group_delivery_policy");
        logEntry.setDetails(nextVal);
        auditLogRepo.save(logEntry);
        return saved;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> quoteGroupDelivery(GroupDeliveryQuoteRequest req) {
        GroupPolicyConfig policy = getPolicyConfig();
        String sourceType = "DISPATCH_BATCH".equalsIgnoreCase(req.sourceType()) ? "DISPATCH_BATCH" : "ORDER_BATCH";

        Double pLat = req.pickupLat() != null ? req.pickupLat().doubleValue() : null;
        Double pLng = req.pickupLng() != null ? req.pickupLng().doubleValue() : null;
        Double dLat = req.dropoffLat() != null ? req.dropoffLat().doubleValue() : null;
        Double dLng = req.dropoffLng() != null ? req.dropoffLng().doubleValue() : null;
        String subCity = req.subCity();

        if ((pLat == null || pLng == null) && req.businessId() != null) {
            Business biz = businessRepo.findById(req.businessId()).orElse(null);
            if (biz != null) {
                pLat = biz.getLatitude() != null ? biz.getLatitude().doubleValue() : null;
                pLng = biz.getLongitude() != null ? biz.getLongitude().doubleValue() : null;
                if (subCity == null || subCity.isBlank()) {
                    subCity = biz.getSubCity();
                }
            }
        }

        double distKm = req.distanceKm() != null && req.distanceKm().doubleValue() > 0
                ? req.distanceKm().doubleValue()
                : ((pLat != null && pLng != null && dLat != null && dLng != null)
                    ? Math.max(0.5, haversineKm(pLat, pLng, dLat, dLng))
                    : 2.5);

        BigDecimal standardFee = computeStandardFee(sourceType, distKm, req.vehicleType(), req.urgency(), req.standardFeeOverride());
        RoadResolution road = resolveRoadCorridor(req.roadName(), req.deliveryAddress(), subCity, dLat, dLng);

        boolean eligible = policy.enabled() && isZoneAndRoadEligible(policy, road);
        String ineligibleReason = !policy.enabled()
                ? "Group delivery is currently paused by platform policy."
                : (!eligible ? "Group delivery is restricted to Admin-configured roads/zones." : null);

        if (standardFee.compareTo(BigDecimal.ZERO) <= 0) {
            Map<String, Object> freeRes = new LinkedHashMap<>();
            freeRes.put("eligible", false);
            freeRes.put("reason", "This order qualifies for free delivery.");
            freeRes.put("standardDeliveryFee", BigDecimal.ZERO);
            freeRes.put("sharedDeliveryFee", BigDecimal.ZERO);
            freeRes.put("savingsEtb", BigDecimal.ZERO);
            freeRes.put("savingsPercent", 0);
            freeRes.put("roadName", road.roadName());
            freeRes.put("normalizedRoadKey", road.normalizedRoadKey());
            freeRes.put("subCity", road.subCity());
            freeRes.put("maxWaitMinutes", policy.maxWaitMinutes());
            freeRes.put("estimatedDeliveryMinutes", estimateMinutesFromDistance(distKm, false));
            return freeRes;
        }

        DeliveryGroup matchingGroup = eligible
                ? findCompatibleFormingGroup(policy, sourceType, road, pLat, pLng, dLat, dLng)
                : null;

        BigDecimal sharedFee;
        BigDecimal projectedTwoMemberFee;
        int standardMinutes = estimateMinutesFromDistance(distKm, false);
        int groupMinutes = estimateMinutesFromDistance(distKm, true) + Math.min(policy.maxWaitMinutes(), 8);

        if (matchingGroup != null) {
            List<DeliveryGroupStop> existingStops = stopRepo.findByDeliveryGroupIdOrderByStopSequenceAscIdAsc(matchingGroup.getId());
            int nextMembers = existingStops.size() + 1;
            BigDecimal sumOrig = standardFee;
            for (DeliveryGroupStop s : existingStops) {
                sumOrig = sumOrig.add(s.getOriginalDeliveryFee());
            }
            BigDecimal nextCombined = computeCombinedBatchFee(policy, sumOrig, nextMembers);
            sharedFee = computeProjectedMemberShare(policy, nextCombined, standardFee, distKm, existingStops, nextMembers);
            projectedTwoMemberFee = sharedFee;
            if (matchingGroup.getEstimatedRouteMinutes() != null) {
                groupMinutes = Math.max(groupMinutes, matchingGroup.getEstimatedRouteMinutes() + 5);
            }
        } else {
            double initialRatio = Math.max(0.68, Math.min(0.88, policy.routeDiscountFactor() + 0.08));
            sharedFee = standardFee.multiply(BigDecimal.valueOf(initialRatio)).setScale(2, RoundingMode.HALF_UP);
            BigDecimal maxAllowedFee = standardFee.multiply(BigDecimal.valueOf(1.0 - (policy.minSavingsPercent() / 100.0)))
                    .setScale(2, RoundingMode.HALF_UP);
            if (sharedFee.compareTo(maxAllowedFee) > 0) {
                sharedFee = maxAllowedFee;
            }
            double twoMemberRatio = Math.max(0.45, Math.min(0.68, policy.routeDiscountFactor() * 0.78));
            projectedTwoMemberFee = standardFee.multiply(BigDecimal.valueOf(twoMemberRatio)).setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal savings = standardFee.subtract(sharedFee).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        int savingsPct = standardFee.compareTo(BigDecimal.ZERO) > 0
                ? (int) Math.round((savings.doubleValue() / standardFee.doubleValue()) * 100.0)
                : 0;

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("eligible", eligible);
        res.put("reason", ineligibleReason);
        res.put("sourceType", sourceType);
        res.put("standardDeliveryFee", standardFee);
        res.put("sharedDeliveryFee", sharedFee);
        res.put("projectedMultiMemberFee", projectedTwoMemberFee);
        res.put("savingsEtb", savings);
        res.put("savingsPercent", savingsPct);
        res.put("roadName", road.roadName());
        res.put("normalizedRoadKey", road.normalizedRoadKey());
        res.put("subCity", road.subCity());
        res.put("matchedExistingGroup", matchingGroup != null);
        res.put("matchingGroupCode", matchingGroup != null ? matchingGroup.getGroupCode() : null);
        res.put("matchingGroupId", matchingGroup != null ? matchingGroup.getId() : null);
        res.put("currentMemberCount", matchingGroup != null ? matchingGroup.getMemberCount() : 0);
        res.put("maxCapacity", matchingGroup != null ? matchingGroup.getMaxCapacity() : policy.maxOrdersPerGroup());
        res.put("waitExpiresAt", matchingGroup != null ? matchingGroup.getWaitExpiresAt() : Instant.now().plus(policy.maxWaitMinutes(), ChronoUnit.MINUTES));
        res.put("maxWaitMinutes", policy.maxWaitMinutes());
        res.put("feeSharingRule", policy.feeSharingRule());
        res.put("standardEstimatedMinutes", standardMinutes);
        res.put("estimatedDeliveryMinutes", groupMinutes);
        return res;
    }

    @Transactional
    public BigDecimal resolveInitialSharedFeeForOrder(
            Business biz,
            OrderGroupInput groupInput,
            BigDecimal standardFee
    ) {
        if (standardFee == null || standardFee.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        GroupPolicyConfig policy = getPolicyConfig();
        Double pLat = biz.getLatitude() != null ? biz.getLatitude().doubleValue() : null;
        Double pLng = biz.getLongitude() != null ? biz.getLongitude().doubleValue() : null;
        Double dLat = groupInput.deliveryLat() != null ? groupInput.deliveryLat().doubleValue() : null;
        Double dLng = groupInput.deliveryLng() != null ? groupInput.deliveryLng().doubleValue() : null;
        RoadResolution road = resolveRoadCorridor(groupInput.roadName(), groupInput.deliveryAddress(),
                groupInput.subCity() != null ? groupInput.subCity() : biz.getSubCity(), dLat, dLng);

        if (!policy.enabled() || !isZoneAndRoadEligible(policy, road)) {
            return standardFee;
        }
        double distKm = groupInput.distanceKm() != null && groupInput.distanceKm().doubleValue() > 0
                ? groupInput.distanceKm().doubleValue()
                : ((pLat != null && pLng != null && dLat != null && dLng != null)
                    ? Math.max(0.5, haversineKm(pLat, pLng, dLat, dLng)) : 2.5);

        DeliveryGroup match = findCompatibleFormingGroup(policy, "ORDER_BATCH", road, pLat, pLng, dLat, dLng);
        if (match != null) {
            List<DeliveryGroupStop> existingStops = stopRepo.findByDeliveryGroupIdOrderByStopSequenceAscIdAsc(match.getId());
            int nextMembers = existingStops.size() + 1;
            BigDecimal sumOrig = standardFee;
            for (DeliveryGroupStop s : existingStops) sumOrig = sumOrig.add(s.getOriginalDeliveryFee());
            BigDecimal nextCombined = computeCombinedBatchFee(policy, sumOrig, nextMembers);
            return computeProjectedMemberShare(policy, nextCombined, standardFee, distKm, existingStops, nextMembers);
        }

        double initialRatio = Math.max(0.68, Math.min(0.88, policy.routeDiscountFactor() + 0.08));
        BigDecimal initialShare = standardFee.multiply(BigDecimal.valueOf(initialRatio)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal maxAllowed = standardFee.multiply(BigDecimal.valueOf(1.0 - (policy.minSavingsPercent() / 100.0)))
                .setScale(2, RoundingMode.HALF_UP);
        return initialShare.min(maxAllowed).max(BigDecimal.ONE);
    }

    @Transactional
    public BigDecimal resolveInitialSharedFeeForDelivery(CreateDeliveryRequest req, BigDecimal standardFee) {
        if (standardFee == null || standardFee.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        GroupPolicyConfig policy = getPolicyConfig();
        Double pLat = req.pickupLat() != null ? req.pickupLat().doubleValue() : null;
        Double pLng = req.pickupLng() != null ? req.pickupLng().doubleValue() : null;
        Double dLat = req.destinationLat() != null ? req.destinationLat().doubleValue() : null;
        Double dLng = req.destinationLng() != null ? req.destinationLng().doubleValue() : null;
        RoadResolution road = resolveRoadCorridor(req.roadName(), req.destinationLocation(), req.subCity(), dLat, dLng);

        if (!policy.enabled() || !isZoneAndRoadEligible(policy, road)) {
            return standardFee;
        }
        double distKm = req.distanceKm() != null && req.distanceKm().doubleValue() > 0
                ? req.distanceKm().doubleValue() : 2.5;

        DeliveryGroup match = findCompatibleFormingGroup(policy, "DISPATCH_BATCH", road, pLat, pLng, dLat, dLng);
        if (match != null) {
            List<DeliveryGroupStop> existingStops = stopRepo.findByDeliveryGroupIdOrderByStopSequenceAscIdAsc(match.getId());
            int nextMembers = existingStops.size() + 1;
            BigDecimal sumOrig = standardFee;
            for (DeliveryGroupStop s : existingStops) sumOrig = sumOrig.add(s.getOriginalDeliveryFee());
            BigDecimal nextCombined = computeCombinedBatchFee(policy, sumOrig, nextMembers);
            return computeProjectedMemberShare(policy, nextCombined, standardFee, distKm, existingStops, nextMembers);
        }

        double initialRatio = Math.max(0.68, Math.min(0.88, policy.routeDiscountFactor() + 0.08));
        BigDecimal initialShare = standardFee.multiply(BigDecimal.valueOf(initialRatio)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal maxAllowed = standardFee.multiply(BigDecimal.valueOf(1.0 - (policy.minSavingsPercent() / 100.0)))
                .setScale(2, RoundingMode.HALF_UP);
        return initialShare.min(maxAllowed).max(BigDecimal.ONE);
    }

    @Transactional
    public DeliveryGroup attachOrderToGroup(
            CustomerOrder order,
            Business biz,
            OrderGroupInput input,
            BigDecimal standardFee,
            BigDecimal chargedSharedFee
    ) {
        GroupPolicyConfig policy = getPolicyConfig();
        Double pLat = biz.getLatitude() != null ? biz.getLatitude().doubleValue() : null;
        Double pLng = biz.getLongitude() != null ? biz.getLongitude().doubleValue() : null;
        Double dLat = input.deliveryLat() != null ? input.deliveryLat().doubleValue() : pLat;
        Double dLng = input.deliveryLng() != null ? input.deliveryLng().doubleValue() : pLng;
        double distKm = input.distanceKm() != null && input.distanceKm().doubleValue() > 0
                ? input.distanceKm().doubleValue() : 2.0;

        RoadResolution road = resolveRoadCorridor(input.roadName(), order.getDeliveryAddress(),
                input.subCity() != null ? input.subCity() : biz.getSubCity(), dLat, dLng);

        DeliveryGroup group = findCompatibleFormingGroup(policy, "ORDER_BATCH", road, pLat, pLng, dLat, dLng);
        boolean createdNew = false;
        if (group == null) {
            createdNew = true;
            group = createNewGroup("ORDER_BATCH", policy, road, pLat, pLng, dLat, dLng);
        }

        DeliveryGroupStop stop = new DeliveryGroupStop();
        stop.setDeliveryGroupId(group.getId());
        stop.setOrderId(order.getId());
        stop.setOrderNumberOrCode(order.getOrderNumber());
        stop.setCustomerUid(order.getCustomerUid());
        stop.setCustomerName(order.getCustomerName());
        stop.setBusinessId(biz.getId());
        stop.setPickupLabel(biz.getBusinessName() + (biz.getLandmark() != null ? " (" + biz.getLandmark() + ")" : ""));
        stop.setPickupLat(biz.getLatitude());
        stop.setPickupLng(biz.getLongitude());
        stop.setDropoffLabel(order.getDeliveryAddress());
        stop.setDropoffLat(dLat != null ? BigDecimal.valueOf(dLat).setScale(6, RoundingMode.HALF_UP) : null);
        stop.setDropoffLng(dLng != null ? BigDecimal.valueOf(dLng).setScale(6, RoundingMode.HALF_UP) : null);
        stop.setRoadName(road.roadName());
        stop.setNormalizedRoadKey(road.normalizedRoadKey());
        stop.setSubCity(road.subCity());
        stop.setStopType("DROPOFF");
        stop.setIndividualDistanceKm(BigDecimal.valueOf(distKm).setScale(2, RoundingMode.HALF_UP));
        stop.setOriginalDeliveryFee(standardFee.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        stop.setSharedDeliveryFee(chargedSharedFee.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        stop.setSavingsEtb(standardFee.subtract(chargedSharedFee).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        stop.setStopStatus("PENDING");
        stopRepo.save(stop);

        recomputeAndSyncGroup(group, policy, createdNew ? "GROUP_CREATED" : "MEMBER_JOINED", order.getCustomerUid());
        return groupRepo.findById(group.getId()).orElse(group);
    }

    @Transactional
    public DeliveryGroup attachDeliveryRequestToGroup(
            DeliveryRequest delivery,
            CreateDeliveryRequest req,
            BigDecimal standardFee,
            BigDecimal chargedSharedFee
    ) {
        GroupPolicyConfig policy = getPolicyConfig();
        Double pLat = delivery.getPickupLat() != null ? delivery.getPickupLat().doubleValue() : null;
        Double pLng = delivery.getPickupLng() != null ? delivery.getPickupLng().doubleValue() : null;
        Double dLat = delivery.getDestinationLat() != null ? delivery.getDestinationLat().doubleValue() : null;
        Double dLng = delivery.getDestinationLng() != null ? delivery.getDestinationLng().doubleValue() : null;
        double distKm = delivery.getDistanceKm() != null ? delivery.getDistanceKm().doubleValue() : 2.0;

        RoadResolution road = resolveRoadCorridor(req.roadName(), delivery.getDestinationLocation(), req.subCity(), dLat, dLng);
        DeliveryGroup group = findCompatibleFormingGroup(policy, "DISPATCH_BATCH", road, pLat, pLng, dLat, dLng);
        boolean createdNew = false;
        if (group == null) {
            createdNew = true;
            group = createNewGroup("DISPATCH_BATCH", policy, road, pLat, pLng, dLat, dLng);
        }

        DeliveryGroupStop stop = new DeliveryGroupStop();
        stop.setDeliveryGroupId(group.getId());
        stop.setDeliveryRequestId(delivery.getId());
        stop.setOrderNumberOrCode(delivery.getTrackingCode());
        stop.setCustomerUid(delivery.getCustomerUid());
        stop.setCustomerName(delivery.getCustomerName());
        stop.setPickupLabel(delivery.getPickupLocation());
        stop.setPickupLat(delivery.getPickupLat());
        stop.setPickupLng(delivery.getPickupLng());
        stop.setDropoffLabel(delivery.getDestinationLocation());
        stop.setDropoffLat(delivery.getDestinationLat());
        stop.setDropoffLng(delivery.getDestinationLng());
        stop.setRoadName(road.roadName());
        stop.setNormalizedRoadKey(road.normalizedRoadKey());
        stop.setSubCity(road.subCity());
        stop.setStopType("PICKUP_AND_DROPOFF");
        stop.setIndividualDistanceKm(BigDecimal.valueOf(distKm).setScale(2, RoundingMode.HALF_UP));
        stop.setOriginalDeliveryFee(standardFee.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        stop.setSharedDeliveryFee(chargedSharedFee.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        stop.setSavingsEtb(standardFee.subtract(chargedSharedFee).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        stop.setStopStatus("PENDING");
        stop.setPickupOtp(delivery.getPickupOtp());
        stop.setDeliveryOtp(delivery.getDeliveryOtp());
        stopRepo.save(stop);

        recomputeAndSyncGroup(group, policy, createdNew ? "GROUP_CREATED" : "MEMBER_JOINED", delivery.getCustomerUid());
        return groupRepo.findById(group.getId()).orElse(group);
    }

    @Scheduled(fixedDelay = 30000)
    @Transactional
    public void sweepExpiredFormingGroups() {
        Instant now = Instant.now();
        List<DeliveryGroup> expired = groupRepo.findByStatusAndWaitExpiresAtBefore("FORMING", now);
        for (DeliveryGroup group : expired) {
            group.setStatus("READY_FOR_DISPATCH");
            group.setDispatchedAt(now);
            DeliveryGroup saved = groupRepo.save(group);
            List<DeliveryGroupStop> stops = stopRepo.findByDeliveryGroupIdOrderByStopSequenceAscIdAsc(saved.getId());
            Set<String> uids = new LinkedHashSet<>();
            for (DeliveryGroupStop s : stops) uids.add(s.getCustomerUid());
            liveChatBroker.broadcastDeliveryGroupEvent(saved, uids, "SYSTEM_SCHEDULER", "READY_FOR_DISPATCH");
        }
    }

    @Transactional
    public Map<String, Object> getPartnerQueue(UserPrincipal principal, Double latQuery, Double lngQuery) {
        sweepExpiredFormingGroups();
        ProviderRegistration reg = providerRepo.findFirstByUserUidOrderByUpdatedAtDesc(principal.uid()).orElse(null);
        boolean isVerifiedPartner = principal.isAdmin()
                || principal.hasRole("DELIVERY_PARTNER")
                || "VERIFIED".equalsIgnoreCase(principal.account().getProviderVerificationStatus())
                || (reg != null && "VERIFIED".equalsIgnoreCase(reg.getStatus()));
        if (!isVerifiedPartner) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only verified delivery partners or admins can access route batch queue.");
        }

        Double driverLat = latQuery != null ? latQuery : (reg != null && reg.getLatitude() != null ? reg.getLatitude().doubleValue() : null);
        Double driverLng = lngQuery != null ? lngQuery : (reg != null && reg.getLongitude() != null ? reg.getLongitude().doubleValue() : null);

        List<DeliveryGroup> openReady = groupRepo.findByStatusInOrderByCreatedAtDesc(List.of("FORMING", "READY_FOR_DISPATCH"));
        List<DeliveryGroup> mine = groupRepo.findByDriverUidOrderByCreatedAtDesc(principal.uid());

        Map<Long, DeliveryGroup> combinedMap = new LinkedHashMap<>();
        for (DeliveryGroup g : mine) combinedMap.put(g.getId(), g);
        for (DeliveryGroup g : openReady) combinedMap.putIfAbsent(g.getId(), g);

        List<DeliveryGroup> all = new ArrayList<>(combinedMap.values());
        List<Map<String, Object>> payload = serializeGroupsWithStops(all, principal, true);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("groups", payload);
        out.put("driverLat", driverLat);
        out.put("driverLng", driverLng);
        out.put("isVerifiedDriver", true);
        return out;
    }

    @Transactional
    public Map<String, Object> getMyGroupDeliveries(UserPrincipal principal) {
        sweepExpiredFormingGroups();
        List<DeliveryGroupStop> myStops = stopRepo.findByCustomerUidOrderByCreatedAtDesc(principal.uid());
        Set<Long> groupIds = new LinkedHashSet<>();
        for (DeliveryGroupStop s : myStops) groupIds.add(s.getDeliveryGroupId());
        if (groupIds.isEmpty()) {
            return Map.of("groups", List.of());
        }
        List<DeliveryGroup> groups = new ArrayList<>(groupRepo.findAllById(groupIds));
        groups.sort(Comparator.comparing(DeliveryGroup::getCreatedAt).reversed());
        return Map.of("groups", serializeGroupsWithStops(groups, principal, false));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getAllGroupsForAdmin() {
        List<DeliveryGroup> all = groupRepo.findAllByOrderByCreatedAtDesc();
        return serializeGroupsWithStops(all, null, true);
    }

    @Transactional
    public Map<String, Object> forceDispatchGroup(UserPrincipal admin, Long groupId) {
        DeliveryGroup group = groupRepo.findById(groupId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Delivery group not found."));
        if ("FORMING".equalsIgnoreCase(group.getStatus())) {
            group.setStatus("READY_FOR_DISPATCH");
            group.setDispatchedAt(Instant.now());
            group = groupRepo.save(group);
        }
        List<DeliveryGroupStop> stops = stopRepo.findByDeliveryGroupIdOrderByStopSequenceAscIdAsc(group.getId());
        Set<String> uids = new LinkedHashSet<>();
        for (DeliveryGroupStop s : stops) uids.add(s.getCustomerUid());

        AuditLog logEntry = new AuditLog();
        logEntry.setActorUid(admin.uid());
        logEntry.setActorEmail(admin.email());
        logEntry.setAction("DELIVERY_GROUP_FORCE_DISPATCHED");
        logEntry.setEntityType("delivery_group");
        logEntry.setEntityId(group.getGroupCode());
        logEntry.setDetails(Map.of("groupId", group.getId(), "memberCount", group.getMemberCount()));
        auditLogRepo.save(logEntry);

        liveChatBroker.broadcastDeliveryGroupEvent(group, uids, admin.uid(), "READY_FOR_DISPATCH");
        return serializeSingleGroup(group, stops, admin, true);
    }

    @Transactional
    public Map<String, Object> claimGroup(UserPrincipal principal, Long groupId, ClaimGroupRequest req) {
        sweepExpiredFormingGroups();
        DeliveryGroup group = groupRepo.findById(groupId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Delivery group not found."));

        ProviderRegistration reg = providerRepo.findFirstByUserUidOrderByUpdatedAtDesc(principal.uid()).orElse(null);
        boolean isVerifiedPartner = principal.isAdmin()
                || principal.hasRole("DELIVERY_PARTNER")
                || "VERIFIED".equalsIgnoreCase(principal.account().getProviderVerificationStatus())
                || (reg != null && "VERIFIED".equalsIgnoreCase(reg.getStatus()));
        if (!isVerifiedPartner) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only verified delivery partners or admins can claim route batches.");
        }
        if ("FORMING".equalsIgnoreCase(group.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "This batch is still open for fellow corridor customers until " + group.getWaitExpiresAt() + ".");
        }

        List<DeliveryGroupStop> stops = stopRepo.findByDeliveryGroupIdOrderByStopSequenceAscIdAsc(groupId);
        for (DeliveryGroupStop s : stops) {
            if (!principal.isAdmin() && principal.uid().equals(s.getCustomerUid())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot claim a grouped batch containing your own order.");
            }
            if (s.getDeliveryRequestId() != null) {
                DeliveryRequest dr = deliveryRepo.findById(s.getDeliveryRequestId()).orElse(null);
                if (dr != null && "AWAITING_PAYMENT".equalsIgnoreCase(dr.getEscrowStatus())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST,
                            "All members in this batch must complete escrow checkout before partner claim.");
                }
            }
        }

        BigDecimal driverLat = req != null && req.driverLat() != null
                ? req.driverLat()
                : (reg != null ? reg.getLatitude() : null);
        BigDecimal driverLng = req != null && req.driverLng() != null
                ? req.driverLng()
                : (reg != null ? reg.getLongitude() : null);

        if (!principal.isAdmin() && group.getHubLat() != null && group.getHubLng() != null) {
            if (driverLat == null || driverLng == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Real-time GPS coordinates are required before claiming a batch.");
            }
            double maxRadius = Math.max(getPolicyConfig().maxGroupingDistanceKm() * 2.5, 8.0);
            double dist = haversineKm(driverLat.doubleValue(), driverLng.doubleValue(),
                    group.getHubLat().doubleValue(), group.getHubLng().doubleValue());
            if (dist > maxRadius) {
                throw new ApiException(HttpStatus.FORBIDDEN,
                        "Pickup hub distance (" + round2(dist) + " km) exceeds maximum partner claim range (" + round2(maxRadius) + " km).");
            }
        }

        Instant now = Instant.now();
        int claimed = groupRepo.claimGroupAtomically(groupId, principal.uid(), principal.account().getFullName(),
                driverLat, driverLng, now);
        if (claimed == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "This grouped route was already claimed by another partner.");
        }

        DeliveryGroup updated = groupRepo.findById(groupId).orElseThrow();
        UserAccount driverAccount = userRepo.findByUid(principal.uid()).orElse(null);
        Map<String, Object> driverSnap = paymentGatewayService.buildDriverPayoutSnapshot(driverAccount);
        String driverAccLabel = paymentGatewayService.formatAccountSummary(driverSnap);

        Set<String> targetUids = new LinkedHashSet<>();
        for (DeliveryGroupStop stop : stops) {
            targetUids.add(stop.getCustomerUid());
            if (stop.getDeliveryRequestId() != null) {
                deliveryRepo.findById(stop.getDeliveryRequestId()).ifPresent(dr -> {
                    dr.setDriverUid(principal.uid());
                    dr.setDriverName(principal.account().getFullName());
                    dr.setDriverLat(driverLat);
                    dr.setDriverLng(driverLng);
                    dr.setDriverLocationUpdatedAt(now);
                    if ("REQUESTED".equalsIgnoreCase(dr.getStatus())) {
                        dr.setStatus("ASSIGNED");
                    }
                    deliveryRepo.save(dr);

                    commissionRepo.findByTransactionRef(dr.getTrackingCode()).ifPresent(cr -> {
                        cr.setProviderPayoutAccount(driverAccLabel);
                        if (driverAccount != null && driverAccount.getChapaSubaccountId() != null) {
                            cr.setChapaSubaccountId(driverAccount.getChapaSubaccountId());
                        }
                        commissionRepo.save(cr);
                    });
                    String txType = dr.getRequestType() != null ? dr.getRequestType().toUpperCase(Locale.ROOT) : "DELIVERY";
                    for (PaymentTransaction ptx : paymentRepo.findByTransactionTypeAndReferenceIdOrderByCreatedAtDesc(txType, dr.getId())) {
                        ptx.setProviderUid(principal.uid());
                        ptx.setProviderPayoutAccountSnapshot(driverSnap);
                        if (driverAccount != null && driverAccount.getChapaSubaccountId() != null) {
                            ptx.setChapaSubaccountId(driverAccount.getChapaSubaccountId());
                        }
                        if ("PAID".equalsIgnoreCase(ptx.getStatus())) {
                            ptx.setProviderLegStatus("HELD_ESCROW");
                        }
                        paymentRepo.save(ptx);
                    }
                    liveChatBroker.broadcastDeliveryEvent(dr, principal.uid(), "ASSIGNED");
                });
            }
        }

        AuditLog logEntry = new AuditLog();
        logEntry.setActorUid(principal.uid());
        logEntry.setActorEmail(principal.email());
        logEntry.setAction("DELIVERY_GROUP_CLAIMED");
        logEntry.setEntityType("delivery_group");
        logEntry.setEntityId(updated.getGroupCode());
        logEntry.setDetails(Map.of("groupId", groupId, "stops", stops.size()));
        auditLogRepo.save(logEntry);

        liveChatBroker.broadcastDeliveryGroupEvent(updated, targetUids, principal.uid(), "ASSIGNED");
        return serializeSingleGroup(updated, stops, principal, true);
    }

    @Transactional
    public Map<String, Object> transitionStop(
            UserPrincipal principal,
            Long groupId,
            Long stopId,
            TransitionGroupStopRequest req
    ) {
        DeliveryGroup group = groupRepo.findById(groupId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Delivery group not found."));
        if (!principal.isAdmin() && !principal.uid().equals(group.getDriverUid())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the assigned route partner or admin can update batch stops.");
        }
        DeliveryGroupStop stop = stopRepo.findById(stopId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Route stop not found."));
        if (!Objects.equals(stop.getDeliveryGroupId(), groupId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Stop does not belong to this delivery batch.");
        }

        String targetStatus = req.status().trim().toUpperCase(Locale.ROOT);
        Instant now = Instant.now();

        switch (targetStatus) {
            case "PICKED_UP" -> {
                if (!"PENDING".equalsIgnoreCase(stop.getStopStatus())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Stop is already " + stop.getStopStatus() + ".");
                }
                if (!principal.isAdmin() && stop.getPickupOtp() != null && !stop.getPickupOtp().isBlank()) {
                    String supplied = req.otp() != null ? req.otp().trim() : "";
                    if (!stop.getPickupOtp().equals(supplied)) {
                        throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid 6-digit Sender Pickup OTP for this stop.");
                    }
                }
                stop.setStopStatus("PICKED_UP");
                stop.setPickedUpAt(now);
                stopRepo.save(stop);

                if (stop.getDeliveryRequestId() != null) {
                    deliveryRepo.findById(stop.getDeliveryRequestId()).ifPresent(dr -> {
                        dr.setPickupConfirmedAt(now);
                        dr.setStatus("PICKED_UP");
                        deliveryRepo.save(dr);
                        liveChatBroker.broadcastDeliveryEvent(dr, principal.uid(), "PICKED_UP");
                    });
                }
                if (stop.getOrderId() != null) {
                    orderRepo.findById(stop.getOrderId()).ifPresent(ord -> {
                        if (!"COMPLETED".equalsIgnoreCase(ord.getOrderStatus()) && !"CANCELLED".equalsIgnoreCase(ord.getOrderStatus())) {
                            ord.setOrderStatus("OUT_FOR_DELIVERY");
                            CustomerOrder savedOrd = orderRepo.save(ord);
                            businessRepo.findById(savedOrd.getBusinessId())
                                    .ifPresent(b -> liveChatBroker.broadcastOrderEvent(savedOrd, b, principal.uid(), "OUT_FOR_DELIVERY"));
                        }
                    });
                }
                if ("ASSIGNED".equalsIgnoreCase(group.getStatus()) || "READY_FOR_DISPATCH".equalsIgnoreCase(group.getStatus())) {
                    group.setStatus("IN_TRANSIT");
                }
            }
            case "DELIVERED" -> {
                if (!"PICKED_UP".equalsIgnoreCase(stop.getStopStatus())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Mark stop as PICKED_UP before completing drop-off.");
                }
                if (!principal.isAdmin() && stop.getDeliveryOtp() != null && !stop.getDeliveryOtp().isBlank()) {
                    String supplied = req.otp() != null ? req.otp().trim() : "";
                    if (!stop.getDeliveryOtp().equals(supplied)) {
                        throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid 6-digit Receiver Delivery OTP for this stop.");
                    }
                }
                stop.setStopStatus("DELIVERED");
                stop.setDeliveredAt(now);
                stopRepo.save(stop);

                if (stop.getDeliveryRequestId() != null) {
                    deliveryRepo.findById(stop.getDeliveryRequestId()).ifPresent(dr -> {
                        if (!"RELEASED".equalsIgnoreCase(dr.getEscrowStatus())) {
                            dr.setDeliveredConfirmedAt(now);
                            dr.setEscrowStatus("RELEASED");
                            dr.setStatus("COMPLETED");
                            deliveryRepo.save(dr);
                            String txType = dr.getRequestType() != null ? dr.getRequestType().toUpperCase(Locale.ROOT) : "DELIVERY";
                            for (PaymentTransaction ptx : paymentRepo.findByTransactionTypeAndReferenceIdOrderByCreatedAtDesc(txType, dr.getId())) {
                                if ("PAID".equalsIgnoreCase(ptx.getStatus())) {
                                    boolean chapaSub = "CHAPA".equalsIgnoreCase(ptx.getGateway())
                                            && ptx.getChapaSubaccountId() != null && !ptx.getChapaSubaccountId().isBlank()
                                            && !ptx.getChapaSubaccountId().endsWith("-SANDBOX");
                                    ptx.setProviderLegStatus(chapaSub ? "SETTLED_TO_PROVIDER_ACCOUNT" : "RELEASED_PENDING_PAYOUT");
                                    paymentRepo.save(ptx);
                                }
                            }
                            liveChatBroker.broadcastDeliveryEvent(dr, principal.uid(), "COMPLETED");
                        }
                    });
                }
                if (stop.getOrderId() != null) {
                    orderRepo.findById(stop.getOrderId()).ifPresent(ord -> {
                        if (!"COMPLETED".equalsIgnoreCase(ord.getOrderStatus()) && !"CANCELLED".equalsIgnoreCase(ord.getOrderStatus())) {
                            ord.setOrderStatus("COMPLETED");
                            CustomerOrder savedOrd = orderRepo.save(ord);
                            businessRepo.findById(savedOrd.getBusinessId())
                                    .ifPresent(b -> liveChatBroker.broadcastOrderEvent(savedOrd, b, principal.uid(), "COMPLETED"));
                        }
                    });
                }
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported stop status. Use PICKED_UP or DELIVERED.");
        }

        if (req.driverLat() != null && req.driverLng() != null) {
            group.setDriverLat(req.driverLat());
            group.setDriverLng(req.driverLng());
            group.setDriverLocationUpdatedAt(now);
        }

        List<DeliveryGroupStop> allStops = stopRepo.findByDeliveryGroupIdOrderByStopSequenceAscIdAsc(groupId);
        boolean allFinished = allStops.stream()
                .allMatch(s -> "DELIVERED".equalsIgnoreCase(s.getStopStatus()) || "CANCELLED".equalsIgnoreCase(s.getStopStatus()));
        if (allFinished) {
            group.setStatus("COMPLETED");
            group.setCompletedAt(now);
        } else if ("ASSIGNED".equalsIgnoreCase(group.getStatus())) {
            group.setStatus("IN_TRANSIT");
        }
        DeliveryGroup savedGroup = groupRepo.save(group);

        Set<String> targetUids = new LinkedHashSet<>();
        for (DeliveryGroupStop s : allStops) targetUids.add(s.getCustomerUid());
        liveChatBroker.broadcastDeliveryGroupEvent(savedGroup, targetUids, principal.uid(), "STOP_" + targetStatus);
        return serializeSingleGroup(savedGroup, allStops, principal, true);
    }

    @Transactional
    public void cancelLinkedStopIfUnpicked(Long orderId, Long deliveryRequestId, String actorUid) {
        Optional<DeliveryGroupStop> stopOpt = orderId != null
                ? stopRepo.findByOrderId(orderId)
                : (deliveryRequestId != null ? stopRepo.findByDeliveryRequestId(deliveryRequestId) : Optional.empty());
        if (stopOpt.isEmpty()) return;
        DeliveryGroupStop stop = stopOpt.get();
        if ("DELIVERED".equalsIgnoreCase(stop.getStopStatus()) || "CANCELLED".equalsIgnoreCase(stop.getStopStatus())) {
            return;
        }
        stop.setStopStatus("CANCELLED");
        stopRepo.save(stop);
        groupRepo.findById(stop.getDeliveryGroupId()).ifPresent(group -> {
            GroupPolicyConfig policy = getPolicyConfig();
            recomputeAndSyncGroup(group, policy, "STOP_CANCELLED", actorUid);
        });
    }

    // -------------------------------------------------------------------------
    // Internal Route Optimization, Matching & Fair Fee Allocation
    // -------------------------------------------------------------------------

    private DeliveryGroup createNewGroup(
            String sourceType,
            GroupPolicyConfig policy,
            RoadResolution road,
            Double pLat,
            Double pLng,
            Double dLat,
            Double dLng
    ) {
        DeliveryGroup g = new DeliveryGroup();
        g.setGroupCode("NY-GRP-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT));
        g.setStatus("FORMING");
        g.setSourceType(sourceType);
        g.setRoadName(road.roadName());
        g.setRoadKey(road.normalizedRoadKey());
        g.setZoneName(road.subCity());
        g.setHubLat(pLat != null ? BigDecimal.valueOf(pLat).setScale(6, RoundingMode.HALF_UP) : null);
        g.setHubLng(pLng != null ? BigDecimal.valueOf(pLng).setScale(6, RoundingMode.HALF_UP) : null);
        g.setCentroidLat(dLat != null ? BigDecimal.valueOf(dLat).setScale(6, RoundingMode.HALF_UP) : g.getHubLat());
        g.setCentroidLng(dLng != null ? BigDecimal.valueOf(dLng).setScale(6, RoundingMode.HALF_UP) : g.getHubLng());
        g.setRouteBearingDeg((pLat != null && pLng != null && dLat != null && dLng != null)
                ? computeBearingDeg(pLat, pLng, dLat, dLng) : 0.0);
        g.setFeeSharingRule(policy.feeSharingRule());
        g.setCurrency("ETB");
        g.setMaxCapacity(policy.maxOrdersPerGroup());
        g.setMemberCount(0);
        g.setMaxWaitMinutes(policy.maxWaitMinutes());
        g.setWaitExpiresAt(Instant.now().plus(policy.maxWaitMinutes(), ChronoUnit.MINUTES));
        return groupRepo.save(g);
    }

    private DeliveryGroup findCompatibleFormingGroup(
            GroupPolicyConfig policy,
            String sourceType,
            RoadResolution road,
            Double pLat,
            Double pLng,
            Double dLat,
            Double dLng
    ) {
        Instant now = Instant.now();
        List<DeliveryGroup> candidates = groupRepo.findByStatusOrderByCreatedAtDesc("FORMING");
        DeliveryGroup bestMatch = null;
        double bestScore = Double.MAX_VALUE;

        for (DeliveryGroup candidate : candidates) {
            if (!sourceType.equalsIgnoreCase(candidate.getSourceType())) continue;
            if (candidate.getWaitExpiresAt() == null || !candidate.getWaitExpiresAt().isAfter(now)) continue;
            if (candidate.getMemberCount() >= candidate.getMaxCapacity()) continue;

            boolean sameRoadKey = road.normalizedRoadKey().equalsIgnoreCase(candidate.getRoadKey());
            boolean sameZone = road.subCity() != null && candidate.getZoneName() != null
                    && road.subCity().equalsIgnoreCase(candidate.getZoneName());

            double hubDistKm = (pLat != null && pLng != null && candidate.getHubLat() != null && candidate.getHubLng() != null)
                    ? haversineKm(pLat, pLng, candidate.getHubLat().doubleValue(), candidate.getHubLng().doubleValue())
                    : 0.0;
            double dropDistKm = (dLat != null && dLng != null && candidate.getCentroidLat() != null && candidate.getCentroidLng() != null)
                    ? haversineKm(dLat, dLng, candidate.getCentroidLat().doubleValue(), candidate.getCentroidLng().doubleValue())
                    : 0.0;

            if (hubDistKm > policy.maxGroupingDistanceKm() * 1.2) continue;
            if (dropDistKm > policy.maxGroupingDistanceKm()) continue;

            // Prevent cross-barrier disconnected grouping unless road corridor matches
            if (!sameRoadKey) {
                if (dropDistKm > Math.min(1.6, policy.maxGroupingDistanceKm() * 0.55) && !sameZone) {
                    continue;
                }
                if (pLat != null && pLng != null && dLat != null && dLng != null && candidate.getRouteBearingDeg() != null) {
                    double candBearing = computeBearingDeg(pLat, pLng, dLat, dLng);
                    double diff = angularDiffDeg(candBearing, candidate.getRouteBearingDeg());
                    if (diff > 95.0 && dropDistKm > 0.75) {
                        continue;
                    }
                }
            }

            // Road-network connectivity / detour verification
            List<DeliveryGroupStop> existingStops = stopRepo.findByDeliveryGroupIdOrderByStopSequenceAscIdAsc(candidate.getId());
            if (!passesRoadDetourCheck(policy, candidate, existingStops, dLat, dLng)) {
                continue;
            }

            double score = (sameRoadKey ? 0.0 : 2.5) + dropDistKm + (hubDistKm * 0.4);
            if (score < bestScore) {
                bestScore = score;
                bestMatch = candidate;
            }
        }
        return bestMatch;
    }

    private boolean passesRoadDetourCheck(
            GroupPolicyConfig policy,
            DeliveryGroup group,
            List<DeliveryGroupStop> existingStops,
            Double newDropLat,
            Double newDropLng
    ) {
        if (newDropLat == null || newDropLng == null || group.getHubLat() == null || group.getHubLng() == null) {
            return true;
        }
        List<double[]> waypoints = new ArrayList<>();
        double hLat = group.getHubLat().doubleValue();
        double hLng = group.getHubLng().doubleValue();
        waypoints.add(new double[]{hLat, hLng});

        double sumIndividualKm = haversineKm(hLat, hLng, newDropLat, newDropLng);
        for (DeliveryGroupStop s : existingStops) {
            if ("CANCELLED".equalsIgnoreCase(s.getStopStatus())) continue;
            if (s.getDropoffLat() != null && s.getDropoffLng() != null) {
                double sLat = s.getDropoffLat().doubleValue();
                double sLng = s.getDropoffLng().doubleValue();
                waypoints.add(new double[]{sLat, sLng});
                sumIndividualKm += haversineKm(hLat, hLng, sLat, sLng);
            }
        }
        waypoints.add(new double[]{newDropLat, newDropLng});
        List<double[]> optimized = optimizeWaypointOrder(waypoints);
        RouteComputeResult route = computeRoadRoute(optimized);
        double baseline = Math.max(0.8, sumIndividualKm);
        double detourRatio = route.distanceKm() / baseline;
        return detourRatio <= policy.maxDetourRatio();
    }

    private void recomputeAndSyncGroup(
            DeliveryGroup group,
            GroupPolicyConfig policy,
            String action,
            String actorUid
    ) {
        List<DeliveryGroupStop> allStops = stopRepo.findByDeliveryGroupIdOrderByStopSequenceAscIdAsc(group.getId());
        List<DeliveryGroupStop> activeStops = allStops.stream()
                .filter(s -> !"CANCELLED".equalsIgnoreCase(s.getStopStatus()))
                .toList();

        if (activeStops.isEmpty()) {
            group.setMemberCount(0);
            group.setStatus("CANCELLED");
            group.setCombinedRouteFee(BigDecimal.ZERO);
            group.setTotalSavingsEtb(BigDecimal.ZERO);
            groupRepo.save(group);
            return;
        }

        // Sequence stops efficiently from hub using nearest neighbor + 2-opt
        double startLat = group.getHubLat() != null ? group.getHubLat().doubleValue()
                : (activeStops.get(0).getPickupLat() != null ? activeStops.get(0).getPickupLat().doubleValue() : 9.0108);
        double startLng = group.getHubLng() != null ? group.getHubLng().doubleValue()
                : (activeStops.get(0).getPickupLng() != null ? activeStops.get(0).getPickupLng().doubleValue() : 38.7613);

        List<DeliveryGroupStop> sequenced = sequenceStopsTsp(startLat, startLng, activeStops);
        List<double[]> routeWaypoints = new ArrayList<>();
        routeWaypoints.add(new double[]{startLat, startLng});
        double latSum = 0.0;
        double lngSum = 0.0;
        int coordCount = 0;

        for (int i = 0; i < sequenced.size(); i++) {
            DeliveryGroupStop st = sequenced.get(i);
            st.setStopSequence(i + 1);
            if (st.getDropoffLat() != null && st.getDropoffLng() != null) {
                double dLat = st.getDropoffLat().doubleValue();
                double dLng = st.getDropoffLng().doubleValue();
                routeWaypoints.add(new double[]{dLat, dLng});
                latSum += dLat;
                lngSum += dLng;
                coordCount++;
            }
        }

        RouteComputeResult routeRes = computeRoadRoute(routeWaypoints);
        if (coordCount > 0) {
            group.setCentroidLat(BigDecimal.valueOf(latSum / coordCount).setScale(6, RoundingMode.HALF_UP));
            group.setCentroidLng(BigDecimal.valueOf(lngSum / coordCount).setScale(6, RoundingMode.HALF_UP));
            group.setRouteBearingDeg(computeBearingDeg(startLat, startLng, latSum / coordCount, lngSum / coordCount));
        }

        group.setRoutePolylineJson(routeRes.polyline());
        group.setTotalRouteDistanceKm(BigDecimal.valueOf(routeRes.distanceKm()).setScale(2, RoundingMode.HALF_UP));
        group.setEstimatedRouteMinutes(routeRes.estimatedMinutes());
        group.setMemberCount(sequenced.size());

        BigDecimal origSum = BigDecimal.ZERO;
        double totalWeight = 0.0;
        for (DeliveryGroupStop s : sequenced) {
            origSum = origSum.add(s.getOriginalDeliveryFee());
            totalWeight += Math.max(0.5, s.getIndividualDistanceKm() != null ? s.getIndividualDistanceKm().doubleValue() : 1.0);
        }

        BigDecimal combinedRouteFee = sequenced.size() == 1
                ? sequenced.get(0).getSharedDeliveryFee()
                : computeCombinedBatchFee(policy, origSum, sequenced.size());
        if (combinedRouteFee.compareTo(origSum) > 0) {
            combinedRouteFee = origSum;
        }

        distributeFeesFairly(sequenced, combinedRouteFee, origSum, totalWeight, policy.feeSharingRule());

        BigDecimal actualCollectedSum = BigDecimal.ZERO;
        for (int i = 0; i < sequenced.size(); i++) {
            DeliveryGroupStop s = sequenced.get(i);
            int legEta = (int) Math.max(12, Math.round(((double) (i + 1) / sequenced.size()) * routeRes.estimatedMinutes()));
            s.setEstimatedEtaMinutes(legEta);
            actualCollectedSum = actualCollectedSum.add(s.getSharedDeliveryFee());
            stopRepo.save(s);
            syncLinkedRecordEconomics(s, group, policy);
        }

        group.setCombinedRouteFee(combinedRouteFee);
        group.setOriginalCombinedFee(origSum.setScale(2, RoundingMode.HALF_UP));
        group.setTotalSavingsEtb(origSum.subtract(actualCollectedSum).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));

        if ("FORMING".equalsIgnoreCase(group.getStatus()) && sequenced.size() >= group.getMaxCapacity()) {
            group.setStatus("READY_FOR_DISPATCH");
            group.setDispatchedAt(Instant.now());
            action = "READY_FOR_DISPATCH";
        }
        DeliveryGroup savedGroup = groupRepo.save(group);

        Set<String> targetUids = new LinkedHashSet<>();
        for (DeliveryGroupStop s : sequenced) targetUids.add(s.getCustomerUid());
        liveChatBroker.broadcastDeliveryGroupEvent(savedGroup, targetUids, actorUid, action);
    }

    private void distributeFeesFairly(
            List<DeliveryGroupStop> stops,
            BigDecimal combinedFee,
            BigDecimal origSum,
            double totalWeight,
            String rule
    ) {
        int n = stops.size();
        if (n == 1) {
            DeliveryGroupStop only = stops.get(0);
            only.setSharedDeliveryFee(combinedFee.setScale(2, RoundingMode.HALF_UP));
            only.setSavingsEtb(only.getOriginalDeliveryFee().subtract(only.getSharedDeliveryFee()).max(BigDecimal.ZERO));
            return;
        }

        BigDecimal[] rawShares = new BigDecimal[n];
        BigDecimal allocated = BigDecimal.ZERO;
        BigDecimal basePart = combinedFee.multiply(new BigDecimal("0.40"))
                .divide(BigDecimal.valueOf(n), 2, RoundingMode.HALF_UP);
        BigDecimal marginalPool = combinedFee.subtract(basePart.multiply(BigDecimal.valueOf(n))).max(BigDecimal.ZERO);

        for (int i = 0; i < n; i++) {
            DeliveryGroupStop s = stops.get(i);
            BigDecimal share;
            double dist = Math.max(0.5, s.getIndividualDistanceKm() != null ? s.getIndividualDistanceKm().doubleValue() : 1.0);
            if ("DISTANCE_WEIGHTED".equalsIgnoreCase(rule)) {
                double weightRatio = totalWeight > 0 ? (dist / totalWeight) : (1.0 / n);
                share = combinedFee.multiply(BigDecimal.valueOf(weightRatio)).setScale(2, RoundingMode.HALF_UP);
            } else if ("BASE_PLUS_MARGINAL".equalsIgnoreCase(rule)) {
                double weightRatio = totalWeight > 0 ? (dist / totalWeight) : (1.0 / n);
                share = basePart.add(marginalPool.multiply(BigDecimal.valueOf(weightRatio))).setScale(2, RoundingMode.HALF_UP);
            } else {
                share = combinedFee.divide(BigDecimal.valueOf(n), 2, RoundingMode.HALF_UP);
            }
            if (share.compareTo(s.getOriginalDeliveryFee()) > 0 && origSum.compareTo(combinedFee) >= 0) {
                share = s.getOriginalDeliveryFee();
            }
            rawShares[i] = share;
            allocated = allocated.add(share);
        }

        BigDecimal diff = combinedFee.subtract(allocated);
        if (diff.compareTo(BigDecimal.ZERO) > 0) {
            // Guarantees sum(sharedDeliveryFee) >= combinedRouteFee
            rawShares[0] = rawShares[0].add(diff);
        }

        for (int i = 0; i < n; i++) {
            DeliveryGroupStop s = stops.get(i);
            BigDecimal previousShare = s.getSharedDeliveryFee();
            BigDecimal nextShare = rawShares[i].setScale(2, RoundingMode.HALF_UP);
            if (previousShare != null && previousShare.compareTo(nextShare) > 0 && isStopAlreadyPaid(s)) {
                BigDecimal extraSavings = previousShare.subtract(nextShare);
                s.setRefundCreditEtb(s.getRefundCreditEtb().add(extraSavings).setScale(2, RoundingMode.HALF_UP));
                s.setSavingsEtb(s.getOriginalDeliveryFee().subtract(nextShare).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
            } else {
                s.setSharedDeliveryFee(nextShare);
                s.setSavingsEtb(s.getOriginalDeliveryFee().subtract(nextShare).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
            }
        }
    }

    private boolean isStopAlreadyPaid(DeliveryGroupStop s) {
        if (s.getOrderId() != null) {
            return orderRepo.findById(s.getOrderId())
                    .map(o -> "SUCCESSFUL".equalsIgnoreCase(o.getPaymentStatus()))
                    .orElse(false);
        }
        if (s.getDeliveryRequestId() != null) {
            return deliveryRepo.findById(s.getDeliveryRequestId())
                    .map(d -> "HELD_IN_ESCROW".equalsIgnoreCase(d.getEscrowStatus()) || "RELEASED".equalsIgnoreCase(d.getEscrowStatus()))
                    .orElse(false);
        }
        return false;
    }

    private void syncLinkedRecordEconomics(DeliveryGroupStop stop, DeliveryGroup group, GroupPolicyConfig policy) {
        if (stop.getOrderId() != null) {
            orderRepo.findById(stop.getOrderId()).ifPresent(order -> {
                boolean alreadyPaid = "SUCCESSFUL".equalsIgnoreCase(order.getPaymentStatus());
                order.setDeliveryMode("GROUP");
                order.setDeliveryGroupId(group.getId());
                order.setOriginalDeliveryFee(stop.getOriginalDeliveryFee());
                order.setRoadName(stop.getRoadName());
                order.setNormalizedRoadKey(stop.getNormalizedRoadKey());
                order.setStopSequence(stop.getStopSequence());
                order.setGroupWaitExpiresAt(group.getWaitExpiresAt());
                order.setDeliverySavings(stop.getSavingsEtb());
                if (!alreadyPaid) {
                    order.setSharedDeliveryFee(stop.getSharedDeliveryFee());
                    order.setDeliveryFee(stop.getSharedDeliveryFee());
                    BigDecimal newTotal = order.getSubtotal().add(stop.getSharedDeliveryFee()).add(order.getTaxAmount())
                            .setScale(2, RoundingMode.HALF_UP);
                    order.setTotalAmount(newTotal);
                    commissionRepo.findByTransactionRef(order.getOrderNumber()).ifPresent(cr -> {
                        cr.setGrossAmount(newTotal);
                        cr.setProviderAmount(newTotal.subtract(cr.getCommissionAmount()).setScale(2, RoundingMode.HALF_UP));
                        commissionRepo.save(cr);
                    });
                } else {
                    order.setSharedDeliveryFee(stop.getSharedDeliveryFee());
                }
                orderRepo.save(order);
            });
        }
        if (stop.getDeliveryRequestId() != null) {
            deliveryRepo.findById(stop.getDeliveryRequestId()).ifPresent(dr -> {
                dr.setDeliveryMode("GROUP");
                dr.setDeliveryGroupId(group.getId());
                dr.setOriginalDeliveryFee(stop.getOriginalDeliveryFee());
                dr.setSharedDeliveryFee(stop.getSharedDeliveryFee());
                dr.setDeliverySavings(stop.getSavingsEtb());
                dr.setRoadName(stop.getRoadName());
                dr.setNormalizedRoadKey(stop.getNormalizedRoadKey());
                dr.setStopSequence(stop.getStopSequence());
                dr.setGroupWaitExpiresAt(group.getWaitExpiresAt());
                deliveryRepo.save(dr);
            });
        }
    }

    private BigDecimal computeCombinedBatchFee(GroupPolicyConfig policy, BigDecimal origSum, int memberCount) {
        if (memberCount <= 1) {
            double r = Math.max(0.68, Math.min(0.88, policy.routeDiscountFactor() + 0.08));
            return origSum.multiply(BigDecimal.valueOf(r)).setScale(2, RoundingMode.HALF_UP);
        }
        double scale = Math.max(0.42, policy.routeDiscountFactor() - ((memberCount - 2) * 0.05));
        BigDecimal combined = origSum.multiply(BigDecimal.valueOf(scale)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal floorPerTrip = BigDecimal.valueOf(80L + (memberCount * 22L)).setScale(2, RoundingMode.HALF_UP);
        return combined.max(floorPerTrip.min(origSum));
    }

    private BigDecimal computeProjectedMemberShare(
            GroupPolicyConfig policy,
            BigDecimal combinedBatchFee,
            BigDecimal candidateOrigFee,
            double candidateDistKm,
            List<DeliveryGroupStop> existingStops,
            int totalMembers
    ) {
        if ("EQUAL_SPLIT".equalsIgnoreCase(policy.feeSharingRule())) {
            BigDecimal eq = combinedBatchFee.divide(BigDecimal.valueOf(totalMembers), 2, RoundingMode.HALF_UP);
            return eq.min(candidateOrigFee);
        }
        double totalWeight = Math.max(0.5, candidateDistKm);
        for (DeliveryGroupStop s : existingStops) {
            totalWeight += Math.max(0.5, s.getIndividualDistanceKm() != null ? s.getIndividualDistanceKm().doubleValue() : 1.0);
        }
        double ratio = Math.max(0.5, candidateDistKm) / totalWeight;
        if ("BASE_PLUS_MARGINAL".equalsIgnoreCase(policy.feeSharingRule())) {
            BigDecimal base = combinedBatchFee.multiply(new BigDecimal("0.40")).divide(BigDecimal.valueOf(totalMembers), 2, RoundingMode.HALF_UP);
            BigDecimal marginal = combinedBatchFee.multiply(new BigDecimal("0.60")).multiply(BigDecimal.valueOf(ratio)).setScale(2, RoundingMode.HALF_UP);
            return base.add(marginal).min(candidateOrigFee);
        }
        return combinedBatchFee.multiply(BigDecimal.valueOf(ratio)).setScale(2, RoundingMode.HALF_UP).min(candidateOrigFee);
    }

    private BigDecimal computeStandardFee(
            String sourceType,
            double distKm,
            String vehicleType,
            String urgency,
            BigDecimal overrideFee
    ) {
        if (overrideFee != null && overrideFee.compareTo(BigDecimal.ZERO) > 0) {
            return overrideFee.setScale(2, RoundingMode.HALF_UP);
        }
        Map<String, Object> pricing = settingRepo.findBySettingKey("pricing_policy")
                .map(PlatformSetting::getSettingValue)
                .orElse(Map.of());
        double baseFee = toDouble(pricing.get("deliveryBaseFee"), 80.0);
        double perKm = toDouble(pricing.get("deliveryPerKmRate"), 25.0);
        double taxRate = toDouble(pricing.get("taxRatePercent"), 15.0);

        if ("DISPATCH_BATCH".equalsIgnoreCase(sourceType)) {
            double expressMult = "EXPRESS".equalsIgnoreCase(urgency) ? toDouble(pricing.get("expressMultiplier"), 1.4) : 1.0;
            String veh = vehicleType != null ? vehicleType.toUpperCase(Locale.ROOT) : "MOTORCYCLE";
            double vehMult = switch (veh) {
                case "TRUCK" -> 2.2;
                case "VAN" -> 1.6;
                case "CAR" -> 1.25;
                default -> 1.0;
            };
            long distPart = Math.round(distKm * perKm * vehMult);
            long urgPart = "EXPRESS".equalsIgnoreCase(urgency) ? Math.round((baseFee + distPart) * (expressMult - 1.0)) : 0L;
            BigDecimal taxable = BigDecimal.valueOf(Math.round(baseFee) + distPart + urgPart);
            BigDecimal vat = taxable.multiply(BigDecimal.valueOf(taxRate / 100.0)).setScale(2, RoundingMode.HALF_UP);
            return taxable.add(vat).setScale(2, RoundingMode.HALF_UP);
        }
        return BigDecimal.valueOf(Math.round(baseFee + (distKm * perKm))).setScale(2, RoundingMode.HALF_UP);
    }

    public RoadResolution resolveRoadCorridor(
            String explicitRoadName,
            String addressText,
            String subCityHint,
            Double lat,
            Double lng
    ) {
        String roadName = explicitRoadName != null ? explicitRoadName.trim() : "";
        String subCity = subCityHint != null ? subCityHint.trim() : "";

        if (roadName.isBlank() && addressText != null && !addressText.isBlank()) {
            Matcher m = ROAD_PATTERN.matcher(addressText);
            if (m.find()) {
                roadName = m.group(1).trim();
            }
        }

        if ((roadName.isBlank() || subCity.isBlank()) && lat != null && lng != null) {
            RoadResolution geo = reverseGeocodeRoad(lat, lng);
            if (geo != null) {
                if (roadName.isBlank() && geo.roadName() != null && !geo.roadName().isBlank()) {
                    roadName = geo.roadName();
                }
                if (subCity.isBlank() && geo.subCity() != null && !geo.subCity().isBlank()) {
                    subCity = geo.subCity();
                }
            }
        }

        if (roadName.isBlank() && lat != null && lng != null) {
            KnownLocation nearest = findNearestKnownLocation(lat, lng, 1.5);
            if (nearest != null) {
                roadName = nearest.getName() + " Corridor";
                if (subCity.isBlank()) subCity = nearest.getSubCity();
            }
        }

        if (roadName.isBlank() && addressText != null && !addressText.isBlank()) {
            String firstSeg = addressText.split("[,|]")[0].trim();
            if (!firstSeg.isBlank()) {
                roadName = firstSeg.length() > 48 ? firstSeg.substring(0, 48).trim() : firstSeg;
            }
        }

        if (roadName.isBlank()) {
            roadName = subCity.isBlank() ? "Local Corridor Route" : (subCity + " Corridor");
        }
        if (subCity.isBlank()) {
            subCity = "Addis Ababa";
        }
        String normKey = normalizeRoadKey(roadName, subCity);
        return new RoadResolution(roadName, normKey, subCity);
    }

    private RoadResolution reverseGeocodeRoad(double lat, double lng) {
        String cacheKey = String.format(Locale.US, "%.4f,%.4f", lat, lng);
        RoadResolution cached = reverseGeocodeCache.get(cacheKey);
        if (cached != null) return cached;
        try {
            String url = String.format(
                    Locale.US,
                    "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=%.6f&lon=%.6f&zoom=18&addressdetails=1",
                    lat, lng
            );
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(3))
                    .header("User-Agent", "NearestYou-GroupDelivery/1.0")
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300 && response.body() != null) {
                JsonNode root = objectMapper.readTree(response.body());
                JsonNode addr = root.path("address");
                String road = textOrEmpty(addr, "road", "pedestrian", "cycleway", "residential", "neighbourhood");
                String subCity = textOrEmpty(addr, "suburb", "city_district", "borough", "quarter", "city");
                RoadResolution res = new RoadResolution(road, normalizeRoadKey(road, subCity), subCity);
                reverseGeocodeCache.put(cacheKey, res);
                return res;
            }
        } catch (Exception ex) {
            log.debug("Nominatim reverse road lookup skipped: {}", ex.getMessage());
        }
        return null;
    }

    private RouteComputeResult computeRoadRoute(List<double[]> orderedWaypoints) {
        if (orderedWaypoints.size() < 2) {
            List<List<Double>> single = new ArrayList<>();
            for (double[] wp : orderedWaypoints) single.add(List.of(round6(wp[0]), round6(wp[1])));
            return new RouteComputeResult(1.0, 20, single);
        }
        try {
            StringBuilder coords = new StringBuilder();
            for (int i = 0; i < orderedWaypoints.size(); i++) {
                if (i > 0) coords.append(";");
                double[] wp = orderedWaypoints.get(i);
                coords.append(String.format(Locale.US, "%.6f,%.6f", wp[1], wp[0]));
            }
            // Fixed OSRM public driving endpoint (SSRF safe)
            String url = "https://router.project-osrm.org/route/v1/driving/"
                    + URLEncoder.encode(coords.toString(), StandardCharsets.UTF_8).replace("%3B", ";").replace("%2C", ",")
                    + "?overview=simplified&geometries=geojson";
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(3))
                    .header("User-Agent", "NearestYou-GroupDelivery/1.0")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body() != null) {
                JsonNode root = objectMapper.readTree(resp.body());
                JsonNode routes = root.path("routes");
                if (routes.isArray() && !routes.isEmpty()) {
                    JsonNode first = routes.get(0);
                    double distKm = Math.max(0.3, first.path("distance").asDouble(1000.0) / 1000.0);
                    int mins = Math.max(10, (int) Math.round(first.path("duration").asDouble(1200.0) / 60.0) + (orderedWaypoints.size() * 4));
                    List<List<Double>> poly = new ArrayList<>();
                    JsonNode coordsNode = first.path("geometry").path("coordinates");
                    if (coordsNode.isArray()) {
                        for (JsonNode pt : coordsNode) {
                            if (pt.isArray() && pt.size() >= 2) {
                                poly.add(List.of(round6(pt.get(1).asDouble()), round6(pt.get(0).asDouble())));
                            }
                        }
                    }
                    if (!poly.isEmpty()) {
                        return new RouteComputeResult(round2(distKm), mins, poly);
                    }
                }
            }
        } catch (Exception ex) {
            log.debug("OSRM route optimization fallback: {}", ex.getMessage());
        }

        double totalKm = 0.0;
        List<List<Double>> fallbackPoly = new ArrayList<>();
        for (int i = 0; i < orderedWaypoints.size(); i++) {
            double[] pt = orderedWaypoints.get(i);
            fallbackPoly.add(List.of(round6(pt[0]), round6(pt[1])));
            if (i > 0) {
                double[] prev = orderedWaypoints.get(i - 1);
                totalKm += haversineKm(prev[0], prev[1], pt[0], pt[1]) * 1.18;
            }
        }
        totalKm = Math.max(0.5, totalKm);
        return new RouteComputeResult(round2(totalKm), estimateMinutesFromDistance(totalKm, true) + (orderedWaypoints.size() * 3), fallbackPoly);
    }

    private List<DeliveryGroupStop> sequenceStopsTsp(double startLat, double startLng, List<DeliveryGroupStop> stops) {
        if (stops.size() <= 1) return new ArrayList<>(stops);
        List<DeliveryGroupStop> remaining = new ArrayList<>(stops);
        List<DeliveryGroupStop> ordered = new ArrayList<>();
        double curLat = startLat;
        double curLng = startLng;

        while (!remaining.isEmpty()) {
            int bestIdx = 0;
            double bestDist = Double.MAX_VALUE;
            for (int i = 0; i < remaining.size(); i++) {
                DeliveryGroupStop s = remaining.get(i);
                double sLat = s.getDropoffLat() != null ? s.getDropoffLat().doubleValue() : curLat;
                double sLng = s.getDropoffLng() != null ? s.getDropoffLng().doubleValue() : curLng;
                double d = haversineKm(curLat, curLng, sLat, sLng);
                if (d < bestDist) {
                    bestDist = d;
                    bestIdx = i;
                }
            }
            DeliveryGroupStop picked = remaining.remove(bestIdx);
            ordered.add(picked);
            if (picked.getDropoffLat() != null && picked.getDropoffLng() != null) {
                curLat = picked.getDropoffLat().doubleValue();
                curLng = picked.getDropoffLng().doubleValue();
            }
        }

        // 2-opt local improvement
        boolean improved = true;
        int guard = 0;
        while (improved && guard++ < 25) {
            improved = false;
            for (int i = 0; i < ordered.size() - 1; i++) {
                for (int j = i + 1; j < ordered.size(); j++) {
                    double before = routeLengthWithHub(startLat, startLng, ordered);
                    Collections.reverse(ordered.subList(i, j + 1));
                    double after = routeLengthWithHub(startLat, startLng, ordered);
                    if (after + 0.01 < before) {
                        improved = true;
                    } else {
                        Collections.reverse(ordered.subList(i, j + 1));
                    }
                }
            }
        }
        return ordered;
    }

    private List<double[]> optimizeWaypointOrder(List<double[]> raw) {
        if (raw.size() <= 2) return raw;
        double[] hub = raw.get(0);
        List<double[]> rest = new ArrayList<>(raw.subList(1, raw.size()));
        List<double[]> out = new ArrayList<>();
        out.add(hub);
        double cLat = hub[0], cLng = hub[1];
        while (!rest.isEmpty()) {
            int best = 0;
            double bestD = Double.MAX_VALUE;
            for (int i = 0; i < rest.size(); i++) {
                double d = haversineKm(cLat, cLng, rest.get(i)[0], rest.get(i)[1]);
                if (d < bestD) { bestD = d; best = i; }
            }
            double[] p = rest.remove(best);
            out.add(p);
            cLat = p[0]; cLng = p[1];
        }
        return out;
    }

    private double routeLengthWithHub(double hubLat, double hubLng, List<DeliveryGroupStop> list) {
        double total = 0.0;
        double pLat = hubLat, pLng = hubLng;
        for (DeliveryGroupStop s : list) {
            if (s.getDropoffLat() != null && s.getDropoffLng() != null) {
                double nLat = s.getDropoffLat().doubleValue();
                double nLng = s.getDropoffLng().doubleValue();
                total += haversineKm(pLat, pLng, nLat, nLng);
                pLat = nLat;
                pLng = nLng;
            }
        }
        return total;
    }

    private List<Map<String, Object>> serializeGroupsWithStops(
            List<DeliveryGroup> groups,
            UserPrincipal viewer,
            boolean includeOtpForPartnerOrAdmin
    ) {
        if (groups.isEmpty()) return List.of();
        List<Long> ids = groups.stream().map(DeliveryGroup::getId).toList();
        Map<Long, List<DeliveryGroupStop>> stopsByGroup = new HashMap<>();
        for (DeliveryGroupStop s : stopRepo.findByDeliveryGroupIdInOrderByDeliveryGroupIdAscStopSequenceAscIdAsc(ids)) {
            stopsByGroup.computeIfAbsent(s.getDeliveryGroupId(), k -> new ArrayList<>()).add(s);
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (DeliveryGroup g : groups) {
            out.add(serializeSingleGroup(g, stopsByGroup.getOrDefault(g.getId(), List.of()), viewer, includeOtpForPartnerOrAdmin));
        }
        return out;
    }

    private Map<String, Object> serializeSingleGroup(
            DeliveryGroup g,
            List<DeliveryGroupStop> stops,
            UserPrincipal viewer,
            boolean partnerOrAdminView
    ) {
        boolean isAdmin = viewer != null && viewer.isAdmin();
        boolean isAssignedDriver = viewer != null && viewer.uid().equals(g.getDriverUid());

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", g.getId());
        m.put("groupCode", g.getGroupCode());
        m.put("status", g.getStatus());
        m.put("sourceType", g.getSourceType());
        m.put("roadKey", g.getRoadKey());
        m.put("roadName", g.getRoadName());
        m.put("zoneName", g.getZoneName());
        m.put("hubLat", g.getHubLat());
        m.put("hubLng", g.getHubLng());
        m.put("centroidLat", g.getCentroidLat());
        m.put("centroidLng", g.getCentroidLng());
        m.put("routePolyline", g.getRoutePolylineJson() != null ? g.getRoutePolylineJson() : List.of());
        m.put("totalRouteDistanceKm", g.getTotalRouteDistanceKm());
        m.put("estimatedRouteMinutes", g.getEstimatedRouteMinutes());
        m.put("combinedRouteFee", g.getCombinedRouteFee());
        m.put("originalCombinedFee", g.getOriginalCombinedFee());
        m.put("totalSavingsEtb", g.getTotalSavingsEtb());
        m.put("feeSharingRule", g.getFeeSharingRule());
        m.put("currency", g.getCurrency());
        m.put("maxCapacity", g.getMaxCapacity());
        m.put("memberCount", g.getMemberCount());
        m.put("maxWaitMinutes", g.getMaxWaitMinutes());
        m.put("waitExpiresAt", g.getWaitExpiresAt());
        m.put("dispatchedAt", g.getDispatchedAt());
        m.put("driverUid", g.getDriverUid());
        m.put("driverName", g.getDriverName());
        m.put("driverLat", g.getDriverLat());
        m.put("driverLng", g.getDriverLng());
        m.put("assignedAt", g.getAssignedAt());
        m.put("completedAt", g.getCompletedAt());
        m.put("createdAt", g.getCreatedAt());

        List<Map<String, Object>> stopDtos = new ArrayList<>();
        for (DeliveryGroupStop s : stops) {
            boolean isOwner = viewer != null && viewer.uid().equals(s.getCustomerUid());
            Map<String, Object> sm = new LinkedHashMap<>();
            sm.put("id", s.getId());
            sm.put("deliveryGroupId", s.getDeliveryGroupId());
            sm.put("orderId", s.getOrderId());
            sm.put("deliveryRequestId", s.getDeliveryRequestId());
            sm.put("orderNumberOrCode", s.getOrderNumberOrCode());
            sm.put("customerUid", s.getCustomerUid());
            sm.put("customerName", s.getCustomerName());
            sm.put("businessId", s.getBusinessId());
            sm.put("pickupLabel", s.getPickupLabel());
            sm.put("pickupLat", s.getPickupLat());
            sm.put("pickupLng", s.getPickupLng());
            sm.put("dropoffLabel", s.getDropoffLabel());
            sm.put("dropoffLat", s.getDropoffLat());
            sm.put("dropoffLng", s.getDropoffLng());
            sm.put("roadName", s.getRoadName());
            sm.put("subCity", s.getSubCity());
            sm.put("stopSequence", s.getStopSequence());
            sm.put("stopType", s.getStopType());
            sm.put("individualDistanceKm", s.getIndividualDistanceKm());
            sm.put("originalDeliveryFee", s.getOriginalDeliveryFee());
            sm.put("sharedDeliveryFee", s.getSharedDeliveryFee());
            sm.put("savingsEtb", s.getSavingsEtb());
            sm.put("refundCreditEtb", s.getRefundCreditEtb());
            sm.put("estimatedEtaMinutes", s.getEstimatedEtaMinutes());
            sm.put("stopStatus", s.getStopStatus());
            sm.put("requiresPickupOtp", s.getPickupOtp() != null && !s.getPickupOtp().isBlank());
            sm.put("requiresDeliveryOtp", s.getDeliveryOtp() != null && !s.getDeliveryOtp().isBlank());
            sm.put("pickupOtp", (isOwner || isAdmin) ? s.getPickupOtp() : null);
            sm.put("deliveryOtp", (isOwner || isAdmin) ? s.getDeliveryOtp() : null);
            sm.put("pickedUpAt", s.getPickedUpAt());
            sm.put("deliveredAt", s.getDeliveredAt());
            sm.put("canPartnerAdvance", isAdmin || isAssignedDriver);
            stopDtos.add(sm);
        }
        m.put("stops", stopDtos);
        return m;
    }

    private KnownLocation findNearestKnownLocation(double lat, double lng, double maxKm) {
        KnownLocation best = null;
        double bestDist = maxKm;
        for (KnownLocation kl : knownLocationRepo.findByActiveTrueOrderByCityAscSubCityAscNameAsc()) {
            if (kl.getLatitude() == null || kl.getLongitude() == null) continue;
            double d = haversineKm(lat, lng, kl.getLatitude().doubleValue(), kl.getLongitude().doubleValue());
            if (d <= bestDist) {
                bestDist = d;
                best = kl;
            }
        }
        return best;
    }

    private boolean isZoneAndRoadEligible(GroupPolicyConfig policy, RoadResolution road) {
        if (!policy.eligibleZones().isEmpty()) {
            String zone = road.subCity() != null ? road.subCity().toLowerCase(Locale.ROOT) : "";
            boolean zoneMatch = policy.eligibleZones().stream()
                    .anyMatch(z -> !z.isBlank() && zone.contains(z.trim().toLowerCase(Locale.ROOT)));
            if (!zoneMatch) return false;
        }
        if (!policy.eligibleRoads().isEmpty()) {
            String rd = road.roadName().toLowerCase(Locale.ROOT);
            boolean roadMatch = policy.eligibleRoads().stream()
                    .anyMatch(r -> !r.isBlank() && (rd.contains(r.trim().toLowerCase(Locale.ROOT))
                            || road.normalizedRoadKey().contains(normalizeRoadKey(r, ""))));
            return roadMatch;
        }
        return true;
    }

    private String normalizeRoadKey(String roadName, String subCity) {
        String raw = (roadName != null ? roadName : "").toLowerCase(Locale.ROOT)
                .replaceAll("\\brd\\b", "road")
                .replaceAll("\\bst\\b", "street")
                .replaceAll("\\bave\\b", "avenue")
                .replaceAll("\\bblvd\\b", "boulevard")
                .replaceAll("[^a-z0-9]+", "_")
                .replaceAll("^_+|_+$", "");
        if (raw.isBlank()) {
            String zone = (subCity != null ? subCity : "corridor").toLowerCase(Locale.ROOT)
                    .replaceAll("[^a-z0-9]+", "_")
                    .replaceAll("^_+|_+$", "");
            return zone.isBlank() ? "local_corridor" : zone;
        }
        return raw;
    }

    private int estimateMinutesFromDistance(double distKm, boolean grouped) {
        int driveMins = Math.max(12, (int) Math.round(distKm * 4.2) + 12);
        return grouped ? driveMins + 6 : driveMins;
    }

    private double computeBearingDeg(double lat1, double lng1, double lat2, double lng2) {
        double phi1 = Math.toRadians(lat1);
        double phi2 = Math.toRadians(lat2);
        double dLambda = Math.toRadians(lng2 - lng1);
        double y = Math.sin(dLambda) * Math.cos(phi2);
        double x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
        return (Math.toDegrees(Math.atan2(y, x)) + 360.0) % 360.0;
    }

    private double angularDiffDeg(double a, double b) {
        double d = Math.abs(a - b) % 360.0;
        return d > 180.0 ? 360.0 - d : d;
    }

    private double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    private String textOrEmpty(JsonNode node, String... keys) {
        if (node == null || node.isMissingNode()) return "";
        for (String key : keys) {
            String val = node.path(key).asText("");
            if (val != null && !val.isBlank()) return val.trim();
        }
        return "";
    }

    private List<String> toStringList(Object val) {
        if (val instanceof Collection<?> col) {
            List<String> out = new ArrayList<>();
            for (Object o : col) {
                if (o != null && !String.valueOf(o).isBlank()) out.add(String.valueOf(o).trim());
            }
            return out;
        }
        return List.of();
    }

    private List<String> sanitizeList(List<String> raw) {
        List<String> out = new ArrayList<>();
        for (String item : raw) {
            if (item != null && !item.isBlank()) out.add(item.trim());
        }
        return out;
    }

    private double clamp(double val, double min, double max) {
        return Math.max(min, Math.min(max, val));
    }

    private double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private double round6(double v) {
        return Math.round(v * 1_000_000.0) / 1_000_000.0;
    }

    private double toDouble(Object val, double fallback) {
        if (val instanceof Number n) return n.doubleValue();
        if (val instanceof String s) {
            try { return Double.parseDouble(s.trim()); } catch (NumberFormatException ignored) {}
        }
        return fallback;
    }

    private int toInt(Object val, int fallback) {
        if (val instanceof Number n) return n.intValue();
        if (val instanceof String s) {
            try { return Integer.parseInt(s.trim()); } catch (NumberFormatException ignored) {}
        }
        return fallback;
    }
}
