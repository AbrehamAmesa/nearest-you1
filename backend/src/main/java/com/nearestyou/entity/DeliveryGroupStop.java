package com.nearestyou.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "delivery_group_stops", indexes = {
    @Index(name = "idx_dgs_group", columnList = "delivery_group_id"),
    @Index(name = "idx_dgs_order", columnList = "order_id"),
    @Index(name = "idx_dgs_delivery", columnList = "delivery_request_id"),
    @Index(name = "idx_dgs_customer", columnList = "customer_uid")
})
public class DeliveryGroupStop {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "delivery_group_id", nullable = false)
    private Long deliveryGroupId;

    @Column(name = "order_id")
    private Long orderId;

    @Column(name = "delivery_request_id")
    private Long deliveryRequestId;

    @Column(name = "order_number_or_code", nullable = false)
    private String orderNumberOrCode;

    @Column(name = "customer_uid", nullable = false)
    private String customerUid;

    @Column(name = "customer_name", nullable = false)
    private String customerName;

    @Column(name = "business_id")
    private Long businessId;

    @Column(name = "pickup_label", nullable = false, columnDefinition = "text")
    private String pickupLabel;

    @Column(name = "pickup_lat", precision = 10, scale = 6)
    private BigDecimal pickupLat;

    @Column(name = "pickup_lng", precision = 10, scale = 6)
    private BigDecimal pickupLng;

    @Column(name = "dropoff_label", nullable = false, columnDefinition = "text")
    private String dropoffLabel;

    @Column(name = "dropoff_lat", precision = 10, scale = 6)
    private BigDecimal dropoffLat;

    @Column(name = "dropoff_lng", precision = 10, scale = 6)
    private BigDecimal dropoffLng;

    @Column(name = "road_name", nullable = false)
    private String roadName;

    @Column(name = "normalized_road_key", nullable = false)
    private String normalizedRoadKey;

    @Column(name = "sub_city")
    private String subCity;

    @Column(name = "stop_sequence", nullable = false)
    private Integer stopSequence = 1;

    @Column(name = "stop_type", nullable = false)
    private String stopType = "DROPOFF";

    @Column(name = "individual_distance_km", nullable = false, precision = 8, scale = 2)
    private BigDecimal individualDistanceKm = BigDecimal.ONE;

    @Column(name = "original_delivery_fee", nullable = false, precision = 12, scale = 2)
    private BigDecimal originalDeliveryFee = BigDecimal.ZERO;

    @Column(name = "shared_delivery_fee", nullable = false, precision = 12, scale = 2)
    private BigDecimal sharedDeliveryFee = BigDecimal.ZERO;

    @Column(name = "savings_etb", nullable = false, precision = 12, scale = 2)
    private BigDecimal savingsEtb = BigDecimal.ZERO;

    @Column(name = "refund_credit_etb", nullable = false, precision = 12, scale = 2)
    private BigDecimal refundCreditEtb = BigDecimal.ZERO;

    @Column(name = "estimated_eta_minutes", nullable = false)
    private Integer estimatedEtaMinutes = 35;

    /**
     * PENDING, PICKED_UP, DELIVERED, CANCELLED
     */
    @Column(name = "stop_status", nullable = false)
    private String stopStatus = "PENDING";

    @Column(name = "pickup_otp")
    private String pickupOtp;

    @Column(name = "delivery_otp")
    private String deliveryOtp;

    @Column(name = "picked_up_at")
    private Instant pickedUpAt;

    @Column(name = "delivered_at")
    private Instant deliveredAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getDeliveryGroupId() { return deliveryGroupId; }
    public void setDeliveryGroupId(Long deliveryGroupId) { this.deliveryGroupId = deliveryGroupId; }

    public Long getOrderId() { return orderId; }
    public void setOrderId(Long orderId) { this.orderId = orderId; }

    public Long getDeliveryRequestId() { return deliveryRequestId; }
    public void setDeliveryRequestId(Long deliveryRequestId) { this.deliveryRequestId = deliveryRequestId; }

    public String getOrderNumberOrCode() { return orderNumberOrCode; }
    public void setOrderNumberOrCode(String orderNumberOrCode) { this.orderNumberOrCode = orderNumberOrCode; }

    public String getCustomerUid() { return customerUid; }
    public void setCustomerUid(String customerUid) { this.customerUid = customerUid; }

    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }

    public Long getBusinessId() { return businessId; }
    public void setBusinessId(Long businessId) { this.businessId = businessId; }

    public String getPickupLabel() { return pickupLabel; }
    public void setPickupLabel(String pickupLabel) { this.pickupLabel = pickupLabel; }

    public BigDecimal getPickupLat() { return pickupLat; }
    public void setPickupLat(BigDecimal pickupLat) { this.pickupLat = pickupLat; }

    public BigDecimal getPickupLng() { return pickupLng; }
    public void setPickupLng(BigDecimal pickupLng) { this.pickupLng = pickupLng; }

    public String getDropoffLabel() { return dropoffLabel; }
    public void setDropoffLabel(String dropoffLabel) { this.dropoffLabel = dropoffLabel; }

    public BigDecimal getDropoffLat() { return dropoffLat; }
    public void setDropoffLat(BigDecimal dropoffLat) { this.dropoffLat = dropoffLat; }

    public BigDecimal getDropoffLng() { return dropoffLng; }
    public void setDropoffLng(BigDecimal dropoffLng) { this.dropoffLng = dropoffLng; }

    public String getRoadName() { return roadName; }
    public void setRoadName(String roadName) { this.roadName = roadName; }

    public String getNormalizedRoadKey() { return normalizedRoadKey; }
    public void setNormalizedRoadKey(String normalizedRoadKey) { this.normalizedRoadKey = normalizedRoadKey; }

    public String getSubCity() { return subCity; }
    public void setSubCity(String subCity) { this.subCity = subCity; }

    public Integer getStopSequence() { return stopSequence; }
    public void setStopSequence(Integer stopSequence) { this.stopSequence = stopSequence; }

    public String getStopType() { return stopType; }
    public void setStopType(String stopType) { this.stopType = stopType; }

    public BigDecimal getIndividualDistanceKm() { return individualDistanceKm; }
    public void setIndividualDistanceKm(BigDecimal individualDistanceKm) { this.individualDistanceKm = individualDistanceKm; }

    public BigDecimal getOriginalDeliveryFee() { return originalDeliveryFee; }
    public void setOriginalDeliveryFee(BigDecimal originalDeliveryFee) { this.originalDeliveryFee = originalDeliveryFee; }

    public BigDecimal getSharedDeliveryFee() { return sharedDeliveryFee; }
    public void setSharedDeliveryFee(BigDecimal sharedDeliveryFee) { this.sharedDeliveryFee = sharedDeliveryFee; }

    public BigDecimal getSavingsEtb() { return savingsEtb; }
    public void setSavingsEtb(BigDecimal savingsEtb) { this.savingsEtb = savingsEtb; }

    public BigDecimal getRefundCreditEtb() { return refundCreditEtb; }
    public void setRefundCreditEtb(BigDecimal refundCreditEtb) { this.refundCreditEtb = refundCreditEtb; }

    public Integer getEstimatedEtaMinutes() { return estimatedEtaMinutes; }
    public void setEstimatedEtaMinutes(Integer estimatedEtaMinutes) { this.estimatedEtaMinutes = estimatedEtaMinutes; }

    public String getStopStatus() { return stopStatus; }
    public void setStopStatus(String stopStatus) { this.stopStatus = stopStatus; }

    public String getPickupOtp() { return pickupOtp; }
    public void setPickupOtp(String pickupOtp) { this.pickupOtp = pickupOtp; }

    public String getDeliveryOtp() { return deliveryOtp; }
    public void setDeliveryOtp(String deliveryOtp) { this.deliveryOtp = deliveryOtp; }

    public Instant getPickedUpAt() { return pickedUpAt; }
    public void setPickedUpAt(Instant pickedUpAt) { this.pickedUpAt = pickedUpAt; }

    public Instant getDeliveredAt() { return deliveredAt; }
    public void setDeliveredAt(Instant deliveredAt) { this.deliveredAt = deliveredAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
