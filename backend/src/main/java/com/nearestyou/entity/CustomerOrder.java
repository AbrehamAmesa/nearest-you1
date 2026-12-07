package com.nearestyou.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@Entity
@Table(name = "orders", indexes = {
    @Index(name = "idx_orders_customer", columnList = "customer_uid"),
    @Index(name = "idx_orders_business", columnList = "business_id")
})
public class CustomerOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_number", nullable = false, unique = true)
    private String orderNumber;

    @Column(name = "customer_uid", nullable = false)
    private String customerUid;

    @Column(name = "customer_name", nullable = false)
    private String customerName;

    @Column(name = "business_id", nullable = false)
    private Long businessId;

    @Column(name = "order_type", nullable = false)
    private String orderType;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "items_snapshot", columnDefinition = "jsonb", nullable = false)
    private List<Map<String, Object>> itemsSnapshot;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal;

    @Column(name = "delivery_fee", nullable = false, precision = 12, scale = 2)
    private BigDecimal deliveryFee;

    @Column(name = "tax_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal taxAmount;

    @Column(name = "discount_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal discountAmount = BigDecimal.ZERO;

    @Column(name = "total_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;

    @Column(nullable = false)
    private String currency = "ETB";

    @Column(name = "fulfillment_type", nullable = false)
    private String fulfillmentType = "DELIVERY";

    @Column(name = "delivery_address", nullable = false, columnDefinition = "text")
    private String deliveryAddress;

    @Column(name = "payment_method", nullable = false)
    private String paymentMethod;

    @Column(name = "payment_status", nullable = false)
    private String paymentStatus = "SUCCESSFUL";

    @Column(name = "order_status", nullable = false)
    private String orderStatus = "REQUESTED";

    @Column(name = "immediate_acceptance", nullable = false)
    private boolean immediateAcceptance = false;

    @Column(name = "estimated_ready_minutes")
    private Integer estimatedReadyMinutes;

    @Column(name = "estimated_delivery_minutes")
    private Integer estimatedDeliveryMinutes;

    @Column(name = "estimated_ready_at")
    private Instant estimatedReadyAt;

    @Column(name = "estimated_delivery_at")
    private Instant estimatedDeliveryAt;

    @Column(name = "accepted_at")
    private Instant acceptedAt;

    @Column(name = "rejection_reason", columnDefinition = "text")
    private String rejectionReason;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "return_policy_snapshot", columnDefinition = "jsonb")
    private Map<String, Object> returnPolicySnapshot;

    @Column(name = "delivery_mode")
    private String deliveryMode = "STANDARD";

    @Column(name = "delivery_group_id")
    private Long deliveryGroupId;

    @Column(name = "original_delivery_fee", precision = 12, scale = 2)
    private BigDecimal originalDeliveryFee;

    @Column(name = "shared_delivery_fee", precision = 12, scale = 2)
    private BigDecimal sharedDeliveryFee;

    @Column(name = "delivery_savings", precision = 12, scale = 2)
    private BigDecimal deliverySavings = BigDecimal.ZERO;

    @Column(name = "road_name")
    private String roadName;

    @Column(name = "normalized_road_key")
    private String normalizedRoadKey;

    @Column(name = "stop_sequence")
    private Integer stopSequence;

    @Column(name = "group_wait_expires_at")
    private Instant groupWaitExpiresAt;

    @Column(name = "delivery_lat", precision = 10, scale = 6)
    private BigDecimal deliveryLat;

    @Column(name = "delivery_lng", precision = 10, scale = 6)
    private BigDecimal deliveryLng;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @PrePersist
    @PreUpdate
    public void ensureDefaults() {
        if (this.deliveryMode == null || this.deliveryMode.isBlank()) {
            this.deliveryMode = "STANDARD";
        }
        if (this.deliverySavings == null) {
            this.deliverySavings = BigDecimal.ZERO;
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getOrderNumber() { return orderNumber; }
    public void setOrderNumber(String orderNumber) { this.orderNumber = orderNumber; }

    public String getCustomerUid() { return customerUid; }
    public void setCustomerUid(String customerUid) { this.customerUid = customerUid; }

    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }

    public Long getBusinessId() { return businessId; }
    public void setBusinessId(Long businessId) { this.businessId = businessId; }

    public String getOrderType() { return orderType; }
    public void setOrderType(String orderType) { this.orderType = orderType; }

    public List<Map<String, Object>> getItemsSnapshot() { return itemsSnapshot; }
    public void setItemsSnapshot(List<Map<String, Object>> itemsSnapshot) { this.itemsSnapshot = itemsSnapshot; }

    public BigDecimal getSubtotal() { return subtotal; }
    public void setSubtotal(BigDecimal subtotal) { this.subtotal = subtotal; }

    public BigDecimal getDeliveryFee() { return deliveryFee; }
    public void setDeliveryFee(BigDecimal deliveryFee) { this.deliveryFee = deliveryFee; }

    public BigDecimal getTaxAmount() { return taxAmount; }
    public void setTaxAmount(BigDecimal taxAmount) { this.taxAmount = taxAmount; }

    public BigDecimal getDiscountAmount() { return discountAmount; }
    public void setDiscountAmount(BigDecimal discountAmount) { this.discountAmount = discountAmount; }

    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal totalAmount) { this.totalAmount = totalAmount; }

    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }

    public String getFulfillmentType() { return fulfillmentType; }
    public void setFulfillmentType(String fulfillmentType) { this.fulfillmentType = fulfillmentType; }

    public String getDeliveryAddress() { return deliveryAddress; }
    public void setDeliveryAddress(String deliveryAddress) { this.deliveryAddress = deliveryAddress; }

    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }

    public String getPaymentStatus() { return paymentStatus; }
    public void setPaymentStatus(String paymentStatus) { this.paymentStatus = paymentStatus; }

    public String getOrderStatus() { return orderStatus; }
    public void setOrderStatus(String orderStatus) { this.orderStatus = orderStatus; }

    public boolean isImmediateAcceptance() { return immediateAcceptance; }
    public void setImmediateAcceptance(boolean immediateAcceptance) { this.immediateAcceptance = immediateAcceptance; }

    public Integer getEstimatedReadyMinutes() { return estimatedReadyMinutes; }
    public void setEstimatedReadyMinutes(Integer estimatedReadyMinutes) { this.estimatedReadyMinutes = estimatedReadyMinutes; }

    public Integer getEstimatedDeliveryMinutes() { return estimatedDeliveryMinutes; }
    public void setEstimatedDeliveryMinutes(Integer estimatedDeliveryMinutes) { this.estimatedDeliveryMinutes = estimatedDeliveryMinutes; }

    public Instant getEstimatedReadyAt() { return estimatedReadyAt; }
    public void setEstimatedReadyAt(Instant estimatedReadyAt) { this.estimatedReadyAt = estimatedReadyAt; }

    public Instant getEstimatedDeliveryAt() { return estimatedDeliveryAt; }
    public void setEstimatedDeliveryAt(Instant estimatedDeliveryAt) { this.estimatedDeliveryAt = estimatedDeliveryAt; }

    public Instant getAcceptedAt() { return acceptedAt; }
    public void setAcceptedAt(Instant acceptedAt) { this.acceptedAt = acceptedAt; }

    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }

    public Map<String, Object> getReturnPolicySnapshot() { return returnPolicySnapshot; }
    public void setReturnPolicySnapshot(Map<String, Object> returnPolicySnapshot) { this.returnPolicySnapshot = returnPolicySnapshot; }

    public String getDeliveryMode() {
        return (deliveryMode != null && !deliveryMode.isBlank()) ? deliveryMode : "STANDARD";
    }
    public void setDeliveryMode(String deliveryMode) {
        this.deliveryMode = (deliveryMode != null && !deliveryMode.isBlank()) ? deliveryMode : "STANDARD";
    }

    public Long getDeliveryGroupId() { return deliveryGroupId; }
    public void setDeliveryGroupId(Long deliveryGroupId) { this.deliveryGroupId = deliveryGroupId; }

    public BigDecimal getOriginalDeliveryFee() { return originalDeliveryFee; }
    public void setOriginalDeliveryFee(BigDecimal originalDeliveryFee) { this.originalDeliveryFee = originalDeliveryFee; }

    public BigDecimal getSharedDeliveryFee() { return sharedDeliveryFee; }
    public void setSharedDeliveryFee(BigDecimal sharedDeliveryFee) { this.sharedDeliveryFee = sharedDeliveryFee; }

    public BigDecimal getDeliverySavings() {
        return deliverySavings != null ? deliverySavings : BigDecimal.ZERO;
    }
    public void setDeliverySavings(BigDecimal deliverySavings) {
        this.deliverySavings = deliverySavings != null ? deliverySavings : BigDecimal.ZERO;
    }

    public String getRoadName() { return roadName; }
    public void setRoadName(String roadName) { this.roadName = roadName; }

    public String getNormalizedRoadKey() { return normalizedRoadKey; }
    public void setNormalizedRoadKey(String normalizedRoadKey) { this.normalizedRoadKey = normalizedRoadKey; }

    public Integer getStopSequence() { return stopSequence; }
    public void setStopSequence(Integer stopSequence) { this.stopSequence = stopSequence; }

    public Instant getGroupWaitExpiresAt() { return groupWaitExpiresAt; }
    public void setGroupWaitExpiresAt(Instant groupWaitExpiresAt) { this.groupWaitExpiresAt = groupWaitExpiresAt; }

    public BigDecimal getDeliveryLat() { return deliveryLat; }
    public void setDeliveryLat(BigDecimal deliveryLat) { this.deliveryLat = deliveryLat; }

    public BigDecimal getDeliveryLng() { return deliveryLng; }
    public void setDeliveryLng(BigDecimal deliveryLng) { this.deliveryLng = deliveryLng; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
