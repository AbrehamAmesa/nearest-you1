package com.nearestyou.controller;

import com.nearestyou.dto.NearestYouDtos.*;
import com.nearestyou.entity.Booking;
import com.nearestyou.entity.CustomerOrder;
import com.nearestyou.entity.DeliveryRequest;
import com.nearestyou.security.UserPrincipal;
import com.nearestyou.service.DeliveryDispatchService;
import com.nearestyou.service.GroupDeliveryService;
import com.nearestyou.service.OrderAndBookingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class CommerceAndDispatchController {

    private final OrderAndBookingService orderAndBookingService;
    private final DeliveryDispatchService deliveryDispatchService;
    private final GroupDeliveryService groupDeliveryService;

    public CommerceAndDispatchController(
            OrderAndBookingService orderAndBookingService,
            DeliveryDispatchService deliveryDispatchService,
            GroupDeliveryService groupDeliveryService
    ) {
        this.orderAndBookingService = orderAndBookingService;
        this.deliveryDispatchService = deliveryDispatchService;
        this.groupDeliveryService = groupDeliveryService;
    }

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createOrders(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateOrdersRequest req
    ) {
        List<CustomerOrder> orders = orderAndBookingService.createGroupedOrders(principal, req);
        return Map.of("orders", orders);
    }

    @PostMapping("/orders/{id}/status")
    public CustomerOrder updateOrderStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpdateOrderStatusRequest req
    ) {
        return orderAndBookingService.updateOrderStatus(principal, id, req);
    }

    @PostMapping("/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    public Booking createBooking(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateBookingRequest req
    ) {
        return orderAndBookingService.createBooking(principal, req);
    }

    @PostMapping("/bookings/{id}/status")
    public Booking updateBookingStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody UpdateBookingStatusRequest req
    ) {
        return orderAndBookingService.updateBookingStatus(principal, id, req);
    }

    @GetMapping("/deliveries")
    public Map<String, Object> getDeliveries(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng
    ) {
        return deliveryDispatchService.getScopedDeliveries(principal, lat, lng);
    }

    @GetMapping("/deliveries/track/{trackingCode}")
    public Map<String, Object> trackDeliveryLive(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String trackingCode,
            @RequestParam(required = false) String receiverPhone
    ) {
        return deliveryDispatchService.getDeliveryLiveTracking(trackingCode, principal, receiverPhone);
    }

    @PostMapping("/deliveries/{id}/driver-location")
    public Map<String, Object> updateDriverLocation(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpdateDriverLocationRequest req
    ) {
        return deliveryDispatchService.updateDriverLocation(principal, id, req.latitude(), req.longitude());
    }

    @PostMapping("/deliveries")
    @ResponseStatus(HttpStatus.CREATED)
    public DeliveryRequest createDelivery(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateDeliveryRequest req
    ) {
        return deliveryDispatchService.createDelivery(principal, req);
    }

    @PostMapping("/deliveries/{id}/transition")
    public Map<String, Object> transitionDelivery(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody TransitionDeliveryRequest req
    ) {
        return deliveryDispatchService.transitionDelivery(principal, id, req.status(), req.otp(), req.driverLat(), req.driverLng());
    }

    @PostMapping({"/deliveries/{id}/dispute", "/deliveries/{id}/conflict"})
    public Map<String, Object> disputeDelivery(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody DisputeDeliveryRequest req
    ) {
        return deliveryDispatchService.disputeDelivery(principal, id, req.reason(), req.category());
    }

    @PostMapping("/deliveries/{id}/conflict-statement")
    public Map<String, Object> submitConflictStatement(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody ConflictStatementRequest req
    ) {
        return deliveryDispatchService.submitConflictStatement(principal, id, req.statement());
    }

    @GetMapping("/delivery-groups/policy")
    public Map<String, Object> getGroupDeliveryPolicy() {
        return groupDeliveryService.getPublicPolicyMap();
    }

    @PostMapping("/delivery-groups/quote")
    public Map<String, Object> quoteGroupDelivery(@RequestBody GroupDeliveryQuoteRequest req) {
        return groupDeliveryService.quoteGroupDelivery(req);
    }

    @GetMapping("/delivery-groups/mine")
    public Map<String, Object> getMyDeliveryGroups(@AuthenticationPrincipal UserPrincipal principal) {
        return groupDeliveryService.getMyGroupDeliveries(principal);
    }

    @GetMapping("/delivery-groups/partner-queue")
    public Map<String, Object> getPartnerDeliveryGroups(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng
    ) {
        return groupDeliveryService.getPartnerQueue(principal, lat, lng);
    }

    @PostMapping("/delivery-groups/{id}/claim")
    public Map<String, Object> claimDeliveryGroup(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody(required = false) ClaimGroupRequest req
    ) {
        return groupDeliveryService.claimGroup(principal, id, req);
    }

    @PostMapping("/delivery-groups/{id}/stops/{stopId}/transition")
    public Map<String, Object> transitionDeliveryGroupStop(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @PathVariable Long stopId,
            @Valid @RequestBody TransitionGroupStopRequest req
    ) {
        return groupDeliveryService.transitionStop(principal, id, stopId, req);
    }
}
