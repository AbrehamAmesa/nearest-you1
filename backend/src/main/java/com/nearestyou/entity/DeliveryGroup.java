package com.nearestyou.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "delivery_groups", indexes = {
    @Index(name = "idx_dg_status", columnList = "status"),
    @Index(name = "idx_dg_road_key", columnList = "road_key"),
    @Index(name = "idx_dg_driver", columnList = "driver_uid"),
    @Index(name = "idx_dg_wait_exp", columnList = "wait_expires_at")
})
public class DeliveryGroup {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "group_code", nullable = false, unique = true)
    private String groupCode;

    /**
     * FORMING, READY_FOR_DISPATCH, ASSIGNED, IN_TRANSIT, COMPLETED, CANCELLED
     */
    @Column(nullable = false)
    private String status = "FORMING";

    /**
     * ORDER_BATCH or DISPATCH_BATCH
     */
    @Column(name = "source_type", nullable = false)
    private String sourceType = "ORDER_BATCH";

    @Column(name = "road_key", nullable = false)
    private String roadKey;

    @Column(name = "road_name", nullable = false)
    private String roadName;

    @Column(name = "zone_name")
    private String zoneName;

    @Column(name = "hub_lat", precision = 10, scale = 6)
    private BigDecimal hubLat;

    @Column(name = "hub_lng", precision = 10, scale = 6)
    private BigDecimal hubLng;

    @Column(name = "centroid_lat", precision = 10, scale = 6)
    private BigDecimal centroidLat;

    @Column(name = "centroid_lng", precision = 10, scale = 6)
    private BigDecimal centroidLng;

    @Column(name = "route_bearing_deg")
    private Double routeBearingDeg;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "route_polyline_json", columnDefinition = "jsonb")
    private List<List<Double>> routePolylineJson = new ArrayList<>();

    @Column(name = "total_route_distance_km", nullable = false, precision = 8, scale = 2)
    private BigDecimal totalRouteDistanceKm = BigDecimal.ZERO;

    @Column(name = "estimated_route_minutes", nullable = false)
    private Integer estimatedRouteMinutes = 35;

    @Column(name = "combined_route_fee", nullable = false, precision = 12, scale = 2)
    private BigDecimal combinedRouteFee = BigDecimal.ZERO;

    @Column(name = "original_combined_fee", nullable = false, precision = 12, scale = 2)
    private BigDecimal originalCombinedFee = BigDecimal.ZERO;

    @Column(name = "total_savings_etb", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalSavingsEtb = BigDecimal.ZERO;

    @Column(name = "fee_sharing_rule", nullable = false)
    private String feeSharingRule = "EQUAL_SPLIT";

    @Column(name = "currency", nullable = false)
    private String currency = "ETB";

    @Column(name = "max_capacity", nullable = false)
    private Integer maxCapacity = 5;

    @Column(name = "member_count", nullable = false)
    private Integer memberCount = 0;

    @Column(name = "max_wait_minutes", nullable = false)
    private Integer maxWaitMinutes = 12;

    @Column(name = "wait_expires_at", nullable = false)
    private Instant waitExpiresAt;

    @Column(name = "dispatched_at")
    private Instant dispatchedAt;

    @Column(name = "driver_uid")
    private String driverUid;

    @Column(name = "driver_name")
    private String driverName;

    @Column(name = "driver_lat", precision = 10, scale = 6)
    private BigDecimal driverLat;

    @Column(name = "driver_lng", precision = 10, scale = 6)
    private BigDecimal driverLng;

    @Column(name = "driver_location_updated_at")
    private Instant driverLocationUpdatedAt;

    @Column(name = "assigned_at")
    private Instant assignedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Version
    private Long version;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getGroupCode() { return groupCode; }
    public void setGroupCode(String groupCode) { this.groupCode = groupCode; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getSourceType() { return sourceType; }
    public void setSourceType(String sourceType) { this.sourceType = sourceType; }

    public String getRoadKey() { return roadKey; }
    public void setRoadKey(String roadKey) { this.roadKey = roadKey; }

    public String getRoadName() { return roadName; }
    public void setRoadName(String roadName) { this.roadName = roadName; }

    public String getZoneName() { return zoneName; }
    public void setZoneName(String zoneName) { this.zoneName = zoneName; }

    public BigDecimal getHubLat() { return hubLat; }
    public void setHubLat(BigDecimal hubLat) { this.hubLat = hubLat; }

    public BigDecimal getHubLng() { return hubLng; }
    public void setHubLng(BigDecimal hubLng) { this.hubLng = hubLng; }

    public BigDecimal getCentroidLat() { return centroidLat; }
    public void setCentroidLat(BigDecimal centroidLat) { this.centroidLat = centroidLat; }

    public BigDecimal getCentroidLng() { return centroidLng; }
    public void setCentroidLng(BigDecimal centroidLng) { this.centroidLng = centroidLng; }

    public Double getRouteBearingDeg() { return routeBearingDeg; }
    public void setRouteBearingDeg(Double routeBearingDeg) { this.routeBearingDeg = routeBearingDeg; }

    public List<List<Double>> getRoutePolylineJson() { return routePolylineJson; }
    public void setRoutePolylineJson(List<List<Double>> routePolylineJson) { this.routePolylineJson = routePolylineJson; }

    public BigDecimal getTotalRouteDistanceKm() { return totalRouteDistanceKm; }
    public void setTotalRouteDistanceKm(BigDecimal totalRouteDistanceKm) { this.totalRouteDistanceKm = totalRouteDistanceKm; }

    public Integer getEstimatedRouteMinutes() { return estimatedRouteMinutes; }
    public void setEstimatedRouteMinutes(Integer estimatedRouteMinutes) { this.estimatedRouteMinutes = estimatedRouteMinutes; }

    public BigDecimal getCombinedRouteFee() { return combinedRouteFee; }
    public void setCombinedRouteFee(BigDecimal combinedRouteFee) { this.combinedRouteFee = combinedRouteFee; }

    public BigDecimal getOriginalCombinedFee() { return originalCombinedFee; }
    public void setOriginalCombinedFee(BigDecimal originalCombinedFee) { this.originalCombinedFee = originalCombinedFee; }

    public BigDecimal getTotalSavingsEtb() { return totalSavingsEtb; }
    public void setTotalSavingsEtb(BigDecimal totalSavingsEtb) { this.totalSavingsEtb = totalSavingsEtb; }

    public String getFeeSharingRule() { return feeSharingRule; }
    public void setFeeSharingRule(String feeSharingRule) { this.feeSharingRule = feeSharingRule; }

    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }

    public Integer getMaxCapacity() { return maxCapacity; }
    public void setMaxCapacity(Integer maxCapacity) { this.maxCapacity = maxCapacity; }

    public Integer getMemberCount() { return memberCount; }
    public void setMemberCount(Integer memberCount) { this.memberCount = memberCount; }

    public Integer getMaxWaitMinutes() { return maxWaitMinutes; }
    public void setMaxWaitMinutes(Integer maxWaitMinutes) { this.maxWaitMinutes = maxWaitMinutes; }

    public Instant getWaitExpiresAt() { return waitExpiresAt; }
    public void setWaitExpiresAt(Instant waitExpiresAt) { this.waitExpiresAt = waitExpiresAt; }

    public Instant getDispatchedAt() { return dispatchedAt; }
    public void setDispatchedAt(Instant dispatchedAt) { this.dispatchedAt = dispatchedAt; }

    public String getDriverUid() { return driverUid; }
    public void setDriverUid(String driverUid) { this.driverUid = driverUid; }

    public String getDriverName() { return driverName; }
    public void setDriverName(String driverName) { this.driverName = driverName; }

    public BigDecimal getDriverLat() { return driverLat; }
    public void setDriverLat(BigDecimal driverLat) { this.driverLat = driverLat; }

    public BigDecimal getDriverLng() { return driverLng; }
    public void setDriverLng(BigDecimal driverLng) { this.driverLng = driverLng; }

    public Instant getDriverLocationUpdatedAt() { return driverLocationUpdatedAt; }
    public void setDriverLocationUpdatedAt(Instant driverLocationUpdatedAt) { this.driverLocationUpdatedAt = driverLocationUpdatedAt; }

    public Instant getAssignedAt() { return assignedAt; }
    public void setAssignedAt(Instant assignedAt) { this.assignedAt = assignedAt; }

    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
}
