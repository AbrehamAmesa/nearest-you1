import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CreditCard,
  Loader2,
  Lock,
  MessageSquare,
  MessageSquareWarning,
  Pencil,
  Radio,
  Receipt,
  Route,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  BookingRecord,
  Business,
  ChatThreadSummary,
  DeliveryGroupRecord,
  DeliveryRecord,
  JobApplicationRecord,
  Listing,
  OrderRecord,
  PaymentInitTarget,
  PaymentTransactionRecord,
} from '../types/nearestyou.ts';
import { formatEtb } from '../utils/geo.ts';
import { TRANSLATIONS, translateStatus, type AppLanguage } from '../utils/i18n.ts';
import { formatEtaClock, formatLastSeenStatus } from '../utils/presence.ts';
import { businessApi, engagementApi, groupDeliveryApi, jobSeekerApi, paymentApi } from '../api/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useLiveChatInboxListener } from '../hooks/useLiveChat.ts';
import { ContractOfferSection } from './ContractOfferSection.tsx';
import { LiveChatDrawer, type ActiveChatTarget } from './LiveChatDrawer.tsx';
import { LiveChatPanel } from './LiveChatPanel.tsx';
import { PaymentDetailsModal, type PaymentReferenceLookup } from './PaymentDetailsModal.tsx';
import { LiveDriverTrackerMap } from './ServiceMap.tsx';

export type ActivityTab =
  | 'ORDERS'
  | 'BOOKINGS'
  | 'DELIVERIES'
  | 'MESSAGES'
  | 'JOBS'
  | 'FAVORITES';

interface CustomerActivityViewProps {
  businesses: Business[];
  listings: Listing[];
  language: AppLanguage;
  requestedTab?: ActivityTab;
  requestedThreadKey?: string | null;
  navSignal?: number;
  onNotify: (msg: string) => void;
  onRefreshCatalog: () => void;
  onOpenJobSeekerAdvertise?: () => void;
  onEditAd?: (ad: Listing) => void;
  onOpenPayment?: (target: PaymentInitTarget) => void;
  paymentRefreshSignal?: number;
}

const ACTIVITY_COPY: Record<
  AppLanguage,
  {
    loadingActivity: string;
    noOrdersYet: string;
    vendorFallback: string;
    providerFallback: string;
    paymentPrefix: string;
    deliveryWord: string;
    taxFromSeller: string;
    vatLabel: string;
    paidViaPrefix: string;
    totalWord: string;
    acceptanceTimeLabel: string;
    orderSentWaiting: string;
    orderRejected: string;
    immediateAcceptance: string;
    acceptedBySeller: string;
    readyPrefix: string;
    ifUnsatisfied: string;
    returnableWithin: (days: number) => string;
    itemDeduction: string;
    losesDeliveryFee: string;
    deliveryRefunded: string;
    storePickup: string;
    totalBuyerLoss: string;
    nonReturnableLoss: string;
    groupedRoute: string;
    savedPrefix: string;
    roadLabel: string;
    sharedCorridor: string;
    stopPrefix: string;
    stopsWord: string;
    standardWord: string;
    sharedWord: string;
    extraGroupCredit: string;
    completeWord: string;
    paymentWord: string;
    paymentDetailsBtn: string;
    cancelling: string;
    cancelOrderBtn: string;
    submitReviewBtn: string;
    noBookingsYet: string;
    providerLabel: string;
    dateLabel: string;
    atWord: string;
    toWord: string;
    liveChatContractsBtn: string;
    approving: string;
    approveRevisedQuote: string;
    noDeliveriesYet: string;
    receiverLabel: string;
    declaredValueLabel: string;
    pendingAdminReview: string;
    counterStatementPrefix: string;
    submitSenderCounterBtn: string;
    verifiedWord: string;
    adminResolutionPrefix: string;
    hideLiveMap: string;
    trackDriverLive: string;
    serviceChatBadge: string;
    noConversationsYet: string;
    selectConversationHint: string;
    orderLiveChat: string;
    bookingLiveChat: string;
    directMessage: string;
    loadingConversation: string;
    serviceRequestDefault: string;
    myJobAdsHeading: (n: number) => string;
    myJobAdsDesc: string;
    advertiseYourselfBtn: string;
    negotiableWord: string;
    viewEditBtn: string;
    submittedAppsHeading: (n: number) => string;
    noAppsYet: string;
    vacancyFallback: string;
    skillsPrefix: string;
    expectedPrefix: string;
    emptySavedDesc: string;
    reviewModalTitle: string;
    referencePrefix: string;
    ratingLabel: string;
    starsWord: string;
    writtenFeedbackLabel: string;
    reviewPlaceholder: string;
    publishing: string;
    publishReviewBtn: string;
    disputeDescPrefix: string;
    disputeDescSuffix: string;
    conflictCatLabel: string;
    catMissing: string;
    catDamaged: string;
    catOtp: string;
    catUnreachable: string;
    catRoute: string;
    disputePlaceholder: string;
    freezingEscrow: string;
    freezeEscrowBtn: string;
    counterModalTitle: string;
    driverReportedPrefix: string;
    counterPlaceholder: string;
    submittingText: string;
    submitCounterBtn: string;
    orderWord: string;
    rideWord: string;
    quoteApprovedMsg: string;
    quoteApproveFailedMsg: string;
    networkQuoteErr: string;
    orderCancelledMsg: string;
    orderCancelFailedMsg: string;
    networkCancelErr: string;
    reviewPublishedMsg: string;
    reviewPublishFailedMsg: string;
    networkReviewErr: string;
    conflictOpenedMsg: (code: string) => string;
    conflictFailedMsg: string;
    networkConflictErr: string;
    counterRecordedMsg: (code: string) => string;
    counterFailedMsg: string;
    networkCounterErr: string;
    adMarkedMsg: (title: string, status: string) => string;
    adAvailFailedMsg: string;
    adRemovedMsg: (title: string) => string;
    adRemoveFailedMsg: string;
    removeAdAria: (title: string) => string;
    vehicles: Record<'MOTORCYCLE' | 'CAR' | 'VAN' | 'TRUCK', string>;
    conflictCategories: Record<string, string>;
  }
> = {
  en: {
    loadingActivity: 'Loading your activity and transaction history...',
    noOrdersYet: 'No product or restaurant orders yet.',
    vendorFallback: 'Vendor',
    providerFallback: 'Provider',
    paymentPrefix: 'Payment:',
    deliveryWord: 'Delivery',
    taxFromSeller: 'Tax from seller (0 ETB added)',
    vatLabel: 'VAT',
    paidViaPrefix: 'Paid via',
    totalWord: 'Total:',
    acceptanceTimeLabel: 'Acceptance & Time:',
    orderSentWaiting: 'Order Request sent — waiting for seller acceptance & confirmed ready/delivery time.',
    orderRejected: 'Order Rejected',
    immediateAcceptance: 'Immediate Acceptance',
    acceptedBySeller: 'Accepted by seller',
    readyPrefix: 'Ready:',
    ifUnsatisfied: 'If Unsatisfied (Return Loss):',
    returnableWithin: (days) => `Returnable within ${days}d`,
    itemDeduction: 'Item deduction:',
    losesDeliveryFee: 'Loses delivery fee',
    deliveryRefunded: 'Delivery fee refunded',
    storePickup: 'Store pickup',
    totalBuyerLoss: 'Total buyer loss:',
    nonReturnableLoss: 'Non-Returnable (Final Sale · Loss:',
    groupedRoute: 'Grouped Route',
    savedPrefix: 'Saved',
    roadLabel: 'Road:',
    sharedCorridor: 'Shared Corridor',
    stopPrefix: 'Stop #',
    stopsWord: 'stops',
    standardWord: 'Standard',
    sharedWord: 'Shared',
    extraGroupCredit: 'Extra group-join credit:',
    completeWord: 'Complete',
    paymentWord: 'Payment',
    paymentDetailsBtn: 'Payment Details',
    cancelling: 'Cancelling...',
    cancelOrderBtn: 'Cancel Order',
    submitReviewBtn: 'Submit Verified Review',
    noBookingsYet: 'No service bookings or rental reservations yet.',
    providerLabel: 'Provider:',
    dateLabel: 'Date:',
    atWord: 'at',
    toWord: 'to',
    liveChatContractsBtn: 'Live Chat & Contracts',
    approving: 'Approving...',
    approveRevisedQuote: 'Approve Revised Quote',
    noDeliveriesYet: 'No delivery or ride requests yet.',
    receiverLabel: 'Receiver:',
    declaredValueLabel: 'Declared Value:',
    pendingAdminReview: 'Pending Admin review',
    counterStatementPrefix: 'Counter-Statement:',
    submitSenderCounterBtn: 'Submit Sender Counter-Statement',
    verifiedWord: 'Verified',
    adminResolutionPrefix: 'Admin Conflict Resolution:',
    hideLiveMap: 'Hide Live Driver Map',
    trackDriverLive: 'Track Driver Live',
    serviceChatBadge: 'SERVICE CHAT',
    noConversationsYet:
      'No active conversations yet. Open any order or service listing and click Contact or Live Chat.',
    selectConversationHint: 'Select a conversation on the left to read messages and reply live.',
    orderLiveChat: 'Order Live Chat',
    bookingLiveChat: 'Booking Live Chat',
    directMessage: 'Direct Message',
    loadingConversation: 'Loading conversation...',
    serviceRequestDefault: 'Service Request',
    myJobAdsHeading: (n) => `My Job Seeker Advertisements (${n})`,
    myJobAdsDesc:
      'Advertise your skills & experience so nearby employers find you by searching your description.',
    advertiseYourselfBtn: 'Advertise Yourself (Job Seeker)',
    negotiableWord: 'Negotiable',
    viewEditBtn: 'View / Edit',
    submittedAppsHeading: (n) => `Submitted Job Applications (${n})`,
    noAppsYet: 'No job applications submitted yet.',
    vacancyFallback: 'Vacancy',
    skillsPrefix: 'Skills:',
    expectedPrefix: 'Expected:',
    emptySavedDesc: 'Save products, services, or rentals from Discover to see them here.',
    reviewModalTitle: 'Verified Transaction Review',
    referencePrefix: 'Reference:',
    ratingLabel: 'Rating (1–5)',
    starsWord: 'Stars',
    writtenFeedbackLabel: 'Written Feedback',
    reviewPlaceholder: 'Share accuracy of pricing, timeliness, and quality...',
    publishing: 'Publishing...',
    publishReviewBtn: 'Publish Review',
    disputeDescPrefix: 'Immediately freezes Escrow',
    disputeDescSuffix: 'until Platform Admin investigates and resolves the conflict.',
    conflictCatLabel: 'Conflict Category',
    catMissing: 'Missing or Stolen Parcel',
    catDamaged: 'Damaged or Wrong Item',
    catOtp: 'Handover / OTP Refusal',
    catUnreachable: 'Driver / Receiver Unreachable',
    catRoute: 'Route Deviation / Fare Conflict',
    disputePlaceholder: 'Explain missing parcel, wrong item, unauthorized handover, or damage...',
    freezingEscrow: 'Freezing Escrow...',
    freezeEscrowBtn: 'Open Conflict & Freeze Escrow',
    counterModalTitle: 'Submit Counter-Statement',
    driverReportedPrefix: 'Driver reported',
    counterPlaceholder: 'Provide sender/receiver evidence for Admin resolution...',
    submittingText: 'Submitting...',
    submitCounterBtn: 'Submit Counter-Statement',
    orderWord: 'Order',
    rideWord: 'Ride',
    quoteApprovedMsg: 'Revised quotation approved and booking confirmed.',
    quoteApproveFailedMsg: 'Could not approve revised quote.',
    networkQuoteErr: 'Network error approving quote.',
    orderCancelledMsg: 'Order cancelled.',
    orderCancelFailedMsg: 'Could not cancel order.',
    networkCancelErr: 'Network error cancelling order.',
    reviewPublishedMsg: 'Verified transaction review published.',
    reviewPublishFailedMsg: 'Could not publish review.',
    networkReviewErr: 'Network error submitting review.',
    conflictOpenedMsg: (code) => `Conflict opened & Escrow frozen on ${code}.`,
    conflictFailedMsg: 'Could not report conflict.',
    networkConflictErr: 'Network error opening conflict.',
    counterRecordedMsg: (code) => `Counter-statement recorded for ${code}.`,
    counterFailedMsg: 'Could not submit counter-statement.',
    networkCounterErr: 'Network error submitting counter-statement.',
    adMarkedMsg: (title, status) => `"${title}" marked ${status}.`,
    adAvailFailedMsg: 'Could not update ad availability.',
    adRemovedMsg: (title) => `Removed "${title}".`,
    adRemoveFailedMsg: 'Could not remove job seeker advertisement.',
    removeAdAria: (title) => `Remove ${title}`,
    vehicles: { MOTORCYCLE: 'Motorcycle', CAR: 'Car', VAN: 'Van', TRUCK: 'Truck' },
    conflictCategories: {
      PARCEL_MISSING_OR_STOLEN: 'Missing or Stolen Parcel',
      WRONG_OR_DAMAGED_ITEM: 'Damaged or Wrong Item',
      DAMAGED_GOODS: 'Damaged or Tampered Package',
      HANDOVER_OTP_DISPUTE: 'Handover / OTP Refusal',
      HANDOVER_OTP_REFUSAL: 'Handover / OTP Refusal',
      UNRESPONSIVE_PARTY: 'Driver / Receiver Unreachable',
      NO_SHOW_OR_DELAY: 'Severe Delay or No-Show',
      FARE_OR_ROUTE_CONFLICT: 'Route Deviation / Fare Conflict',
      FARE_OR_ROUTE_DISPUTE: 'Route Deviation / Fare Conflict',
    },
  },
  am: {
    loadingActivity: 'እንቅስቃሴዎን እና የግብይት ታሪክዎን በመጫን ላይ...',
    noOrdersYet: 'እስካሁን ምንም የምርት ወይም የምግብ ቤት ትዕዛዝ የለም።',
    vendorFallback: 'ሻጭ',
    providerFallback: 'አቅራቢ',
    paymentPrefix: 'ክፍያ:',
    deliveryWord: 'ማድረስ',
    taxFromSeller: 'ታክስ ከሻጩ (0 ብር ተጨምሯል)',
    vatLabel: 'ተ.እ.ታ',
    paidViaPrefix: 'የተከፈለው በ',
    totalWord: 'ጠቅላላ:',
    acceptanceTimeLabel: 'ተቀባይነት እና ሰዓት:',
    orderSentWaiting: 'የትዕዛዝ ጥያቄ ተልኳል — የሻጭ ማረጋገጫ እና ሰዓት በመጠበቅ ላይ።',
    orderRejected: 'ትዕዛዝ ተቀባይነት አላገኘም',
    immediateAcceptance: 'ወዲያውኑ ተቀባይነት አግኝቷል',
    acceptedBySeller: 'በሻጭ ተቀባይነት አግኝቷል',
    readyPrefix: 'ዝግጁ:',
    ifUnsatisfied: 'ካልረኩ (የመመለስ ቅናሽ):',
    returnableWithin: (days) => `በ${days} ቀናት ውስጥ ይመለሳል`,
    itemDeduction: 'የእቃ ተቀናሽ:',
    losesDeliveryFee: 'የማድረሻ ክፍያ አይመለስም',
    deliveryRefunded: 'የማድረሻ ክፍያ ይመለሳል',
    storePickup: 'ከሱቅ መውሰድ',
    totalBuyerLoss: 'ጠቅላላ የገዢ ተቀናሽ:',
    nonReturnableLoss: 'የማይመለስ (የመጨረሻ ሽያጭ · ተቀናሽ:',
    groupedRoute: 'የጋራ መንገድ',
    savedPrefix: 'ተቆጠበ',
    roadLabel: 'መንገድ:',
    sharedCorridor: 'የጋራ መንገድ',
    stopPrefix: 'ማቆሚያ #',
    stopsWord: 'ማቆሚያዎች',
    standardWord: 'መደበኛ',
    sharedWord: 'የጋራ',
    extraGroupCredit: 'ተጨማሪ የቡድን ተመላሽ ክሬዲት:',
    completeWord: 'ይፈጽሙ',
    paymentWord: 'ክፍያ',
    paymentDetailsBtn: 'የክፍያ ዝርዝር',
    cancelling: 'በመሰረዝ ላይ...',
    cancelOrderBtn: 'ትዕዛዝ ሰርዝ',
    submitReviewBtn: 'የተረጋገጠ ግምገማ ላክ',
    noBookingsYet: 'እስካሁን ምንም የአገልግሎት ቀጠሮ ወይም ኪራይ የለም።',
    providerLabel: 'አቅራቢ:',
    dateLabel: 'ቀን:',
    atWord: 'በ',
    toWord: 'እስከ',
    liveChatContractsBtn: 'ቀጥታ ውይይት እና ውሎች',
    approving: 'በማጽደቅ ላይ...',
    approveRevisedQuote: 'የተሻሻለውን ዋጋ አጽድቅ',
    noDeliveriesYet: 'እስካሁን ምንም የመላኪያ ወይም የጉዞ ጥያቄ የለም።',
    receiverLabel: 'ተቀባይ:',
    declaredValueLabel: 'የተገለጸ ዋጋ:',
    pendingAdminReview: 'የአስተዳዳሪ ግምገማ በመጠበቅ ላይ',
    counterStatementPrefix: 'ተቃራኒ መልስ:',
    submitSenderCounterBtn: 'የላኪ መልስ ላክ',
    verifiedWord: 'ተረጋግጧል',
    adminResolutionPrefix: 'የአስተዳዳሪ ውሳኔ:',
    hideLiveMap: 'የቀጥታ ካርታ ደብቅ',
    trackDriverLive: 'አሽከርካሪን በቀጥታ ተከታተል',
    serviceChatBadge: 'የአገልግሎት ውይይት',
    noConversationsYet: 'እስካሁን ውይይት የለም። ማንኛውንም ትዕዛዝ ወይም አገልግሎት ከፍተው ቀጥታ ውይይትን ይጫኑ።',
    selectConversationHint: 'መልዕክቶችን ለማንበብ እና ለመመለስ በግራ በኩል ውይይት ይምረጡ።',
    orderLiveChat: 'የትዕዛዝ ቀጥታ ውይይት',
    bookingLiveChat: 'የቀጠሮ ቀጥታ ውይይት',
    directMessage: 'ቀጥታ መልዕክት',
    loadingConversation: 'ውይይት በመጫን ላይ...',
    serviceRequestDefault: 'የአገልግሎት ጥያቄ',
    myJobAdsHeading: (n) => `የእኔ የስራ ፈላጊ ማስታወቂያዎች (${n})`,
    myJobAdsDesc: 'በአቅራቢያ ያሉ አሰሪዎች እንዲያገኙዎት ችሎታዎን እና ልምድዎን ያስተዋውቁ።',
    advertiseYourselfBtn: 'ራስዎን ያስተዋውቁ (ስራ ፈላጊ)',
    negotiableWord: 'በስምምነት',
    viewEditBtn: 'ይመልከቱ / ያስተካክሉ',
    submittedAppsHeading: (n) => `የገቡ የስራ ማመልከቻዎች (${n})`,
    noAppsYet: 'እስካሁን ምንም የስራ ማመልከቻ አልገባም።',
    vacancyFallback: 'ክፍት የስራ ቦታ',
    skillsPrefix: 'ችሎታዎች:',
    expectedPrefix: 'የሚጠበቅ ክፍያ:',
    emptySavedDesc: 'ምርቶችን፣ አገልግሎቶችን ወይም ኪራዮችን ከያግኙ ላይ ያስቀምጡ።',
    reviewModalTitle: 'የተረጋገጠ የግብይት ግምገማ',
    referencePrefix: 'ማጣቀሻ:',
    ratingLabel: 'ደረጃ (1–5)',
    starsWord: 'ኮከቦች',
    writtenFeedbackLabel: 'የጽሁፍ አስተያየት',
    reviewPlaceholder: 'ስለ ዋጋ ትክክለኛነት፣ ፍጥነት እና ጥራት ያጋሩ...',
    publishing: 'በማተም ላይ...',
    publishReviewBtn: 'ግምገማ አትም',
    disputeDescPrefix: 'አስተዳዳሪ ጉዳዩን እስኪፈታው ድረስ ኤስክሮን ወዲያውኑ ያግዳል',
    disputeDescSuffix: '።',
    conflictCatLabel: 'የቅሬታ ምድብ',
    catMissing: 'የጠፋ ወይም የተሰረቀ እቃ',
    catDamaged: 'የተበላሸ ወይም የተሳሳተ እቃ',
    catOtp: 'የርክክብ / OTP እምቢታ',
    catUnreachable: 'አሽከርካሪ / ተቀባይ አይገኝም',
    catRoute: 'የመንገድ ለውጥ / የዋጋ አለመግባባት',
    disputePlaceholder: 'የጠፋውን እቃ፣ ስህተት ወይም ጉዳት ያብራሩ...',
    freezingEscrow: 'ኤስክሮ በማገድ ላይ...',
    freezeEscrowBtn: 'ቅሬታ ክፈት እና ኤስክሮን አግድ',
    counterModalTitle: 'መልስ አስገባ',
    driverReportedPrefix: 'አሽከርካሪው ሪፖርት ያደረገው',
    counterPlaceholder: 'ለአስተዳዳሪ ውሳኔ የላኪ/ተቀባይ ማስረጃ ያቅርቡ...',
    submittingText: 'በመላክ ላይ...',
    submitCounterBtn: 'መልስ ላክ',
    orderWord: 'ትዕዛዝ',
    rideWord: 'ጉዞ',
    quoteApprovedMsg: 'የተሻሻለው ዋጋ ጸድቋል እና ቦታ ማስያዙ ተረጋግጧል።',
    quoteApproveFailedMsg: 'የተሻሻለውን ዋጋ ማጽደቅ አልተቻለም።',
    networkQuoteErr: 'ዋጋ በማጽደቅ ላይ የኔትወርክ ስህተት።',
    orderCancelledMsg: 'ትዕዛዙ ተሰርዟል።',
    orderCancelFailedMsg: 'ትዕዛዙን መሰረዝ አልተቻለም።',
    networkCancelErr: 'ትዕዛዝ በመሰረዝ ላይ የኔትወርክ ስህተት።',
    reviewPublishedMsg: 'የተረጋገጠ የግብይት ግምገማ ታትሟል።',
    reviewPublishFailedMsg: 'ግምገማውን ማተም አልተቻለም።',
    networkReviewErr: 'ግምገማ በመላክ ላይ የኔትወርክ ስህተት።',
    conflictOpenedMsg: (code) => `በ${code} ላይ ቅሬታ ተከፍቷል እና ኤስክሮ ታግዷል።`,
    conflictFailedMsg: 'ቅሬታውን መላክ አልተቻለም።',
    networkConflictErr: 'ቅሬታ በመክፈት ላይ የኔትወርክ ስህተት።',
    counterRecordedMsg: (code) => `ለ${code} ተቃራኒ መልስ ተመዝግቧል።`,
    counterFailedMsg: 'መልሱን መላክ አልተቻለም።',
    networkCounterErr: 'መልስ በመላክ ላይ የኔትወርክ ስህተት።',
    adMarkedMsg: (title, status) => `"${title}" ወደ ${status} ተቀይሯል።`,
    adAvailFailedMsg: 'የማስታወቂያውን ሁኔታ ማዘመን አልተቻለም።',
    adRemovedMsg: (title) => `"${title}" ተወግዷል።`,
    adRemoveFailedMsg: 'የስራ ፈላጊ ማስታወቂያውን ማስወገድ አልተቻለም።',
    removeAdAria: (title) => `${title} አስወግድ`,
    vehicles: { MOTORCYCLE: 'ሞተርሳይክል', CAR: 'መኪና', VAN: 'ቫን', TRUCK: 'ከባድ መኪና' },
    conflictCategories: {
      PARCEL_MISSING_OR_STOLEN: 'የጠፋ ወይም የተሰረቀ እቃ',
      WRONG_OR_DAMAGED_ITEM: 'የተበላሸ ወይም የተሳሳተ እቃ',
      DAMAGED_GOODS: 'የተበላሸ ወይም የተከፈተ እቃ',
      HANDOVER_OTP_DISPUTE: 'የርክክብ / OTP እምቢታ',
      HANDOVER_OTP_REFUSAL: 'የርክክብ / OTP እምቢታ',
      UNRESPONSIVE_PARTY: 'አሽከርካሪ / ተቀባይ አይገኝም',
      NO_SHOW_OR_DELAY: 'ከፍተኛ መዘግየት ወይም አለመምጣት',
      FARE_OR_ROUTE_CONFLICT: 'የመንገድ ለውጥ / የዋጋ አለመግባባት',
      FARE_OR_ROUTE_DISPUTE: 'የመንገድ ለውጥ / የዋጋ አለመግባባት',
    },
  },
  om: {
    loadingActivity: 'Sochii fi seenaa daldala keetii fe’aa jira...',
    noOrdersYet: 'Hanga ammaatti ajajni oomishaa ykn mana nyaataa hin jiru.',
    vendorFallback: 'Gurguraa',
    providerFallback: 'Kennituu',
    paymentPrefix: 'Kaffaltii:',
    deliveryWord: 'Geejjiba',
    taxFromSeller: 'Gibira gurguraa irraa (0 ETB dabalame)',
    vatLabel: 'VAT',
    paidViaPrefix: 'Karaa kaffalame:',
    totalWord: 'Waliigala:',
    acceptanceTimeLabel: 'Fudhannaa fi Yeroo:',
    orderSentWaiting: 'Gaaffiin ajajaa ergameera — hayyama gurguraa fi yeroo eegaa jira.',
    orderRejected: 'Ajajni Kufaa Ta’eera',
    immediateAcceptance: 'Hatattamaan Fudhatameera',
    acceptedBySeller: 'Gurguraan Fudhatameera',
    readyPrefix: 'Qophii:',
    ifUnsatisfied: 'Yoo Hin Quufne (Hir’ina Deebii):',
    returnableWithin: (days) => `Guyyaa ${days} keessatti ni deebi’a`,
    itemDeduction: 'Hir’ina meeshaa:',
    losesDeliveryFee: 'Kaffaltiin geejjibaa hin deebi’u',
    deliveryRefunded: 'Kaffaltiin geejjibaa ni deebi’a',
    storePickup: 'Suuqii irraa fudhachuu',
    totalBuyerLoss: 'Hir’ina waliigalaa bitaa:',
    nonReturnableLoss: 'Kan Hin Deebine (Gurgurtaa Dhumaa · Hir’ina:',
    groupedRoute: 'Daandii Garee',
    savedPrefix: 'Qusatame',
    roadLabel: 'Daandii:',
    sharedCorridor: 'Daandii Waliinii',
    stopPrefix: 'Buufata #',
    stopsWord: 'buufatoota',
    standardWord: 'Idilee',
    sharedWord: 'Waliinii',
    extraGroupCredit: 'Kireeditii dabalataa garee:',
    completeWord: 'Xumuri',
    paymentWord: 'Kaffaltii',
    paymentDetailsBtn: 'Ibsa Kaffaltii',
    cancelling: 'Haqaa jira...',
    cancelOrderBtn: 'Ajaja Haqi',
    submitReviewBtn: 'Yaada Mirkanaa’e Ergi',
    noBookingsYet: 'Hanga ammaatti qabannaan tajaajilaa ykn kiraan hin jiru.',
    providerLabel: 'Kennituu:',
    dateLabel: 'Guyyaa:',
    atWord: 'sa’aatii',
    toWord: 'hanga',
    liveChatContractsBtn: 'Haasa’aa Kallattii fi Waliigaltee',
    approving: 'Mirkaneeffachaa jira...',
    approveRevisedQuote: 'Gatii Haaromfame Mirkaneessi',
    noDeliveriesYet: 'Hanga ammaatti gaaffiin geejjibaa ykn imalaa hin jiru.',
    receiverLabel: 'Fudhataa:',
    declaredValueLabel: 'Gatii Ibsame:',
    pendingAdminReview: 'Gamaaggama Bulchaa eegaa jira',
    counterStatementPrefix: 'Deebii Faallaa:',
    submitSenderCounterBtn: 'Deebii Ergaa Ergi',
    verifiedWord: 'Mirkanaa’eera',
    adminResolutionPrefix: 'Murtee Bulchaa:',
    hideLiveMap: 'Kaartaa Kallattii Dhoksi',
    trackDriverLive: 'Konkolaachisaa Kallattiin Hordofi',
    serviceChatBadge: 'HAASA’AA TAJAAJILAA',
    noConversationsYet:
      'Hanga ammaatti haasa’aan hin jiru. Ajaja ykn tajaajila kamiyyuu baniitii Haasa’aa Kallattii tuqi.',
    selectConversationHint: 'Ergaa dubbisuufi deebisuuf bitaa irraa haasa’aa tokko filadhu.',
    orderLiveChat: 'Haasa’aa Kallattii Ajajaa',
    bookingLiveChat: 'Haasa’aa Kallattii Qabannaa',
    directMessage: 'Ergaa Kallattii',
    loadingConversation: 'Haasa’aa fe’aa jira...',
    serviceRequestDefault: 'Gaaffii Tajaajilaa',
    myJobAdsHeading: (n) => `Beeksisa Barbaadaa Hojii Koo (${n})`,
    myJobAdsDesc:
      'Hojjechiistonni dhihoo jiran akka si argataniif dandeettii fi muuxannoo kee beeksisi.',
    advertiseYourselfBtn: 'Of Beeksisi (Barbaadaa Hojii)',
    negotiableWord: 'Mariidhaan',
    viewEditBtn: 'Ilaali / Gulaali',
    submittedAppsHeading: (n) => `Iyyannoo Hojii Galchaman (${n})`,
    noAppsYet: 'Hanga ammaatti iyyannoon hojii hin galmoofne.',
    vacancyFallback: 'Bakka Duwwaa',
    skillsPrefix: 'Dandeettii:',
    expectedPrefix: 'Kaffaltii Eegamu:',
    emptySavedDesc: 'Oomishoota, tajaajiloota ykn kiraa Argadhu keessaa ol kaa’i.',
    reviewModalTitle: 'Yaada Daldala Mirkanaa’e',
    referencePrefix: 'Wabii:',
    ratingLabel: 'Sadarkaa (1–5)',
    starsWord: 'Urjii',
    writtenFeedbackLabel: 'Yaada Barreeffamaa',
    reviewPlaceholder: 'Sirrummaa gatii, saffisaa fi qulqullina qoodi...',
    publishing: 'Maxxansaa jira...',
    publishReviewBtn: 'Yaada Maxxansi',
    disputeDescPrefix: 'Hanga Bulchaan furuutti Iskiroo hatattamaan qaba',
    disputeDescSuffix: '.',
    conflictCatLabel: 'Gosa Wal-dhabdee',
    catMissing: 'Meeshaa Bade ykn Hatame',
    catDamaged: 'Meeshaa Miidhame ykn Dogoggoraa',
    catOtp: 'Wal-harkaa Fuudhinsa / OTP Didamuu',
    catUnreachable: 'Konkolaachisaan / Fudhatan Hin Argamne',
    catRoute: 'Wal-dhabdee Daandii / Gatii',
    disputePlaceholder: 'Meeshaa bade, dogoggora ykn miidhaa ibsi...',
    freezingEscrow: 'Iskiroo qabaa jira...',
    freezeEscrowBtn: 'Wal-dhabdee Baniitii Iskiroo Qabi',
    counterModalTitle: 'Deebii Galchi',
    driverReportedPrefix: 'Konkolaachisaan gabaase',
    counterPlaceholder: 'Murtee Bulchaaf ragaa ergaa/fudhataa galchi...',
    submittingText: 'Ergaa jira...',
    submitCounterBtn: 'Deebii Ergi',
    orderWord: 'Ajaja',
    rideWord: 'Imala',
    quoteApprovedMsg: 'Gatiin haaromfame mirkanaa’ee qabannaan dhugoomeera.',
    quoteApproveFailedMsg: 'Gatii haaromfame mirkaneessuun hin danda’amne.',
    networkQuoteErr: 'Dogoggora neetwoorkii gatii mirkaneessuu.',
    orderCancelledMsg: 'Ajajni haqameera.',
    orderCancelFailedMsg: 'Ajaja haquun hin danda’amne.',
    networkCancelErr: 'Dogoggora neetwoorkii ajaja haquu.',
    reviewPublishedMsg: 'Yaadni daldala mirkanaa’ee maxxanfameera.',
    reviewPublishFailedMsg: 'Yaada maxxansuun hin danda’amne.',
    networkReviewErr: 'Dogoggora neetwoorkii yaada erguu.',
    conflictOpenedMsg: (code) => `${code} irratti wal-dhabdeen banamee Iskiroon qabameera.`,
    conflictFailedMsg: 'Wal-dhabdee gabaasuun hin danda’amne.',
    networkConflictErr: 'Dogoggora neetwoorkii wal-dhabdee banuu.',
    counterRecordedMsg: (code) => `Deebiin faallaa ${code}f galmaa’eera.`,
    counterFailedMsg: 'Deebii erguun hin danda’amne.',
    networkCounterErr: 'Dogoggora neetwoorkii deebii erguu.',
    adMarkedMsg: (title, status) => `"${title}" gara ${status}tti jijjiirameera.`,
    adAvailFailedMsg: 'Haala beeksisaa haaromsuun hin danda’amne.',
    adRemovedMsg: (title) => `"${title}" haqameera.`,
    adRemoveFailedMsg: 'Beeksisa barbaadaa hojii haquun hin danda’amne.',
    removeAdAria: (title) => `${title} haqi`,
    vehicles: { MOTORCYCLE: 'Mootar Saayikilii', CAR: 'Konkolaataa', VAN: 'Vaanii', TRUCK: 'Konkolaataa Guddaa' },
    conflictCategories: {
      PARCEL_MISSING_OR_STOLEN: 'Meeshaa Bade ykn Hatame',
      WRONG_OR_DAMAGED_ITEM: 'Meeshaa Miidhame ykn Dogoggoraa',
      DAMAGED_GOODS: 'Meeshaa Miidhame ykn Baname',
      HANDOVER_OTP_DISPUTE: 'Wal-harkaa Fuudhinsa / OTP Didamuu',
      HANDOVER_OTP_REFUSAL: 'Wal-harkaa Fuudhinsa / OTP Didamuu',
      UNRESPONSIVE_PARTY: 'Konkolaachisaan / Fudhatan Hin Argamne',
      NO_SHOW_OR_DELAY: 'Turinsa Guddaa ykn Dhufuu Dhiisuu',
      FARE_OR_ROUTE_CONFLICT: 'Wal-dhabdee Daandii / Gatii',
      FARE_OR_ROUTE_DISPUTE: 'Wal-dhabdee Daandii / Gatii',
    },
  },
};

export const CustomerActivityView: React.FC<CustomerActivityViewProps> = ({
  businesses,
  listings,
  language,
  requestedTab,
  requestedThreadKey,
  navSignal = 0,
  onNotify,
  onRefreshCatalog,
  onOpenJobSeekerAdvertise,
  onEditAd,
  onOpenPayment,
  paymentRefreshSignal = 0,
}) => {
  const t = TRANSLATIONS[language].activity;
  const tc = TRANSLATIONS[language].common;
  const copy = ACTIVITY_COPY[language];
  const { dbUser, firebaseUser, openAuthModal, authFetch } = useAuth();
  const [tab, setTab] = useState<ActivityTab>(requestedTab || 'ORDERS');
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>([]);
  const [applications, setApplications] = useState<JobApplicationRecord[]>([]);
  const [myJobSeekerAds, setMyJobSeekerAds] = useState<Listing[]>([]);
  const [myPayments, setMyPayments] = useState<PaymentTransactionRecord[]>([]);
  const [myDeliveryGroups, setMyDeliveryGroups] = useState<DeliveryGroupRecord[]>([]);
  const [favIds, setFavIds] = useState<number[]>([]);
  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [selectedThreadKey, setSelectedThreadKey] = useState<string | null>(
    requestedThreadKey ?? null
  );
  const [chatDrawerTarget, setChatDrawerTarget] = useState<ActiveChatTarget | null>(null);
  const [paymentDetailsModal, setPaymentDetailsModal] = useState<{
    transaction?: PaymentTransactionRecord | null;
    lookup?: PaymentReferenceLookup | null;
  } | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [contractRefreshSignal, setContractRefreshSignal] = useState(0);
  const chatSectionRef = useRef<HTMLDivElement>(null);

  // Verified review modal state
  const [reviewTarget, setReviewTarget] = useState<{
    businessId: number;
    listingId?: number;
    transactionRef: string;
  } | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  // Anti-theft conflict / dispute modal state
  const [disputeTarget, setDisputeTarget] = useState<DeliveryRecord | null>(null);
  const [disputeCategory, setDisputeCategory] = useState<string>('PARCEL_MISSING_OR_STOLEN');
  const [disputeReason, setDisputeReason] = useState('');
  const [counterTarget, setCounterTarget] = useState<DeliveryRecord | null>(null);
  const [counterText, setCounterText] = useState('');

  // Action busy & submission guards
  const [busyActionKey, setBusyActionKey] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [submittingDispute, setSubmittingDispute] = useState(false);
  const [submittingCounter, setSubmittingCounter] = useState(false);

  // Live Driver Tracking state
  const [trackingCodeOpen, setTrackingCodeOpen] = useState<string | null>(null);
  const [liveTrackData, setLiveTrackData] = useState<Partial<DeliveryRecord> | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const loadThreadsOnly = async () => {
    if (!firebaseUser) return;
    try {
      const res = await engagementApi.getChatThreads();
      const nextThreads: ChatThreadSummary[] = Array.isArray(res.data) ? res.data : [];
      setThreads(nextThreads);
      setSelectedThreadKey((prev) => prev || nextThreads[0]?.threadKey || null);
    } catch {
      /* ignore */
    }
  };

  const loadThreadsRef = useRef(loadThreadsOnly);
  loadThreadsRef.current = loadThreadsOnly;
  const loadWorkspaceRef = useRef<() => Promise<void>>(async () => {});

  useLiveChatInboxListener(Boolean(firebaseUser), {
    onIncomingMessage: () => {
      loadThreadsRef.current();
    },
    onContractUpdated: () => {
      setContractRefreshSignal((n) => n + 1);
      loadThreadsRef.current();
    },
    onOrderUpdated: () => {
      loadWorkspaceRef.current();
    },
    onBookingUpdated: () => {
      loadWorkspaceRef.current();
    },
    onApplicationUpdated: () => {
      loadWorkspaceRef.current();
    },
    onDeliveryUpdated: () => {
      loadWorkspaceRef.current();
    },
    onDeliveryGroupUpdated: () => {
      loadWorkspaceRef.current();
    },
  });

  const loadWorkspace = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [workspaceResult, seekerResult, threadsResult, paymentsResult, groupsResult] =
        await Promise.allSettled([
          authFetch('/api/v1/me/workspace'),
          jobSeekerApi.getMine(),
          engagementApi.getChatThreads(),
          paymentApi.getMine(),
          groupDeliveryApi.getMine(),
        ]);
      if (workspaceResult.status === 'fulfilled' && workspaceResult.value.ok) {
        const data = await workspaceResult.value.json();
        setOrders(data.orders || []);
        setBookings(data.bookings || []);
        setDeliveries(data.deliveries || []);
        setApplications(data.applications || []);
        setFavIds((data.favorites || []).map((f: { listingId: number }) => f.listingId));
      }
      if (seekerResult.status === 'fulfilled') {
        setMyJobSeekerAds(seekerResult.value.data?.listings || []);
      }
      if (threadsResult.status === 'fulfilled') {
        const nextThreads: ChatThreadSummary[] = Array.isArray(threadsResult.value.data)
          ? threadsResult.value.data
          : [];
        setThreads(nextThreads);
        setSelectedThreadKey((prev) => prev || nextThreads[0]?.threadKey || null);
      }
      if (paymentsResult.status === 'fulfilled') {
        setMyPayments(Array.isArray(paymentsResult.value.data) ? paymentsResult.value.data : []);
      }
      if (groupsResult.status === 'fulfilled') {
        const grpList = Array.isArray(groupsResult.value.data?.groups)
          ? groupsResult.value.data.groups
          : [];
        setMyDeliveryGroups(grpList);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  loadWorkspaceRef.current = loadWorkspace;

  useEffect(() => {
    if (firebaseUser) loadWorkspace();
  }, [firebaseUser, paymentRefreshSignal]);

  useEffect(() => {
    if (navSignal <= 0) return;
    if (requestedTab) {
      setTab(requestedTab);
    }
    if (requestedThreadKey) {
      setSelectedThreadKey(requestedThreadKey);
      loadThreadsRef.current();
      window.requestAnimationFrame(() => {
        chatSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
    if (
      requestedTab === 'ORDERS' ||
      requestedTab === 'BOOKINGS' ||
      requestedTab === 'DELIVERIES' ||
      requestedTab === 'JOBS'
    ) {
      loadWorkspaceRef.current();
    }
  }, [navSignal, requestedTab, requestedThreadKey]);

  useEffect(() => {
    if (!firebaseUser) {
      setMyJobSeekerAds([]);
      return;
    }
    jobSeekerApi
      .getMine()
      .then((res) => setMyJobSeekerAds(res.data?.listings || []))
      .catch(() => {});
  }, [firebaseUser, listings]);

  useEffect(() => {
    if (!trackingCodeOpen || !firebaseUser) {
      setLiveTrackData(null);
      return;
    }
    let active = true;
    const fetchLive = async () => {
      try {
        const res = await authFetch(`/api/v1/deliveries/track/${encodeURIComponent(trackingCodeOpen)}`);
        if (res.ok && active) {
          const data = await res.json();
          setLiveTrackData(data);
        }
      } catch {}
    };
    fetchLive();
    const timer = setInterval(fetchLive, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [trackingCodeOpen, firebaseUser, authFetch]);

  const bizById = useMemo(() => {
    const rec: Record<number, Business> = {};
    businesses.forEach((b) => {
      rec[b.id] = b;
    });
    return rec;
  }, [businesses]);

  const listingById = useMemo(() => {
    const rec: Record<number, Listing> = {};
    listings.forEach((l) => {
      rec[l.id] = l;
    });
    return rec;
  }, [listings]);

  const handleApproveQuote = async (bookingId: number) => {
    const key = `quote-${bookingId}`;
    if (busyActionKey === key) return;
    setBusyActionKey(key);
    try {
      const res = await authFetch(`/api/v1/bookings/${bookingId}/status`, {
        method: 'POST',
        body: JSON.stringify({ quoteApproved: true, bookingStatus: 'CONFIRMED' }),
      });
      if (res.ok) {
        onNotify(copy.quoteApprovedMsg);
        loadWorkspace();
      } else {
        const err = await res.json().catch(() => ({}));
        onNotify(err.error || copy.quoteApproveFailedMsg);
      }
    } catch {
      onNotify(copy.networkQuoteErr);
    } finally {
      setBusyActionKey(null);
    }
  };

  const handleCancelOrder = async (orderId: number) => {
    const key = `cancel-order-${orderId}`;
    if (busyActionKey === key) return;
    setBusyActionKey(key);
    try {
      const res = await authFetch(`/api/v1/orders/${orderId}/status`, {
        method: 'POST',
        body: JSON.stringify({ orderStatus: 'CANCELLED' }),
      });
      if (res.ok) {
        onNotify(copy.orderCancelledMsg);
        loadWorkspace();
      } else {
        const err = await res.json().catch(() => ({}));
        onNotify(err.error || copy.orderCancelFailedMsg);
      }
    } catch {
      onNotify(copy.networkCancelErr);
    } finally {
      setBusyActionKey(null);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget || !comment.trim() || submittingReview) return;
    setSubmittingReview(true);
    try {
      const res = await authFetch('/api/v1/reviews', {
        method: 'POST',
        body: JSON.stringify({
          businessId: reviewTarget.businessId,
          listingId: reviewTarget.listingId,
          transactionRef: reviewTarget.transactionRef,
          rating,
          comment,
        }),
      });
      if (res.ok) {
        onNotify(copy.reviewPublishedMsg);
        setReviewTarget(null);
        setComment('');
        onRefreshCatalog();
      } else {
        const err = await res.json().catch(() => ({}));
        onNotify(err.error || copy.reviewPublishFailedMsg);
      }
    } catch {
      onNotify(copy.networkReviewErr);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleReportTheft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeTarget || !disputeReason.trim() || submittingDispute) return;
    setSubmittingDispute(true);
    try {
      const res = await authFetch(`/api/v1/deliveries/${disputeTarget.id}/conflict`, {
        method: 'POST',
        body: JSON.stringify({ reason: disputeReason.trim(), category: disputeCategory }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify(copy.conflictOpenedMsg(disputeTarget.trackingCode));
        setDisputeTarget(null);
        setDisputeReason('');
        loadWorkspace();
      } else {
        onNotify(data.error || copy.conflictFailedMsg);
      }
    } catch {
      onNotify(copy.networkConflictErr);
    } finally {
      setSubmittingDispute(false);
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
        onNotify(copy.counterRecordedMsg(counterTarget.trackingCode));
        setCounterTarget(null);
        setCounterText('');
        loadWorkspace();
      } else {
        onNotify(data.error || copy.counterFailedMsg);
      }
    } catch {
      onNotify(copy.networkCounterErr);
    } finally {
      setSubmittingCounter(false);
    }
  };

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#172B3A]">{t.signInPromptTitle}</h1>
        <p className="mt-2 text-sm text-[#172B3A]/70">{t.signInPromptDesc}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('signin')}
            className="min-h-[44px] rounded-lg border border-[#172B3A]/20 bg-white px-6 py-3 text-sm font-semibold text-[#172B3A] hover:bg-[#F4F6F5]"
          >
            {TRANSLATIONS[language].nav.signIn}
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('signup')}
            className="min-h-[44px] rounded-lg bg-[#176B52] px-6 py-3 text-sm font-semibold text-white hover:bg-[#125641]"
          >
            {TRANSLATIONS[language].nav.signUp}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1440px] space-y-6 px-3.5 sm:px-6 py-5 sm:py-8">
      <div className="flex flex-col gap-4 border-b border-[#172B3A]/10 pb-5 sm:pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#172B3A] break-words">{t.title}</h1>
          <p className="mt-1 text-sm text-[#172B3A]/70">{t.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-[#172B3A]/10 bg-white p-1">
          {[
            { id: 'ORDERS', label: `${t.tabOrders} (${orders.length})` },
            { id: 'BOOKINGS', label: `${t.tabBookings} (${bookings.length})` },
            { id: 'DELIVERIES', label: `${t.tabDeliveries} (${deliveries.length})` },
            { id: 'MESSAGES', label: `${t.tabMessages} (${threads.length})` },
            { id: 'JOBS', label: `${t.tabJobs} (${applications.length})` },
            { id: 'FAVORITES', label: `${t.tabSaved} (${favIds.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`min-h-[38px] rounded-md px-2.5 sm:px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#176B52] text-white'
                  : 'text-[#172B3A]/70 hover:text-[#172B3A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2.5 rounded-xl border border-[#172B3A]/10 bg-white p-12 text-center text-sm text-[#172B3A]/70">
          <Loader2 className="h-5 w-5 animate-spin text-[#176B52]" />
          <span>{copy.loadingActivity}</span>
        </div>
      ) : (
        <>
          {tab === 'ORDERS' && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="rounded-xl border border-[#172B3A]/10 bg-white p-12 text-center text-sm text-[#172B3A]/65">
                  {copy.noOrdersYet}
                </div>
              ) : (
                orders.map((ord) => {
                  const biz = bizById[ord.businessId];
                  const snap = ord.returnPolicySnapshot;
                  const canCancel = ['REQUESTED', 'PENDING', 'CONFIRMED', 'ACCEPTED'].includes(
                    ord.orderStatus
                  );
                  return (
                    <div
                      key={ord.id}
                      className="min-w-0 rounded-xl border border-[#172B3A]/10 bg-white p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#172B3A]/10 pb-3">
                        <div className="min-w-0 break-words">
                          <span className="font-mono text-sm font-bold text-[#172B3A]">
                            {ord.orderNumber}
                          </span>
                          <span className="mx-2 text-[#172B3A]/35">·</span>
                          <span className="text-sm font-medium text-[#172B3A]">
                            {biz?.businessName || copy.vendorFallback}
                          </span>
                          <span className="mx-2 text-[#172B3A]/35">·</span>
                          <span className="text-xs font-semibold text-[#176B52]">
                            {translateStatus(ord.orderStatus, language)}
                          </span>
                        </div>
                        <span className="font-mono text-base font-bold tabular-nums text-[#172B3A]">
                          {formatEtb(ord.totalAmount)}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1 text-xs text-[#172B3A]/75">
                        {ord.itemsSnapshot.map((it, idx) => (
                          <div key={idx} className="flex items-start justify-between gap-2">
                            <span className="min-w-0 break-words">
                              {it.quantity} × {it.title} {it.variant ? `(${it.variant})` : ''}
                            </span>
                            <span className="shrink-0 font-mono tabular-nums">{formatEtb(it.lineTotal)}</span>
                          </div>
                        ))}
                        <div className="flex flex-wrap justify-between gap-2 pt-2 text-[#172B3A]/60">
                          <span>
                            {copy.paymentPrefix} {ord.paymentMethod} (
                            {translateStatus(ord.paymentStatus, language)}) ·{' '}
                            {ord.fulfillmentType === 'DELIVERY' ? copy.deliveryWord : copy.storePickup} (
                            {ord.deliveryAddress})
                          </span>
                          <span className="font-mono tabular-nums">
                            {ord.returnPolicySnapshot?.taxResponsibility === 'SELLER' &&
                            Number(ord.taxAmount) === 0
                              ? `${copy.deliveryWord} ${formatEtb(ord.deliveryFee)} · ${copy.taxFromSeller}`
                              : `${copy.deliveryWord} ${formatEtb(ord.deliveryFee)} + ${copy.vatLabel} ${formatEtb(ord.taxAmount)}`}
                          </span>
                        </div>
                        {(() => {
                          const ptx = myPayments.find(
                            (p) => p.transactionType === 'ORDER' && p.referenceId === ord.id && p.status === 'PAID'
                          );
                          if (!ptx) return null;
                          return (
                            <p className="font-mono text-[11px] text-[#176B52]">
                              {copy.paidViaPrefix} {ptx.gateway} ({ptx.txRef}) · {copy.totalWord}{' '}
                              {formatEtb(Number(ptx.grossAmount))}
                            </p>
                          );
                        })()}
                      </div>

                      {/* Order Acceptance & Approximate Ready / Delivery Time */}
                      <div className="mt-3 space-y-1 rounded-lg border border-[#172B3A]/10 bg-[#F4F6F5]/65 p-3 text-xs text-[#172B3A]/80">
                        <p>
                          <strong className="text-[#172B3A]">{copy.acceptanceTimeLabel}</strong>{' '}
                          {ord.orderStatus === 'REQUESTED' || ord.orderStatus === 'PENDING'
                            ? copy.orderSentWaiting
                            : ord.orderStatus === 'REJECTED'
                              ? `${copy.orderRejected}${ord.rejectionReason ? `: ${ord.rejectionReason}` : '.'}`
                              : ord.immediateAcceptance
                                ? copy.immediateAcceptance
                                : copy.acceptedBySeller}
                          {(ord.estimatedReadyAt || ord.estimatedReadyMinutes) &&
                            ord.orderStatus !== 'REJECTED' &&
                            ord.orderStatus !== 'CANCELLED' && (
                              <span className="ml-1 font-mono tabular-nums text-[#176B52]">
                                · {copy.readyPrefix} {formatEtaClock(ord.estimatedReadyAt, ord.estimatedReadyMinutes, language)}
                                {ord.fulfillmentType === 'DELIVERY' &&
                                  ` · ${copy.deliveryWord}: ${formatEtaClock(
                                    ord.estimatedDeliveryAt,
                                    ord.estimatedDeliveryMinutes,
                                    language
                                  )}`}
                              </span>
                            )}
                        </p>
                        {snap && (
                          <p>
                            <strong className="text-[#172B3A]">{copy.ifUnsatisfied}</strong>{' '}
                            {snap.returnable ? (
                              <span className="font-mono tabular-nums">
                                {copy.returnableWithin(snap.returnWindowDays ?? 3)} · {copy.itemDeduction}{' '}
                                {formatEtb(snap.estimatedItemLossOnReturnEtb ?? 0)} ·{' '}
                                {ord.fulfillmentType === 'DELIVERY'
                                  ? snap.deliveryFeeNonRefundableOnReturn
                                    ? `${copy.losesDeliveryFee} (${formatEtb(snap.estimatedDeliveryLossOnReturnEtb ?? 0)})`
                                    : copy.deliveryRefunded
                                  : copy.storePickup}
                                {' · '}
                                {copy.totalBuyerLoss}{' '}
                                <strong>{formatEtb(snap.estimatedTotalLossOnReturnEtb ?? 0)}</strong>
                              </span>
                            ) : (
                              <span className="font-semibold text-red-700">
                                {copy.nonReturnableLoss}{' '}
                                {formatEtb(snap.estimatedTotalLossOnReturnEtb ?? ord.totalAmount)})
                              </span>
                            )}
                          </p>
                        )}
                      </div>

                      {(() => {
                        const grp = myDeliveryGroups.find(
                          (g) =>
                            g.id === ord.deliveryGroupId ||
                            g.stops?.some((s) => s.orderId === ord.id)
                        );
                        const stop = grp?.stops?.find((s) => s.orderId === ord.id);
                        if (ord.deliveryMode !== 'GROUP' && !grp) return null;
                        const origFee = Number(
                          stop?.originalDeliveryFee ?? ord.originalDeliveryFee ?? ord.deliveryFee ?? 0
                        );
                        const sharedFee = Number(
                          stop?.sharedDeliveryFee ?? ord.sharedDeliveryFee ?? ord.deliveryFee ?? 0
                        );
                        const savedFee = Number(
                          stop?.savingsEtb ?? ord.deliverySavings ?? Math.max(0, origFee - sharedFee)
                        );
                        const refundCred = Number(stop?.refundCreditEtb ?? 0);
                        return (
                          <div className="mt-3 rounded-lg border border-[#176B52]/25 bg-emerald-50/45 p-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-[#176B52]">
                                <Route className="h-3.5 w-3.5" />
                                {copy.groupedRoute} {grp?.groupCode || `#${ord.deliveryGroupId || ''}`}
                                {grp?.status ? ` · ${translateStatus(grp.status, language)}` : ''}
                              </span>
                              <span className="font-mono text-[11px] font-bold tabular-nums text-[#176B52]">
                                {copy.savedPrefix} {formatEtb(savedFee)}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-[#172B3A]/75">
                              {copy.roadLabel} <strong>{grp?.roadName || ord.roadName || copy.sharedCorridor}</strong>
                              {stop?.stopSequence || ord.stopSequence
                                ? ` · ${copy.stopPrefix}${stop?.stopSequence ?? ord.stopSequence}`
                                : ''}
                              {grp ? ` · ${grp.memberCount}/${grp.maxCapacity} ${copy.stopsWord}` : ''}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#172B3A]/70">
                              {copy.standardWord} {formatEtb(origFee)} → {copy.sharedWord} {formatEtb(sharedFee)}
                              {refundCred > 0
                                ? ` · ${copy.extraGroupCredit} ${formatEtb(refundCred)}`
                                : ''}
                            </p>
                          </div>
                        );
                      })()}

                      <div className="mt-4 flex flex-wrap justify-end gap-2">
                        {(ord.paymentMethod === 'CHAPA' || ord.paymentMethod === 'PAYO') &&
                          ord.paymentStatus === 'PENDING_PAYMENT' &&
                          onOpenPayment && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPayment({
                                  gateway: ord.paymentMethod as 'CHAPA' | 'PAYO',
                                  transactionType: 'ORDER',
                                  referenceId: ord.id,
                                  referenceCode: ord.orderNumber,
                                  title: `${copy.orderWord} ${ord.orderNumber} (${biz?.businessName || copy.vendorFallback})`,
                                  amountEtb: Number(ord.totalAmount),
                                })
                              }
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#172B3A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#176B52]"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              {copy.completeWord} {ord.paymentMethod} {copy.paymentWord}
                            </button>
                          )}
                        {(() => {
                          const matchedPtx = myPayments.find(
                            (p) => p.transactionType === 'ORDER' && p.referenceId === ord.id
                          );
                          if (ord.paymentStatus !== 'SUCCESSFUL' && !matchedPtx) return null;
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                setPaymentDetailsModal({
                                  transaction: matchedPtx || null,
                                  lookup: matchedPtx
                                    ? null
                                    : {
                                        transactionType: 'ORDER',
                                        referenceId: ord.id,
                                        referenceCode: ord.orderNumber,
                                        customerName: ord.customerName,
                                        paymentMethod: ord.paymentMethod,
                                        paymentStatus: ord.paymentStatus,
                                        grossAmount: ord.totalAmount,
                                        taxAmount: ord.taxAmount,
                                        createdAt: ord.createdAt,
                                        deliveryMode: ord.deliveryMode,
                                        originalDeliveryFee: ord.originalDeliveryFee,
                                        sharedDeliveryFee: ord.sharedDeliveryFee,
                                        deliverySavings: ord.deliverySavings,
                                        roadName: ord.roadName,
                                      },
                                })
                              }
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-[#176B52] hover:bg-emerald-100"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                              {copy.paymentDetailsBtn}
                            </button>
                          );
                        })()}
                        {canCancel && (
                          <button
                            type="button"
                            disabled={busyActionKey === `cancel-order-${ord.id}`}
                            onClick={() => handleCancelOrder(ord.id)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                          >
                            {busyActionKey === `cancel-order-${ord.id}` && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            <span>
                              {busyActionKey === `cancel-order-${ord.id}`
                                ? copy.cancelling
                                : copy.cancelOrderBtn}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setChatDrawerTarget({
                              threadKey: `order:${ord.id}`,
                              orderId: ord.id,
                              businessId: ord.businessId,
                              recipientUid: biz?.ownerUid,
                              title: `${copy.orderWord} ${ord.orderNumber} · ${t.liveChat}`,
                              subtitle: biz?.businessName || copy.vendorFallback,
                            })
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#176B52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#125641]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          {t.liveChat}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setReviewTarget({
                              businessId: ord.businessId,
                              listingId: ord.itemsSnapshot[0]?.listingId,
                              transactionRef: ord.orderNumber,
                            })
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#172B3A]/15 px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5]"
                        >
                          <Star className="h-3.5 w-3.5 text-[#F4A62A]" />
                          {copy.submitReviewBtn}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'BOOKINGS' && (
            <div className="space-y-4">
              <ContractOfferSection
                language={language}
                refreshSignal={contractRefreshSignal}
                onContractChanged={() => {
                  setContractRefreshSignal((n) => n + 1);
                  loadWorkspace();
                }}
              />

              {bookings.length === 0 ? (
                <div className="rounded-xl border border-[#172B3A]/10 bg-white p-12 text-center text-sm text-[#172B3A]/65">
                  {copy.noBookingsYet}
                </div>
              ) : (
                bookings.map((b) => {
                  const biz = bizById[b.businessId];
                  const listing = listingById[b.listingId];
                  return (
                    <div
                      key={b.id}
                      className="min-w-0 rounded-xl border border-[#172B3A]/10 bg-white p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#172B3A]/10 pb-3">
                        <div className="min-w-0 break-words">
                          <span className="font-mono text-sm font-bold text-[#172B3A]">
                            {b.bookingReference}
                          </span>
                          <span className="mx-2 text-[#172B3A]/35">·</span>
                          <span className="text-sm font-semibold text-[#172B3A]">
                            {listing?.title || b.bookingType}
                          </span>
                          <span className="mx-2 text-[#172B3A]/35">·</span>
                          <span className="text-xs font-semibold text-[#176B52]">
                            {translateStatus(b.bookingStatus, language)}
                          </span>
                        </div>
                        <span className="font-mono text-base font-bold tabular-nums text-[#172B3A]">
                          {formatEtb(b.agreedPrice)}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1 text-xs text-[#172B3A]/75">
                        <p className="break-words">
                          {copy.providerLabel} {biz?.businessName} · {copy.dateLabel} {b.scheduledDate}
                          {b.endDate ? ` ${copy.toWord} ${b.endDate}` : ` ${copy.atWord} ${b.scheduledTime}`} · {copy.paymentPrefix}{' '}
                          <span className="font-mono font-semibold">
                            {b.paymentMethod} ({translateStatus(b.paymentStatus, language)})
                          </span>
                        </p>
                        {b.priceBreakdown.map((p, idx) => (
                          <div key={idx} className="flex items-start justify-between gap-2">
                            <span className="min-w-0 break-words">{p.label}</span>
                            <span className="shrink-0 font-mono tabular-nums">{formatEtb(p.amount)}</span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 flex flex-wrap justify-end gap-2">
                        {(b.paymentMethod === 'CHAPA' || b.paymentMethod === 'PAYO') &&
                          b.paymentStatus === 'PENDING_PAYMENT' &&
                          onOpenPayment && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPayment({
                                  gateway: b.paymentMethod as 'CHAPA' | 'PAYO',
                                  transactionType: 'BOOKING',
                                  referenceId: b.id,
                                  referenceCode: b.bookingReference,
                                  title: `${listing?.title || b.bookingType} (${b.bookingReference})`,
                                  amountEtb: Number(b.quotedPrice || b.agreedPrice),
                                })
                              }
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#172B3A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#176B52]"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              {copy.completeWord} {b.paymentMethod} {copy.paymentWord}
                            </button>
                          )}
                        {(() => {
                          const matchedPtx = myPayments.find(
                            (p) => p.transactionType === 'BOOKING' && p.referenceId === b.id
                          );
                          if (b.paymentStatus !== 'SUCCESSFUL' && !matchedPtx) return null;
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                setPaymentDetailsModal({
                                  transaction: matchedPtx || null,
                                  lookup: matchedPtx
                                    ? null
                                    : {
                                        transactionType: 'BOOKING',
                                        referenceId: b.id,
                                        referenceCode: b.bookingReference,
                                        customerName: b.customerName,
                                        paymentMethod: b.paymentMethod,
                                        paymentStatus: b.paymentStatus,
                                        grossAmount: b.quotedPrice || b.agreedPrice,
                                        createdAt: b.createdAt,
                                      },
                                })
                              }
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-[#176B52] hover:bg-emerald-100"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                              {copy.paymentDetailsBtn}
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() =>
                            setChatDrawerTarget({
                              threadKey: `booking:${b.id}`,
                              bookingId: b.id,
                              businessId: b.businessId,
                              listingId: b.listingId,
                              recipientUid: biz?.ownerUid,
                              title: `${b.bookingReference} · ${t.liveChat}`,
                              subtitle: `${listing?.title || b.bookingType} · ${biz?.businessName || copy.providerFallback}`,
                              enableContracts: true,
                              isOwner: false,
                            })
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#176B52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#125641]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          {copy.liveChatContractsBtn}
                        </button>
                        {b.bookingStatus === 'QUOTED' && !b.quoteApproved && (
                          <button
                            type="button"
                            disabled={busyActionKey === `quote-${b.id}`}
                            onClick={() => handleApproveQuote(b.id)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#176B52] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                          >
                            {busyActionKey === `quote-${b.id}` && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            <span>
                              {busyActionKey === `quote-${b.id}`
                                ? copy.approving
                                : `${copy.approveRevisedQuote} (${formatEtb(b.quotedPrice || b.agreedPrice)})`}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setReviewTarget({
                              businessId: b.businessId,
                              listingId: b.listingId,
                              transactionRef: b.bookingReference,
                            })
                          }
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#172B3A]/15 px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5]"
                        >
                          <Star className="h-3.5 w-3.5 text-[#F4A62A]" />
                          {copy.submitReviewBtn}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'DELIVERIES' && (
            <div className="space-y-4">
              {deliveries.length === 0 ? (
                <div className="rounded-xl border border-[#172B3A]/10 bg-white p-12 text-center text-sm text-[#172B3A]/65">
                  {copy.noDeliveriesYet}
                </div>
              ) : (
                deliveries.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-[#172B3A]/10 bg-white p-5 space-y-4"
                  >
                    <div className="flex flex-wrap justify-between gap-3 border-b border-[#172B3A]/10 pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-[#172B3A]">
                            {d.trackingCode}
                          </span>
                          <span className="text-[#172B3A]/35">·</span>
                          <span className="text-xs font-semibold text-[#176B52]">
                            {translateStatus(d.status, language)}
                          </span>
                          <span className="text-[#172B3A]/35">·</span>
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#172B3A]">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#176B52]" />
                            {t.escrowHeld}: {translateStatus(d.escrowStatus || 'HELD_IN_ESCROW', language)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#172B3A]/75">
                          {d.pickupLocation} → {d.destinationLocation} ({d.distanceKm} km ·{' '}
                          {copy.vehicles[d.vehicleType as keyof typeof copy.vehicles] || d.vehicleType})
                        </p>
                        {d.receiverName && (
                          <p className="mt-0.5 text-xs text-[#172B3A]/60">
                            {copy.receiverLabel} {d.receiverName} ({d.receiverPhone}) · {copy.declaredValueLabel}{' '}
                            <span className="font-mono font-semibold">
                              {formatEtb(d.declaredValue || 0)}
                            </span>{' '}
                            · {copy.vatLabel}:{' '}
                            <span className="font-mono">{formatEtb(d.taxAmount || 0)}</span>
                          </p>
                        )}
                      </div>
                      <span className="font-mono text-base font-bold tabular-nums text-[#176B52]">
                        {formatEtb(d.totalFee)}
                      </span>
                    </div>

                    {(() => {
                      const grp = myDeliveryGroups.find(
                        (g) =>
                          g.id === d.deliveryGroupId ||
                          g.stops?.some((s) => s.deliveryRequestId === d.id)
                      );
                      const stop = grp?.stops?.find((s) => s.deliveryRequestId === d.id);
                      if (d.deliveryMode !== 'GROUP' && !grp) return null;
                      const origFee = Number(
                        stop?.originalDeliveryFee ?? d.originalDeliveryFee ?? d.totalFee ?? 0
                      );
                      const sharedFee = Number(
                        stop?.sharedDeliveryFee ?? d.sharedDeliveryFee ?? d.totalFee ?? 0
                      );
                      const savedFee = Number(
                        stop?.savingsEtb ?? d.deliverySavings ?? Math.max(0, origFee - sharedFee)
                      );
                      const refundCred = Number(stop?.refundCreditEtb ?? 0);
                      return (
                        <div className="rounded-lg border border-[#176B52]/25 bg-emerald-50/45 p-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#176B52]">
                              <Route className="h-3.5 w-3.5" />
                              {copy.groupedRoute} {grp?.groupCode || `#${d.deliveryGroupId || ''}`}
                              {grp?.status ? ` · ${translateStatus(grp.status, language)}` : ''}
                            </span>
                            <span className="font-mono text-[11px] font-bold tabular-nums text-[#176B52]">
                              {copy.savedPrefix} {formatEtb(savedFee)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#172B3A]/75">
                            {copy.roadLabel} <strong>{grp?.roadName || d.roadName || copy.sharedCorridor}</strong>
                            {stop?.stopSequence || d.stopSequence
                              ? ` · ${copy.stopPrefix}${stop?.stopSequence ?? d.stopSequence}`
                              : ''}
                            {grp ? ` · ${grp.memberCount}/${grp.maxCapacity} ${copy.stopsWord}` : ''}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#172B3A]/70">
                            {copy.standardWord} {formatEtb(origFee)} → {copy.sharedWord} {formatEtb(sharedFee)}
                            {refundCred > 0
                              ? ` · ${copy.extraGroupCredit} ${formatEtb(refundCred)}`
                              : ''}
                          </p>
                        </div>
                      );
                    })()}

                    {d.status === 'DISPUTED' || d.escrowStatus === 'FROZEN_DISPUTE' ? (
                      <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
                        <div className="flex items-start gap-2 font-semibold">
                          <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                          <div>
                            <p>
                              {t.disputeFrozenBadge}{' '}
                              {d.conflictCategory
                                ? `(${copy.conflictCategories[d.conflictCategory] || translateStatus(d.conflictCategory, language)})`
                                : ''}{' '}
                              — {d.disputeReason || copy.pendingAdminReview}
                            </p>
                            {d.conflictCounterStatement && (
                              <p className="mt-1 font-normal text-[#172B3A]">
                                {copy.counterStatementPrefix} {d.conflictCounterStatement}
                              </p>
                            )}
                          </div>
                        </div>
                        {d.conflictRaisedByRole === 'DRIVER' &&
                          d.conflictStatus !== 'RESOLVED' &&
                          !d.conflictCounterStatement && (
                            <button
                              type="button"
                              onClick={() => setCounterTarget(d)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#172B3A]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5]"
                            >
                              <MessageSquareWarning className="h-3.5 w-3.5" />
                              {copy.submitSenderCounterBtn}
                            </button>
                          )}
                      </div>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2 text-xs">
                        <div className="rounded-lg border border-[#172B3A]/10 bg-[#F4F6F5]/70 p-3">
                          <p className="text-[11px] text-[#172B3A]/65">{t.pickupOtpHint}</p>
                          <p className="mt-1 font-mono text-base font-bold text-[#172B3A]">
                            {d.pickupOtp || copy.verifiedWord}
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#176B52]/25 bg-emerald-50/40 p-3">
                          <p className="text-[11px] text-[#176B52]">{t.deliveryOtpHint}</p>
                          <p className="mt-1 font-mono text-base font-bold text-[#176B52]">
                            {d.deliveryOtp || copy.verifiedWord}
                          </p>
                        </div>
                      </div>
                    )}

                    {d.conflictResolution && (
                      <div className="rounded-lg border border-[#176B52]/25 bg-emerald-50/50 px-3 py-2 text-xs font-semibold text-[#176B52]">
                        {copy.adminResolutionPrefix} {d.conflictResolution}
                      </div>
                    )}

                    {trackingCodeOpen === d.trackingCode && (
                      <div className="pt-1">
                        <LiveDriverTrackerMap
                          pickupLat={liveTrackData?.pickupLat ? Number(liveTrackData.pickupLat) : d.pickupLat ? Number(d.pickupLat) : null}
                          pickupLng={liveTrackData?.pickupLng ? Number(liveTrackData.pickupLng) : d.pickupLng ? Number(d.pickupLng) : null}
                          pickupLabel={d.pickupLocation}
                          destinationLat={liveTrackData?.destinationLat ? Number(liveTrackData.destinationLat) : d.destinationLat ? Number(d.destinationLat) : null}
                          destinationLng={liveTrackData?.destinationLng ? Number(liveTrackData.destinationLng) : d.destinationLng ? Number(d.destinationLng) : null}
                          destinationLabel={d.destinationLocation}
                          driverLat={liveTrackData?.driverLat ? Number(liveTrackData.driverLat) : d.driverLat ? Number(d.driverLat) : null}
                          driverLng={liveTrackData?.driverLng ? Number(liveTrackData.driverLng) : d.driverLng ? Number(d.driverLng) : null}
                          driverName={liveTrackData?.driverName || d.driverName}
                          driverUpdatedAt={liveTrackData?.driverLocationUpdatedAt || d.driverLocationUpdatedAt}
                          language={language}
                          heightClass="h-[240px] sm:h-[300px]"
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2">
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
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#172B3A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#176B52]"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            {copy.completeWord} {d.paymentMethod} {copy.paymentWord}
                          </button>
                        )}
                      {(() => {
                        const matchedPtx = myPayments.find(
                          (p) =>
                            (p.transactionType === 'DELIVERY' || p.transactionType === 'RIDE') &&
                            p.referenceId === d.id
                        );
                        if (d.escrowStatus === 'AWAITING_PAYMENT' && !matchedPtx) return null;
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              setPaymentDetailsModal({
                                transaction: matchedPtx || null,
                                lookup: matchedPtx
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
                                      deliveryMode: d.deliveryMode,
                                      originalDeliveryFee: d.originalDeliveryFee,
                                      sharedDeliveryFee: d.sharedDeliveryFee,
                                      deliverySavings: d.deliverySavings,
                                      roadName: d.roadName,
                                    },
                              })
                            }
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-[#176B52] hover:bg-emerald-100"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            {copy.paymentDetailsBtn}
                          </button>
                        );
                      })()}
                      {d.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          onClick={() =>
                            setTrackingCodeOpen((prev) =>
                              prev === d.trackingCode ? null : d.trackingCode
                            )
                          }
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                            trackingCodeOpen === d.trackingCode
                              ? 'border-[#176B52] bg-[#176B52] text-white'
                              : 'border-[#176B52]/30 bg-emerald-50/60 text-[#176B52] hover:bg-emerald-100/70'
                          }`}
                        >
                          <Radio className="h-3.5 w-3.5" />
                          {trackingCodeOpen === d.trackingCode
                            ? copy.hideLiveMap
                            : copy.trackDriverLive}
                        </button>
                      )}

                      {d.status !== 'COMPLETED' &&
                        d.status !== 'CANCELLED' &&
                        d.status !== 'DISPUTED' && (
                          <button
                            type="button"
                            onClick={() => setDisputeTarget(d)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/60 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            {t.reportTheftBtn}
                          </button>
                        )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'MESSAGES' && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="min-w-0 space-y-2 rounded-xl border border-[#172B3A]/10 bg-white p-3.5 lg:col-span-5">
                <div className="flex items-center justify-between border-b border-[#172B3A]/10 pb-2.5">
                  <h2 className="font-display text-sm font-bold text-[#172B3A]">
                    {t.tabMessages} ({threads.length})
                  </h2>
                  <button
                    type="button"
                    onClick={loadThreadsOnly}
                    className="text-xs font-semibold text-[#176B52] hover:underline"
                  >
                    {tc.refresh}
                  </button>
                </div>
                {threads.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#172B3A]/60">
                    {copy.noConversationsYet}
                  </p>
                ) : (
                  <div className="max-h-[420px] space-y-2 overflow-y-auto overflow-x-hidden pr-1">
                    {threads.map((th) => {
                      const active = selectedThreadKey === th.threadKey;
                      const presence = formatLastSeenStatus(
                        th.otherPartyLastSeenAt,
                        th.otherPartyActiveLastMinute,
                        nowTick,
                        language
                      );
                      return (
                        <button
                          key={th.threadKey}
                          type="button"
                          onClick={() => setSelectedThreadKey(th.threadKey)}
                          className={`w-full min-w-0 rounded-lg border p-3 text-left transition ${
                            active
                              ? 'border-[#176B52] bg-emerald-50/60'
                              : 'border-[#172B3A]/10 bg-[#F4F6F5]/50 hover:bg-[#F4F6F5]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-bold text-[#172B3A]">
                              {th.otherPartyName || th.businessName}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] font-semibold text-[#176B52]">
                              {th.orderNumber
                                ? th.orderNumber
                                : th.bookingReference
                                  ? th.bookingReference
                                  : copy.serviceChatBadge}
                            </span>
                          </div>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#172B3A]/65">
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                presence.isActiveNow ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                              }`}
                            />
                            <span className={presence.isActiveNow ? 'font-semibold text-[#176B52]' : ''}>
                              {presence.label}
                            </span>
                          </p>
                          {th.listingTitle && (
                            <p className="mt-0.5 truncate text-[11px] font-medium text-[#172B3A]/75">
                              {th.listingTitle}
                            </p>
                          )}
                          <p className="mt-1 line-clamp-1 text-[11px] text-[#172B3A]/65">
                            {th.lastMessage?.senderName}: {th.lastMessage?.body}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div ref={chatSectionRef} className="min-w-0 space-y-4 lg:col-span-7">
                {(() => {
                  const selected =
                    threads.find((th) => th.threadKey === selectedThreadKey) ||
                    (selectedThreadKey ? null : threads[0]);
                  const activeThreadKey = selected?.threadKey || selectedThreadKey;
                  if (!activeThreadKey) {
                    return (
                      <div className="flex h-72 items-center justify-center rounded-xl border border-[#172B3A]/10 bg-white p-8 text-center text-xs text-[#172B3A]/60">
                        {copy.selectConversationHint}
                      </div>
                    );
                  }
                  const selectedBiz = selected?.businessId ? bizById[selected.businessId] : undefined;
                  const myUids = new Set(
                    [dbUser?.uid, dbUser?.firebaseUid, firebaseUser?.uid].filter(Boolean) as string[]
                  );
                  const isThreadOwner = Boolean(
                    selected?.viewerIsOwner || (selectedBiz && myUids.has(selectedBiz.ownerUid))
                  );
                  return (
                    <>
                      <LiveChatPanel
                        threadKey={activeThreadKey}
                        businessId={selected?.businessId}
                        listingId={selected?.listingId}
                        orderId={selected?.orderId}
                        bookingId={selected?.bookingId}
                        recipientUid={selected?.otherPartyUid}
                        language={language}
                        title={
                          selected
                            ? selected.otherPartyName || selected.businessName
                            : activeThreadKey.startsWith('order:')
                              ? copy.orderLiveChat
                              : activeThreadKey.startsWith('booking:')
                                ? copy.bookingLiveChat
                                : copy.directMessage
                        }
                        subtitle={
                          selected
                            ? selected.orderNumber
                              ? `${copy.orderWord} ${selected.orderNumber} (${translateStatus(selected.orderStatus || 'ACTIVE', language)})`
                              : selected.listingTitle || selected.businessName
                            : copy.loadingConversation
                        }
                        initialLastSeenAt={selected?.otherPartyLastSeenAt}
                        initialActiveLastMinute={selected?.otherPartyActiveLastMinute}
                        placeholder={TRANSLATIONS[language].discover.writeReply}
                        onMessageSentOrReceived={() => loadThreadsOnly()}
                        onContractUpdated={() => setContractRefreshSignal((n) => n + 1)}
                      />
                      {!selected?.orderId && (
                        <ContractOfferSection
                          threadKey={activeThreadKey}
                          businessId={selected?.businessId}
                          listingId={selected?.listingId}
                          bookingId={selected?.bookingId}
                          recipientUid={selected?.otherPartyUid}
                          defaultTitle={
                            selected?.listingTitle || selected?.businessName || copy.serviceRequestDefault
                          }
                          isOwner={isThreadOwner}
                          compact
                          language={language}
                          refreshSignal={contractRefreshSignal}
                          onContractChanged={() => {
                            setContractRefreshSignal((n) => n + 1);
                            loadThreadsOnly();
                          }}
                        />
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          {tab === 'JOBS' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#172B3A]/10 bg-white p-5">
                <div>
                  <h2 className="font-display text-base font-bold text-[#172B3A]">
                    {copy.myJobAdsHeading(myJobSeekerAds.length)}
                  </h2>
                  <p className="text-xs text-[#172B3A]/65">{copy.myJobAdsDesc}</p>
                </div>
                {onOpenJobSeekerAdvertise && (
                  <button
                    type="button"
                    onClick={onOpenJobSeekerAdvertise}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125641]"
                  >
                    <Briefcase className="h-3.5 w-3.5" />
                    {copy.advertiseYourselfBtn}
                  </button>
                )}
              </div>

              {myJobSeekerAds.length > 0 && (
                <div className="space-y-3">
                  {myJobSeekerAds.map((ad) => (
                    <div
                      key={`seeker-${ad.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#176B52]/20 bg-white p-4 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[#172B3A]">{ad.title}</p>
                        <p className="mt-1 line-clamp-2 text-[#172B3A]/70">{ad.description}</p>
                        <p className="mt-1 font-mono text-[11px] text-[#176B52]">
                          {ad.isUnpaid && Number(ad.basePrice) === 0
                            ? copy.negotiableWord
                            : `${formatEtb(ad.basePrice)} / ${ad.pricingUnit}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {onEditAd && (
                          <button
                            type="button"
                            onClick={() => onEditAd(ad)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#176B52]/30 bg-emerald-50 px-2.5 py-1 font-semibold text-[#176B52] hover:bg-emerald-100"
                          >
                            <Pencil className="h-3 w-3" />
                            {copy.viewEditBtn}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyActionKey === `ad-toggle-${ad.id}`}
                          onClick={async () => {
                            if (busyActionKey === `ad-toggle-${ad.id}`) return;
                            setBusyActionKey(`ad-toggle-${ad.id}`);
                            try {
                              const next =
                                ad.availabilityStatus === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE';
                              await businessApi.updateAvailability(ad.id, { availabilityStatus: next });
                              onNotify(copy.adMarkedMsg(ad.title, translateStatus(next, language)));
                              await loadWorkspace();
                              onRefreshCatalog();
                            } catch {
                              onNotify(copy.adAvailFailedMsg);
                            } finally {
                              setBusyActionKey(null);
                            }
                          }}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#176B52]/30 px-2.5 py-1 font-semibold text-[#176B52] disabled:opacity-60"
                        >
                          {busyActionKey === `ad-toggle-${ad.id}` && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          <span>{translateStatus(ad.availabilityStatus, language)}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyActionKey === `ad-del-${ad.id}`}
                          onClick={async () => {
                            if (busyActionKey === `ad-del-${ad.id}`) return;
                            setBusyActionKey(`ad-del-${ad.id}`);
                            try {
                              await jobSeekerApi.remove(ad.id);
                              onNotify(copy.adRemovedMsg(ad.title));
                              await loadWorkspace();
                              onRefreshCatalog();
                            } catch {
                              onNotify(copy.adRemoveFailedMsg);
                            } finally {
                              setBusyActionKey(null);
                            }
                          }}
                          aria-label={copy.removeAdAria(ad.title)}
                          className="flex h-9 w-9 items-center justify-center rounded-md border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-60"
                        >
                          {busyActionKey === `ad-del-${ad.id}` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                <h3 className="font-display text-sm font-bold text-[#172B3A]">
                  {copy.submittedAppsHeading(applications.length)}
                </h3>
                {applications.length === 0 ? (
                  <div className="rounded-xl border border-[#172B3A]/10 bg-white p-10 text-center text-sm text-[#172B3A]/65">
                    {copy.noAppsYet}
                  </div>
                ) : (
                  applications.map((a) => {
                    const job = listingById[a.listingId];
                    const biz = bizById[a.businessId];
                    return (
                      <div key={a.id} className="rounded-xl border border-[#172B3A]/10 bg-white p-5">
                        <div className="flex flex-wrap justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[#172B3A]">
                              {job?.title || copy.vacancyFallback} · {biz?.businessName}
                            </p>
                            <p className="mt-1 text-xs text-[#172B3A]/70">
                              {copy.skillsPrefix} {a.skills} · {copy.expectedPrefix}{' '}
                              {formatEtb(a.expectedCompensation)}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#176B52]">
                            {translateStatus(a.applicationStatus, language)}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === 'FAVORITES' && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {favIds.length === 0 ? (
                <div className="col-span-full rounded-xl border border-[#172B3A]/10 bg-white p-12 text-center text-sm text-[#172B3A]/65">
                  {copy.emptySavedDesc}
                </div>
              ) : (
                favIds.map((id) => {
                  const l = listingById[id];
                  if (!l) return null;
                  return (
                    <div key={id} className="rounded-xl border border-[#172B3A]/10 bg-white p-5">
                      <p className="font-semibold text-[#172B3A]">{l.title}</p>
                      <p className="mt-1 font-mono text-sm font-bold text-[#176B52]">
                        {formatEtb(l.discountPrice || l.basePrice)} / {l.pricingUnit}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </>
      )}

      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center overflow-x-hidden bg-[#172B3A]/45 p-2 sm:items-center sm:p-4">
          <form
            onSubmit={handleSubmitReview}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto space-y-4 overflow-x-hidden rounded-xl bg-white p-4 shadow-2xl sm:p-6"
          >
            <h2 className="font-display text-lg font-semibold text-[#172B3A]">
              {copy.reviewModalTitle}
            </h2>
            <p className="font-mono text-xs text-[#172B3A]/60 break-all">
              {copy.referencePrefix} {reviewTarget.transactionRef}
            </p>
            <div>
              <label className="block text-xs font-medium text-[#172B3A]/75">
                {copy.ratingLabel}
              </label>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#172B3A]/15 px-3 py-2 text-sm"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} {copy.starsWord}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172B3A]/75">
                {copy.writtenFeedbackLabel}
              </label>
              <textarea
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={copy.reviewPlaceholder}
                className="mt-1 w-full rounded-lg border border-[#172B3A]/15 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="min-h-[40px] rounded-lg border border-[#172B3A]/15 px-4 py-2 text-xs font-semibold"
              >
                {tc.cancel}
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {submittingReview && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{submittingReview ? copy.publishing : copy.publishReviewBtn}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {disputeTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center overflow-x-hidden bg-[#172B3A]/50 p-2 sm:items-center sm:p-4">
          <form
            onSubmit={handleReportTheft}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto space-y-4 overflow-x-hidden rounded-xl bg-white p-4 shadow-2xl sm:p-6"
          >
            <h2 className="font-display text-lg font-bold text-red-700">
              {t.reportTheftBtn} · {disputeTarget.trackingCode}
            </h2>
            <p className="text-xs text-[#172B3A]/75">
              {copy.disputeDescPrefix} ({formatEtb(disputeTarget.escrowAmount || disputeTarget.totalFee)})
              {copy.disputeDescSuffix}
            </p>
            <div>
              <label className="block text-xs font-medium text-[#172B3A]/75">
                {copy.conflictCatLabel}
              </label>
              <select
                value={disputeCategory}
                onChange={(e) => setDisputeCategory(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/20 bg-[#F4F6F5] px-3 text-xs font-medium"
              >
                <option value="PARCEL_MISSING_OR_STOLEN">{copy.catMissing}</option>
                <option value="WRONG_OR_DAMAGED_ITEM">{copy.catDamaged}</option>
                <option value="HANDOVER_OTP_DISPUTE">{copy.catOtp}</option>
                <option value="UNRESPONSIVE_PARTY">{copy.catUnreachable}</option>
                <option value="FARE_OR_ROUTE_CONFLICT">{copy.catRoute}</option>
              </select>
            </div>
            <textarea
              required
              rows={3}
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder={copy.disputePlaceholder}
              className="w-full rounded-lg border border-[#172B3A]/20 p-3 text-xs"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisputeTarget(null)}
                className="min-h-[40px] rounded-lg border border-[#172B3A]/15 px-4 py-2 text-xs font-semibold"
              >
                {tc.cancel}
              </button>
              <button
                type="submit"
                disabled={submittingDispute}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {submittingDispute && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{submittingDispute ? copy.freezingEscrow : copy.freezeEscrowBtn}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {counterTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center overflow-x-hidden bg-[#172B3A]/50 p-2 sm:items-center sm:p-4">
          <form
            onSubmit={handleSubmitCounterStatement}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto space-y-4 overflow-x-hidden rounded-xl bg-white p-4 shadow-2xl sm:p-6"
          >
            <h2 className="font-display text-lg font-bold text-[#172B3A]">
              {copy.counterModalTitle} · {counterTarget.trackingCode}
            </h2>
            <p className="text-xs text-[#172B3A]/75">
              {copy.driverReportedPrefix} (
              {counterTarget.conflictCategory
                ? copy.conflictCategories[counterTarget.conflictCategory] ||
                  counterTarget.conflictCategory
                : ''}
              ): {counterTarget.disputeReason}
            </p>
            <textarea
              required
              rows={3}
              value={counterText}
              onChange={(e) => setCounterText(e.target.value)}
              placeholder={copy.counterPlaceholder}
              className="w-full rounded-lg border border-[#172B3A]/20 p-3 text-xs"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setCounterTarget(null)}
                className="min-h-[40px] rounded-lg border border-[#172B3A]/15 px-4 py-2 text-xs font-semibold"
              >
                {tc.cancel}
              </button>
              <button
                type="submit"
                disabled={submittingCounter}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {submittingCounter && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{submittingCounter ? copy.submittingText : copy.submitCounterBtn}</span>
              </button>
            </div>
          </form>
        </div>
      )}
      <LiveChatDrawer
        target={chatDrawerTarget}
        language={language}
        onClose={() => setChatDrawerTarget(null)}
        onMessageReceived={() => loadThreadsOnly()}
      />
      <PaymentDetailsModal
        open={Boolean(paymentDetailsModal)}
        transaction={paymentDetailsModal?.transaction}
        lookup={paymentDetailsModal?.lookup}
        viewerRole={dbUser?.isAdmin ? 'ADMIN' : 'PAYER'}
        language={language}
        onClose={() => setPaymentDetailsModal(null)}
      />
    </div>
  );
};
