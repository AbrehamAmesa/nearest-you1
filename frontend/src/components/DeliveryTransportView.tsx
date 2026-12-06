import { catalogApi, commerceApi, groupDeliveryApi } from '../api/index.ts';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  MessageSquareWarning,
  Navigation,
  Package,
  Radio,
  Receipt,
  Route,
  ShieldCheck,
  Truck,
  Users,
} from 'lucide-react';
import type {
  DeliveryGroupRecord,
  DeliveryPaymentSummary,
  DeliveryRecord,
  GroupDeliveryPolicy,
  GroupDeliveryQuote,
  KnownLocationRecord,
  PaymentInitTarget,
  PlatformPolicy,
} from '../types/nearestyou.ts';
import { ADDIS_SUB_CITIES, formatEtb } from '../utils/geo.ts';
import { TRANSLATIONS, type AppLanguage } from '../utils/i18n.ts';
import { useAuth } from '../context/AuthContext.tsx';
import {
  DeliveryRoutePickerMap,
  type SelectedPlacePoint,
} from './DeliveryRoutePickerMap.tsx';
import { PaymentDetailsModal, type PaymentReferenceLookup } from './PaymentDetailsModal.tsx';
import { GroupedRouteMap, LiveDriverTrackerMap } from './ServiceMap.tsx';

interface DeliveryTransportViewProps {
  policy: PlatformPolicy;
  groupDeliveryPolicy?: GroupDeliveryPolicy;
  knownLocations?: KnownLocationRecord[];
  language: AppLanguage;
  requestedMode?: 'CUSTOMER' | 'TRACK' | 'PARTNER';
  navSignal?: number;
  paymentRefreshSignal?: number;
  onNotify: (msg: string) => void;
  onOpenPayment?: (target: PaymentInitTarget) => void;
}

const CONFLICT_CATEGORIES = [
  { id: 'PARCEL_MISSING_OR_STOLEN', label: 'Parcel Missing / Suspected Theft' },
  { id: 'DAMAGED_GOODS', label: 'Damaged or Tampered Package' },
  { id: 'HANDOVER_OTP_REFUSAL', label: 'Receiver/Sender OTP Handover Refusal' },
  { id: 'NO_SHOW_OR_DELAY', label: 'Severe Delay or No-Show' },
  { id: 'FARE_OR_ROUTE_DISPUTE', label: 'Route Deviation / Fare Dispute' },
];

export const DeliveryTransportView: React.FC<DeliveryTransportViewProps> = ({
  policy,
  groupDeliveryPolicy,
  knownLocations: propKnownLocations,
  language,
  requestedMode,
  navSignal = 0,
  paymentRefreshSignal = 0,
  onNotify,
  onOpenPayment,
}) => {
  const t = TRANSLATIONS[language].delivery;
  const { firebaseUser, dbUser, isAdmin, hasRole, openAuthModal, authFetch } = useAuth();
  const [fetchedKnownLocations, setFetchedKnownLocations] = useState<KnownLocationRecord[]>([]);

  useEffect(() => {
    if (propKnownLocations && propKnownLocations.length > 0) return;
    let active = true;
    catalogApi
      .getLocations()
      .then((res) => {
        if (!active) return;
        setFetchedKnownLocations(Array.isArray(res.data) ? (res.data as KnownLocationRecord[]) : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [propKnownLocations]);

  const resolvedKnownLocations = useMemo(
    () =>
      propKnownLocations && propKnownLocations.length > 0
        ? propKnownLocations
        : fetchedKnownLocations,
    [propKnownLocations, fetchedKnownLocations]
  );

  const groupedKnownLocations = useMemo(() => {
    const groups = new Map<string, KnownLocationRecord[]>();
    for (const kl of resolvedKnownLocations) {
      const groupKey = kl.subCity && kl.subCity !== 'Center' ? `${kl.city} · ${kl.subCity}` : kl.city;
      const list = groups.get(groupKey);
      if (list) list.push(kl);
      else groups.set(groupKey, [kl]);
    }
    return Array.from(groups.entries());
  }, [resolvedKnownLocations]);

  const [mode, setMode] = useState<'CUSTOMER' | 'TRACK' | 'PARTNER'>('CUSTOMER');
  const [requestType, setRequestType] = useState<'DELIVERY' | 'RIDE'>('DELIVERY');

  const [activePinMode, setActivePinMode] = useState<'PICKUP' | 'DESTINATION'>('PICKUP');
  const [pickup, setPickup] = useState<SelectedPlacePoint | null>(null);
  const [destination, setDestination] = useState<SelectedPlacePoint | null>(null);
  const [distanceKm, setDistanceKm] = useState<number>(4.5);
  const [durationMin, setDurationMin] = useState<number | null>(null);
  const [routeSource, setRouteSource] = useState<'OSRM' | 'HAVERSINE' | null>(null);

  const [details, setDetails] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [declaredValue, setDeclaredValue] = useState<string>('0');

  const [vehicleType, setVehicleType] = useState<'MOTORCYCLE' | 'CAR' | 'VAN' | 'TRUCK'>(
    'MOTORCYCLE'
  );
  const [urgency, setUrgency] = useState<'STANDARD' | 'EXPRESS'>('STANDARD');
  const [deliveryMode, setDeliveryMode] = useState<'STANDARD' | 'GROUP'>('STANDARD');
  const [groupQuote, setGroupQuote] = useState<GroupDeliveryQuote | null>(null);
  const [quotingGroup, setQuotingGroup] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CHAPA' | 'PAYO' | 'TELEBIRR' | 'CBE_BIRR' | 'CASH'>('CHAPA');
  const [submitting, setSubmitting] = useState(false);

  const isVerifiedPartner =
    isAdmin ||
    hasRole('DELIVERY_PARTNER') ||
    dbUser?.providerVerificationStatus === 'VERIFIED';

  // Partner GPS + Nearest Matching Radius
  const [partnerAvailable, setPartnerAvailable] = useState(true);
  const [driverGps, setDriverGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatusText, setGpsStatusText] = useState<string>('Detecting GPS...');
  const [matchRadiusKm, setMatchRadiusKm] = useState<number>(policy.deliveryMatchRadiusKm || 5);
  const [queue, setQueue] = useState<DeliveryRecord[]>([]);
  const [groupQueue, setGroupQueue] = useState<DeliveryGroupRecord[]>([]);
  const [expandedGroupMapId, setExpandedGroupMapId] = useState<number | null>(null);
  const [claimingGroupId, setClaimingGroupId] = useState<number | null>(null);
  const [stopOtpInputs, setStopOtpInputs] = useState<Record<number, string>>({});
  const [busyStopKey, setBusyStopKey] = useState<string | null>(null);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [busyTransitionKey, setBusyTransitionKey] = useState<string | null>(null);
  const [broadcastingGpsId, setBroadcastingGpsId] = useState<number | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<number, string>>({});

  // Live Driver Tracker Tab State (Sender & Receiver)
  const [trackCodeInput, setTrackCodeInput] = useState('');
  const [trackPhoneInput, setTrackPhoneInput] = useState('');
  const [activeTrackQuery, setActiveTrackQuery] = useState<{
    code: string;
    phone: string;
  } | null>(null);
  const [trackedDelivery, setTrackedDelivery] = useState<
    (Partial<DeliveryRecord> & { viewerRole?: string }) | null
  >(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [loadingTrack, setLoadingTrack] = useState(false);

  // Structured Conflict & Counter-Statement Modals
  const [conflictTarget, setConflictTarget] = useState<DeliveryRecord | null>(null);
  const [conflictCategory, setConflictCategory] = useState<string>('HANDOVER_OTP_REFUSAL');
  const [conflictReason, setConflictReason] = useState('');
  const [submittingConflict, setSubmittingConflict] = useState(false);
  const [counterTarget, setCounterTarget] = useState<DeliveryRecord | null>(null);
  const [counterText, setCounterText] = useState('');
  const [submittingCounter, setSubmittingCounter] = useState(false);
  const [paymentDetailsModal, setPaymentDetailsModal] = useState<{
    deliverySummary?: DeliveryPaymentSummary | null;
    lookup?: PaymentReferenceLookup | null;
    viewerRole?: 'RECEIVER' | 'PAYER' | 'PARCEL_RECEIVER' | 'ADMIN';
  } | null>(null);

  useEffect(() => {
    if (navSignal > 0 && requestedMode) {
      setMode(requestedMode);
    }
  }, [navSignal, requestedMode]);

  const driverGpsRef = useRef(driverGps);
  driverGpsRef.current = driverGps;

  // Acquire partner GPS coordinates automatically when entering PARTNER tab
  const refreshPartnerGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setDriverGps({ lat: ADDIS_SUB_CITIES[0].lat, lng: ADDIS_SUB_CITIES[0].lng });
      setGpsStatusText('Using Addis fallback center (manual hub selector available)');
      return;
    }
    setLocatingGps(true);
    setGpsStatusText('Acquiring live GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setDriverGps({ lat, lng });
        setGpsStatusText(`Live GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        setLocatingGps(false);
      },
      () => {
        setDriverGps((prev) =>
          prev || { lat: ADDIS_SUB_CITIES[0].lat, lng: ADDIS_SUB_CITIES[0].lng }
        );
        setGpsStatusText('GPS permission blocked; select hub or tap Allow Location');
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  }, []);

  useEffect(() => {
    if (mode === 'PARTNER' && !driverGps) {
      refreshPartnerGps();
    }
  }, [mode, driverGps, refreshPartnerGps]);

  const loadQueue = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingQueue(true);
    try {
      const coords = driverGpsRef.current;
      const params = new URLSearchParams();
      if (coords) {
        params.set('lat', String(coords.lat));
        params.set('lng', String(coords.lng));
      }
      const qs = params.toString();
      const [deliveriesResult, groupsResult] = await Promise.allSettled([
        authFetch(`/api/v1/deliveries${qs ? `?${qs}` : ''}`),
        groupDeliveryApi.getPartnerQueue(coords ? { lat: coords.lat, lng: coords.lng } : undefined),
      ]);
      if (deliveriesResult.status === 'fulfilled' && deliveriesResult.value.ok) {
        const data = await deliveriesResult.value.json();
        setQueue(data.deliveries || []);
        if (data.matchRadiusKm) {
          setMatchRadiusKm(Number(data.matchRadiusKm));
        }
        if (!coords && data.driverLat && data.driverLng) {
          setDriverGps({ lat: Number(data.driverLat), lng: Number(data.driverLng) });
        }
      }
      if (groupsResult.status === 'fulfilled') {
        const grpData = groupsResult.value.data;
        setGroupQueue(Array.isArray(grpData?.groups) ? grpData.groups : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingQueue(false);
    }
  }, [firebaseUser, authFetch]);

  useEffect(() => {
    if (firebaseUser) {
      loadQueue();
    }
  }, [firebaseUser, driverGps?.lat, driverGps?.lng, loadQueue, paymentRefreshSignal]);

  // Real-time driver location auto-broadcast while Partner is online with active ASSIGNED/PICKED_UP trips
  const activeAssignedDeliveries = useMemo(() => {
    if (!dbUser) return [];
    return queue.filter(
      (d) =>
        d.driverUid === dbUser.uid &&
        (d.status === 'ASSIGNED' || d.status === 'PICKED_UP')
    );
  }, [queue, dbUser]);

  const sendDriverLocationPing = useCallback(
    async (deliveryId: number, lat: number, lng: number, quiet = true) => {
      try {
        const res = await authFetch(`/api/v1/deliveries/${deliveryId}/driver-location`, {
          method: 'POST',
          body: JSON.stringify({ latitude: lat, longitude: lng }),
        });
        if (res.ok && !quiet) {
          onNotify(`Live GPS ping sent (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
          loadQueue();
        }
      } catch {}
    },
    [authFetch, onNotify, loadQueue]
  );

  useEffect(() => {
    if (!firebaseUser || !partnerAvailable || activeAssignedDeliveries.length === 0) {
      return;
    }

    let watchId: number | null = null;
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          setDriverGps({ lat, lng });
          setGpsStatusText(`Live GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 5000 }
      );
    }

    const pushAll = () => {
      const coords = driverGpsRef.current;
      if (!coords) return;
      activeAssignedDeliveries.forEach((d) => {
        sendDriverLocationPing(d.id, coords.lat, coords.lng, true);
      });
    };

    pushAll();
    const timer = setInterval(pushAll, 10000);
    return () => {
      clearInterval(timer);
      if (watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [firebaseUser, partnerAvailable, activeAssignedDeliveries, sendDriverLocationPing]);

  // Live Driver Tracking Poll (Sender & Receiver)
  const fetchLiveTrack = useCallback(
    async (code: string, phone: string, showSpinner = false) => {
      const cleanCode = code.trim();
      if (!cleanCode) return;
      if (showSpinner) setLoadingTrack(true);
      setTrackError(null);
      try {
        const res = await commerceApi.trackDelivery(cleanCode, phone.trim() ? { receiverPhone: phone.trim() } : undefined);
        const data = res.data;
        setTrackedDelivery(data);
        setTrackError(null);
      } catch (err) {
        setTrackError(err instanceof Error ? err.message : 'Tracking fetch failed.');
      } finally {
        if (showSpinner) setLoadingTrack(false);
      }
    },
    [firebaseUser, authFetch]
  );

  useEffect(() => {
    if (!activeTrackQuery) return;
    fetchLiveTrack(activeTrackQuery.code, activeTrackQuery.phone, true);
    const timer = setInterval(() => {
      fetchLiveTrack(activeTrackQuery.code, activeTrackQuery.phone, false);
    }, 5000);
    return () => clearInterval(timer);
  }, [activeTrackQuery, fetchLiveTrack]);

  const handleStartLiveTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackCodeInput.trim()) {
      onNotify('Enter a Delivery Tracking Code (e.g., NY-DEL-...) first.');
      return;
    }
    setActiveTrackQuery({
      code: trackCodeInput.trim(),
      phone: trackPhoneInput.trim(),
    });
  };

  const estimate = useMemo(() => {
    const baseFee = requestType === 'RIDE' ? policy.rideBaseFare : policy.deliveryBaseFee;
    const perKm = requestType === 'RIDE' ? policy.ridePerKmRate : policy.deliveryPerKmRate;
    const vehicleMult =
      vehicleType === 'TRUCK' ? 2.2 : vehicleType === 'VAN' ? 1.6 : vehicleType === 'CAR' ? 1.25 : 1.0;
    const distanceFee = Math.round(distanceKm * perKm * vehicleMult);
    const expressFee =
      urgency === 'EXPRESS'
        ? Math.round((baseFee + distanceFee) * (policy.expressMultiplier - 1))
        : 0;
    const taxableSubtotal = baseFee + distanceFee + expressFee;
    const vatAmount = Math.round(taxableSubtotal * ((policy.taxRatePercent || 15) / 100) * 100) / 100;
    const total = Math.round((taxableSubtotal + vatAmount) * 100) / 100;
    return { baseFee, perKm, vehicleMult, distanceFee, expressFee, taxableSubtotal, vatAmount, total };
  }, [requestType, vehicleType, urgency, distanceKm, policy]);

  useEffect(() => {
    if (
      requestType !== 'DELIVERY' ||
      groupDeliveryPolicy?.enabled === false ||
      !pickup ||
      !destination
    ) {
      setGroupQuote(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setQuotingGroup(true);
      try {
        const res = await groupDeliveryApi.quote({
          sourceType: 'DISPATCH_BATCH',
          pickupLat: pickup.lat,
          pickupLng: pickup.lng,
          dropoffLat: destination.lat,
          dropoffLng: destination.lng,
          deliveryAddress: destination.label,
          distanceKm,
          vehicleType,
          urgency,
          standardFeeOverride: estimate.total,
        });
        if (!cancelled && res.data) {
          setGroupQuote(res.data as GroupDeliveryQuote);
        }
      } catch {
        if (!cancelled) setGroupQuote(null);
      } finally {
        if (!cancelled) setQuotingGroup(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    requestType,
    groupDeliveryPolicy?.enabled,
    pickup?.lat,
    pickup?.lng,
    destination?.lat,
    destination?.lng,
    destination?.label,
    distanceKm,
    vehicleType,
    urgency,
    estimate.total,
  ]);

  const effectivePayableTotal =
    requestType === 'DELIVERY' &&
    deliveryMode === 'GROUP' &&
    groupQuote?.eligible
      ? Math.min(estimate.total, Number(groupQuote.sharedDeliveryFee))
      : estimate.total;
  const effectiveSavingsEtb =
    requestType === 'DELIVERY' &&
    deliveryMode === 'GROUP' &&
    groupQuote?.eligible
      ? Math.max(0, Math.round((estimate.total - effectivePayableTotal) * 100) / 100)
      : 0;

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup || !destination) {
      onNotify('Select or pin both Start (Pickup) and Destination locations on the map first.');
      return;
    }
    if (!firebaseUser) {
      openAuthModal('signin');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authFetch('/api/v1/deliveries', {
        method: 'POST',
        body: JSON.stringify({
          requestType,
          pickupLocation: pickup.label,
          pickupLat: pickup.lat,
          pickupLng: pickup.lng,
          pickupPlaceId: pickup.placeId || null,
          destinationLocation: destination.label,
          destinationLat: destination.lat,
          destinationLng: destination.lng,
          destinationPlaceId: destination.placeId || null,
          packageOrRideDetails: details,
          receiverName: receiverName.trim() || undefined,
          receiverPhone: receiverPhone.trim() || undefined,
          declaredValue: Number(declaredValue) || 0,
          vehicleType,
          urgency,
          distanceKm,
          paymentMethod,
          deliveryMode:
            requestType === 'DELIVERY' && deliveryMode === 'GROUP' && groupQuote?.eligible
              ? 'GROUP'
              : 'STANDARD',
          roadName: groupQuote?.roadName || undefined,
          subCity: groupQuote?.subCity || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit request.');
      onNotify(
        `${data.trackingCode} dispatched (${formatEtb(data.totalFee)}). Pickup OTP: ${data.pickupOtp} · Receiver OTP: ${data.deliveryOtp}`
      );
      if ((paymentMethod === 'CHAPA' || paymentMethod === 'PAYO') && data?.id) {
        onOpenPayment?.({
          gateway: paymentMethod,
          transactionType: requestType === 'RIDE' ? 'RIDE' : 'DELIVERY',
          referenceId: Number(data.id),
          referenceCode: String(data.trackingCode),
          title: `${requestType === 'RIDE' ? 'Ride' : 'Delivery'} Dispatch ${data.trackingCode}`,
          amountEtb: Number(data.totalFee),
        });
      }
      setDetails('');
      await loadQueue();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimGroup = async (groupId: number) => {
    if (claimingGroupId === groupId) return;
    setClaimingGroupId(groupId);
    try {
      await groupDeliveryApi.claim(
        groupId,
        driverGps ? { driverLat: driverGps.lat, driverLng: driverGps.lng } : undefined
      );
      onNotify('Grouped road route claimed! Follow stops #1, #2, ... in sequence.');
      await loadQueue();
    } catch (err: any) {
      onNotify(err?.response?.data?.error || 'Could not claim grouped route.');
      await loadQueue();
    } finally {
      setClaimingGroupId(null);
    }
  };

  const handleTransitionGroupStop = async (
    groupId: number,
    stopId: number,
    nextStatus: 'PICKED_UP' | 'DELIVERED',
    requiresOtp?: boolean
  ) => {
    const key = `${groupId}:${stopId}:${nextStatus}`;
    if (busyStopKey === key) return;
    const otp = (stopOtpInputs[stopId] || '').trim();
    if (requiresOtp && otp.length < 4) {
      onNotify('Enter the 6-digit handover OTP for this stop first.');
      return;
    }
    setBusyStopKey(key);
    try {
      await groupDeliveryApi.transitionStop(groupId, stopId, {
        status: nextStatus,
        otp: otp || undefined,
        driverLat: driverGps?.lat,
        driverLng: driverGps?.lng,
      });
      setStopOtpInputs((prev) => {
        const next = { ...prev };
        delete next[stopId];
        return next;
      });
      onNotify(`Route stop updated to ${nextStatus.replace('_', ' ')}.`);
      await loadQueue();
    } catch (err: any) {
      onNotify(err?.response?.data?.error || 'Could not update stop status.');
    } finally {
      setBusyStopKey(null);
    }
  };

  const handleTransition = async (id: number, status: string, requiresOtp = false) => {
    const key = `${id}:${status}`;
    if (busyTransitionKey === key) return;
    const otp = (otpInputs[id] || '').trim();
    if (requiresOtp && otp.length < 4) {
      onNotify('Enter the 6-digit handover OTP code first.');
      return;
    }
    setBusyTransitionKey(key);
    if (status === 'ASSIGNED') {
      setClaimingId(id);
    }
    try {
      const bodyPayload: Record<string, unknown> = {
        status,
        otp: requiresOtp ? otp : undefined,
      };
      if (status === 'ASSIGNED' && driverGps) {
        bodyPayload.driverLat = driverGps.lat;
        bodyPayload.driverLng = driverGps.lng;
      }
      const res = await authFetch(`/api/v1/deliveries/${id}/transition`, {
        method: 'POST',
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setOtpInputs((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        onNotify(`Assignment updated to ${status.replace('_', ' ')} (${data.escrowStatus || ''}).`);
        await loadQueue();
      } else {
        onNotify(data.error || 'Transition rejected.');
        if (res.status === 409) {
          await loadQueue();
        }
      }
    } catch {
      onNotify('Network error updating delivery assignment.');
    } finally {
      setBusyTransitionKey(null);
      if (status === 'ASSIGNED') {
        setClaimingId(null);
      }
    }
  };

  const handleManualBroadcastGps = async (deliveryId: number) => {
    setBroadcastingGpsId(deliveryId);
    const finishPing = async (lat: number, lng: number) => {
      try {
        setDriverGps({ lat, lng });
        setGpsStatusText(`Live GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        await sendDriverLocationPing(deliveryId, lat, lng, false);
      } finally {
        setBroadcastingGpsId(null);
      }
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => finishPing(Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6))),
        () => {
          const fallback = driverGps || { lat: ADDIS_SUB_CITIES[0].lat, lng: ADDIS_SUB_CITIES[0].lng };
          finishPing(fallback.lat, fallback.lng);
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      const fallback = driverGps || { lat: ADDIS_SUB_CITIES[0].lat, lng: ADDIS_SUB_CITIES[0].lng };
      await finishPing(fallback.lat, fallback.lng);
    }
  };

  const handleOpenConflict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conflictTarget || !conflictReason.trim() || submittingConflict) return;
    setSubmittingConflict(true);
    try {
      const res = await authFetch(`/api/v1/deliveries/${conflictTarget.id}/conflict`, {
        method: 'POST',
        body: JSON.stringify({
          reason: conflictReason.trim(),
          category: conflictCategory,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify(`Conflict opened & Escrow frozen on ${conflictTarget.trackingCode}.`);
        setConflictTarget(null);
        setConflictReason('');
        await loadQueue();
      } else {
        onNotify(data.error || 'Could not freeze escrow.');
      }
    } catch {
      onNotify('Network error reporting conflict.');
    } finally {
      setSubmittingConflict(false);
    }
  };

  const handleSubmitCounterStatement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterTarget || !counterText.trim() || submittingCounter) return;
    setSubmittingCounter(true);
    try {
      const res = await authFetch(`/api/v1/deliveries/${counterTarget.id}/conflict-statement`, {
        method: 'POST',
        body: JSON.stringify({ statement: counterText.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify(`Driver counter-statement recorded for ${counterTarget.trackingCode}.`);
        setCounterTarget(null);
        setCounterText('');
        await loadQueue();
      } else {
        onNotify(data.error || 'Could not submit counter-statement.');
      }
    } catch {
      onNotify('Network error submitting counter-statement.');
    } finally {
      setSubmittingCounter(false);
    }
  };

  const myCustomerDeliveries = useMemo(() => {
    if (!dbUser) return [];
    return queue.filter((d) => d.customerUid === dbUser.uid);
  }, [queue, dbUser]);

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1440px] overflow-x-hidden space-y-6 sm:space-y-8 px-3.5 sm:px-6 py-5 sm:py-8">
      <div className="flex flex-col gap-4 border-b border-[#172B3A]/10 pb-5 sm:pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#172B3A] break-words">{t.title}</h1>
          <p className="mt-1 text-sm text-[#172B3A]/70">{t.subtitle}</p>
        </div>

        <div className="grid w-full grid-cols-1 gap-1.5 rounded-xl border border-[#172B3A]/10 bg-white p-1.5 sm:grid-cols-3 lg:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setMode('CUSTOMER')}
            className={`min-h-[42px] inline-flex items-center justify-center rounded-lg px-3 py-2 text-center text-xs font-semibold leading-snug transition-colors ${
              mode === 'CUSTOMER' ? 'bg-[#176B52] text-white' : 'text-[#172B3A]/70 hover:text-[#172B3A]'
            }`}
          >
            {t.tabCustomer}
          </button>
          <button
            type="button"
            onClick={() => setMode('TRACK')}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-center text-xs font-semibold leading-snug transition-colors ${
              mode === 'TRACK' ? 'bg-[#176B52] text-white' : 'text-[#172B3A]/70 hover:text-[#172B3A]'
            }`}
          >
            <Radio className="h-3.5 w-3.5 shrink-0" />
            <span>{t.tabTrackLive}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('PARTNER')}
            className={`min-h-[42px] inline-flex items-center justify-center rounded-lg px-3 py-2 text-center text-xs font-semibold leading-snug transition-colors ${
              mode === 'PARTNER' ? 'bg-[#176B52] text-white' : 'text-[#172B3A]/70 hover:text-[#172B3A]'
            }`}
          >
            {t.tabPartner}
          </button>
        </div>
      </div>

      {mode === 'CUSTOMER' ? (
        <div className="min-w-0 space-y-6 sm:space-y-8">
          <div className="grid min-w-0 gap-5 sm:gap-6 lg:grid-cols-12 lg:gap-8">
            <form
              onSubmit={handleSubmitRequest}
              className="min-w-0 w-full space-y-5 rounded-2xl border border-[#172B3A]/10 bg-white p-3.5 sm:p-6 lg:col-span-7"
            >
              <div className="grid grid-cols-1 gap-1.5 rounded-lg bg-[#F4F6F5] p-1 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setRequestType('DELIVERY');
                    setVehicleType('MOTORCYCLE');
                  }}
                  className={`min-h-[42px] rounded-md px-3 py-2 text-center text-xs font-semibold leading-tight ${
                    requestType === 'DELIVERY'
                      ? 'bg-white text-[#176B52] shadow-sm'
                      : 'text-[#172B3A]/70'
                  }`}
                >
                  {t.independentDelivery}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRequestType('RIDE');
                    setVehicleType('CAR');
                  }}
                  className={`min-h-[42px] rounded-md px-3 py-2 text-center text-xs font-semibold leading-tight ${
                    requestType === 'RIDE'
                      ? 'bg-white text-[#176B52] shadow-sm'
                      : 'text-[#172B3A]/70'
                  }`}
                >
                  {t.passengerRide}
                </button>
              </div>

              {/* Free OpenStreetMap + OSRM Route Picker */}
              <DeliveryRoutePickerMap
                language={language}
                knownLocations={resolvedKnownLocations}
                activePinMode={activePinMode}
                onChangePinMode={setActivePinMode}
                pickup={pickup}
                destination={destination}
                onSelectPickup={setPickup}
                onSelectDestination={setDestination}
                onRouteCalculated={(km, durMin, src) => {
                  setDistanceKm(km);
                  setDurationMin(durMin);
                  setRouteSource(src);
                }}
              />

              {/* Calculated Route Kilometer Readout */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#176B52]/25 bg-emerald-50/50 px-3.5 py-3 text-xs sm:px-4">
                <span className="font-semibold text-[#172B3A]">{t.distanceFromMap}</span>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 font-mono font-bold tabular-nums text-[#176B52]">
                  <span>{distanceKm} km</span>
                  {durationMin && <span className="text-[#172B3A]/70">· ~{durationMin} min</span>}
                  {routeSource === 'OSRM' && (
                    <span className="text-[11px] font-medium text-[#176B52]">
                      · OpenStreetMap / OSRM Route
                    </span>
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {t.packageDetails}
                </label>
                <input
                  required
                  type="text"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="e.g., Sealed electronics box #44, 2.5 kg"
                  className="mt-1.5 h-11 w-full min-w-0 rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-sm"
                />
              </div>

              {/* Anti-Theft Receiver Identity & Declared Value */}
              <div className="grid min-w-0 gap-3 sm:grid-cols-3">
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {t.receiverName}
                  </label>
                  <input
                    required={requestType === 'DELIVERY'}
                    type="text"
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    placeholder="Abebe Bikila"
                    className="mt-1 h-11 w-full min-w-0 rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {t.receiverPhone}
                  </label>
                  <input
                    required={requestType === 'DELIVERY'}
                    type="tel"
                    value={receiverPhone}
                    onChange={(e) => setReceiverPhone(e.target.value)}
                    placeholder="+251 9..."
                    className="mt-1 h-11 w-full min-w-0 rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 font-mono text-xs"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {t.declaredValue}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={declaredValue}
                    onChange={(e) => setDeclaredValue(e.target.value)}
                    className="mt-1 h-11 w-full min-w-0 rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <span className="block text-xs font-medium text-[#172B3A]/75">
                    {t.vehicleCategory}
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {[
                      { id: 'MOTORCYCLE', label: 'Motorcycle', icon: Package },
                      { id: 'CAR', label: 'Car', icon: Car },
                      { id: 'VAN', label: 'Van', icon: Navigation },
                      { id: 'TRUCK', label: 'Truck', icon: Truck },
                    ].map((v) => {
                      const Icon = v.icon;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setVehicleType(v.id as typeof vehicleType)}
                          className={`flex min-h-[44px] min-w-0 items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold sm:px-3 ${
                            vehicleType === v.id
                              ? 'border-[#176B52] bg-[#176B52]/10 text-[#176B52]'
                              : 'border-[#172B3A]/15 bg-white text-[#172B3A]/75'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{v.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="min-w-0 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {(['STANDARD', 'EXPRESS'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setUrgency(u)}
                        className={`min-h-[44px] min-w-0 rounded-lg border px-2 py-1.5 text-center text-xs font-semibold leading-tight sm:px-3 ${
                          urgency === u
                            ? 'border-[#172B3A] bg-[#172B3A] text-white'
                            : 'border-[#172B3A]/15 bg-white text-[#172B3A]/75'
                        }`}
                      >
                        {u === 'STANDARD' ? t.standard : t.express}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5 sm:gap-2">
                    {([
                      { id: 'CHAPA', label: 'Chapa' },
                      { id: 'PAYO', label: 'Payo' },
                      { id: 'TELEBIRR', label: 'Telebirr' },
                      { id: 'CBE_BIRR', label: 'CBE Birr' },
                      { id: 'CASH', label: 'Cash' },
                    ] as const).map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`min-h-[44px] min-w-0 truncate rounded-lg border px-1.5 py-2 text-center text-xs font-semibold sm:px-2 ${
                          paymentMethod === pm.id
                            ? 'border-[#176B52] bg-[#176B52]/10 text-[#176B52]'
                            : 'border-[#172B3A]/15 bg-white text-[#172B3A]/75'
                        }`}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {requestType === 'DELIVERY' && groupDeliveryPolicy?.enabled !== false && (
                <div className="space-y-2.5 rounded-xl border border-[#172B3A]/12 bg-[#F4F6F5]/75 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B3A]">
                      <Route className="h-3.5 w-3.5 text-[#176B52]" />
                      Delivery Mode · Standard vs Same-Road Group
                    </span>
                    {quotingGroup && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#176B52]">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Checking route corridor...
                      </span>
                    )}
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryMode('STANDARD')}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        deliveryMode === 'STANDARD'
                          ? 'border-[#172B3A] bg-white shadow-sm'
                          : 'border-[#172B3A]/15 bg-white/70 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-[#172B3A]">Standard Delivery</span>
                        <span className="font-mono text-xs font-bold tabular-nums text-[#172B3A]">
                          {formatEtb(estimate.total)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#172B3A]/65">
                        Dedicated solo dispatch · ~{groupQuote?.standardEstimatedMinutes || durationMin || 25} min
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(pickup && destination && groupQuote && !groupQuote.eligible)}
                      onClick={() => setDeliveryMode('GROUP')}
                      className={`rounded-lg border p-3 text-left transition-colors disabled:opacity-55 ${
                        deliveryMode === 'GROUP'
                          ? 'border-[#176B52] bg-emerald-50/75 shadow-sm'
                          : 'border-[#172B3A]/15 bg-white/70 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#176B52]">
                          <Users className="h-3.5 w-3.5" />
                          Smart Group Delivery
                        </span>
                        <span className="font-mono text-xs font-bold tabular-nums text-[#176B52]">
                          {groupQuote?.eligible
                            ? formatEtb(groupQuote.sharedDeliveryFee)
                            : 'Pin route to quote'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#172B3A]/75">
                        {groupQuote?.eligible
                          ? `Save ${formatEtb(groupQuote.savingsEtb)} (${groupQuote.savingsPercent}%) · ~${groupQuote.estimatedDeliveryMinutes || 35} min`
                          : groupQuote?.reason || 'Batch with nearby same-road orders'}
                      </p>
                    </button>
                  </div>

                  {deliveryMode === 'GROUP' && groupQuote?.eligible && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#176B52]/25 bg-white px-3 py-2 text-[11px] text-[#172B3A]/80">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#176B52]" />
                        {groupQuote.matchedExistingGroup
                          ? `Matching open batch ${groupQuote.matchingGroupCode} on ${groupQuote.roadName}`
                          : `Opens batch on ${groupQuote.roadName} · max ${groupQuote.maxWaitMinutes || 12} min wait`}
                      </span>
                      <span className="font-mono font-semibold text-[#176B52] tabular-nums">
                        {groupQuote.feeSharingRule?.replace(/_/g, ' ') || 'EQUAL SPLIT'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-4 py-3 text-sm font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Dispatching request...</span>
                  </>
                ) : firebaseUser ? (
                  `${requestType === 'RIDE' ? t.confirmRide : t.confirmDelivery} · ${formatEtb(effectivePayableTotal)}`
                ) : (
                  `${t.signInToConfirm} · ${formatEtb(effectivePayableTotal)}`
                )}
              </button>
            </form>

            {/* Transparent Fare Breakdown + Anti-Theft Protection Panel */}
            <div className="min-w-0 w-full space-y-6 rounded-2xl border border-[#172B3A]/10 bg-white p-3.5 sm:p-6 lg:col-span-5 lg:sticky lg:top-20 lg:self-start">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#172B3A]">
                  {t.fareBreakdownTitle}
                </h2>
                <p className="mt-1 text-xs text-[#172B3A]/60">{t.fareBreakdownSubtitle}</p>

                <div className="mt-5 space-y-3 border-t border-[#172B3A]/10 pt-4 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-[#172B3A]/70">{t.baseFee}</span>
                    <span className="shrink-0 font-mono tabular-nums">{formatEtb(estimate.baseFee)}</span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-[#172B3A]/70">
                      {t.distanceCharge} ({distanceKm} km × {estimate.perKm} × {estimate.vehicleMult}x)
                    </span>
                    <span className="shrink-0 font-mono tabular-nums">{formatEtb(estimate.distanceFee)}</span>
                  </div>
                  {estimate.expressFee > 0 && (
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0 text-[#172B3A]/70">{t.expressSurcharge}</span>
                      <span className="shrink-0 font-mono tabular-nums">
                        {formatEtb(estimate.expressFee)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-[#172B3A]/70">{t.vatLabel}</span>
                    <span className="shrink-0 font-mono tabular-nums">{formatEtb(estimate.vatAmount)}</span>
                  </div>
                  {effectiveSavingsEtb > 0 && (
                    <div className="flex items-start justify-between gap-3 text-[#176B52]">
                      <span className="min-w-0 font-medium">
                        Group Road Share Discount ({groupQuote?.roadName})
                      </span>
                      <span className="shrink-0 font-mono font-semibold tabular-nums">
                        -{formatEtb(effectiveSavingsEtb)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between gap-3 border-t border-[#172B3A]/10 pt-3 font-semibold text-[#172B3A]">
                    <span className="min-w-0">{t.guaranteedTotal}</span>
                    <span className="shrink-0 font-mono text-lg sm:text-xl tabular-nums text-[#176B52]">
                      {formatEtb(effectivePayableTotal)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 border-t border-[#172B3A]/10 pt-5 text-xs text-[#172B3A]/80">
                <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#172B3A]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#176B52]" />
                  <span>{t.antiTheftTitle}</span>
                </h3>
                <p>· {t.antiTheft1}</p>
                <p>· {t.antiTheft2}</p>
                <p>· {t.antiTheft3}</p>
                <p>· {t.antiTheft4}</p>
              </div>
            </div>
          </div>

          {/* Sender's Recent Escrow Dispatches & Handover OTP Codes */}
          {myCustomerDeliveries.length > 0 && (
            <div className="min-w-0 rounded-2xl border border-[#172B3A]/10 bg-white p-3.5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#172B3A]">
                Active Escrow Dispatches & Security OTP Codes
              </h2>
              <div className="grid min-w-0 gap-4 md:grid-cols-2">
                {myCustomerDeliveries.slice(0, 4).map((d) => (
                  <div
                    key={d.id}
                    className="min-w-0 rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-3.5 sm:p-4 text-xs space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#172B3A]">
                        {d.trackingCode} · {d.status}
                      </span>
                      <span className="font-mono font-semibold text-[#176B52]">
                        {t.escrowStatus}: {d.escrowStatus || 'HELD_IN_ESCROW'}
                      </span>
                    </div>
                    <p className="break-words text-[#172B3A]/75">
                      {d.pickupLocation} → {d.destinationLocation} ({d.distanceKm} km)
                    </p>
                    {d.receiverName && (
                      <p className="break-words text-[#172B3A]/65">
                        Receiver: {d.receiverName} ({d.receiverPhone}) · Value:{' '}
                        {formatEtb(d.declaredValue || 0)}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2 pt-1 font-mono">
                      <div className="min-w-0 rounded-lg border border-[#172B3A]/15 bg-white px-2.5 py-2 sm:px-3">
                        <span className="block truncate text-[10px] text-[#172B3A]/60">
                          {t.pickupOtpLabel}
                        </span>
                        <span className="text-sm font-bold text-[#172B3A]">
                          {d.pickupOtp || 'Verified'}
                        </span>
                      </div>
                      <div className="min-w-0 rounded-lg border border-[#176B52]/30 bg-white px-2.5 py-2 sm:px-3">
                        <span className="block truncate text-[10px] text-[#176B52]">
                          {t.deliveryOtpLabel}
                        </span>
                        <span className="text-sm font-bold text-[#176B52]">
                          {d.deliveryOtp || 'Verified'}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {d.escrowStatus === 'AWAITING_PAYMENT' &&
                        (d.paymentMethod === 'CHAPA' || d.paymentMethod === 'PAYO') &&
                        onOpenPayment && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPayment({
                                gateway: d.paymentMethod as 'CHAPA' | 'PAYO',
                                transactionType: d.requestType === 'RIDE' ? 'RIDE' : 'DELIVERY',
                                referenceId: d.id,
                                referenceCode: d.trackingCode,
                                title: `${d.requestType === 'RIDE' ? 'Ride' : 'Delivery'} ${d.trackingCode}`,
                                amountEtb: Number(d.totalFee),
                              })
                            }
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#176B52] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#125641]"
                          >
                            Complete {d.paymentMethod} Payment ({formatEtb(d.totalFee)})
                          </button>
                        )}
                      {(d.paymentDetails || d.escrowStatus !== 'AWAITING_PAYMENT') && (
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentDetailsModal({
                              deliverySummary: d.paymentDetails || null,
                              lookup: d.paymentDetails
                                ? null
                                : {
                                    transactionType: d.requestType === 'RIDE' ? 'RIDE' : 'DELIVERY',
                                    referenceId: d.id,
                                    referenceCode: d.trackingCode,
                                    customerName: d.customerName,
                                    paymentMethod: d.paymentMethod,
                                    paymentStatus: d.escrowStatus,
                                    grossAmount: d.totalFee,
                                    taxAmount: d.taxAmount,
                                    escrowStatus: d.escrowStatus,
                                    createdAt: d.createdAt,
                                  },
                              viewerRole: isAdmin ? 'ADMIN' : 'PAYER',
                            })
                          }
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#172B3A]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5]"
                        >
                          <Receipt className="h-3.5 w-3.5 text-[#176B52]" />
                          <span>Payment Details</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setTrackCodeInput(d.trackingCode);
                          setTrackPhoneInput(d.receiverPhone || '');
                          setActiveTrackQuery({
                            code: d.trackingCode,
                            phone: d.receiverPhone || '',
                          });
                          setMode('TRACK');
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#176B52] hover:bg-emerald-50"
                      >
                        <Radio className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.tabTrackLive}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : mode === 'TRACK' ? (
        <div className="min-w-0 space-y-6">
          <form
            onSubmit={handleStartLiveTrack}
            className="min-w-0 rounded-2xl border border-[#172B3A]/10 bg-white p-3.5 sm:p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-[#172B3A]">
                Real-Time Sender & Receiver Driver Tracking
              </h2>
              <p className="mt-1 text-xs text-[#172B3A]/65">
                Both Sender and Receiver can track the assigned driver live on OpenStreetMap. Receivers
                without an account enter the Tracking Code plus their registered Receiver Phone number.
              </p>
            </div>

            {myCustomerDeliveries.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#172B3A]/65 font-medium">Your dispatches:</span>
                {myCustomerDeliveries.slice(0, 5).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setTrackCodeInput(d.trackingCode);
                      setTrackPhoneInput(d.receiverPhone || '');
                      setActiveTrackQuery({
                        code: d.trackingCode,
                        phone: d.receiverPhone || '',
                      });
                    }}
                    className="min-h-[36px] rounded-lg border border-[#176B52]/30 bg-emerald-50/50 px-3 py-1 font-mono text-[11px] font-semibold text-[#176B52] hover:bg-emerald-100"
                  >
                    {d.trackingCode} ({d.status})
                  </button>
                ))}
              </div>
            )}

            <div className="grid min-w-0 gap-3 sm:grid-cols-12">
              <div className="min-w-0 sm:col-span-5">
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  Delivery Tracking Code
                </label>
                <input
                  required
                  type="text"
                  value={trackCodeInput}
                  onChange={(e) => setTrackCodeInput(e.target.value)}
                  placeholder="NY-DEL-..."
                  className="mt-1 h-11 w-full min-w-0 rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 font-mono text-xs"
                />
              </div>
              <div className="min-w-0 sm:col-span-4">
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  Receiver Phone (Required for Guest Receiver)
                </label>
                <input
                  type="tel"
                  value={trackPhoneInput}
                  onChange={(e) => setTrackPhoneInput(e.target.value)}
                  placeholder="+251 9..."
                  className="mt-1 h-11 w-full min-w-0 rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 font-mono text-xs"
                />
              </div>
              <div className="flex min-w-0 items-end sm:col-span-3">
                <button
                  type="submit"
                  disabled={loadingTrack}
                  className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
                >
                  {loadingTrack ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Connecting...</span>
                    </>
                  ) : (
                    'Start 5s Live Tracking'
                  )}
                </button>
              </div>
            </div>

            {trackError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                {trackError}
              </div>
            )}
          </form>

          {trackedDelivery && (
            <div className="min-w-0 rounded-2xl border border-[#176B52]/25 bg-white p-3.5 sm:p-6 space-y-5">
              <div className="flex flex-col gap-3 border-b border-[#172B3A]/10 pb-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-base font-bold text-[#172B3A]">
                      {trackedDelivery.trackingCode}
                    </span>
                    <span className="rounded bg-[#176B52]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#176B52]">
                      {trackedDelivery.status}
                    </span>
                    {trackedDelivery.viewerRole && (
                      <span className="rounded bg-[#172B3A]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#172B3A]">
                        Viewer: {trackedDelivery.viewerRole}
                      </span>
                    )}
                  </div>
                  <p className="break-words text-xs text-[#172B3A]/75">
                    {trackedDelivery.pickupLocation} → {trackedDelivery.destinationLocation} (
                    {trackedDelivery.distanceKm} km)
                  </p>
                </div>

                <div className="min-w-0 flex flex-col items-start sm:items-end gap-1.5 font-mono text-xs">
                  <p className="font-semibold text-[#176B52]">
                    Escrow: {trackedDelivery.escrowStatus}
                  </p>
                  <p className="break-words text-[#172B3A]/65">
                    Driver: {trackedDelivery.driverName || 'Waiting for nearest <5 km partner'}
                  </p>
                  {trackedDelivery.paymentDetails && (
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentDetailsModal({
                          deliverySummary: trackedDelivery.paymentDetails,
                          viewerRole: isAdmin
                            ? 'ADMIN'
                            : trackedDelivery.viewerRole === 'RECEIVER'
                              ? 'PARCEL_RECEIVER'
                              : trackedDelivery.viewerRole === 'SENDER'
                                ? 'PAYER'
                                : 'RECEIVER',
                        })
                      }
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#176B52]/35 bg-emerald-50 px-3 py-1 font-sans text-xs font-semibold text-[#176B52] hover:bg-emerald-100"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      Open Payment Details
                    </button>
                  )}
                </div>
              </div>

              <LiveDriverTrackerMap
                pickupLat={
                  trackedDelivery.pickupLat ? Number(trackedDelivery.pickupLat) : null
                }
                pickupLng={
                  trackedDelivery.pickupLng ? Number(trackedDelivery.pickupLng) : null
                }
                pickupLabel={trackedDelivery.pickupLocation || 'Pickup'}
                destinationLat={
                  trackedDelivery.destinationLat ? Number(trackedDelivery.destinationLat) : null
                }
                destinationLng={
                  trackedDelivery.destinationLng ? Number(trackedDelivery.destinationLng) : null
                }
                destinationLabel={trackedDelivery.destinationLocation || 'Destination'}
                driverLat={
                  trackedDelivery.driverLat ? Number(trackedDelivery.driverLat) : null
                }
                driverLng={
                  trackedDelivery.driverLng ? Number(trackedDelivery.driverLng) : null
                }
                driverName={trackedDelivery.driverName}
                driverUpdatedAt={trackedDelivery.driverLocationUpdatedAt}
                heightClass="h-[260px] sm:h-[380px]"
              />

              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                {trackedDelivery.deliveryOtp && (
                  <div className="min-w-0 rounded-xl border border-[#176B52]/30 bg-emerald-50/40 p-4 text-xs">
                    <p className="font-semibold text-[#176B52]">
                      Receiver Delivery Verification OTP
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold text-[#176B52]">
                      {trackedDelivery.deliveryOtp}
                    </p>
                    <p className="mt-1 text-[11px] text-[#172B3A]/70">
                      Share this 6-digit code with the driver ONLY upon physically inspecting and
                      receiving the parcel.
                    </p>
                  </div>
                )}

                {trackedDelivery.pickupOtp && (
                  <div className="min-w-0 rounded-xl border border-[#172B3A]/15 bg-[#F4F6F5] p-4 text-xs">
                    <p className="font-semibold text-[#172B3A]">Sender Pickup Handover OTP</p>
                    <p className="mt-1 font-mono text-xl font-bold text-[#172B3A]">
                      {trackedDelivery.pickupOtp}
                    </p>
                    <p className="mt-1 text-[11px] text-[#172B3A]/70">
                      Visible strictly to the Sender. Never shared with Receiver.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="min-w-0 space-y-6">
          {/* Driver Real-Time GPS & Configurable Match Radius Header */}
          <div className="flex flex-col gap-4 rounded-xl border border-[#172B3A]/10 bg-white p-3.5 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1">
              <h2 className="font-display text-lg font-semibold text-[#172B3A]">
                {t.partnerQueueTitle}
              </h2>
              <p className="text-xs text-[#172B3A]/65">
                {t.partnerQueueSubtitle} · Nearest visibility limit:{' '}
                <strong className="font-mono text-[#176B52]">&lt; {matchRadiusKm} km</strong>{' '}
                (Admin-configured)
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-[#172B3A]/75">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#176B52]" />
                <span className="break-all sm:break-normal">{gpsStatusText}</span>
              </div>
              {firebaseUser && (
                <p className="text-[11px] text-[#172B3A]/70">
                  Your Earnings Account:{' '}
                  {dbUser?.payoutAccountNumber ||
                  dbUser?.payoutTelebirrNumber ||
                  dbUser?.payoAccountHandle ? (
                    <span className="font-mono font-semibold text-[#176B52]">
                      {[
                        dbUser.payoutBankName && dbUser.payoutAccountNumber
                          ? `${dbUser.payoutBankName} (${dbUser.payoutAccountNumber})`
                          : null,
                        dbUser.payoutTelebirrNumber ? `Telebirr ${dbUser.payoutTelebirrNumber}` : null,
                        dbUser.payoAccountHandle ? `Payo ${dbUser.payoAccountHandle}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  ) : (
                    <span className="text-amber-800">
                      Not configured yet — open Account Profile → Payout Account to receive Chapa &amp;
                      Payo settlements directly.
                    </span>
                  )}
                </p>
              )}
            </div>

            <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center lg:w-auto">
              <select
                aria-label="Known Location GPS Hub"
                value=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.startsWith('known:')) {
                    const code = val.slice('known:'.length);
                    const kl = resolvedKnownLocations.find((x) => x.code === code);
                    if (kl) {
                      const lat = Number(kl.latitude);
                      const lng = Number(kl.longitude);
                      setDriverGps({ lat, lng });
                      setGpsStatusText(`Active Hub GPS: ${kl.name} (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
                    }
                    return;
                  }
                  const found = ADDIS_SUB_CITIES.find((s) => s.name === val);
                  if (found) {
                    setDriverGps({ lat: found.lat, lng: found.lng });
                    setGpsStatusText(`Active Hub GPS: ${found.name} (${found.lat.toFixed(4)}, ${found.lng.toFixed(4)})`);
                  }
                }}
                className="h-11 w-full min-w-0 max-w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-medium text-[#172B3A] sm:w-64"
              >
                <option value="" disabled>
                  Select Known Location GPS Hub ({resolvedKnownLocations.length || ADDIS_SUB_CITIES.length})...
                </option>
                {groupedKnownLocations.length > 0
                  ? groupedKnownLocations.map(([groupLabel, items]) => (
                      <optgroup key={`hub-${groupLabel}`} label={groupLabel}>
                        {items.map((kl) => (
                          <option key={`hub-${kl.code}`} value={`known:${kl.code}`}>
                            {kl.name} ({Number(kl.latitude).toFixed(4)}, {Number(kl.longitude).toFixed(4)})
                          </option>
                        ))}
                      </optgroup>
                    ))
                  : ADDIS_SUB_CITIES.map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.name} ({s.lat.toFixed(3)}, {s.lng.toFixed(3)})
                      </option>
                    ))}
              </select>

              <button
                type="button"
                disabled={locatingGps}
                onClick={refreshPartnerGps}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#172B3A]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5] disabled:opacity-60"
              >
                {locatingGps ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#176B52]" />
                ) : (
                  <Navigation className="h-3.5 w-3.5 shrink-0 text-[#176B52]" />
                )}
                <span>{locatingGps ? 'Locating GPS...' : 'Refresh GPS'}</span>
              </button>

              <button
                type="button"
                onClick={() => setPartnerAvailable((v) => !v)}
                className={`min-h-[44px] rounded-lg px-4 py-2 text-xs font-semibold text-center ${
                  partnerAvailable
                    ? 'bg-[#176B52] text-white'
                    : 'border border-[#172B3A]/15 bg-[#F4F6F5] text-[#172B3A]'
                }`}
              >
                {partnerAvailable ? 'Online & Broadcasting GPS' : 'Offline'}
              </button>

              {!firebaseUser && (
                <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                  <button
                    type="button"
                    onClick={() => openAuthModal('signin')}
                    className="min-h-[44px] rounded-lg border border-[#172B3A]/20 bg-white px-4 py-2 text-xs font-semibold text-[#172B3A]"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('signup')}
                    className="min-h-[44px] rounded-lg bg-[#172B3A] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Sign Up
                  </button>
                </div>
              )}
            </div>
          </div>

          {!firebaseUser ? (
            <div className="rounded-xl border border-[#172B3A]/10 bg-white p-10 text-center text-sm text-[#172B3A]/70">
              Sign in with Email & Password or Google to view live delivery & ride assignments within{' '}
              {matchRadiusKm} km.
            </div>
          ) : !isVerifiedPartner ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-xs text-amber-950">
              <p className="font-semibold">
                Fayda + Liveness + Peer QR Verified Delivery Partner Required
              </p>
              <p className="mt-1 opacity-85">
                Anti-theft policy requires Provider KYC verification (including 10-minute Peer QR
                authentication & role-based approval) or the{' '}
                <span className="font-mono font-semibold">DELIVERY_PARTNER</span> role before open
                dispatch jobs within {matchRadiusKm} km become visible.
              </p>
            </div>
          ) : loadingQueue ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-[#172B3A]/10 bg-white p-10 text-center text-sm text-[#172B3A]/70">
              <Loader2 className="h-4 w-4 animate-spin text-[#176B52]" />
              <span>Scanning dispatch queue within {matchRadiusKm} km...</span>
            </div>
          ) : (
            <div className="space-y-6">
              {groupQueue.length > 0 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#172B3A]">
                        <Route className="h-4 w-4 text-[#176B52]" />
                        Grouped Same-Road Route Batches ({groupQueue.length})
                      </h3>
                      <p className="text-xs text-[#172B3A]/65">
                        One optimized multi-stop trip along the same road corridor. Claim a ready
                        batch and advance stops #1 → #N in order.
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2">
                    {groupQueue.map((grp) => {
                      const canClaim = grp.status === 'READY_FOR_DISPATCH' && !grp.driverUid;
                      const isMyGroup =
                        Boolean(dbUser?.uid && grp.driverUid === dbUser.uid) || isAdmin;
                      const mapOpen = expandedGroupMapId === grp.id;
                      const sortedStops = [...(grp.stops || [])].sort(
                        (a, b) => (a.stopSequence || 0) - (b.stopSequence || 0)
                      );
                      return (
                        <div
                          key={grp.id}
                          className="min-w-0 space-y-3 rounded-2xl border border-[#176B52]/25 bg-white p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#172B3A]/10 pb-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-bold text-[#172B3A]">
                                  {grp.groupCode}
                                </span>
                                <span className="rounded bg-[#176B52]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#176B52]">
                                  {grp.status.replace(/_/g, ' ')}
                                </span>
                              </div>
                              <p className="mt-1 font-semibold text-[#172B3A]">
                                {grp.roadName}
                                {grp.zoneName ? ` · ${grp.zoneName}` : ''}
                              </p>
                              <p className="font-mono text-[11px] tabular-nums text-[#172B3A]/65">
                                {grp.memberCount}/{grp.maxCapacity} orders ·{' '}
                                {grp.totalRouteDistanceKm || '—'} km optimized route · ~
                                {grp.estimatedRouteMinutes || 25} min
                              </p>
                            </div>
                            <div className="text-right font-mono">
                              <p className="text-sm font-bold tabular-nums text-[#176B52]">
                                {formatEtb(grp.combinedRouteFee || 0)}
                              </p>
                              <p className="text-[11px] tabular-nums text-[#172B3A]/55">
                                Saved riders {formatEtb(grp.totalSavingsEtb || 0)}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedGroupMapId((prev) => (prev === grp.id ? null : grp.id))
                              }
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-emerald-50"
                            >
                              <MapPin className="h-3.5 w-3.5 text-[#176B52]" />
                              {mapOpen ? 'Hide Multi-Stop Route Map' : 'Show Multi-Stop Route Map'}
                            </button>

                            {canClaim && (
                              <button
                                type="button"
                                disabled={claimingGroupId === grp.id}
                                onClick={() => handleClaimGroup(grp.id)}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
                              >
                                {claimingGroupId === grp.id && (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                )}
                                {claimingGroupId === grp.id
                                  ? 'Claiming Route...'
                                  : 'Claim Full Route Batch'}
                              </button>
                            )}
                            {grp.status === 'FORMING' && (
                              <span className="font-mono text-[11px] font-medium text-amber-800">
                                Forming window open until{' '}
                                {grp.waitExpiresAt
                                  ? new Date(grp.waitExpiresAt).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : 'dispatch'}
                              </span>
                            )}
                          </div>

                          {mapOpen && <GroupedRouteMap group={grp} heightClass="h-[220px]" />}

                          <div className="space-y-2 pt-1">
                            {sortedStops.map((st) => {
                              const needOtp =
                                (st.stopStatus === 'PENDING' && st.requiresPickupOtp) ||
                                (st.stopStatus === 'PICKED_UP' && st.requiresDeliveryOtp);
                              return (
                                <div
                                  key={st.id}
                                  className="rounded-lg border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-2.5 space-y-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="font-semibold text-[#172B3A]">
                                        <span className="mr-1.5 font-mono text-[#176B52]">
                                          Stop #{st.stopSequence}
                                        </span>
                                        {st.orderNumberOrCode} · {st.customerName}
                                      </p>
                                      <p className="break-words text-[11px] text-[#172B3A]/70">
                                        {st.pickupLabel} → {st.dropoffLabel}
                                      </p>
                                    </div>
                                    <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#172B3A]">
                                      {st.stopStatus}
                                    </span>
                                  </div>

                                  {isMyGroup &&
                                    grp.status !== 'FORMING' &&
                                    grp.status !== 'COMPLETED' &&
                                    st.stopStatus !== 'DELIVERED' &&
                                    st.stopStatus !== 'CANCELLED' && (
                                      <div className="flex flex-wrap items-center gap-2">
                                        {needOtp && (
                                          <input
                                            type="text"
                                            maxLength={6}
                                            value={stopOtpInputs[st.id] || ''}
                                            onChange={(e) =>
                                              setStopOtpInputs((prev) => ({
                                                ...prev,
                                                [st.id]: e.target.value,
                                              }))
                                            }
                                            placeholder="6-digit OTP"
                                            className="h-9 w-28 rounded-md border border-[#172B3A]/20 bg-white px-2.5 font-mono text-xs"
                                          />
                                        )}
                                        {st.stopStatus === 'PENDING' && (
                                          <button
                                            type="button"
                                            disabled={
                                              busyStopKey === `${grp.id}:${st.id}:PICKED_UP`
                                            }
                                            onClick={() =>
                                              handleTransitionGroupStop(
                                                grp.id,
                                                st.id,
                                                'PICKED_UP',
                                                st.requiresPickupOtp
                                              )
                                            }
                                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[#172B3A] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                                          >
                                            {busyStopKey === `${grp.id}:${st.id}:PICKED_UP` && (
                                              <Loader2 className="h-3 w-3 animate-spin" />
                                            )}
                                            Mark Picked Up
                                          </button>
                                        )}
                                        {st.stopStatus === 'PICKED_UP' && (
                                          <button
                                            type="button"
                                            disabled={
                                              busyStopKey === `${grp.id}:${st.id}:DELIVERED`
                                            }
                                            onClick={() =>
                                              handleTransitionGroupStop(
                                                grp.id,
                                                st.id,
                                                'DELIVERED',
                                                st.requiresDeliveryOtp
                                              )
                                            }
                                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[#F4A62A] px-3 py-1.5 text-xs font-bold text-[#172B3A] disabled:opacity-60"
                                          >
                                            {busyStopKey === `${grp.id}:${st.id}:DELIVERED` && (
                                              <Loader2 className="h-3 w-3 animate-spin" />
                                            )}
                                            Mark Delivered
                                          </button>
                                        )}
                                      </div>
                                    )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {queue.length === 0 ? (
                <div className="rounded-xl border border-[#172B3A]/10 bg-white p-10 text-center text-sm text-[#172B3A]/60">
                  No individual ungrouped delivery requests currently within {matchRadiusKm} km of
                  your GPS position.
                </div>
              ) : (
                <>
              {/* Mobile Card Dispatch View (< md) */}
              <div className="min-w-0 space-y-4 md:hidden">
                {queue.map((d) => (
                  <div
                    key={`m-${d.id}`}
                    className="min-w-0 rounded-xl border border-[#172B3A]/10 bg-white p-3.5 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#172B3A]/10 pb-2.5">
                      <div className="min-w-0">
                        <p className="font-mono font-bold text-[#172B3A]">{d.trackingCode}</p>
                        <p className="text-[11px] font-medium text-[#176B52]">
                          {d.escrowStatus || 'HELD_IN_ESCROW'} · {d.status.replace('_', ' ')}
                        </p>
                      </div>
                      <div className="shrink-0 text-right font-mono">
                        <p className="font-bold text-[#176B52]">{formatEtb(d.totalFee)}</p>
                        {d.distanceToPickupKm != null && (
                          <p className="text-[11px] font-semibold text-[#172B3A]">
                            {d.distanceToPickupKm} km to pickup
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <p className="break-words font-semibold text-[#172B3A]">
                        {d.pickupLocation} → {d.destinationLocation}
                      </p>
                      <p className="break-words text-[#172B3A]/65">
                        {d.packageOrRideDetails} · {d.vehicleType} · {d.distanceKm} km route · Value:{' '}
                        {formatEtb(d.declaredValue || 0)}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2 pt-1">
                      {d.status === 'REQUESTED' && (
                        <button
                          type="button"
                          disabled={claimingId === d.id}
                          onClick={() => handleTransition(d.id, 'ASSIGNED', false)}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#176B52] px-4 py-2 font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
                        >
                          {claimingId === d.id ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Claiming...</span>
                            </>
                          ) : (
                            t.acceptJob
                          )}
                        </button>
                      )}

                      {(d.status === 'ASSIGNED' || d.status === 'PICKED_UP') && (
                        <>
                          <button
                            type="button"
                            disabled={broadcastingGpsId === d.id}
                            onClick={() => handleManualBroadcastGps(d.id)}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-emerald-50/50 px-3 py-2 font-semibold text-[#176B52] disabled:opacity-60"
                          >
                            {broadcastingGpsId === d.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Radio className="h-3.5 w-3.5" />
                            )}
                            {broadcastingGpsId === d.id ? 'Sending GPS...' : 'Broadcast Live GPS'}
                          </button>

                          <div className="flex items-center gap-2 rounded-lg border border-[#172B3A]/20 bg-[#F4F6F5] px-3 py-2">
                            <KeyRound className="h-4 w-4 text-[#176B52]" />
                            <input
                              type="text"
                              maxLength={6}
                              value={otpInputs[d.id] || ''}
                              onChange={(e) =>
                                setOtpInputs((prev) => ({ ...prev, [d.id]: e.target.value }))
                              }
                              placeholder="Enter 6-digit Handover OTP"
                              className="w-full bg-transparent font-mono text-xs focus:outline-none"
                            />
                          </div>

                          {d.status === 'ASSIGNED' && (
                            <button
                              type="button"
                              disabled={busyTransitionKey === `${d.id}:PICKED_UP`}
                              onClick={() => handleTransition(d.id, 'PICKED_UP', true)}
                              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#172B3A] px-3 py-2 font-semibold text-white disabled:opacity-60"
                            >
                              {busyTransitionKey === `${d.id}:PICKED_UP` && (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              )}
                              <span>
                                {busyTransitionKey === `${d.id}:PICKED_UP`
                                  ? 'Verifying Pickup OTP...'
                                  : t.confirmPickupOtp}
                              </span>
                            </button>
                          )}

                          {d.status === 'PICKED_UP' && (
                            <button
                              type="button"
                              disabled={busyTransitionKey === `${d.id}:COMPLETED`}
                              onClick={() => handleTransition(d.id, 'COMPLETED', true)}
                              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#F4A62A] px-3 py-2 font-bold text-[#172B3A] disabled:opacity-60"
                            >
                              {busyTransitionKey === `${d.id}:COMPLETED` && (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              )}
                              <span>
                                {busyTransitionKey === `${d.id}:COMPLETED`
                                  ? 'Releasing Escrow...'
                                  : t.confirmDeliveryOtp}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setConflictTarget(d)}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 font-semibold text-red-700 hover:bg-red-50"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Open Conflict / Freeze
                          </button>
                        </>
                      )}

                      {d.status === 'DISPUTED' && (
                        <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-900">
                          <p className="inline-flex items-center gap-1 font-mono font-bold">
                            <Lock className="h-3.5 w-3.5" />
                            CONFLICT FROZEN ({d.conflictStatus || 'OPEN'})
                          </p>
                          <p>{d.disputeReason}</p>
                          {d.conflictRaisedByRole === 'SENDER' &&
                            !d.conflictCounterStatement &&
                            d.conflictStatus !== 'RESOLVED' && (
                              <button
                                type="button"
                                onClick={() => setCounterTarget(d)}
                                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#172B3A] px-3 py-2 font-semibold text-white"
                              >
                                <MessageSquareWarning className="h-3.5 w-3.5" />
                                Submit Driver Counter-Statement
                              </button>
                            )}
                        </div>
                      )}
                      {(d.paymentDetails || d.escrowStatus !== 'AWAITING_PAYMENT') && (
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentDetailsModal({
                              deliverySummary: d.paymentDetails || null,
                              lookup: d.paymentDetails
                                ? null
                                : {
                                    transactionType: d.requestType === 'RIDE' ? 'RIDE' : 'DELIVERY',
                                    referenceId: d.id,
                                    referenceCode: d.trackingCode,
                                    customerName: d.customerName,
                                    paymentMethod: d.paymentMethod,
                                    paymentStatus: d.escrowStatus,
                                    grossAmount: d.totalFee,
                                    taxAmount: d.taxAmount,
                                    escrowStatus: d.escrowStatus,
                                    createdAt: d.createdAt,
                                  },
                              viewerRole: isAdmin ? 'ADMIN' : 'RECEIVER',
                            })
                          }
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-emerald-50/60 px-3 py-2 font-semibold text-[#176B52] hover:bg-emerald-100"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          Open Payment Details
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Dispatch Table (>= md) */}
              <div className="hidden md:block overflow-x-auto rounded-xl border border-[#172B3A]/10 bg-white">
                <table className="w-full min-w-[960px] text-left text-xs">
                  <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Ref & Escrow</th>
                      <th className="px-4 py-3 font-semibold">Route & Declared Value</th>
                      <th className="px-4 py-3 font-semibold">Nearest Pickup & Vehicle</th>
                      <th className="px-4 py-3 font-semibold">Fee (incl. VAT)</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">
                        Live GPS & OTP Handover
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172B3A]/10">
                    {queue.map((d) => (
                      <tr key={d.id} className="hover:bg-[#F4F6F5]/50">
                        <td className="px-4 py-3.5">
                          <p className="font-mono font-semibold text-[#172B3A]">{d.trackingCode}</p>
                          <p className="text-[11px] font-medium text-[#176B52]">
                            {d.escrowStatus || 'HELD_IN_ESCROW'}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#172B3A]">
                            {d.pickupLocation} → {d.destinationLocation}
                          </p>
                          <p className="text-[#172B3A]/60">
                            {d.packageOrRideDetails} · Value: {formatEtb(d.declaredValue || 0)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-[#172B3A]">
                          <p>
                            {d.vehicleType} · {d.distanceKm} km route
                          </p>
                          {d.distanceToPickupKm != null && (
                            <p className="text-[11px] font-semibold text-[#176B52]">
                              {d.distanceToPickupKm} km from your GPS
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-mono font-semibold tabular-nums text-[#176B52]">
                          {formatEtb(d.totalFee)}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-[#172B3A]">
                          {d.status.replace('_', ' ')}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {d.status === 'REQUESTED' && (
                              <button
                                type="button"
                                disabled={claimingId === d.id}
                                onClick={() => handleTransition(d.id, 'ASSIGNED', false)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[#176B52] px-3.5 py-1.5 font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
                              >
                                {claimingId === d.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                <span>{claimingId === d.id ? 'Claiming...' : t.acceptJob}</span>
                              </button>
                            )}

                            {(d.status === 'ASSIGNED' || d.status === 'PICKED_UP') && (
                              <>
                                <button
                                  type="button"
                                  disabled={broadcastingGpsId === d.id}
                                  onClick={() => handleManualBroadcastGps(d.id)}
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-[#176B52]/30 bg-emerald-50/60 px-2.5 py-1.5 font-semibold text-[#176B52] hover:bg-emerald-100 disabled:opacity-60"
                                >
                                  {broadcastingGpsId === d.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Radio className="h-3.5 w-3.5" />
                                  )}
                                  {broadcastingGpsId === d.id ? 'Pinging...' : 'Send GPS'}
                                </button>

                                <div className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-[#172B3A]/20 bg-white px-2 py-1">
                                  <KeyRound className="h-3.5 w-3.5 text-[#176B52]" />
                                  <input
                                    type="text"
                                    maxLength={6}
                                    value={otpInputs[d.id] || ''}
                                    onChange={(e) =>
                                      setOtpInputs((prev) => ({
                                        ...prev,
                                        [d.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="6-digit OTP"
                                    className="w-24 font-mono text-xs focus:outline-none"
                                  />
                                </div>

                                {d.status === 'ASSIGNED' && (
                                  <button
                                    type="button"
                                    disabled={busyTransitionKey === `${d.id}:PICKED_UP`}
                                    onClick={() => handleTransition(d.id, 'PICKED_UP', true)}
                                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[#172B3A] px-3 py-1.5 font-semibold text-white disabled:opacity-60"
                                  >
                                    {busyTransitionKey === `${d.id}:PICKED_UP` && (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    )}
                                    <span>
                                      {busyTransitionKey === `${d.id}:PICKED_UP`
                                        ? 'Verifying...'
                                        : t.confirmPickupOtp}
                                    </span>
                                  </button>
                                )}

                                {d.status === 'PICKED_UP' && (
                                  <button
                                    type="button"
                                    disabled={busyTransitionKey === `${d.id}:COMPLETED`}
                                    onClick={() => handleTransition(d.id, 'COMPLETED', true)}
                                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[#F4A62A] px-3 py-1.5 font-bold text-[#172B3A] disabled:opacity-60"
                                  >
                                    {busyTransitionKey === `${d.id}:COMPLETED` && (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    )}
                                    <span>
                                      {busyTransitionKey === `${d.id}:COMPLETED`
                                        ? 'Verifying...'
                                        : t.confirmDeliveryOtp}
                                    </span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setConflictTarget(d)}
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                                >
                                  <AlertTriangle className="h-3 w-3" />
                                  Conflict
                                </button>
                              </>
                            )}

                            {d.status === 'COMPLETED' && (
                              <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#176B52]">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {d.escrowStatus || 'RELEASED'}
                              </span>
                            )}

                            {d.status === 'DISPUTED' && (
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                <span className="inline-flex items-center gap-1 font-mono font-semibold text-red-700">
                                  <Lock className="h-3.5 w-3.5" />
                                  FROZEN ({d.conflictStatus || 'OPEN'})
                                </span>
                                {d.conflictRaisedByRole === 'SENDER' &&
                                  !d.conflictCounterStatement &&
                                  d.conflictStatus !== 'RESOLVED' && (
                                    <button
                                      type="button"
                                      onClick={() => setCounterTarget(d)}
                                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-[#172B3A] px-2.5 py-1 text-[11px] font-semibold text-white"
                                    >
                                      <MessageSquareWarning className="h-3 w-3" />
                                      Counter-Statement
                                    </button>
                                  )}
                              </div>
                            )}
                            {(d.paymentDetails || d.escrowStatus !== 'AWAITING_PAYMENT') && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPaymentDetailsModal({
                                    deliverySummary: d.paymentDetails || null,
                                    lookup: d.paymentDetails
                                      ? null
                                      : {
                                          transactionType:
                                            d.requestType === 'RIDE' ? 'RIDE' : 'DELIVERY',
                                          referenceId: d.id,
                                          referenceCode: d.trackingCode,
                                          customerName: d.customerName,
                                          paymentMethod: d.paymentMethod,
                                          paymentStatus: d.escrowStatus,
                                          grossAmount: d.totalFee,
                                          taxAmount: d.taxAmount,
                                          escrowStatus: d.escrowStatus,
                                          createdAt: d.createdAt,
                                        },
                                    viewerRole: isAdmin ? 'ADMIN' : 'RECEIVER',
                                  })
                                }
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-[#176B52]/30 bg-emerald-50/60 px-2.5 py-1.5 font-semibold text-[#176B52] hover:bg-emerald-100"
                              >
                                <Receipt className="h-3.5 w-3.5" />
                                Payment Details
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Structured Conflict Modal */}
      {conflictTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-x-hidden bg-[#172B3A]/50 p-3 sm:p-4">
          <form
            onSubmit={handleOpenConflict}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto space-y-4 rounded-xl bg-white p-4 sm:p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold text-red-700">
              {t.reportTheftFreeze} · {conflictTarget.trackingCode}
            </h3>
            <p className="text-xs text-[#172B3A]/75">
              Freezing immediately locks Escrow payouts, notifies the Sender, and routes the conflict
              case to Platform Admin resolution.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#172B3A]/75">Conflict Category</label>
              <select
                value={conflictCategory}
                onChange={(e) => setConflictCategory(e.target.value)}
                className="mt-1 h-11 w-full min-w-0 max-w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-medium"
              >
                {CONFLICT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={3}
              value={conflictReason}
              onChange={(e) => setConflictReason(e.target.value)}
              placeholder="Describe suspected theft, OTP refusal, receiver absence, or route dispute..."
              className="w-full rounded-lg border border-[#172B3A]/20 p-3 text-xs"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConflictTarget(null)}
                className="min-h-[44px] rounded-lg border border-[#172B3A]/15 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingConflict}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {submittingConflict && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{submittingConflict ? 'Freezing Escrow...' : 'Freeze Escrow Now'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Driver Opposing Counter-Statement Modal */}
      {counterTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-x-hidden bg-[#172B3A]/50 p-3 sm:p-4">
          <form
            onSubmit={handleSubmitCounterStatement}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto space-y-4 rounded-xl bg-white p-4 sm:p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold text-[#172B3A]">
              Driver Counter-Statement · {counterTarget.trackingCode}
            </h3>
            <p className="text-xs text-[#172B3A]/75">
              Sender claim: <strong>{counterTarget.disputeReason}</strong>
            </p>
            <textarea
              required
              rows={3}
              value={counterText}
              onChange={(e) => setCounterText(e.target.value)}
              placeholder="Provide GPS evidence, handover notes, or receiver refusal details for Admin review..."
              className="w-full rounded-lg border border-[#172B3A]/20 p-3 text-xs"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setCounterTarget(null)}
                className="min-h-[44px] rounded-lg border border-[#172B3A]/15 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingCounter}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {submittingCounter && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{submittingCounter ? 'Submitting...' : 'Submit Counter-Statement'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
      <PaymentDetailsModal
        open={Boolean(paymentDetailsModal)}
        deliverySummary={paymentDetailsModal?.deliverySummary}
        lookup={paymentDetailsModal?.lookup}
        viewerRole={paymentDetailsModal?.viewerRole || 'RECEIVER'}
        onClose={() => setPaymentDetailsModal(null)}
      />
    </div>
  );
};

