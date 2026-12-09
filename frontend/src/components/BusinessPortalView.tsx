import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertCircle,
  Briefcase,
  Building2,
  CalendarCheck,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  ImagePlus,
  Landmark,
  Loader2,
  MapPin,
  Menu,
  MessageSquare,
  Navigation,
  Package,
  Pencil,
  Plus,
  QrCode,
  Radio,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  ShoppingBag,
  Upload,
  UserCheck,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import {
  parseEntityId,
  type BankDirectoryItem,
  type BookingRecord,
  type Business,
  type Category,
  type CategoryDocumentRequirement,
  type ChatThreadSummary,
  type CommissionRecord,
  type JobApplicationRecord,
  type KnownLocationRecord,
  type Listing,
  type ListingMetadata,
  type OnboardingGovernance,
  type OrderRecord,
  type PaymentTransactionRecord,
  type ProviderRegistration,
} from '../types/nearestyou.ts';
import { extractSubCitiesFromKnownLocations, formatEtb } from '../utils/geo.ts';
import {
  formatPricingModelLabel,
  getCategoryLabel,
  getDocumentLabel,
  TRANSLATIONS,
  translateRole,
  translateStatus,
  type AppLanguage,
} from '../utils/i18n.ts';
import {
  compressImageFile,
  extractYouTubeVideoId,
  MAX_PRODUCT_IMAGES,
  readFileAsDataUrl,
} from '../utils/media.ts';
import { calculateReturnLoss } from '../utils/listingPolicy.ts';
import { formatEtaClock, formatLastSeenStatus } from '../utils/presence.ts';
import { businessApi, engagementApi, paymentApi } from '../api/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useLiveChatInboxListener } from '../hooks/useLiveChat.ts';
import { ContractOfferSection } from './ContractOfferSection.tsx';
import { ListingVisual } from './ListingVisual.tsx';
import { LiveChatDrawer, type ActiveChatTarget } from './LiveChatDrawer.tsx';
import { LiveChatPanel } from './LiveChatPanel.tsx';
import { PaymentDetailsModal, type PaymentReferenceLookup } from './PaymentDetailsModal.tsx';
import { ProviderOnboardingWizard } from './ProviderOnboardingWizard.tsx';
import { RealtimeLocationPickerMap } from './ServiceMap.tsx';

export type BusinessPortalTab =
  | 'PROVIDER_KYC'
  | 'PEER_VOUCH'
  | 'APPROVALS'
  | 'REGISTER'
  | 'CATALOG'
  | 'ORDERS'
  | 'BOOKINGS'
  | 'MESSAGES'
  | 'RECRUITMENT'
  | 'PAYOUTS';

interface BusinessPortalViewProps {
  categories: Category[];
  documentRequirements: CategoryDocumentRequirement[];
  businesses: Business[];
  listings: Listing[];
  governance: OnboardingGovernance;
  knownLocations?: KnownLocationRecord[];
  language?: AppLanguage;
  initialTab?: BusinessPortalTab;
  requestedTab?: BusinessPortalTab;
  requestedThreadKey?: string | null;
  navSignal?: number;
  paymentRefreshSignal?: number;
  onRefreshCatalog: () => void;
  onNotify: (msg: string) => void;
  onEditListing?: (listing: Listing) => void;
  onSwitchToDiscover?: () => void;
}

const SECTION_META_I18N: Record<
  AppLanguage,
  Record<BusinessPortalTab, { title: string; subtitle: string; group: string }>
> = {
  en: {
    CATALOG: {
      title: 'Catalog & Pricing',
      subtitle: 'Manage active listings, upfront ETB pricing, media, tax settings, and return policies.',
      group: 'Storefront & Operations',
    },
    ORDERS: {
      title: 'Orders & Fulfillment',
      subtitle: 'Review incoming order requests, confirm ready/delivery ETAs, and chat with buyers.',
      group: 'Storefront & Operations',
    },
    BOOKINGS: {
      title: 'Service Requests & Bookings',
      subtitle: 'Track scheduled services, send custom quotes, manage contracts, and settle milestones.',
      group: 'Storefront & Operations',
    },
    MESSAGES: {
      title: 'Messages & Live Chat',
      subtitle: 'Respond to client inquiries, negotiate service contracts, and share voice or file updates.',
      group: 'Storefront & Operations',
    },
    RECRUITMENT: {
      title: 'Recruitment Pipeline',
      subtitle: 'Review job applicants, shortlist candidates, and update hiring outcomes.',
      group: 'Storefront & Operations',
    },
    PAYOUTS: {
      title: 'Sales Account & Payout Ledger',
      subtitle: 'Bind your Ethiopian bank, Telebirr, or Payo payout account and audit net settlements.',
      group: 'Business & Finance',
    },
    REGISTER: {
      title: 'Businesses & Locations',
      subtitle: 'Register verified Ethiopian storefronts and manage live OpenStreetMap pins.',
      group: 'Business & Finance',
    },
    PROVIDER_KYC: {
      title: 'Provider KYC & Verification',
      subtitle: 'Complete Fayda ID verification, live camera liveness, and category document uploads.',
      group: 'Trust & Verification',
    },
    PEER_VOUCH: {
      title: 'Authenticate Peer (QR)',
      subtitle: 'Scan or paste a joining provider’s 10-minute QR token to vouch for onboarding.',
      group: 'Trust & Verification',
    },
    APPROVALS: {
      title: 'Provider Approvals Queue',
      subtitle: 'Inspect peer-authenticated KYC packages and grant or revoke provider authority.',
      group: 'Trust & Verification',
    },
  },
  am: {
    CATALOG: {
      title: 'ካታሎግ እና ዋጋ',
      subtitle: 'ንቁ ዝርዝሮችን፣ የETB ዋጋን፣ ምስሎችን፣ የታክስ እና የመመለሻ መመሪያዎችን ያስተዳድሩ።',
      group: 'መደብር እና ስራዎች',
    },
    ORDERS: {
      title: 'ትዕዛዞች እና ማድረስ',
      subtitle: 'ገቢ የትዕዛዝ ጥያቄዎችን ይገምግሙ፣ የዝግጅት ሰዓት ያረጋግጡ እና ከገዢዎች ጋር ይወያዩ።',
      group: 'መደብር እና ስራዎች',
    },
    BOOKINGS: {
      title: 'የአገልግሎት ጥያቄዎች እና ቦታ ማስያዝ',
      subtitle: 'የቀጠሮ አገልግሎቶችን ይከታተሉ፣ የዋጋ ግምት ይላኩ እና ውሎችን ያስተዳድሩ።',
      group: 'መደብር እና ስራዎች',
    },
    MESSAGES: {
      title: 'መልዕክቶች እና ቀጥታ ውይይት',
      subtitle: 'ለደንበኛ ጥያቄዎች ምላሽ ይስጡ እና በውል ወይም በድምጽ/ፋይል ይነጋገሩ።',
      group: 'መደብር እና ስራዎች',
    },
    RECRUITMENT: {
      title: 'የስራ አመልካቾች',
      subtitle: 'የስራ አመልካቾችን ይገምግሙ፣ ይምረጡ እና የቅጥር ሁኔታን ያድሱ።',
      group: 'መደብር እና ስራዎች',
    },
    PAYOUTS: {
      title: 'የሽያጭ ሂሳብ እና ክፍያዎች',
      subtitle: 'የኢትዮጵያ ባንክ፣ ቴሌብር ወይም Payo ሂሳብዎን ያስገቡ እና የተጣራ ገቢዎን ይከታተሉ።',
      group: 'ንግድ እና ፋይናንስ',
    },
    REGISTER: {
      title: 'ንግዶች እና ቦታዎች',
      subtitle: 'የተረጋገጡ ንግዶችን ይመዝግቡ እና የOpenStreetMap GPS ቦታዎን ያስተዳድሩ።',
      group: 'ንግድ እና ፋይናንስ',
    },
    PROVIDER_KYC: {
      title: 'የአቅራቢ KYC ማረጋገጫ',
      subtitle: 'የፋይዳ መታወቂያ፣ የቀጥታ ካሜራ እና አስፈላጊ የንግድ ሰነዶችን ያጠናቅቁ።',
      group: 'እምነት እና ማረጋገጫ',
    },
    PEER_VOUCH: {
      title: 'አዲስ አቅራቢ በQR አረጋግጥ',
      subtitle: 'የአዲስ አቅራቢን የ10 ደቂቃ QR ኮድ በመቃኘት ምስክርነት ይስጡ።',
      group: 'እምነት እና ማረጋገጫ',
    },
    APPROVALS: {
      title: 'የአቅራቢዎች ማጽደቂያ ወረፋ',
      subtitle: 'በQR የተመሰከረላቸውን የአቅራቢ ሰነዶች ገምግመው ፍቃድ ይስጡ ወይም ይሰርዙ።',
      group: 'እምነት እና ማረጋገጫ',
    },
  },
  om: {
    CATALOG: {
      title: 'Galmee fi Gatii',
      subtitle: 'Tarreewwan hojii irra jiran, gatii ETB, suuraa, gibiraa fi imaammata deebisuu bulchi.',
      group: 'Daldalaa fi Hojiiwwan',
    },
    ORDERS: {
      title: 'Ajajoota fi Ergaa',
      subtitle: 'Gaaffilee ajajaa ilaali, yeroo qophii mirkaneessi akkasumas maamiltoota waliin haasa’i.',
      group: 'Daldalaa fi Hojiiwwan',
    },
    BOOKINGS: {
      title: 'Gaaffii Tajaajilaa fi Qabannaa',
      subtitle: 'Tajaajila sagantaa hordofi, gatii ergi akkasumas waliigaltee bulchi.',
      group: 'Daldalaa fi Hojiiwwan',
    },
    MESSAGES: {
      title: 'Ergaawwanii fi Haasa’aa Kallattii',
      subtitle: 'Gaaffilee maamilaa deebisi, waliigaltee mari’adhu akkasumas faayila ergi.',
      group: 'Daldalaa fi Hojiiwwan',
    },
    RECRUITMENT: {
      title: 'Qacarrii Hojii',
      subtitle: 'Iyyattoota hojii ilaali, filadhu akkasumas haala qacarrii haaromsi.',
      group: 'Daldalaa fi Hojiiwwan',
    },
    PAYOUTS: {
      title: 'Akkaawuntii Gurgurtaa fi Kaffaltii',
      subtitle: 'Baankii Itoophiyaa, Telebirr ykn Payo kee hidhiitii galii qulqulluu hordofi.',
      group: 'Daldalaa fi Maallaqa',
    },
    REGISTER: {
      title: 'Daldalaa fi Iddoowwan',
      subtitle: 'Daldala mirkanaa’e galmeessiitii iddoo OpenStreetMap kallattii bulchi.',
      group: 'Daldalaa fi Maallaqa',
    },
    PROVIDER_KYC: {
      title: 'Mirkaneessa KYC Kennituu',
      subtitle: 'Eenyummaa Fayda, kaameeraa kallattii fi sanadoota daldalaa xumuri.',
      group: 'Amantaa fi Mirkaneessa',
    },
    PEER_VOUCH: {
      title: 'Hiriyaa QRn Mirkaneessi',
      subtitle: 'Koodii QR daqiiqaa 10 kennituu haaraa sakatta’uun ragaa bahi.',
      group: 'Amantaa fi Mirkaneessa',
    },
    APPROVALS: {
      title: 'Tarree Hayyama Kennitootaa',
      subtitle: 'Sanadoota KYC mirkanaa’an sakatta’iitii hayyama kenni ykn haqi.',
      group: 'Amantaa fi Mirkaneessa',
    },
  },
};

const PORTAL_COPY: Record<
  AppLanguage,
  {
    unauthTitle: string;
    unauthDesc: string;
    signIn: string;
    signUpProvider: string;
    workspaceMode: string;
    portalMenu: string;
    closeMenuAria: string;
    discovererShort: string;
    providerShort: string;
    verificationLabel: string;
    livePin: string;
    updatedAt: string;
    syncingGps: string;
    refreshing: string;
    newListingShort: string;
    myBusinesses: string;
    publishedListings: string;
    activeWord: string;
    grossVolume: string;
    netSettlement: string;
    loadingBody: string;
    paymentDetailsBtn: string;
    liveChatBtn: string;
    liveChatContractsBtn: string;
    vouchHeading: string;
    vouchTenurePrefix: string;
    vouchTenureSuffix: string;
    eligibleEarly: string;
    eligibleTenure: (days: number, min: number) => string;
    notEligible: string;
    stopQrCamera: string;
    startQrCamera: string;
    pasteQrHeading: string;
    pasteQrDesc: string;
    pasteQrPlaceholder: string;
    verifyingQr: string;
    authForwardBtn: string;
    vouchRecorded: string;
    approvalsHeading: (n: number) => string;
    approvalsDesc: string;
    refreshQueue: string;
    loadingApprovals: string;
    noApprovals: string;
    approveBtn: string;
    reApproveBtn: string;
    revokeBtn: string;
    rejectBtn: string;
    approveNotePh: string;
    revokeNotePh: string;
    collapseForm: string;
    publishEngineTitle: string;
    publishEngineDesc: string;
    businessProfileLabel: string;
    noBizOption: string;
    serviceNameLabel: string;
    workflowModeLabel: string;
    engagementTypeLabel: string;
    pricingModelLabel: string;
    listingTitleLabel: string;
    listingTitlePh: string;
    jobDescLabel: string;
    workforceDescLabel: string;
    productDescLabel: string;
    basePriceLabel: string;
    pricingUnitLabel: string;
    discountLabel: string;
    calloutFeeLabel: string;
    depositLabel: string;
    optionalPh: string;
    forRentalsPh: string;
    searchListingsPh: string;
    filterAll: string;
    filterAvailable: string;
    filterPaused: string;
    filterDrafts: string;
    noListingsOwned: string;
    noListingsMatch: string;
    pauseBtn: string;
    activateBtn: string;
    searchOrdersPh: string;
    allOrders: string;
    pendingLabel: string;
    inProgressLabel: string;
    completedClosedLabel: string;
    noOrdersMatch: string;
    reviewOrderTitle: string;
    readyInMin: string;
    deliverableInMin: string;
    rejectReasonPh: string;
    acceptOrderBtn: string;
    readyLabel: string;
    deliveryLabel: string;
    paymentLabel: string;
    bookingsHeading: (n: number) => string;
    pendingQuoted: string;
    confirmedLabel: string;
    completedLabel: string;
    noBookingsMatch: string;
    confirmBtn: string;
    completeBtn: string;
    clientThreadsHeading: (n: number) => string;
    filterThreadsPh: string;
    noThreadsDesc: string;
    selectThreadHint: string;
    jobApplicantsHeading: (n: number) => string;
    noAppsYet: string;
    completeKycFirstTitle: string;
    completeKycFirstDesc: string;
    goToKycBtn: string;
    registerFormTitle: string;
    registerFormDesc: string;
    bizNameLabel: string;
    primaryServiceLabel: string;
    mappedDocsPrefix: string;
    descLabel: string;
    licenseLabel: string;
    subCityLabel: string;
    contactPhoneLabel: string;
    landmarkLabel: string;
    bizEmailLabel: string;
    submittingBiz: string;
    submitBizBtn: string;
    registeredStorefronts: (n: number) => string;
    linkedProfilesDesc: string;
    noBizYet: string;
    addListingBtn: string;
    payoutAccountBtn: string;
    listingsWord: string;
    salesAccountTitle: string;
    salesAccountDesc: string;
    noBizPayoutHint: string;
    selectBusinessLabel: string;
    settlementBankLabel: string;
    accountNumberLabel: string;
    accountHolderLabel: string;
    telebirrWalletLabel: string;
    payoHandleLabel: string;
    preferredGatewayLabel: string;
    bothGateways: string;
    chapaSplitPay: string;
    payoDirect: string;
    savingPayout: string;
    saveBusinessAccountBtn: string;
    ledgerHeading: (n: number) => string;
    ledgerAdminDesc: string;
    ledgerProviderDesc: string;
    filterTxPh: string;
    noTxYet: string;
    openPaymentDetails: string;
    detailsBtn: string;
    geoUnavailable: string;
    gpsUpdated: (lat: number, lng: number) => string;
    geoReadError: string;
    bizRegistered: (name: string, status: string) => string;
    bizRegisterFailed: string;
    bizNetworkErr: string;
    maxImagesErr: (max: number) => string;
    moreSlotsErr: (rem: number, max: number) => string;
    imageProcessErr: string;
    logoProcessErr: string;
    cvUploadErr: string;
    registerBizFirstErr: string;
    invalidYoutubeErr: string;
    taxSelectErr: string;
    taxConfirmErr: string;
    pricingRejectedErr: string;
    publishNetworkErr: string;
    listingPublished: (title: string, price: string, unit: string) => string;
    orderStatusUpdated: (statusLabel: string) => string;
    orderStatusFailed: string;
    orderStatusNetErr: string;
    bookingUpdated: string;
    bookingUpdateFailed: string;
    bookingUpdateNetErr: string;
    appStatusUpdated: (statusLabel: string) => string;
    appStatusFailed: string;
    appStatusNetErr: string;
    vouchFailed: string;
    vouchSuccess: (name: string) => string;
    qrProcessFailed: string;
    qrCamUnavailable: string;
    regRevoked: (id: number) => string;
    regMarked: (id: number, statusLabel: string) => string;
    approvalFailed: string;
    approvalNetErr: string;
    listingMarked: (title: string, statusLabel: string) => string;
    availFailed: string;
    availNetErr: string;
    payoutInputErr: string;
    payoutSavedSub: (id: string) => string;
    payoutSaved: string;
    payoutSaveFailed: string;
    categoryFallback: (id: number) => string;
    faydaLabel: string;
    phoneLabel: string;
    aliveLabel: string;
    vouchedViaQrBy: string;
    faydaIdLabel: string;
    portraitLabel: string;
    aliveFrameLabel: string;
    pricingUnitPh: string;
    companyLogoRec: string;
    descLogoEnough: string;
    uploadLogoBtn: string;
    pasteLogoPh: string;
    companyLogoAlt: string;
    companyLogoAttached: string;
    removeLogoAria: string;
    workforceMediaHeading: string;
    photosOptional: string;
    cvLabel: string;
    replaceCv: string;
    uploadCv: string;
    clearBtn: string;
    attachedPrefix: string;
    youtubeIntroLabel: string;
    youtubeValid: string;
    youtubeInvalid: string;
    optionalSamplePhotos: string;
    productImagesMax: string;
    processingText: string;
    addPhotosBtn: string;
    pasteImgUrlPh: string;
    addBtn: string;
    productUploadAlt: (idx: number) => string;
    removeImgAria: (idx: number) => string;
    deliveryTaxReturnHeading: string;
    deliverySupportLabel: string;
    withDeliveryOpt: string;
    withoutDeliveryOpt: string;
    orderAcceptanceLabel: string;
    foodOrderRequestNote: string;
    immediateAcceptanceOpt: string;
    orderRequestOpt: string;
    approxReadyMin: string;
    approxDeliveryMin: string;
    providerFreeRadiusLabel: string;
    freeKmHint: (km: number) => string;
    stdDeliveryHint: string;
    taxRespHeading: string;
    taxSellerTitle: string;
    taxSellerDesc: string;
    taxBuyerTitle: string;
    taxBuyerDesc: string;
    taxConfirmSeller: string;
    taxConfirmBuyer: string;
    taxConfirmPrompt: string;
    returnPolicyLabel: string;
    canReturnOpt: string;
    noReturnOpt: string;
    returnNoteLabel: string;
    returnNotePh: string;
    windowDaysLabel: string;
    buyerLossPctLabel: string;
    fixedLossEtbLabel: string;
    buyerLosesDelivFee: string;
    sampleLossText: (itemStr: string, freeKm: number, delivStr: string, lossStr: string, refundStr: string) => string;
    publishActiveOpt: string;
    saveDraftOpt: string;
    publishingListingBtn: string;
    validatePublishBtn: string;
    thOrderRefPolicy: string;
    thCustomerEta: string;
    thTotalEtb: string;
    thStatus: string;
    thOrderActions: string;
    immediateAcceptShort: string;
    orderRequestShort: string;
    returnDaysLoss: (days: number, lossStr: string) => string;
    losesDeliveryShort: string;
    nonReturnableWord: string;
    rejectedPrefix: string;
    reasonPrefix: string;
    readyShort: string;
    delivShort: string;
    declinedDefault: string;
    returnPolicyPrefix: string;
    thReference: string;
    thSchedule: string;
    thAgreedPrice: string;
    thBookingActions: string;
    clientFallback: string;
    contactBadge: string;
    replyToPrefix: string;
    loadingConv: string;
    writeReplyPh: string;
    serviceRequestDefault: string;
    thApplicant: string;
    thSkillsExp: string;
    thExpectedPay: string;
    thPipeline: string;
    yrsUnit: string;
    chapaSubIdPrefix: string;
    grossLabel: string;
    yourNetLabel: string;
    platformCommLabel: string;
    thTxRefOrder: string;
    thGateway: string;
    thGross: string;
    thPlatformComm: string;
    thYourNetSales: string;
    thReceipt: string;
    bizNamePh: string;
    licensePh: string;
    landmarkPh: string;
    acctNumPh: string;
    acctHolderPh: string;
    closeDocAria: string;
  }
> = {
  en: {
    unauthTitle: 'Service Provider Workspace',
    unauthDesc:
      'Sign in or create an account to switch between Discoverer and Provider modes, complete Fayda ID verification, register your business, and manage orders & payouts.',
    signIn: 'Sign In',
    signUpProvider: 'Sign Up as Provider',
    workspaceMode: 'Workspace Mode',
    portalMenu: 'Portal Menu',
    closeMenuAria: 'Close sidebar menu',
    discovererShort: '1. Discoverer',
    providerShort: '2. Provider',
    verificationLabel: 'Verification',
    livePin: 'Live Service Pin',
    updatedAt: 'Updated',
    syncingGps: 'Syncing GPS...',
    refreshing: 'Refreshing...',
    newListingShort: 'New Listing',
    myBusinesses: 'My Businesses',
    publishedListings: 'Published Listings',
    activeWord: 'active',
    grossVolume: 'Gross Merchant Volume',
    netSettlement: 'Net Provider Settlement',
    loadingBody: 'Loading your provider workspace, catalog, orders, and payouts...',
    paymentDetailsBtn: 'Payment Details',
    liveChatBtn: 'Live Chat',
    liveChatContractsBtn: 'Live Chat & Contracts',
    vouchHeading: 'Authenticate New Service Provider (Scan 10-Min QR)',
    vouchTenurePrefix: 'Active users registered for at least',
    vouchTenureSuffix:
      'days (~1 month) (or holding an Admin-configured early voucher role) can vouch for a joining provider via their 10-minute QR voucher.',
    eligibleEarly: 'Eligible (Admin Exceptional Early Voucher Role Active)',
    eligibleTenure: (days, min) => `Eligible (${days} days tenure >= ${min} days)`,
    notEligible: 'Not Yet Eligible to Vouch',
    stopQrCamera: 'Stop QR Camera Scanner',
    startQrCamera: 'Open Camera to Scan Provider QR',
    pasteQrHeading: 'Or Paste Provider QR Token Directly',
    pasteQrDesc:
      'If scanning from another screen or without a camera, paste the applicant’s NY-VOUCH-... code before the 10-minute timer expires.',
    pasteQrPlaceholder: 'Paste NY-VOUCH-... token or JSON QR payload',
    verifyingQr: 'Verifying Eligibility & QR...',
    authForwardBtn: 'Authenticate Provider & Forward for Final Approval',
    vouchRecorded: 'Peer Authentication Recorded',
    approvalsHeading: (n) => `Role-Gated Final Provider Approvals Queue (${n})`,
    approvalsDesc:
      'Final applicant KYC data is visible here only after peer QR authentication succeeds (or first-user Admin bootstrap).',
    refreshQueue: 'Refresh Queue',
    loadingApprovals: 'Loading peer-authenticated provider registrations...',
    noApprovals: 'No provider registrations are currently awaiting final role approval.',
    approveBtn: 'Approve Provider',
    reApproveBtn: 'Re-Approve Provider',
    revokeBtn: 'Revoke Authority',
    rejectBtn: 'Reject',
    approveNotePh: 'Optional approval note...',
    revokeNotePh: 'Optional revocation reason...',
    collapseForm: 'Collapse Form',
    publishEngineTitle: 'Publish Listing (Mandatory Pricing Engine)',
    publishEngineDesc: 'Only approved businesses with upfront ETB pricing can publish active services.',
    businessProfileLabel: 'Business Profile',
    noBizOption: 'No registered business yet — register in Businesses',
    serviceNameLabel: 'Service Name (Dynamic)',
    workflowModeLabel: 'Fulfillment / Workflow Mode',
    engagementTypeLabel: 'Engagement Type',
    pricingModelLabel: 'Pricing Model',
    listingTitleLabel: 'Listing Title',
    listingTitlePh: 'e.g., Commercial Plumbing Inspection',
    jobDescLabel: 'Job Description & Requirements',
    workforceDescLabel: 'Service / Workforce Description',
    productDescLabel: 'Product Description',
    basePriceLabel: 'Base Price (ETB)',
    pricingUnitLabel: 'Pricing Unit',
    discountLabel: 'Discount (ETB)',
    calloutFeeLabel: 'Call-out Fee (ETB)',
    depositLabel: 'Deposit (ETB)',
    optionalPh: 'Optional',
    forRentalsPh: 'For rentals',
    searchListingsPh: 'Search listings by title, type, or business...',
    filterAll: 'All',
    filterAvailable: 'Available',
    filterPaused: 'Paused',
    filterDrafts: 'Drafts',
    noListingsOwned: 'No listings published for your owned businesses yet.',
    noListingsMatch: 'No listings match your current search or filter.',
    pauseBtn: 'Pause',
    activateBtn: 'Activate',
    searchOrdersPh: 'Search order #, customer, or delivery address...',
    allOrders: 'All Orders',
    pendingLabel: 'Pending',
    inProgressLabel: 'In Progress',
    completedClosedLabel: 'Completed / Closed',
    noOrdersMatch: 'No vendor orders match your filter.',
    reviewOrderTitle: 'Review Order Request & Confirm Ready / Delivery Time',
    readyInMin: 'Ready in (min)',
    deliverableInMin: 'Deliverable in (min)',
    rejectReasonPh: 'Optional rejection reason...',
    acceptOrderBtn: 'Accept Order',
    readyLabel: 'Ready',
    deliveryLabel: 'Delivery',
    paymentLabel: 'Payment',
    bookingsHeading: (n) => `Scheduled Service Bookings (${n})`,
    pendingQuoted: 'Pending / Quoted',
    confirmedLabel: 'Confirmed',
    completedLabel: 'Completed',
    noBookingsMatch: 'No service requests or bookings match this filter.',
    confirmBtn: 'Confirm',
    completeBtn: 'Complete',
    clientThreadsHeading: (n) => `Client Threads (${n})`,
    filterThreadsPh: 'Filter client, order #, or message...',
    noThreadsDesc:
      'No client messages or order chats yet. Incoming messages from customers appear here automatically in real time.',
    selectThreadHint: 'Select a client conversation on the left to write a reply.',
    jobApplicantsHeading: (n) => `Job Applicants (${n})`,
    noAppsYet: 'No job applications received yet.',
    completeKycFirstTitle: 'Complete Provider Self-Registration First (Fayda ID + Alive Test + Required Docs)',
    completeKycFirstDesc:
      'Every user must self-register with their Fayda National ID, pass the live Alive camera check, and upload Admin-mapped category documents before owning a business.',
    goToKycBtn: 'Go to Provider Self-Registration',
    registerFormTitle: 'Register New Ethiopian Business & Real-Time Location',
    registerFormDesc:
      'Pin your exact storefront or service headquarters on OpenStreetMap so customers find you with real-time coordinates.',
    bizNameLabel: 'Business Name',
    primaryServiceLabel: 'Primary Service Name',
    mappedDocsPrefix: 'Mapped Docs:',
    descLabel: 'Description',
    licenseLabel: 'License Number',
    subCityLabel: 'Addis Sub-City',
    contactPhoneLabel: 'Contact Phone',
    landmarkLabel: 'Landmark',
    bizEmailLabel: 'Business Email',
    submittingBiz: 'Submitting Business...',
    submitBizBtn: 'Submit Business for Verification',
    registeredStorefronts: (n) => `Registered Storefronts (${n})`,
    linkedProfilesDesc: 'Active business profiles linked to your provider account.',
    noBizYet: 'No businesses registered yet. Fill out the form on the left to register your first business.',
    addListingBtn: '+ Add Listing',
    payoutAccountBtn: 'Payout Account',
    listingsWord: 'listings',
    salesAccountTitle: 'Service Provider Own Sales Account',
    salesAccountDesc:
      'Configure your business’s own Ethiopian bank, Telebirr, and Payo details so your sales settle directly to your account via Chapa & Payo.',
    noBizPayoutHint:
      'Register a business first to bind a storefront payout account, or set your personal driver/freelancer payout account under Account Profile → Payout Account.',
    selectBusinessLabel: 'Select Business',
    settlementBankLabel: 'Settlement Bank',
    accountNumberLabel: 'Account Number',
    accountHolderLabel: 'Account Holder Name',
    telebirrWalletLabel: 'Telebirr Wallet Number',
    payoHandleLabel: 'Payo Account Handle',
    preferredGatewayLabel: 'Preferred Payout Gateway',
    bothGateways: 'Both Chapa & Payo',
    chapaSplitPay: 'Chapa Split Pay',
    payoDirect: 'Payo Direct',
    savingPayout: 'Saving & Provisioning Subaccount...',
    saveBusinessAccountBtn: 'Save My Business Sales Account',
    ledgerHeading: (n) => `Chapa & Payo Settlement Ledger (${n})`,
    ledgerAdminDesc: 'Shows net sales routed to provider accounts and platform commission collected.',
    ledgerProviderDesc: 'Shows verified payouts and net sales routed directly to your own account.',
    filterTxPh: 'Filter Tx ref or gateway...',
    noTxYet: 'No Chapa or Payo split payment transactions recorded yet.',
    openPaymentDetails: 'Open Payment Details',
    detailsBtn: 'Details',
    geoUnavailable: 'Browser geolocation is unavailable in this environment.',
    gpsUpdated: (lat, lng) => `Real-time service GPS broadcast updated (${lat.toFixed(5)}, ${lng.toFixed(5)}).`,
    geoReadError: 'Unable to read device GPS. Use the interactive map pin inside KYC or Business Registration.',
    bizRegistered: (name, status) => `Business "${name}" registered with live coordinates (Status: ${status}).`,
    bizRegisterFailed: 'Failed to register business.',
    bizNetworkErr: 'Network error while registering business.',
    maxImagesErr: (max) => `Maximum ${max} images allowed per product.`,
    moreSlotsErr: (rem, max) => `Only ${rem} more image slot(s) available (max ${max} per listing).`,
    imageProcessErr: 'Failed to process selected image(s).',
    logoProcessErr: 'Failed to process company logo.',
    cvUploadErr: 'Failed to upload CV document.',
    registerBizFirstErr: 'Register and verify a business profile before publishing listings.',
    invalidYoutubeErr: 'Please enter a valid YouTube video URL (youtube.com or youtu.be) for your intro video.',
    taxSelectErr: 'Please select whether tax (VAT) is paid by the seller or added for the buyer.',
    taxConfirmErr: 'Please confirm your tax responsibility setting first before publishing this advertisement.',
    pricingRejectedErr: 'Mandatory pricing validation rejected this listing.',
    publishNetworkErr: 'Network error while publishing listing.',
    listingPublished: (title, price, unit) => `Published "${title}" at ${price} / ${unit}.`,
    orderStatusUpdated: (s) => `Order status updated to ${s}.`,
    orderStatusFailed: 'Could not update order status.',
    orderStatusNetErr: 'Network error updating order status.',
    bookingUpdated: 'Booking updated.',
    bookingUpdateFailed: 'Could not update booking.',
    bookingUpdateNetErr: 'Network error updating booking.',
    appStatusUpdated: (s) => `Applicant status updated to ${s}.`,
    appStatusFailed: 'Could not update applicant status.',
    appStatusNetErr: 'Network error updating applicant status.',
    vouchFailed: 'Peer QR authentication failed.',
    vouchSuccess: (name) => `Peer authenticated "${name}". KYC forwarded to Approvers!`,
    qrProcessFailed: 'Failed to process QR code.',
    qrCamUnavailable: 'Camera QR scanner unavailable; paste token manually below.',
    regRevoked: (id) => `Provider authority revoked for registration #${id}.`,
    regMarked: (id, s) => `Provider registration #${id} marked ${s}.`,
    approvalFailed: 'Approval action failed.',
    approvalNetErr: 'Network error processing provider approval.',
    listingMarked: (title, s) => `"${title}" marked ${s}.`,
    availFailed: 'Could not update listing availability.',
    availNetErr: 'Network error updating listing availability.',
    payoutInputErr: 'Enter a bank account number, Telebirr number, or Payo handle first.',
    payoutSavedSub: (id) => `Business payout account saved & Chapa Subaccount (${id}) provisioned.`,
    payoutSaved: 'Business sales payout account saved.',
    payoutSaveFailed: 'Could not save business payout account.',
    categoryFallback: (id) => `Category #${id}`,
    faydaLabel: 'Fayda',
    phoneLabel: 'Phone',
    aliveLabel: 'Alive',
    vouchedViaQrBy: 'Vouched via QR by',
    faydaIdLabel: 'Fayda ID',
    portraitLabel: 'Portrait',
    aliveFrameLabel: 'Alive Frame',
    pricingUnitPh: 'hour, item, day',
    companyLogoRec: 'Company Logo (Recommended for Job Ad)',
    descLogoEnough: 'Description + Logo is enough',
    uploadLogoBtn: 'Upload Logo',
    pasteLogoPh: 'Or paste company logo image URL...',
    companyLogoAlt: 'Company logo preview',
    companyLogoAttached: 'Company logo attached',
    removeLogoAria: 'Remove company logo',
    workforceMediaHeading: 'Workforce CV & YouTube Intro Link',
    photosOptional: 'Photos optional',
    cvLabel: 'CV / Resume (PDF or Image)',
    replaceCv: 'Replace CV',
    uploadCv: 'Upload CV',
    clearBtn: 'Clear',
    attachedPrefix: 'Attached:',
    youtubeIntroLabel: 'YouTube Intro Video Link',
    youtubeValid: 'Valid YouTube intro video linked',
    youtubeInvalid: 'Enter a valid youtube.com or youtu.be link',
    optionalSamplePhotos: 'Optional Work Sample Photos (Max 5)',
    productImagesMax: 'Product Images (Max 5 per Product)',
    processingText: 'Processing...',
    addPhotosBtn: 'Add Photos',
    pasteImgUrlPh: 'Or paste product image URL...',
    addBtn: 'Add',
    productUploadAlt: (idx) => `Product upload ${idx}`,
    removeImgAria: (idx) => `Remove image ${idx}`,
    deliveryTaxReturnHeading: 'Delivery Availability, Acceptance Time & Return Policy',
    deliverySupportLabel: 'Delivery Support',
    withDeliveryOpt: 'With Delivery',
    withoutDeliveryOpt: 'Without Delivery (Pickup Only)',
    orderAcceptanceLabel: 'Order Acceptance',
    foodOrderRequestNote: 'Food Order Request (Seller accepts & sets time)',
    immediateAcceptanceOpt: 'Immediate Acceptance',
    orderRequestOpt: 'Order Request (Seller Accepts)',
    approxReadyMin: 'Approx. Ready Time (min)',
    approxDeliveryMin: 'Approx. Delivery Time (min)',
    providerFreeRadiusLabel: 'Provider-Covered Delivery Radius (0 to X km)',
    freeKmHint: (km) => `0–${km} km is 0 ETB for buyer.`,
    stdDeliveryHint: 'When 0, buyer pays standard distance delivery.',
    taxRespHeading: 'Tax Responsibility (Required — Seller Must Confirm First)',
    taxSellerTitle: 'Tax from Seller (Included)',
    taxSellerDesc: 'Buyer pays only the visible amount; no tax added at checkout.',
    taxBuyerTitle: 'Tax from Buyer (Added)',
    taxBuyerDesc: 'VAT is added on top of the visible price at checkout.',
    taxConfirmSeller: 'I confirm that tax is from the seller: buyer pays only the visible amount and no tax will be added at checkout.',
    taxConfirmBuyer: 'I confirm that tax is from the buyer: VAT will be added on top of the visible price at checkout.',
    taxConfirmPrompt: 'Select one of the tax options above, then check here to confirm before publishing.',
    returnPolicyLabel: 'Unsatisfied Buyer Return Policy',
    canReturnOpt: 'Can Be Returned (Specify Loss Below)',
    noReturnOpt: 'Cannot Be Returned (Final Sale — 100% Loss)',
    returnNoteLabel: 'Return Condition Note (Optional)',
    returnNotePh: 'Return condition note...',
    windowDaysLabel: 'Window (Days)',
    buyerLossPctLabel: 'Buyer Loss (%)',
    fixedLossEtbLabel: 'Fixed Loss (ETB)',
    buyerLosesDelivFee: 'Buyer loses delivery fee if returned unsatisfied',
    sampleLossText: (itemStr, freeKm, delivStr, lossStr, refundStr) =>
      `Sample return loss (1 unit @ ${itemStr}${freeKm > 0 ? ` + 0 ETB delivery within 0–${freeKm} km` : ` + ${delivStr} delivery`}): Buyer loses ${lossStr} · Refund ${refundStr}`,
    publishActiveOpt: 'Publish Active',
    saveDraftOpt: 'Save as Draft',
    publishingListingBtn: 'Publishing Listing...',
    validatePublishBtn: 'Validate Pricing & Publish Listing',
    thOrderRefPolicy: 'Order Ref & Policy',
    thCustomerEta: 'Customer & ETA',
    thTotalEtb: 'Total (ETB)',
    thStatus: 'Status',
    thOrderActions: 'Acceptance, Fulfillment & Chat',
    immediateAcceptShort: 'Immediate Acceptance',
    orderRequestShort: 'Order Request',
    returnDaysLoss: (days, lossStr) => `Return ${days}d (Loss ${lossStr})`,
    losesDeliveryShort: 'loses delivery fee',
    nonReturnableWord: 'Non-Returnable',
    rejectedPrefix: 'Rejected:',
    reasonPrefix: 'Reason:',
    readyShort: 'Ready',
    delivShort: 'Deliv',
    declinedDefault: 'Declined by seller',
    returnPolicyPrefix: 'Return Policy:',
    thReference: 'Reference',
    thSchedule: 'Schedule',
    thAgreedPrice: 'Agreed Price',
    thBookingActions: 'Actions & Live Chat',
    clientFallback: 'Client',
    contactBadge: 'CONTACT',
    replyToPrefix: 'Reply to',
    loadingConv: 'Loading conversation...',
    writeReplyPh: 'Write a message to reply...',
    serviceRequestDefault: 'Service Request',
    thApplicant: 'Applicant',
    thSkillsExp: 'Skills & Experience',
    thExpectedPay: 'Expected Pay',
    thPipeline: 'Pipeline',
    yrsUnit: 'yrs',
    chapaSubIdPrefix: 'Active Chapa Subaccount ID:',
    grossLabel: 'Gross:',
    yourNetLabel: 'Your Net:',
    platformCommLabel: 'Platform Comm:',
    thTxRefOrder: 'Tx Ref & Order',
    thGateway: 'Gateway',
    thGross: 'Gross',
    thPlatformComm: 'Platform Commission',
    thYourNetSales: 'Your Net Sales',
    thReceipt: 'Receipt',
    bizNamePh: 'e.g., Nile Fresh Market',
    licensePh: 'Trade / business license ref #',
    landmarkPh: 'Street or nearest recognizable landmark',
    acctNumPh: 'e.g., 1000234567890',
    acctHolderPh: 'Legal account name',
    closeDocAria: 'Close document preview',
  },
  am: {
    unauthTitle: 'የአገልግሎት አቅራቢ መድረክ',
    unauthDesc:
      'በአሰሳ እና በአቅራቢ ሁነታ መካከል ለመቀያየር፣ የፋይዳ መታወቂያ ማረጋገጫ ለማጠናቀቅ፣ ንግድዎን ለመመዝገብ እና ትዕዛዞችን ለማስተዳደር ይግቡ ወይም ይመዝገቡ።',
    signIn: 'ግባ',
    signUpProvider: 'እንደ አቅራቢ ተመዝገብ',
    workspaceMode: 'የመድረክ ሁነታ',
    portalMenu: 'የፖርታል ዝርዝር',
    closeMenuAria: 'ዝርዝሩን ዝጋ',
    discovererShort: '1. ፈላጊ',
    providerShort: '2. አቅራቢ',
    verificationLabel: 'ማረጋገጫ',
    livePin: 'ቀጥታ GPS ቦታ',
    updatedAt: 'የታደሰው',
    syncingGps: 'GPS በማዘመን ላይ...',
    refreshing: 'በማደስ ላይ...',
    newListingShort: 'አዲስ ዝርዝር',
    myBusinesses: 'ንግዶቼ',
    publishedListings: 'የታተሙ ዝርዝሮች',
    activeWord: 'ንቁ',
    grossVolume: 'ጠቅላላ የሽያጭ መጠን',
    netSettlement: 'የተጣራ የአቅራቢ ገቢ',
    loadingBody: 'የአቅራቢ ስራ ቦታዎን፣ ካታሎግዎን፣ ትዕዛዞችን እና ክፍያዎችን በመጫን ላይ...',
    paymentDetailsBtn: 'የክፍያ ዝርዝር',
    liveChatBtn: 'ቀጥታ ውይይት',
    liveChatContractsBtn: 'ቀጥታ ውይይት እና ውል',
    vouchHeading: 'አዲስ አቅራቢን አረጋግጥ (የ10 ደቂቃ QR ቃኝ)',
    vouchTenurePrefix: 'ቢያንስ ለ',
    vouchTenureSuffix:
      'ቀናት (~1 ወር) የተመዘገቡ ንቁ ተጠቃሚዎች (ወይም በአስተዳዳሪ የተፈቀደ ልዩ ሚና ያላቸው) የ10 ደቂቃ QR በመቃኘት አዲስ አቅራቢን ማረጋገጥ ይችላሉ።',
    eligibleEarly: 'ብቁ (በአስተዳዳሪ የተፈቀደ ልዩ መብት)',
    eligibleTenure: (days, min) => `ብቁ (${days} ቀናት >= ${min} ቀናት)`,
    notEligible: 'ለመመስከር ገና ብቁ አይደሉም',
    stopQrCamera: 'QR ካሜራ አቁም',
    startQrCamera: 'የአቅራቢ QR ለመቃኘት ካሜራ ክፈት',
    pasteQrHeading: 'ወይም የአቅራቢ QR ኮድ በቀጥታ ያስገቡ',
    pasteQrDesc:
      'ካሜራ ከሌለዎት የ10 ደቂቃ ጊዜው ከማለቁ በፊት የአመልካቹን NY-VOUCH-... ኮድ እዚህ ይለጥፉ።',
    pasteQrPlaceholder: 'NY-VOUCH-... ኮድ ይለጥፉ',
    verifyingQr: 'ብቁነትን እና QR በማረጋገጥ ላይ...',
    authForwardBtn: 'አቅራቢውን አረጋግጥና ለመጨረሻ ማጽደቂያ ላክ',
    vouchRecorded: 'የአቻ ማረጋገጫ ተመዝግቧል',
    approvalsHeading: (n) => `የአቅራቢዎች ማጽደቂያ ወረፋ (${n})`,
    approvalsDesc: 'በQR የተመሰከረላቸው የአቅራቢ KYC ሰነዶች ለመጨረሻ ውሳኔ እዚህ ይታያሉ።',
    refreshQueue: 'ወረፋ አድስ',
    loadingApprovals: 'የአቅራቢ ምዝገባዎችን በመጫን ላይ...',
    noApprovals: 'ለማጽደቅ በመጠባበቅ ላይ ያለ የአቅራቢ ምዝገባ የለም።',
    approveBtn: 'አቅራቢውን አጽድቅ',
    reApproveBtn: 'እንደገና አጽድቅ',
    revokeBtn: 'ፍቃድ ሰርዝ',
    rejectBtn: 'ውድቅ አድርግ',
    approveNotePh: 'አማራጭ ማስታወሻ...',
    revokeNotePh: 'የመሰረዣ ምክንያት...',
    collapseForm: 'ቅጹን እጠፍ',
    publishEngineTitle: 'አዲስ ዝርዝር አትም (ግዴታ ዋጋ መተመኛ)',
    publishEngineDesc: 'ግልጽ የETB ዋጋ ያላቸው የተረጋገጡ ንግዶች ብቻ አገልግሎቶችን ማተም ይችላሉ።',
    businessProfileLabel: 'የንግድ መገለጫ',
    noBizOption: 'ገና የተመዘገበ ንግድ የለም — በንግዶች ክፍል ይመዝገቡ',
    serviceNameLabel: 'የአገልግሎት አይነት',
    workflowModeLabel: 'የስራ / አቅርቦት ሁነታ',
    engagementTypeLabel: 'የስራ ስምምነት አይነት',
    pricingModelLabel: 'የዋጋ አሰጣጥ ዘዴ',
    listingTitleLabel: 'የዝርዝር ርዕስ',
    listingTitlePh: 'ለምሳሌ፡ የንግድ ቧንቧ ጥገና',
    jobDescLabel: 'የስራ ዝርዝር እና መስፈርቶች',
    workforceDescLabel: 'የአገልግሎት / ባለሙያ መግለጫ',
    productDescLabel: 'የምርት መግለጫ',
    basePriceLabel: 'መነሻ ዋጋ (ETB)',
    pricingUnitLabel: 'የዋጋ መለኪያ',
    discountLabel: 'ቅናሽ (ETB)',
    calloutFeeLabel: 'የጥሪ ክፍያ (ETB)',
    depositLabel: 'ማስያዣ (ETB)',
    optionalPh: 'አማራጭ',
    forRentalsPh: 'ለኪራይ',
    searchListingsPh: 'ዝርዝሮችን በርዕስ ወይም በንግድ ይፈልጉ...',
    filterAll: 'ሁሉም',
    filterAvailable: 'ይገኛል',
    filterPaused: 'የቆመ',
    filterDrafts: 'ረቂቆች',
    noListingsOwned: 'ለንግድዎ ገና ምንም ዝርዝር አልታተመም።',
    noListingsMatch: 'ከፍለጋዎ ጋር የሚዛመድ ዝርዝር የለም።',
    pauseBtn: 'አቁም',
    activateBtn: 'አንቃ',
    searchOrdersPh: 'ትዕዛዝ #፣ ደንበኛ ወይም አድራሻ ይፈልጉ...',
    allOrders: 'ሁሉም ትዕዛዞች',
    pendingLabel: 'በመጠባበቅ ላይ',
    inProgressLabel: 'በሂደት ላይ',
    completedClosedLabel: 'የተጠናቀቁ',
    noOrdersMatch: 'ምንም ትዕዛዝ አልተገኘም።',
    reviewOrderTitle: 'ትዕዛዙን ይገምግሙ እና የዝግጅት / የማድረሻ ሰዓት ያረጋግጡ',
    readyInMin: 'ዝግጁ የሚሆንበት (ደቂቃ)',
    deliverableInMin: 'የሚደርስበት (ደቂቃ)',
    rejectReasonPh: 'የውድቅ ምክንያት (አማራጭ)...',
    acceptOrderBtn: 'ትዕዛዝ ተቀበል',
    readyLabel: 'ዝግጁ',
    deliveryLabel: 'ማድረስ',
    paymentLabel: 'ክፍያ',
    bookingsHeading: (n) => `የተያዙ አገልግሎቶች (${n})`,
    pendingQuoted: 'በመጠባበቅ / ዋጋ የቀረበ',
    confirmedLabel: 'የተረጋገጡ',
    completedLabel: 'የተጠናቀቁ',
    noBookingsMatch: 'ከማጣሪያው ጋር የሚዛመድ ቦታ ማስያዝ የለም።',
    confirmBtn: 'አረጋግጥ',
    completeBtn: 'አጠናቅቅ',
    clientThreadsHeading: (n) => `የደንበኛ ውይይቶች (${n})`,
    filterThreadsPh: 'ደንበኛ ወይም ትዕዛዝ # ይፈልጉ...',
    noThreadsDesc: 'ገና የደንበኛ መልዕክቶች የሉም። ከደንበኞች የሚመጡ መልዕክቶች በቀጥታ እዚህ ይታያሉ።',
    selectThreadHint: 'ምላሽ ለመጻፍ በግራ በኩል ያለውን ውይይት ይምረጡ።',
    jobApplicantsHeading: (n) => `የስራ አመልካቾች (${n})`,
    noAppsYet: 'ገና ምንም የስራ ማመልከቻ አልደረሰም።',
    completeKycFirstTitle: 'መጀመሪያ የአቅራቢ ምዝገባን ያጠናቅቁ (ፋይዳ + የቀጥታ ካሜራ + ሰነዶች)',
    completeKycFirstDesc:
      'ንግድ ከመመዝገብዎ በፊት እያንዳንዱ አቅራቢ በፋይዳ መታወቂያ፣ በቀጥታ ካሜራ እና በተፈለጉ ሰነዶች መረጋገጥ አለበት።',
    goToKycBtn: 'ወደ አቅራቢ KYC ምዝገባ ሂድ',
    registerFormTitle: 'አዲስ የኢትዮጵያ ንግድ እና የቀጥታ ቦታ ይመዝግቡ',
    registerFormDesc: 'ደንበኞች በቀላሉ እንዲያገኙዎት የሱቅዎን ወይም የቢሮዎን ትክክለኛ GPS ቦታ በካርታው ላይ ያስቀምጡ።',
    bizNameLabel: 'የንግድ ስም',
    primaryServiceLabel: 'ዋና የአገልግሎት ዘርፍ',
    mappedDocsPrefix: 'የሚያስፈልጉ ሰነዶች:',
    descLabel: 'መግለጫ',
    licenseLabel: 'የንግድ ፍቃድ ቁጥር',
    subCityLabel: 'ክፍለ ከተማ',
    contactPhoneLabel: 'ስልክ ቁጥር',
    landmarkLabel: 'ልዩ ምልክት / አድራሻ',
    bizEmailLabel: 'የንግድ ኢሜይል',
    submittingBiz: 'ንግዱን በመመዝገብ ላይ...',
    submitBizBtn: 'ንግዱን ለማረጋገጫ አስገባ',
    registeredStorefronts: (n) => `የተመዘገቡ ንግዶች (${n})`,
    linkedProfilesDesc: 'ከአቅራቢ መለያዎ ጋር የተያያዙ ንቁ ንግዶች።',
    noBizYet: 'ገና የተመዘገበ ንግድ የለም። በግራ በኩል ያለውን ቅጽ በመሙላት የመጀመሪያ ንግድዎን ይመዝግቡ።',
    addListingBtn: '+ ዝርዝር ጨምር',
    payoutAccountBtn: 'የክፍያ ሂሳብ',
    listingsWord: 'ዝርዝሮች',
    salesAccountTitle: 'የአቅራቢ የራሱ የሽያጭ ሂሳብ',
    salesAccountDesc:
      'ሽያጮችዎ በChapa እና Payo በቀጥታ ወደ ሂሳብዎ እንዲገቡ የባንክ፣ ቴሌብር ወይም Payo መረጃዎን ያስገቡ።',
    noBizPayoutHint: 'መጀመሪያ ንግድ ይመዝግቡ ወይም በመገለጫ → የክፍያ ሂሳብ ስር የግል ሂሳብዎን ያዋቅሩ።',
    selectBusinessLabel: 'ንግድ ይምረጡ',
    settlementBankLabel: 'የክፍያ ባንክ',
    accountNumberLabel: 'የሂሳብ ቁጥር',
    accountHolderLabel: 'የሂሳብ ባለቤት ስም',
    telebirrWalletLabel: 'የቴሌብር ቁጥር',
    payoHandleLabel: 'የPayo መለያ',
    preferredGatewayLabel: 'ተመራጭ የክፍያ መንገድ',
    bothGateways: 'ሁለቱም Chapa እና Payo',
    chapaSplitPay: 'Chapa ክፍያ',
    payoDirect: 'Payo ቀጥታ',
    savingPayout: 'ሂሳብ በማስቀመጥ ላይ...',
    saveBusinessAccountBtn: 'የንግድ የሽያጭ ሂሳቤን አስቀምጥ',
    ledgerHeading: (n) => `የChapa እና Payo ክፍያ መዝገብ (${n})`,
    ledgerAdminDesc: 'ወደ አቅራቢዎች የተላከውን የተጣራ ገቢ እና የመድረኩን ኮሚሽን ያሳያል።',
    ledgerProviderDesc: 'በቀጥታ ወደ እርስዎ ሂሳብ የተላለፉ የተረጋገጡ ክፍያዎችን ያሳያል።',
    filterTxPh: 'የግብይት መለያ ወይም ጌትዌይ ይፈልጉ...',
    noTxYet: 'ገና ምንም የChapa ወይም Payo ክፍያ አልተመዘገበም።',
    openPaymentDetails: 'የክፍያ ዝርዝር ክፈት',
    detailsBtn: 'ዝርዝር',
    geoUnavailable: 'በዚህ መሣሪያ ውስጥ የGPS አገልግሎት አይገኝም።',
    gpsUpdated: (lat, lng) => `የቀጥታ GPS ቦታ ተዘምኗል (${lat.toFixed(5)}, ${lng.toFixed(5)})።`,
    geoReadError: 'የመሣሪያውን GPS ማንበብ አልተቻለም። በKYC ወይም በንግድ ምዝገባ ውስጥ ያለውን ካርታ ይጠቀሙ።',
    bizRegistered: (name, status) => `ንግድ "${name}" በቀጥታ መጋጠሚያ ተመዝግቧል (ሁኔታ: ${status})።`,
    bizRegisterFailed: 'ንግዱን መመዝገብ አልተቻለም።',
    bizNetworkErr: 'ንግዱን በመመዝገብ ላይ የአውታረ መረብ ስህተት ተፈጥሯል።',
    maxImagesErr: (max) => `ለአንድ ምርት ቢበዛ ${max} ምስሎች ብቻ ይፈቀዳሉ።`,
    moreSlotsErr: (rem, max) => `ተጨማሪ ${rem} ምስል ቦታ(ዎች) ብቻ አሉ (ከፍተኛ ${max})።`,
    imageProcessErr: 'የተመረጡ ምስሎችን ማዘጋጀት አልተቻለም።',
    logoProcessErr: 'የኩባንያ አርማ ማዘጋጀት አልተቻለም።',
    cvUploadErr: 'የCV ሰነድ መጫን አልተቻለም።',
    registerBizFirstErr: 'ዝርዝር ከማተምዎ በፊት የንግድ መገለጫ ይመዝግቡ እና ያረጋግጡ።',
    invalidYoutubeErr: 'ለመግቢያ ቪዲዮ ትክክለኛ የYouTube አድራሻ (youtube.com ወይም youtu.be) ያስገቡ።',
    taxSelectErr: 'ታክስ (ተ.እ.ታ) በሻጭ የሚከፈል ወይም ለገዢ የሚጨመር መሆኑን ይምረጡ።',
    taxConfirmErr: 'ከማተምዎ በፊት የታክስ ኃላፊነት ማረጋገጫውን መጀመሪያ ምልክት ያድርጉ።',
    pricingRejectedErr: 'የግዴታ ዋጋ ማረጋገጫ ይህን ዝርዝር ውድቅ አድርጓል።',
    publishNetworkErr: 'ዝርዝሩን በማተም ላይ የአውታረ መረብ ስህተት ተፈጥሯል።',
    listingPublished: (title, price, unit) => `"${title}" በ ${price} / ${unit} ታትሟል።`,
    orderStatusUpdated: (s) => `የትዕዛዝ ሁኔታ ወደ ${s} ተዘምኗል።`,
    orderStatusFailed: 'የትዕዛዝ ሁኔታን ማዘመን አልተቻለም።',
    orderStatusNetErr: 'የትዕዛዝ ሁኔታን በማዘመን ላይ የአውታረ መረብ ስህተት።',
    bookingUpdated: 'ቀጠሮው ተዘምኗል።',
    bookingUpdateFailed: 'ቀጠሮውን ማዘመን አልተቻለም።',
    bookingUpdateNetErr: 'ቀጠሮውን በማዘመን ላይ የአውታረ መረብ ስህተት።',
    appStatusUpdated: (s) => `የአመልካች ሁኔታ ወደ ${s} ተዘምኗል።`,
    appStatusFailed: 'የአመልካች ሁኔታን ማዘመን አልተቻለም።',
    appStatusNetErr: 'የአመልካች ሁኔታን በማዘመን ላይ የአውታረ መረብ ስህተት።',
    vouchFailed: 'የአቻ QR ማረጋገጫ አልተሳካም።',
    vouchSuccess: (name) => `"${name}" በአቻ ተረጋግጧል። KYC ወደ አጽዳቂዎች ተልኳል!`,
    qrProcessFailed: 'QR ኮድ ማስኬድ አልተቻለም።',
    qrCamUnavailable: 'የQR ካሜራ አይሰራም፤ ከታች ያለውን ቶከን በእጅ ይለጥፉ።',
    regRevoked: (id) => `ለምዝገባ #${id} የአቅራቢ ፍቃድ ተሰርዟል።`,
    regMarked: (id, s) => `የአቅራቢ ምዝገባ #${id} ${s} ተደርጓል።`,
    approvalFailed: 'የማጽደቅ እርምጃ አልተሳካም።',
    approvalNetErr: 'ማጽደቂያውን በማስኬድ ላይ የአውታረ መረብ ስህተት።',
    listingMarked: (title, s) => `"${title}" ${s} ተደርጓል።`,
    availFailed: 'የዝርዝር መገኘት ሁኔታን ማዘመን አልተቻለም።',
    availNetErr: 'ሁኔታውን በማዘመን ላይ የአውታረ መረብ ስህተት።',
    payoutInputErr: 'መጀመሪያ የባንክ ሂሳብ ቁጥር፣ የቴሌብር ቁጥር ወይም የPayo መለያ ያስገቡ።',
    payoutSavedSub: (id) => `የንግድ የክፍያ ሂሳብ ተቀምጧል እና Chapa Subaccount (${id}) ተፈጥሯል።`,
    payoutSaved: 'የንግድ የሽያጭ ክፍያ ሂሳብ ተቀምጧል።',
    payoutSaveFailed: 'የንግድ ክፍያ ሂሳብን ማስቀመጥ አልተቻለም።',
    categoryFallback: (id) => `ዘርፍ #${id}`,
    faydaLabel: 'ፋይዳ',
    phoneLabel: 'ስልክ',
    aliveLabel: 'ቀጥታ ማረጋገጫ',
    vouchedViaQrBy: 'በQR የተመሰከረለት በ',
    faydaIdLabel: 'ፋይዳ መታወቂያ',
    portraitLabel: 'ፎቶ',
    aliveFrameLabel: 'የቀጥታ ምስል',
    pricingUnitPh: 'ሰዓት፣ እቃ፣ ቀን',
    companyLogoRec: 'የኩባንያ አርማ (ለስራ ማስታወቂያ የሚመከር)',
    descLogoEnough: 'መግለጫ + አርማ በቂ ነው',
    uploadLogoBtn: 'አርማ ጫን',
    pasteLogoPh: 'ወይም የአርማ URL ይለጥፉ...',
    companyLogoAlt: 'የኩባንያ አርማ ቅድመ እይታ',
    companyLogoAttached: 'የኩባንያ አርማ ተያይዟል',
    removeLogoAria: 'አርማ አስወግድ',
    workforceMediaHeading: 'የባለሙያ CV እና የYouTube መግቢያ አድራሻ',
    photosOptional: 'ፎቶ አማራጭ ነው',
    cvLabel: 'CV / የስራ ልምድ (PDF ወይም ምስል)',
    replaceCv: 'CV ቀይር',
    uploadCv: 'CV ጫን',
    clearBtn: 'አጽዳ',
    attachedPrefix: 'ተያይዟል:',
    youtubeIntroLabel: 'የYouTube መግቢያ ቪዲዮ አድራሻ',
    youtubeValid: 'ትክክለኛ የYouTube መግቢያ ቪዲዮ ተያይዟል',
    youtubeInvalid: 'ትክክለኛ youtube.com ወይም youtu.be አድራሻ ያስገቡ',
    optionalSamplePhotos: 'አማራጭ የስራ ናሙና ፎቶዎች (ከፍተኛ 5)',
    productImagesMax: 'የምርት ምስሎች (ከፍተኛ 5)',
    processingText: 'በማዘጋጀት ላይ...',
    addPhotosBtn: 'ፎቶ ጨምር',
    pasteImgUrlPh: 'ወይም የምርት ምስል URL ይለጥፉ...',
    addBtn: 'ጨምር',
    productUploadAlt: (idx) => `የምርት ምስል ${idx}`,
    removeImgAria: (idx) => `ምስል ${idx} አስወግድ`,
    deliveryTaxReturnHeading: 'የማድረስ አገልግሎት፣ የመቀበያ ሰዓት እና የመመለሻ መመሪያ',
    deliverySupportLabel: 'የማድረስ አገልግሎት',
    withDeliveryOpt: 'ከማድረስ ጋር',
    withoutDeliveryOpt: 'ያለ ማድረስ (ከሱቅ መውሰድ ብቻ)',
    orderAcceptanceLabel: 'ትዕዛዝ መቀበያ',
    foodOrderRequestNote: 'የምግብ ትዕዛዝ ጥያቄ (ሻጭ ይቀበላል እና ሰዓት ያሳውቃል)',
    immediateAcceptanceOpt: 'ወዲያውኑ መቀበል',
    orderRequestOpt: 'የትዕዛዝ ጥያቄ (ሻጭ ሲፈቅድ)',
    approxReadyMin: 'ግምታዊ የዝግጅት ሰዓት (ደቂቃ)',
    approxDeliveryMin: 'ግምታዊ የማድረሻ ሰዓት (ደቂቃ)',
    providerFreeRadiusLabel: 'በሻጭ የሚሸፈን ነጻ የማድረስ ርቀት (ከ0 እስከ X ኪ.ሜ)',
    freeKmHint: (km) => `0–${km} ኪ.ሜ ለገዢ 0 ብር ነው።`,
    stdDeliveryHint: '0 ሲሆን ገዢው መደበኛ የርቀት ክፍያ ይከፍላል።',
    taxRespHeading: 'የታክስ ኃላፊነት (ግዴታ — ሻጭ መጀመሪያ ማረጋገጥ አለበት)',
    taxSellerTitle: 'ታክስ ከሻጩ (የተካተተ)',
    taxSellerDesc: 'ገዢው የሚታየውን ዋጋ ብቻ ይከፍላል፤ በክፍያ ላይ ታክስ አይጨመርም።',
    taxBuyerTitle: 'ታክስ ከገዢው (ተጨማሪ)',
    taxBuyerDesc: 'ተ.እ.ታ በክፍያ ጊዜ በሚታየው ዋጋ ላይ ይጨመራል።',
    taxConfirmSeller: 'ታክሱ ከሻጩ መሆኑን አረጋግጣለሁ፦ ገዢው የሚታየውን ዋጋ ብቻ ይከፍላል፣ ተጨማሪ ታክስ አይታከልም።',
    taxConfirmBuyer: 'ታክሱ ከገዢው መሆኑን አረጋግጣለሁ፦ ተ.እ.ታ በክፍያ ጊዜ በሚታየው ዋጋ ላይ ይጨመራል።',
    taxConfirmPrompt: 'ከላይ ካሉት የታክስ አማራጮች አንዱን ይምረጡና ከማተምዎ በፊት እዚህ ያረጋግጡ።',
    returnPolicyLabel: 'ገዢ ካልረካ የመመለሻ መመሪያ',
    canReturnOpt: 'መመለስ ይቻላል (ቅናሽ ከታች ይግለጹ)',
    noReturnOpt: 'መመለስ አይቻልም (የመጨረሻ ሽያጭ — 100% ኪሳራ)',
    returnNoteLabel: 'የመመለሻ ሁኔታ ማስታወሻ (አማራጭ)',
    returnNotePh: 'የመመለሻ ሁኔታ ማስታወሻ...',
    windowDaysLabel: 'የመመለሻ ጊዜ (ቀናት)',
    buyerLossPctLabel: 'የገዢ ተቀናሽ (%)',
    fixedLossEtbLabel: 'ቋሚ ተቀናሽ (ETB)',
    buyerLosesDelivFee: 'ገዢው እቃውን ከመለሰ የማድረሻ ክፍያውን ያጣል',
    sampleLossText: (itemStr, freeKm, delivStr, lossStr, refundStr) =>
      `ምሳሌ (1 እቃ @ ${itemStr}${freeKm > 0 ? ` + 0–${freeKm} ኪ.ሜ ነጻ ማድረስ` : ` + ${delivStr} ማድረስ`}): የገዢ ተቀናሽ ${lossStr} · ተመላሽ ${refundStr}`,
    publishActiveOpt: 'በቀጥታ አትም',
    saveDraftOpt: 'እንደ ረቂቅ አስቀምጥ',
    publishingListingBtn: 'በማተም ላይ...',
    validatePublishBtn: 'ዋጋውን አረጋግጥ እና ዝርዝር አትም',
    thOrderRefPolicy: 'ትዕዛዝ እና መመሪያ',
    thCustomerEta: 'ደንበኛ እና ሰዓት',
    thTotalEtb: 'ጠቅላላ (ETB)',
    thStatus: 'ሁኔታ',
    thOrderActions: 'መቀበል፣ ማድረስ እና ውይይት',
    immediateAcceptShort: 'ወዲያውኑ ተቀባይነት',
    orderRequestShort: 'የትዕዛዝ ጥያቄ',
    returnDaysLoss: (days, lossStr) => `${days}ቀ መመለሻ (ተቀናሽ ${lossStr})`,
    losesDeliveryShort: 'የማድረሻ ክፍያ አይመለስም',
    nonReturnableWord: 'የማይመለስ',
    rejectedPrefix: 'ውድቅ የተደረገ:',
    reasonPrefix: 'ምክንያት:',
    readyShort: 'ዝግጁ',
    delivShort: 'ማድረስ',
    declinedDefault: 'በሻጭ ውድቅ ተደርጓል',
    returnPolicyPrefix: 'የመመለሻ መመሪያ:',
    thReference: 'ማጣቀሻ',
    thSchedule: 'ቀጠሮ',
    thAgreedPrice: 'ስምምነት ዋጋ',
    thBookingActions: 'እርምጃዎች እና ውይይት',
    clientFallback: 'ደንበኛ',
    contactBadge: 'ግንኙነት',
    replyToPrefix: 'መልስ ለ',
    loadingConv: 'ውይይት በመጫን ላይ...',
    writeReplyPh: 'መልስ ይጻፉ...',
    serviceRequestDefault: 'የአገልግሎት ጥያቄ',
    thApplicant: 'አመልካች',
    thSkillsExp: 'ችሎታ እና ልምድ',
    thExpectedPay: 'የሚጠበቅ ክፍያ',
    thPipeline: 'ሂደት',
    yrsUnit: 'ዓመት',
    chapaSubIdPrefix: 'ንቁ የChapa Subaccount መለያ:',
    grossLabel: 'ጠቅላላ:',
    yourNetLabel: 'የእርስዎ የተጣራ:',
    platformCommLabel: 'የመድረክ ኮሚሽን:',
    thTxRefOrder: 'የግብይት መለያ እና ትዕዛዝ',
    thGateway: 'መንገድ',
    thGross: 'ጠቅላላ',
    thPlatformComm: 'የመድረክ ኮሚሽን',
    thYourNetSales: 'የእርስዎ የተጣራ ሽያጭ',
    thReceipt: 'ደረሰኝ',
    bizNamePh: 'ለምሳሌ፡ ናይል ፍሬሽ ማርኬት',
    licensePh: 'የንግድ ፈቃድ ቁጥር #',
    landmarkPh: 'መንገድ ወይም በአቅራቢያ ያለ ልዩ ምልክት',
    acctNumPh: 'ለምሳሌ፡ 1000234567890',
    acctHolderPh: 'ህጋዊ የሂሳብ ባለቤት ስም',
    closeDocAria: 'የሰነድ ቅድመ እይታን ዝጋ',
  },
  om: {
    unauthTitle: 'Iddoo Hojii Tajaajila Kennituu',
    unauthDesc:
      'Haala Barbaadaa fi Kennituu gidduutti jijjiiruuf, mirkaneessa Fayda xumuruuf, daldala galmeessuu fi ajaja bulchuuf seeni ykn galmaa’i.',
    signIn: 'Seeni',
    signUpProvider: 'Akka Kennituutti Galmaa’i',
    workspaceMode: 'Haala Iddoo Hojii',
    portalMenu: 'Baafata Poortaalii',
    closeMenuAria: 'Baafata cufi',
    discovererShort: '1. Barbaadaa',
    providerShort: '2. Kennituu',
    verificationLabel: 'Mirkaneessa',
    livePin: 'Iddoo GPS Kallattii',
    updatedAt: 'Haaromsame',
    syncingGps: 'GPS haaromsaa jira...',
    refreshing: 'Haaromsaa jira...',
    newListingShort: 'Tarree Haaraa',
    myBusinesses: 'Daldala Koo',
    publishedListings: 'Tarreewwan Maxxanfaman',
    activeWord: 'hojiirra',
    grossVolume: 'Ida’ama Gurgurtaa',
    netSettlement: 'Galii Qulqulluu Kennituu',
    loadingBody: 'Iddoo hojii, galmee, ajaja fi kaffaltii kee fe’aa jira...',
    paymentDetailsBtn: 'Bal’ina Kaffaltii',
    liveChatBtn: 'Haasa’aa Kallattii',
    liveChatContractsBtn: 'Haasa’aa & Waliigaltee',
    vouchHeading: 'Kennituu Haaraa Mirkaneessi (QR Daqiiqaa 10 Sakatta’i)',
    vouchTenurePrefix: 'Fayyadamtoonni yoo xiqqaate guyyoota',
    vouchTenureSuffix:
      '(~ji’a 1) galmaa’an (ykn gahee addaa qaban) koodii QR daqiiqaa 10 sakatta’uun kennituu haaraaf ragaa bahuu danda’u.',
    eligibleEarly: 'Hayyamame (Gahee Addaa Adminii)',
    eligibleTenure: (days, min) => `Ni danda’ama (guyyaa ${days} >= ${min})`,
    notEligible: 'Ragaa bahuuf ammallee hin geenye',
    stopQrCamera: 'Kaameeraa QR Dhaabi',
    startQrCamera: 'QR Sakatta’uuf Kaameeraa Bani',
    pasteQrHeading: 'Ykn Koodii QR Kallattiin Galchi',
    pasteQrDesc:
      'Yoo kaameeraan hin jirre, yeroon daqiiqaa 10 osoo hin darbin koodii NY-VOUCH-... asitti maxxansi.',
    pasteQrPlaceholder: 'Koodii NY-VOUCH-... maxxansi',
    verifyingQr: 'Mirkaneessaa jira...',
    authForwardBtn: 'Kennituu Mirkaneessiitii Hayyama Xumuraaf Ergi',
    vouchRecorded: 'Mirkaneessi Hiriyaa Galmaa’eera',
    approvalsHeading: (n) => `Tarree Hayyama Xumuraa (${n})`,
    approvalsDesc: 'Sanadoonni KYC QRn mirkanaa’an murtoo xumuraaf asitti mul’atu.',
    refreshQueue: 'Tarree Haaromsi',
    loadingApprovals: 'Galmeewwan kennitootaa fe’aa jira...',
    noApprovals: 'Galmeen hayyama eeggatu hin jiru.',
    approveBtn: 'Kennituu Hayyami',
    reApproveBtn: 'Irra Deebi’ii Hayyami',
    revokeBtn: 'Hayyama Haqi',
    rejectBtn: 'Kuffisi',
    approveNotePh: 'Yaada dabalataa (dirqama miti)...',
    revokeNotePh: 'Sababa haquu...',
    collapseForm: 'Unka Cufi',
    publishEngineTitle: 'Tarree Haaraa Maxxansi (Gatii Dirqamaa)',
    publishEngineDesc: 'Daldalawwan mirkanaa’an gatii ETB ifaa qaban qofatu tajaajila maxxansuu danda’a.',
    businessProfileLabel: 'Profaayila Daldalaa',
    noBizOption: 'Daldalli galmaa’e hin jiru — jalqaba galmeessi',
    serviceNameLabel: 'Gosa Tajaajilaa',
    workflowModeLabel: 'Haala Hojii / Ergaa',
    engagementTypeLabel: 'Gosa Waliigaltee Hojii',
    pricingModelLabel: 'Akkaataa Gatii',
    listingTitleLabel: 'Mata-duree Tarree',
    listingTitlePh: 'Fkn: Suphaa Ujummoo Daldalaa',
    jobDescLabel: 'Ibsa Hojii fi Ulaagaalee',
    workforceDescLabel: 'Ibsa Tajaajilaa / Ogummaa',
    productDescLabel: 'Ibsa Oomishaa',
    basePriceLabel: 'Gatii Ka’umsaa (ETB)',
    pricingUnitLabel: 'Safartuu Gatii',
    discountLabel: 'Hir’ifama (ETB)',
    calloutFeeLabel: 'Kaffaltii Waamichaa (ETB)',
    depositLabel: 'Qabsiisa (ETB)',
    optionalPh: 'Dirqama miti',
    forRentalsPh: 'Kireessuuf',
    searchListingsPh: 'Mata-duree, gosa ykn daldalaan barbaadi...',
    filterAll: 'Hunda',
    filterAvailable: 'Ni argama',
    filterPaused: 'Dhaabbate',
    filterDrafts: 'Wixinee',
    noListingsOwned: 'Daldala keetiif tarreen maxxanfame hin jiru.',
    noListingsMatch: 'Tarreen barbaacha keetiin wal-simu hin jiru.',
    pauseBtn: 'Dhaabi',
    activateBtn: 'Bani',
    searchOrdersPh: 'Lakkoofsa ajajaa, maamila ykn teessoon barbaadi...',
    allOrders: 'Ajaja Hunda',
    pendingLabel: 'Eeggataa',
    inProgressLabel: 'Adeemsarra',
    completedClosedLabel: 'Xumurame',
    noOrdersMatch: 'Ajajni calaltuu keetiin wal-simu hin jiru.',
    reviewOrderTitle: 'Gaaffii Ajajaa Ilaaliitii Yeroo Qophii & Ergaa Mirkaneessi',
    readyInMin: 'Yeroo qophii (daq)',
    deliverableInMin: 'Yeroo gahumsaa (daq)',
    rejectReasonPh: 'Sababa diduu (dirqama miti)...',
    acceptOrderBtn: 'Ajaja Fudhadhu',
    readyLabel: 'Qophaa’e',
    deliveryLabel: 'Ergaa',
    paymentLabel: 'Kaffaltii',
    bookingsHeading: (n) => `Qabannaa Tajaajilaa Sagantaa (${n})`,
    pendingQuoted: 'Eeggataa / Gatii Dhiyaate',
    confirmedLabel: 'Mirkanaa’e',
    completedLabel: 'Xumurame',
    noBookingsMatch: 'Qabannaan calaltuu kanaan wal-simu hin jiru.',
    confirmBtn: 'Mirkaneessi',
    completeBtn: 'Xumuri',
    clientThreadsHeading: (n) => `Haasa’aa Maamiltootaa (${n})`,
    filterThreadsPh: 'Maamila ykn ajaja # calali...',
    noThreadsDesc: 'Ergaan maamilaa hin jiru. Ergaawwan haaraan kallattiin asitti mul’atu.',
    selectThreadHint: 'Deebisuuf haasa’aa bitaa irraa filadhu.',
    jobApplicantsHeading: (n) => `Iyyattoota Hojii (${n})`,
    noAppsYet: 'Iyyannoon hojii ammallee hin geenye.',
    completeKycFirstTitle: 'Jalqaba Galmee Kennituu Xumuri (Fayda + Kaameeraa + Sanadoota)',
    completeKycFirstDesc:
      'Daldala qabaachuun dura fayyadamaan hundi Eenyummaa Fayda, kaameeraa kallattii fi sanadoota barbachisoo galchuu qaba.',
    goToKycBtn: 'Gara Galmee Kennituu Deemi',
    registerFormTitle: 'Daldala Itoophiyaa Haaraa fi Iddoo Kallattii Galmeessi',
    registerFormDesc: 'Maamiltoonni salphaatti akka si argataniif iddoo sirrii OpenStreetMap irratti qabsiisi.',
    bizNameLabel: 'Maqaa Daldalaa',
    primaryServiceLabel: 'Tajaajila Ijoo',
    mappedDocsPrefix: 'Sanadoota Barbaachisan:',
    descLabel: 'Ibsa',
    licenseLabel: 'Lakkoofsa Hayyamaa',
    subCityLabel: 'Kutaa Magaalaa',
    contactPhoneLabel: 'Lakkoofsa Bilbilaa',
    landmarkLabel: 'Mallattoo Iddoo',
    bizEmailLabel: 'Imeeyilii Daldalaa',
    submittingBiz: 'Daldala galmeessaa jira...',
    submitBizBtn: 'Mirkaneessaaf Daldala Galchi',
    registeredStorefronts: (n) => `Daldalaawwan Galmaa’an (${n})`,
    linkedProfilesDesc: 'Profaayiloota daldalaa akkaawuntii keetti hidhaman.',
    noBizYet: 'Daldalli galmaa’e hin jiru. Daldala kee jalqabaa galmeessuuf unka bitaa guuti.',
    addListingBtn: '+ Tarree Dabali',
    payoutAccountBtn: 'Akkaawuntii Kaffaltii',
    listingsWord: 'tarreewwan',
    salesAccountTitle: 'Akkaawuntii Gurgurtaa Dhuunfaa Kennituu',
    salesAccountDesc:
      'Gurgurtaan kee karaa Chapa fi Payo kallattiin akka siif galu baankii, Telebirr ykn Payo kee qindeessi.',
    noBizPayoutHint:
      'Akkaawuntii kaffaltii hidhuuf jalqaba daldala galmeessi ykn Profaayila keessatti akkaawuntii dhuunfaa qindeessi.',
    selectBusinessLabel: 'Daldala Filadhu',
    settlementBankLabel: 'Baankii Kaffaltii',
    accountNumberLabel: 'Lakkoofsa Herregaa',
    accountHolderLabel: 'Maqaa Abbaa Herregaa',
    telebirrWalletLabel: 'Lakkoofsa Telebirr',
    payoHandleLabel: 'Handle Payo',
    preferredGatewayLabel: 'Karaa Kaffaltii Filatamaa',
    bothGateways: 'Lamaanuu Chapa & Payo',
    chapaSplitPay: 'Chapa Split Pay',
    payoDirect: 'Payo Kallattii',
    savingPayout: 'Akkaawuntii olkaa’aa jira...',
    saveBusinessAccountBtn: 'Akkaawuntii Gurgurtaa Daldala Koo Olkaa’i',
    ledgerHeading: (n) => `Galmee Kaffaltii Chapa & Payo (${n})`,
    ledgerAdminDesc: 'Gurgurtaa qulqulluu gara kennitootaa fi koomishinii sirnaa mul’isa.',
    ledgerProviderDesc: 'Kaffaltiiwwan mirkanaa’oo kallattiin gara akkaawuntii keetii galan mul’isa.',
    filterTxPh: 'Tx ref ykn gateway calali...',
    noTxYet: 'Kaffaltiin Chapa ykn Payo galmaa’e ammallee hin jiru.',
    openPaymentDetails: 'Bal’ina Kaffaltii Bani',
    detailsBtn: 'Bal’ina',
    geoUnavailable: 'Tajaajilli GPS meeshaa kana irra hin jiru.',
    gpsUpdated: (lat, lng) => `Iddoon GPS kallattii haaromfameera (${lat.toFixed(5)}, ${lng.toFixed(5)}).`,
    geoReadError: 'GPS meeshaa dubbisuun hin danda’amne. Kaartaa KYC ykn Galmee Daldalaa keessaa fayyadamaa.',
    bizRegistered: (name, status) => `Daldalli "${name}" iddoo kallattiin galmaa’eera (Haala: ${status}).`,
    bizRegisterFailed: 'Daldala galmeessuun hin danda’amne.',
    bizNetworkErr: 'Yeroo daldala galmeessinu dogoggorri neetworkii mudate.',
    maxImagesErr: (max) => `Oomisha tokkoof suuraaleen ${max} caalan hin eeyyamaman.`,
    moreSlotsErr: (rem, max) => `Iddoo suuraa dabalataa ${rem} qofatu hafe (olaanaan ${max}).`,
    imageProcessErr: 'Suuraalee filataman qopheessuun hin danda’amne.',
    logoProcessErr: 'Asxaa dhaabbataa qopheessuun hin danda’amne.',
    cvUploadErr: 'Sanada CV olkaa’uun hin danda’amne.',
    registerBizFirstErr: 'Tarree maxxansuun dura daldala keessan galmeessaatii mirkaneessaa.',
    invalidYoutubeErr: 'Viidiyoo seensaa keessaniif liinkii YouTube sirrii (youtube.com ykn youtu.be) galchaa.',
    taxSelectErr: 'Gibira (VAT) gurguraan kan kaffalamu moo bitaaf dabalamaa ta’uu filadhaa.',
    taxConfirmErr: 'Maxxansuun dura itti gaafatamummaa gibiraa mirkaneessaa.',
    pricingRejectedErr: 'Mirkaneessi gatii dirqamaa tarree kana kuffiseera.',
    publishNetworkErr: 'Yeroo tarree maxxansinu dogoggorri neetworkii mudate.',
    listingPublished: (title, price, unit) => `"${title}" gatii ${price} / ${unit} irratti maxxanfameera.`,
    orderStatusUpdated: (s) => `Haalli ajajaa gara ${s}tti haaromfameera.`,
    orderStatusFailed: 'Haala ajajaa haaromsuun hin danda’amne.',
    orderStatusNetErr: 'Yeroo haala ajajaa haaromsinu dogoggorri neetworkii mudate.',
    bookingUpdated: 'Qabannaan haaromfameera.',
    bookingUpdateFailed: 'Qabannaa haaromsuun hin danda’amne.',
    bookingUpdateNetErr: 'Yeroo qabannaa haaromsinu dogoggorri neetworkii mudate.',
    appStatusUpdated: (s) => `Haalli iyyataa gara ${s}tti haaromfameera.`,
    appStatusFailed: 'Haala iyyataa haaromsuun hin danda’amne.',
    appStatusNetErr: 'Yeroo haala iyyataa haaromsinu dogoggorri neetworkii mudate.',
    vouchFailed: 'Mirkaneessi QR hiriyaa hin milkoofne.',
    vouchSuccess: (name) => `"${name}" hiriyaan mirkanaa’eera. KYC gara hayyamtootaatti ergameera!`,
    qrProcessFailed: 'Koodii QR adeemsisuun hin danda’amne.',
    qrCamUnavailable: 'Kaameeraan QR hin hojjetu; koodii gadiitti maxxansaa.',
    regRevoked: (id) => `Hayyamni kennituu galmee #${id} haqameera.`,
    regMarked: (id, s) => `Galmeen kennituu #${id} ${s} jedhameera.`,
    approvalFailed: 'Tarkaanfiin hayyamaa hin milkoofne.',
    approvalNetErr: 'Yeroo hayyama adeemsisnu dogoggorri neetworkii mudate.',
    listingMarked: (title, s) => `"${title}" ${s} jedhameera.`,
    availFailed: 'Argama tarree haaromsuun hin danda’amne.',
    availNetErr: 'Yeroo argama haaromsinu dogoggorri neetworkii mudate.',
    payoutInputErr: 'Jalqaba lakkoofsa baankii, Telebirr ykn Payo galchaa.',
    payoutSavedSub: (id) => `Akkaawuntiin kaffaltii olkaa’ameera & Chapa Subaccount (${id}) uumameera.`,
    payoutSaved: 'Akkaawuntiin gurgurtaa daldalaa olkaa’ameera.',
    payoutSaveFailed: 'Akkaawuntii kaffaltii olkaa’uun hin danda’amne.',
    categoryFallback: (id) => `Gosa #${id}`,
    faydaLabel: 'Fayda',
    phoneLabel: 'Bilbila',
    aliveLabel: 'Lubbuun Jiru',
    vouchedViaQrBy: 'QRn kan mirkaneesse',
    faydaIdLabel: 'Fayda ID',
    portraitLabel: 'Suuraa Fuulaa',
    aliveFrameLabel: 'Suuraa Kallattii',
    pricingUnitPh: 'sa’aatii, mi’a, guyyaa',
    companyLogoRec: 'Asxaa Dhaabbataa (Beeksisa Hojiiif ni gorfama)',
    descLogoEnough: 'Ibsa + Asxaan gahaadha',
    uploadLogoBtn: 'Asxaa Olkaa’i',
    pasteLogoPh: 'Ykn URL asxaa maxxansi...',
    companyLogoAlt: 'Dur-ilaalcha asxaa dhaabbataa',
    companyLogoAttached: 'Asxaan dhaabbataa qabsiifameera',
    removeLogoAria: 'Asxaa haqi',
    workforceMediaHeading: 'CV Hojjetaa & Liinkii Viidiyoo YouTube',
    photosOptional: 'Suuraan dirqama miti',
    cvLabel: 'CV / Muuxannoo (PDF ykn Suuraa)',
    replaceCv: 'CV Jijjiiri',
    uploadCv: 'CV Olkaa’i',
    clearBtn: 'Haqi',
    attachedPrefix: 'Qabsiifame:',
    youtubeIntroLabel: 'Liinkii Viidiyoo Seensaa YouTube',
    youtubeValid: 'Viidiyoon YouTube sirriin hidhameera',
    youtubeInvalid: 'Liinkii youtube.com ykn youtu.be sirrii galchi',
    optionalSamplePhotos: 'Suuraalee Fakkeenya Hojii (Olaanaan 5)',
    productImagesMax: 'Suuraalee Oomishaa (Olaanaan 5)',
    processingText: 'Adeemsaa jira...',
    addPhotosBtn: 'Suuraa Dabali',
    pasteImgUrlPh: 'Ykn URL suuraa oomishaa maxxansi...',
    addBtn: 'Dabali',
    productUploadAlt: (idx) => `Suuraa oomishaa ${idx}`,
    removeImgAria: (idx) => `Suuraa ${idx} haqi`,
    deliveryTaxReturnHeading: 'Argama Ergaa, Yeroo Fudhatamaa fi Imaammata Deebisuu',
    deliverySupportLabel: 'Deeggarsa Ergaa',
    withDeliveryOpt: 'Ergaa Waliin',
    withoutDeliveryOpt: 'Ergaa Malee (Suuqiidhaa Fudhatama)',
    orderAcceptanceLabel: 'Fudhatama Ajajaa',
    foodOrderRequestNote: 'Ajaja Nyaataa (Gurguraan ni mirkaneessa & yeroo ni kenna)',
    immediateAcceptanceOpt: 'Fudhatama Battalaa',
    orderRequestOpt: 'Gaaffii Ajajaa (Gurguraan Hayyama)',
    approxReadyMin: 'Yeroo Qophii Tilmaamaa (daq)',
    approxDeliveryMin: 'Yeroo Gahumsaa Tilmaamaa (daq)',
    providerFreeRadiusLabel: 'Daangaa Ergaa Bilisaa Kennituun Haguugamu (0 hanga X km)',
    freeKmHint: (km) => `0–${km} km bitaaf ETB 0 dha.`,
    stdDeliveryHint: 'Yoo 0 ta’e bitaan kaffaltii fageenyaa idilee kaffala.',
    taxRespHeading: 'Itti Gaafatamummaa Gibiraa (Dirqama — Jalqaba Mirkaneessaa)',
    taxSellerTitle: 'Gibira Gurguraa Irraa (Keessatti Hammatame)',
    taxSellerDesc: 'Bitaan gatii mul’atu qofa kaffala; kaffaltii irratti gibirri hin dabalamu.',
    taxBuyerTitle: 'Gibira Bitaa Irraa (Dabalata)',
    taxBuyerDesc: 'VAT gatii mul’atu irratti yeroo kaffaltii ni dabalama.',
    taxConfirmSeller: 'Gibirri gurguraa irraa ta’uu nan mirkaneessa: bitaan gatii mul’atu qofa kaffala, gibirri biraa hin dabalamu.',
    taxConfirmBuyer: 'Gibirri bitaa irraa ta’uu nan mirkaneessa: VAT yeroo kaffaltii gatii mul’atu irratti ni dabalama.',
    taxConfirmPrompt: 'Filannoowwan gibiraa olii keessaa tokko filadhaatii maxxansuun dura asitti mirkaneessaa.',
    returnPolicyLabel: 'Imaammata Deebisuu Yoo Bitaan Hin Quufne',
    canReturnOpt: 'Deebi’uu Ni Danda’a (Hir’ina Gadiitti Ibsi)',
    noReturnOpt: 'Deebi’uu Hin Danda’u (Gurgurtaa Xumuraa — 100% Kasaaraa)',
    returnNoteLabel: 'Yaada Haala Deebisuu (Dirqama miti)',
    returnNotePh: 'Yaada haala deebisuu...',
    windowDaysLabel: 'Daangaa Yeroo (Guyyoota)',
    buyerLossPctLabel: 'Kasaaraa Bitaa (%)',
    fixedLossEtbLabel: 'Hir’ina Dhaabbataa (ETB)',
    buyerLosesDelivFee: 'Yoo deebise bitaan kaffaltii ergaa ni dhaba',
    sampleLossText: (itemStr, freeKm, delivStr, lossStr, refundStr) =>
      `Fakkeenya deebisuu (1 @ ${itemStr}${freeKm > 0 ? ` + ergaa bilisaa 0–${freeKm} km` : ` + ergaa ${delivStr}`}): Bitaan ${lossStr} dhaba · Deebi’u ${refundStr}`,
    publishActiveOpt: 'Kallattiin Maxxansi',
    saveDraftOpt: 'Akka Wixineetti Olkaa’i',
    publishingListingBtn: 'Maxxansaa jira...',
    validatePublishBtn: 'Gatii Mirkaneessiitii Tarree Maxxansi',
    thOrderRefPolicy: 'Ajaja & Imaammata',
    thCustomerEta: 'Maamila & Yeroo',
    thTotalEtb: 'Ida’ama (ETB)',
    thStatus: 'Haala',
    thOrderActions: 'Fudhachuu, Ergaa & Haasa’aa',
    immediateAcceptShort: 'Fudhatama Battalaa',
    orderRequestShort: 'Gaaffii Ajajaa',
    returnDaysLoss: (days, lossStr) => `Deebisuu ${days}g (Hir’ina ${lossStr})`,
    losesDeliveryShort: 'kaffaltii ergaa ni dhaba',
    nonReturnableWord: 'Hin Deebi’u',
    rejectedPrefix: 'Didame:',
    reasonPrefix: 'Sababa:',
    readyShort: 'Qophaa’e',
    delivShort: 'Ergaa',
    declinedDefault: 'Gurguraan didame',
    returnPolicyPrefix: 'Imaammata Deebisuu:',
    thReference: 'Wabii',
    thSchedule: 'Sagantaa',
    thAgreedPrice: 'Gatii Waliigaltee',
    thBookingActions: 'Tarkaanfii & Haasa’aa',
    clientFallback: 'Maamila',
    contactBadge: 'QUNNAMTII',
    replyToPrefix: 'Deebisi',
    loadingConv: 'Haasa’aa fe’aa jira...',
    writeReplyPh: 'Deebisuuf ergaa barreessi...',
    serviceRequestDefault: 'Gaaffii Tajaajilaa',
    thApplicant: 'Iyyataa',
    thSkillsExp: 'Ogummaa & Muuxannoo',
    thExpectedPay: 'Kaffaltii Eegamu',
    thPipeline: 'Adeemsa',
    yrsUnit: 'waggaa',
    chapaSubIdPrefix: 'ID Chapa Subaccount Hojiirra Jiru:',
    grossLabel: 'Ida’ama:',
    yourNetLabel: 'Qulqulluu Kee:',
    platformCommLabel: 'Koomishinii:',
    thTxRefOrder: 'Tx Ref & Ajaja',
    thGateway: 'Karaa',
    thGross: 'Ida’ama',
    thPlatformComm: 'Koomishinii Sirnaa',
    thYourNetSales: 'Gurgurtaa Qulqulluu Kee',
    thReceipt: 'Nagahee',
    bizNamePh: 'Fkn: Nile Fresh Market',
    licensePh: 'Lakkoofsa hayyama daldalaa #',
    landmarkPh: 'Daandii ykn mallattoo iddoo dhiyoo',
    acctNumPh: 'Fkn: 1000234567890',
    acctHolderPh: 'Maqaa seeraa abbaa herregaa',
    closeDocAria: 'Dur-ilaalcha sanadaa cufi',
  },
};

function statusToneClass(status?: string | null): string {
  const s = (status || '').toUpperCase();
  if (
    s === 'VERIFIED' ||
    s === 'ACTIVE' ||
    s === 'AVAILABLE' ||
    s === 'COMPLETED' ||
    s === 'SUCCESSFUL' ||
    s === 'SETTLED' ||
    s === 'CONFIRMED' ||
    s === 'ACCEPTED' ||
    s === 'PAID'
  ) {
    return 'text-[#176B52] bg-emerald-50 border-[#176B52]/25';
  }
  if (s === 'REJECTED' || s === 'REVOKED' || s === 'CANCELLED' || s === 'FAILED') {
    return 'text-red-700 bg-red-50 border-red-200';
  }
  return 'text-amber-800 bg-amber-50 border-amber-200';
}

export const BusinessPortalView: React.FC<BusinessPortalViewProps> = ({
  categories,
  documentRequirements,
  businesses,
  listings,
  governance,
  knownLocations,
  language = 'en',
  initialTab = 'PROVIDER_KYC',
  requestedTab,
  requestedThreadKey,
  navSignal = 0,
  paymentRefreshSignal = 0,
  onRefreshCatalog,
  onNotify,
  onEditListing,
  onSwitchToDiscover,
}) => {
  const t = TRANSLATIONS[language].business;
  const tc = TRANSLATIONS[language].common;
  const copy = PORTAL_COPY[language];
  const subCities = useMemo(() => extractSubCitiesFromKnownLocations(knownLocations), [knownLocations]);
  const { firebaseUser, dbUser, isAdmin, refreshProfile, openAuthModal, authFetch } = useAuth();
  const activeCategories = useMemo(
    () => categories.filter((c) => c.status === 'ACTIVE'),
    [categories]
  );
  const [tab, setTab] = useState<BusinessPortalTab>(requestedTab || initialTab);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [ownedBusinesses, setOwnedBusinesses] = useState<Business[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [applications, setApplications] = useState<JobApplicationRecord[]>([]);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [banks, setBanks] = useState<BankDirectoryItem[]>([]);
  const [payoutBizId, setPayoutBizId] = useState<number>(0);
  const [payoutBankCode, setPayoutBankCode] = useState('128');
  const [payoutBankName, setPayoutBankName] = useState('Commercial Bank of Ethiopia (CBE)');
  const [payoutAccountNumber, setPayoutAccountNumber] = useState('');
  const [payoutAccountName, setPayoutAccountName] = useState('');
  const [payoutTelebirrNumber, setPayoutTelebirrNumber] = useState('');
  const [payoAccountHandle, setPayoAccountHandle] = useState('');
  const [preferredPayoutGateway, setPreferredPayoutGateway] = useState<'BOTH' | 'CHAPA' | 'PAYO'>('BOTH');
  const [savingPayout, setSavingPayout] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [submittingBiz, setSubmittingBiz] = useState(false);
  const [publishingListing, setPublishingListing] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [providerReg, setProviderReg] = useState<ProviderRegistration | null>(null);
  const [portalReqs, setPortalReqs] = useState<CategoryDocumentRequirement[]>(documentRequirements);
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

  // Per-order seller acceptance ETA & rejection inputs
  const [orderReadyMins, setOrderReadyMins] = useState<Record<number, string>>({});
  const [orderDeliveryMins, setOrderDeliveryMins] = useState<Record<number, string>>({});
  const [orderRejectReason, setOrderRejectReason] = useState<Record<number, string>>({});

  // Workspace search & filter states
  const [catalogComposerOpen, setCatalogComposerOpen] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogFilter, setCatalogFilter] = useState<'ALL' | 'AVAILABLE' | 'UNAVAILABLE' | 'DRAFT'>('ALL');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<'ALL' | 'PENDING_ACTION' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');
  const [bookingFilter, setBookingFilter] = useState<'ALL' | 'PENDING' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [threadSearch, setThreadSearch] = useState('');
  const [payoutSearch, setPayoutSearch] = useState('');

  // Real-time location broadcasting state
  const [pingingLocation, setPingingLocation] = useState(false);

  // Register Business State
  const [bizName, setBizName] = useState('');
  const [bizDesc, setBizDesc] = useState('');
  const [bizCatId, setBizCatId] = useState<number>(activeCategories[0]?.id || categories[0]?.id || 1);
  const [licenseNumber, setLicenseNumber] = useState('');
  const [contactPhone, setContactPhone] = useState(dbUser?.phoneNumber || '');
  const [bizEmail, setBizEmail] = useState('');
  const [subCity, setSubCity] = useState(subCities[0].name);
  const [landmark, setLandmark] = useState('');
  const [bizLat, setBizLat] = useState<number>(subCities[0].lat);
  const [bizLng, setBizLng] = useState<number>(subCities[0].lng);
  const [bizLiveActive, setBizLiveActive] = useState(true);

  // Publish Listing State
  const [selectedBizId, setSelectedBizId] = useState<number>(0);
  const [listingCategoryId, setListingCategoryId] = useState<number>(
    activeCategories[0]?.id || categories[0]?.id || 1
  );
  const [listingType, setListingType] = useState(
    activeCategories[0]?.defaultListingType || 'PRODUCT'
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pricingModel, setPricingModel] = useState('FIXED');
  const [pricingUnit, setPricingUnit] = useState('item');
  const [basePrice, setBasePrice] = useState<string>('');
  const [discountPrice, setDiscountPrice] = useState<string>('');
  const [calloutFee, setCalloutFee] = useState<string>('');
  const [depositAmount, setDepositAmount] = useState<string>('');
  const [publishStatus, setPublishStatus] = useState<'ACTIVE' | 'DRAFT'>('ACTIVE');
  const [productImages, setProductImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [companyLogoUrl, setCompanyLogoUrl] = useState('');
  const [cvUrl, setCvUrl] = useState('');
  const [cvFileName, setCvFileName] = useState('');
  const [introVideoUrl, setIntroVideoUrl] = useState('');
  const [deliveryAvailable, setDeliveryAvailable] = useState(true);
  const [freeDeliveryMaxKm, setFreeDeliveryMaxKm] = useState('0');
  const [taxResponsibility, setTaxResponsibility] = useState<'SELLER' | 'BUYER' | ''>('');
  const [taxConfirmed, setTaxConfirmed] = useState(false);
  const [immediateAcceptance, setImmediateAcceptance] = useState(true);
  const [estimatedReadyMinutes, setEstimatedReadyMinutes] = useState('15');
  const [estimatedDeliveryMinutes, setEstimatedDeliveryMinutes] = useState('45');
  const [returnable, setReturnable] = useState(true);
  const [returnWindowDays, setReturnWindowDays] = useState('3');
  const [returnLossPercent, setReturnLossPercent] = useState('0');
  const [returnLossFixedEtb, setReturnLossFixedEtb] = useState('0');
  const [deliveryFeeNonRefundableOnReturn, setDeliveryFeeNonRefundableOnReturn] = useState(true);
  const [returnPolicyNote, setReturnPolicyNote] = useState('');
  const [mediaBusy, setMediaBusy] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [validationSuccess, setValidationSuccess] = useState<string | null>(null);

  // Peer QR Vouch & Role-Based Approvals state
  const [voucherEligibility, setVoucherEligibility] = useState<{
    eligible: boolean;
    reason?: string;
    accountAgeDays: number;
    exceptional: boolean;
  } | null>(null);
  const [qrInputToken, setQrInputToken] = useState('');
  const [scanningCamera, setScanningCamera] = useState(false);
  const [vouchResult, setVouchResult] = useState<{
    fullName: string;
    status: string;
    vouchedByName: string;
  } | null>(null);
  const [vouchError, setVouchError] = useState<string | null>(null);
  const [vouchSubmitting, setVouchSubmitting] = useState(false);
  const qrScannerRef = useRef<Html5Qrcode | null>(null);

  const [approvalsQueue, setApprovalsQueue] = useState<ProviderRegistration[]>([]);
  const [loadingApprovals, setLoadingApprovals] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState<Record<number, string>>({});
  const [inspectDocModal, setInspectDocModal] = useState<{ title: string; url: string } | null>(null);

  const canApproveProviders = Boolean(
    isAdmin || dbUser?.roles?.some((r) => governance.allowedApproverRoles.includes(r))
  );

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
  const loadPortalRef = useRef<() => Promise<void>>(async () => {});

  useLiveChatInboxListener(Boolean(firebaseUser), {
    onIncomingMessage: () => {
      loadThreadsRef.current();
    },
    onContractUpdated: () => {
      setContractRefreshSignal((n) => n + 1);
      loadThreadsRef.current();
    },
    onOrderUpdated: () => {
      loadPortalRef.current();
    },
    onBookingUpdated: () => {
      loadPortalRef.current();
    },
    onApplicationUpdated: () => {
      loadPortalRef.current();
    },
    onPaymentSettled: () => {
      loadPortalRef.current();
    },
  });

  const loadPortalData = async () => {
    if (!firebaseUser) return;
    if (ownedBusinesses.length === 0) setPortalLoading(true);
    setRefreshing(true);
    try {
      const [portalRes, meRes, threadsRes, banksRes] = await Promise.allSettled([
        authFetch('/api/v1/business/portal'),
        authFetch('/api/v1/auth/me'),
        engagementApi.getChatThreads(),
        paymentApi.getBanks(),
      ]);
      if (portalRes.status === 'fulfilled' && portalRes.value.ok) {
        const data = await portalRes.value.json();
        setOwnedBusinesses(data.ownedBusinesses || []);
        setOrders(data.orders || []);
        setBookings(data.bookings || []);
        setApplications(data.applications || []);
        setCommissions(data.commissions || []);
        setPaymentTransactions(data.paymentTransactions || []);
        setProviderReg(data.providerRegistration || null);
        if (data.documentRequirements) {
          setPortalReqs(data.documentRequirements);
        }
      }
      if (meRes.status === 'fulfilled' && meRes.value.ok) {
        const meData = await meRes.value.json();
        if (meData.voucherEligibility) {
          setVoucherEligibility(meData.voucherEligibility);
        }
      }
      if (threadsRes.status === 'fulfilled') {
        const nextThreads: ChatThreadSummary[] = Array.isArray(threadsRes.value.data)
          ? threadsRes.value.data
          : [];
        setThreads(nextThreads);
        setSelectedThreadKey((prev) => prev || nextThreads[0]?.threadKey || null);
      }
      if (banksRes.status === 'fulfilled' && Array.isArray(banksRes.value.data)) {
        setBanks(banksRes.value.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setPortalLoading(false);
      setRefreshing(false);
    }
  };

  loadPortalRef.current = loadPortalData;

  const loadApprovalsQueue = async () => {
    if (!firebaseUser || !canApproveProviders) return;
    setLoadingApprovals(true);
    try {
      const res = await authFetch('/api/v1/provider/approvals');
      if (res.ok) {
        const data = await res.json();
        setApprovalsQueue(data.registrations || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingApprovals(false);
    }
  };

  const prevInitialTabRef = useRef(initialTab);
  useEffect(() => {
    if (prevInitialTabRef.current !== initialTab) {
      prevInitialTabRef.current = initialTab;
      setTab(initialTab);
    }
  }, [initialTab]);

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
      requestedTab === 'RECRUITMENT'
    ) {
      loadPortalRef.current();
    }
  }, [navSignal, requestedTab, requestedThreadKey]);

  useEffect(() => {
    setPortalReqs(documentRequirements);
  }, [documentRequirements]);

  useEffect(() => {
    if (firebaseUser) loadPortalData();
  }, [firebaseUser, paymentRefreshSignal]);

  useEffect(() => {
    if (firebaseUser && tab === 'APPROVALS' && canApproveProviders) {
      loadApprovalsQueue();
    }
  }, [firebaseUser, tab, canApproveProviders]);

  useEffect(() => {
    if (tab !== 'PEER_VOUCH' && qrScannerRef.current) {
      qrScannerRef.current.stop().catch(() => {});
      qrScannerRef.current = null;
      setScanningCamera(false);
    }
    return () => {
      if (qrScannerRef.current) {
        qrScannerRef.current.stop().catch(() => {});
        qrScannerRef.current = null;
      }
    };
  }, [tab]);

  useEffect(() => {
    if (ownedBusinesses.length > 0 && !ownedBusinesses.some((b) => b.id === selectedBizId)) {
      const firstBiz = ownedBusinesses[0];
      setSelectedBizId(firstBiz.id);
      setListingCategoryId(firstBiz.categoryId);
      const matchedCat = categories.find((c) => c.id === firstBiz.categoryId);
      if (matchedCat?.defaultListingType) {
        setListingType(matchedCat.defaultListingType);
      }
    }
    if (ownedBusinesses.length > 0 && !ownedBusinesses.some((b) => b.id === payoutBizId)) {
      const firstBiz = ownedBusinesses[0];
      setPayoutBizId(firstBiz.id);
      setPayoutBankCode(firstBiz.payoutBankCode || '128');
      setPayoutBankName(firstBiz.payoutBankName || 'Commercial Bank of Ethiopia (CBE)');
      setPayoutAccountNumber(firstBiz.payoutAccountNumber || '');
      setPayoutAccountName(firstBiz.payoutAccountName || firstBiz.businessName);
      setPayoutTelebirrNumber(firstBiz.payoutTelebirrNumber || firstBiz.contactPhone || '');
      setPayoAccountHandle(firstBiz.payoAccountHandle || '');
      const gw = firstBiz.preferredPayoutGateway;
      setPreferredPayoutGateway(gw === 'CHAPA' || gw === 'PAYO' ? gw : 'BOTH');
    }
  }, [ownedBusinesses, categories, selectedBizId, payoutBizId]);

  useEffect(() => {
    const pool = activeCategories.length > 0 ? activeCategories : categories;
    if (pool.length > 0 && !pool.some((c) => c.id === bizCatId)) {
      setBizCatId(pool[0].id);
    }
    if (pool.length > 0 && !pool.some((c) => c.id === listingCategoryId)) {
      setListingCategoryId(pool[0].id);
      if (pool[0].defaultListingType) {
        setListingType(pool[0].defaultListingType);
      }
    }
  }, [activeCategories, categories, bizCatId, listingCategoryId]);

  const handleBroadcastLiveLocation = () => {
    if (!navigator.geolocation) {
      onNotify(copy.geoUnavailable);
      return;
    }
    setPingingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          const res = await authFetch('/api/v1/provider/location', {
            method: 'POST',
            body: JSON.stringify({ latitude: lat, longitude: lng, isLiveLocationActive: true }),
          });
          if (res.ok) {
            onNotify(copy.gpsUpdated(lat, lng));
            loadPortalData();
            onRefreshCatalog();
          }
        } finally {
          setPingingLocation(false);
        }
      },
      () => {
        setPingingLocation(false);
        onNotify(copy.geoReadError);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleRegisterBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingBiz) return;
    setSubmittingBiz(true);
    try {
      const res = await authFetch('/api/v1/businesses', {
        method: 'POST',
        body: JSON.stringify({
          businessName: bizName,
          description: bizDesc,
          categoryId: bizCatId,
          licenseNumber,
          contactPhone,
          email: bizEmail || firebaseUser?.email || 'owner@business.et',
          subCity,
          landmark,
          latitude: String(bizLat),
          longitude: String(bizLng),
          liveLocationActive: bizLiveActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify(
          copy.bizRegistered(data.businessName, translateStatus(data.verificationStatus, language))
        );
        setBizName('');
        setBizDesc('');
        setLicenseNumber('');
        setLandmark('');
        await refreshProfile();
        await loadPortalData();
        onRefreshCatalog();
        setTab('CATALOG');
        setCatalogComposerOpen(true);
      } else {
        onNotify(data.error || copy.bizRegisterFailed);
      }
    } catch {
      onNotify(copy.bizNetworkErr);
    } finally {
      setSubmittingBiz(false);
    }
  };

  const isJobMode = listingType === 'JOB';
  const isWorkforceMode = ['SERVICE', 'HEALTHCARE', 'EDUCATION', 'TRANSPORT', 'EVENT'].includes(
    listingType
  );
  const isProductMode = !isJobMode && !isWorkforceMode;

  const handleUploadProductImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setValidationError(null);
    const remaining = MAX_PRODUCT_IMAGES - productImages.length;
    if (remaining <= 0) {
      setValidationError(copy.maxImagesErr(MAX_PRODUCT_IMAGES));
      return;
    }
    const chosen = Array.from(files).slice(0, remaining);
    if (files.length > remaining) {
      setValidationError(copy.moreSlotsErr(remaining, MAX_PRODUCT_IMAGES));
    }
    setMediaBusy(true);
    try {
      const compressed = await Promise.all(chosen.map((f) => compressImageFile(f)));
      setProductImages((prev) => {
        const next = [...prev];
        compressed.forEach((url) => {
          if (next.length < MAX_PRODUCT_IMAGES && !next.includes(url)) {
            next.push(url);
          }
        });
        return next;
      });
    } catch (err: unknown) {
      setValidationError(err instanceof Error ? err.message : copy.imageProcessErr);
    } finally {
      setMediaBusy(false);
    }
  };

  const handleAddProductImageUrl = () => {
    setValidationError(null);
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (productImages.length >= MAX_PRODUCT_IMAGES) {
      setValidationError(copy.maxImagesErr(MAX_PRODUCT_IMAGES));
      return;
    }
    if (!productImages.includes(trimmed)) {
      setProductImages((prev) => [...prev, trimmed]);
    }
    setImageUrlInput('');
  };

  const handleUploadCompanyLogo = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setValidationError(null);
    setMediaBusy(true);
    try {
      const compressed = await compressImageFile(files[0], 600, 0.85);
      setCompanyLogoUrl(compressed);
    } catch (err: unknown) {
      setValidationError(err instanceof Error ? err.message : copy.logoProcessErr);
    } finally {
      setMediaBusy(false);
    }
  };

  const handleUploadCvFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setValidationError(null);
    setMediaBusy(true);
    try {
      const file = files[0];
      const dataUrl = await readFileAsDataUrl(file, 3 * 1024 * 1024);
      setCvUrl(dataUrl);
      setCvFileName(file.name);
    } catch (err: unknown) {
      setValidationError(err instanceof Error ? err.message : copy.cvUploadErr);
    } finally {
      setMediaBusy(false);
    }
  };

  const handlePublishListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (publishingListing) return;
    setValidationError(null);
    setValidationSuccess(null);
    setPublishingListing(true);
    try {

    if (!selectedBizId) {
      setValidationError(copy.registerBizFirstErr);
      return;
    }

    if (productImages.length > MAX_PRODUCT_IMAGES) {
      setValidationError(copy.maxImagesErr(MAX_PRODUCT_IMAGES));
      return;
    }

    if (introVideoUrl.trim() && !extractYouTubeVideoId(introVideoUrl.trim())) {
      setValidationError(copy.invalidYoutubeErr);
      return;
    }

    const parsedPrice = Number(basePrice);
    const metadataPayload: ListingMetadata = {};
    if (isJobMode && companyLogoUrl.trim()) {
      metadataPayload.companyLogoUrl = companyLogoUrl.trim();
    }
    if (isProductMode && (listingType === 'PRODUCT' || listingType === 'FOOD')) {
      if (!taxResponsibility) {
        setValidationError(copy.taxSelectErr);
        return;
      }
      if (!taxConfirmed) {
        setValidationError(copy.taxConfirmErr);
        return;
      }
      const readyMin = Math.max(5, Math.round(Number(estimatedReadyMinutes) || 15));
      const delivMin = Math.max(readyMin, Math.round(Number(estimatedDeliveryMinutes) || 45));
      metadataPayload.deliveryAvailable = deliveryAvailable;
      metadataPayload.freeDeliveryMaxKm = deliveryAvailable
        ? Math.max(0, Number(freeDeliveryMaxKm) || 0)
        : 0;
      metadataPayload.taxResponsibility = taxResponsibility;
      metadataPayload.taxConfirmedBySeller = true;
      metadataPayload.immediateAcceptance =
        listingType === 'FOOD' ? false : immediateAcceptance;
      metadataPayload.estimatedReadyMinutes = readyMin;
      metadataPayload.estimatedDeliveryMinutes = delivMin;
      metadataPayload.returnable = returnable;
      metadataPayload.returnWindowDays = returnable
        ? Math.max(1, Math.round(Number(returnWindowDays) || 3))
        : 0;
      metadataPayload.returnLossPercent = returnable
        ? Math.min(100, Math.max(0, Number(returnLossPercent) || 0))
        : 100;
      metadataPayload.returnLossFixedEtb = returnable
        ? Math.max(0, Number(returnLossFixedEtb) || 0)
        : 0;
      metadataPayload.deliveryFeeNonRefundableOnReturn =
        !returnable || deliveryFeeNonRefundableOnReturn;
      if (returnPolicyNote.trim()) {
        metadataPayload.returnPolicyNote = returnPolicyNote.trim();
      }
    }
    if (isWorkforceMode) {
      if (cvUrl.trim()) {
        metadataPayload.cvUrl = cvUrl.trim();
        metadataPayload.cvFileName = cvFileName || 'CV-Document';
      }
      if (introVideoUrl.trim()) {
        metadataPayload.introVideoUrl = introVideoUrl.trim();
      }
    }

    const finalImages = isJobMode ? [] : productImages.slice(0, MAX_PRODUCT_IMAGES);
    const primaryImage = finalImages[0] || (isJobMode && companyLogoUrl.trim() ? companyLogoUrl.trim() : null);

    const res = await authFetch('/api/v1/listings', {
      method: 'POST',
      body: JSON.stringify({
        businessId: selectedBizId,
        categoryId: listingCategoryId,
        listingType,
        title,
        description,
        imageUrl: primaryImage,
        imageUrls: finalImages,
        pricingModel,
        pricingUnit,
        basePrice: Number.isNaN(parsedPrice) ? 0 : parsedPrice,
        discountPrice: discountPrice ? Number(discountPrice) : null,
        calloutFee: calloutFee ? Number(calloutFee) : null,
        depositAmount: depositAmount ? Number(depositAmount) : null,
        currency: 'ETB',
        pricingFormula:
          pricingModel === 'CALCULATED'
            ? {
                baseFee: parsedPrice,
                perKmRate: 80,
                factors: [`Base: ${parsedPrice} ETB`, 'Distance: 80 ETB/km'],
              }
            : null,
        metadata: Object.keys(metadataPayload).length > 0 ? metadataPayload : null,
        status: publishStatus,
      }),
    });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setValidationError(data.error || copy.pricingRejectedErr);
        return;
      }

      setValidationSuccess(
        copy.listingPublished(data.title, formatEtb(data.basePrice), data.pricingUnit)
      );
      setTitle('');
      setDescription('');
      setProductImages([]);
      setImageUrlInput('');
      setCompanyLogoUrl('');
      setCvUrl('');
      setCvFileName('');
      setIntroVideoUrl('');
      setFreeDeliveryMaxKm('0');
      setTaxResponsibility('');
      setTaxConfirmed(false);
      setReturnPolicyNote('');
      onRefreshCatalog();
    } catch {
      setValidationError(copy.publishNetworkErr);
    } finally {
      setPublishingListing(false);
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: number,
    orderStatus: string,
    extra?: {
      estimatedReadyMinutes?: number;
      estimatedDeliveryMinutes?: number;
      rejectionReason?: string;
    }
  ) => {
    const key = `order-${orderId}-${orderStatus}`;
    setBusyKey(key);
    try {
      const res = await authFetch(`/api/v1/orders/${orderId}/status`, {
        method: 'POST',
        body: JSON.stringify({
          orderStatus,
          ...(extra?.estimatedReadyMinutes !== undefined
            ? { estimatedReadyMinutes: extra.estimatedReadyMinutes }
            : {}),
          ...(extra?.estimatedDeliveryMinutes !== undefined
            ? { estimatedDeliveryMinutes: extra.estimatedDeliveryMinutes }
            : {}),
          ...(extra?.rejectionReason ? { rejectionReason: extra.rejectionReason } : {}),
        }),
      });
      if (res.ok) {
        onNotify(copy.orderStatusUpdated(translateStatus(orderStatus, language)));
        await loadPortalData();
      } else {
        const err = await res.json().catch(() => ({}));
        onNotify(err.error || copy.orderStatusFailed);
      }
    } catch {
      onNotify(copy.orderStatusNetErr);
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateBooking = async (bookingId: number, patch: Record<string, unknown>) => {
    const key = `booking-${bookingId}-${String(patch.bookingStatus || 'UPDATE')}`;
    setBusyKey(key);
    try {
      const res = await authFetch(`/api/v1/bookings/${bookingId}/status`, {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        onNotify(copy.bookingUpdated);
        await loadPortalData();
      } else {
        const err = await res.json().catch(() => ({}));
        onNotify(err.error || copy.bookingUpdateFailed);
      }
    } catch {
      onNotify(copy.bookingUpdateNetErr);
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateApplication = async (appId: number, applicationStatus: string) => {
    const key = `app-${appId}-${applicationStatus}`;
    setBusyKey(key);
    try {
      const res = await authFetch(`/api/v1/applications/${appId}/status`, {
        method: 'POST',
        body: JSON.stringify({ applicationStatus }),
      });
      if (res.ok) {
        onNotify(copy.appStatusUpdated(translateStatus(applicationStatus, language)));
        await loadPortalData();
      } else {
        const err = await res.json().catch(() => ({}));
        onNotify(err.error || copy.appStatusFailed);
      }
    } catch {
      onNotify(copy.appStatusNetErr);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSubmitQrToken = async (rawToken: string) => {
    if (!rawToken.trim()) return;
    setVouchSubmitting(true);
    setVouchError(null);
    setVouchResult(null);
    try {
      const res = await authFetch('/api/v1/provider/vouch-scan', {
        method: 'POST',
        body: JSON.stringify({ token: rawToken.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVouchError(data.error || copy.vouchFailed);
        return;
      }
      setVouchResult(data.registration);
      setQrInputToken('');
      onNotify(copy.vouchSuccess(data.registration?.fullName || ''));
      if (qrScannerRef.current) {
        qrScannerRef.current.stop().catch(() => {});
        qrScannerRef.current = null;
        setScanningCamera(false);
      }
    } catch (err: unknown) {
      setVouchError(err instanceof Error ? err.message : copy.qrProcessFailed);
    } finally {
      setVouchSubmitting(false);
    }
  };

  const handleToggleQrScanner = async () => {
    if (scanningCamera && qrScannerRef.current) {
      await qrScannerRef.current.stop().catch(() => {});
      qrScannerRef.current = null;
      setScanningCamera(false);
      return;
    }
    setVouchError(null);
    try {
      setScanningCamera(true);
      setTimeout(async () => {
        try {
          const scanner = new Html5Qrcode('ny-qr-reader');
          qrScannerRef.current = scanner;
          await scanner.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 220, height: 220 } },
            (decodedText) => {
              handleSubmitQrToken(decodedText);
            },
            () => {}
          );
        } catch (err: unknown) {
          setScanningCamera(false);
          setVouchError(err instanceof Error ? err.message : copy.qrCamUnavailable);
        }
      }, 60);
    } catch {
      setScanningCamera(false);
    }
  };

  const handleApproveRejectReg = async (
    regId: number,
    status: 'VERIFIED' | 'REJECTED' | 'REVOKED'
  ) => {
    setBusyKey(`reg-${regId}-${status}`);
    try {
      const res = await authFetch(`/api/v1/providers/${regId}/approve`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          reviewNotes: approvalNotes[regId] || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify(
          status === 'REVOKED'
            ? copy.regRevoked(regId)
            : copy.regMarked(regId, translateStatus(status, language))
        );
        loadApprovalsQueue();
        loadPortalData();
        onRefreshCatalog();
      } else {
        onNotify(data.error || copy.approvalFailed);
      }
    } catch {
      onNotify(copy.approvalNetErr);
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleAvailability = async (listing: Listing) => {
    setBusyKey(`listing-${listing.id}`);
    try {
      const next = listing.availabilityStatus === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE';
      const res = await authFetch(`/api/v1/listings/${listing.id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ availabilityStatus: next }),
      });
      if (res.ok) {
        onNotify(copy.listingMarked(listing.title, translateStatus(next, language)));
        onRefreshCatalog();
      } else {
        const err = await res.json().catch(() => ({}));
        onNotify(err.error || copy.availFailed);
      }
    } catch {
      onNotify(copy.availNetErr);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSelectPayoutBusiness = (bizId: number) => {
    setPayoutBizId(bizId);
    const biz = ownedBusinesses.find((b) => b.id === bizId);
    if (!biz) return;
    setPayoutBankCode(biz.payoutBankCode || '128');
    setPayoutBankName(biz.payoutBankName || 'Commercial Bank of Ethiopia (CBE)');
    setPayoutAccountNumber(biz.payoutAccountNumber || '');
    setPayoutAccountName(biz.payoutAccountName || biz.businessName);
    setPayoutTelebirrNumber(biz.payoutTelebirrNumber || biz.contactPhone || '');
    setPayoAccountHandle(biz.payoAccountHandle || '');
    const gw = biz.preferredPayoutGateway;
    setPreferredPayoutGateway(gw === 'CHAPA' || gw === 'PAYO' ? gw : 'BOTH');
  };

  const handleSaveBusinessPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutBizId) return;
    if (!payoutAccountNumber.trim() && !payoutTelebirrNumber.trim() && !payoAccountHandle.trim()) {
      onNotify(copy.payoutInputErr);
      return;
    }
    setSavingPayout(true);
    try {
      const matchedBank = banks.find((b) => b.code === payoutBankCode);
      const res = await businessApi.updatePayoutAccount(payoutBizId, {
        payoutBankCode,
        payoutBankName: matchedBank?.name || payoutBankName,
        payoutAccountNumber: payoutAccountNumber.trim(),
        payoutAccountName: payoutAccountName.trim(),
        payoutTelebirrNumber: payoutTelebirrNumber.trim(),
        payoAccountHandle: payoAccountHandle.trim(),
        preferredPayoutGateway,
      });
      const subId = res.data?.chapaSubaccountId;
      onNotify(subId ? copy.payoutSavedSub(subId) : copy.payoutSaved);
      await loadPortalData();
      onRefreshCatalog();
    } catch (err: any) {
      onNotify(err?.response?.data?.error || copy.payoutSaveFailed);
    } finally {
      setSavingPayout(false);
    }
  };

  const totalGross = commissions.reduce((s, c) => s + Number(c.grossAmount), 0);
  const totalNet = commissions.reduce((s, c) => s + Number(c.providerAmount), 0);
  const ownedBusinessIds = useMemo(
    () => new Set(ownedBusinesses.map((b) => b.id)),
    [ownedBusinesses]
  );
  const portalListings = useMemo(
    () => listings.filter((l) => ownedBusinessIds.has(l.businessId)),
    [listings, ownedBusinessIds]
  );
  const availableListingsCount = useMemo(
    () => portalListings.filter((l) => l.availabilityStatus === 'AVAILABLE').length,
    [portalListings]
  );
  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.orderStatus === 'REQUESTED' || o.orderStatus === 'PENDING').length,
    [orders]
  );

  const isKycVerified =
    providerReg?.status === 'VERIFIED' || dbUser?.providerVerificationStatus === 'VERIFIED';
  const isProviderVerified = isKycVerified || Boolean(dbUser?.isAdmin);

  useEffect(() => {
    if (isKycVerified && tab === 'PROVIDER_KYC') {
      setTab(ownedBusinesses.length > 0 ? 'CATALOG' : 'REGISTER');
    }
  }, [isKycVerified, tab, ownedBusinesses.length]);

  useEffect(() => {
    if (portalListings.length === 0) {
      setCatalogComposerOpen(true);
    }
  }, [portalListings.length]);

  const filteredPortalListings = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return portalListings.filter((item) => {
      if (catalogFilter === 'AVAILABLE' && item.availabilityStatus !== 'AVAILABLE') return false;
      if (catalogFilter === 'UNAVAILABLE' && item.availabilityStatus === 'AVAILABLE') return false;
      if (catalogFilter === 'DRAFT' && item.status !== 'DRAFT') return false;
      if (!q) return true;
      const bizName = ownedBusinesses.find((b) => b.id === item.businessId)?.businessName || '';
      return (
        item.title.toLowerCase().includes(q) ||
        item.listingType.toLowerCase().includes(q) ||
        bizName.toLowerCase().includes(q)
      );
    });
  }, [portalListings, catalogSearch, catalogFilter, ownedBusinesses]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const isPending = o.orderStatus === 'REQUESTED' || o.orderStatus === 'PENDING';
      const isDone =
        o.orderStatus === 'COMPLETED' || o.orderStatus === 'REJECTED' || o.orderStatus === 'CANCELLED';
      if (orderFilter === 'PENDING_ACTION' && !isPending) return false;
      if (orderFilter === 'IN_PROGRESS' && (isPending || isDone)) return false;
      if (orderFilter === 'COMPLETED' && !isDone) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.deliveryAddress || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderFilter]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (bookingFilter === 'PENDING') return b.bookingStatus === 'PENDING' || b.bookingStatus === 'QUOTED';
      if (bookingFilter === 'ACTIVE') return b.bookingStatus === 'CONFIRMED' || b.bookingStatus === 'IN_PROGRESS';
      if (bookingFilter === 'COMPLETED') return b.bookingStatus === 'COMPLETED' || b.bookingStatus === 'CANCELLED';
      return true;
    });
  }, [bookings, bookingFilter]);

  const filteredThreads = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter((th) => {
      return (
        (th.otherPartyName || '').toLowerCase().includes(q) ||
        (th.orderNumber || '').toLowerCase().includes(q) ||
        (th.bookingReference || '').toLowerCase().includes(q) ||
        (th.listingTitle || '').toLowerCase().includes(q) ||
        (th.lastMessage?.body || '').toLowerCase().includes(q)
      );
    });
  }, [threads, threadSearch]);

  const filteredTransactions = useMemo(() => {
    const q = payoutSearch.trim().toLowerCase();
    if (!q) return paymentTransactions;
    return paymentTransactions.filter(
      (ptx) =>
        ptx.txRef.toLowerCase().includes(q) ||
        ptx.referenceCode.toLowerCase().includes(q) ||
        ptx.gateway.toLowerCase().includes(q)
    );
  }, [paymentTransactions, payoutSearch]);

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-xl border border-[#172B3A]/10 bg-white p-8 sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#176B52]/10 text-[#176B52]">
            <Briefcase className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-[#172B3A]">
            {copy.unauthTitle}
          </h1>
          <p className="mt-2 text-sm text-[#172B3A]/70">
            {copy.unauthDesc}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {onSwitchToDiscover && (
              <button
                type="button"
                onClick={onSwitchToDiscover}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#172B3A]/20 bg-[#F4F6F5] px-4 py-2.5 text-xs font-semibold text-[#172B3A] hover:bg-white"
              >
                <Compass className="h-4 w-4 text-[#176B52]" />
                {t.viewAsDiscoverer}
              </button>
            )}
            <button
              type="button"
              onClick={() => openAuthModal('signin')}
              className="min-h-[42px] rounded-lg border border-[#172B3A]/20 bg-white px-5 py-2.5 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5]"
            >
              {copy.signIn}
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="min-h-[42px] rounded-lg bg-[#176B52] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#125641]"
            >
              {copy.signUpProvider}
            </button>
          </div>
        </div>
      </div>
    );
  }

  type NavItem = {
    id: BusinessPortalTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
    highlightCount?: boolean;
  };

  const navGroups: Array<{ heading: string; items: NavItem[] }> = [
    {
      heading: t.sectionStorefront,
      items: [
        { id: 'CATALOG', label: t.tabCatalog, icon: Package, count: portalListings.length },
        {
          id: 'ORDERS',
          label: t.tabOrders,
          icon: ShoppingBag,
          count: orders.length,
          highlightCount: pendingOrdersCount > 0,
        },
        { id: 'BOOKINGS', label: t.tabBookings, icon: CalendarCheck, count: bookings.length },
        { id: 'MESSAGES', label: t.tabMessages, icon: MessageSquare, count: threads.length },
        { id: 'RECRUITMENT', label: t.tabRecruitment, icon: Users, count: applications.length },
      ],
    },
    {
      heading: t.sectionFinance,
      items: [
        {
          id: 'PAYOUTS',
          label: t.tabPayouts,
          icon: Wallet,
          count: paymentTransactions.length,
        },
        {
          id: 'REGISTER',
          label: t.tabRegister,
          icon: Building2,
          count: ownedBusinesses.length,
        },
      ],
    },
    {
      heading: t.sectionTrust,
      items: [
        ...(!isKycVerified
          ? [{ id: 'PROVIDER_KYC' as BusinessPortalTab, label: t.tabKyc, icon: ShieldCheck }]
          : []),
        { id: 'PEER_VOUCH', label: t.tabPeerVouch, icon: QrCode },
        ...(canApproveProviders
          ? [
              {
                id: 'APPROVALS' as BusinessPortalTab,
                label: t.tabApprovals,
                icon: UserCheck,
                count: approvalsQueue.length > 0 ? approvalsQueue.length : undefined,
              },
            ]
          : []),
      ],
    },
  ];

  const activeMeta = SECTION_META_I18N[language][tab] || SECTION_META_I18N[language].CATALOG;
  const kycStatusLabel = providerReg?.status || dbUser?.providerVerificationStatus || 'UNREGISTERED';

  const selectTab = (next: BusinessPortalTab) => {
    setTab(next);
    setMobileSidebarOpen(false);
  };

  const renderSidebarBody = () => (
    <div className="flex h-full flex-col bg-white">
      {/* Two-Option Workspace Switcher */}
      <div className="border-b border-[#172B3A]/10 p-4">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#172B3A]/50">
          {copy.workspaceMode}
        </p>
        <div className="grid grid-cols-1 gap-1.5 rounded-lg border border-[#172B3A]/10 bg-[#F4F6F5] p-1">
          <button
            type="button"
            onClick={() => {
              setMobileSidebarOpen(false);
              onSwitchToDiscover?.();
            }}
            className="flex min-h-[38px] items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-semibold text-[#172B3A]/80 transition-colors hover:bg-white hover:text-[#172B3A] whitespace-nowrap"
          >
            <Compass className="h-3.5 w-3.5 shrink-0 text-[#176B52]" />
            <span>{t.viewAsDiscoverer}</span>
          </button>
          <button
            type="button"
            className="flex min-h-[38px] items-center gap-2 rounded-md bg-[#176B52] px-3 py-2 text-left text-xs font-semibold text-white whitespace-nowrap"
          >
            <Briefcase className="h-3.5 w-3.5 shrink-0" />
            <span>{t.viewAsProvider}</span>
          </button>
        </div>
      </div>

      {/* Grouped Navigation */}
      <nav aria-label={t.portalTitle} className="flex-1 space-y-5 overflow-y-auto p-3">
        {navGroups.map((group) => (
          <div key={group.heading} className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#172B3A]/45">
              {group.heading}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#176B52] font-semibold text-white'
                      : 'font-medium text-[#172B3A]/80 hover:bg-[#F4F6F5] hover:text-[#172B3A]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-white' : 'text-[#172B3A]/55'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active
                          ? 'text-white/90'
                          : item.highlightCount
                            ? 'font-bold text-amber-700'
                            : 'text-[#172B3A]/50'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Sidebar Footer: Live Provider Status & GPS Broadcast */}
      <div className="border-t border-[#172B3A]/10 bg-[#F4F6F5]/75 p-4 space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-[#172B3A]/70">{copy.verificationLabel}</span>
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusToneClass(
              kycStatusLabel
            )}`}
          >
            {translateStatus(kycStatusLabel, language)}
          </span>
        </div>

        {providerReg && (
          <div className="space-y-0.5 font-mono text-[11px] text-[#172B3A]/70 tabular-nums">
            <p className="flex items-center gap-1.5 font-sans text-[11px] font-medium text-[#172B3A]/80">
              <Radio className="h-3.5 w-3.5 shrink-0 text-[#176B52]" />
              {copy.livePin}
            </p>
            <p>
              {Number(providerReg.latitude).toFixed(5)}, {Number(providerReg.longitude).toFixed(5)}
            </p>
            <p className="text-[10px] text-[#172B3A]/55">
              {copy.updatedAt} {new Date(providerReg.lastLocationUpdatedAt).toLocaleTimeString()}
            </p>
          </div>
        )}

        <button
          type="button"
          disabled={pingingLocation}
          onClick={handleBroadcastLiveLocation}
          className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#176B52] hover:bg-emerald-50/70 disabled:opacity-50 whitespace-nowrap"
        >
          <Navigation className="h-3.5 w-3.5 shrink-0" />
          <span>{pingingLocation ? copy.syncingGps : t.broadcastGps}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[calc(100vh-65px)] flex-col bg-[#F4F6F5] lg:flex-row">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#172B3A]/10 lg:bg-white">
        {renderSidebarBody()}
      </aside>

      {/* Mobile Drawer Backdrop & Slide-Over Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#172B3A]/55"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#172B3A]/10 px-4 py-3">
              <span className="font-display text-sm font-bold text-[#172B3A]">
                {copy.portalMenu}
              </span>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#172B3A]/70 hover:bg-[#F4F6F5]"
                aria-label={copy.closeMenuAria}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">{renderSidebarBody()}</div>
          </aside>
        </div>
      )}

      {/* Right Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Dual-View Switcher + Sidebar Toggle Bar */}
        <div className="border-b border-[#172B3A]/10 bg-white px-4 py-3 space-y-2.5 lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 py-1.5 text-xs font-semibold text-[#172B3A] whitespace-nowrap shrink-0"
            >
              <Menu className="h-4 w-4 text-[#176B52]" />
              <span>{copy.portalMenu}</span>
            </button>
            <button
              type="button"
              disabled={pingingLocation}
              onClick={handleBroadcastLiveLocation}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#176B52] whitespace-nowrap shrink-0"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>{pingingLocation ? copy.syncingGps : t.broadcastGps}</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#172B3A]/10 bg-[#F4F6F5] p-1">
            <button
              type="button"
              onClick={() => onSwitchToDiscover?.()}
              className="flex min-h-[34px] items-center justify-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold text-[#172B3A]/80 hover:bg-white"
            >
              <Compass className="h-3.5 w-3.5 text-[#176B52]" />
              <span>{copy.discovererShort}</span>
            </button>
            <button
              type="button"
              className="flex min-h-[34px] items-center justify-center gap-1.5 rounded-md bg-[#176B52] px-2 py-1 text-[11px] font-semibold text-white"
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>{copy.providerShort}</span>
            </button>
          </div>
        </div>

        {/* Workspace Top Header */}
        <header className="border-b border-[#172B3A]/10 bg-white px-4 py-4 sm:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#172B3A]/55">
                {t.portalTitle} / {activeMeta.group} /{' '}
                <span className="font-semibold text-[#176B52]">{activeMeta.title}</span>
              </p>
              <h1 className="mt-0.5 font-display text-xl font-bold tracking-tight text-[#172B3A] sm:text-2xl">
                {activeMeta.title}
              </h1>
              <p className="mt-0.5 text-xs text-[#172B3A]/65">{activeMeta.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={refreshing}
                onClick={() => {
                  loadPortalData();
                  onRefreshCatalog();
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#172B3A]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#172B3A]/70 ${refreshing ? 'animate-spin' : ''}`}
                />
                <span>{refreshing ? copy.refreshing : tc.refresh}</span>
              </button>

              {tab === 'CATALOG' ? (
                <button
                  type="button"
                  onClick={() => setCatalogComposerOpen((v) => !v)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                    catalogComposerOpen
                      ? 'border border-[#172B3A]/20 bg-[#F4F6F5] text-[#172B3A]'
                      : 'bg-[#176B52] text-white hover:bg-[#125641]'
                  }`}
                >
                  {catalogComposerOpen ? (
                    <>
                      <X className="h-3.5 w-3.5" />
                      <span>{t.closeComposer}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t.newListingBtn}</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setTab('CATALOG');
                    setCatalogComposerOpen(true);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#176B52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#125641] whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.newListingShort}</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Architectural 4-Column Metric Strip */}
        <section
          aria-label={t.portalTitle}
          className="grid grid-cols-2 border-b border-[#172B3A]/10 bg-white xl:grid-cols-4 divide-y xl:divide-y-0 xl:divide-x divide-[#172B3A]/10"
        >
          <div className="px-3.5 py-3 sm:px-8">
            <p className="text-[11px] font-medium text-[#172B3A]/60">{copy.myBusinesses}</p>
            <p className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums text-[#172B3A]">
              {ownedBusinesses.length}
            </p>
          </div>
          <div className="px-3.5 py-3 sm:px-8">
            <p className="text-[11px] font-medium text-[#172B3A]/60">{copy.publishedListings}</p>
            <p className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums text-[#172B3A]">
              {portalListings.length}
              <span className="ml-1.5 font-sans text-[11px] font-medium text-[#176B52]">
                · {availableListingsCount} {copy.activeWord}
              </span>
            </p>
          </div>
          <div className="px-3.5 py-3 sm:px-8">
            <p className="text-[11px] font-medium text-[#172B3A]/60">{copy.grossVolume}</p>
            <p className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums text-[#172B3A]">
              {formatEtb(totalGross)}
            </p>
          </div>
          <div className="px-3.5 py-3 sm:px-8">
            <p className="text-[11px] font-medium text-[#172B3A]/60">{copy.netSettlement}</p>
            <p className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums text-[#176B52]">
              {formatEtb(totalNet)}
            </p>
          </div>
        </section>

        {/* Main Workspace Body */}
        <div className="flex-1 space-y-6 p-3.5 sm:p-8">
          {portalLoading && ownedBusinesses.length === 0 && (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#172B3A]/10 bg-white px-4 py-3 text-xs text-[#172B3A]/75">
              <Loader2 className="h-4 w-4 animate-spin text-[#176B52]" />
              <span>{copy.loadingBody}</span>
            </div>
          )}
          {tab === 'PROVIDER_KYC' && (
            <ProviderOnboardingWizard
              categories={categories}
              requirements={portalReqs}
              existingRegistration={providerReg}
              governance={governance}
              knownLocations={knownLocations}
              language={language}
              onSuccess={async () => {
                await refreshProfile();
                await loadPortalData();
                onRefreshCatalog();
              }}
              onNotify={onNotify}
            />
          )}

          {tab === 'PEER_VOUCH' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 rounded-xl border border-[#172B3A]/10 bg-white p-5 sm:p-6 lg:col-span-6">
                <div className="border-b border-[#172B3A]/10 pb-3">
                  <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#172B3A]">
                    <QrCode className="h-5 w-5 text-[#176B52]" />
                    {copy.vouchHeading}
                  </h2>
                  <p className="mt-1 text-xs text-[#172B3A]/65">
                    {copy.vouchTenurePrefix}{' '}
                    <strong>{governance.minAccountAgeDays}</strong>{' '}
                    {copy.vouchTenureSuffix}
                  </p>
                </div>

                {voucherEligibility && (
                  <div
                    className={`rounded-lg border p-3.5 text-xs space-y-1 ${
                      voucherEligibility.eligible
                        ? 'border-[#176B52]/30 bg-emerald-50/70 text-[#172B3A]'
                        : 'border-amber-200 bg-amber-50 text-amber-950'
                    }`}
                  >
                    <p className="flex items-center gap-1.5 font-semibold">
                      <Clock className="h-3.5 w-3.5 text-[#176B52]" />
                      {voucherEligibility.eligible
                        ? voucherEligibility.exceptional
                          ? copy.eligibleEarly
                          : copy.eligibleTenure(
                              voucherEligibility.accountAgeDays,
                              governance.minAccountAgeDays
                            )
                        : copy.notEligible}
                    </p>
                    {voucherEligibility.reason && (
                      <p className="text-[11px] opacity-85">{voucherEligibility.reason}</p>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={handleToggleQrScanner}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#176B52] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#125641]"
                  >
                    <Camera className="h-4 w-4" />
                    {scanningCamera ? copy.stopQrCamera : copy.startQrCamera}
                  </button>

                  {scanningCamera && (
                    <div
                      id="ny-qr-reader"
                      className="overflow-hidden rounded-lg border border-[#172B3A]/15 bg-[#172B3A]"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-[#172B3A]/10 bg-white p-5 sm:p-6 lg:col-span-6">
                <div className="border-b border-[#172B3A]/10 pb-3">
                  <h3 className="font-display text-base font-bold text-[#172B3A]">
                    {copy.pasteQrHeading}
                  </h3>
                  <p className="mt-1 text-xs text-[#172B3A]/65">
                    {copy.pasteQrDesc}
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSubmitQrToken(qrInputToken);
                  }}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    required
                    value={qrInputToken}
                    onChange={(e) => setQrInputToken(e.target.value)}
                    placeholder={copy.pasteQrPlaceholder}
                    className="h-11 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 font-mono text-xs"
                  />
                  <button
                    type="submit"
                    disabled={vouchSubmitting}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#172B3A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#172B3A]/90 disabled:opacity-50"
                  >
                    {vouchSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {vouchSubmitting ? copy.verifyingQr : copy.authForwardBtn}
                  </button>
                </form>

                {vouchError && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{vouchError}</span>
                  </div>
                )}

                {vouchResult && (
                  <div className="flex items-start gap-2 rounded-lg border border-[#176B52]/30 bg-emerald-50 p-4 text-xs text-[#172B3A]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#176B52]" />
                    <div>
                      <p className="font-bold text-[#176B52]">{copy.vouchRecorded}</p>
                      <p className="mt-1">
                        <strong>{vouchResult.fullName}</strong> ·{' '}
                        <span className="font-mono font-bold">
                          {translateStatus(vouchResult.status, language)}
                        </span>{' '}
                        ({vouchResult.vouchedByName})
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'APPROVALS' && canApproveProviders && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#172B3A]/10 bg-white p-4 text-xs">
                <div>
                  <h2 className="font-display text-base font-bold text-[#172B3A]">
                    {copy.approvalsHeading(approvalsQueue.length)}
                  </h2>
                  <p className="text-[#172B3A]/65">
                    {copy.approvalsDesc}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loadingApprovals}
                  onClick={loadApprovalsQueue}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#172B3A]/15 px-3 py-1.5 font-semibold text-[#172B3A] hover:bg-[#F4F6F5] disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingApprovals ? 'animate-spin' : ''}`} />
                  {loadingApprovals ? copy.refreshing : copy.refreshQueue}
                </button>
              </div>

              {loadingApprovals ? (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-[#172B3A]/10 bg-white p-10 text-xs text-[#172B3A]/65">
                  <Loader2 className="h-4 w-4 animate-spin text-[#176B52]" />
                  <span>{copy.loadingApprovals}</span>
                </div>
              ) : approvalsQueue.length === 0 ? (
                <div className="rounded-xl border border-[#172B3A]/10 bg-white p-10 text-center text-xs text-[#172B3A]/60">
                  {copy.noApprovals}
                </div>
              ) : (
                approvalsQueue.map((reg) => {
                  const cat = categories.find((c) => c.id === reg.serviceCategoryId);
                  return (
                    <div
                      key={reg.id}
                      className="space-y-4 rounded-xl border border-[#172B3A]/10 bg-white p-4 sm:p-5 text-xs"
                    >
                      <div className="flex flex-col gap-4 border-b border-[#172B3A]/10 pb-4 md:flex-row md:items-start md:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-base font-bold text-[#172B3A]">
                              {reg.fullName}
                            </span>
                            <span className="font-semibold text-[#176B52]">
                              · {getCategoryLabel(cat, language, copy.categoryFallback(reg.serviceCategoryId))}
                            </span>
                            <span
                              className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${statusToneClass(
                                reg.status
                              )}`}
                            >
                              {translateStatus(reg.status, language)}
                            </span>
                          </div>
                          <p className="font-mono text-[#172B3A]/75 tabular-nums break-words">
                            {copy.faydaLabel}: {reg.faydaIdNumber} · {copy.phoneLabel}: {reg.phoneNumber} ·{' '}
                            {copy.aliveLabel}: {reg.livenessScore}%
                          </p>
                          <p className="flex items-center gap-1 text-[#172B3A]/70">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#176B52]" />
                            <span className="break-words">
                              {reg.subCity}, {reg.landmark} ({Number(reg.latitude).toFixed(4)},{' '}
                              {Number(reg.longitude).toFixed(4)})
                            </span>
                          </p>
                          {reg.vouchedByName && (
                            <p className="font-medium text-[#176B52] break-words">
                              ✓ {copy.vouchedViaQrBy} {reg.vouchedByName} ({reg.vouchedByEmail})
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={approvalNotes[reg.id] || ''}
                            onChange={(e) =>
                              setApprovalNotes((prev) => ({ ...prev, [reg.id]: e.target.value }))
                            }
                            placeholder={
                              reg.status === 'VERIFIED'
                                ? copy.revokeNotePh
                                : copy.approveNotePh
                            }
                            className="h-9 min-w-0 flex-1 sm:flex-none rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                          />
                          {reg.status === 'VERIFIED' ? (
                            <button
                              type="button"
                              disabled={busyKey?.startsWith(`reg-${reg.id}-`)}
                              onClick={() => handleApproveRejectReg(reg.id, 'REVOKED')}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-1.5 font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 whitespace-nowrap"
                            >
                              {busyKey === `reg-${reg.id}-REVOKED` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ShieldOff className="h-3.5 w-3.5" />
                              )}
                              {copy.revokeBtn}
                            </button>
                          ) : reg.status === 'REJECTED' || reg.status === 'REVOKED' ? (
                            <button
                              type="button"
                              disabled={busyKey?.startsWith(`reg-${reg.id}-`)}
                              onClick={() => handleApproveRejectReg(reg.id, 'VERIFIED')}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#176B52] px-3.5 py-1.5 font-semibold text-white hover:bg-[#125641] disabled:opacity-50 whitespace-nowrap"
                            >
                              {busyKey === `reg-${reg.id}-VERIFIED` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              {copy.reApproveBtn}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={busyKey?.startsWith(`reg-${reg.id}-`)}
                                onClick={() => handleApproveRejectReg(reg.id, 'VERIFIED')}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#176B52] px-3.5 py-1.5 font-semibold text-white hover:bg-[#125641] disabled:opacity-50 whitespace-nowrap"
                              >
                                {busyKey === `reg-${reg.id}-VERIFIED` ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                )}
                                {copy.approveBtn}
                              </button>
                              <button
                                type="button"
                                disabled={busyKey?.startsWith(`reg-${reg.id}-`)}
                                onClick={() => handleApproveRejectReg(reg.id, 'REJECTED')}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 px-3.5 py-1.5 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 whitespace-nowrap"
                              >
                                {busyKey === `reg-${reg.id}-REJECTED` && (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                )}
                                {copy.rejectBtn}
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        {reg.faydaFrontImage && (
                          <img
                            src={reg.faydaFrontImage}
                            alt={copy.faydaIdLabel}
                            onClick={() =>
                              setInspectDocModal({
                                title: `${reg.fullName} — ${copy.faydaIdLabel}`,
                                url: reg.faydaFrontImage!,
                              })
                            }
                            className="h-28 w-full cursor-pointer rounded-lg border border-[#172B3A]/10 object-cover"
                          />
                        )}
                        {reg.profilePhotoImage && (
                          <img
                            src={reg.profilePhotoImage}
                            alt={copy.portraitLabel}
                            onClick={() =>
                              setInspectDocModal({
                                title: `${reg.fullName} — ${copy.portraitLabel}`,
                                url: reg.profilePhotoImage!,
                              })
                            }
                            className="h-28 w-full cursor-pointer rounded-lg border border-[#172B3A]/10 object-cover"
                          />
                        )}
                        {reg.livenessSelfieImage && (
                          <img
                            src={reg.livenessSelfieImage}
                            alt={copy.aliveFrameLabel}
                            onClick={() =>
                              setInspectDocModal({
                                title: `${reg.fullName} — ${copy.aliveFrameLabel}`,
                                url: reg.livenessSelfieImage!,
                              })
                            }
                            className="h-28 w-full cursor-pointer rounded-lg border border-[#176B52]/30 object-cover"
                          />
                        )}
                      </div>

                      {(reg.documents || []).length > 0 && (
                        <div className="grid gap-2 sm:grid-cols-3">
                          {(reg.documents || []).map((doc) => (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={() =>
                                setInspectDocModal({ title: doc.documentName, url: doc.fileDataUrl })
                              }
                              className="flex min-h-[40px] items-center justify-between gap-2 rounded-lg border border-[#172B3A]/10 bg-[#F4F6F5] px-3 py-2 text-left hover:bg-white"
                            >
                              <span className="truncate font-semibold text-[#172B3A]">
                                {doc.documentName}
                              </span>
                              <FileText className="h-3.5 w-3.5 shrink-0 text-[#176B52]" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'CATALOG' && (
            <div className="space-y-6">
              {catalogComposerOpen && (
                <form
                  onSubmit={handlePublishListing}
                  className="space-y-4 rounded-xl border border-[#172B3A]/10 bg-white p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#172B3A]/10 pb-3">
                    <div>
                      <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#172B3A]">
                        <Plus className="h-4 w-4 text-[#176B52]" />
                        {copy.publishEngineTitle}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#172B3A]/60">
                        {copy.publishEngineDesc}
                      </p>
                    </div>
                    {portalListings.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCatalogComposerOpen(false)}
                        className="rounded-lg border border-[#172B3A]/15 px-3 py-1.5 text-xs font-semibold text-[#172B3A]/75 hover:bg-[#F4F6F5]"
                      >
                        {copy.collapseForm}
                      </button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.businessProfileLabel}
                      </label>
                      <select
                        value={selectedBizId}
                        onChange={(e) => {
                          const nextId = parseEntityId(e.target.value) as number;
                          setSelectedBizId(nextId);
                          const picked = ownedBusinesses.find((b) => b.id === nextId);
                          if (picked) {
                            setListingCategoryId(picked.categoryId);
                            const cat = categories.find((c) => c.id === picked.categoryId);
                            if (cat?.defaultListingType) {
                              setListingType(cat.defaultListingType);
                            }
                          }
                        }}
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-medium"
                      >
                        {ownedBusinesses.length === 0 ? (
                          <option value={0}>
                            {copy.noBizOption}
                          </option>
                        ) : (
                          ownedBusinesses.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.businessName} ({translateStatus(b.verificationStatus, language)})
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.serviceNameLabel}
                      </label>
                      <select
                        value={listingCategoryId}
                        onChange={(e) => {
                          const nextCatId = parseEntityId(e.target.value) as number;
                          setListingCategoryId(nextCatId);
                          const pickedCat = categories.find((c) => c.id === nextCatId);
                          if (pickedCat) {
                            setListingType(
                              pickedCat.defaultListingType || pickedCat.categoryType || 'SERVICE'
                            );
                          }
                        }}
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-medium"
                      >
                        {(activeCategories.length > 0 ? activeCategories : categories).map((c) => (
                          <option key={c.id} value={c.id}>
                            {getCategoryLabel(c, language)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.workflowModeLabel}
                      </label>
                      <select
                        value={listingType}
                        onChange={(e) => setListingType(e.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs"
                      >
                        {Array.from(
                          new Set([
                            ...activeCategories.map((c) => c.defaultListingType || c.categoryType),
                            'PRODUCT',
                            'FOOD',
                            'SERVICE',
                            'RENTAL',
                            'JOB',
                            'HEALTHCARE',
                            'EDUCATION',
                            'TRANSPORT',
                          ])
                        )
                          .filter(Boolean)
                          .map((mode) => (
                            <option key={mode} value={mode}>
                              {(TRANSLATIONS[language].listingVisual.types as Record<string, string>)[mode] || mode}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {isWorkforceMode ? copy.engagementTypeLabel : copy.pricingModelLabel}
                      </label>
                      <select
                        value={pricingModel}
                        onChange={(e) => {
                          const nextModel = e.target.value;
                          setPricingModel(nextModel);
                          if (nextModel === 'ONE_TIME_CONTRACT') setPricingUnit('contract');
                          else if (nextModel === 'FULL_TIME') setPricingUnit('month');
                          else if (nextModel === 'PER_HOUR') setPricingUnit('hour');
                          else if (nextModel === 'PER_DAY') setPricingUnit('day');
                          else if (nextModel === 'PER_MONTH') setPricingUnit('month');
                          else if (nextModel === 'PER_SESSION') setPricingUnit('session');
                          else if (nextModel === 'PER_UNIT') setPricingUnit('item');
                        }}
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs"
                      >
                        <option value="ONE_TIME_CONTRACT">{formatPricingModelLabel('ONE_TIME_CONTRACT', language)}</option>
                        <option value="FULL_TIME">{formatPricingModelLabel('FULL_TIME', language)}</option>
                        <option value="PER_HOUR">{formatPricingModelLabel('PER_HOUR', language)}</option>
                        <option value="PER_DAY">{formatPricingModelLabel('PER_DAY', language)}</option>
                        <option value="PER_MONTH">{formatPricingModelLabel('PER_MONTH', language)}</option>
                        <option value="PER_SESSION">{formatPricingModelLabel('PER_SESSION', language)}</option>
                        <option value="FIXED">{formatPricingModelLabel('FIXED', language)}</option>
                        <option value="PER_UNIT">{formatPricingModelLabel('PER_UNIT', language)}</option>
                        <option value="CALCULATED">{formatPricingModelLabel('CALCULATED', language)}</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          {copy.listingTitleLabel}
                        </label>
                        <input
                          required
                          type="text"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder={copy.listingTitlePh}
                          className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          {isJobMode
                            ? copy.jobDescLabel
                            : isWorkforceMode
                              ? copy.workforceDescLabel
                              : copy.productDescLabel}
                        </label>
                        <textarea
                          required
                          rows={3}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder={
                            isJobMode
                              ? copy.jobDescLabel
                              : isWorkforceMode
                                ? copy.workforceDescLabel
                                : copy.productDescLabel
                          }
                          className="mt-1 w-full rounded-lg border border-[#172B3A]/15 px-3 py-2 text-xs"
                        />
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="block text-xs font-medium text-[#172B3A]/75">
                            {copy.basePriceLabel}
                          </label>
                          <input
                            type="number"
                            value={basePrice}
                            onChange={(e) => setBasePrice(e.target.value)}
                            className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#172B3A]/75">
                            {copy.pricingUnitLabel}
                          </label>
                          <input
                            type="text"
                            value={pricingUnit}
                            onChange={(e) => setPricingUnit(e.target.value)}
                            placeholder={copy.pricingUnitPh}
                            className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#172B3A]/75">
                            {copy.discountLabel}
                          </label>
                          <input
                            type="number"
                            value={discountPrice}
                            onChange={(e) => setDiscountPrice(e.target.value)}
                            placeholder={copy.optionalPh}
                            className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-[#172B3A]/75">
                            {copy.calloutFeeLabel}
                          </label>
                          <input
                            type="number"
                            value={calloutFee}
                            onChange={(e) => setCalloutFee(e.target.value)}
                            placeholder={copy.optionalPh}
                            className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#172B3A]/75">
                            {copy.depositLabel}
                          </label>
                          <input
                            type="number"
                            value={depositAmount}
                            onChange={(e) => setDepositAmount(e.target.value)}
                            placeholder={copy.forRentalsPh}
                            className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Adaptive Media Uploader */}
                    <div className="space-y-3 rounded-lg border border-[#172B3A]/10 bg-[#F4F6F5]/70 p-4">
                      {isJobMode && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B3A]">
                              <Building2 className="h-3.5 w-3.5 text-[#176B52]" />
                              {copy.companyLogoRec}
                            </span>
                            <span className="text-[11px] text-[#172B3A]/60">
                              {copy.descLogoEnough}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-white px-3 py-2 text-xs font-semibold text-[#176B52] hover:bg-emerald-50/60">
                              <Upload className="h-3.5 w-3.5" />
                              {copy.uploadLogoBtn}
                              <input
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                onChange={(e) => {
                                  handleUploadCompanyLogo(e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <input
                              type="url"
                              value={companyLogoUrl.startsWith('data:') ? '' : companyLogoUrl}
                              onChange={(e) => setCompanyLogoUrl(e.target.value)}
                              placeholder={copy.pasteLogoPh}
                              className="h-9 min-w-0 w-full sm:w-auto sm:min-w-[180px] flex-1 rounded-lg border border-[#172B3A]/15 bg-white px-3 text-xs"
                            />
                          </div>

                          {companyLogoUrl && (
                            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#172B3A]/10 bg-white p-2.5">
                              <div className="flex items-center gap-2.5">
                                <img
                                  src={companyLogoUrl}
                                  alt={copy.companyLogoAlt}
                                  className="h-12 w-12 rounded border border-[#172B3A]/10 bg-[#F4F6F5] object-contain p-1"
                                />
                                <span className="text-xs font-medium text-[#172B3A]">
                                  {copy.companyLogoAttached}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setCompanyLogoUrl('')}
                                className="rounded p-1 text-[#172B3A]/60 hover:bg-red-50 hover:text-red-600"
                                aria-label={copy.removeLogoAria}
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {isWorkforceMode && (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B3A]">
                              <FileText className="h-3.5 w-3.5 text-[#176B52]" />
                              {copy.workforceMediaHeading}
                            </span>
                            <span className="text-[11px] text-[#172B3A]/60">{copy.photosOptional}</span>
                          </div>

                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <div>
                              <label className="block text-[11px] font-medium text-[#172B3A]/75">
                                {copy.cvLabel}
                              </label>
                              <div className="mt-1 flex items-center gap-2">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-white px-3 py-2 text-xs font-semibold text-[#176B52] hover:bg-emerald-50/60">
                                  <Upload className="h-3.5 w-3.5" />
                                  {cvUrl ? copy.replaceCv : copy.uploadCv}
                                  <input
                                    type="file"
                                    accept=".pdf,image/*"
                                    className="sr-only"
                                    onChange={(e) => {
                                      handleUploadCvFile(e.target.files);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                                {cvUrl && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCvUrl('');
                                      setCvFileName('');
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:underline"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                    {copy.clearBtn}
                                  </button>
                                )}
                              </div>
                              {cvFileName && (
                                <p className="mt-1 truncate text-[11px] font-medium text-[#176B52]">
                                  {copy.attachedPrefix} {cvFileName}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="block text-[11px] font-medium text-[#172B3A]/75">
                                {copy.youtubeIntroLabel}
                              </label>
                              <div className="relative mt-1">
                                <Video className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#172B3A]/45" />
                                <input
                                  type="url"
                                  value={introVideoUrl}
                                  onChange={(e) => setIntroVideoUrl(e.target.value)}
                                  placeholder="https://youtube.com/watch?v=..."
                                  className="h-9 w-full rounded-lg border border-[#172B3A]/15 bg-white pl-8 pr-3 text-xs"
                                />
                              </div>
                              {introVideoUrl.trim() && (
                                <p
                                  className={`mt-1 text-[11px] font-medium ${
                                    extractYouTubeVideoId(introVideoUrl)
                                      ? 'text-[#176B52]'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {extractYouTubeVideoId(introVideoUrl)
                                    ? copy.youtubeValid
                                    : copy.youtubeInvalid}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {(isProductMode || isWorkforceMode) && (
                        <div
                          className={
                            isWorkforceMode
                              ? 'space-y-2.5 border-t border-[#172B3A]/10 pt-3'
                              : 'space-y-2.5'
                          }
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B3A]">
                              <ImagePlus className="h-3.5 w-3.5 text-[#176B52]" />
                              {isWorkforceMode
                                ? copy.optionalSamplePhotos
                                : copy.productImagesMax}
                            </span>
                            <span className="font-mono text-[11px] font-semibold tabular-nums text-[#176B52]">
                              {productImages.length}/{MAX_PRODUCT_IMAGES}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <label
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                                productImages.length >= MAX_PRODUCT_IMAGES || mediaBusy
                                  ? 'cursor-not-allowed border-[#172B3A]/15 bg-white/60 text-[#172B3A]/40'
                                  : 'cursor-pointer border-[#176B52]/30 bg-white text-[#176B52] hover:bg-emerald-50/60'
                              }`}
                            >
                              <Upload className="h-3.5 w-3.5" />
                              {mediaBusy ? copy.processingText : copy.addPhotosBtn}
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                disabled={productImages.length >= MAX_PRODUCT_IMAGES || mediaBusy}
                                className="sr-only"
                                onChange={(e) => {
                                  handleUploadProductImages(e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>

                            <div className="flex min-w-0 w-full sm:w-auto sm:min-w-[200px] flex-1 items-center gap-1.5">
                              <input
                                type="url"
                                value={imageUrlInput}
                                onChange={(e) => setImageUrlInput(e.target.value)}
                                disabled={productImages.length >= MAX_PRODUCT_IMAGES}
                                placeholder={copy.pasteImgUrlPh}
                                className="h-9 min-w-0 flex-1 rounded-lg border border-[#172B3A]/15 bg-white px-2.5 text-xs disabled:opacity-50"
                              />
                              <button
                                type="button"
                                onClick={handleAddProductImageUrl}
                                disabled={
                                  productImages.length >= MAX_PRODUCT_IMAGES || !imageUrlInput.trim()
                                }
                                className="h-9 shrink-0 rounded-lg border border-[#172B3A]/15 bg-white px-2.5 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5] disabled:opacity-45"
                              >
                                {copy.addBtn}
                              </button>
                            </div>
                          </div>

                          {productImages.length > 0 && (
                            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
                              {productImages.map((src, idx) => (
                                <div
                                  key={`${src.slice(0, 32)}-${idx}`}
                                  className="relative h-16 overflow-hidden rounded-lg border border-[#172B3A]/15 bg-white"
                                >
                                  <img
                                    src={src}
                                    alt={copy.productUploadAlt(idx + 1)}
                                    className="h-full w-full object-cover"
                                  />
                                  <span className="absolute bottom-1 left-1 rounded bg-[#172B3A]/75 px-1 font-mono text-[10px] font-semibold text-white">
                                    {idx + 1}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setProductImages((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    aria-label={copy.removeImgAria(idx + 1)}
                                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#172B3A]/80 text-white hover:bg-red-600"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {isProductMode && (listingType === 'PRODUCT' || listingType === 'FOOD') && (
                    <div className="space-y-3 rounded-lg border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-4 text-xs">
                      <p className="font-bold text-[#172B3A]">
                        {copy.deliveryTaxReturnHeading}
                      </p>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <label className="block text-[11px] font-medium text-[#172B3A]/75">
                            {copy.deliverySupportLabel}
                          </label>
                          <select
                            value={deliveryAvailable ? 'WITH_DELIVERY' : 'PICKUP_ONLY'}
                            onChange={(e) => setDeliveryAvailable(e.target.value === 'WITH_DELIVERY')}
                            className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 bg-white px-2.5 text-xs"
                          >
                            <option value="WITH_DELIVERY">{copy.withDeliveryOpt}</option>
                            <option value="PICKUP_ONLY">{copy.withoutDeliveryOpt}</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#172B3A]/75">
                            {copy.orderAcceptanceLabel}
                          </label>
                          {listingType === 'FOOD' ? (
                            <p className="mt-2 text-[11px] font-medium text-amber-800">
                              {copy.foodOrderRequestNote}
                            </p>
                          ) : (
                            <select
                              value={immediateAcceptance ? 'IMMEDIATE' : 'REQUEST'}
                              onChange={(e) =>
                                setImmediateAcceptance(e.target.value === 'IMMEDIATE')
                              }
                              className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 bg-white px-2.5 text-xs"
                            >
                              <option value="IMMEDIATE">{copy.immediateAcceptanceOpt}</option>
                              <option value="REQUEST">{copy.orderRequestOpt}</option>
                            </select>
                          )}
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#172B3A]/75">
                            {copy.approxReadyMin}
                          </label>
                          <input
                            type="number"
                            min={5}
                            value={estimatedReadyMinutes}
                            onChange={(e) => setEstimatedReadyMinutes(e.target.value)}
                            className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 bg-white px-2.5 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#172B3A]/75">
                            {copy.approxDeliveryMin}
                          </label>
                          <input
                            type="number"
                            min={5}
                            disabled={!deliveryAvailable}
                            value={estimatedDeliveryMinutes}
                            onChange={(e) => setEstimatedDeliveryMinutes(e.target.value)}
                            className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 bg-white px-2.5 font-mono text-xs disabled:bg-slate-100"
                          />
                        </div>
                      </div>

                      {deliveryAvailable && (
                        <div className="rounded-lg border border-[#176B52]/20 bg-white p-3">
                          <label className="block text-[11px] font-semibold text-[#172B3A]">
                            {copy.providerFreeRadiusLabel}
                          </label>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] text-[#172B3A]/70">0 km →</span>
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={freeDeliveryMaxKm}
                              onChange={(e) => setFreeDeliveryMaxKm(e.target.value)}
                              placeholder="0"
                              className="h-9 w-24 rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5]/40 px-2.5 font-mono text-xs"
                            />
                            <span className="font-mono text-[11px] text-[#172B3A]/70">km</span>
                            <span className="text-[11px] text-[#172B3A]/65">
                              {Number(freeDeliveryMaxKm) > 0
                                ? copy.freeKmHint(Number(freeDeliveryMaxKm))
                                : copy.stdDeliveryHint}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                        <p className="text-[11px] font-bold text-[#172B3A]">
                          {copy.taxRespHeading}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <label
                            className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 transition-colors ${
                              taxResponsibility === 'SELLER'
                                ? 'border-[#176B52] bg-emerald-50/70'
                                : 'border-[#172B3A]/15 bg-white hover:border-[#172B3A]/30'
                            }`}
                          >
                            <input
                              type="radio"
                              name="publishTaxResponsibility"
                              checked={taxResponsibility === 'SELLER'}
                              onChange={() => {
                                setTaxResponsibility('SELLER');
                                setTaxConfirmed(false);
                              }}
                              className="mt-0.5 accent-[#176B52]"
                            />
                            <div>
                              <p className="text-[11px] font-bold text-[#172B3A]">
                                {copy.taxSellerTitle}
                              </p>
                              <p className="text-[10px] text-[#172B3A]/70">
                                {copy.taxSellerDesc}
                              </p>
                            </div>
                          </label>
                          <label
                            className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 transition-colors ${
                              taxResponsibility === 'BUYER'
                                ? 'border-[#176B52] bg-emerald-50/70'
                                : 'border-[#172B3A]/15 bg-white hover:border-[#172B3A]/30'
                            }`}
                          >
                            <input
                              type="radio"
                              name="publishTaxResponsibility"
                              checked={taxResponsibility === 'BUYER'}
                              onChange={() => {
                                setTaxResponsibility('BUYER');
                                setTaxConfirmed(false);
                              }}
                              className="mt-0.5 accent-[#176B52]"
                            />
                            <div>
                              <p className="text-[11px] font-bold text-[#172B3A]">
                                {copy.taxBuyerTitle}
                              </p>
                              <p className="text-[10px] text-[#172B3A]/70">
                                {copy.taxBuyerDesc}
                              </p>
                            </div>
                          </label>
                        </div>
                        <label className="flex cursor-pointer items-start gap-2 pt-1 text-[11px] font-semibold text-[#172B3A]">
                          <input
                            type="checkbox"
                            checked={taxConfirmed}
                            disabled={!taxResponsibility}
                            onChange={(e) => setTaxConfirmed(e.target.checked)}
                            className="mt-0.5 h-3.5 w-3.5 accent-[#176B52]"
                          />
                          <span>
                            {taxResponsibility === 'SELLER'
                              ? copy.taxConfirmSeller
                              : taxResponsibility === 'BUYER'
                                ? copy.taxConfirmBuyer
                                : copy.taxConfirmPrompt}
                          </span>
                        </label>
                      </div>

                      <div className="space-y-2 border-t border-[#172B3A]/10 pt-2">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-medium text-[#172B3A]/75">
                              {copy.returnPolicyLabel}
                            </label>
                            <select
                              value={returnable ? 'RETURNABLE' : 'NON_RETURNABLE'}
                              onChange={(e) => setReturnable(e.target.value === 'RETURNABLE')}
                              className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 bg-white px-2.5 text-xs"
                            >
                              <option value="RETURNABLE">{copy.canReturnOpt}</option>
                              <option value="NON_RETURNABLE">
                                {copy.noReturnOpt}
                              </option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[#172B3A]/75">
                              {copy.returnNoteLabel}
                            </label>
                            <input
                              type="text"
                              value={returnPolicyNote}
                              onChange={(e) => setReturnPolicyNote(e.target.value)}
                              placeholder={copy.returnNotePh}
                              className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 bg-white px-2.5 text-xs"
                            />
                          </div>
                        </div>

                        {returnable && (
                          <div className="grid gap-2 sm:grid-cols-3">
                            <div>
                              <label className="block text-[10px] font-medium text-[#172B3A]/70">
                                {copy.windowDaysLabel}
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={returnWindowDays}
                                onChange={(e) => setReturnWindowDays(e.target.value)}
                                className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 bg-white px-2 font-mono text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-medium text-[#172B3A]/70">
                                {copy.buyerLossPctLabel}
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={returnLossPercent}
                                onChange={(e) => setReturnLossPercent(e.target.value)}
                                className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 bg-white px-2 font-mono text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-medium text-[#172B3A]/70">
                                {copy.fixedLossEtbLabel}
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={returnLossFixedEtb}
                                onChange={(e) => setReturnLossFixedEtb(e.target.value)}
                                className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 bg-white px-2 font-mono text-xs"
                              />
                            </div>
                          </div>
                        )}

                        <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-medium text-[#172B3A]">
                          <input
                            type="checkbox"
                            checked={!returnable || deliveryFeeNonRefundableOnReturn}
                            disabled={!returnable}
                            onChange={(e) => setDeliveryFeeNonRefundableOnReturn(e.target.checked)}
                            className="h-3.5 w-3.5 accent-[#176B52]"
                          />
                          {copy.buyerLosesDelivFee}
                        </label>

                        {(() => {
                          const sampleItem = Number(discountPrice || basePrice) || 0;
                          const freeKm = deliveryAvailable
                            ? Math.max(0, Number(freeDeliveryMaxKm) || 0)
                            : 0;
                          const sampleDeliv = deliveryAvailable && freeKm === 0 ? 120 : 0;
                          const loss = calculateReturnLoss(sampleItem, sampleDeliv, {
                            returnable,
                            returnLossPercent: Number(returnLossPercent) || 0,
                            returnLossFixedEtb: Number(returnLossFixedEtb) || 0,
                            deliveryFeeNonRefundableOnReturn:
                              !returnable || deliveryFeeNonRefundableOnReturn,
                          });
                          return (
                            <p className="rounded border border-[#172B3A]/10 bg-white px-2.5 py-1.5 font-mono text-[11px] tabular-nums text-[#172B3A]/80">
                              {copy.sampleLossText(
                                formatEtb(sampleItem),
                                freeKm,
                                formatEtb(sampleDeliv),
                                formatEtb(loss.totalLossEtb),
                                formatEtb(loss.refundEtb)
                              )}
                            </p>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {validationError && (
                    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{validationError}</span>
                    </div>
                  )}

                  {validationSuccess && (
                    <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-[#176B52]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{validationSuccess}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#172B3A]/10 pt-3">
                    <div className="flex items-center gap-4 text-xs">
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="radio"
                          checked={publishStatus === 'ACTIVE'}
                          onChange={() => setPublishStatus('ACTIVE')}
                          className="accent-[#176B52]"
                        />
                        {copy.publishActiveOpt}
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="radio"
                          checked={publishStatus === 'DRAFT'}
                          onChange={() => setPublishStatus('DRAFT')}
                          className="accent-[#176B52]"
                        />
                        {copy.saveDraftOpt}
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={publishingListing || mediaBusy}
                      className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-5 py-2 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60 whitespace-nowrap"
                    >
                      {publishingListing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {publishingListing
                        ? copy.publishingListingBtn
                        : copy.validatePublishBtn}
                    </button>
                  </div>
                </form>
              )}

              {/* Inventory Search & Filter Toolbar + Catalog Table */}
              <div className="rounded-xl border border-[#172B3A]/10 bg-white">
                <div className="flex flex-col gap-3 border-b border-[#172B3A]/10 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1 max-w-md">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#172B3A]/45" />
                    <input
                      type="search"
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder={copy.searchListingsPh}
                      className="h-9 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] pl-8 pr-3 text-xs focus:border-[#176B52] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['ALL', copy.filterAll],
                        ['AVAILABLE', copy.filterAvailable],
                        ['UNAVAILABLE', copy.filterPaused],
                        ['DRAFT', copy.filterDrafts],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCatalogFilter(key)}
                        className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                          catalogFilter === key
                            ? 'bg-[#176B52] text-white'
                            : 'bg-[#F4F6F5] text-[#172B3A]/75 hover:text-[#172B3A]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mobile Cards */}
                <div className="divide-y divide-[#172B3A]/10 md:hidden">
                  {filteredPortalListings.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#172B3A]/60">
                      <p>
                        {portalListings.length === 0
                          ? copy.noListingsOwned
                          : copy.noListingsMatch}
                      </p>
                      {!catalogComposerOpen && (
                        <button
                          type="button"
                          onClick={() => setCatalogComposerOpen(true)}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-2 font-semibold text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {t.newListingBtn}
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredPortalListings.map((item) => {
                      const biz = ownedBusinesses.find((b) => b.id === item.businessId);
                      return (
                        <div key={item.id} className="space-y-2.5 p-4 text-xs">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <ListingVisual
                                imageUrl={item.imageUrl}
                                imageUrls={item.imageUrls}
                                companyLogoUrl={item.metadata?.companyLogoUrl}
                                introVideoUrl={item.metadata?.introVideoUrl}
                                cvUrl={item.metadata?.cvUrl}
                                title={item.title}
                                listingType={item.listingType}
                                language={language}
                                className="h-11 w-11 shrink-0 rounded-lg"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-[#172B3A]">{item.title}</p>
                                <p className="truncate text-[#172B3A]/60">
                                  {biz?.businessName} · {(TRANSLATIONS[language].listingVisual.types as Record<string, string>)[item.listingType] || item.listingType}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 font-mono font-bold tabular-nums text-[#176B52]">
                              {formatEtb(item.discountPrice || item.basePrice)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[#172B3A]/70">
                              {formatPricingModelLabel(item.pricingModel, language)} /{' '}
                              {item.pricingUnit}
                            </span>
                            <div className="flex items-center gap-2">
                              {onEditListing && (
                                <button
                                  type="button"
                                  onClick={() => onEditListing(item)}
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#176B52]/30 bg-emerald-50 px-3 py-1 font-semibold text-[#176B52] hover:bg-emerald-100"
                                >
                                  <Pencil className="h-3 w-3" />
                                  {tc.edit}
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyKey === `listing-${item.id}`}
                                onClick={() => handleToggleAvailability(item)}
                                className={`inline-flex min-h-[36px] items-center gap-1 rounded-md border px-3 py-1 font-medium disabled:opacity-50 ${statusToneClass(
                                  item.availabilityStatus
                                )}`}
                              >
                                {busyKey === `listing-${item.id}` && (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                )}
                                {item.availabilityStatus === 'AVAILABLE' ? tc.available : tc.unavailable}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                      <tr>
                        <th className="px-4 py-3 font-semibold">{copy.listingTitleLabel}</th>
                        <th className="px-4 py-3 font-semibold">{copy.pricingModelLabel}</th>
                        <th className="px-4 py-3 font-semibold">{copy.basePriceLabel}</th>
                        <th className="px-4 py-3 font-semibold">{copy.verificationLabel}</th>
                        <th className="px-4 py-3 font-semibold text-right">{copy.detailsBtn}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#172B3A]/10">
                      {filteredPortalListings.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-12 text-center text-[#172B3A]/60">
                            <p>
                              {portalListings.length === 0
                                ? copy.noListingsOwned
                                : copy.noListingsMatch}
                            </p>
                            {!catalogComposerOpen && (
                              <button
                                type="button"
                                onClick={() => setCatalogComposerOpen(true)}
                                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-2 font-semibold text-white"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                {t.newListingBtn}
                              </button>
                            )}
                          </td>
                        </tr>
                      ) : (
                        filteredPortalListings.map((item) => {
                          const biz = ownedBusinesses.find((b) => b.id === item.businessId);
                          return (
                            <tr key={item.id} className="hover:bg-[#F4F6F5]/45">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <ListingVisual
                                    imageUrl={item.imageUrl}
                                    imageUrls={item.imageUrls}
                                    companyLogoUrl={item.metadata?.companyLogoUrl}
                                    introVideoUrl={item.metadata?.introVideoUrl}
                                    cvUrl={item.metadata?.cvUrl}
                                    title={item.title}
                                    listingType={item.listingType}
                                    language={language}
                                    className="h-10 w-10 shrink-0 rounded-lg"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-semibold text-[#172B3A]">{item.title}</p>
                                    <p className="text-[#172B3A]/60">{biz?.businessName}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-[#172B3A]/75">
                                <p className="font-medium text-[#172B3A]">
                                  {(TRANSLATIONS[language].listingVisual.types as Record<string, string>)[item.listingType] || item.listingType}
                                </p>
                                <p className="text-[11px] text-[#172B3A]/60">
                                  {formatPricingModelLabel(item.pricingModel, language)} /{' '}
                                  {item.pricingUnit}
                                </p>
                              </td>
                              <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[#176B52]">
                                {formatEtb(item.discountPrice || item.basePrice)}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusToneClass(
                                    item.availabilityStatus
                                  )}`}
                                >
                                  {item.availabilityStatus === 'AVAILABLE' ? tc.available : tc.unavailable}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {onEditListing && (
                                    <button
                                      type="button"
                                      onClick={() => onEditListing(item)}
                                      className="inline-flex items-center gap-1 rounded-md border border-[#176B52]/30 bg-emerald-50 px-2.5 py-1 font-semibold text-[#176B52] hover:bg-emerald-100"
                                    >
                                      <Pencil className="h-3 w-3" />
                                      {tc.edit}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={busyKey === `listing-${item.id}`}
                                    onClick={() => handleToggleAvailability(item)}
                                    className="inline-flex items-center gap-1 rounded-md border border-[#172B3A]/15 px-2.5 py-1 font-medium text-[#172B3A]/80 hover:bg-[#F4F6F5] disabled:opacity-50"
                                  >
                                    {busyKey === `listing-${item.id}` && (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    )}
                                    {item.availabilityStatus === 'AVAILABLE' ? copy.pauseBtn : copy.activateBtn}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'ORDERS' && (
            <div className="rounded-xl border border-[#172B3A]/10 bg-white">
              <div className="flex flex-col gap-3 border-b border-[#172B3A]/10 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#172B3A]/45" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder={copy.searchOrdersPh}
                    className="h-9 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] pl-8 pr-3 text-xs focus:border-[#176B52] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['ALL', copy.allOrders],
                      ['PENDING_ACTION', `${copy.pendingLabel} (${pendingOrdersCount})`],
                      ['IN_PROGRESS', copy.inProgressLabel],
                      ['COMPLETED', copy.completedClosedLabel],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setOrderFilter(key)}
                      className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                        orderFilter === key
                          ? 'bg-[#176B52] text-white'
                          : 'bg-[#F4F6F5] text-[#172B3A]/75 hover:text-[#172B3A]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#172B3A]/10 md:hidden">
                {filteredOrders.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#172B3A]/60">
                    {copy.noOrdersMatch}
                  </div>
                ) : (
                  filteredOrders.map((o) => {
                    const isPendingRequest =
                      o.orderStatus === 'REQUESTED' || o.orderStatus === 'PENDING';
                    const readyMinVal =
                      orderReadyMins[o.id] ??
                      String(o.estimatedReadyMinutes ?? (o.orderType === 'FOOD' ? 25 : 15));
                    const deliveryMinVal =
                      orderDeliveryMins[o.id] ??
                      String(o.estimatedDeliveryMinutes ?? (o.orderType === 'FOOD' ? 45 : 60));
                    const rejectReasonVal = orderRejectReason[o.id] ?? '';
                    const snap = o.returnPolicySnapshot;

                    return (
                      <div key={o.id} className="space-y-3 p-4 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#172B3A]">{o.orderNumber}</span>
                          <span className="font-mono font-bold tabular-nums text-[#176B52]">
                            {formatEtb(o.totalAmount)}
                          </span>
                        </div>
                        <p className="text-[#172B3A]/75">
                          {o.customerName} · {translateStatus(o.fulfillmentType, language)} ({o.deliveryAddress}) ·{' '}
                          <strong className="text-[#176B52]">{translateStatus(o.orderStatus, language)}</strong>
                        </p>
                        <p className="font-mono text-[11px] text-[#172B3A]/75">
                          {copy.paymentLabel}: {translateStatus(o.paymentMethod, language)} ·{' '}
                          <strong
                            className={
                              o.paymentStatus === 'SUCCESSFUL'
                                ? 'text-[#176B52]'
                                : 'text-amber-700'
                            }
                          >
                            {translateStatus(o.paymentStatus, language)}
                          </strong>
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-[#172B3A]/70">
                          {o.immediateAcceptance ? copy.immediateAcceptShort : copy.orderRequestShort} ·{' '}
                          {copy.readyLabel}: {formatEtaClock(o.estimatedReadyAt, o.estimatedReadyMinutes, language)}
                          {o.fulfillmentType === 'DELIVERY' &&
                            ` · ${copy.deliveryLabel}: ${formatEtaClock(
                              o.estimatedDeliveryAt,
                              o.estimatedDeliveryMinutes,
                              language
                            )}`}
                        </p>
                        {snap && (
                          <p className="text-[11px] text-[#172B3A]/65">
                            {copy.returnPolicyPrefix}{' '}
                            {snap.returnable
                              ? `${copy.returnDaysLoss(
                                  snap.returnWindowDays,
                                  formatEtb(snap.estimatedTotalLossOnReturnEtb ?? 0)
                                )}${snap.deliveryFeeNonRefundableOnReturn ? ` (${copy.losesDeliveryShort})` : ''}`
                              : copy.nonReturnableWord}
                          </p>
                        )}
                        {o.rejectionReason && (
                          <p className="text-[11px] font-medium text-red-700">
                            {copy.rejectedPrefix} {o.rejectionReason}
                          </p>
                        )}

                        {isPendingRequest && (
                          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                            <p className="font-semibold text-amber-950">
                              {copy.reviewOrderTitle}
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] font-medium text-[#172B3A]/75">
                                  {copy.readyInMin}
                                </label>
                                <input
                                  type="number"
                                  min={5}
                                  value={readyMinVal}
                                  onChange={(e) =>
                                    setOrderReadyMins((p) => ({ ...p, [o.id]: e.target.value }))
                                  }
                                  className="mt-0.5 h-8 w-full rounded border border-[#172B3A]/20 bg-white px-2 font-mono text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-medium text-[#172B3A]/75">
                                  {copy.deliverableInMin}
                                </label>
                                <input
                                  type="number"
                                  min={5}
                                  value={deliveryMinVal}
                                  onChange={(e) =>
                                    setOrderDeliveryMins((p) => ({ ...p, [o.id]: e.target.value }))
                                  }
                                  className="mt-0.5 h-8 w-full rounded border border-[#172B3A]/20 bg-white px-2 font-mono text-xs"
                                />
                              </div>
                            </div>
                            <input
                              type="text"
                              value={rejectReasonVal}
                              onChange={(e) =>
                                setOrderRejectReason((p) => ({ ...p, [o.id]: e.target.value }))
                              }
                              placeholder={copy.rejectReasonPh}
                              className="h-8 w-full rounded border border-[#172B3A]/20 bg-white px-2 text-xs"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={busyKey?.startsWith(`order-${o.id}-`)}
                                onClick={() =>
                                  handleUpdateOrderStatus(o.id, 'ACCEPTED', {
                                    estimatedReadyMinutes: Math.max(5, Number(readyMinVal) || 20),
                                    estimatedDeliveryMinutes: Math.max(
                                      5,
                                      Number(deliveryMinVal) || 45
                                    ),
                                  })
                                }
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded bg-[#176B52] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
                              >
                                {busyKey === `order-${o.id}-ACCEPTED` && (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                )}
                                {copy.acceptOrderBtn}
                              </button>
                              <button
                                type="button"
                                disabled={busyKey?.startsWith(`order-${o.id}-`)}
                                onClick={() =>
                                  handleUpdateOrderStatus(o.id, 'REJECTED', {
                                    rejectionReason:
                                      rejectReasonVal.trim() || copy.declinedDefault,
                                  })
                                }
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-red-200 bg-white px-3 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                              >
                                {busyKey === `order-${o.id}-REJECTED` && (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                )}
                                {copy.rejectBtn}
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                          {(() => {
                            const matchedPtx = paymentTransactions.find(
                              (ptx) => ptx.transactionType === 'ORDER' && ptx.referenceId === o.id
                            );
                            if (o.paymentStatus !== 'SUCCESSFUL' && !matchedPtx) return null;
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
                                          referenceId: o.id,
                                          referenceCode: o.orderNumber,
                                          customerName: o.customerName,
                                          paymentMethod: o.paymentMethod,
                                          paymentStatus: o.paymentStatus,
                                          grossAmount: o.totalAmount,
                                          taxAmount: o.taxAmount,
                                          createdAt: o.createdAt,
                                        },
                                  })
                                }
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-[#176B52]/30 bg-emerald-50/70 px-3 py-1 text-[11px] font-semibold text-[#176B52] hover:bg-emerald-100"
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
                                threadKey: `order:${o.id}`,
                                orderId: o.id,
                                businessId: o.businessId,
                                recipientUid: o.customerUid,
                                title: `${o.orderNumber} · ${copy.liveChatBtn}`,
                                subtitle: o.customerName,
                              })
                            }
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded bg-[#176B52] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#125641]"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            {copy.liveChatBtn}
                          </button>
                          {!isPendingRequest &&
                            o.orderStatus !== 'REJECTED' &&
                            o.orderStatus !== 'CANCELLED' &&
                            o.orderStatus !== 'COMPLETED' &&
                            ['PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                disabled={busyKey?.startsWith(`order-${o.id}-`)}
                                onClick={() => handleUpdateOrderStatus(o.id, st)}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[#172B3A]/15 px-2.5 py-1 text-[11px] font-medium hover:bg-[#F4F6F5] disabled:opacity-50"
                              >
                                {busyKey === `order-${o.id}-${st}` && (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                )}
                                {translateStatus(st, language)}
                              </button>
                            ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                    <tr>
                      <th className="px-4 py-3 font-semibold">{copy.thOrderRefPolicy}</th>
                      <th className="px-4 py-3 font-semibold">{copy.thCustomerEta}</th>
                      <th className="px-4 py-3 font-semibold">{copy.thTotalEtb}</th>
                      <th className="px-4 py-3 font-semibold">{copy.thStatus}</th>
                      <th className="px-4 py-3 font-semibold text-right">
                        {copy.thOrderActions}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172B3A]/10">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-12 text-center text-[#172B3A]/60">
                          {copy.noOrdersMatch}
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((o) => {
                        const isPendingRequest =
                          o.orderStatus === 'REQUESTED' || o.orderStatus === 'PENDING';
                        const readyMinVal =
                          orderReadyMins[o.id] ??
                          String(o.estimatedReadyMinutes ?? (o.orderType === 'FOOD' ? 25 : 15));
                        const deliveryMinVal =
                          orderDeliveryMins[o.id] ??
                          String(o.estimatedDeliveryMinutes ?? (o.orderType === 'FOOD' ? 45 : 60));
                        const rejectReasonVal = orderRejectReason[o.id] ?? '';
                        const snap = o.returnPolicySnapshot;

                        return (
                          <tr key={o.id} className="align-top hover:bg-[#F4F6F5]/40">
                            <td className="px-4 py-3">
                              <p className="font-mono font-semibold text-[#172B3A]">
                                {o.orderNumber}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#172B3A]/65">
                                {o.immediateAcceptance ? copy.immediateAcceptShort : copy.orderRequestShort} ·{' '}
                                {(TRANSLATIONS[language].listingVisual.types as Record<string, string>)[o.orderType] || translateStatus(o.orderType, language)}
                              </p>
                              {snap && (
                                <p className="mt-0.5 text-[10px] text-[#172B3A]/60">
                                  {snap.returnable
                                    ? copy.returnDaysLoss(
                                        snap.returnWindowDays,
                                        formatEtb(snap.estimatedTotalLossOnReturnEtb ?? 0)
                                      )
                                    : copy.nonReturnableWord}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-[#172B3A]">
                                {o.customerName} · {translateStatus(o.fulfillmentType, language)}
                              </p>
                              <p className="text-[11px] text-[#172B3A]/65">{o.deliveryAddress}</p>
                              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#176B52]">
                                {copy.readyLabel}: {formatEtaClock(o.estimatedReadyAt, o.estimatedReadyMinutes, language)}
                                {o.fulfillmentType === 'DELIVERY' &&
                                  ` · ${copy.deliveryLabel}: ${formatEtaClock(
                                    o.estimatedDeliveryAt,
                                    o.estimatedDeliveryMinutes,
                                    language
                                  )}`}
                              </p>
                              {o.rejectionReason && (
                                <p className="mt-0.5 text-[11px] text-red-700">
                                  {copy.reasonPrefix} {o.rejectionReason}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold tabular-nums">
                              {formatEtb(o.totalAmount)}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusToneClass(
                                  o.orderStatus
                                )}`}
                              >
                                {translateStatus(o.orderStatus, language)}
                              </span>
                              <p
                                className={`mt-1 font-mono text-[10px] font-semibold ${
                                  o.paymentStatus === 'SUCCESSFUL'
                                    ? 'text-[#176B52]'
                                    : 'text-amber-700'
                                }`}
                              >
                                {translateStatus(o.paymentMethod, language)} · {translateStatus(o.paymentStatus, language)}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex flex-col items-end gap-2">
                                {isPendingRequest && (
                                  <div className="flex flex-wrap items-center justify-end gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 p-2">
                                    <label className="text-[10px] text-[#172B3A]/75">
                                      {copy.readyShort}
                                      <input
                                        type="number"
                                        min={5}
                                        value={readyMinVal}
                                        onChange={(e) =>
                                          setOrderReadyMins((p) => ({
                                            ...p,
                                            [o.id]: e.target.value,
                                          }))
                                        }
                                        className="ml-1 h-7 w-14 rounded border border-[#172B3A]/20 bg-white px-1.5 font-mono text-[11px]"
                                      />
                                      m
                                    </label>
                                    <label className="text-[10px] text-[#172B3A]/75">
                                      {copy.delivShort}
                                      <input
                                        type="number"
                                        min={5}
                                        value={deliveryMinVal}
                                        onChange={(e) =>
                                          setOrderDeliveryMins((p) => ({
                                            ...p,
                                            [o.id]: e.target.value,
                                          }))
                                        }
                                        className="ml-1 h-7 w-14 rounded border border-[#172B3A]/20 bg-white px-1.5 font-mono text-[11px]"
                                      />
                                      m
                                    </label>
                                    <input
                                      type="text"
                                      value={rejectReasonVal}
                                      onChange={(e) =>
                                        setOrderRejectReason((p) => ({
                                          ...p,
                                          [o.id]: e.target.value,
                                        }))
                                      }
                                      placeholder={copy.rejectReasonPh}
                                      className="h-7 w-28 rounded border border-[#172B3A]/20 bg-white px-2 text-[11px]"
                                    />
                                    <button
                                      type="button"
                                      disabled={busyKey?.startsWith(`order-${o.id}-`)}
                                      onClick={() =>
                                        handleUpdateOrderStatus(o.id, 'ACCEPTED', {
                                          estimatedReadyMinutes: Math.max(
                                            5,
                                            Number(readyMinVal) || 20
                                          ),
                                          estimatedDeliveryMinutes: Math.max(
                                            5,
                                            Number(deliveryMinVal) || 45
                                          ),
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded bg-[#176B52] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
                                    >
                                      {busyKey === `order-${o.id}-ACCEPTED` && (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      )}
                                      {copy.acceptOrderBtn}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyKey?.startsWith(`order-${o.id}-`)}
                                      onClick={() =>
                                        handleUpdateOrderStatus(o.id, 'REJECTED', {
                                          rejectionReason:
                                            rejectReasonVal.trim() || copy.declinedDefault,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                    >
                                      {busyKey === `order-${o.id}-REJECTED` && (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      )}
                                      {copy.rejectBtn}
                                    </button>
                                  </div>
                                )}

                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                  {(() => {
                                    const matchedPtx = paymentTransactions.find(
                                      (ptx) =>
                                        ptx.transactionType === 'ORDER' && ptx.referenceId === o.id
                                    );
                                    if (o.paymentStatus !== 'SUCCESSFUL' && !matchedPtx) return null;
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
                                                  referenceId: o.id,
                                                  referenceCode: o.orderNumber,
                                                  customerName: o.customerName,
                                                  paymentMethod: o.paymentMethod,
                                                  paymentStatus: o.paymentStatus,
                                                  grossAmount: o.totalAmount,
                                                  taxAmount: o.taxAmount,
                                                  createdAt: o.createdAt,
                                                },
                                          })
                                        }
                                        className="inline-flex items-center gap-1 rounded border border-[#176B52]/30 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-semibold text-[#176B52] hover:bg-emerald-100"
                                      >
                                        <Receipt className="h-3 w-3" />
                                        {copy.paymentDetailsBtn}
                                      </button>
                                    );
                                  })()}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setChatDrawerTarget({
                                        threadKey: `order:${o.id}`,
                                        orderId: o.id,
                                        businessId: o.businessId,
                                        recipientUid: o.customerUid,
                                        title: `${o.orderNumber} · ${copy.liveChatBtn}`,
                                        subtitle: o.customerName,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded bg-[#176B52] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#125641]"
                                  >
                                    <MessageSquare className="h-3 w-3" />
                                    {copy.liveChatBtn}
                                  </button>
                                  {!isPendingRequest &&
                                    o.orderStatus !== 'REJECTED' &&
                                    o.orderStatus !== 'CANCELLED' &&
                                    o.orderStatus !== 'COMPLETED' &&
                                    ['PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED'].map(
                                      (st) => (
                                        <button
                                          key={st}
                                          type="button"
                                          disabled={busyKey?.startsWith(`order-${o.id}-`)}
                                          onClick={() => handleUpdateOrderStatus(o.id, st)}
                                          className="inline-flex items-center gap-1 rounded border border-[#172B3A]/15 px-2 py-1 text-[11px] font-medium hover:bg-[#F4F6F5] disabled:opacity-50"
                                        >
                                          {busyKey === `order-${o.id}-${st}` && (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                          )}
                                          {translateStatus(st, language)}
                                        </button>
                                      )
                                    )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'BOOKINGS' && (
            <div className="space-y-6">
              <ContractOfferSection
                isOwner
                language={language}
                refreshSignal={contractRefreshSignal}
                onContractChanged={() => {
                  setContractRefreshSignal((n) => n + 1);
                  loadPortalData();
                }}
              />

              <div className="rounded-xl border border-[#172B3A]/10 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#172B3A]/10 p-4">
                  <h2 className="font-display text-sm font-bold text-[#172B3A]">
                    {copy.bookingsHeading(filteredBookings.length)}
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['ALL', copy.filterAll],
                        ['PENDING', copy.pendingQuoted],
                        ['ACTIVE', copy.confirmedLabel],
                        ['COMPLETED', copy.completedLabel],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setBookingFilter(key)}
                        className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                          bookingFilter === key
                            ? 'bg-[#176B52] text-white'
                            : 'bg-[#F4F6F5] text-[#172B3A]/75 hover:text-[#172B3A]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-[#172B3A]/10 md:hidden">
                  {filteredBookings.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#172B3A]/60">
                      {copy.noBookingsMatch}
                    </div>
                  ) : (
                    filteredBookings.map((b) => (
                      <div key={b.id} className="space-y-3 p-4 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#172B3A]">
                            {b.bookingReference}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[#176B52]">
                            {formatEtb(b.agreedPrice)}
                          </span>
                        </div>
                        <p className="text-[#172B3A]/75">
                          {b.scheduledDate}{' '}
                          {b.endDate ? `→ ${b.endDate}` : `(${b.scheduledTime})`} ·{' '}
                          <strong>{translateStatus(b.bookingStatus, language)}</strong>
                        </p>
                        <p className="font-mono text-[11px] text-[#172B3A]/75">
                          {copy.paymentLabel}: {translateStatus(b.paymentMethod, language)} ·{' '}
                          <strong
                            className={
                              b.paymentStatus === 'SUCCESSFUL'
                                ? 'text-[#176B52]'
                                : 'text-amber-700'
                            }
                          >
                            {translateStatus(b.paymentStatus, language)}
                          </strong>
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {(() => {
                            const matchedPtx = paymentTransactions.find(
                              (ptx) => ptx.transactionType === 'BOOKING' && ptx.referenceId === b.id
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
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-[#176B52]/30 bg-emerald-50/70 px-3 py-1.5 font-semibold text-[#176B52] hover:bg-emerald-100"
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
                                recipientUid: b.customerUid,
                                title: `${b.bookingReference} · ${copy.liveChatBtn}`,
                                subtitle: b.customerName,
                                enableContracts: true,
                                isOwner: true,
                              })
                            }
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded bg-[#176B52] px-3 py-1.5 font-semibold text-white hover:bg-[#125641]"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            {copy.liveChatContractsBtn}
                          </button>
                          <button
                            type="button"
                            disabled={busyKey?.startsWith(`booking-${b.id}-`)}
                            onClick={() => handleUpdateBooking(b.id, { bookingStatus: 'CONFIRMED' })}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[#172B3A]/15 px-3 py-1.5 font-medium disabled:opacity-50"
                          >
                            {busyKey === `booking-${b.id}-CONFIRMED` && (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            )}
                            {copy.confirmBtn}
                          </button>
                          <button
                            type="button"
                            disabled={busyKey?.startsWith(`booking-${b.id}-`)}
                            onClick={() =>
                              handleUpdateBooking(b.id, {
                                bookingStatus: 'QUOTED',
                                quotedPrice: Number(b.agreedPrice) + 250,
                                quoteApproved: false,
                              })
                            }
                            className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[#172B3A]/15 px-3 py-1.5 font-medium disabled:opacity-50"
                          >
                            {busyKey === `booking-${b.id}-QUOTED` && (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            )}
                            +250 ETB
                          </button>
                          <button
                            type="button"
                            disabled={busyKey?.startsWith(`booking-${b.id}-`)}
                            onClick={() => handleUpdateBooking(b.id, { bookingStatus: 'COMPLETED' })}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded bg-[#172B3A] px-3 py-1.5 font-semibold text-white disabled:opacity-50"
                          >
                            {busyKey === `booking-${b.id}-COMPLETED` && (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            )}
                            {copy.completeBtn}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                      <tr>
                        <th className="px-4 py-3 font-semibold">{copy.thReference}</th>
                        <th className="px-4 py-3 font-semibold">{copy.thSchedule}</th>
                        <th className="px-4 py-3 font-semibold">{copy.thAgreedPrice}</th>
                        <th className="px-4 py-3 font-semibold">{copy.thStatus}</th>
                        <th className="px-4 py-3 font-semibold text-right">
                          {copy.thBookingActions}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#172B3A]/10">
                      {filteredBookings.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-10 text-center text-[#172B3A]/60">
                            {copy.noBookingsMatch}
                          </td>
                        </tr>
                      ) : (
                        filteredBookings.map((b) => (
                          <tr key={b.id} className="hover:bg-[#F4F6F5]/40">
                            <td className="px-4 py-3 font-mono font-semibold">
                              {b.bookingReference}
                            </td>
                            <td className="px-4 py-3">
                              {b.scheduledDate}{' '}
                              {b.endDate ? `→ ${b.endDate}` : `(${b.scheduledTime})`}
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold tabular-nums">
                              {formatEtb(b.agreedPrice)}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusToneClass(
                                  b.bookingStatus
                                )}`}
                              >
                                {translateStatus(b.bookingStatus, language)}
                              </span>
                              <p
                                className={`mt-1 font-mono text-[10px] font-semibold ${
                                  b.paymentStatus === 'SUCCESSFUL'
                                    ? 'text-[#176B52]'
                                    : 'text-amber-700'
                                }`}
                              >
                                {translateStatus(b.paymentMethod, language)} · {translateStatus(b.paymentStatus, language)}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {(() => {
                                  const matchedPtx = paymentTransactions.find(
                                    (ptx) =>
                                      ptx.transactionType === 'BOOKING' && ptx.referenceId === b.id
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
                                      className="inline-flex items-center gap-1 rounded border border-[#176B52]/30 bg-emerald-50/70 px-2.5 py-1 font-semibold text-[#176B52] hover:bg-emerald-100"
                                    >
                                      <Receipt className="h-3 w-3" />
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
                                      recipientUid: b.customerUid,
                                      title: `${b.bookingReference} · ${copy.liveChatBtn}`,
                                      subtitle: b.customerName,
                                      enableContracts: true,
                                      isOwner: true,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-[#176B52] px-2.5 py-1 font-semibold text-white hover:bg-[#125641]"
                                >
                                  <MessageSquare className="h-3 w-3" />
                                  {copy.liveChatContractsBtn}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey?.startsWith(`booking-${b.id}-`)}
                                  onClick={() =>
                                    handleUpdateBooking(b.id, { bookingStatus: 'CONFIRMED' })
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-[#172B3A]/15 px-2.5 py-1 font-medium hover:bg-[#F4F6F5] disabled:opacity-50"
                                >
                                  {busyKey === `booking-${b.id}-CONFIRMED` && (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  )}
                                  {copy.confirmBtn}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey?.startsWith(`booking-${b.id}-`)}
                                  onClick={() =>
                                    handleUpdateBooking(b.id, {
                                      bookingStatus: 'QUOTED',
                                      quotedPrice: Number(b.agreedPrice) + 250,
                                      quoteApproved: false,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-[#172B3A]/15 px-2.5 py-1 font-medium hover:bg-[#F4F6F5] disabled:opacity-50"
                                >
                                  {busyKey === `booking-${b.id}-QUOTED` && (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  )}
                                  +250 ETB
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey?.startsWith(`booking-${b.id}-`)}
                                  onClick={() =>
                                    handleUpdateBooking(b.id, { bookingStatus: 'COMPLETED' })
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-[#172B3A] px-2.5 py-1 font-semibold text-white disabled:opacity-50"
                                >
                                  {busyKey === `booking-${b.id}-COMPLETED` && (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  )}
                                  {copy.completeBtn}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'MESSAGES' && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="min-w-0 space-y-3 rounded-xl border border-[#172B3A]/10 bg-white p-4 lg:col-span-4">
                <div className="flex items-center justify-between border-b border-[#172B3A]/10 pb-2.5">
                  <h2 className="font-display text-sm font-bold text-[#172B3A]">
                    {copy.clientThreadsHeading(filteredThreads.length)}
                  </h2>
                  <button
                    type="button"
                    onClick={loadThreadsOnly}
                    className="text-xs font-semibold text-[#176B52] hover:underline"
                  >
                    {tc.refresh}
                  </button>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#172B3A]/45" />
                  <input
                    type="search"
                    value={threadSearch}
                    onChange={(e) => setThreadSearch(e.target.value)}
                    placeholder={copy.filterThreadsPh}
                    className="h-9 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] pl-8 pr-3 text-xs focus:border-[#176B52] focus:bg-white focus:outline-none"
                  />
                </div>

                {filteredThreads.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[#172B3A]/60">
                    {copy.noThreadsDesc}
                  </p>
                ) : (
                  <div className="max-h-[480px] space-y-2 overflow-y-auto overflow-x-hidden pr-1">
                    {filteredThreads.map((th) => {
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
                              {th.otherPartyName || copy.clientFallback}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] font-semibold text-[#176B52]">
                              {th.orderNumber
                                ? th.orderNumber
                                : th.bookingReference
                                  ? th.bookingReference
                                  : copy.contactBadge}
                            </span>
                          </div>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#172B3A]/65">
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                presence.isActiveNow ? 'bg-[#176B52]' : 'bg-slate-400'
                              }`}
                            />
                            <span
                              className={presence.isActiveNow ? 'font-semibold text-[#176B52]' : ''}
                            >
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

              <div ref={chatSectionRef} className="min-w-0 space-y-4 lg:col-span-8">
                {(() => {
                  const selected =
                    threads.find((th) => th.threadKey === selectedThreadKey) ||
                    (selectedThreadKey ? null : threads[0]);
                  const activeThreadKey = selected?.threadKey || selectedThreadKey;
                  if (!activeThreadKey) {
                    return (
                      <div className="flex h-72 items-center justify-center rounded-xl border border-[#172B3A]/10 bg-white p-8 text-center text-xs text-[#172B3A]/60">
                        {copy.selectThreadHint}
                      </div>
                    );
                  }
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
                        title={`${copy.replyToPrefix} ${selected?.otherPartyName || copy.clientFallback}`}
                        subtitle={
                          selected
                            ? selected.orderNumber
                              ? `${selected.orderNumber} (${translateStatus(selected.orderStatus || 'ACTIVE', language)})`
                              : selected.listingTitle || selected.businessName
                            : copy.loadingConv
                        }
                        initialLastSeenAt={selected?.otherPartyLastSeenAt}
                        initialActiveLastMinute={selected?.otherPartyActiveLastMinute}
                        placeholder={copy.writeReplyPh}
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
                          language={language}
                          defaultTitle={
                            selected?.listingTitle || selected?.businessName || copy.serviceRequestDefault
                          }
                          isOwner
                          compact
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

          {tab === 'RECRUITMENT' && (
            <div className="rounded-xl border border-[#172B3A]/10 bg-white">
              <div className="border-b border-[#172B3A]/10 px-4 py-3">
                <h2 className="font-display text-sm font-bold text-[#172B3A]">
                  {copy.jobApplicantsHeading(applications.length)}
                </h2>
              </div>
              <div className="divide-y divide-[#172B3A]/10 md:hidden">
                {applications.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#172B3A]/60">
                    {copy.noAppsYet}
                  </div>
                ) : (
                  applications.map((a) => (
                    <div key={a.id} className="space-y-2.5 p-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#172B3A]">{a.applicantName}</span>
                        <span className="font-mono font-bold tabular-nums text-[#176B52]">
                          {formatEtb(a.expectedCompensation)}
                        </span>
                      </div>
                      <p className="text-[#172B3A]/70">
                        {a.skills} ({a.experienceYears} {copy.yrsUnit}) ·{' '}
                        <strong>{translateStatus(a.applicationStatus, language)}</strong>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {['SHORTLISTED', 'INTERVIEW_SCHEDULED', 'ACCEPTED', 'REJECTED'].map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={busyKey?.startsWith(`app-${a.id}-`)}
                              onClick={() => handleUpdateApplication(a.id, st)}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[#172B3A]/15 px-2.5 py-1 text-[11px] font-medium disabled:opacity-50"
                            >
                              {busyKey === `app-${a.id}-${st}` && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              {translateStatus(st, language)}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                    <tr>
                      <th className="px-4 py-3 font-semibold">{copy.thApplicant}</th>
                      <th className="px-4 py-3 font-semibold">{copy.thSkillsExp}</th>
                      <th className="px-4 py-3 font-semibold">{copy.thExpectedPay}</th>
                      <th className="px-4 py-3 font-semibold">{copy.thStatus}</th>
                      <th className="px-4 py-3 font-semibold text-right">{copy.thPipeline}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172B3A]/10">
                    {applications.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-[#172B3A]/60">
                          {copy.noAppsYet}
                        </td>
                      </tr>
                    ) : (
                      applications.map((a) => (
                        <tr key={a.id} className="hover:bg-[#F4F6F5]/40">
                          <td className="px-4 py-3 font-semibold">{a.applicantName}</td>
                          <td className="px-4 py-3">
                            {a.skills} ({a.experienceYears} {copy.yrsUnit})
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums">
                            {formatEtb(a.expectedCompensation)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusToneClass(
                                a.applicationStatus
                              )}`}
                            >
                              {translateStatus(a.applicationStatus, language)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right space-x-1.5">
                            {['SHORTLISTED', 'INTERVIEW_SCHEDULED', 'ACCEPTED', 'REJECTED'].map(
                              (st) => (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={busyKey?.startsWith(`app-${a.id}-`)}
                                  onClick={() => handleUpdateApplication(a.id, st)}
                                  className="inline-flex items-center gap-1 rounded border border-[#172B3A]/15 px-2 py-1 text-[11px] font-medium hover:bg-[#F4F6F5] disabled:opacity-50"
                                >
                                  {busyKey === `app-${a.id}-${st}` && (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  )}
                                  {translateStatus(st, language)}
                                </button>
                              )
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'REGISTER' && (
            <div className="space-y-6">
              {!isProviderVerified && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                  <div>
                    <p className="font-semibold">{copy.completeKycFirstTitle}</p>
                    <p className="mt-1 opacity-85">{copy.completeKycFirstDesc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('PROVIDER_KYC')}
                    className="rounded-lg bg-[#176B52] px-4 py-2 font-semibold text-white hover:bg-[#125641] whitespace-nowrap"
                  >
                    {copy.goToKycBtn}
                  </button>
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleRegisterBusiness}
                  className="space-y-4 rounded-xl border border-[#172B3A]/10 bg-white p-4 sm:p-6 lg:col-span-7"
                >
                  <div className="border-b border-[#172B3A]/10 pb-3">
                    <h2 className="font-display text-base font-bold text-[#172B3A]">
                      {copy.registerFormTitle}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#172B3A]/65">{copy.registerFormDesc}</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.bizNameLabel}
                      </label>
                      <input
                        required
                        type="text"
                        value={bizName}
                        onChange={(e) => setBizName(e.target.value)}
                        placeholder={copy.bizNamePh}
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.primaryServiceLabel}
                      </label>
                      <select
                        value={bizCatId}
                        onChange={(e) => setBizCatId(parseEntityId(e.target.value) as number)}
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs"
                      >
                        {(activeCategories.length > 0 ? activeCategories : categories).map((c) => (
                          <option key={c.id} value={c.id}>
                            {getCategoryLabel(c, language)}
                          </option>
                        ))}
                      </select>
                      {portalReqs.some((r) => r.categoryId === bizCatId) && (
                        <p className="mt-1 text-[11px] text-[#176B52]">
                          {copy.mappedDocsPrefix}{' '}
                          {portalReqs
                            .filter((r) => r.categoryId === bizCatId)
                            .map((r) => getDocumentLabel(r, language))
                            .join(', ')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#172B3A]/75">
                      {copy.descLabel}
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={bizDesc}
                      onChange={(e) => setBizDesc(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#172B3A]/15 px-3 py-2 text-xs"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.licenseLabel}
                      </label>
                      <input
                        required
                        type="text"
                        value={licenseNumber}
                        onChange={(e) => setLicenseNumber(e.target.value)}
                        placeholder={copy.licensePh}
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.subCityLabel}
                      </label>
                      <select
                        value={subCity}
                        onChange={(e) => {
                          const chosen = subCities.find((c) => c.name === e.target.value);
                          setSubCity(e.target.value);
                          if (chosen) {
                            setBizLat(chosen.lat);
                            setBizLng(chosen.lng);
                          }
                        }}
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs"
                      >
                        {subCities.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.contactPhoneLabel}
                      </label>
                      <input
                        required
                        type="text"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="+251 9XX XXX XXX"
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.landmarkLabel}
                      </label>
                      <input
                        required
                        type="text"
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        placeholder={copy.landmarkPh}
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.bizEmailLabel}
                      </label>
                      <input
                        type="email"
                        value={bizEmail}
                        onChange={(e) => setBizEmail(e.target.value)}
                        placeholder="owner@company.et"
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                      />
                    </div>
                  </div>

                  <RealtimeLocationPickerMap
                    latitude={bizLat}
                    longitude={bizLng}
                    isLiveActive={bizLiveActive}
                    language={language}
                    onChangeCoordinates={(lat, lng) => {
                      setBizLat(lat);
                      setBizLng(lng);
                    }}
                    onToggleLive={setBizLiveActive}
                    heightClass="h-[260px]"
                  />

                  <button
                    type="submit"
                    disabled={submittingBiz}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
                  >
                    {submittingBiz && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {submittingBiz ? copy.submittingBiz : copy.submitBizBtn}
                  </button>
                </form>

                <div className="space-y-4 rounded-xl border border-[#172B3A]/10 bg-white p-4 sm:p-6 lg:col-span-5">
                  <div className="border-b border-[#172B3A]/10 pb-3">
                    <h3 className="font-display text-base font-bold text-[#172B3A]">
                      {copy.registeredStorefronts(ownedBusinesses.length)}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#172B3A]/65">{copy.linkedProfilesDesc}</p>
                  </div>

                  {ownedBusinesses.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#172B3A]/60">
                      {copy.noBizYet}
                    </div>
                  ) : (
                    <div className="divide-y divide-[#172B3A]/10">
                      {ownedBusinesses.map((biz) => {
                        const bizListingsCount = portalListings.filter(
                          (l) => l.businessId === biz.id
                        ).length;
                        return (
                          <div key={biz.id} className="space-y-2 py-3.5 first:pt-0 last:pb-0 text-xs">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-display text-sm font-bold text-[#172B3A] break-words">
                                  {biz.businessName}
                                </p>
                                <p className="text-[#172B3A]/65 break-words">
                                  {biz.subCity} · {biz.landmark}
                                </p>
                              </div>
                              <span
                                className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusToneClass(
                                  biz.verificationStatus
                                )}`}
                              >
                                {translateStatus(biz.verificationStatus, language)}
                              </span>
                            </div>

                            <p className="font-mono text-[11px] tabular-nums text-[#172B3A]/65">
                              {Number(biz.latitude).toFixed(4)}, {Number(biz.longitude).toFixed(4)}{' '}
                              · {bizListingsCount} {copy.listingsWord}
                            </p>

                            <div className="flex flex-wrap gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedBizId(biz.id);
                                  setTab('CATALOG');
                                  setCatalogComposerOpen(true);
                                }}
                                className="rounded-md border border-[#176B52]/30 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-semibold text-[#176B52] hover:bg-emerald-100"
                              >
                                {copy.addListingBtn}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleSelectPayoutBusiness(biz.id);
                                  setTab('PAYOUTS');
                                }}
                                className="rounded-md border border-[#172B3A]/15 px-2.5 py-1 text-[11px] font-medium text-[#172B3A] hover:bg-[#F4F6F5]"
                              >
                                {copy.payoutAccountBtn}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'PAYOUTS' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSaveBusinessPayout}
                className="space-y-4 rounded-xl border border-[#172B3A]/10 bg-white p-4 sm:p-6 lg:col-span-5"
              >
                <div className="border-b border-[#172B3A]/10 pb-3">
                  <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#172B3A]">
                    <Landmark className="h-5 w-5 text-[#176B52]" />
                    {copy.salesAccountTitle}
                  </h2>
                  <p className="mt-1 text-xs text-[#172B3A]/65">{copy.salesAccountDesc}</p>
                </div>

                {ownedBusinesses.length === 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                    {copy.noBizPayoutHint}
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.selectBusinessLabel}
                      </label>
                      <select
                        value={payoutBizId}
                        onChange={(e) => handleSelectPayoutBusiness(parseEntityId(e.target.value) as number)}
                        className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-semibold"
                      >
                        {ownedBusinesses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.businessName} ({b.subCity})
                          </option>
                        ))}
                      </select>
                    </div>

                    {(() => {
                      const activeBiz = ownedBusinesses.find((b) => b.id === payoutBizId);
                      if (!activeBiz?.chapaSubaccountId) return null;
                      return (
                        <div className="rounded-lg border border-[#176B52]/25 bg-emerald-50/50 px-3 py-2 font-mono text-[11px] font-semibold text-[#176B52] break-all">
                          {copy.chapaSubIdPrefix} {activeBiz.chapaSubaccountId}
                        </div>
                      );
                    })()}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          {copy.settlementBankLabel}
                        </label>
                        <select
                          value={payoutBankCode}
                          onChange={(e) => {
                            const code = e.target.value;
                            setPayoutBankCode(code);
                            const bk = banks.find((x) => x.code === code);
                            if (bk) setPayoutBankName(bk.name);
                          }}
                          className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs"
                        >
                          {(banks.length > 0
                            ? banks
                            : [
                                {
                                  code: '128',
                                  name: 'Commercial Bank of Ethiopia (CBE)',
                                  currency: 'ETB',
                                },
                                { code: '855', name: 'Telebirr', currency: 'ETB' },
                              ]
                          ).map((bk) => (
                            <option key={bk.code} value={bk.code}>
                              {bk.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          {copy.accountNumberLabel}
                        </label>
                        <input
                          type="text"
                          value={payoutAccountNumber}
                          onChange={(e) => setPayoutAccountNumber(e.target.value)}
                          placeholder={copy.acctNumPh}
                          className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          {copy.accountHolderLabel}
                        </label>
                        <input
                          type="text"
                          value={payoutAccountName}
                          onChange={(e) => setPayoutAccountName(e.target.value)}
                          placeholder={copy.acctHolderPh}
                          className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          {copy.telebirrWalletLabel}
                        </label>
                        <input
                          type="tel"
                          value={payoutTelebirrNumber}
                          onChange={(e) => setPayoutTelebirrNumber(e.target.value)}
                          placeholder="+251 9..."
                          className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          {copy.payoHandleLabel}
                        </label>
                        <input
                          type="text"
                          value={payoAccountHandle}
                          onChange={(e) => setPayoAccountHandle(e.target.value)}
                          placeholder="@business_payo"
                          className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          {copy.preferredGatewayLabel}
                        </label>
                        <select
                          value={preferredPayoutGateway}
                          onChange={(e) =>
                            setPreferredPayoutGateway(e.target.value as 'BOTH' | 'CHAPA' | 'PAYO')
                          }
                          className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-semibold"
                        >
                          <option value="BOTH">{copy.bothGateways}</option>
                          <option value="CHAPA">{copy.chapaSplitPay}</option>
                          <option value="PAYO">{copy.payoDirect}</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingPayout}
                      className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
                    >
                      {savingPayout && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {savingPayout ? copy.savingPayout : copy.saveBusinessAccountBtn}
                    </button>
                  </>
                )}
              </form>

              <div className="space-y-4 rounded-xl border border-[#172B3A]/10 bg-white p-4 sm:p-6 lg:col-span-7">
                <div className="flex flex-col gap-3 border-b border-[#172B3A]/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#172B3A]">
                      <Wallet className="h-5 w-5 text-[#176B52]" />
                      {copy.ledgerHeading(filteredTransactions.length)}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#172B3A]/65">
                      {isAdmin || dbUser?.isAdmin
                        ? copy.ledgerAdminDesc
                        : copy.ledgerProviderDesc}
                    </p>
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#172B3A]/45" />
                    <input
                      type="search"
                      value={payoutSearch}
                      onChange={(e) => setPayoutSearch(e.target.value)}
                      placeholder={copy.filterTxPh}
                      className="h-9 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] pl-8 pr-3 text-xs focus:border-[#176B52] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {filteredTransactions.length === 0 ? (
                  <p className="py-12 text-center text-xs text-[#172B3A]/60">{copy.noTxYet}</p>
                ) : (
                  <>
                    <div className="divide-y divide-[#172B3A]/10 md:hidden">
                      {filteredTransactions.map((ptx) => (
                        <div key={`mptx-${ptx.id}`} className="space-y-1.5 py-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                            <span className="font-bold text-[#172B3A] break-all">{ptx.txRef}</span>
                            <span className="font-bold text-[#176B52] shrink-0">
                              {translateStatus(ptx.gateway, language)} · {translateStatus(ptx.status, language)}
                            </span>
                          </div>
                          <p className="text-[#172B3A]/75">
                            {translateStatus(ptx.transactionType, language)} {ptx.referenceCode} · {copy.grossLabel}{' '}
                            <span className="font-mono font-semibold tabular-nums">
                              {formatEtb(Number(ptx.grossAmount))}
                            </span>
                          </p>
                          <p className="font-mono text-[11px] tabular-nums text-[#176B52]">
                            {copy.yourNetLabel} {formatEtb(Number(ptx.providerAmount))} (
                            {translateStatus(ptx.providerLegStatus, language)})
                          </p>
                          {(isAdmin || dbUser?.isAdmin) && (
                            <p className="font-mono text-[11px] tabular-nums text-[#172B3A]/65">
                              {copy.platformCommLabel} {formatEtb(Number(ptx.commissionAmount))} (
                              {translateStatus(ptx.commissionLegStatus, language)})
                            </p>
                          )}
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => setPaymentDetailsModal({ transaction: ptx })}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-white px-3 py-1 text-[11px] font-semibold text-[#176B52] hover:bg-emerald-50"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                              {copy.openPaymentDetails}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full min-w-[740px] text-left text-xs">
                        <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                          <tr>
                            <th className="px-3 py-2.5 font-semibold">{copy.thTxRefOrder}</th>
                            <th className="px-3 py-2.5 font-semibold">{copy.thGateway}</th>
                            <th className="px-3 py-2.5 font-semibold text-right">{copy.thGross}</th>
                            {(isAdmin || dbUser?.isAdmin) && (
                              <th className="px-3 py-2.5 font-semibold text-right">
                                {copy.thPlatformComm}
                              </th>
                            )}
                            <th className="px-3 py-2.5 font-semibold text-right">
                              {copy.thYourNetSales}
                            </th>
                            <th className="px-3 py-2.5 font-semibold">{copy.thStatus}</th>
                            <th className="px-3 py-2.5 font-semibold text-right">{copy.thReceipt}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#172B3A]/10">
                          {filteredTransactions.map((ptx) => (
                            <tr
                              key={ptx.id}
                              onClick={() => setPaymentDetailsModal({ transaction: ptx })}
                              className="cursor-pointer transition-colors hover:bg-[#F4F6F5]/70"
                            >
                              <td className="px-3 py-2.5 font-mono text-[11px]">
                                <p className="font-semibold text-[#172B3A]">{ptx.txRef}</p>
                                <p className="text-[#172B3A]/60">
                                  {translateStatus(ptx.transactionType, language)} · {ptx.referenceCode}
                                </p>
                              </td>
                              <td className="px-3 py-2.5 font-mono text-[11px]">
                                <p className="font-semibold">{translateStatus(ptx.gateway, language)}</p>
                                <p className="text-[10px] text-[#172B3A]/55">{ptx.gatewayMode}</p>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                                {formatEtb(Number(ptx.grossAmount))}
                              </td>
                              {(isAdmin || dbUser?.isAdmin) && (
                                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#172B3A]/75">
                                  <p>{formatEtb(Number(ptx.commissionAmount))}</p>
                                  <p className="text-[10px] text-[#172B3A]/50">
                                    {translateStatus(ptx.commissionLegStatus, language)}
                                  </p>
                                </td>
                              )}
                              <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-[#176B52]">
                                <p>{formatEtb(Number(ptx.providerAmount))}</p>
                                <p className="text-[10px] font-normal text-[#176B52]">
                                  {ptx.providerPayoutAccountSnapshot?.summaryLabel ||
                                    translateStatus(ptx.providerLegStatus, language)}
                                </p>
                              </td>
                              <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-[#176B52]">
                                {translateStatus(ptx.status, language)}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPaymentDetailsModal({ transaction: ptx });
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-[#176B52]/30 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-semibold text-[#176B52] hover:bg-emerald-100"
                                >
                                  <Receipt className="h-3 w-3" />
                                  {copy.detailsBtn}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {inspectDocModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B3A]/70 p-3 sm:p-4">
          <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-[#172B3A]/10 px-4 sm:px-5 py-3">
              <p className="font-display text-sm font-semibold text-[#172B3A] truncate">
                {inspectDocModal.title}
              </p>
              <button
                type="button"
                onClick={() => setInspectDocModal(null)}
                aria-label={copy.closeDocAria}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-[#F4F6F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto bg-[#F4F6F5] p-3 sm:p-4">
              <img
                src={inspectDocModal.url}
                alt={inspectDocModal.title}
                className="max-h-[70vh] w-full rounded-lg object-contain"
              />
            </div>
          </div>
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
        viewerRole={isAdmin || dbUser?.isAdmin ? 'ADMIN' : 'RECEIVER'}
        language={language}
        onClose={() => setPaymentDetailsModal(null)}
      />
    </div>
  );
};
