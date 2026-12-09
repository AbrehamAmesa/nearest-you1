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
import {
  parseEntityId,
  type DeliveryGroupRecord,
  type DeliveryPaymentSummary,
  type DeliveryRecord,
  type GroupDeliveryPolicy,
  type GroupDeliveryQuote,
  type KnownLocationRecord,
  type PaymentInitTarget,
  type PlatformPolicy,
} from '../types/nearestyou.ts';
import { extractSubCitiesFromKnownLocations, formatEtb } from '../utils/geo.ts';
import { TRANSLATIONS, translateRole, translateStatus, type AppLanguage } from '../utils/i18n.ts';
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

const CONFLICT_CATEGORY_IDS = [
  'PARCEL_MISSING_OR_STOLEN',
  'DAMAGED_GOODS',
  'HANDOVER_OTP_REFUSAL',
  'NO_SHOW_OR_DELAY',
  'FARE_OR_ROUTE_DISPUTE',
] as const;

const DELIVERY_COPY: Record<
  AppLanguage,
  {
    vehicles: Record<'MOTORCYCLE' | 'CAR' | 'VAN' | 'TRUCK', string>;
    cashLabel: string;
    conflictCategories: Record<(typeof CONFLICT_CATEGORY_IDS)[number], string>;
    gpsDetecting: string;
    gpsFallbackCenter: string;
    gpsAcquiring: string;
    gpsBlocked: string;
    gpsLivePrefix: string;
    gpsActiveHub: string;
    packagePlaceholder: string;
    deliveryModeHeader: string;
    checkingCorridor: string;
    pinRouteToQuote: string;
    batchNearbyHint: string;
    matchingBatchPrefix: string;
    opensBatchOn: string;
    maxWaitSuffix: string;
    dispatchingRequest: string;
    groupShareDiscount: string;
    activeEscrowTitle: string;
    receiverPrefix: string;
    valuePrefix: string;
    verifiedWord: string;
    completePaymentPrefix: string;
    paymentWord: string;
    paymentDetailsBtn: string;
    openPaymentDetailsBtn: string;
    liveTrackTitle: string;
    liveTrackDesc: string;
    yourDispatches: string;
    trackingCodeLabel: string;
    receiverPhoneTrackLabel: string;
    connecting: string;
    startLiveTrackBtn: string;
    viewerWord: string;
    escrowWord: string;
    driverWord: string;
    waitingNearestPartner: string;
    receiverOtpTitle: string;
    receiverOtpHint: string;
    senderOtpTitle: string;
    senderOtpHint: string;
    nearestLimitPrefix: string;
    adminConfigured: string;
    earningsAccountLabel: string;
    payoutNotConfigured: string;
    selectHubPlaceholder: (count: number) => string;
    locatingGps: string;
    refreshGps: string;
    onlineBroadcasting: string;
    offlineWord: string;
    signInPartnerMsg: (km: number) => string;
    verifiedPartnerTitle: string;
    verifiedPartnerDesc: (km: number) => string;
    scanningQueue: (km: number) => string;
    groupedBatchesTitle: (n: number) => string;
    groupedBatchesDesc: string;
    ordersWord: string;
    optimizedRouteWord: string;
    savedRidersWord: string;
    hideRouteMap: string;
    showRouteMap: string;
    claimFullBatch: string;
    formingWindowUntil: string;
    dispatchWord: string;
    stopWord: string;
    otpPlaceholder: string;
    markPickedUp: string;
    markDelivered: string;
    noUngroupedQueue: (km: number) => string;
    toPickupSuffix: string;
    fromGpsSuffix: string;
    claiming: string;
    sendingGps: string;
    pinging: string;
    broadcastLiveGps: string;
    sendGpsBtn: string;
    enterHandoverOtp: string;
    verifyingPickup: string;
    releasingEscrow: string;
    verifying: string;
    openConflictFreeze: string;
    conflictBtn: string;
    conflictFrozen: string;
    frozenLabel: string;
    submitCounterBtn: string;
    counterBtn: string;
    thRefEscrow: string;
    thRouteValue: string;
    thNearestVehicle: string;
    thFeeVat: string;
    thStatus: string;
    thHandover: string;
    conflictModalDesc: string;
    conflictCatLabel: string;
    conflictReasonPh: string;
    freezingEscrow: string;
    freezeEscrowNow: string;
    counterModalTitle: string;
    senderClaimLabel: string;
    counterPh: string;
    submittingText: string;
    submitCounterStatement: string;
    signInBtn: string;
    signUpBtn: string;
    minUnit: string;
    hubAriaLabel: string;
    pickupFallback: string;
    destFallback: string;
    rideWord: string;
    deliveryWord: string;
    gpsPingSent: (lat: number, lng: number) => string;
    trackFetchFailed: string;
    enterTrackingFirst: string;
    selectPinsFirst: string;
    failedSubmitRequest: string;
    dispatchedSuccess: (code: string, fee: string, pickupOtp: string, deliveryOtp: string) => string;
    requestFailed: string;
    dispatchTitle: (kind: string, code: string) => string;
    groupClaimed: string;
    groupClaimFailed: string;
    enterStopOtp: string;
    stopUpdated: (status: string) => string;
    stopUpdateFailed: string;
    enterHandoverOtpErr: string;
    assignmentUpdated: (status: string, escrow: string) => string;
    transitionRejected: string;
    networkErrorUpdate: string;
    conflictOpened: (code: string) => string;
    couldNotFreeze: string;
    networkErrorConflict: string;
    counterRecorded: (code: string) => string;
    couldNotSubmitCounter: string;
    networkErrorCounter: string;
    feeSharingRules: Record<string, string>;
  }
> = {
  en: {
    vehicles: { MOTORCYCLE: 'Motorcycle', CAR: 'Car', VAN: 'Van', TRUCK: 'Truck' },
    cashLabel: 'Cash',
    conflictCategories: {
      PARCEL_MISSING_OR_STOLEN: 'Parcel Missing / Suspected Theft',
      DAMAGED_GOODS: 'Damaged or Tampered Package',
      HANDOVER_OTP_REFUSAL: 'Receiver/Sender OTP Handover Refusal',
      NO_SHOW_OR_DELAY: 'Severe Delay or No-Show',
      FARE_OR_ROUTE_DISPUTE: 'Route Deviation / Fare Dispute',
    },
    gpsDetecting: 'Detecting GPS...',
    gpsFallbackCenter: 'Using Addis fallback center (manual hub selector available)',
    gpsAcquiring: 'Acquiring live GPS...',
    gpsBlocked: 'GPS permission blocked; select hub or tap Refresh GPS',
    gpsLivePrefix: 'Live GPS',
    gpsActiveHub: 'Active Hub GPS',
    packagePlaceholder: 'e.g., Sealed electronics box #44, 2.5 kg',
    deliveryModeHeader: 'Delivery Mode · Standard vs Same-Road Group',
    checkingCorridor: 'Checking route corridor...',
    pinRouteToQuote: 'Pin route to quote',
    batchNearbyHint: 'Batch with nearby same-road orders',
    matchingBatchPrefix: 'Matching open batch',
    opensBatchOn: 'Opens batch on',
    maxWaitSuffix: 'min wait',
    dispatchingRequest: 'Dispatching request...',
    groupShareDiscount: 'Group Road Share Discount',
    activeEscrowTitle: 'Active Escrow Dispatches & Security OTP Codes',
    receiverPrefix: 'Receiver',
    valuePrefix: 'Value',
    verifiedWord: 'Verified',
    completePaymentPrefix: 'Complete',
    paymentWord: 'Payment',
    paymentDetailsBtn: 'Payment Details',
    openPaymentDetailsBtn: 'Open Payment Details',
    liveTrackTitle: 'Real-Time Sender & Receiver Driver Tracking',
    liveTrackDesc:
      'Both Sender and Receiver can track the assigned driver live on OpenStreetMap. Receivers without an account enter the Tracking Code plus their registered Receiver Phone number.',
    yourDispatches: 'Your dispatches:',
    trackingCodeLabel: 'Delivery Tracking Code',
    receiverPhoneTrackLabel: 'Receiver Phone (Required for Guest Receiver)',
    connecting: 'Connecting...',
    startLiveTrackBtn: 'Start 5s Live Tracking',
    viewerWord: 'Viewer',
    escrowWord: 'Escrow',
    driverWord: 'Driver',
    waitingNearestPartner: 'Waiting for nearest <5 km partner',
    receiverOtpTitle: 'Receiver Delivery Verification OTP',
    receiverOtpHint:
      'Share this 6-digit code with the driver ONLY upon physically inspecting and receiving the parcel.',
    senderOtpTitle: 'Sender Pickup Handover OTP',
    senderOtpHint: 'Visible strictly to the Sender. Never shared with Receiver.',
    nearestLimitPrefix: 'Nearest visibility limit:',
    adminConfigured: '(Admin-configured)',
    earningsAccountLabel: 'Your Earnings Account:',
    payoutNotConfigured:
      'Not configured yet — open Account Profile → Payout Account to receive Chapa & Payo settlements directly.',
    selectHubPlaceholder: (count) => `Select Known Location GPS Hub (${count})...`,
    locatingGps: 'Locating GPS...',
    refreshGps: 'Refresh GPS',
    onlineBroadcasting: 'Online & Broadcasting GPS',
    offlineWord: 'Offline',
    signInPartnerMsg: (km) =>
      `Sign in with Email & Password or Google to view live delivery & ride assignments within ${km} km.`,
    verifiedPartnerTitle: 'Fayda + Liveness + Peer QR Verified Delivery Partner Required',
    verifiedPartnerDesc: (km) =>
      `Anti-theft policy requires Provider KYC verification (including 10-minute Peer QR authentication & role-based approval) or the DELIVERY_PARTNER role before open dispatch jobs within ${km} km become visible.`,
    scanningQueue: (km) => `Scanning dispatch queue within ${km} km...`,
    groupedBatchesTitle: (n) => `Grouped Same-Road Route Batches (${n})`,
    groupedBatchesDesc:
      'One optimized multi-stop trip along the same road corridor. Claim a ready batch and advance stops #1 → #N in order.',
    ordersWord: 'orders',
    optimizedRouteWord: 'km optimized route',
    savedRidersWord: 'Saved riders',
    hideRouteMap: 'Hide Multi-Stop Route Map',
    showRouteMap: 'Show Multi-Stop Route Map',
    claimFullBatch: 'Claim Full Route Batch',
    formingWindowUntil: 'Forming window open until',
    dispatchWord: 'dispatch',
    stopWord: 'Stop',
    otpPlaceholder: '6-digit OTP',
    markPickedUp: 'Mark Picked Up',
    markDelivered: 'Mark Delivered',
    noUngroupedQueue: (km) =>
      `No individual ungrouped delivery requests currently within ${km} km of your GPS position.`,
    toPickupSuffix: 'km to pickup',
    fromGpsSuffix: 'km from your GPS',
    claiming: 'Claiming...',
    sendingGps: 'Sending GPS...',
    pinging: 'Pinging...',
    broadcastLiveGps: 'Broadcast Live GPS',
    sendGpsBtn: 'Send GPS',
    enterHandoverOtp: 'Enter 6-digit Handover OTP',
    verifyingPickup: 'Verifying Pickup OTP...',
    releasingEscrow: 'Releasing Escrow...',
    verifying: 'Verifying...',
    openConflictFreeze: 'Open Conflict / Freeze',
    conflictBtn: 'Conflict',
    conflictFrozen: 'CONFLICT FROZEN',
    frozenLabel: 'FROZEN',
    submitCounterBtn: 'Submit Driver Counter-Statement',
    counterBtn: 'Counter-Statement',
    thRefEscrow: 'Ref & Escrow',
    thRouteValue: 'Route & Declared Value',
    thNearestVehicle: 'Nearest Pickup & Vehicle',
    thFeeVat: 'Fee (incl. VAT)',
    thStatus: 'Status',
    thHandover: 'Live GPS & OTP Handover',
    conflictModalDesc:
      'Freezing immediately locks Escrow payouts, notifies the Sender, and routes the conflict case to Platform Admin resolution.',
    conflictCatLabel: 'Conflict Category',
    conflictReasonPh: 'Describe suspected theft, OTP refusal, receiver absence, or route dispute...',
    freezingEscrow: 'Freezing Escrow...',
    freezeEscrowNow: 'Freeze Escrow Now',
    counterModalTitle: 'Driver Counter-Statement',
    senderClaimLabel: 'Sender claim:',
    counterPh:
      'Provide GPS evidence, handover notes, or receiver refusal details for Admin review...',
    submittingText: 'Submitting...',
    submitCounterStatement: 'Submit Counter-Statement',
    signInBtn: 'Sign In',
    signUpBtn: 'Sign Up',
    minUnit: 'min',
    hubAriaLabel: 'Known Location GPS Hub',
    pickupFallback: 'Pickup',
    destFallback: 'Destination',
    rideWord: 'Ride',
    deliveryWord: 'Delivery',
    gpsPingSent: (lat, lng) => `Live GPS ping sent (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    trackFetchFailed: 'Tracking fetch failed.',
    enterTrackingFirst: 'Enter a Delivery Tracking Code (e.g., NY-DEL-...) first.',
    selectPinsFirst: 'Select or pin both Start (Pickup) and Destination locations on the map first.',
    failedSubmitRequest: 'Failed to submit request.',
    dispatchedSuccess: (code, fee, pickupOtp, deliveryOtp) =>
      `${code} dispatched (${fee}). Pickup OTP: ${pickupOtp} · Receiver OTP: ${deliveryOtp}`,
    requestFailed: 'Request failed.',
    dispatchTitle: (kind, code) => `${kind} Dispatch ${code}`,
    groupClaimed: 'Grouped road route claimed! Follow stops #1, #2, ... in sequence.',
    groupClaimFailed: 'Could not claim grouped route.',
    enterStopOtp: 'Enter the 6-digit handover OTP for this stop first.',
    stopUpdated: (status) => `Route stop updated to ${status}.`,
    stopUpdateFailed: 'Could not update stop status.',
    enterHandoverOtpErr: 'Enter the 6-digit handover OTP code first.',
    assignmentUpdated: (status, escrow) => `Assignment updated to ${status}${escrow ? ` (${escrow})` : ''}.`,
    transitionRejected: 'Transition rejected.',
    networkErrorUpdate: 'Network error updating delivery assignment.',
    conflictOpened: (code) => `Conflict opened & Escrow frozen on ${code}.`,
    couldNotFreeze: 'Could not freeze escrow.',
    networkErrorConflict: 'Network error reporting conflict.',
    counterRecorded: (code) => `Driver counter-statement recorded for ${code}.`,
    couldNotSubmitCounter: 'Could not submit counter-statement.',
    networkErrorCounter: 'Network error submitting counter-statement.',
    feeSharingRules: {
      EQUAL_SPLIT: 'EQUAL SPLIT',
      DISTANCE_PROPORTIONAL: 'DISTANCE SPLIT',
      WEIGHTED_SPLIT: 'WEIGHTED SPLIT',
    },
  },
  am: {
    vehicles: { MOTORCYCLE: 'ሞተርሳይክል', CAR: 'መኪና', VAN: 'ቫን', TRUCK: 'ከባድ መኪና' },
    cashLabel: 'ጥሬ ገንዘብ',
    conflictCategories: {
      PARCEL_MISSING_OR_STOLEN: 'እቃ ጠፍቷል / የስርቆት ጥርጣሬ',
      DAMAGED_GOODS: 'የተበላሸ ወይም የተከፈተ እቃ',
      HANDOVER_OTP_REFUSAL: 'የOTP ርክክብ ፈቃደኛ አለመሆን',
      NO_SHOW_OR_DELAY: 'ከፍተኛ መዘግየት ወይም አለመምጣት',
      FARE_OR_ROUTE_DISPUTE: 'የመንገድ ለውጥ / የዋጋ አለመግባባት',
    },
    gpsDetecting: 'GPS በመፈለግ ላይ...',
    gpsFallbackCenter: 'የአዲስ አበባ መነሻ ቦታ ጥቅም ላይ ውሏል',
    gpsAcquiring: 'የቀጥታ GPS በማግኘት ላይ...',
    gpsBlocked: 'የGPS ፈቃድ ተከልክሏል፤ ማዕከል ይምረጡ ወይም GPS ያድሱ',
    gpsLivePrefix: 'ቀጥታ GPS',
    gpsActiveHub: 'የተመረጠ ማዕከል GPS',
    packagePlaceholder: 'ለምሳሌ፡ የታሸገ የኤሌክትሮኒክስ ሳጥን #44፣ 2.5 ኪ.ግ',
    deliveryModeHeader: 'የማድረስ አማራጭ · መደበኛ እና የጋራ መንገድ',
    checkingCorridor: 'የመንገድ መስመር በመፈተሽ ላይ...',
    pinRouteToQuote: 'ዋጋ ለማየት መንገድ ይምረጡ',
    batchNearbyHint: 'በአቅራቢያ ያሉ ተመሳሳይ መንገድ ትዕዛዞችን ያዋህዱ',
    matchingBatchPrefix: 'ክፍት የጋራ ጉዞ ተገኝቷል',
    opensBatchOn: 'አዲስ የጋራ ጉዞ ይከፈታል በ',
    maxWaitSuffix: 'ደቂቃ ከፍተኛ ቆይታ',
    dispatchingRequest: 'ጥያቄ በመላክ ላይ...',
    groupShareDiscount: 'የጋራ መንገድ ቅናሽ',
    activeEscrowTitle: 'ንቁ የኤስክሮ መላኪያዎች እና የደህንነት OTP ኮዶች',
    receiverPrefix: 'ተቀባይ',
    valuePrefix: 'የእቃው ዋጋ',
    verifiedWord: 'ተረጋግጧል',
    completePaymentPrefix: 'ክፍያ ይፈጽሙ',
    paymentWord: 'ክፍያ',
    paymentDetailsBtn: 'የክፍያ ዝርዝር',
    openPaymentDetailsBtn: 'የክፍያ ዝርዝር ይክፈቱ',
    liveTrackTitle: 'የቀጥታ የአሽከርካሪ መከታተያ (ለላኪ እና ተቀባይ)',
    liveTrackDesc:
      'ላኪ እና ተቀባይ የተመደበውን አሽከርካሪ በOpenStreetMap በቀጥታ መከታተል ይችላሉ። አካውንት የሌለው ተቀባይ የመከታተያ ኮድ እና ስልክ ቁጥር ያስገባል።',
    yourDispatches: 'የእርስዎ መላኪያዎች:',
    trackingCodeLabel: 'የመከታተያ ኮድ',
    receiverPhoneTrackLabel: 'የተቀባይ ስልክ (ለእንግዳ ተቀባይ ግዴታ)',
    connecting: 'በመገናኘት ላይ...',
    startLiveTrackBtn: 'የ5 ሰከንድ ቀጥታ ክትትል ጀምር',
    viewerWord: 'ተመልካች',
    escrowWord: 'ኤስክሮ',
    driverWord: 'አሽከርካሪ',
    waitingNearestPartner: 'በ<5 ኪ.ሜ ቅርብ አጋር በመጠባበቅ ላይ',
    receiverOtpTitle: 'የተቀባይ መረከቢያ OTP ኮድ',
    receiverOtpHint: 'እቃውን በአካል አይተው ሲረከቡ ብቻ ይህን ባለ 6-አሃዝ ኮድ ለአሽከርካሪው ይስጡ።',
    senderOtpTitle: 'የላኪ መስጫ OTP ኮድ',
    senderOtpHint: 'ለላኪው ብቻ የሚታይ። ለተቀባይ አይጋራም።',
    nearestLimitPrefix: 'የቅርበት ወሰን:',
    adminConfigured: '(በአስተዳዳሪ የተቀመጠ)',
    earningsAccountLabel: 'የገቢ መቀበያ ሂሳብ:',
    payoutNotConfigured: 'ገና አልተሞላም — በመገለጫ → የክፍያ ሂሳብ የChapa እና Payo ሂሳብዎን ያስገቡ።',
    selectHubPlaceholder: (count) => `የታወቀ የGPS ማዕከል ይምረጡ (${count})...`,
    locatingGps: 'GPS በመፈለግ ላይ...',
    refreshGps: 'GPS አድስ',
    onlineBroadcasting: 'መስመር ላይ (GPS በመላክ ላይ)',
    offlineWord: 'ከመስመር ውጭ',
    signInPartnerMsg: (km) => `በ${km} ኪ.ሜ ክልል ውስጥ ያሉ ስራዎችን ለማየት በኢሜይል ወይም በGoogle ይግቡ።`,
    verifiedPartnerTitle: 'በፋይዳ + ካሜራ + QR የተረጋገጠ አጋር ያስፈልጋል',
    verifiedPartnerDesc: (km) =>
      `በ${km} ኪ.ሜ ክልል ያሉ መላኪያዎችን ለመቀበል የአቅራቢ KYC ማረጋገጫ ወይም DELIVERY_PARTNER ሚና ያስፈልጋል።`,
    scanningQueue: (km) => `በ${km} ኪ.ሜ ክልል ያሉ መላኪያዎችን በመፈተሽ ላይ...`,
    groupedBatchesTitle: (n) => `የጋራ መንገድ የመላኪያ ስብስቦች (${n})`,
    groupedBatchesDesc: 'በአንድ መንገድ ላይ የተዋሀዱ ተከታታይ ማቆሚያዎች። ስብስቡን ወስደው ከ#1 እስከ #N ያጠናቅቁ።',
    ordersWord: 'ትዕዛዞች',
    optimizedRouteWord: 'ኪ.ሜ የተሻለ መስመር',
    savedRidersWord: 'የተቆጠበ ገንዘብ',
    hideRouteMap: 'የመንገድ ካርታ ደብቅ',
    showRouteMap: 'የመንገድ ካርታ አሳይ',
    claimFullBatch: 'ሙሉ የመንገድ ስብስብ ውሰድ',
    formingWindowUntil: 'መጠበቂያ ጊዜ እስከ',
    dispatchWord: 'መላክ',
    stopWord: 'ማቆሚያ',
    otpPlaceholder: 'ባለ 6-አሃዝ OTP',
    markPickedUp: 'ተረክቤያለሁ',
    markDelivered: 'አድርሻለሁ',
    noUngroupedQueue: (km) => `በአሁኑ ጊዜ በ${km} ኪ.ሜ ክልል ውስጥ ነጠላ የመላኪያ ጥያቄ የለም።`,
    toPickupSuffix: 'ኪ.ሜ እስከ መነሻ',
    fromGpsSuffix: 'ኪ.ሜ ከGPSዎ',
    claiming: 'በመውሰድ ላይ...',
    sendingGps: 'GPS በመላክ ላይ...',
    pinging: 'በመላክ ላይ...',
    broadcastLiveGps: 'ቀጥታ GPS ላክ',
    sendGpsBtn: 'GPS ላክ',
    enterHandoverOtp: 'ባለ 6-አሃዝ OTP ያስገቡ',
    verifyingPickup: 'የመነሻ OTP በማረጋገጥ ላይ...',
    releasingEscrow: 'ኤስክሮ በመልቀቅ ላይ...',
    verifying: 'በማረጋገጥ ላይ...',
    openConflictFreeze: 'ቅሬታ ክፈት / ገንዘብ አግድ',
    conflictBtn: 'ቅሬታ',
    conflictFrozen: 'ኤስክሮ ታግዷል',
    frozenLabel: 'ታግዷል',
    submitCounterBtn: 'የአሽከርካሪ መልስ ላክ',
    counterBtn: 'መልስ ላክ',
    thRefEscrow: 'ኮድ እና ኤስክሮ',
    thRouteValue: 'መንገድ እና ዋጋ',
    thNearestVehicle: 'ቅርበት እና ተሽከርካሪ',
    thFeeVat: 'ክፍያ (ታክስ ጨምሮ)',
    thStatus: 'ሁኔታ',
    thHandover: 'ቀጥታ GPS እና OTP',
    conflictModalDesc: 'ገንዘብ ሲታገድ የኤስክሮ ክፍያ ይቆማል፣ ላኪው ይነገረዋል እንዲሁም ጉዳዩ ለአስተዳዳሪ ይተላለፋል።',
    conflictCatLabel: 'የቅሬታ ምድብ',
    conflictReasonPh: 'የስርቆት ጥርጣሬ፣ የOTP እምቢታ ወይም የመንገድ አለመግባባትን ይግለጹ...',
    freezingEscrow: 'ኤስክሮ በማገድ ላይ...',
    freezeEscrowNow: 'ኤስክሮን አሁን አግድ',
    counterModalTitle: 'የአሽከርካሪ መልስ',
    senderClaimLabel: 'የላኪው ቅሬታ:',
    counterPh: 'ለአስተዳዳሪ ግምገማ የGPS ማስረጃ ወይም የርክክብ ዝርዝር ያስገቡ...',
    submittingText: 'በመላክ ላይ...',
    submitCounterStatement: 'መልስ አስገባ',
    signInBtn: 'ግባ',
    signUpBtn: 'ተመዝገብ',
    minUnit: 'ደቂቃ',
    hubAriaLabel: 'የታወቀ የGPS ማዕከል',
    pickupFallback: 'መነሻ',
    destFallback: 'መድረሻ',
    rideWord: 'ጉዞ',
    deliveryWord: 'መላኪያ',
    gpsPingSent: (lat, lng) => `ቀጥታ GPS ተልኳል (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    trackFetchFailed: 'የክትትል መረጃ ማምጣት አልተቻለም።',
    enterTrackingFirst: 'መጀመሪያ የመላኪያ መከታተያ ኮድ (ለምሳሌ NY-DEL-...) ያስገቡ።',
    selectPinsFirst: 'መጀመሪያ በካርታው ላይ የመነሻ እና የመድረሻ ቦታዎችን ይምረጡ።',
    failedSubmitRequest: 'ጥያቄውን መላክ አልተቻለም።',
    dispatchedSuccess: (code, fee, pickupOtp, deliveryOtp) =>
      `${code} ተልኳል (${fee})። የመነሻ OTP: ${pickupOtp} · የተቀባይ OTP: ${deliveryOtp}`,
    requestFailed: 'ጥያቄው አልተሳካም።',
    dispatchTitle: (kind, code) => `${kind} ${code}`,
    groupClaimed: 'የጋራ መንገድ ጉዞ ተይዟል! ማቆሚያ #1, #2, ... በቅደም ተከተል ይከተሉ።',
    groupClaimFailed: 'የጋራ ጉዞውን መያዝ አልተቻለም።',
    enterStopOtp: 'መጀመሪያ ለዚህ ማቆሚያ ባለ 6-አሃዝ OTP ያስገቡ።',
    stopUpdated: (status) => `ማቆሚያው ወደ ${status} ተቀይሯል።`,
    stopUpdateFailed: 'የማቆሚያውን ሁኔታ ማዘመን አልተቻለም።',
    enterHandoverOtpErr: 'መጀመሪያ ባለ 6-አሃዝ የርክክብ OTP ኮድ ያስገቡ።',
    assignmentUpdated: (status, escrow) => `ተግባሩ ወደ ${status} ተቀይሯል${escrow ? ` (${escrow})` : ''}።`,
    transitionRejected: 'ለውጡ ተቀባይነት አላገኘም።',
    networkErrorUpdate: 'መላኪያውን በማዘመን ላይ የኔትወርክ ስህተት።',
    conflictOpened: (code) => `በ${code} ላይ ቅሬታ ተከፍቷል እና ኤስክሮ ታግዷል።`,
    couldNotFreeze: 'ኤስክሮን ማገድ አልተቻለም።',
    networkErrorConflict: 'ቅሬታ በመላክ ላይ የኔትወርክ ስህተት።',
    counterRecorded: (code) => `ለ${code} የአሽከርካሪ መልስ ተመዝግቧል።`,
    couldNotSubmitCounter: 'መልስ መላክ አልተቻለም።',
    networkErrorCounter: 'መልስ በመላክ ላይ የኔትወርክ ስህተት።',
    feeSharingRules: {
      EQUAL_SPLIT: 'እኩል ክፍፍል',
      DISTANCE_PROPORTIONAL: 'በርቀት ክፍፍል',
      WEIGHTED_SPLIT: 'በክብደት ክፍፍል',
    },
  },
  om: {
    vehicles: { MOTORCYCLE: 'Mootar Saayikilii', CAR: 'Konkolaataa', VAN: 'Vaanii', TRUCK: 'Konkolaataa Guddaa' },
    cashLabel: 'Maallaqa Callaa',
    conflictCategories: {
      PARCEL_MISSING_OR_STOLEN: 'Meesshan Badeera / Shakkii Hannaa',
      DAMAGED_GOODS: 'Meeshaa Miidhame ykn Baname',
      HANDOVER_OTP_REFUSAL: 'Wal-harkaa Fuudhinsa OTP Didamuu',
      NO_SHOW_OR_DELAY: 'Turinsa Guddaa ykn Dhufuu Dhiisuu',
      FARE_OR_ROUTE_DISPUTE: 'Wal-dhabdee Daandii / Gatii',
    },
    gpsDetecting: 'GPS barbaadaa jira...',
    gpsFallbackCenter: 'Giddugala Finfinnee fayyadamaa jira',
    gpsAcquiring: 'GPS kallattii argachaa jira...',
    gpsBlocked: 'Hayyamni GPS cufameera; giddugala filadhu ykn GPS haaromsi',
    gpsLivePrefix: 'GPS Kallattii',
    gpsActiveHub: 'Giddugala Filatame GPS',
    packagePlaceholder: 'Fakkeenyaaf: Saanduqa elektirooniksii #44, 2.5 kg',
    deliveryModeHeader: 'Haala Geejjibaa · Idilee fi Garee Daandii Tokkoo',
    checkingCorridor: 'Sarara daandii sakatta’aa jira...',
    pinRouteToQuote: 'Gatii arguuf daandii qabsiisi',
    batchNearbyHint: 'Ajaja daandii tokko irraa dhihoo jiran waliin qindeessi',
    matchingBatchPrefix: 'Garee banaa walsimu',
    opensBatchOn: 'Garee haaraa bana irra',
    maxWaitSuffix: 'daq. turtii olaanaa',
    dispatchingRequest: 'Gaaffii ergaa jira...',
    groupShareDiscount: 'Hir’ina Qoodinsa Daandii Garee',
    activeEscrowTitle: 'Ergaa Iskiroo Hojii Irraa fi Koodii Nageenyaa OTP',
    receiverPrefix: 'Fudhataa',
    valuePrefix: 'Gatii Meeshaa',
    verifiedWord: 'Mirkanaa’eera',
    completePaymentPrefix: 'Kaffaltii Xumuri',
    paymentWord: 'Kaffaltii',
    paymentDetailsBtn: 'Ibsa Kaffaltii',
    openPaymentDetailsBtn: 'Ibsa Kaffaltii Bani',
    liveTrackTitle: 'Hordoffii Konkolaachisaa Kallattii (Ergaa fi Fudhataaf)',
    liveTrackDesc:
      'Ergaanii fi fudhatan OpenStreetMap irratti konkolaachisaa kallattiin hordofuu danda’u. Fudhatan akkaawuntii hin qabne koodii hordoffii fi lakkoofsa bilbilaa galcha.',
    yourDispatches: 'Ergaawwan kee:',
    trackingCodeLabel: 'Koodii Hordoffii Geejjibaa',
    receiverPhoneTrackLabel: 'Bilbila Fudhataa (Keessummaaf dirqama)',
    connecting: 'Wal-quunnamaa jira...',
    startLiveTrackBtn: 'Hordoffii Kallattii Sek. 5 Jalqabi',
    viewerWord: 'Ilaalaa',
    escrowWord: 'Iskiroo',
    driverWord: 'Konkolaachisaa',
    waitingNearestPartner: 'Hojjetaa <5 km dhihoo eegaa jira',
    receiverOtpTitle: 'OTP Mirkaneessa Fudhataa',
    receiverOtpHint: 'Meeshaa qaamaan ilaaltee erga fudhattee booda QOFA koodii kana konkolaachisaaf kenni.',
    senderOtpTitle: 'OTP Kenninsa Ergaa',
    senderOtpHint: 'Ergaaf qofa mul’ata. Fudhataaf hin qoodamu.',
    nearestLimitPrefix: 'Daangaa dhiheenyaa:',
    adminConfigured: '(Bulchaan qindaa’e)',
    earningsAccountLabel: 'Akkaawuntii Galii Keetii:',
    payoutNotConfigured: 'Hin qindaa’in — Chapa fi Payo argachuuf Eenyummaa → Akkaawuntii Kaffaltii guuti.',
    selectHubPlaceholder: (count) => `Giddugala GPS Beekamaa Filadhu (${count})...`,
    locatingGps: 'GPS barbaadaa jira...',
    refreshGps: 'GPS Haaromsi',
    onlineBroadcasting: 'Toora Irra (GPS Ergaa Jira)',
    offlineWord: 'Toora Ala',
    signInPartnerMsg: (km) => `Hojiiwwan ${km} km keessa jiran arguuf Iimeelii ykn Google’n seeni.`,
    verifiedPartnerTitle: 'Hojjetaa Geejjibaa Fayda + Kaameeraa + QRn Mirkanaa’e Barbaachisa',
    verifiedPartnerDesc: (km) =>
      `Hojiiwwan ${km} km keessa jiran arguuf mirkaneessi KYC kennituu ykn gaheen DELIVERY_PARTNER ni barbaachisa.`,
    scanningQueue: (km) => `Hojiiwwan ${km} km keessa jiran barbaadaa jira...`,
    groupedBatchesTitle: (n) => `Garee Daandii Tokkoo (${n})`,
    groupedBatchesDesc: 'Imala qindaa’aa buufata hedduu qabu. Garee fudhadhuutii buufata #1 → #N tartiibaan raawwadhu.',
    ordersWord: 'ajajoota',
    optimizedRouteWord: 'km daandii qindaa’e',
    savedRidersWord: 'Qusannaa maamiltootaa',
    hideRouteMap: 'Kaartaa Daandii Dhoksi',
    showRouteMap: 'Kaartaa Daandii Agarsiisi',
    claimFullBatch: 'Garee Daandii Guutuu Fudhadhu',
    formingWindowUntil: 'Yeroon eeggannoo hanga',
    dispatchWord: 'erguu',
    stopWord: 'Buufata',
    otpPlaceholder: 'OTP dijiitii 6',
    markPickedUp: 'Fudhadheera',
    markDelivered: 'Geessera',
    noUngroupedQueue: (km) => `Yeroo ammaa naannoo GPS keetii ${km} km keessatti ajajni kophaa hin jiru.`,
    toPickupSuffix: 'km gara ka’umsaa',
    fromGpsSuffix: 'km GPS keetirraa',
    claiming: 'Fudhachaa jira...',
    sendingGps: 'GPS ergaa jira...',
    pinging: 'Ergaa jira...',
    broadcastLiveGps: 'GPS Kallattii Ergi',
    sendGpsBtn: 'GPS Ergi',
    enterHandoverOtp: 'OTP dijiitii 6 galchi',
    verifyingPickup: 'OTP ka’umsaa mirkaneessaa jira...',
    releasingEscrow: 'Iskiroo gadhiisaa jira...',
    verifying: 'Mirkaneessaa jira...',
    openConflictFreeze: 'Wal-dhabdee Bani / Maallaqa Qabi',
    conflictBtn: 'Wal-dhabdee',
    conflictFrozen: 'ISKIROON QABAMEERA',
    frozenLabel: 'QABAMEERA',
    submitCounterBtn: 'Deebii Konkolaachisaa Ergi',
    counterBtn: 'Deebii Ergi',
    thRefEscrow: 'Koodii fi Iskiroo',
    thRouteValue: 'Daandii fi Gatii',
    thNearestVehicle: 'Dhiheenyaa fi Konkolaataa',
    thFeeVat: 'Kaffaltii (VAT dabalatee)',
    thStatus: 'Haala',
    thHandover: 'GPS Kallattii fi OTP',
    conflictModalDesc: 'Qabuun yeruma sanatti kaffaltii Iskiroo dhaaba, ergaaf beeksisa erga akkasumas gara Bulchaatti dabarsa.',
    conflictCatLabel: 'Gosa Wal-dhabdee',
    conflictReasonPh: 'Shakkii hannaa, diddaa OTP, ykn wal-dhabdee daandii ibsi...',
    freezingEscrow: 'Iskiroo qabaa jira...',
    freezeEscrowNow: 'Amma Iskiroo Qabi',
    counterModalTitle: 'Deebii Konkolaachisaa',
    senderClaimLabel: 'Himannaa ergaa:',
    counterPh: 'Ragaa GPS ykn ibsa wal-harkaa fuudhinsaa Bulchaaf galchi...',
    submittingText: 'Ergaa jira...',
    submitCounterStatement: 'Deebii Galchi',
    signInBtn: 'Seeni',
    signUpBtn: 'Galmaa’i',
    minUnit: 'daq.',
    hubAriaLabel: 'Giddugala GPS Beekamaa',
    pickupFallback: 'Ka’umsa',
    destFallback: 'Ga’umsa',
    rideWord: 'Imala',
    deliveryWord: 'Geejjiba',
    gpsPingSent: (lat, lng) => `GPS kallattii ergameera (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    trackFetchFailed: 'Odeeffannoo hordoffii fiduun hin danda’amne.',
    enterTrackingFirst: 'Jalqaba Koodii Hordoffii (fkn NY-DEL-...) galchi.',
    selectPinsFirst: 'Jalqaba kaartaa irratti iddoo ka’umsaa fi ga’umsaa filadhu.',
    failedSubmitRequest: 'Gaaffii erguun hin danda’amne.',
    dispatchedSuccess: (code, fee, pickupOtp, deliveryOtp) =>
      `${code} ergameera (${fee}). OTP Ka’umsaa: ${pickupOtp} · OTP Fudhataa: ${deliveryOtp}`,
    requestFailed: 'Gaaffiin hin milkoofne.',
    dispatchTitle: (kind, code) => `${kind} ${code}`,
    groupClaimed: 'Gareen daandii fudhatameera! Buufata #1, #2, ... tartiibaan hordofi.',
    groupClaimFailed: 'Garee daandii fudhachuun hin danda’amne.',
    enterStopOtp: 'Jalqaba OTP dijiitii 6 buufata kanaaf galchi.',
    stopUpdated: (status) => `Haalli buufataa gara ${status}tti haaromeera.`,
    stopUpdateFailed: 'Haala buufataa haaromsuun hin danda’amne.',
    enterHandoverOtpErr: 'Jalqaba koodii OTP dijiitii 6 galchi.',
    assignmentUpdated: (status, escrow) => `Hojiin gara ${status}tti haaromeera${escrow ? ` (${escrow})` : ''}.`,
    transitionRejected: 'Jijjiirramni didameera.',
    networkErrorUpdate: 'Dogoggora neetwoorkii ergaa haaromsuu.',
    conflictOpened: (code) => `${code} irratti wal-dhabdeen banamee Iskiroon qabameera.`,
    couldNotFreeze: 'Iskiroo qabuun hin danda’amne.',
    networkErrorConflict: 'Dogoggora neetwoorkii wal-dhabdee gabaasuu.',
    counterRecorded: (code) => `Deebiin konkolaachisaa ${code}f galmaa’eera.`,
    couldNotSubmitCounter: 'Deebii erguun hin danda’amne.',
    networkErrorCounter: 'Dogoggora neetwoorkii deebii erguu.',
    feeSharingRules: {
      EQUAL_SPLIT: 'Qoodinsa Walqixaa',
      DISTANCE_PROPORTIONAL: 'Qoodinsa Fageenyaa',
      WEIGHTED_SPLIT: 'Qoodinsa Ulfaatinaa',
    },
  },
};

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
  const tc = TRANSLATIONS[language].common;
  const copy = DELIVERY_COPY[language];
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
  const [gpsBanner, setGpsBanner] = useState<
    | { kind: 'detecting' | 'fallback' | 'acquiring' | 'blocked' }
    | { kind: 'live'; lat: number; lng: number; decimals: 4 | 5 }
    | { kind: 'hub'; name: string; lat: number; lng: number }
  >({ kind: 'detecting' });
  const gpsStatusText =
    gpsBanner.kind === 'detecting'
      ? copy.gpsDetecting
      : gpsBanner.kind === 'fallback'
        ? copy.gpsFallbackCenter
        : gpsBanner.kind === 'acquiring'
          ? copy.gpsAcquiring
          : gpsBanner.kind === 'blocked'
            ? copy.gpsBlocked
            : gpsBanner.kind === 'hub'
              ? `${copy.gpsActiveHub}: ${gpsBanner.name} (${gpsBanner.lat.toFixed(4)}, ${gpsBanner.lng.toFixed(4)})`
              : gpsBanner.kind === 'live'
                ? `${copy.gpsLivePrefix}: ${gpsBanner.lat.toFixed(gpsBanner.decimals)}, ${gpsBanner.lng.toFixed(gpsBanner.decimals)}`
                : '';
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

  const fallbackCoords = useMemo(() => {
    const first = extractSubCitiesFromKnownLocations(resolvedKnownLocations)[0];
    return first ? { lat: first.lat, lng: first.lng } : { lat: 9.0108, lng: 38.7613 };
  }, [resolvedKnownLocations]);

  // Acquire partner GPS coordinates automatically when entering PARTNER tab
  const refreshPartnerGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setDriverGps(fallbackCoords);
      setGpsBanner({ kind: 'fallback' });
      return;
    }
    setLocatingGps(true);
    setGpsBanner({ kind: 'acquiring' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setDriverGps({ lat, lng });
        setGpsBanner({ kind: 'live', lat, lng, decimals: 5 });
        setLocatingGps(false);
      },
      () => {
        setDriverGps((prev) => prev || fallbackCoords);
        setGpsBanner({ kind: 'blocked' });
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  }, [fallbackCoords]);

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
          onNotify(copy.gpsPingSent(lat, lng));
          loadQueue();
        }
      } catch {}
    },
    [authFetch, onNotify, loadQueue, copy]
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
          setGpsBanner({ kind: 'live', lat, lng, decimals: 5 });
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
        setTrackError(err instanceof Error ? err.message : copy.trackFetchFailed);
      } finally {
        if (showSpinner) setLoadingTrack(false);
      }
    },
    [copy.trackFetchFailed]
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
      onNotify(copy.enterTrackingFirst);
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
      onNotify(copy.selectPinsFirst);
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
      if (!res.ok) throw new Error(data.error || copy.failedSubmitRequest);
      onNotify(
        copy.dispatchedSuccess(
          String(data.trackingCode),
          formatEtb(data.totalFee),
          String(data.pickupOtp),
          String(data.deliveryOtp)
        )
      );
      if ((paymentMethod === 'CHAPA' || paymentMethod === 'PAYO') && data?.id) {
        onOpenPayment?.({
          gateway: paymentMethod,
          transactionType: requestType === 'RIDE' ? 'RIDE' : 'DELIVERY',
          referenceId: parseEntityId(data.id) as number,
          referenceCode: String(data.trackingCode),
          title: copy.dispatchTitle(
            requestType === 'RIDE' ? copy.rideWord : copy.deliveryWord,
            String(data.trackingCode)
          ),
          amountEtb: Number(data.totalFee),
        });
      }
      setDetails('');
      await loadQueue();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : copy.requestFailed);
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
      onNotify(copy.groupClaimed);
      await loadQueue();
    } catch (err: any) {
      onNotify(err?.response?.data?.error || copy.groupClaimFailed);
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
      onNotify(copy.enterStopOtp);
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
      onNotify(copy.stopUpdated(translateStatus(nextStatus, language)));
      await loadQueue();
    } catch (err: any) {
      onNotify(err?.response?.data?.error || copy.stopUpdateFailed);
    } finally {
      setBusyStopKey(null);
    }
  };

  const handleTransition = async (id: number, status: string, requiresOtp = false) => {
    const key = `${id}:${status}`;
    if (busyTransitionKey === key) return;
    const otp = (otpInputs[id] || '').trim();
    if (requiresOtp && otp.length < 4) {
      onNotify(copy.enterHandoverOtpErr);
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
        onNotify(
          copy.assignmentUpdated(
            translateStatus(status, language),
            data.escrowStatus ? translateStatus(data.escrowStatus, language) : ''
          )
        );
        await loadQueue();
      } else {
        onNotify(data.error || copy.transitionRejected);
        if (res.status === 409) {
          await loadQueue();
        }
      }
    } catch {
      onNotify(copy.networkErrorUpdate);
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
        setGpsBanner({ kind: 'live', lat, lng, decimals: 5 });
        await sendDriverLocationPing(deliveryId, lat, lng, false);
      } finally {
        setBroadcastingGpsId(null);
      }
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => finishPing(Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6))),
        () => {
          const fallbackSub = extractSubCitiesFromKnownLocations(resolvedKnownLocations)[0];
          const fallback = driverGps || { lat: fallbackSub.lat, lng: fallbackSub.lng };
          finishPing(fallback.lat, fallback.lng);
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      const fallbackSub = extractSubCitiesFromKnownLocations(resolvedKnownLocations)[0];
      const fallback = driverGps || { lat: fallbackSub.lat, lng: fallbackSub.lng };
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
        onNotify(copy.conflictOpened(conflictTarget.trackingCode));
        setConflictTarget(null);
        setConflictReason('');
        await loadQueue();
      } else {
        onNotify(data.error || copy.couldNotFreeze);
      }
    } catch {
      onNotify(copy.networkErrorConflict);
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
        onNotify(copy.counterRecorded(counterTarget.trackingCode));
        setCounterTarget(null);
        setCounterText('');
        await loadQueue();
      } else {
        onNotify(data.error || copy.couldNotSubmitCounter);
      }
    } catch {
      onNotify(copy.networkErrorCounter);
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
                  {durationMin && (
                    <span className="text-[#172B3A]/70">· ~{durationMin} {copy.minUnit}</span>
                  )}
                  {routeSource === 'OSRM' && (
                    <span className="text-[11px] font-medium text-[#176B52]">
                      · {TRANSLATIONS[language].map.osrmRouteLabel}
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
                  placeholder={copy.packagePlaceholder}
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
                      { id: 'MOTORCYCLE', label: copy.vehicles.MOTORCYCLE, icon: Package },
                      { id: 'CAR', label: copy.vehicles.CAR, icon: Car },
                      { id: 'VAN', label: copy.vehicles.VAN, icon: Navigation },
                      { id: 'TRUCK', label: copy.vehicles.TRUCK, icon: Truck },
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
                      { id: 'CASH', label: copy.cashLabel },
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
                      {copy.deliveryModeHeader}
                    </span>
                    {quotingGroup && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#176B52]">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        {copy.checkingCorridor}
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
                        <span className="text-xs font-semibold text-[#172B3A]">
                          {t.standardChoice}
                        </span>
                        <span className="font-mono text-xs font-bold tabular-nums text-[#172B3A]">
                          {formatEtb(estimate.total)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#172B3A]/65">
                        {t.standardDesc} · ~{groupQuote?.standardEstimatedMinutes || durationMin || 25} {copy.minUnit}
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
                          {t.groupChoice}
                        </span>
                        <span className="font-mono text-xs font-bold tabular-nums text-[#176B52]">
                          {groupQuote?.eligible
                            ? formatEtb(groupQuote.sharedDeliveryFee)
                            : copy.pinRouteToQuote}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#172B3A]/75">
                        {groupQuote?.eligible
                          ? `${t.savePrefix} ${formatEtb(groupQuote.savingsEtb)} (${groupQuote.savingsPercent}% ${t.lowerFeeSuffix}) · ~${groupQuote.estimatedDeliveryMinutes || 35} ${copy.minUnit}`
                          : groupQuote?.reason || copy.batchNearbyHint}
                      </p>
                    </button>
                  </div>

                  {deliveryMode === 'GROUP' && groupQuote?.eligible && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#176B52]/25 bg-white px-3 py-2 text-[11px] text-[#172B3A]/80">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#176B52]" />
                        {groupQuote.matchedExistingGroup
                          ? `${copy.matchingBatchPrefix} ${groupQuote.matchingGroupCode} · ${groupQuote.roadName}`
                          : `${copy.opensBatchOn} ${groupQuote.roadName} · ${groupQuote.maxWaitMinutes || 12} ${copy.maxWaitSuffix}`}
                      </span>
                      <span className="font-mono font-semibold text-[#176B52] tabular-nums">
                        {copy.feeSharingRules[groupQuote.feeSharingRule || 'EQUAL_SPLIT'] ||
                          groupQuote.feeSharingRule?.replace(/_/g, ' ') ||
                          copy.feeSharingRules.EQUAL_SPLIT}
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
                    <span>{copy.dispatchingRequest}</span>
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
                        {copy.groupShareDiscount} ({groupQuote?.roadName})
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
                {copy.activeEscrowTitle}
              </h2>
              <div className="grid min-w-0 gap-4 md:grid-cols-2">
                {myCustomerDeliveries.slice(0, 4).map((d) => (
                  <div
                    key={d.id}
                    className="min-w-0 rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-3.5 sm:p-4 text-xs space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#172B3A]">
                        {d.trackingCode} · {translateStatus(d.status, language)}
                      </span>
                      <span className="font-mono font-semibold text-[#176B52]">
                        {t.escrowStatus}: {translateStatus(d.escrowStatus || 'HELD_IN_ESCROW', language)}
                      </span>
                    </div>
                    <p className="break-words text-[#172B3A]/75">
                      {d.pickupLocation} → {d.destinationLocation} ({d.distanceKm} km)
                    </p>
                    {d.receiverName && (
                      <p className="break-words text-[#172B3A]/65">
                        {copy.receiverPrefix}: {d.receiverName} ({d.receiverPhone}) · {copy.valuePrefix}:{' '}
                        {formatEtb(d.declaredValue || 0)}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2 pt-1 font-mono">
                      <div className="min-w-0 rounded-lg border border-[#172B3A]/15 bg-white px-2.5 py-2 sm:px-3">
                        <span className="block truncate text-[10px] text-[#172B3A]/60">
                          {t.pickupOtpLabel}
                        </span>
                        <span className="text-sm font-bold text-[#172B3A]">
                          {d.pickupOtp || copy.verifiedWord}
                        </span>
                      </div>
                      <div className="min-w-0 rounded-lg border border-[#176B52]/30 bg-white px-2.5 py-2 sm:px-3">
                        <span className="block truncate text-[10px] text-[#176B52]">
                          {t.deliveryOtpLabel}
                        </span>
                        <span className="text-sm font-bold text-[#176B52]">
                          {d.deliveryOtp || copy.verifiedWord}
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
                                title: `${d.requestType === 'RIDE' ? copy.rideWord : copy.deliveryWord} ${d.trackingCode}`,
                                amountEtb: Number(d.totalFee),
                              })
                            }
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#176B52] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#125641]"
                          >
                            {copy.completePaymentPrefix} {d.paymentMethod} {copy.paymentWord} ({formatEtb(d.totalFee)})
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
                          <span>{copy.paymentDetailsBtn}</span>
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
                {copy.liveTrackTitle}
              </h2>
              <p className="mt-1 text-xs text-[#172B3A]/65">{copy.liveTrackDesc}</p>
            </div>

            {myCustomerDeliveries.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#172B3A]/65 font-medium">{copy.yourDispatches}</span>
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
                    {d.trackingCode} ({translateStatus(d.status, language)})
                  </button>
                ))}
              </div>
            )}

            <div className="grid min-w-0 gap-3 sm:grid-cols-12">
              <div className="min-w-0 sm:col-span-5">
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {copy.trackingCodeLabel}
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
                  {copy.receiverPhoneTrackLabel}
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
                      <span>{copy.connecting}</span>
                    </>
                  ) : (
                    copy.startLiveTrackBtn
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
                      {translateStatus(trackedDelivery.status, language)}
                    </span>
                    {trackedDelivery.viewerRole && (
                      <span className="rounded bg-[#172B3A]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#172B3A]">
                        {copy.viewerWord}: {translateRole(trackedDelivery.viewerRole, language)}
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
                    {copy.escrowWord}: {translateStatus(trackedDelivery.escrowStatus, language)}
                  </p>
                  <p className="break-words text-[#172B3A]/65">
                    {copy.driverWord}: {trackedDelivery.driverName || copy.waitingNearestPartner}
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
                      {copy.openPaymentDetailsBtn}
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
                pickupLabel={trackedDelivery.pickupLocation || copy.pickupFallback}
                destinationLat={
                  trackedDelivery.destinationLat ? Number(trackedDelivery.destinationLat) : null
                }
                destinationLng={
                  trackedDelivery.destinationLng ? Number(trackedDelivery.destinationLng) : null
                }
                destinationLabel={trackedDelivery.destinationLocation || copy.destFallback}
                driverLat={
                  trackedDelivery.driverLat ? Number(trackedDelivery.driverLat) : null
                }
                driverLng={
                  trackedDelivery.driverLng ? Number(trackedDelivery.driverLng) : null
                }
                driverName={trackedDelivery.driverName}
                driverUpdatedAt={trackedDelivery.driverLocationUpdatedAt}
                language={language}
                heightClass="h-[260px] sm:h-[380px]"
              />

              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                {trackedDelivery.deliveryOtp && (
                  <div className="min-w-0 rounded-xl border border-[#176B52]/30 bg-emerald-50/40 p-4 text-xs">
                    <p className="font-semibold text-[#176B52]">{copy.receiverOtpTitle}</p>
                    <p className="mt-1 font-mono text-xl font-bold text-[#176B52]">
                      {trackedDelivery.deliveryOtp}
                    </p>
                    <p className="mt-1 text-[11px] text-[#172B3A]/70">{copy.receiverOtpHint}</p>
                  </div>
                )}

                {trackedDelivery.pickupOtp && (
                  <div className="min-w-0 rounded-xl border border-[#172B3A]/15 bg-[#F4F6F5] p-4 text-xs">
                    <p className="font-semibold text-[#172B3A]">{copy.senderOtpTitle}</p>
                    <p className="mt-1 font-mono text-xl font-bold text-[#172B3A]">
                      {trackedDelivery.pickupOtp}
                    </p>
                    <p className="mt-1 text-[11px] text-[#172B3A]/70">{copy.senderOtpHint}</p>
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
                {t.partnerQueueSubtitle} · {copy.nearestLimitPrefix}{' '}
                <strong className="font-mono text-[#176B52]">&lt; {matchRadiusKm} km</strong>{' '}
                {copy.adminConfigured}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-[#172B3A]/75">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#176B52]" />
                <span className="break-all sm:break-normal">{gpsStatusText}</span>
              </div>
              {firebaseUser && (
                <p className="text-[11px] text-[#172B3A]/70">
                  {copy.earningsAccountLabel}{' '}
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
                    <span className="text-amber-800">{copy.payoutNotConfigured}</span>
                  )}
                </p>
              )}
            </div>

            <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center lg:w-auto">
              <select
                aria-label={copy.hubAriaLabel}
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
                      setGpsBanner({ kind: 'hub', name: kl.name, lat, lng });
                    }
                    return;
                  }
                  const subCitiesList = extractSubCitiesFromKnownLocations(resolvedKnownLocations);
                  const found = subCitiesList.find((s) => s.name === val);
                  if (found) {
                    setDriverGps({ lat: found.lat, lng: found.lng });
                    setGpsBanner({ kind: 'hub', name: found.name, lat: found.lat, lng: found.lng });
                  }
                }}
                className="h-11 w-full min-w-0 max-w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-medium text-[#172B3A] sm:w-64"
              >
                <option value="" disabled>
                  {copy.selectHubPlaceholder(
                    resolvedKnownLocations.length ||
                      extractSubCitiesFromKnownLocations(resolvedKnownLocations).length
                  )}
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
                  : extractSubCitiesFromKnownLocations(resolvedKnownLocations).map((s) => (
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
                <span>{locatingGps ? copy.locatingGps : copy.refreshGps}</span>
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
                {partnerAvailable ? copy.onlineBroadcasting : copy.offlineWord}
              </button>

              {!firebaseUser && (
                <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                  <button
                    type="button"
                    onClick={() => openAuthModal('signin')}
                    className="min-h-[44px] rounded-lg border border-[#172B3A]/20 bg-white px-4 py-2 text-xs font-semibold text-[#172B3A]"
                  >
                    {copy.signInBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('signup')}
                    className="min-h-[44px] rounded-lg bg-[#172B3A] px-4 py-2 text-xs font-semibold text-white"
                  >
                    {copy.signUpBtn}
                  </button>
                </div>
              )}
            </div>
          </div>

          {!firebaseUser ? (
            <div className="rounded-xl border border-[#172B3A]/10 bg-white p-10 text-center text-sm text-[#172B3A]/70">
              {copy.signInPartnerMsg(matchRadiusKm)}
            </div>
          ) : !isVerifiedPartner ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-xs text-amber-950">
              <p className="font-semibold">{copy.verifiedPartnerTitle}</p>
              <p className="mt-1 opacity-85">{copy.verifiedPartnerDesc(matchRadiusKm)}</p>
            </div>
          ) : loadingQueue ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-[#172B3A]/10 bg-white p-10 text-center text-sm text-[#172B3A]/70">
              <Loader2 className="h-4 w-4 animate-spin text-[#176B52]" />
              <span>{copy.scanningQueue(matchRadiusKm)}</span>
            </div>
          ) : (
            <div className="space-y-6">
              {groupQueue.length > 0 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#172B3A]">
                        <Route className="h-4 w-4 text-[#176B52]" />
                        {copy.groupedBatchesTitle(groupQueue.length)}
                      </h3>
                      <p className="text-xs text-[#172B3A]/65">{copy.groupedBatchesDesc}</p>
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
                                  {translateStatus(grp.status, language)}
                                </span>
                              </div>
                              <p className="mt-1 font-semibold text-[#172B3A]">
                                {grp.roadName}
                                {grp.zoneName ? ` · ${grp.zoneName}` : ''}
                              </p>
                              <p className="font-mono text-[11px] tabular-nums text-[#172B3A]/65">
                                {grp.memberCount}/{grp.maxCapacity} {copy.ordersWord} ·{' '}
                                {grp.totalRouteDistanceKm || '—'} {copy.optimizedRouteWord} · ~
                                {grp.estimatedRouteMinutes || 25} {copy.minUnit}
                              </p>
                            </div>
                            <div className="text-right font-mono">
                              <p className="text-sm font-bold tabular-nums text-[#176B52]">
                                {formatEtb(grp.combinedRouteFee || 0)}
                              </p>
                              <p className="text-[11px] tabular-nums text-[#172B3A]/55">
                                {copy.savedRidersWord} {formatEtb(grp.totalSavingsEtb || 0)}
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
                              {mapOpen ? copy.hideRouteMap : copy.showRouteMap}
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
                                  ? t.claimingRoute
                                  : copy.claimFullBatch}
                              </button>
                            )}
                            {grp.status === 'FORMING' && (
                              <span className="font-mono text-[11px] font-medium text-amber-800">
                                {copy.formingWindowUntil}{' '}
                                {grp.waitExpiresAt
                                  ? new Date(grp.waitExpiresAt).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : copy.dispatchWord}
                              </span>
                            )}
                          </div>

                          {mapOpen && (
                            <GroupedRouteMap group={grp} language={language} heightClass="h-[220px]" />
                          )}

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
                                          {copy.stopWord} #{st.stopSequence}
                                        </span>
                                        {st.orderNumberOrCode} · {st.customerName}
                                      </p>
                                      <p className="break-words text-[11px] text-[#172B3A]/70">
                                        {st.pickupLabel} → {st.dropoffLabel}
                                      </p>
                                    </div>
                                    <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#172B3A]">
                                      {translateStatus(st.stopStatus, language)}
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
                                            placeholder={copy.otpPlaceholder}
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
                                            {copy.markPickedUp}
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
                                            {copy.markDelivered}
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
                  {copy.noUngroupedQueue(matchRadiusKm)}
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
                          {translateStatus(d.escrowStatus || 'HELD_IN_ESCROW', language)} ·{' '}
                          {translateStatus(d.status, language)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right font-mono">
                        <p className="font-bold text-[#176B52]">{formatEtb(d.totalFee)}</p>
                        {d.distanceToPickupKm != null && (
                          <p className="text-[11px] font-semibold text-[#172B3A]">
                            {d.distanceToPickupKm} {copy.toPickupSuffix}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <p className="break-words font-semibold text-[#172B3A]">
                        {d.pickupLocation} → {d.destinationLocation}
                      </p>
                      <p className="break-words text-[#172B3A]/65">
                        {d.packageOrRideDetails} ·{' '}
                        {copy.vehicles[d.vehicleType as keyof typeof copy.vehicles] || d.vehicleType} ·{' '}
                        {d.distanceKm} km · {copy.valuePrefix}: {formatEtb(d.declaredValue || 0)}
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
                              <span>{copy.claiming}</span>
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
                            {broadcastingGpsId === d.id ? copy.sendingGps : copy.broadcastLiveGps}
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
                              placeholder={copy.enterHandoverOtp}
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
                                  ? copy.verifyingPickup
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
                                  ? copy.releasingEscrow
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
                            {copy.openConflictFreeze}
                          </button>
                        </>
                      )}

                      {d.status === 'DISPUTED' && (
                        <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-900">
                          <p className="inline-flex items-center gap-1 font-mono font-bold">
                            <Lock className="h-3.5 w-3.5" />
                            {copy.conflictFrozen} ({translateStatus(d.conflictStatus || 'OPEN', language)})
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
                                {copy.submitCounterBtn}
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
                          {copy.openPaymentDetailsBtn}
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
                      <th className="px-4 py-3 font-semibold">{copy.thRefEscrow}</th>
                      <th className="px-4 py-3 font-semibold">{copy.thRouteValue}</th>
                      <th className="px-4 py-3 font-semibold">{copy.thNearestVehicle}</th>
                      <th className="px-4 py-3 font-semibold">{copy.thFeeVat}</th>
                      <th className="px-4 py-3 font-semibold">{copy.thStatus}</th>
                      <th className="px-4 py-3 font-semibold text-right">{copy.thHandover}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172B3A]/10">
                    {queue.map((d) => (
                      <tr key={d.id} className="hover:bg-[#F4F6F5]/50">
                        <td className="px-4 py-3.5">
                          <p className="font-mono font-semibold text-[#172B3A]">{d.trackingCode}</p>
                          <p className="text-[11px] font-medium text-[#176B52]">
                            {translateStatus(d.escrowStatus || 'HELD_IN_ESCROW', language)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#172B3A]">
                            {d.pickupLocation} → {d.destinationLocation}
                          </p>
                          <p className="text-[#172B3A]/60">
                            {d.packageOrRideDetails} · {copy.valuePrefix}: {formatEtb(d.declaredValue || 0)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-[#172B3A]">
                          <p>
                            {copy.vehicles[d.vehicleType as keyof typeof copy.vehicles] || d.vehicleType} ·{' '}
                            {d.distanceKm} km
                          </p>
                          {d.distanceToPickupKm != null && (
                            <p className="text-[11px] font-semibold text-[#176B52]">
                              {d.distanceToPickupKm} {copy.fromGpsSuffix}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-mono font-semibold tabular-nums text-[#176B52]">
                          {formatEtb(d.totalFee)}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-[#172B3A]">
                          {translateStatus(d.status, language)}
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
                                <span>{claimingId === d.id ? copy.claiming : t.acceptJob}</span>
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
                                  {broadcastingGpsId === d.id ? copy.pinging : copy.sendGpsBtn}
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
                                    placeholder={copy.otpPlaceholder}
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
                                        ? copy.verifying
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
                                        ? copy.verifying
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
                                  {copy.conflictBtn}
                                </button>
                              </>
                            )}

                            {d.status === 'COMPLETED' && (
                              <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#176B52]">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {translateStatus(d.escrowStatus || 'RELEASED', language)}
                              </span>
                            )}

                            {d.status === 'DISPUTED' && (
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                <span className="inline-flex items-center gap-1 font-mono font-semibold text-red-700">
                                  <Lock className="h-3.5 w-3.5" />
                                  {copy.frozenLabel} ({translateStatus(d.conflictStatus || 'OPEN', language)})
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
                                      {copy.counterBtn}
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
                                {copy.paymentDetailsBtn}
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
            <p className="text-xs text-[#172B3A]/75">{copy.conflictModalDesc}</p>
            <div>
              <label className="block text-xs font-medium text-[#172B3A]/75">
                {copy.conflictCatLabel}
              </label>
              <select
                value={conflictCategory}
                onChange={(e) => setConflictCategory(e.target.value)}
                className="mt-1 h-11 w-full min-w-0 max-w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-medium"
              >
                {CONFLICT_CATEGORY_IDS.map((id) => (
                  <option key={id} value={id}>
                    {copy.conflictCategories[id]}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={3}
              value={conflictReason}
              onChange={(e) => setConflictReason(e.target.value)}
              placeholder={copy.conflictReasonPh}
              className="w-full rounded-lg border border-[#172B3A]/20 p-3 text-xs"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConflictTarget(null)}
                className="min-h-[44px] rounded-lg border border-[#172B3A]/15 px-4 py-2 text-xs font-semibold"
              >
                {tc.cancel}
              </button>
              <button
                type="submit"
                disabled={submittingConflict}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {submittingConflict && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{submittingConflict ? copy.freezingEscrow : copy.freezeEscrowNow}</span>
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
              {copy.counterModalTitle} · {counterTarget.trackingCode}
            </h3>
            <p className="text-xs text-[#172B3A]/75">
              {copy.senderClaimLabel} <strong>{counterTarget.disputeReason}</strong>
            </p>
            <textarea
              required
              rows={3}
              value={counterText}
              onChange={(e) => setCounterText(e.target.value)}
              placeholder={copy.counterPh}
              className="w-full rounded-lg border border-[#172B3A]/20 p-3 text-xs"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setCounterTarget(null)}
                className="min-h-[44px] rounded-lg border border-[#172B3A]/15 px-4 py-2 text-xs font-semibold"
              >
                {tc.cancel}
              </button>
              <button
                type="submit"
                disabled={submittingCounter}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {submittingCounter && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{submittingCounter ? copy.submittingText : copy.submitCounterStatement}</span>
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
        language={language}
        onClose={() => setPaymentDetailsModal(null)}
      />
    </div>
  );
};

