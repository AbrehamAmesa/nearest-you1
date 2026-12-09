import type { Category } from '../types/nearestyou.ts';

export type AppLanguage = 'en' | 'am' | 'om';

export const LANGUAGE_LABELS: Record<AppLanguage, string> = {
  en: 'English',
  am: 'አማርኛ',
  om: 'Afaan Oromoo',
};

const NOTIFICATION_ACTION_LABELS: Record<AppLanguage, Record<string, string>> = {
  en: {},
  am: {
    'Open Payment Details': 'የክፍያ ዝርዝር ክፈት',
    'Open Message': 'መልዕክት ክፈት',
    'Open Contract': 'ውል ክፈት',
    'Open Orders': 'ትዕዛዞችን ክፈት',
    'Review Order': 'ትዕዛዙን ይገምግሙ',
    'View Order': 'ትዕዛዝ ይመልከቱ',
    'View Request': 'ጥያቄ ይመልከቱ',
    'View Booking': 'ቦታ ማስያዣ ይመልከቱ',
    'Review Applicant': 'አመልካቹን ይገምግሙ',
    'View Application': 'ማመልከቻ ይመልከቱ',
    'Open Dispatch': 'የማድረሻ ጉዞ ክፈት',
    'View Delivery': 'ማድረሻውን ይመልከቱ',
    'View Activity': 'እንቅስቃሴ ይመልከቱ',
    'View Bookings': 'ቦታ ማስያዣዎችን ይመልከቱ',
    'View Applications': 'ማመልከቻዎችን ይመልከቱ',
  },
  om: {
    'Open Payment Details': 'Bal’ina Kaffaltii Bani',
    'Open Message': 'Ergaa Bani',
    'Open Contract': 'Waliigaltee Bani',
    'Open Orders': 'Ajajoota Bani',
    'Review Order': 'Ajaja Ilaali',
    'View Order': 'Ajaja Ilaali',
    'View Request': 'Gaaffii Ilaali',
    'View Booking': 'Qabannaa Ilaali',
    'Review Applicant': 'Iyyataa Ilaali',
    'View Application': 'Iyyannoo Ilaali',
    'Open Dispatch': 'Ergaa Bani',
    'View Delivery': 'Geejjiba Ilaali',
    'View Activity': 'Sochii Ilaali',
    'View Bookings': 'Qabannoowwan Ilaali',
    'View Applications': 'Iyyannoowwan Ilaali',
  },
};

export function translateNotificationAction(label: string, lang: AppLanguage): string {
  return NOTIFICATION_ACTION_LABELS[lang][label] || label;
}

const CATEGORY_OM_BY_SLUG: Record<string, string> = {
  'shops-retail': 'Suuqiiwwanii fi Daldala',
  'food-dining': 'Mana Nyaataa fi Dhugaatii',
  'restaurants-food': 'Mana Nyaataa fi Dhugaatii',
  'home-services': 'Tajaajila Manaa fi Teeknikaa',
  'delivery-transport': 'Ergaa fi Geejjiba',
  'rentals-property': 'Kireessuu Qabeenyaa',
  rentals: 'Kireessuu Qabeenyaa fi Konkolaataa',
  'jobs-workforce': 'Hojii fi Ogummaa',
  'workforce-jobs': 'Hojii fi Humna Namaa',
  healthcare: 'Fayyaa fi Faarmaasii',
  'education-events': 'Barnootaa fi Qophii',
  education: 'Barnootaa fi Leenjii',
  events: 'Qophii fi Bashannana',
};

export function getCategoryLabel(cat: Category | undefined, lang: AppLanguage, fallback = ''): string {
  if (!cat) return fallback;
  if (lang === 'am') return cat.nameAm || cat.name;
  if (lang === 'om') return cat.nameOm || CATEGORY_OM_BY_SLUG[cat.slug] || cat.name;
  return cat.name;
}

export function getDocumentLabel(
  doc: { documentName: string; documentNameAm?: string | null; documentNameOm?: string | null } | undefined,
  lang: AppLanguage
): string {
  if (!doc) return '';
  if (lang === 'am') return doc.documentNameAm || doc.documentName;
  if (lang === 'om') return doc.documentNameOm || doc.documentName;
  return doc.documentName;
}

export function formatPricingModelLabel(model?: string | null, lang: AppLanguage = 'en'): string {
  const key = (model || '').toUpperCase();
  const labels = TRANSLATIONS[lang]?.discover || TRANSLATIONS.en.discover;
  const extra = TRANSLATIONS[lang]?.jobSeeker || TRANSLATIONS.en.jobSeeker;
  switch (key) {
    case 'ONE_TIME_CONTRACT':
      return labels.oneTimeContract;
    case 'FULL_TIME':
      return labels.fullTime;
    case 'PER_HOUR':
      return labels.perHour;
    case 'PER_DAY':
      return extra.perDay;
    case 'PER_MONTH':
      return extra.perMonth;
    case 'PER_SESSION':
      return lang === 'am' ? 'በክፍለ ጊዜ' : lang === 'om' ? 'Marsaan' : 'Per Session';
    case 'PER_UNIT':
      return lang === 'am' ? 'በእቃ' : lang === 'om' ? 'Tokkoon' : 'Per Unit';
    case 'CALCULATED':
      return lang === 'am' ? 'የተሰላ ዋጋ' : lang === 'om' ? 'Gatii Shallagame' : 'Calculated Rate';
    case 'FIXED':
      return lang === 'am' ? 'ቋሚ ዋጋ' : lang === 'om' ? 'Gatii Dhaabbataa' : 'Fixed Price';
    case 'NEGOTIABLE':
      return labels.negotiable;
    case 'SALARY_RANGE':
      return lang === 'am' ? 'የደመወዝ ክልል' : lang === 'om' ? 'Daangaa Mindaa' : 'Salary Range';
    default:
      return (model || 'FIXED').replace(/_/g, ' ');
  }
}

export function getStoredAppLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem('ny_lang');
    return saved === 'am' || saved === 'om' ? saved : 'en';
  } catch {
    return 'en';
  }
}

const STATUS_LABELS: Record<string, { en: string; am: string; om: string }> = {
  ACTIVE: { en: 'Active', am: 'ንቁ', om: 'Hojjetaa' },
  INACTIVE: { en: 'Inactive', am: 'የቦዘነ', om: 'Dhaabbate' },
  DRAFT: { en: 'Draft', am: 'ረቂቅ', om: 'Wixinee' },
  PAUSED: { en: 'Paused', am: 'የቆመ', om: 'Dhaabame' },
  SUSPENDED: { en: 'Suspended', am: 'የታገደ', om: 'Dhorkame' },
  APPROVED: { en: 'Approved', am: 'የተፈቀደ', om: 'Hayyamame' },
  PENDING: { en: 'Pending', am: 'በመጠባበቅ ላይ', om: 'Eeggataa Jira' },
  PENDING_PEER_AUTH: { en: 'Pending Peer QR', am: 'የQR ማረጋገጫ በመጠባበቅ ላይ', om: 'QR Hiriyaa Eeggataa' },
  PENDING_APPROVAL: { en: 'Pending Approval', am: 'ማጽደቅ በመጠባበቅ ላይ', om: 'Mirkaneessa Eeggataa' },
  VERIFIED: { en: 'Verified', am: 'የተረጋገጠ', om: 'Mirkaneeffame' },
  REJECTED: { en: 'Rejected', am: 'ውድቅ የተደረገ', om: 'Didame' },
  REVOKED: { en: 'Revoked', am: 'የተሰረዘ', om: 'Haqame' },
  UNREGISTERED: { en: 'Unregistered', am: 'ያልተመዘገበ', om: 'Hin Galmoofne' },
  NOT_STARTED: { en: 'Not Started', am: 'አልተጀመረም', om: 'Hin Jalqabamne' },
  PASSED: { en: 'Passed', am: 'አልፏል', om: 'Darbeera' },
  OFFERED: { en: 'Offered', am: 'የቀረበ', om: 'Dhiyaate' },
  COUNTERED: { en: 'Countered', am: 'ተቃራኒ ዋጋ የቀረበ', om: 'Deebiin Dhiyaate' },
  ACCEPTED: { en: 'Accepted', am: 'ተቀባይነት ያገኘ', om: 'Fudhatame' },
  IN_PROGRESS: { en: 'In Progress', am: 'በሂደት ላይ', om: 'Adeemsa Irra' },
  COMPLETED: { en: 'Completed', am: 'ተጠናቋል', om: 'Xumurame' },
  DECLINED: { en: 'Declined', am: 'ውድቅ ተደርጓል', om: 'Didameera' },
  WITHDRAWN: { en: 'Withdrawn', am: 'ተመልሷል', om: 'Deebi’eera' },
  CANCELLED: { en: 'Cancelled', am: 'ተሰርዟል', om: 'Haqameera' },
  FORMING: { en: 'Forming Group', am: 'ቡድን በመመስረት ላይ', om: 'Garee Ijaaraa Jira' },
  READY_FOR_DISPATCH: { en: 'Ready for Dispatch', am: 'ለመላክ ዝግጁ', om: 'Ergaaf Qophaa’aa' },
  DISPATCHED: { en: 'Dispatched', am: 'ተልኳል', om: 'Bobbaafameera' },
  ASSIGNED: { en: 'Partner Assigned', am: 'አሽከርካሪ ተመድቧል', om: 'Konkolaachisaan Ramadame' },
  PICKED_UP: { en: 'Picked Up', am: 'ተወስዷል', om: 'Fudhatameera' },
  IN_TRANSIT: { en: 'In Transit', am: 'በመንገድ ላይ', om: 'Daandii Irra' },
  DELIVERED: { en: 'Delivered', am: 'ደርሷል', om: 'Ga’eera' },
  DISPUTED: { en: 'Disputed', am: 'አለመግባባት', om: 'Waldhabdee' },
  OPEN: { en: 'Open', am: 'ክፍት', om: 'Banaa' },
  REQUESTED: { en: 'Requested', am: 'ተጠይቋል', om: 'Gaafatame' },
  QUOTED: { en: 'Quoted', am: 'ዋጋ ቀርቧል', om: 'Gatiin Dhiyaate' },
  PREPARING: { en: 'Preparing', am: 'በዝግጅት ላይ', om: 'Qophaa’aa Jira' },
  READY: { en: 'Ready', am: 'ዝግጁ', om: 'Qophaa’aa' },
  OUT_FOR_DELIVERY: { en: 'Out for Delivery', am: 'ለመድረስ በመንገድ ላይ', om: 'Ergaa Irratti' },
  PAID: { en: 'Paid', am: 'ተከፍሏል', om: 'Kaffalame' },
  EXPIRED: { en: 'Expired', am: 'ጊዜው አልፏል', om: 'Yeroon Darbe' },
  PENDING_PAYMENT: { en: 'Pending Payment', am: 'ክፍያ በመጠባበቅ ላይ', om: 'Kaffaltii Eeggataa' },
  SUCCESSFUL: { en: 'Successful', am: 'ተሳክቷል', om: 'Milkaa’e' },
  FAILED: { en: 'Failed', am: 'አልተሳካም', om: 'Hin Milkoofne' },
  AWAITING_PAYMENT: { en: 'Awaiting Payment', am: 'ክፍያ በመጠባበቅ ላይ', om: 'Kaffaltii Eeggataa' },
  HELD_IN_ESCROW: { en: 'Held in Escrow', am: 'በኤስክሮ የተያዘ', om: 'Eeskroo Keessa' },
  RELEASED: { en: 'Released', am: 'ተለቋል', om: 'Gadhiifame' },
  REFUNDED: { en: 'Refunded', am: 'ተመላሽ ተደርጓል', om: 'Deebi’e' },
  FROZEN_DISPUTE: { en: 'Frozen (Dispute)', am: 'ታግዷል (አለመግባባት)', om: 'Dhaabbate (Waldhabdee)' },
  AVAILABLE: { en: 'Available', am: 'ዝግጁ', om: 'Qophaa’aa' },
  UNAVAILABLE: { en: 'Unavailable', am: 'ዝግጁ አይደለም', om: 'Hin Jiru' },
  OUT_OF_STOCK: { en: 'Out of Stock', am: 'አልቋል', om: 'Dhumeera' },
  SHORTLISTED: { en: 'Shortlisted', am: 'ተመርጧል', om: 'Filatame' },
  HIRED: { en: 'Hired', am: 'ተቀጥሯል', om: 'Qacarame' },
  RESOLVED: { en: 'Resolved', am: 'ተፈቷል', om: 'Furmaata Argate' },
  CONFIRMED: { en: 'Confirmed', am: 'ተረጋግጧል', om: 'Mirkanaa’e' },
  SETTLED: { en: 'Settled', am: 'ተከፍሏል', om: 'Kaffalame' },
  INTERVIEW_SCHEDULED: { en: 'Interview Scheduled', am: 'ቃለ መጠይቅ ተይዟል', om: 'Af-gaaffiin Qabame' },
  PENDING_ADMIN_APPROVAL: { en: 'Pending Admin Approval', am: 'የአስተዳዳሪ ማጽደቅ በመጠባበቅ ላይ', om: 'Hayyama Bulchaa Eeggataa' },
  PICKUP: { en: 'Pickup', am: 'ከሱቅ መውሰድ', om: 'Suuqiidhaa Fudhachuu' },
  DELIVERY: { en: 'Delivery', am: 'ማድረስ', om: 'Ergaa' },
  ORDER: { en: 'Order', am: 'ትዕዛዝ', om: 'Ajaja' },
  BOOKING: { en: 'Booking', am: 'ቀጠሮ', om: 'Qabannaa' },
  RIDE: { en: 'Ride', am: 'ጉዞ', om: 'Imala' },
  GOODS: { en: 'Goods', am: 'እቃ', om: 'Meeshaa' },
  STANDARD: { en: 'Standard', am: 'መደበኛ', om: 'Idilee' },
  GROUPED: { en: 'Grouped', am: 'የቡድን', om: 'Garee' },
  ONLINE: { en: 'Online', am: 'ኦንላይን', om: 'Toora Irra' },
  CASH: { en: 'Cash', am: 'ጥሬ ገንዘብ', om: 'Maallaqa Callaa' },
  CASH_ON_DELIVERY: { en: 'Cash on Delivery', am: 'ሲደርስ በጥሬ ገንዘብ', om: 'Yoo Ga’u Callaadhaan' },
  TELEBIRR: { en: 'Telebirr', am: 'ቴሌብር', om: 'Telebirr' },
  CBE_BIRR: { en: 'CBE Birr', am: 'CBE ብር', om: 'CBE Birr' },
  DIGITAL_BANK: { en: 'Digital Bank', am: 'ዲጂታል ባንክ', om: 'Baankii Diijitaalaa' },
  CHAPA: { en: 'Chapa', am: 'ቻፓ', om: 'Chapa' },
  PAYO: { en: 'Payo', am: 'ፓዮ', om: 'Payo' },
  REASSIGNED: { en: 'Reassigned', am: 'እንደገና ተመድቧል', om: 'Irra Deebiin Ramadame' },
  SPLIT_SETTLEMENT: { en: 'Split Settlement', am: 'የተከፋፈለ ክፍያ', om: 'Kaffaltii Qoodame' },
  REFUND_SENDER: { en: 'Refund Sender', am: 'ለላኪ ተመላሽ', om: 'Ergaaf Deebisi' },
  RELEASE_DRIVER: { en: 'Release to Driver', am: 'ለአሽከርካሪ ልቀቅ', om: 'Konkolaachisaaf Gadhiisi' },
  REASSIGN_DRIVER: { en: 'Reassign Driver', am: 'አሽከርካሪ ቀይር', om: 'Konkolaachisaa Jijjiiri' },
  EQUAL_SPLIT: { en: 'Equal Split', am: 'እኩል ክፍፍል', om: 'Qoodinsa Walqixaa' },
  DISTANCE_WEIGHTED: { en: 'Distance Weighted', am: 'በርቀት መጠን', om: 'Akka Fageenyaatti' },
  BASE_PLUS_MARGINAL: { en: 'Base + Marginal Share', am: 'መነሻ + ተጨማሪ ድርሻ', om: 'Bu’uura + Dabala' },
};

export function translateStatus(status?: string | null, lang: AppLanguage = 'en'): string {
  const key = (status || '').trim().toUpperCase().replace(/\s+/g, '_');
  if (!key) return '';
  const hit = STATUS_LABELS[key];
  if (hit) return hit[lang];
  return key.replace(/_/g, ' ');
}

const ROLE_LABELS: Record<string, { en: string; am: string; om: string }> = {
  CUSTOMER: { en: 'Customer', am: 'ደንበኛ', om: 'Maamila' },
  PROVIDER: { en: 'Provider', am: 'አገልግሎት ሰጪ', om: 'Kennituu' },
  BUSINESS_OWNER: { en: 'Business Owner', am: 'የንግድ ባለቤት', om: 'Abbaa Daldalaa' },
  DELIVERY_PARTNER: { en: 'Delivery Partner', am: 'የመላኪያ አጋር', om: 'Hiriyaa Ergaa' },
  PEER_VOUCHER: { en: 'Peer Voucher', am: 'የQR አረጋጋጭ', om: 'Mirkaneessaa QR' },
  PROVIDER_APPROVER: { en: 'Provider Approver', am: 'የአገልግሎት ሰጪ አጽዳቂ', om: 'Mirkaneessaa Ogeessaa' },
  ADMIN: { en: 'Admin', am: 'አስተዳዳሪ', om: 'Bulchaa' },
  SUPER_ADMIN: { en: 'Super Admin', am: 'ዋና አስተዳዳሪ', om: 'Bulchaa Olaanaa' },
};

export function translateRole(role?: string | null, lang: AppLanguage = 'en'): string {
  const key = (role || '').trim().toUpperCase().replace(/\s+/g, '_');
  if (!key) return '';
  const hit = ROLE_LABELS[key];
  if (hit) return hit[lang];
  return key.replace(/_/g, ' ');
}

interface Translations {
  nav: {
    discover: string;
    delivery: string;
    activity: string;
    business: string;
    admin: string;
    signIn: string;
    signUp: string;
    profile: string;
    languageLabel: string;
  };
  common: {
    close: string;
    cancel: string;
    save: string;
    saving: string;
    edit: string;
    delete: string;
    confirmDelete: string;
    remove: string;
    refresh: string;
    loading: string;
    loadingWorkspace: string;
    retry: string;
    search: string;
    clear: string;
    view: string;
    openMessage: string;
    markAllRead: string;
    clearRead: string;
    noNotifications: string;
    noNotificationsHint: string;
    markAsRead: string;
    read: string;
    notificationsTitle: string;
    unread: string;
    footerLeft: string;
    footerRight: string;
    itemSingular: string;
    itemPlural: string;
    inCart: string;
    tapToCheckout: string;
    addedPrefix: string;
    verified: string;
    pending: string;
    active: string;
    inactive: string;
    available: string;
    unavailable: string;
    free: string;
  };
  discover: {
    locationHeader: string;
    becomeProvider: string;
    heroTitle: string;
    heroSubtitle: string;
    searchPlaceholder: string;
    radius: string;
    allAddis: string;
    allLocations: string;
    locationNotUpdatedHint: string;
    requestCourier: string;
    heroImageBadge: string;
    heroImageCaption: string;
    allServices: string;
    viewCards: string;
    viewSplit: string;
    viewMap: string;
    compare: string;
    cart: string;
    hideFilters: string;
    showFilters: string;
    matchingListings: string;
    liveProvidersNear: string;
    reset: string;
    sortDistance: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
    sortRating: string;
    sortNewest: string;
    serviceType: string;
    allTypes: string;
    pricingModel: string;
    allPricingModels: string;
    minPrice: string;
    maxPrice: string;
    minRating: string;
    anyRating: string;
    approvedOnly: string;
    faydaVerifiedOnly: string;
    liveGpsOnly: string;
    availableNow: string;
    deliverySupported: string;
    discountedOnly: string;
    resultsHeading: string;
    mapHeading: string;
    noResults: string;
    noResultsHint: string;
    resetAll: string;
    addToCart: string;
    viewApply: string;
    reserveDates: string;
    calculateBook: string;
    bookNow: string;
    comparing: string;
    addCompare: string;
    liveGps: string;
    faydaLiveVerified: string;
    detectedLocationLabel: string;
    detectingLocation: string;
    refreshGps: string;
    recommendedTitle: string;
    recommendedSubtitle: string;
    nearestFirstBadge: string;
    kmAway: string;
    liveProvidersNearby: string;
    scanImageBtn: string;
    openCameraBtn: string;
    imageModalTitle: string;
    imageModalSubtitle: string;
    tabCamera: string;
    tabUpload: string;
    captureSearch: string;
    analyzingImage: string;
    visualMatchBanner: string;
    clearImageSearch: string;
    retakePhoto: string;
    switchCamera: string;
    chooseImageFile: string;
    scanSelectedImage: string;
    advertiseSelf: string;
    jobSeekerBadge: string;
    hireContact: string;
    negotiable: string;
    contactMessage: string;
    liveChat: string;
    writeReply: string;
    oneTimeContract: string;
    fullTime: string;
    perHour: string;
  };
  delivery: {
    title: string;
    subtitle: string;
    tabCustomer: string;
    tabPartner: string;
    tabTrackLive: string;
    independentDelivery: string;
    passengerRide: string;
    pickupTitle: string;
    destinationTitle: string;
    selectFromMapPlaces: string;
    pinOnMap: string;
    searchMapPlaces: string;
    distanceFromMap: string;
    calculatingRoute: string;
    packageDetails: string;
    receiverName: string;
    receiverPhone: string;
    declaredValue: string;
    vehicleCategory: string;
    standard: string;
    express: string;
    confirmDelivery: string;
    confirmRide: string;
    signInToConfirm: string;
    fareBreakdownTitle: string;
    fareBreakdownSubtitle: string;
    baseFee: string;
    distanceCharge: string;
    expressSurcharge: string;
    vatLabel: string;
    guaranteedTotal: string;
    antiTheftTitle: string;
    antiTheft1: string;
    antiTheft2: string;
    antiTheft3: string;
    antiTheft4: string;
    partnerQueueTitle: string;
    partnerQueueSubtitle: string;
    acceptJob: string;
    confirmPickupOtp: string;
    confirmDeliveryOtp: string;
    reportTheftFreeze: string;
    escrowStatus: string;
    pickupOtpLabel: string;
    deliveryOtpLabel: string;
    deliveryChoiceTitle: string;
    standardChoice: string;
    groupChoice: string;
    standardDesc: string;
    groupDesc: string;
    calculatingGroupShare: string;
    matchingBatch: string;
    newBatch: string;
    savePrefix: string;
    lowerFeeSuffix: string;
    groupRoutesTitle: string;
    claimGroupRoute: string;
    claimingRoute: string;
    stopNumberLabel: string;
    verifyStopOtp: string;
    matchRadiusLabel: string;
    updateGpsBtn: string;
  };
  activity: {
    title: string;
    subtitle: string;
    signInPromptTitle: string;
    signInPromptDesc: string;
    signInBtn: string;
    tabOrders: string;
    tabBookings: string;
    tabDeliveries: string;
    tabJobs: string;
    tabMessages: string;
    tabSaved: string;
    liveChat: string;
    escrowHeld: string;
    pickupOtpHint: string;
    deliveryOtpHint: string;
    reportTheftBtn: string;
    disputeFrozenBadge: string;
  };
  profileModal: {
    titleFallback: string;
    tabProfile: string;
    tabPayout: string;
    tabSecurity: string;
    tabRoles: string;
    profilePhoto: string;
    uploadPhoto: string;
    removePhoto: string;
    fullNameLabel: string;
    phoneNumber: string;
    defaultSubCity: string;
    preferredLanguage: string;
    saveProfile: string;
    savingProfile: string;
    payoutHeading: string;
    payoutDesc: string;
    chapaSubaccountId: string;
    ethiopianBank: string;
    loadingBanks: string;
    accountNumber: string;
    accountHolderName: string;
    telebirrNumber: string;
    payoHandle: string;
    preferredGateway: string;
    bothGateways: string;
    chapaSplit: string;
    payoDirect: string;
    savePayout: string;
    savingPayout: string;
    connectedSignIn: string;
    emailPassword: string;
    googleAccount: string;
    changePassword: string;
    addPassword: string;
    currentPassword: string;
    newPasswordMin: string;
    confirmNewPassword: string;
    updatePassword: string;
    setPassword: string;
    updating: string;
    emailResetLink: string;
    accountStatus: string;
    providerKyc: string;
    livenessCheck: string;
    faydaId: string;
    memberSince: string;
    activeRoles: string;
    providerKycQr: string;
    myActivity: string;
    signOut: string;
    signingOut: string;
  };
  cart: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyDesc: string;
    fulfillmentOption: string;
    doorDelivery: string;
    storePickup: string;
    deliveryAddressLabel: string;
    deliveryAddressPlaceholder: string;
    deliverySpeedSharing: string;
    calculatingShare: string;
    standardDelivery: string;
    directSingleTrip: string;
    groupDelivery: string;
    sharedSameRoad: string;
    joiningBatch: string;
    newBatch: string;
    lowerFee: string;
    vendorSubtotal: string;
    discountSavings: string;
    deliveryLabel: string;
    providerCovered: string;
    groupRoadShare: string;
    beyondFreeKm: string;
    storePickupShort: string;
    freeZero: string;
    groupDeliverySavings: string;
    taxFromSeller: string;
    taxBuyerMixed: string;
    taxBuyer: string;
    noTaxAdded: string;
    vendorOrderTotal: string;
    withoutDelivery: string;
    acceptanceTime: string;
    foodRequestNote: string;
    immediateAcceptNote: string;
    orderRequestNote: string;
    returnLossLabel: string;
    returnableWithin: string;
    itemLoss: string;
    nonRefundableFee: string;
    deliveryRefunded: string;
    noDeliveryFee: string;
    totalBuyerLoss: string;
    refund: string;
    nonReturnableFinalSale: string;
    ethiopianPaymentMethod: string;
    chapaDesc: string;
    payoDesc: string;
    sameRoadSavings: string;
    combinedCheckoutTotal: string;
    vendorOrderSingular: string;
    vendorOrderPlural: string;
    confirmAndPay: string;
    processingOrders: string;
    signInToCheckout: string;
    chapaSplitPay: string;
    payoDirect: string;
    telebirr: string;
    cbeBirr: string;
    bankTransfer: string;
    cashOnDelivery: string;
  };
  compare: {
    title: string;
    subtitle: string;
    emptyHint: string;
    attribute: string;
    remove: string;
    provider: string;
    distance: string;
    displayedPrice: string;
    pricingModel: string;
    additionalFees: string;
    none: string;
    deliveryAcceptance: string;
    directContract: string;
    withDelivery: string;
    withoutDelivery: string;
    buyerPaysDelivery: string;
    orderRequest: string;
    immediateAccept: string;
    sellerAccept: string;
    taxVat: string;
    perServiceAgreement: string;
    taxFromSeller: string;
    taxFromBuyer: string;
    unsatisfiedReturnLoss: string;
    perContractTerms: string;
    lossesDeliveryFee: string;
    deliveryRefunded: string;
    nonReturnableLoss: string;
    ratingAvailability: string;
    viewEditMyAd: string;
    inspectProceed: string;
  };
  jobSeeker: {
    title: string;
    subtitle: string;
    headlineRole: string;
    headlinePlaceholder: string;
    workCategory: string;
    searchableDesc: string;
    descPlaceholder: string;
    keySkills: string;
    skillsPlaceholder: string;
    expAvailability: string;
    expPlaceholder: string;
    expectedRate: string;
    negotiableQuote: string;
    engagementType: string;
    oneTimeContract: string;
    fullTime: string;
    perHour: string;
    perDay: string;
    perMonth: string;
    amountEtb: string;
    phoneNumber: string;
    subCity: string;
    landmark: string;
    coordinates: string;
    photosLabel: string;
    uploadCv: string;
    youtubeLink: string;
    publishBtn: string;
    publishingBtn: string;
    myAdsTitle: string;
    refreshing: string;
    noAdsYet: string;
    editBtn: string;
    negotiable: string;
  };
  business: {
    portalTitle: string;
    providerBadge: string;
    viewAsDiscoverer: string;
    viewAsProvider: string;
    sectionStorefront: string;
    sectionFinance: string;
    sectionTrust: string;
    tabCatalog: string;
    tabOrders: string;
    tabBookings: string;
    tabMessages: string;
    tabRecruitment: string;
    tabPayouts: string;
    tabRegister: string;
    tabKyc: string;
    tabPeerVouch: string;
    tabApprovals: string;
    newListingBtn: string;
    closeComposer: string;
    activeListings: string;
    pendingOrders: string;
    totalBookings: string;
    netEarnings: string;
    registerBusinessBtn: string;
    broadcastGps: string;
    savePayoutAccount: string;
  };
  admin: {
    title: string;
    subtitle: string;
    tabRequirements: string;
    tabProviderKyc: string;
    tabBusinessesUsers: string;
    tabCategories: string;
    tabPolicy: string;
    tabTaxReport: string;
    tabAudit: string;
    taxReportTitle: string;
    taxReportSubtitle: string;
    exportCsv: string;
    printReport: string;
    refreshReport: string;
    totalTaxDue: string;
    vatCollected: string;
    whtCollected: string;
    taxableBase: string;
    digitalCompliance: string;
    escrowHeldKpi: string;
    taxpayerBreakdownTitle: string;
    fiscalLedgerTitle: string;
    disputesQueueTitle: string;
    resolveRefund: string;
    resolveRelease: string;
    step1Title: string;
    step2Title: string;
    registerDocBtn: string;
    updateDocBtn: string;
    cancelEditBtn: string;
    mapDocBtn: string;
    updateReqBtn: string;
    confirmDeleteBtn: string;
    addCategoryBtn: string;
    updateCategoryBtn: string;
    savePolicyBtn: string;
    saveGovernanceBtn: string;
    saveCommissionAccountBtn: string;
    saveGroupPolicyBtn: string;
    forceDispatchBtn: string;
    auditLogsTitle: string;
    activeAdminLabel: string;
    configuredAdminsLabel: string;
    frozenDisputesSuffix: string;
    dismissMessageAria: string;
    allPaymentMethods: string;
    allTaxpayers: string;
    fromDate: string;
    toDate: string;
    paymentChannel: string;
    taxpayerBusiness: string;
    aggregatingTaxLedger: string;
    noFrozenDisputes: string;
    noAuditLogs: string;
    unassigned: string;
  };
  presence: {
    activeNow: string;
    minutesAgo: string;
    hoursAgo: string;
    daysAgo: string;
    offline: string;
    approxClockMin: string;
    confirmedOnAccept: string;
  };
  authErrors: {
    bannerPrefix: string;
    dismiss: string;
    serviceUnavailable: string;
    domainUnauthorized: string;
    invalidCredential: string;
    emailInUse: string;
    weakPassword: string;
    invalidEmail: string;
    tooManyRequests: string;
    requiresRecentLogin: string;
    accountExistsDiffCred: string;
    networkFailed: string;
    popupBlocked: string;
    popupClosed: string;
    operationNotAllowed: string;
    fallbackFailed: string;
  };
  notifications: {
    moreUnreadSingular: string;
    moreUnreadPlural: string;
    viewAll: string;
    markAllRead: string;
    unreadMessage: string;
    unreadOffer: string;
    unreadAlert: string;
    unreadNotification: string;
    markRead: string;
    openMessage: string;
    open: string;
    staysVisibleHint: string;
    readAndDismiss: string;
  };
  chat: {
    playPauseVoice: string;
    voiceLabel: string;
    defaultTitle: string;
    defaultPlaceholder: string;
    micUnavailable: string;
    micDenied: string;
    sendingVoiceFailed: string;
    sendMsgFailed: string;
    signInPrompt: string;
    selfAdNotice: string;
    liveBadge: string;
    connectingBadge: string;
    loadingConversation: string;
    noMessagesYet: string;
    voiceHintPlaceholder: string;
    senderProvider: string;
    senderAdmin: string;
    senderCustomer: string;
    youLabel: string;
    recordingVoice: string;
    stopSendVoice: string;
    recordVoiceAria: string;
    sendingBtn: string;
    sendBtn: string;
    contractOffersHeading: string;
  };
  contracts: {
    heading: string;
    oneClickHint: string;
    createBtn: string;
    hideForm: string;
    signInPrompt: string;
    typeFixed: string;
    typePerHour: string;
    typeOneTime: string;
    typeFullTime: string;
    typePerDay: string;
    typePerMonth: string;
    schedCompletion: string;
    schedMilestone: string;
    schedMonthly: string;
    schedHourly: string;
    titleLabel: string;
    titlePlaceholder: string;
    typeLabel: string;
    priceLabel: string;
    scheduleLabel: string;
    startDateLabel: string;
    endDateLabel: string;
    deliverablesLabel: string;
    deliverablesPlaceholder: string;
    sendOfferBtn: string;
    sendingOfferBtn: string;
    emptyMsg: string;
    serviceGiverLabel: string;
    clientLabel: string;
    deliverablesPrefix: string;
    timelinePrefix: string;
    tbd: string;
    openTimeline: string;
    notePrefix: string;
    awaitingOther: string;
    withdrawOffer: string;
    acceptContract: string;
    counterOfferBtn: string;
    declineBtn: string;
    counterPriceLabel: string;
    counterNotePlaceholder: string;
    sendCounterBtn: string;
    startWorkBtn: string;
    markCompletedBtn: string;
    contractCompleted: string;
    statusUpdated: string;
    titlePriceRequired: string;
    offerSent: string;
    couldNotSend: string;
    counterPositiveRequired: string;
    counterSent: string;
    couldNotCounter: string;
    couldNotUpdate: string;
  };
  map: {
    servicePopup: string;
    openMapTitle: string;
    greenLiveGps: string;
    amberStorefront: string;
    centerMyGps: string;
    realTimeActive: string;
    useRealTimeGps: string;
    gpsNotSupported: string;
    capturingGps: string;
    gpsCapturedSuccess: string;
    gpsErrorPrefix: string;
    gpsPrompt: string;
    pinnedPopup: string;
    driverTelemetryTitle: string;
    gpsActiveStatus: string;
    waitingDriverGps: string;
    routeHubLabel: string;
    stopPrefix: string;
    assignedPartnerLive: string;
    routeCorridorLabel: string;
    stopsUnit: string;
    osrmRouteLabel: string;
    osrmFallbackHint: string;
    pickupPrefix: string;
    destinationPrefix: string;
    loadingKnownLocations: string;
    selectKnownLocation: string;
    pinPrefix: string;
  };
  listingVisual: {
    companyLogo: string;
    cvAttached: string;
    cvIncluded: string;
    introVideo: string;
    youtubeIntro: string;
    viewImage: string;
    prevImage: string;
    nextImage: string;
    types: {
      PRODUCT: string;
      FOOD: string;
      SERVICE: string;
      RENTAL: string;
      JOB: string;
      HEALTHCARE: string;
      EDUCATION: string;
      TRANSPORT: string;
      JOB_SEEKER: string;
    };
  };
}

export const TRANSLATIONS: Record<AppLanguage, Translations> = {
  en: {
    nav: {
      discover: 'Discover',
      delivery: 'Deliveries',
      activity: 'My Activity',
      business: 'Business Portal',
      admin: 'Admin',
      signIn: 'Sign In',
      signUp: 'Sign Up',
      profile: 'Profile',
      languageLabel: 'Language',
    },
    common: {
      close: 'Close',
      cancel: 'Cancel',
      save: 'Save',
      saving: 'Saving...',
      edit: 'Edit',
      delete: 'Delete',
      confirmDelete: 'Confirm Delete',
      remove: 'Remove',
      refresh: 'Refresh',
      loading: 'Loading...',
      loadingWorkspace: 'Loading workspace...',
      retry: 'Retry',
      search: 'Search',
      clear: 'Clear',
      view: 'View',
      openMessage: 'Open Message',
      markAllRead: 'Mark all read',
      clearRead: 'Clear read',
      noNotifications: 'No notifications yet',
      noNotificationsHint: 'Delivered messages, offers, and updates stay here until you mark them as read.',
      markAsRead: 'Mark as read',
      read: 'Read',
      notificationsTitle: 'Notifications',
      unread: 'unread',
      footerLeft: 'Nearest You — Everything You Need, Just Around You · Addis Ababa, Ethiopia',
      footerRight: 'Fayda ID Verified · Real-Time Service Locations · ETB Currency',
      itemSingular: 'item',
      itemPlural: 'items',
      inCart: 'in Cart',
      tapToCheckout: 'Tap to Checkout',
      addedPrefix: 'Added',
      verified: 'Verified',
      pending: 'Pending',
      active: 'ACTIVE',
      inactive: 'INACTIVE',
      available: 'AVAILABLE',
      unavailable: 'UNAVAILABLE',
      free: 'FREE',
    },
    discover: {
      locationHeader: 'Addis Ababa, Ethiopia · Real-Time GPS & Fayda Verified',
      becomeProvider: 'Become a Provider',
      heroTitle: 'Everything you need, just around you.',
      heroSubtitle:
        'Discover Fayda-verified providers, live GPS-tracked services, shops, restaurants, rentals, healthcare, and local jobs across Addis Ababa — every listing with upfront ETB pricing.',
      searchPlaceholder: 'Search service, landmark, woreda, business, or license...',
      radius: 'Radius:',
      allAddis: 'All Addis',
      allLocations: 'All',
      locationNotUpdatedHint: 'Showing available listings · Update Exact GPS to sort nearest first',
      requestCourier: 'Request Courier or Ride Estimate',
      heroImageBadge: 'Fayda ID · Live Biometric Check · Real-Time Map',
      heroImageCaption:
        'Every provider passes Fayda verification, live liveness checks, and pins their real-time location.',
      allServices: 'All Services',
      viewCards: 'Cards',
      viewSplit: 'Split View',
      viewMap: 'Live Map',
      compare: 'Compare',
      cart: 'Cart',
      hideFilters: 'Hide Advanced Filters',
      showFilters: 'Show Advanced Filters',
      matchingListings: 'matching listings',
      liveProvidersNear: 'live providers near',
      reset: 'Reset',
      sortDistance: 'Sort: Nearest Distance',
      sortPriceAsc: 'Sort: Lowest Price (ETB)',
      sortPriceDesc: 'Sort: Highest Price (ETB)',
      sortRating: 'Sort: Highest Rating',
      sortNewest: 'Sort: Newly Published',
      serviceType: 'Service / Listing Type',
      allTypes: 'All Types',
      pricingModel: 'Pricing Model',
      allPricingModels: 'All Pricing Models',
      minPrice: 'Min Price (ETB)',
      maxPrice: 'Max Price (ETB)',
      minRating: 'Minimum Rating',
      anyRating: 'Any Rating',
      approvedOnly: 'Approved Businesses Only',
      faydaVerifiedOnly: 'Fayda & Liveness Verified',
      liveGpsOnly: 'Real-Time Live GPS Only',
      availableNow: 'Available Now',
      deliverySupported: 'Delivery Supported',
      discountedOnly: 'Discounted Offers Only',
      resultsHeading: 'Matching Services & Listings',
      mapHeading: 'Real-Time Service Map',
      noResults: 'No matching listings found',
      noResultsHint: 'Try clearing a price/rating filter or widening your radius to All Addis.',
      resetAll: 'Reset All Filters',
      addToCart: 'Add to Cart',
      viewApply: 'View & Apply',
      reserveDates: 'Reserve Dates',
      calculateBook: 'Calculate & Book',
      bookNow: 'Book Now',
      comparing: 'Comparing',
      addCompare: '+ Compare',
      liveGps: 'Live GPS',
      faydaLiveVerified: 'Fayda & Live Verified',
      detectedLocationLabel: 'Your Current Location',
      detectingLocation: 'Detecting your exact location...',
      refreshGps: 'Update Exact GPS',
      recommendedTitle: 'Recommended Near You Now',
      recommendedSubtitle:
        'Picked automatically from your backend-resolved current location before you search.',
      nearestFirstBadge: 'Nearest first',
      kmAway: 'km away',
      liveProvidersNearby: 'live providers near you',
      scanImageBtn: 'Scan Image',
      openCameraBtn: 'Camera',
      imageModalTitle: 'Search by Image or Camera',
      imageModalSubtitle:
        'Open your camera or scan an image of any item, shop sign, or service to find the nearest matches.',
      tabCamera: 'Open Camera',
      tabUpload: 'Scan / Upload Image',
      captureSearch: 'Capture & Find Nearest',
      analyzingImage: 'Scanning image & finding nearest matches...',
      visualMatchBanner: 'Visual Scan Match',
      clearImageSearch: 'Clear Image Search',
      retakePhoto: 'Retake',
      switchCamera: 'Flip Camera',
      chooseImageFile: 'Choose Image or Scan Photo',
      scanSelectedImage: 'Find Nearest Matches',
      advertiseSelf: 'Advertise Yourself (Job Seeker)',
      jobSeekerBadge: 'Individual Job Seeker',
      hireContact: 'Contact & Message',
      negotiable: 'Negotiable',
      contactMessage: 'Contact & Message',
      liveChat: 'Live Chat',
      writeReply: 'Write a message to reply...',
      oneTimeContract: 'One-Time Contract',
      fullTime: 'Full-Time',
      perHour: 'Per Hour',
    },
    delivery: {
      title: 'Delivery & Transportation Dispatch',
      subtitle:
        'Select pickup & destination from OpenStreetMap or drop pins to auto-calculate route kilometers, protected by Escrow + Dual-OTP anti-theft verification.',
      tabCustomer: 'Request Delivery / Ride',
      tabPartner: 'Partner & Driver Console',
      tabTrackLive: 'Track Driver Live',
      independentDelivery: 'Independent Delivery',
      passengerRide: 'Passenger Ride / Taxi',
      pickupTitle: 'Start / Pickup Location',
      destinationTitle: 'Destination Location',
      selectFromMapPlaces: 'Known Addis Map Places',
      pinOnMap: 'Click Map to Pin',
      searchMapPlaces: 'Search OpenStreetMap place or street in Ethiopia...',
      distanceFromMap: 'Calculated Map Distance',
      calculatingRoute: 'Computing free OSRM driving route kilometers...',
      packageDetails: 'Package Description, Seal & Weight',
      receiverName: 'Authorized Receiver Full Name',
      receiverPhone: 'Receiver Phone (for Handover OTP)',
      declaredValue: 'Declared Item Value (ETB)',
      vehicleCategory: 'Vehicle Category',
      standard: 'Standard',
      express: 'Express Priority',
      confirmDelivery: 'Confirm Escrow Delivery',
      confirmRide: 'Confirm Protected Ride',
      signInToConfirm: 'Sign In to Confirm',
      fareBreakdownTitle: 'Transparent Fare & Tax Breakdown',
      fareBreakdownSubtitle:
        'Calculated live from OSRM road distance + platform policy including 15% VAT.',
      baseFee: 'Base fee',
      distanceCharge: 'Distance charge',
      expressSurcharge: 'Express surcharge',
      vatLabel: 'VAT (15%)',
      guaranteedTotal: 'Guaranteed Total Fare',
      antiTheftTitle: 'Anti-Theft Escrow & Dual-OTP Protection',
      antiTheft1: 'Only Fayda + Liveness verified drivers can accept dispatch jobs.',
      antiTheft2: 'Payment is held in Platform Escrow until physical handover is verified.',
      antiTheft3: 'Driver must enter Sender Pickup OTP at collection to prevent ghost pickups.',
      antiTheft4: 'Driver must enter Receiver Delivery OTP at drop-off before escrow releases.',
      partnerQueueTitle: 'Verified Partner Dispatch Queue',
      partnerQueueSubtitle:
        'Accept open jobs, verify Sender Pickup OTP, and enter Receiver Delivery OTP to release escrow.',
      acceptJob: 'Accept Job',
      confirmPickupOtp: 'Verify Pickup OTP',
      confirmDeliveryOtp: 'Release Escrow via Receiver OTP',
      reportTheftFreeze: 'Freeze Escrow / Report Issue',
      escrowStatus: 'Escrow',
      pickupOtpLabel: 'Pickup OTP',
      deliveryOtpLabel: 'Receiver OTP',
      deliveryChoiceTitle: 'Smart Delivery Option (Individual vs Same-Road Group)',
      standardChoice: 'Standard Delivery',
      groupChoice: 'Group Delivery (Shared Road)',
      standardDesc: 'Dedicated individual trip directly to your destination',
      groupDesc: 'Share route cost with nearby orders along the same road',
      calculatingGroupShare: 'Finding same-road delivery groups...',
      matchingBatch: 'Joining open road batch',
      newBatch: 'Starting new road batch',
      savePrefix: 'Save',
      lowerFeeSuffix: 'lower fee',
      groupRoutesTitle: 'Same-Road Grouped Route Batches',
      claimGroupRoute: 'Accept Multi-Stop Group Route',
      claimingRoute: 'Claiming Group Route...',
      stopNumberLabel: 'Stop',
      verifyStopOtp: 'Verify Stop OTP',
      matchRadiusLabel: 'Match radius',
      updateGpsBtn: 'Refresh GPS',
    },
    activity: {
      title: 'My Orders, Bookings & Escrow Dispatch',
      subtitle:
        'Track ETB fiscal receipts, dual-OTP handover codes, active bookings, and freeze escrow in case of theft or fraud.',
      signInPromptTitle: 'Your Orders, Bookings & Activity',
      signInPromptDesc:
        'Sign in with Email & Password or Google to view vendor orders, pickup/delivery security OTP codes, bookings, and job applications.',
      signInBtn: 'Sign In / Sign Up',
      tabOrders: 'Orders',
      tabBookings: 'Bookings & Rentals',
      tabDeliveries: 'Deliveries & Escrow',
      tabJobs: 'Jobs',
      tabMessages: 'Live Chat & Messages',
      tabSaved: 'Saved',
      liveChat: 'Live Chat',
      escrowHeld: 'Escrow Protection',
      pickupOtpHint: 'Share with driver ONLY when handing over parcel:',
      deliveryOtpHint: 'Send privately to Receiver to unlock driver payout on arrival:',
      reportTheftBtn: 'Report Theft / Freeze Escrow',
      disputeFrozenBadge: 'ESCROW FROZEN · UNDER ADMIN INVESTIGATION',
    },
    profileModal: {
      titleFallback: 'Account Profile',
      tabProfile: 'Edit Profile',
      tabPayout: 'Payout Account',
      tabSecurity: 'Security',
      tabRoles: 'Roles & KYC',
      profilePhoto: 'Profile Photo',
      uploadPhoto: 'Upload Photo',
      removePhoto: 'Remove',
      fullNameLabel: 'Full Name *',
      phoneNumber: 'Phone Number',
      defaultSubCity: 'Default Sub-City',
      preferredLanguage: 'Preferred Language',
      saveProfile: 'Save Profile Changes',
      savingProfile: 'Saving Profile...',
      payoutHeading: 'Your Own Sales & Earnings Collection Account',
      payoutDesc:
        'Earnings from your deliveries, rides, or individual services settle into this account via Chapa & Payo.',
      chapaSubaccountId: 'Chapa Subaccount ID',
      ethiopianBank: 'Ethiopian Bank',
      loadingBanks: 'Loading banks...',
      accountNumber: 'Account Number',
      accountHolderName: 'Account Holder Name',
      telebirrNumber: 'Telebirr Number',
      payoHandle: 'Payo Account / Handle',
      preferredGateway: 'Preferred Gateway',
      bothGateways: 'Both Chapa & Payo',
      chapaSplit: 'Chapa Split Pay',
      payoDirect: 'Payo Direct',
      savePayout: 'Save Own Payout Account',
      savingPayout: 'Saving & Provisioning Chapa Subaccount...',
      connectedSignIn: 'Connected Sign-In Methods',
      emailPassword: 'Email & Password',
      googleAccount: 'Google Account',
      changePassword: 'Change Account Password',
      addPassword: 'Add Email & Password Sign-In to This Account',
      currentPassword: 'Current Password',
      newPasswordMin: 'New Password (min 6 chars)',
      confirmNewPassword: 'Confirm New Password',
      updatePassword: 'Update Password',
      setPassword: 'Set Password',
      updating: 'Updating...',
      emailResetLink: 'Email Reset Link',
      accountStatus: 'Account Status',
      providerKyc: 'Provider KYC',
      livenessCheck: 'Alive / Liveness Check',
      faydaId: 'Fayda ID',
      memberSince: 'Member Since',
      activeRoles: 'Active Platform Roles',
      providerKycQr: 'Provider KYC & QR',
      myActivity: 'My Activity',
      signOut: 'Sign Out',
      signingOut: 'Signing out...',
    },
    cart: {
      title: 'Multi-Vendor Cart & Checkout',
      subtitle: 'Grouped by vendor with transparent ETB pricing and delivery fees',
      emptyTitle: 'Your cart is empty',
      emptyDesc:
        'Add retail products or restaurant dishes from verified nearby vendors to compare and check out.',
      fulfillmentOption: 'Fulfillment Option',
      doorDelivery: 'Door-to-Door Delivery',
      storePickup: 'Vendor Store Pickup',
      deliveryAddressLabel: 'Delivery Landmark / Address',
      deliveryAddressPlaceholder: 'e.g., Bole Medhanialem, Building 4, Floor 2',
      deliverySpeedSharing: 'Delivery Speed & Cost Sharing',
      calculatingShare: 'Calculating road share...',
      standardDelivery: 'Standard Delivery',
      directSingleTrip: 'Direct single-order trip',
      groupDelivery: 'Group Delivery',
      sharedSameRoad: 'Shared same-road route batching',
      joiningBatch: 'Joining batch',
      newBatch: 'New batch',
      lowerFee: 'lower fee',
      vendorSubtotal: 'Vendor subtotal',
      discountSavings: 'Discount savings',
      deliveryLabel: 'Delivery',
      providerCovered: 'Provider covered',
      groupRoadShare: 'Group Road Share',
      beyondFreeKm: 'buyer pays beyond free range',
      storePickupShort: 'Store Pickup',
      freeZero: 'FREE (0 ETB)',
      groupDeliverySavings: 'Group delivery savings',
      taxFromSeller: 'Tax / VAT (From Seller — Included in price)',
      taxBuyerMixed: 'on buyer-taxed items',
      taxBuyer: 'Paid by buyer',
      noTaxAdded: '0.00 ETB (No tax added)',
      vendorOrderTotal: 'Vendor order total',
      withoutDelivery: 'Without Delivery — Store Pickup Only at',
      acceptanceTime: 'Acceptance & Time:',
      foodRequestNote: 'Food Order Request — Seller accepts & confirms prep & delivery clock time.',
      immediateAcceptNote: 'Immediate Acceptance — Ready & deliverable on schedule.',
      orderRequestNote: 'Order Request — Seller reviews & confirms ready & delivery time.',
      returnLossLabel: 'If Unsatisfied (Return Loss):',
      returnableWithin: 'Returnable within',
      itemLoss: 'Item loss',
      nonRefundableFee: 'Delivery fee non-refundable/lost',
      deliveryRefunded: 'Delivery fee refunded',
      noDeliveryFee: 'No delivery fee',
      totalBuyerLoss: 'Total buyer loss',
      refund: 'Refund',
      nonReturnableFinalSale: 'Non-Returnable (Final Sale) — Buyer loses 100%',
      ethiopianPaymentMethod: 'Ethiopian Payment Method',
      chapaDesc:
        'Chapa Checkout supports Telebirr, CBE Birr, local Ethiopian banks, and cards with server-side payment verification.',
      payoDesc:
        'Payo Direct lets you complete a verified Ethiopian bank transfer with automatic payment confirmation.',
      sameRoadSavings: 'Same-Road Group Savings',
      combinedCheckoutTotal: 'Combined Checkout Total',
      vendorOrderSingular: 'vendor order',
      vendorOrderPlural: 'vendor orders',
      confirmAndPay: 'Confirm & Pay',
      processingOrders: 'Processing Vendor Orders...',
      signInToCheckout: 'Sign In to Checkout',
      chapaSplitPay: 'Chapa Split Pay',
      payoDirect: 'Payo Direct',
      telebirr: 'Telebirr',
      cbeBirr: 'CBE Birr',
      bankTransfer: 'Bank Transfer',
      cashOnDelivery: 'Cash on Delivery',
    },
    compare: {
      title: 'Side-by-Side Price & Service Comparison',
      subtitle: 'Transparent comparison across base rate, pricing unit, extra fees, and distance',
      emptyHint: 'Select up to 3 listings using "+ Compare" to inspect prices side by side.',
      attribute: 'Attribute',
      remove: 'Remove',
      provider: 'Provider',
      distance: 'Distance',
      displayedPrice: 'Displayed Price',
      pricingModel: 'Pricing Model',
      additionalFees: 'Additional Fees / Deposit',
      none: 'None',
      deliveryAcceptance: 'Delivery & Acceptance',
      directContract: 'Direct Contact & Service Contract',
      withDelivery: 'With Delivery',
      withoutDelivery: 'Without Delivery (Pickup Only)',
      buyerPaysDelivery: 'Buyer pays delivery',
      orderRequest: 'Order Request',
      immediateAccept: 'Immediate Accept',
      sellerAccept: 'Seller Accept',
      taxVat: 'Tax / VAT',
      perServiceAgreement: 'Per Service Agreement',
      taxFromSeller: 'From Seller (Buyer pays visible amount only)',
      taxFromBuyer: 'From Buyer (+VAT added at checkout)',
      unsatisfiedReturnLoss: 'If Unsatisfied (Return Loss)',
      perContractTerms: 'Per Service Contract Terms',
      lossesDeliveryFee: 'Loses delivery fee',
      deliveryRefunded: 'Delivery refunded',
      nonReturnableLoss: 'Non-Returnable (100% loss)',
      ratingAvailability: 'Rating & Availability',
      viewEditMyAd: 'View / Edit My Ad',
      inspectProceed: 'Inspect & Proceed',
    },
    jobSeeker: {
      title: 'Advertise Yourself as an Individual Job Seeker',
      subtitle:
        'No business license required — employers searching words in your description find you nearest-first.',
      headlineRole: 'Headline / Role You Seek',
      headlinePlaceholder: 'e.g., Certified Electrician & Solar Technician',
      workCategory: 'Work Category',
      searchableDesc: 'Detailed Searchable Description (Skills, Experience, Tools, Languages)',
      descPlaceholder:
        'Describe what work you do, years of experience, tools you have, neighborhoods you cover, and languages spoken.',
      keySkills: 'Key Skills (searchable keywords)',
      skillsPlaceholder: 'e.g., Wiring, Plumbing, Tile Work, Welding, Driving',
      expAvailability: 'Experience & Availability',
      expPlaceholder: 'e.g., 4 yrs experience · Full-time or daily shift',
      expectedRate: 'Expected Rate / Pay (ETB)',
      negotiableQuote: 'Negotiable / Quote on contact',
      engagementType: 'Service Delivering / Engagement Type',
      oneTimeContract: 'One-Time Contract',
      fullTime: 'Full-Time',
      perHour: 'Per Hour Payment',
      perDay: 'Per Day',
      perMonth: 'Per Month',
      amountEtb: 'Amount (ETB)',
      phoneNumber: 'Phone Number',
      subCity: 'Sub-City',
      landmark: 'Neighborhood / Landmark',
      coordinates: 'Location Coordinates',
      photosLabel: 'Photos',
      uploadCv: 'Upload CV (Optional)',
      youtubeLink: 'YouTube intro link (optional)',
      publishBtn: 'Publish Job Seeker Advertisement',
      publishingBtn: 'Publishing Advertisement...',
      myAdsTitle: 'My Job Seeker Advertisements',
      refreshing: 'Refreshing...',
      noAdsYet: 'You have not published any personal job seeker advertisements yet.',
      editBtn: 'Edit',
      negotiable: 'Negotiable',
    },
    business: {
      portalTitle: 'Business Portal Management',
      providerBadge: 'Provider Mode',
      viewAsDiscoverer: 'View as Discoverer',
      viewAsProvider: 'View as Provider',
      sectionStorefront: 'Storefront & Operations',
      sectionFinance: 'Business & Finance',
      sectionTrust: 'Trust & Verification',
      tabCatalog: 'Catalog & Pricing',
      tabOrders: 'Orders & Fulfillment',
      tabBookings: 'Bookings & Quotes',
      tabMessages: 'Messages & Live Chat',
      tabRecruitment: 'Recruitment Pipeline',
      tabPayouts: 'Payouts & Ledger',
      tabRegister: 'Businesses & Locations',
      tabKyc: 'Provider KYC',
      tabPeerVouch: 'Authenticate Peer (QR)',
      tabApprovals: 'Provider Approvals',
      newListingBtn: 'Add Listing',
      closeComposer: 'Close Composer',
      activeListings: 'Active Listings',
      pendingOrders: 'Pending Orders',
      totalBookings: 'Bookings',
      netEarnings: 'Net Earnings',
      registerBusinessBtn: 'Register Business & Pin Location',
      broadcastGps: 'Broadcast Live GPS Now',
      savePayoutAccount: 'Save Business Payout Account',
    },
    admin: {
      title: 'Platform Administration Console',
      subtitle:
        'Configure service documents, verify Fayda KYC, resolve escrow disputes, and export Government Tax Reports.',
      tabRequirements: 'Service Requirements',
      tabProviderKyc: 'Provider KYC Queue',
      tabBusinessesUsers: 'Businesses & Admin Users',
      tabCategories: 'Categories',
      tabPolicy: 'Pricing & Group Policy',
      tabTaxReport: 'Government Tax Report',
      tabAudit: 'Audit Logs',
      taxReportTitle: 'Government Tax Control & Revenue Report (MoR / ERCA)',
      taxReportSubtitle:
        'Real-time VAT (15%), Withholding Tax (2% on >=3,000 ETB), Digital vs Cash compliance, and fiscal receipt ledger.',
      exportCsv: 'Download Fiscal CSV',
      printReport: 'Print Official Report',
      refreshReport: 'Refresh Data',
      totalTaxDue: 'Total Tax Payable to Govt',
      vatCollected: 'VAT Output (15%)',
      whtCollected: 'Withholding Tax (2%)',
      taxableBase: 'Total Taxable Base',
      digitalCompliance: 'Digital Payment Traceability',
      escrowHeldKpi: 'Escrow Held / Frozen',
      taxpayerBreakdownTitle: 'Registered Taxpayer / Business Fiscal Summary',
      fiscalLedgerTitle: 'Itemized Government Fiscal Receipt Ledger',
      disputesQueueTitle: 'Anti-Theft Escrow Dispute Resolution Queue',
      resolveRefund: 'Refund Sender (Theft/Failure Confirmed)',
      resolveRelease: 'Release to Driver (Valid Delivery)',
      step1Title: 'Step 1: Register Master Document Type',
      step2Title: 'Step 2: Map Document Types to Service Categories',
      registerDocBtn: 'Register Document Type',
      updateDocBtn: 'Update Document Type',
      cancelEditBtn: 'Cancel Edit',
      mapDocBtn: 'Map to Service Category',
      updateReqBtn: 'Save Requirement Changes',
      confirmDeleteBtn: 'Confirm Delete',
      addCategoryBtn: 'Create Service Category',
      updateCategoryBtn: 'Save Category Changes',
      savePolicyBtn: 'Save Pricing & Matching Policy',
      saveGovernanceBtn: 'Save Peer QR Governance',
      saveCommissionAccountBtn: 'Save Commission Collection Account',
      saveGroupPolicyBtn: 'Save Smart Group Delivery Policy',
      forceDispatchBtn: 'Force Dispatch Now',
      auditLogsTitle: 'Immutable Platform Audit Trail',
      activeAdminLabel: 'Active Admin:',
      configuredAdminsLabel: 'Configured Admins',
      frozenDisputesSuffix: 'Frozen Escrow Dispute(s)',
      dismissMessageAria: 'Dismiss message',
      allPaymentMethods: 'All Payment Methods',
      allTaxpayers: 'All Registered Businesses & Couriers',
      fromDate: 'From Date',
      toDate: 'To Date',
      paymentChannel: 'Payment Channel',
      taxpayerBusiness: 'Taxpayer / Business',
      aggregatingTaxLedger: 'Aggregating government tax ledger...',
      noFrozenDisputes: 'No frozen delivery or conflict disputes currently pending investigation.',
      noAuditLogs: 'No audit actions logged yet.',
      unassigned: 'Unassigned',
    },
    presence: {
      activeNow: 'Active now (last minute)',
      minutesAgo: 'm ago',
      hoursAgo: 'h ago',
      daysAgo: 'd ago',
      offline: 'Offline',
      approxClockMin: 'min (by clock)',
      confirmedOnAccept: 'Confirmed upon acceptance',
    },
    authErrors: {
      bannerPrefix: 'Authentication issue:',
      dismiss: 'Dismiss',
      serviceUnavailable: 'Authentication service is temporarily unavailable.',
      domainUnauthorized: 'Unauthorized domain. Please contact support or verify your app domain.',
      invalidCredential: 'Incorrect email or password.',
      emailInUse: 'An account with this email already exists. Try signing in instead.',
      weakPassword: 'Password must be at least 6 characters long.',
      invalidEmail: 'Please enter a valid email address.',
      tooManyRequests: 'Too many attempts. Please wait a few moments and try again.',
      requiresRecentLogin: 'For security, please sign out and sign in again before changing your password.',
      accountExistsDiffCred: 'This email is already associated with another sign-in method.',
      networkFailed: 'Network error during authentication. Check your internet connection.',
      popupBlocked: 'Popup was blocked by your browser. Please allow popups for Google sign-in.',
      popupClosed: 'Sign-in window was closed before completion.',
      operationNotAllowed: 'This sign-in method is not enabled yet.',
      fallbackFailed: 'Authentication failed. Please try again.',
    },
    notifications: {
      moreUnreadSingular: 'more unread notification',
      moreUnreadPlural: 'more unread notifications',
      viewAll: 'View All',
      markAllRead: 'Mark all read',
      unreadMessage: 'Unread Message',
      unreadOffer: 'Unread Offer / Request',
      unreadAlert: 'Unread Alert',
      unreadNotification: 'Unread Notification',
      markRead: 'Mark read',
      openMessage: 'Open Message',
      open: 'Open',
      staysVisibleHint: 'Stays visible until marked as read',
      readAndDismiss: 'Read & Dismiss',
    },
    chat: {
      playPauseVoice: 'Play or pause voice message',
      voiceLabel: 'Voice',
      defaultTitle: 'Live Chat',
      defaultPlaceholder: 'Write a message to reply...',
      micUnavailable: 'Microphone audio recording is unavailable on this browser.',
      micDenied: 'Microphone permission was denied. Enable mic access to send voice messages.',
      sendingVoiceFailed: 'Could not send voice message.',
      sendMsgFailed: 'Could not send message.',
      signInPrompt: 'Sign in to start a real-time chat conversation.',
      selfAdNotice: 'This is your advertisement. Incoming client inquiries appear in Business Portal → Messages & Live Chat.',
      liveBadge: 'Live',
      connectingBadge: 'Connecting',
      loadingConversation: 'Loading conversation...',
      noMessagesYet: 'No messages yet',
      voiceHintPlaceholder: 'Write a message or tap the mic button...',
      senderProvider: 'Provider',
      senderAdmin: 'Admin',
      senderCustomer: 'Customer',
      youLabel: 'You',
      recordingVoice: 'Recording voice...',
      stopSendVoice: 'Stop & Send',
      recordVoiceAria: 'Record voice message',
      sendingBtn: 'Sending...',
      sendBtn: 'Send',
      contractOffersHeading: 'Contract Offers & Acceptance',
    },
    contracts: {
      heading: 'Service Contract & Offer Agreement',
      oneClickHint: 'Send a formal contract offer or accept with one click',
      createBtn: '+ Create Contract Offer',
      hideForm: 'Hide Offer Form',
      signInPrompt: 'Sign in to send or accept a binding service contract offer.',
      typeFixed: 'Fixed Price Service',
      typePerHour: 'Per-Hour Rate',
      typeOneTime: 'One-Time Contract',
      typeFullTime: 'Full-Time Hiring',
      typePerDay: 'Per-Day Contract',
      typePerMonth: 'Monthly Retainer',
      schedCompletion: 'Upon Completion',
      schedMilestone: '50% Advance / 50% Final',
      schedMonthly: 'Monthly Billing',
      schedHourly: 'Hourly Billing',
      titleLabel: 'Contract Title / Service Scope *',
      titlePlaceholder: 'e.g., Full Apartment Electrical Wiring',
      typeLabel: 'Engagement / Pricing Type',
      priceLabel: 'Offered Price (ETB) *',
      scheduleLabel: 'Payment Schedule',
      startDateLabel: 'Start Date',
      endDateLabel: 'End Date (Optional)',
      deliverablesLabel: 'Deliverables & Terms',
      deliverablesPlaceholder: 'Key deliverables, materials, warranty or shift hours...',
      sendOfferBtn: 'Send Formal Contract Offer',
      sendingOfferBtn: 'Sending Contract Offer...',
      emptyMsg: 'No formal contract offers sent on this thread yet. Click "+ Create Contract Offer" to propose fixed, per-hour, one-time, or full-time terms.',
      serviceGiverLabel: 'Service Giver:',
      clientLabel: 'Client:',
      deliverablesPrefix: 'Deliverables:',
      timelinePrefix: 'Timeline:',
      tbd: 'TBD',
      openTimeline: 'Open',
      notePrefix: 'Note:',
      awaitingOther: 'Offer sent · Awaiting response from other party',
      withdrawOffer: 'Withdraw Offer',
      acceptContract: 'Accept Contract',
      counterOfferBtn: 'Counter Offer',
      declineBtn: 'Decline',
      counterPriceLabel: 'Proposed Counter Price (ETB)',
      counterNotePlaceholder: 'Reason or revised terms...',
      sendCounterBtn: 'Send Counter-Offer',
      startWorkBtn: 'Start Work (In Progress)',
      markCompletedBtn: 'Mark Work Completed',
      contractCompleted: 'Contract Completed',
      statusUpdated: 'updated to',
      titlePriceRequired: 'Enter a contract title and a valid positive price in ETB.',
      offerSent: 'Contract offer sent to the other party.',
      couldNotSend: 'Could not send contract offer.',
      counterPositiveRequired: 'Enter a positive counter-offer price in ETB.',
      counterSent: 'Counter-offer sent.',
      couldNotCounter: 'Could not send counter-offer.',
      couldNotUpdate: 'Could not update contract.',
    },
    map: {
      servicePopup: 'Service',
      openMapTitle: 'Real-Time OpenStreetMap',
      greenLiveGps: 'Green: Live GPS',
      amberStorefront: 'Amber: Storefront',
      centerMyGps: 'Center on My GPS',
      realTimeActive: 'Real-Time Active',
      useRealTimeGps: 'Use Real-Time GPS',
      gpsNotSupported: 'GPS is not supported in this browser.',
      capturingGps: 'Capturing real-time GPS coordinates...',
      gpsCapturedSuccess: 'Real-time GPS captured',
      gpsErrorPrefix: 'Could not capture GPS',
      gpsPrompt: 'Click "Use Real-Time GPS" or click the map to pin exact location.',
      pinnedPopup: 'Pinned',
      driverTelemetryTitle: 'Live Driver Telemetry',
      gpsActiveStatus: 'GPS ACTIVE',
      waitingDriverGps: 'Waiting for driver GPS signal...',
      routeHubLabel: 'Route Hub',
      stopPrefix: 'Stop',
      assignedPartnerLive: 'Assigned Partner · Live Position',
      routeCorridorLabel: 'Optimized Road Corridor',
      stopsUnit: 'stops',
      osrmRouteLabel: 'OSRM route',
      osrmFallbackHint: 'Using straight-line road estimate (OSRM offline fallback).',
      pickupPrefix: 'Pickup:',
      destinationPrefix: 'Destination:',
      loadingKnownLocations: 'Loading known locations...',
      selectKnownLocation: 'Select Known Location',
      pinPrefix: 'Pin:',
    },
    listingVisual: {
      companyLogo: 'Company Logo',
      cvAttached: 'CV Attached',
      cvIncluded: 'CV Included',
      introVideo: 'Intro Video',
      youtubeIntro: 'YouTube Intro',
      viewImage: 'View image',
      prevImage: 'Previous image',
      nextImage: 'Next image',
      types: {
        PRODUCT: 'Product',
        FOOD: 'Food & Dining',
        SERVICE: 'Service',
        RENTAL: 'Rental',
        JOB: 'Job Vacancy',
        HEALTHCARE: 'Healthcare',
        EDUCATION: 'Education',
        TRANSPORT: 'Transport',
        JOB_SEEKER: 'Job Seeker',
      },
    },
  },
  am: {
    nav: {
      discover: 'አገልግሎት ፈልግ',
      delivery: 'ትራንስፖርት እና መላኪያ',
      activity: 'እንቅስቃሴዬ',
      business: 'የንግድ ፖርታል',
      admin: 'አስተዳዳሪ',
      signIn: 'ግባ',
      signUp: 'ተመዝገብ',
      profile: 'መገለጫ',
      languageLabel: 'ቋንቋ',
    },
    common: {
      close: 'ዝጋ',
      cancel: 'ሰርዝ',
      save: 'አስቀምጥ',
      saving: 'በማስቀመጥ ላይ...',
      edit: 'አስተካክል',
      delete: 'ሰርዝ',
      confirmDelete: 'መሰረዙን አረጋግጥ',
      remove: 'አስወግድ',
      refresh: 'አድስ',
      loading: 'በመጫን ላይ...',
      loadingWorkspace: 'ገጹን በመጫን ላይ...',
      retry: 'እንደገና ሞክር',
      search: 'ፈልግ',
      clear: 'አጽዳ',
      view: 'ተመልከት',
      openMessage: 'መልዕክት ክፈት',
      markAllRead: 'ሁሉንም የተነበበ አድርግ',
      clearRead: 'የተነበቡትን አጽዳ',
      noNotifications: 'እስካሁን ማሳወቂያ የለም',
      noNotificationsHint: 'መልዕክቶች፣ ቅናሾች እና መረጃዎች የተነበቡ እስኪደረጉ ድረስ እዚህ ይቆያሉ።',
      markAsRead: 'እንደተነበበ ምልክት አድርግ',
      read: 'ተነቧል',
      notificationsTitle: 'ማሳወቂያዎች',
      unread: 'ያልተነበበ',
      footerLeft: 'Nearest You — የሚፈልጉት ሁሉ፣ በአቅራቢያዎ · አዲስ አበባ፣ ኢትዮጵያ',
      footerRight: 'በፋይዳ መታወቂያ የተረጋገጠ · ቀጥታ የአገልግሎት ቦታዎች · የኢትዮጵያ ብር (ETB)',
      itemSingular: 'እቃ',
      itemPlural: 'እቃዎች',
      inCart: 'በጋሪ ውስጥ',
      tapToCheckout: 'ለመክፈል ይንኩ',
      addedPrefix: 'ተጨምሯል',
      verified: 'የተረጋገጠ',
      pending: 'በመጠባበቅ ላይ',
      active: 'ንቁ',
      inactive: 'የቦዘነ',
      available: 'ዝግጁ',
      unavailable: 'ዝግጁ አይደለም',
      free: 'ነፃ',
    },
    discover: {
      locationHeader: 'አዲስ አበባ፣ ኢትዮጵያ · በፋይዳ መታወቂያ እና ቀጥታ ጂፒኤስ የተረጋገጠ',
      becomeProvider: 'አገልግሎት ሰጪ ይሁኑ',
      heroTitle: 'የሚፈልጉት ሁሉ፣ በአቅራቢያዎ።',
      heroSubtitle:
        'በፋይዳ የተረጋገጡ አገልግሎት ሰጪዎችን፣ ሱቆችን፣ ምግብ ቤቶችን፣ ኪራዮችን፣ ጤና እና የስራ እድሎችን በአዲስ አበባ ውስጥ በግልጽ የብር ዋጋ ያግኙ።',
      searchPlaceholder: 'አገልግሎት፣ አካባቢ፣ ወረዳ፣ ንግድ ወይም ፈቃድ ይፈልጉ...',
      radius: 'ርቀት:',
      allAddis: 'መላው አዲስ አበባ',
      allLocations: 'ሁሉም',
      locationNotUpdatedHint: 'ያሉ አገልግሎቶች እየታዩ ነው · በቅርብ ርቀት ለመደርደር ትክክለኛ ጂፒኤስ ያድሱ',
      requestCourier: 'የመላኪያ ወይም የጉዞ ዋጋ አስላ',
      heroImageBadge: 'ፋይዳ መታወቂያ · የህይወት ማረጋገጫ · ቀጥታ ካርታ',
      heroImageCaption:
        'እያንዳንዱ አገልግሎት ሰጪ በፋይዳ እና በቀጥታ ካሜራ ተረጋግጦ ቦታውን በካርታ ላይ ያስመዘግባል።',
      allServices: 'ሁሉም አገልግሎቶች',
      viewCards: 'ካርዶች',
      viewSplit: 'ካርድ + ካርታ',
      viewMap: 'ቀጥታ ካርታ',
      compare: 'አወዳድር',
      cart: 'ጋሪ',
      hideFilters: 'ተጨማሪ ማጣሪያዎችን ደብቅ',
      showFilters: 'ተጨማሪ ማጣሪያዎችን አሳይ',
      matchingListings: 'የተገኙ ውጤቶች',
      liveProvidersNear: 'ቀጥታ አገልግሎት ሰጪዎች በ',
      reset: 'ዳግም አስጀምር',
      sortDistance: 'ቅደም ተከተል: በቅርብ ርቀት',
      sortPriceAsc: 'ቅደም ተከተል: ዝቅተኛ ዋጋ (ETB)',
      sortPriceDesc: 'ቅደም ተከተል: ከፍተኛ ዋጋ (ETB)',
      sortRating: 'ቅደም ተከተል: ከፍተኛ ደረጃ',
      sortNewest: 'ቅደም ተከተል: አዲስ የወጡ',
      serviceType: 'የአገልግሎት አይነት',
      allTypes: 'ሁሉም አይነቶች',
      pricingModel: 'የዋጋ አሰላል',
      allPricingModels: 'ሁሉም የዋጋ አሰላሎች',
      minPrice: 'ዝቅተኛ ዋጋ (ETB)',
      maxPrice: 'ከፍተኛ ዋጋ (ETB)',
      minRating: 'ዝቅተኛ ደረጃ',
      anyRating: 'ማንኛውም ደረጃ',
      approvedOnly: 'የተፈቀዱ ንግዶች ብቻ',
      faydaVerifiedOnly: 'ፋይዳ እና ህይወት የተረጋገጠ',
      liveGpsOnly: 'ቀጥታ ጂፒኤስ ያላቸው ብቻ',
      availableNow: 'አሁን ዝግጁ የሆኑ',
      deliverySupported: 'መላኪያ ያላቸው',
      discountedOnly: 'ቅናሽ ያላቸው ብቻ',
      resultsHeading: 'የተገኙ አገልግሎቶች እና ምርቶች',
      mapHeading: 'የቀጥታ ካርታ እይታ',
      noResults: 'ምንም ተዛማጅ ውጤት አልተገኘም',
      noResultsHint: 'የዋጋ ማጣሪያውን ይቀንሱ ወይም ርቀቱን ወደ መላው አዲስ አበባ ያስፉ።',
      resetAll: 'ማጣሪያዎችን ሁሉ አጽዳ',
      addToCart: 'ወደ ጋሪ ጨምር',
      viewApply: 'ይመልከቱ እና ያመልክቱ',
      reserveDates: 'ቀን ይያዙ',
      calculateBook: 'አስልተው ይዘዙ',
      bookNow: 'አሁን ይዘዙ',
      comparing: 'በንጽጽር ላይ',
      addCompare: '+ አወዳድር',
      liveGps: 'ቀጥታ ጂፒኤስ',
      faydaLiveVerified: 'በፋይዳ የተረጋገጠ',
      detectedLocationLabel: 'የአሁኑ ቦታዎ',
      detectingLocation: 'ትክክለኛ ቦታዎን በማወቅ ላይ...',
      refreshGps: 'ትክክለኛ ጂፒኤስ አድስ',
      recommendedTitle: 'በአሁኑ ቦታዎ አቅራቢያ የተመከሩ',
      recommendedSubtitle: 'ፍለጋ ከመጀመርዎ በፊት አሁን ባሉበት ትክክለኛ ቦታ መሰረት የተመረጡ አገልግሎቶች።',
      nearestFirstBadge: 'ቅርብ የሆኑት መጀመሪያ',
      kmAway: 'ኪ.ሜ ርቀት',
      liveProvidersNearby: 'ቀጥታ አገልግሎት ሰጪዎች በአቅራቢያዎ',
      scanImageBtn: 'ምስል ቃኝ',
      openCameraBtn: 'ካሜራ',
      imageModalTitle: 'በምስል ወይም በካሜራ ፈልግ',
      imageModalSubtitle:
        'ካሜራ ይክፈቱ ወይም የማንኛውም እቃ ወይም አገልግሎት ምስል ይቃኙ፤ ቅርብ የሆኑ አገልግሎቶችን መጀመሪያ ያሳያል።',
      tabCamera: 'ካሜራ ክፈት',
      tabUpload: 'ምስል ቃኝ / ምረጥ',
      captureSearch: 'አንሳና ቅርብ የሆኑትን ፈልግ',
      analyzingImage: 'ምስሉን በመቃኘት ቅርብ የሆኑትን በመፈለግ ላይ...',
      visualMatchBanner: 'የምስል ፍለጋ ውጤት',
      clearImageSearch: 'የምስል ፍለጋ አጽዳ',
      retakePhoto: 'እንደገና አንሳ',
      switchCamera: 'ካሜራ ቀይር',
      chooseImageFile: 'ምስል ይምረጡ ወይም ይቃኙ',
      scanSelectedImage: 'ቅርብ አገልግሎቶችን ፈልግ',
      advertiseSelf: 'ራስዎን ያስተዋውቁ (ስራ ፈላጊ)',
      jobSeekerBadge: 'የግል ስራ ፈላጊ',
      hireContact: 'ያግኙ እና መልዕክት ይጻፉ',
      negotiable: 'በስምምነት',
      contactMessage: 'ያግኙ እና መልዕክት ይጻፉ',
      liveChat: 'ቀጥታ ውይይት (Live Chat)',
      writeReply: 'ምላሽ ለመጻፍ መልዕክት ይጻፉ...',
      oneTimeContract: 'የአንድ ጊዜ ኮንትራት',
      fullTime: 'ሙሉ ጊዜ (Full-Time)',
      perHour: 'በሰዓት (Per Hour)',
    },
    delivery: {
      title: 'የመላኪያ እና የትራንስፖርት ስምሪት',
      subtitle:
        'መነሻ እና መድረሻን ከነፃ ካርታ (OpenStreetMap) ወይም ከዝርዝር ይምረጡ፤ ኪሎሜትሩን በነፃ ያሰላዋል — በኤስክሮ እና በሁለት የOTP ኮዶች ከስርቆት የተጠበቀ።',
      tabCustomer: 'መላኪያ / ጉዞ ይዘዙ',
      tabPartner: 'የአሽከርካሪ እና አጋር ገጽ',
      tabTrackLive: 'አሽከርካሪውን በቀጥታ ተከታተል',
      independentDelivery: 'የእቃ መላኪያ',
      passengerRide: 'የተሳፋሪ ጉዞ / ታክሲ',
      pickupTitle: 'መነሻ / መቀበያ ቦታ',
      destinationTitle: 'መድረሻ ቦታ',
      selectFromMapPlaces: 'ከካርታው የታወቁ ቦታዎች',
      pinOnMap: 'ካርታ ላይ ንኩ',
      searchMapPlaces: 'የኢትዮጵያን ቦታ ወይም መንገድ በነፃ ይፈልጉ...',
      distanceFromMap: 'ከካርታው የተሰላ ርቀት',
      calculatingRoute: 'የመንገድ ኪሎሜትር በነፃ OSRM በመሰላት ላይ...',
      packageDetails: 'የእቃው ዝርዝር እና ክብደት',
      receiverName: 'የተቀባዩ ሙሉ ስም',
      receiverPhone: 'የተቀባዩ ስልክ ቁጥር (ለOTP)',
      declaredValue: 'የተገመተ የእቃ ዋጋ (ETB)',
      vehicleCategory: 'የተሽከርካሪ አይነት',
      standard: 'መደበኛ',
      express: 'ፈጣን (Express)',
      confirmDelivery: 'በኤስክሮ ጥበቃ መላኪያ አረጋግጥ',
      confirmRide: 'ጉዞ አረጋግጥ',
      signInToConfirm: 'ለማረጋገጥ ይግቡ',
      fareBreakdownTitle: 'ግልጽ የክፍያ እና የታክስ ዝርዝር',
      fareBreakdownSubtitle: 'ከካርታ ኪሎሜትር እና 15% ተጨማሪ እሴት ታክስ (VAT) ጋር በቀጥታ የተሰላ።',
      baseFee: 'መነሻ ክፍያ',
      distanceCharge: 'የርቀት ክፍያ',
      expressSurcharge: 'የፈጣን አገልግሎት ክፍያ',
      vatLabel: 'ተ.እ.ታ (VAT 15%)',
      guaranteedTotal: 'ጠቅላላ የተረጋገጠ ክፍያ',
      antiTheftTitle: 'የስርቆት መከላከያ ኤስክሮ እና ድርብ OTP ጥበቃ',
      antiTheft1: 'ስራ መቀበል የሚችሉት በፋይዳ እና በህይወት ምርመራ የተረጋገጡ አሽከርካሪዎች ብቻ ናቸው።',
      antiTheft2: 'እቃው በትክክል እስኪደርስ ድረስ ክፍያው በሲስተሙ ኤስክሮ ውስጥ ተይዞ ይቆያል።',
      antiTheft3: 'አሽከርካሪው እቃ ሲረከብ ከላኪው ባለ 6 አሃዝ የመነሻ OTP መቀበል አለበት።',
      antiTheft4: 'ክፍያው እንዲለቀቅ አሽከርካሪው የተቀባዩን ባለ 6 አሃዝ የመድረሻ OTP ማስገባት አለበት።',
      partnerQueueTitle: 'የተረጋገጡ አጋሮች የስራ ወረፋ',
      partnerQueueSubtitle: 'ስራ ይቀበሉ፣ የመነሻ OTP እና የመድረሻ OTP በማስገባት ክፍያዎን ያስለቅቁ።',
      acceptJob: 'ስራውን ተቀበል',
      confirmPickupOtp: 'መነሻ OTP አረጋግጥ',
      confirmDeliveryOtp: 'በመድረሻ OTP ኤስክሮ ልቀቅ',
      reportTheftFreeze: 'ስርቆት ሪፖርት አድርግ / ክፍያ አግድ',
      escrowStatus: 'ኤስክሮ',
      pickupOtpLabel: 'መነሻ OTP',
      deliveryOtpLabel: 'መድረሻ OTP',
      deliveryChoiceTitle: 'ብልጥ የመላኪያ ምርጫ (የግል እና የጋራ መንገድ)',
      standardChoice: 'መደበኛ የግል መላኪያ',
      groupChoice: 'የጋራ መንገድ መላኪያ (ቅናሽ)',
      standardDesc: 'ለእርስዎ ብቻ የሚደረግ ቀጥታ የግል ጉዞ',
      groupDesc: 'በአንድ መንገድ ላይ ካሉ ሌሎች ትዕዛዞች ጋር ወጪውን ይጋሩ',
      calculatingGroupShare: 'ተመሳሳይ መንገድ ላይ ያሉ ቡድኖችን በመፈለግ ላይ...',
      matchingBatch: 'ክፍት የጋራ ቡድን ውስጥ በመግባት ላይ',
      newBatch: 'አዲስ የጋራ መንገድ ቡድን መጀመር',
      savePrefix: 'ይቆጥቡ',
      lowerFeeSuffix: 'ዝቅተኛ ክፍያ',
      groupRoutesTitle: 'በአንድ መንገድ የተደራጁ የጋራ ጉዞዎች',
      claimGroupRoute: 'የጋራ መንገድ ጉዞውን ተቀበል',
      claimingRoute: 'ጉዞውን በመቀበል ላይ...',
      stopNumberLabel: 'መቆሚያ',
      verifyStopOtp: 'የመቆሚያ OTP አረጋግጥ',
      matchRadiusLabel: 'የቅርበት ርቀት',
      updateGpsBtn: 'ጂፒኤስ አድስ',
    },
    activity: {
      title: 'ትዕዛዞቼ፣ ቦታ ማስያዣዎች እና የኤስክሮ ክትትል',
      subtitle: 'የታክስ ደረሰኞችን፣ የOTP የደህንነት ኮዶችን እና የእቃ ስምሪትዎን በቀጥታ ይከታተሉ።',
      signInPromptTitle: 'ትዕዛዞችዎ እና እንቅስቃሴዎ',
      signInPromptDesc: 'ትዕዛዞችዎን፣ የOTP ኮዶችን እና የስራ ማመልከቻዎችን ለማየት በኢሜይል ወይም በGoogle ይግቡ።',
      signInBtn: 'ግባ / ተመዝገብ',
      tabOrders: 'ትዕዛዞች',
      tabBookings: 'ቦታ ማስያዣ እና ኪራይ',
      tabDeliveries: 'መላኪያ እና ኤስክሮ',
      tabJobs: 'ስራዎች',
      tabMessages: 'ቀጥታ ውይይት እና መልዕክቶች',
      tabSaved: 'የተቀመጡ',
      liveChat: 'ቀጥታ ውይይት',
      escrowHeld: 'የኤስክሮ ጥበቃ',
      pickupOtpHint: 'እቃውን ሲያስረክቡ ለአሽከርካሪው ብቻ ይስጡት:',
      deliveryOtpHint: 'እቃው ሲደርስ ክፍያ እንዲለቀቅ ለተቀባዩ ብቻ ይላኩ:',
      reportTheftBtn: 'ስርቆት ሪፖርት አድርግ / ክፍያ አግድ',
      disputeFrozenBadge: 'ኤስክሮ ታግዷል · በአስተዳዳሪ ምርመራ ላይ',
    },
    profileModal: {
      titleFallback: 'የመለያ መገለጫ',
      tabProfile: 'መገለጫ አስተካክል',
      tabPayout: 'የክፍያ ሂሳብ',
      tabSecurity: 'ደህንነት',
      tabRoles: 'ሚናዎች እና KYC',
      profilePhoto: 'የመገለጫ ፎቶ',
      uploadPhoto: 'ፎቶ ጫን',
      removePhoto: 'አስወግድ',
      fullNameLabel: 'ሙሉ ስም *',
      phoneNumber: 'ስልክ ቁጥር',
      defaultSubCity: 'ነባሪ ክፍለ ከተማ',
      preferredLanguage: 'የሚመርጡት ቋንቋ',
      saveProfile: 'የመገለጫ ለውጦችን አስቀምጥ',
      savingProfile: 'በማስቀመጥ ላይ...',
      payoutHeading: 'የእርስዎ የሽያጭ እና የገቢ መቀበያ ሂሳብ',
      payoutDesc: 'ከመላኪያ፣ ከጉዞ ወይም ከአገልግሎት የሚያገኙት ገቢ በChapa እና በPayo ወደዚህ ሂሳብ ይገባል።',
      chapaSubaccountId: 'የChapa ንዑስ ሂሳብ መለያ',
      ethiopianBank: 'የኢትዮጵያ ባንክ',
      loadingBanks: 'ባንኮችን በመጫን ላይ...',
      accountNumber: 'የሂሳብ ቁጥር',
      accountHolderName: 'የሂሳብ ባለቤት ስም',
      telebirrNumber: 'የቴሌብር ቁጥር',
      payoHandle: 'የPayo ሂሳብ / መለያ',
      preferredGateway: 'የሚመረጥ የክፍያ መንገድ',
      bothGateways: 'Chapa እና Payo ሁለቱም',
      chapaSplit: 'Chapa Split Pay',
      payoDirect: 'Payo Direct',
      savePayout: 'የክፍያ ሂሳብ አስቀምጥ',
      savingPayout: 'በማስቀመጥ ላይ...',
      connectedSignIn: 'የተገናኙ የመግቢያ ዘዴዎች',
      emailPassword: 'ኢሜይል እና የይለፍ ቃል',
      googleAccount: 'የGoogle መለያ',
      changePassword: 'የይለፍ ቃል ቀይር',
      addPassword: 'ለዚህ መለያ የኢሜይል ይለፍ ቃል ጨምር',
      currentPassword: 'የአሁኑ የይለፍ ቃል',
      newPasswordMin: 'አዲስ የይለፍ ቃል (ቢያንስ 6 ፊደላት)',
      confirmNewPassword: 'አዲሱን የይለፍ ቃል ያረጋግጡ',
      updatePassword: 'የይለፍ ቃል አድስ',
      setPassword: 'የይለፍ ቃል አዘጋጅ',
      updating: 'በማደስ ላይ...',
      emailResetLink: 'የይለፍ ቃል ዳግም ማስጀመሪያ ላክ',
      accountStatus: 'የመለያ ሁኔታ',
      providerKyc: 'የአገልግሎት ሰጪ KYC',
      livenessCheck: 'የቀጥታ ህይወት ምርመራ',
      faydaId: 'ፋይዳ መታወቂያ',
      memberSince: 'አባል የሆኑበት ቀን',
      activeRoles: 'ንቁ የመድረክ ሚናዎች',
      providerKycQr: 'የአገልግሎት ሰጪ KYC እና QR',
      myActivity: 'እንቅስቃሴዬ',
      signOut: 'ውጣ',
      signingOut: 'በመውጣት ላይ...',
    },
    cart: {
      title: 'የተለያዩ ንግዶች ጋሪ እና ክፍያ',
      subtitle: 'በእያንዳንዱ ሻጭ የተከፋፈለ ግልጽ የብር ዋጋ እና የመላኪያ ክፍያ',
      emptyTitle: 'ጋሪዎ ባዶ ነው',
      emptyDesc: 'ለማወዳደር እና ለመክፈል ከአቅራቢያዎ ምርቶችን ወይም ምግቦችን ወደ ጋሪ ይጨምሩ።',
      fulfillmentOption: 'የመረከቢያ አማራጭ',
      doorDelivery: 'ቤት ድረስ መላኪያ',
      storePickup: 'ከሱቅ መረከብ',
      deliveryAddressLabel: 'የመድረሻ አድራሻ / ምልክት',
      deliveryAddressPlaceholder: 'ለምሳሌ፡ ቦሌ መድኃኔዓለም፣ ህንጻ 4',
      deliverySpeedSharing: 'የመላኪያ ፍጥነት እና ወጪ መጋራት',
      calculatingShare: 'የመንገድ ክፍያ በመሰላት ላይ...',
      standardDelivery: 'መደበኛ መላኪያ',
      directSingleTrip: 'ቀጥታ የግል ጉዞ',
      groupDelivery: 'የጋራ መላኪያ',
      sharedSameRoad: 'በአንድ መንገድ የጋራ ጉዞ',
      joiningBatch: 'ወደ ቡድን በመቀላቀል ላይ',
      newBatch: 'አዲስ የጋራ ቡድን',
      lowerFee: 'ቅናሽ',
      vendorSubtotal: 'የንግዱ ንዑስ ድምር',
      discountSavings: 'የቅናሽ ቁጠባ',
      deliveryLabel: 'መላኪያ',
      providerCovered: 'በሻጩ የተሸፈነ',
      groupRoadShare: 'የጋራ መንገድ ድርሻ',
      beyondFreeKm: 'ከነፃ ክልል ውጭ',
      storePickupShort: 'ከሱቅ መውሰድ',
      freeZero: 'ነፃ (0 ETB)',
      groupDeliverySavings: 'የጋራ መላኪያ ቁጠባ',
      taxFromSeller: 'ታክስ / VAT (በሻጩ ዋጋ ውስጥ የተካተተ)',
      taxBuyerMixed: 'በገዢው በሚከፈሉ እቃዎች ላይ',
      taxBuyer: 'በገዢው የሚከፈል',
      noTaxAdded: '0.00 ETB (ተጨማሪ ታክስ የለም)',
      vendorOrderTotal: 'የሻጩ ጠቅላላ ትዕዛዝ',
      withoutDelivery: 'መላኪያ የለም — ከሱቅ ብቻ መረከብ በ',
      acceptanceTime: 'ማረጋገጫ እና ሰዓት:',
      foodRequestNote: 'የምግብ ትዕዛዝ — ሻጩ የዝግጅት እና የመላኪያ ሰዓቱን ያረጋግጣል።',
      immediateAcceptNote: 'ፈጣን ተቀባይነት — በተያዘለት ሰዓት ይዘጋጃል።',
      orderRequestNote: 'የትዕዛዝ ጥያቄ — ሻጩ ዝግጁነትና ሰዓቱን ያረጋግጣል።',
      returnLossLabel: 'ካልተመቸዎት (የመመለስ ደንብ):',
      returnableWithin: 'የሚመለስበት ጊዜ',
      itemLoss: 'የእቃ ተቀናሽ',
      nonRefundableFee: 'የመላኪያ ክፍያ አይመለስም',
      deliveryRefunded: 'የመላኪያ ክፍያ ይመለሳል',
      noDeliveryFee: 'የመላኪያ ክፍያ የለም',
      totalBuyerLoss: 'ጠቅላላ የገዢ ተቀናሽ',
      refund: 'ተመላሽ',
      nonReturnableFinalSale: 'የማይመለስ (የመጨረሻ ሽያጭ) — 100%',
      ethiopianPaymentMethod: 'የኢትዮጵያ ክፍያ ዘዴ',
      chapaDesc: 'Chapa ቴሌብር፣ CBE Birr፣ የኢትዮጵያ ባንኮች እና ካርዶችን በደህንነት ይደግፋል።',
      payoDesc: 'Payo በቀጥታ የተረጋገጠ የባንክ ዝውውር ለማጠናቀቅ ያስችላል።',
      sameRoadSavings: 'የጋራ መንገድ ቁጠባ',
      combinedCheckoutTotal: 'ጠቅላላ የክፍያ ድምር',
      vendorOrderSingular: 'የሻጭ ትዕዛዝ',
      vendorOrderPlural: 'የሻጮች ትዕዛዞች',
      confirmAndPay: 'አረጋግጥ እና ክፈል',
      processingOrders: 'ትዕዛዞችን በማስኬድ ላይ...',
      signInToCheckout: 'ለመክፈል ይግቡ',
      chapaSplitPay: 'Chapa ክፍያ',
      payoDirect: 'Payo ቀጥታ',
      telebirr: 'ቴሌብር (Telebirr)',
      cbeBirr: 'ሲቢኢ ብር (CBE Birr)',
      bankTransfer: 'የባንክ ዝውውር',
      cashOnDelivery: 'ሲደርስ በጥሬ ገንዘብ',
    },
    compare: {
      title: 'የዋጋ እና የአገልግሎት ንጽጽር',
      subtitle: 'መነሻ ዋጋ፣ መለኪያ፣ ተጨማሪ ክፍያ እና ርቀት በግልጽ ማወዳደሪያ',
      emptyHint: 'ዋጋዎችን ጎን ለጎን ለማየት እስከ 3 አገልግሎቶችን "+ አወዳድር" በመጫን ይምረጡ።',
      attribute: 'መመዘኛ',
      remove: 'አስወግድ',
      provider: 'አገልግሎት ሰጪ',
      distance: 'ርቀት',
      displayedPrice: 'የሚታየው ዋጋ',
      pricingModel: 'የዋጋ አሰላል',
      additionalFees: 'ተጨማሪ ክፍያ / ማስያዣ',
      none: 'የለም',
      deliveryAcceptance: 'መላኪያ እና ተቀባይነት',
      directContract: 'ቀጥታ ግንኙነት እና ውል',
      withDelivery: 'መላኪያ አለው',
      withoutDelivery: 'መላኪያ የለውም (ከሱቅ መረከብ)',
      buyerPaysDelivery: 'መላኪያ በገዢው',
      orderRequest: 'የትዕዛዝ ጥያቄ',
      immediateAccept: 'ወዲያው ተቀባይነት',
      sellerAccept: 'ሻጭ ያጸድቃል',
      taxVat: 'ታክስ / VAT',
      perServiceAgreement: 'በአገልግሎት ውሉ መሰረት',
      taxFromSeller: 'ከሻጭ (በሚታየው ዋጋ የተካተተ)',
      taxFromBuyer: 'ከገዢ (ክፍያ ላይ VAT ይታከላል)',
      unsatisfiedReturnLoss: 'ካልተመቸዎት (የመመለስ ደንብ)',
      perContractTerms: 'በውሉ መሰረት',
      lossesDeliveryFee: 'የመላኪያ ክፍያ አይመለስም',
      deliveryRefunded: 'መላኪያው ይመለሳል',
      nonReturnableLoss: 'አይመለስም (100%)',
      ratingAvailability: 'ደረጃ እና ዝግጁነት',
      viewEditMyAd: 'ማስታወቂያዬን እይ / አስተካክል',
      inspectProceed: 'ይመልከቱ እና ይቀጥሉ',
    },
    jobSeeker: {
      title: 'እንደ ግል ስራ ፈላጊ ራስዎን ያስተዋውቁ',
      subtitle: 'የንግድ ፈቃድ አያስፈልግም — ቀጣሪዎች የስራ መግለጫዎን በመፈለግ በቅርበት ያገኙዎታል።',
      headlineRole: 'የስራ አርዕስት / የሚፈልጉት ስራ',
      headlinePlaceholder: 'ለምሳሌ፡ የተመሰከረለት ኤሌክትሪሻን እና ሶላር ቴክኒሻን',
      workCategory: 'የስራ ምድብ',
      searchableDesc: 'ዝርዝር መግለጫ (ክህሎት፣ ልምድ፣ መሳሪያዎች፣ ቋንቋዎች)',
      descPlaceholder: 'የሚሰሩትን ስራ፣ የልምድ ዓመታት እና የሚሸፍኗቸውን አካባቢዎች ይግለጹ።',
      keySkills: 'ዋና ክህሎቶች (የፍለጋ ቃላት)',
      skillsPlaceholder: 'ለምሳሌ፡ ኤሌክትሪክ፣ ቧንቧ፣ ሴራሚክ፣ ብየዳ፣ መንዳት',
      expAvailability: 'ልምድ እና የስራ ሰዓት',
      expPlaceholder: 'ለምሳሌ፡ 4 ዓመት ልምድ · ሙሉ ጊዜ ወይም የቀን ስራ',
      expectedRate: 'የሚጠበቅ ክፍያ (ETB)',
      negotiableQuote: 'በስምምነት / ሲገናኙ የሚወሰን',
      engagementType: 'የስራ ውል አይነት',
      oneTimeContract: 'የአንድ ጊዜ ኮንትራት',
      fullTime: 'ሙሉ ጊዜ (Full-Time)',
      perHour: 'በሰዓት ክፍያ',
      perDay: 'በቀን',
      perMonth: 'በወር',
      amountEtb: 'መጠን (ETB)',
      phoneNumber: 'ስልክ ቁጥር',
      subCity: 'ክፍለ ከተማ',
      landmark: 'ሰፈር / መለያ ቦታ',
      coordinates: 'የቦታ መጋጠሚያ (Coordinates)',
      photosLabel: 'ፎቶዎች',
      uploadCv: 'ሲቪ (CV) ጫን (አማራጭ)',
      youtubeLink: 'የYouTube መግቢያ ሊንክ (አማራጭ)',
      publishBtn: 'የስራ ፈላጊ ማስታወቂያ አውጣ',
      publishingBtn: 'ማስታወቂያውን በማውጣት ላይ...',
      myAdsTitle: 'የእኔ የስራ ፈላጊ ማስታወቂያዎች',
      refreshing: 'በማደስ ላይ...',
      noAdsYet: 'እስካሁን ምንም የግል ስራ ፈላጊ ማስታወቂያ አላወጡም።',
      editBtn: 'አስተካክል',
      negotiable: 'በስምምነት',
    },
    business: {
      portalTitle: 'የንግድ ፖርታል አስተዳደር',
      providerBadge: 'የአገልግሎት ሰጪ ገጽ',
      viewAsDiscoverer: 'እንደ ደንበኛ (Discoverer) እይ',
      viewAsProvider: 'እንደ አገልግሎት ሰጪ (Provider) እይ',
      sectionStorefront: 'ሱቅ እና የስራ እንቅስቃሴ',
      sectionFinance: 'ንግድ እና ፋይናንስ',
      sectionTrust: 'እምነት እና ማረጋገጫ',
      tabCatalog: 'ዝርዝር እና ዋጋ',
      tabOrders: 'ትዕዛዞች እና አቅርቦት',
      tabBookings: 'ቦታ ማስያዣ እና ዋጋ',
      tabMessages: 'መልዕክቶች እና ቀጥታ ውይይት',
      tabRecruitment: 'የቅጥር ማመልከቻዎች',
      tabPayouts: 'ክፍያዎች እና ሂሳብ',
      tabRegister: 'ንግዶች እና ቦታዎች',
      tabKyc: 'የአገልግሎት ሰጪ KYC',
      tabPeerVouch: 'ጓደኛን በQR አረጋግጥ',
      tabApprovals: 'የአገልግሎት ሰጪ ማጽደቂያ',
      newListingBtn: 'አዲስ ጨምር',
      closeComposer: 'ዝጋ',
      activeListings: 'ንቁ ዝርዝሮች',
      pendingOrders: 'በመጠባበቅ ላይ ያሉ ትዕዛዞች',
      totalBookings: 'ቦታ ማስያዣዎች',
      netEarnings: 'የተጣራ ገቢ',
      registerBusinessBtn: 'ንግድ መዝግብ እና ቦታ ምረጥ',
      broadcastGps: 'ቀጥታ ጂፒኤስ አሁን ላክ',
      savePayoutAccount: 'የንግድ ክፍያ ሂሳብ አስቀምጥ',
    },
    admin: {
      title: 'የመድረክ አስተዳደር ገጽ',
      subtitle: 'ሰነዶችን ያዋቅሩ፣ የፋይዳ ማረጋገጫ ይፈትሹ፣ አለመግባባቶችን ይፍቱ እና የመንግስት ታክስ ሪፖርት ያውጡ።',
      tabRequirements: 'የአገልግሎት ሰነድ መስፈርቶች',
      tabProviderKyc: 'የአገልግሎት ሰጪዎች ማረጋገጫ',
      tabBusinessesUsers: 'ንግዶች እና ተጠቃሚዎች',
      tabCategories: 'ምድቦች',
      tabPolicy: 'የዋጋ እና የጋራ ፖሊሲ',
      tabTaxReport: 'የመንግስት ታክስ ሪፖርት',
      tabAudit: 'የኦዲት መዝገብ',
      taxReportTitle: 'የመንግስት የታክስ ቁጥጥር እና ገቢ ሪፖርት (ገቢዎች ሚኒስቴር)',
      taxReportSubtitle:
        '15% ተ.እ.ታ (VAT)፣ 2% ዊዝሆልዲንግ ታክስ (>=3,000 ብር)፣ የዲጂታል እና የጥሬ ገንዘብ ክፍያ ንጽጽር እና የደረሰኝ መዝገብ።',
      exportCsv: 'የታክስ CSV አውርድ',
      printReport: 'ይፋዊ ሪፖርት አትም',
      refreshReport: 'መረጃ አድስ',
      totalTaxDue: 'ለመንግስት የሚከፈል ጠቅላላ ታክስ',
      vatCollected: 'የተሰበሰበ ተ.እ.ታ (15%)',
      whtCollected: 'ዊዝሆልዲንግ ታክስ (2%)',
      taxableBase: 'ታክስ የሚከፈልበት ዋጋ',
      digitalCompliance: 'የዲጂታል ክፍያ ቁጥጥር ምጣኔ',
      escrowHeldKpi: 'በኤስክሮ የተያዘ / የታገደ',
      taxpayerBreakdownTitle: 'በእያንዳንዱ ግብር ከፋይ / ንግድ የተመዘገበ የታክስ ማጠቃለያ',
      fiscalLedgerTitle: 'ዝርዝር የመንግስት የታክስ ደረሰኝ መዝገብ',
      disputesQueueTitle: 'የስርቆት እና የኤስክሮ አለመግባባት መፍቻ ወረፋ',
      resolveRefund: 'ለላኪው መልስ (ስርቆት/ብልሽት ተረጋግጧል)',
      resolveRelease: 'ለአሽከርካሪው ልቀቅ (ትክክለኛ አቅርቦት)',
      step1Title: 'ደረጃ 1፡ ዋና የሰነድ አይነቶችን መዝግብ',
      step2Title: 'ደረጃ 2፡ የሰነድ አይነቶችን ከአገልግሎት ምድቦች ጋር አገናኝ',
      registerDocBtn: 'የሰነድ አይነት መዝግብ',
      updateDocBtn: 'የሰነድ አይነት አድስ',
      cancelEditBtn: 'አርትዖት ሰርዝ',
      mapDocBtn: 'ከምድብ ጋር አገናኝ',
      updateReqBtn: 'የመስፈርት ለውጦችን አስቀምጥ',
      confirmDeleteBtn: 'መሰረዙን አረጋግጥ',
      addCategoryBtn: 'አዲስ ምድብ ፍጠር',
      updateCategoryBtn: 'የምድብ ለውጦችን አስቀምጥ',
      savePolicyBtn: 'የዋጋ እና የቅርበት ፖሊሲ አስቀምጥ',
      saveGovernanceBtn: 'የQR ማረጋገጫ ህግጋትን አስቀምጥ',
      saveCommissionAccountBtn: 'የኮሚሽን መሰብሰቢያ ሂሳብ አስቀምጥ',
      saveGroupPolicyBtn: 'የጋራ መላኪያ ፖሊሲ አስቀምጥ',
      forceDispatchBtn: 'አሁኑኑ አሰማራ',
      auditLogsTitle: 'የመድረክ ኦዲት መዝገብ',
      activeAdminLabel: 'ንቁ አስተዳዳሪ:',
      configuredAdminsLabel: 'የተመደቡ አስተዳዳሪዎች',
      frozenDisputesSuffix: 'የታገዱ የኤስክሮ አለመግባባቶች',
      dismissMessageAria: 'መልዕክቱን ዝጋ',
      allPaymentMethods: 'ሁሉም የክፍያ ዘዴዎች',
      allTaxpayers: 'ሁሉም የተመዘገቡ ንግዶች እና አሽከርካሪዎች',
      fromDate: 'ከቀን',
      toDate: 'እስከ ቀን',
      paymentChannel: 'የክፍያ መንገድ',
      taxpayerBusiness: 'ግብር ከፋይ / ንግድ',
      aggregatingTaxLedger: 'የመንግስት የታክስ መዝገብን በማዘጋጀት ላይ...',
      noFrozenDisputes: 'ምንም የታገደ የኤስክሮ ወይም የአለመግባባት ጉዳይ የለም።',
      noAuditLogs: 'እስካሁን ምንም የኦዲት መዝገብ የለም።',
      unassigned: 'ያልተመደበ',
    },
    presence: {
      activeNow: 'አሁን መስመር ላይ',
      minutesAgo: 'ደቂቃ በፊት',
      hoursAgo: 'ሰዓት በፊት',
      daysAgo: 'ቀን በፊት',
      offline: 'ከመስመር ውጭ',
      approxClockMin: 'ደቂቃ (በሰዓት)',
      confirmedOnAccept: 'ሲጸድቅ ይረጋገጣል',
    },
    authErrors: {
      bannerPrefix: 'የመግቢያ ችግር:',
      dismiss: 'ዝጋ',
      serviceUnavailable: 'የመግቢያ አገልግሎት ለጊዜው አይገኝም።',
      domainUnauthorized: 'ያልተፈቀደ ዶሜይን ነው። እባክዎ ድጋፍ ሰጪን ያነጋግሩ።',
      invalidCredential: 'የተሳሳተ ኢሜይል ወይም የይለፍ ቃል ነው።',
      emailInUse: 'በዚህ ኢሜይል የተከፈተ መለያ አለ። በመግባት ይሞክሩ።',
      weakPassword: 'የይለፍ ቃል ቢያንስ 6 ፊደላት ሊኖሩት ይገባል።',
      invalidEmail: 'እባክዎ ትክክለኛ የኢሜይል አድራሻ ያስገቡ።',
      tooManyRequests: 'በጣም ብዙ ሙከራዎች ተደርገዋል። እባክዎ ትንሽ ቆይተው ይሞክሩ።',
      requiresRecentLogin: 'ለደህንነት ሲባል የይለፍ ቃል ከመቀየርዎ በፊት እንደገና ይግቡ።',
      accountExistsDiffCred: 'ይህ ኢሜይል ከሌላ የመግቢያ ዘዴ ጋር ተያይዟል።',
      networkFailed: 'የኢንተርኔት ግንኙነት ችግር አጋጥሟል።',
      popupBlocked: 'ብቅ ባይ መስኮት በአሳሽዎ ታግዷል። እባክዎ ይፍቀዱት።',
      popupClosed: 'የመግቢያ መስኮቱ ሳይጠናቀቅ ተዘግቷል።',
      operationNotAllowed: 'ይህ የመግቢያ ዘዴ እስካሁን አልተከፈተም።',
      fallbackFailed: 'መግባት አልተሳካም። እባክዎ እንደገና ይሞክሩ።',
    },
    notifications: {
      moreUnreadSingular: 'ተጨማሪ ያልተነበበ ማሳወቂያ',
      moreUnreadPlural: 'ተጨማሪ ያልተነበቡ ማሳወቂያዎች',
      viewAll: 'ሁሉንም እይ',
      markAllRead: 'ሁሉንም የተነበበ አድርግ',
      unreadMessage: 'ያልተነበበ መልዕክት',
      unreadOffer: 'ያልተነበበ ጥያቄ / ቅናሽ',
      unreadAlert: 'ያልተነበበ ማስጠንቀቂያ',
      unreadNotification: 'ያልተነበበ ማሳወቂያ',
      markRead: 'ተነቧል በል',
      openMessage: 'መልዕክት ክፈት',
      open: 'ክፈት',
      staysVisibleHint: 'እንደተነበበ እስኪደረግ እዚህ ይቆያል',
      readAndDismiss: 'ተነቧል እና ዝጋ',
    },
    chat: {
      playPauseVoice: 'የድምፅ መልዕክት አጫውት / አቁም',
      voiceLabel: 'ድምፅ',
      defaultTitle: 'ቀጥታ ውይይት',
      defaultPlaceholder: 'ምላሽ ለመጻፍ መልዕክት ይጻፉ...',
      micUnavailable: 'በዚህ አሳሽ ላይ የድምፅ መቅረጫ አይሰራም።',
      micDenied: 'የማይክሮፎን ፈቃድ ተከልክሏል። የድምፅ መልዕክት ለመላክ ፈቃድ ይስጡ።',
      sendingVoiceFailed: 'የድምፅ መልዕክት መላክ አልተቻለም።',
      sendMsgFailed: 'መልዕክት መላክ አልተቻለም።',
      signInPrompt: 'በቀጥታ ውይይት ለመሳተፍ ይግቡ።',
      selfAdNotice: 'ይህ የራስዎ ማስታወቂያ ነው። የደንበኞች መልዕክቶች በንግድ ፖርታል → መልዕክቶች ውስጥ ይታያሉ።',
      liveBadge: 'ቀጥታ',
      connectingBadge: 'በመገናኘት ላይ',
      loadingConversation: 'ውይይቱን በመጫን ላይ...',
      noMessagesYet: 'እስካሁን መልዕክት የለም',
      voiceHintPlaceholder: 'መልዕክት ይጻፉ ወይም ድምፅ ይቅረጹ...',
      senderProvider: 'አገልግሎት ሰጪ',
      senderAdmin: 'አስተዳዳሪ',
      senderCustomer: 'ደንበኛ',
      youLabel: 'እርስዎ',
      recordingVoice: 'ድምፅ በመቅረጽ ላይ...',
      stopSendVoice: 'አቁም እና ላክ',
      recordVoiceAria: 'የድምፅ መልዕክት ቅረጽ',
      sendingBtn: 'በመላክ ላይ...',
      sendBtn: 'ላክ',
      contractOffersHeading: 'የውል ቅናሾች እና ስምምነት',
    },
    contracts: {
      heading: 'የአገልግሎት ውል እና ቅናሽ ስምምነት',
      oneClickHint: 'መደበኛ የውል ቅናሽ ይላኩ ወይም በአንድ ጠቅታ ይቀበሉ',
      createBtn: '+ የውል ቅናሽ ፍጠር',
      hideForm: 'ቅጹን ደብቅ',
      signInPrompt: 'የአገልግሎት ውል ለመላክ ወይም ለመቀበል ይግቡ።',
      typeFixed: 'ቋሚ ዋጋ አገልግሎት',
      typePerHour: 'በሰዓት ክፍያ',
      typeOneTime: 'የአንድ ጊዜ ኮንትራት',
      typeFullTime: 'ሙሉ ጊዜ ቅጥር',
      typePerDay: 'በቀን ኮንትራት',
      typePerMonth: 'ወርሃዊ ውል',
      schedCompletion: 'ስራው ሲጠናቀቅ',
      schedMilestone: '50% ቅድሚያ / 50% ሲጠናቀቅ',
      schedMonthly: 'ወርሃዊ ክፍያ',
      schedHourly: 'በሰዓት ክፍያ',
      titleLabel: 'የውሉ ርዕስ / የስራ ዝርዝር *',
      titlePlaceholder: 'ለምሳሌ፡ የሙሉ አፓርታማ ኤሌክትሪክ ዝርጋታ',
      typeLabel: 'የውል / የዋጋ አይነት',
      priceLabel: 'የቀረበ ዋጋ (ETB) *',
      scheduleLabel: 'የክፍያ አሰጣጥ',
      startDateLabel: 'መጀመሪያ ቀን',
      endDateLabel: 'መጨረሻ ቀን (አማራጭ)',
      deliverablesLabel: 'የሚሰሩ ስራዎች እና ውሎች',
      deliverablesPlaceholder: 'ዋና ስራዎች፣ እቃዎች፣ ዋስትና ወይም የስራ ሰዓት...',
      sendOfferBtn: 'መደበኛ የውል ቅናሽ ላክ',
      sendingOfferBtn: 'በመላክ ላይ...',
      emptyMsg: 'እስካሁን በዚህ ውይይት ላይ የውል ቅናሽ አልተላከም። ውል ለማቅረብ "+ የውል ቅናሽ ፍጠር" የሚለውን ይጫኑ።',
      serviceGiverLabel: 'አገልግሎት ሰጪ:',
      clientLabel: 'ደንበኛ:',
      deliverablesPrefix: 'የሚሰሩ ስራዎች:',
      timelinePrefix: 'የጊዜ ሰሌዳ:',
      tbd: 'የሚወሰን',
      openTimeline: 'ክፍት',
      notePrefix: 'ማስታወሻ:',
      awaitingOther: 'ቅናሽ ተልኳል · ከሌላኛው ወገን ምላሽ በመጠባበቅ ላይ',
      withdrawOffer: 'ቅናሹን ሰርዝ',
      acceptContract: 'ውሉን ተቀበል',
      counterOfferBtn: 'ተቃራኒ ዋጋ አቅርብ',
      declineBtn: 'ውድቅ አድርግ',
      counterPriceLabel: 'የቀረበ ተቃራኒ ዋጋ (ETB)',
      counterNotePlaceholder: 'ምክንያት ወይም የተሻሻሉ ውሎች...',
      sendCounterBtn: 'ተቃራኒ ዋጋ ላክ',
      startWorkBtn: 'ስራ ጀምር',
      markCompletedBtn: 'ስራው ተጠናቋል በል',
      contractCompleted: 'ውሉ ተጠናቋል',
      statusUpdated: 'ተሻሽሏል ወደ',
      titlePriceRequired: 'የውሉን ርዕስ እና ትክክለኛ አዎንታዊ የብር ዋጋ ያስገቡ።',
      offerSent: 'የውል ቅናሹ ለሌላኛው ወገን ተልኳል።',
      couldNotSend: 'የውል ቅናሽ መላክ አልተቻለም።',
      counterPositiveRequired: 'ትክክለኛ ተቃራኒ የብር ዋጋ ያስገቡ።',
      counterSent: 'ተቃራኒ ዋጋ ተልኳል።',
      couldNotCounter: 'ተቃራኒ ዋጋ መላክ አልተቻለም።',
      couldNotUpdate: 'ውሉን ማሻሻል አልተቻለም።',
    },
    map: {
      servicePopup: 'አገልግሎት',
      openMapTitle: 'ቀጥታ OpenStreetMap ካርታ',
      greenLiveGps: 'አረንጓዴ፡ ቀጥታ ጂፒኤስ',
      amberStorefront: 'ቢጫ፡ የሱቅ ቦታ',
      centerMyGps: 'ቦታዬ ላይ አሳይ',
      realTimeActive: 'ቀጥታ ጂፒኤስ ንቁ ነው',
      useRealTimeGps: 'ቀጥታ ጂፒኤስ ተጠቀም',
      gpsNotSupported: 'በዚህ አሳሽ ላይ ጂፒኤስ አይደገፍም።',
      capturingGps: 'ቀጥታ የጂፒኤስ ቦታ በመያዝ ላይ...',
      gpsCapturedSuccess: 'ቀጥታ ጂፒኤስ ተይዟል',
      gpsErrorPrefix: 'ጂፒኤስ ማግኘት አልተቻለም',
      gpsPrompt: 'ትክክለኛ ቦታ ለመምረጥ "ቀጥታ ጂፒኤስ ተጠቀም" ይጫኑ ወይም ካርታውን ይንኩ።',
      pinnedPopup: 'የተመረጠ ቦታ',
      driverTelemetryTitle: 'የአሽከርካሪ ቀጥታ ክትትል',
      gpsActiveStatus: 'ጂፒኤስ ንቁ ነው',
      waitingDriverGps: 'የአሽከርካሪ የጂፒኤስ ምልክት በመጠባበቅ ላይ...',
      routeHubLabel: 'የመነሻ ማዕከል',
      stopPrefix: 'መቆሚያ',
      assignedPartnerLive: 'የተመደበ አሽከርካሪ · ቀጥታ ቦታ',
      routeCorridorLabel: 'የተመቻቸ የመንገድ መስመር',
      stopsUnit: 'መቆሚያዎች',
      osrmRouteLabel: 'OSRM መስመር',
      osrmFallbackHint: 'ቀጥታ መስመር ግምት ጥቅም ላይ ውሏል (OSRM ከመስመር ውጭ)።',
      pickupPrefix: 'መነሻ:',
      destinationPrefix: 'መድረሻ:',
      loadingKnownLocations: 'የታወቁ ቦታዎችን በመጫን ላይ...',
      selectKnownLocation: 'የታወቀ ቦታ ይምረጡ',
      pinPrefix: 'ምልክት:',
    },
    listingVisual: {
      companyLogo: 'የድርጅት አርማ',
      cvAttached: 'ሲቪ ተያይዟል',
      cvIncluded: 'ሲቪ አለው',
      introVideo: 'መግቢያ ቪዲዮ',
      youtubeIntro: 'YouTube ቪዲዮ',
      viewImage: 'ምስሉን እይ',
      prevImage: 'ቀዳሚ ምስል',
      nextImage: 'ቀጣይ ምስል',
      types: {
        PRODUCT: 'ምርት',
        FOOD: 'ምግብ እና መጠጥ',
        SERVICE: 'አገልግሎት',
        RENTAL: 'ኪራይ',
        JOB: 'ክፍት ስራ',
        HEALTHCARE: 'ጤና አገልግሎት',
        EDUCATION: 'ትምህርት',
        TRANSPORT: 'ትራንስፖርት',
        JOB_SEEKER: 'ስራ ፈላጊ',
      },
    },
  },
  om: {
    nav: {
      discover: 'Barbaadi',
      delivery: 'Ergaa fi Geejjiba',
      activity: 'Sochii Koo',
      business: 'Poortaalii Daldalaa',
      admin: 'Bulchiinsa',
      signIn: 'Seeni',
      signUp: 'Galmaa’i',
      profile: 'Eenyummaa',
      languageLabel: 'Afaan',
    },
    common: {
      close: 'Cufi',
      cancel: 'Haqi',
      save: 'Olkaa’i',
      saving: 'Olkaa’aa jira...',
      edit: 'Gulaali',
      delete: 'Balleessi',
      confirmDelete: 'Balleessuu Mirkaneessi',
      remove: 'Kaasi',
      refresh: 'Haaromsi',
      loading: 'Fe’aa jira...',
      loadingWorkspace: 'Iddoo hojii fe’aa jira...',
      retry: 'Irra Deebi’ii Yaali',
      search: 'Barbaadi',
      clear: 'Qulqulleessi',
      view: 'Ilaali',
      openMessage: 'Ergaa Bani',
      markAllRead: 'Hunda akka dubbifametti qabi',
      clearRead: 'Kan dubbifaman haqi',
      noNotifications: 'Beeksisni homtuu hin jiru',
      noNotificationsHint: 'Ergaawwan, dhiyeessii fi fooyya’insi hanga dubbistutti as turu.',
      markAsRead: 'Akka dubbifametti qabi',
      read: 'Dubbifameera',
      notificationsTitle: 'Beeksisawwan',
      unread: 'hin dubbifamne',
      footerLeft: 'Nearest You — Waan barbaaddu hunda, naannoo keetti · Finfinnee, Itoophiyaa',
      footerRight: 'Faydaan Mirkaneeffame · Iddoo Tajaajilaa Yeroo Dhugaa · Maallaqa ETB',
      itemSingular: 'mi’a',
      itemPlural: 'mi’oota',
      inCart: 'Kuusaa keessa',
      tapToCheckout: 'Kaffaluuf Tuqi',
      addedPrefix: 'Dabalameera',
      verified: 'Mirkaneeffame',
      pending: 'Eeggataa Jira',
      active: 'HOJJETAA',
      inactive: 'DHAABBATE',
      available: 'QOPHAA’AA',
      unavailable: 'HIN JIRU',
      free: 'TOLA',
    },
    discover: {
      locationHeader: 'Finfinnee, Itoophiyaa · GPS Yeroo Dhugaa fi Faydaan Mirkaneeffame',
      becomeProvider: 'Tajaajila Kennituu Ta’i',
      heroTitle: 'Waan barbaaddu hunda, naannoo keetti.',
      heroSubtitle:
        'Ogeeyyii Faydaan mirkaneeffaman, suuqiiwwan, mana nyaataa, kireeffannaa, fayyaa fi hojiiwwan naannoo Finfinnee keessaa gatii ETB ifa ta’een argadhaa.',
      searchPlaceholder: 'Tajaajila, naannoo, aanaa, daldala ykn hayyama barbaadi...',
      radius: 'Fageenya:',
      allAddis: 'Finfinnee Hunda',
      allLocations: 'Hunda',
      locationNotUpdatedHint: 'Bu’aawwan jiran hunda agarsiisaa jira · Dhiyeenyaan tartiibessuuf GPS sirrii haaromsi',
      requestCourier: 'Gatii Ergaa ykn Taksii Shallagi',
      heroImageBadge: 'Waraqaa Faydaa · Qorannoo Lubbuu · Kaartaa Yeroo Dhugaa',
      heroImageCaption:
        'Tajaajila kennituun hundi mirkaneessa Faydaa, qorannoo kaameeraa lubbuu fi iddoo GPS yeroo dhugaa galmeessa.',
      allServices: 'Tajaajila Hunda',
      viewCards: 'Kaardota',
      viewSplit: 'Kaardii + Kaartaa',
      viewMap: 'Kaartaa Kallattii',
      compare: 'Walbira Qabi',
      cart: 'Kuusaa',
      hideFilters: 'Calaltuu Dabalataa Dhoksi',
      showFilters: 'Calaltuu Dabalataa Agarsiisi',
      matchingListings: 'bu’aawwan walsiman',
      liveProvidersNear: 'tajaajila kennitoota naannoo',
      reset: 'Haqii Jalqabi',
      sortDistance: 'Tartiiba: Dhiyeenyaan',
      sortPriceAsc: 'Tartiiba: Gatii Xiqqaa (ETB)',
      sortPriceDesc: 'Tartiiba: Gatii Guddaa (ETB)',
      sortRating: 'Tartiiba: Sadarkaa Ol’aanaa',
      sortNewest: 'Tartiiba: Kan Dhihoo',
      serviceType: 'Gosa Tajaajilaa',
      allTypes: 'Gosoota Hunda',
      pricingModel: 'Akkaataa Gatii',
      allPricingModels: 'Akkaataa Gatii Hunda',
      minPrice: 'Gatii Xiqqaa (ETB)',
      maxPrice: 'Gatii Guddaa (ETB)',
      minRating: 'Sadarkaa Xiqqaa',
      anyRating: 'Sadarkaa Kamuu',
      approvedOnly: 'Daldala Mirkaneeffame Qofa',
      faydaVerifiedOnly: 'Faydaa fi Lubbuun Mirkaneeffame',
      liveGpsOnly: 'GPS Yeroo Dhugaa Qofa',
      availableNow: 'Amma Kan Qophaa’e',
      deliverySupported: 'Ergaan Kan Danda’amu',
      discountedOnly: 'Hir’ina Gatii Kan Qaban Qofa',
      resultsHeading: 'Bu’aawwan Barbaachaa fi Tajaajiloota',
      mapHeading: 'Kaartaa Tajaajila Yeroo Dhugaa',
      noResults: 'Bu’aan walsimu hin argamne',
      noResultsHint: 'Calaltuu gatii hir’isaa ykn fageenya gara Finfinnee Hundaatti bal’isaa.',
      resetAll: 'Calaltuu Hunda Haqii',
      addToCart: 'Kuusaatti Dabali',
      viewApply: 'Ilaaliitii Iyyadhu',
      reserveDates: 'Guyyaa Qabadhu',
      calculateBook: 'Shallagiitii Ajaji',
      bookNow: 'Amma Ajaji',
      comparing: 'Walbira Qabamaa Jira',
      addCompare: '+ Walbira Qabi',
      liveGps: 'GPS Kallattii',
      faydaLiveVerified: 'Faydaan Mirkaneeffame',
      detectedLocationLabel: 'Bakka Kee Ammaa',
      detectingLocation: 'Bakka kee sirrii adda baasaa jira...',
      refreshGps: 'GPS Sirrii Haaromsi',
      recommendedTitle: 'Naannoo Kee Ammaatti Kan Gorfaman',
      recommendedSubtitle:
        'Osoo hin barbaadin dura bakka kee sirrii ammaa irratti hundaa’uun kan filataman.',
      nearestFirstBadge: 'Dhiyoo kan ta’e dura',
      kmAway: 'km fagaata',
      liveProvidersNearby: 'tajaajila kennitoota naannoo kee',
      scanImageBtn: 'Suuraa Sakatta’i',
      openCameraBtn: 'Kaameeraa',
      imageModalTitle: 'Suuraa ykn Kaameeraan Barbaadi',
      imageModalSubtitle:
        'Kaameeraa bani ykn suuraa meeshaa, mallattoo suuqii ykn tajaajilaa sakatta’uun kan dhiyoo argadhu.',
      tabCamera: 'Kaameeraa Bani',
      tabUpload: 'Suuraa Sakatta’i / Olkaa’i',
      captureSearch: 'Kaasiitii Dhiyoo Barbaadi',
      analyzingImage: 'Suuraa sakatta’aa fi tajaajila dhiyoo barbaadaa jira...',
      visualMatchBanner: 'Bu’aa Sakatta’iinsa Suuraa',
      clearImageSearch: 'Barbaacha Suuraa Haqi',
      retakePhoto: 'Irra Deebi’ii Kaasi',
      switchCamera: 'Kaameeraa Jijjiiri',
      chooseImageFile: 'Suuraa Filadhu ykn Sakatta’i',
      scanSelectedImage: 'Tajaajila Dhiyoo Barbaadi',
      advertiseSelf: 'Of Beeksisi (Hojii Barbaadaa)',
      jobSeekerBadge: 'Hojii Barbaadaa Dhuunfaa',
      hireContact: 'Quunnami & Ergaa Barreessi',
      negotiable: 'Mariidhaan',
      contactMessage: 'Quunnami & Ergaa Barreessi',
      liveChat: 'Marii Kallattii (Live Chat)',
      writeReply: 'Deebii barreessuuf ergaa galchi...',
      oneTimeContract: 'Kiraa / Kontiraata Yeroo Tokkoo',
      fullTime: 'Yeroo Guutuu (Full-Time)',
      perHour: 'Sa’aatiin (Per Hour)',
    },
    delivery: {
      title: 'Ergamaa fi Geejjiba Taksii',
      subtitle:
        'Ka’umsaa fi ga’umsa OpenStreetMap irraa filadhaa; kiilomeetira tolaan ni shallaga — Eeskroo fi koodii OTP lamaan hanna irraa eegame.',
      tabCustomer: 'Ergaa / Imala Ajaji',
      tabPartner: 'Fuula Konkolaachisaa',
      tabTrackLive: 'Konkolaachisaa Kallattiin Hordofi',
      independentDelivery: 'Ergaa Mi’aa',
      passengerRide: 'Imala Namootaa / Taksii',
      pickupTitle: 'Iddoo Ka’umsaa (Fudhannaa)',
      destinationTitle: 'Iddoo Ga’umsaa',
      selectFromMapPlaces: 'Iddoowwan Beekamoo Finfinnee',
      pinOnMap: 'Kaartaa Irra Tuqi',
      searchMapPlaces: 'Iddoo ykn daandii OpenStreetMap barbaadi...',
      distanceFromMap: 'Fageenya Kaartaa Irraa Shallagame',
      calculatingRoute: 'Fageenyi karaa OSRM tolaan shallagamaa jira...',
      packageDetails: 'Ibsa Mi’aa fi Ulfaatinaa',
      receiverName: 'Maqaa Guutuu Fudhataa',
      receiverPhone: 'Bilbila Fudhataa (OTPf)',
      declaredValue: 'Tilmaama Gatii Mi’aa (ETB)',
      vehicleCategory: 'Gosa Konkolaataa',
      standard: 'Idilee',
      express: 'Ariifachiisaa (Express)',
      confirmDelivery: 'Ergaa Eeskroon Eegame Mirkaneessi',
      confirmRide: 'Imala Mirkaneessi',
      signInToConfirm: 'Mirkaneessuuf Seeni',
      fareBreakdownTitle: 'Shallaggii Gatii fi Gibiraa Ifaa',
      fareBreakdownSubtitle:
        'Kiilomeetira kaartaa fi VAT %15 dabalatee kallattiin kan shallagame.',
      baseFee: 'Kaffaltii bu’uuraa',
      distanceCharge: 'Kaffaltii fageenyaa',
      expressSurcharge: 'Kaffaltii ariifachiisaa',
      vatLabel: 'Gibira VAT (15%)',
      guaranteedTotal: 'Ida’ama Kaffaltii Mirkanaa’e',
      antiTheftTitle: 'To’annoo Hanna Irraa Eegu (Eeskroo & OTP Lamaan)',
      antiTheft1: 'Konkolaachistoota Faydaa fi qorannoo lubbuun mirkaneeffaman qofatu hojii fudhata.',
      antiTheft2: 'Hanga mi’ichi nagaan ga’utti maallaqni Eeskroo keessatti eegama.',
      antiTheft3: 'Yeroo mi’a fudhatu konkolaachisaan OTP dijiitii 6 ergaa irraa fudhachuu qaba.',
      antiTheft4: 'Kaffaltiin akka gadhiifamu konkolaachisaan OTP fudhataa galchuu qaba.',
      partnerQueueTitle: 'Tarree Hojii Konkolaachistoota Mirkaneeffamanii',
      partnerQueueSubtitle:
        'Hojii fudhadhaa, OTP ka’umsaa fi OTP fudhataa galchuun kaffaltii gadhiisisaa.',
      acceptJob: 'Hojicha Fudhadhu',
      confirmPickupOtp: 'OTP Ka’umsaa Mirkaneessi',
      confirmDeliveryOtp: 'OTP Fudhataan Eeskroo Gadhiisi',
      reportTheftFreeze: 'Hanna Gabaasi / Maallaqa Dhoorki',
      escrowStatus: 'Eeskroo',
      pickupOtpLabel: 'OTP Ka’umsaa',
      deliveryOtpLabel: 'OTP Fudhataa',
      deliveryChoiceTitle: 'Filannoo Ergaa Qaroo (Dhuunfaa vs Gareen Daandii Tokkoo)',
      standardChoice: 'Ergaa Idilee Dhuunfaa',
      groupChoice: 'Ergaa Gareen (Daandii Tokkoo)',
      standardDesc: 'Imala dhuunfaa kallattiin gara ga’umsa keetti',
      groupDesc: 'Gatii daandii ajajawwan naannoo daandii tokkoo waliin qooddadhu',
      calculatingGroupShare: 'Gareewwan daandii tokkoo barbaadaa jira...',
      matchingBatch: 'Garee daandii banamaa jirutti makamaa jira',
      newBatch: 'Garee daandii haaraa jalqabaa jira',
      savePrefix: 'Qusadhu',
      lowerFeeSuffix: 'kaffaltii gadi aanaa',
      groupRoutesTitle: 'Imalawwan Garee Daandii Tokkoo',
      claimGroupRoute: 'Imala Garee Buufata Hedduu Fudhadhu',
      claimingRoute: 'Imala garee fudhachaa jira...',
      stopNumberLabel: 'Buufata',
      verifyStopOtp: 'OTP Buufataa Mirkaneessi',
      matchRadiusLabel: 'Fageenya dhiyeenyaa',
      updateGpsBtn: 'GPS Haaromsi',
    },
    activity: {
      title: 'Ajaja Koo, Qabannaa fi Hordoffii Eeskroo',
      subtitle:
        'Nagahee gibiraa ETB, koodii OTP nageenyaa fi hanna yoo mudate eeskroo dhaabuu to’adhaa.',
      signInPromptTitle: 'Ajajootaa fi Sochii Keessan',
      signInPromptDesc:
        'Ajajoota, koodii OTP ergaa fi iyyannoo hojii ilaaluuf Iimeeyilii ykn Google’n seenaa.',
      signInBtn: 'Seeni / Galmaa’i',
      tabOrders: 'Ajajoota',
      tabBookings: 'Qabannaa fi Kireessaa',
      tabDeliveries: 'Ergaa fi Eeskroo',
      tabJobs: 'Hojiiwwan',
      tabMessages: 'Marii Kallattii & Ergaawwan',
      tabSaved: 'Kuufaman',
      liveChat: 'Marii Kallattii',
      escrowHeld: 'Eegumsa Eeskroo',
      pickupOtpHint: 'Yeroo mi’a kennitu qofa konkolaachisaatti himi:',
      deliveryOtpHint: 'Kaffaltiin akka gadhiifamu fudhataatti qofa ergi:',
      reportTheftBtn: 'Hanna Gabaasi / Eeskroo Dhoorki',
      disputeFrozenBadge: 'EESKROON DHAABBATEERA · QORANNOO BULCHIINSAA IRRA JIRA',
    },
    profileModal: {
      titleFallback: 'Eenyummaa Akkaawuntii',
      tabProfile: 'Eenyummaa Gulaali',
      tabPayout: 'Akkaawuntii Kaffaltii',
      tabSecurity: 'Nageenya',
      tabRoles: 'Gahee fi KYC',
      profilePhoto: 'Suuraa Eenyummaa',
      uploadPhoto: 'Suuraa Olkaa’i',
      removePhoto: 'Kaasi',
      fullNameLabel: 'Maqaa Guutuu *',
      phoneNumber: 'Lakkoofsa Bilbilaa',
      defaultSubCity: 'Kutaa Magaalaa Idilee',
      preferredLanguage: 'Afaan Filatamaa',
      saveProfile: 'Jijjiirama Eenyummaa Olkaa’i',
      savingProfile: 'Olkaa’aa jira...',
      payoutHeading: 'Akkaawuntii Galii fi Gurgurtaa Keessanii',
      payoutDesc:
        'Galiin ergaa, imala ykn tajaajila dhuunfaa keessanii karaa Chapa fi Payo gara akkaawuntii kanaatti seena.',
      chapaSubaccountId: 'Lakkoofsa Chapa Subaccount',
      ethiopianBank: 'Baankii Itoophiyaa',
      loadingBanks: 'Baankota fe’aa jira...',
      accountNumber: 'Lakkoofsa Herregaa',
      accountHolderName: 'Maqaa Abbaa Herregaa',
      telebirrNumber: 'Lakkoofsa Telebirr',
      payoHandle: 'Akkaawuntii / Handle Payo',
      preferredGateway: 'Karaa Kaffaltii Filatamaa',
      bothGateways: 'Chapa fi Payo Lamaanuu',
      chapaSplit: 'Chapa Split Pay',
      payoDirect: 'Payo Direct',
      savePayout: 'Akkaawuntii Kaffaltii Olkaa’i',
      savingPayout: 'Olkaa’aa jira...',
      connectedSignIn: 'Maloota Seensaa Walqabatan',
      emailPassword: 'Iimeeyilii fi Jecha Darbii',
      googleAccount: 'Akkaawuntii Google',
      changePassword: 'Jecha Darbii Jijjiiri',
      addPassword: 'Seensa Iimeeyilii fi Jecha Darbii Dabali',
      currentPassword: 'Jecha Darbii Ammaa',
      newPasswordMin: 'Jecha Darbii Haaraa (xiqqaatee qubee 6)',
      confirmNewPassword: 'Jecha Darbii Haaraa Mirkaneessi',
      updatePassword: 'Jecha Darbii Haaromsi',
      setPassword: 'Jecha Darbii Kaa’i',
      updating: 'Haaromsaa jira...',
      emailResetLink: 'Liinkii Haaromsaa Iimeeyiliin Ergi',
      accountStatus: 'Haala Akkaawuntii',
      providerKyc: 'KYC Ogeessaa',
      livenessCheck: 'Qorannoo Lubbuu Kallattii',
      faydaId: 'Waraqaa Faydaa',
      memberSince: 'Guyyaa Miseensummaa',
      activeRoles: 'Gaheewwan Sirnaa Hojjetan',
      providerKycQr: 'KYC Ogeessaa fi QR',
      myActivity: 'Sochii Koo',
      signOut: 'Ba’i',
      signingOut: 'Ba’aa jira...',
    },
    cart: {
      title: 'Kuusaa Daldala Hedduu fi Kaffaltii',
      subtitle: 'Gatii ETB ifa ta’ee fi kaffaltii ergaa daldalaan qoodame',
      emptyTitle: 'Kuusaan kee duwwaa dha',
      emptyDesc: 'Walbira qabuu fi kaffaluuf suuqiiwwan ykn mana nyaataa dhiyoo irraa dabali.',
      fulfillmentOption: 'Filannoo Fudhannaa',
      doorDelivery: 'Ergaa Hanga Balbalaatti',
      storePickup: 'Suuqii Irraa Fudhachuu',
      deliveryAddressLabel: 'Teessoo / Mallattoo Ergaa',
      deliveryAddressPlaceholder: 'fkn: Bolee Madhaanii’aalem, Gamoo 4',
      deliverySpeedSharing: 'Saffisa Ergaa fi Qooddachuu Gatii',
      calculatingShare: 'Qooddii daandii shallagaa jira...',
      standardDelivery: 'Ergaa Idilee',
      directSingleTrip: 'Imala qeenxee kallattii',
      groupDelivery: 'Ergaa Garee',
      sharedSameRoad: 'Ergaa garee daandii tokkoo',
      joiningBatch: 'Gareetti makamaa jira',
      newBatch: 'Garee haaraa',
      lowerFee: 'kaffaltii gadi aanaa',
      vendorSubtotal: 'Ida’ama xiqqaa gurguraa',
      discountSavings: 'Qusannaa hir’ina gatii',
      deliveryLabel: 'Ergaa',
      providerCovered: 'Gurguraan kan uwwifame',
      groupRoadShare: 'Qooddii Daandii Garee',
      beyondFreeKm: 'daangaa tolaa ol',
      storePickupShort: 'Suuqii Irraa Fudhachuu',
      freeZero: 'TOLA (0 ETB)',
      groupDeliverySavings: 'Qusannaa ergaa garee',
      taxFromSeller: 'Gibira / VAT (Gatii gurguraa keessatti hammatame)',
      taxBuyerMixed: 'mi’oota bitaan kaffalaman irratti',
      taxBuyer: 'Bitaan kan kaffalamu',
      noTaxAdded: '0.00 ETB (Gibirri dabalataa hin jiru)',
      vendorOrderTotal: 'Ida’ama ajaja gurguraa',
      withoutDelivery: 'Ergaa Malee — Suuqii irraa qofa kan fudhatamu:',
      acceptanceTime: 'Fudhannaa fi Yeroo:',
      foodRequestNote: 'Ajaja Nyaataa — Gurguraan yeroo qophii fi ergaa ni mirkaneessa.',
      immediateAcceptNote: 'Fudhannaa Battalaa — Akka sagantaatti qophaa’a.',
      orderRequestNote: 'Gaaffii Ajajaa — Gurguraan yeroo qophii fi ergaa ni mirkaneessa.',
      returnLossLabel: 'Yoo Hin Jaallatamne (Deebisuu):',
      returnableWithin: 'Kan deebi’u keessatti',
      itemLoss: 'Kisaaraa mi’aa',
      nonRefundableFee: 'Kaffaltiin ergaa hin deebi’u',
      deliveryRefunded: 'Kaffaltiin ergaa ni deebi’a',
      noDeliveryFee: 'Kaffaltiin ergaa hin jiru',
      totalBuyerLoss: 'Ida’ama kisaaraa bitaa',
      refund: 'Deebii',
      nonReturnableFinalSale: 'Hin Deebi’u (Gurgurtaa Dhumaa) — %100',
      ethiopianPaymentMethod: 'Karaa Kaffaltii Itoophiyaa',
      chapaDesc: 'Chapa Telebirr, CBE Birr, baankota Itoophiyaa fi kaardii nageenyaan ni deeggara.',
      payoDesc: 'Payo dabarsa baankii Itoophiyaa mirkanaa’aa battalaan akka xumurtu si gargaara.',
      sameRoadSavings: 'Qusannaa Daandii Tokkoo',
      combinedCheckoutTotal: 'Ida’ama Kaffaltii Waliigalaa',
      vendorOrderSingular: 'ajaja gurguraa',
      vendorOrderPlural: 'ajajoota gurgurtuu',
      confirmAndPay: 'Mirkaneessii Kaffali',
      processingOrders: 'Ajajoota raawwachaa jira...',
      signInToCheckout: 'Kaffaluuf Seeni',
      chapaSplitPay: 'Chapa Split Pay',
      payoDirect: 'Payo Direct',
      telebirr: 'Telebirr',
      cbeBirr: 'CBE Birr',
      bankTransfer: 'Dabarsa Baankii',
      cashOnDelivery: 'Yeroo Ga’u Callaan',
    },
    compare: {
      title: 'Walbira Qabinsa Gatii fi Tajaajilaa',
      subtitle: 'Gatii bu’uuraa, safartuu, kaffaltii dabalataa fi fageenya walbira qabuu',
      emptyHint: 'Gatii walbira qabuuf "+ Walbira Qabi" tuquun hanga 3 filadhaa.',
      attribute: 'Ulaagaa',
      remove: 'Kaasi',
      provider: 'Kennituu',
      distance: 'Fageenya',
      displayedPrice: 'Gatii Mul’atu',
      pricingModel: 'Akkaataa Gatii',
      additionalFees: 'Kaffaltii Dabalataa / Qabsiisaa',
      none: 'Homaa',
      deliveryAcceptance: 'Ergaa fi Fudhannaa',
      directContract: 'Quunnamtii Kallattii fi Waliigaltee',
      withDelivery: 'Ergaa Qaba',
      withoutDelivery: 'Ergaa Hin Qabu (Suuqii Irraa Qofa)',
      buyerPaysDelivery: 'Bitaan ergaa kaffala',
      orderRequest: 'Gaaffii Ajajaa',
      immediateAccept: 'Battala Fudhata',
      sellerAccept: 'Gurguraan Fudhata',
      taxVat: 'Gibira / VAT',
      perServiceAgreement: 'Akka Waliigaltee Tajaajilaatti',
      taxFromSeller: 'Gurguraa Irraa (Bitaan gatii mul’atu qofa kaffala)',
      taxFromBuyer: 'Bitaa Irraa (VAT kaffaltii irratti dabalama)',
      unsatisfiedReturnLoss: 'Yoo Hin Jaallatamne (Deebisuu)',
      perContractTerms: 'Akka Waliigaltee Tajaajilaatti',
      lossesDeliveryFee: 'Kaffaltii ergaa hin deebi’u',
      deliveryRefunded: 'Ergaan ni deebi’a',
      nonReturnableLoss: 'Hin Deebi’u (%100)',
      ratingAvailability: 'Sadarkaa fi Qophii',
      viewEditMyAd: 'Beeksisa Koo Ilaali / Gulaali',
      inspectProceed: 'Ilaaliitii Itti Fufi',
    },
    jobSeeker: {
      title: 'Akka Hojii Barbaadaa Dhuunfaatti Of Beeksisi',
      subtitle:
        'Hayyamni daldalaa hin barbaachisu — hojjechiistoonni ibsa kee barbaadan dhiyeenyaan si argatu.',
      headlineRole: 'Mata-duree / Gahee Hojii Barbaaddu',
      headlinePlaceholder: 'fkn: Ogeessa Elektirikaa fi Soolarii Mirkaneeffame',
      workCategory: 'Gosa Hojii',
      searchableDesc: 'Ibsa Bal’aa Barbaadamu (Ogummaa, Muuxannoo, Meeshaalee, Afaanota)',
      descPlaceholder:
        'Hojii hojjettu, waggaa muuxannoo, meeshaalee qabduu fi naannoo hojjettu ibsi.',
      keySkills: 'Ogummaawwan Ijoo (jechoota barbaachaa)',
      skillsPlaceholder: 'fkn: Elektirika, Ujummoo Bishaanii, Xoobii, Konkolaachisuu',
      expAvailability: 'Muuxannoo fi Yeroo Qophii',
      expPlaceholder: 'fkn: Muuxannoo waggaa 4 · Yeroo guutuu ykn guyyaa',
      expectedRate: 'Kaffaltii Eegamu (ETB)',
      negotiableQuote: 'Mariidhaan / Yeroo quunnamtii murtaa’a',
      engagementType: 'Akkaataa Waliigaltee Hojii',
      oneTimeContract: 'Kontiraata Yeroo Tokkoo',
      fullTime: 'Yeroo Guutuu (Full-Time)',
      perHour: 'Kaffaltii Sa’aatiin',
      perDay: 'Guyyaan',
      perMonth: 'Ji’aan',
      amountEtb: 'Hanga (ETB)',
      phoneNumber: 'Lakkoofsa Bilbilaa',
      subCity: 'Kutaa Magaalaa',
      landmark: 'Naannoo / Mallattoo',
      coordinates: 'Koo’oordineetii Iddoo',
      photosLabel: 'Suuraawwan',
      uploadCv: 'CV Olkaa’i (Dirqama Miti)',
      youtubeLink: 'Liinkii YouTube seensaa (dirqama miti)',
      publishBtn: 'Beeksisa Hojii Barbaadaa Maxxansi',
      publishingBtn: 'Maxxansaa jira...',
      myAdsTitle: 'Beeksisoota Hojii Barbaadaa Koo',
      refreshing: 'Haaromsaa jira...',
      noAdsYet: 'Hanga ammaatti beeksisa hojii barbaadaa dhuunfaa hin maxxansine.',
      editBtn: 'Gulaali',
      negotiable: 'Mariidhaan',
    },
    business: {
      portalTitle: 'Bulchiinsa Poortaalii Daldalaa',
      providerBadge: 'Haala Kennituu',
      viewAsDiscoverer: 'Akka Barbaadaatti (Discoverer) Ilaali',
      viewAsProvider: 'Akka Kennituutti (Provider) Ilaali',
      sectionStorefront: 'Suuqii fi Hojiilee',
      sectionFinance: 'Daldalaa fi Maallaqa',
      sectionTrust: 'Amanamummaa fi Mirkaneessa',
      tabCatalog: 'Tarree fi Gatii',
      tabOrders: 'Ajajootaa fi Ergaa',
      tabBookings: 'Qabannaa fi Tilmaama',
      tabMessages: 'Ergaawwan & Marii Kallattii',
      tabRecruitment: 'Qacarrii Hojjettootaa',
      tabPayouts: 'Kaffaltii fi Galmee',
      tabRegister: 'Daldalaa fi Iddoo',
      tabKyc: 'KYC Ogeessaa',
      tabPeerVouch: 'Hiriyaa QRn Mirkaneessi',
      tabApprovals: 'Mirkaneessa Ogeeyyii',
      newListingBtn: 'Haaraa Dabali',
      closeComposer: 'Cufi',
      activeListings: 'Tarree Hojjetan',
      pendingOrders: 'Ajaja Eeggatan',
      totalBookings: 'Qabannaawwan',
      netEarnings: 'Galii Qulqulluu',
      registerBusinessBtn: 'Daldala Galmeessiitii Iddoo Tuqi',
      broadcastGps: 'GPS Kallattii Amma Ergi',
      savePayoutAccount: 'Akkaawuntii Kaffaltii Daldalaa Olkaa’i',
    },
    admin: {
      title: 'Wiirtuu Bulchiinsa Sirnaa',
      subtitle:
        'Ragaalee tajaajilaa qindeessaa, Faydaa mirkaneessaa, waldhabdee eeskroo hiikaa, gabaasa gibira mootummaa baasaa.',
      tabRequirements: 'Ulaagaa Ragaalee Tajaajilaa',
      tabProviderKyc: 'Mirkaneessa Ogeeyyii (KYC)',
      tabBusinessesUsers: 'Daldalaa fi Fayyadamtoota',
      tabCategories: 'Gosa Tajaajilaa',
      tabPolicy: 'Imaammata Gatii fi Garee',
      tabTaxReport: 'Gabaasa Gibira Mootummaa',
      tabAudit: 'Galmee Odiitii',
      taxReportTitle: 'Gabaasa To’annoo Gibira Mootummaa (MoR / ERCA)',
      taxReportSubtitle:
        'VAT (15%), Withholding Tax (2% >=3,000 ETB), hordoffii kaffaltii dijitaalaa fi callaa, fi galmee nagahee gibiraa.',
      exportCsv: 'CSV Gibiraa Buufadhu',
      printReport: 'Gabaasa Seeraa Maxxansi',
      refreshReport: 'Daataa Haaromsi',
      totalTaxDue: 'Gibira Mootummaaf Kaffalamu',
      vatCollected: 'VAT Walitti Qabame (15%)',
      whtCollected: 'Withholding Tax (2%)',
      taxableBase: 'Gatii Gibirri Irratti Shallagamu',
      digitalCompliance: 'Sadarkaa Kaffaltii Dijitaalaa',
      escrowHeldKpi: 'Eeskroo Qabame / Dhaabbate',
      taxpayerBreakdownTitle: 'Cuunfaa Gibira Kaffaltootaa fi Daldaltootaa',
      fiscalLedgerTitle: 'Galmee Nagahee Gibira Mootummaa Bal’aa',
      disputesQueueTitle: 'Furmaata Waldhabdee Eeskroo fi Hanna',
      resolveRefund: 'Ergaaf Deebisi (Hanni Mirkanaa’eera)',
      resolveRelease: 'Konkolaachisaaf Gadhiisi (Sirrii dha)',
      step1Title: 'Tarkaanfii 1: Gosa Ragaa Galmeessi',
      step2Title: 'Tarkaanfii 2: Ragaalee Gosa Tajaajilaan Walqabsiisi',
      registerDocBtn: 'Gosa Ragaa Galmeessi',
      updateDocBtn: 'Gosa Ragaa Haaromsi',
      cancelEditBtn: 'Gulaallii Haqi',
      mapDocBtn: 'Gosa Tajaajilaatti Hidhi',
      updateReqBtn: 'Jijjiirama Ulaagaa Olkaa’i',
      confirmDeleteBtn: 'Balleessuu Mirkaneessi',
      addCategoryBtn: 'Gosa Tajaajilaa Uumi',
      updateCategoryBtn: 'Jijjiirama Gosa Tajaajilaa Olkaa’i',
      savePolicyBtn: 'Imaammata Gatii fi Fageenyaa Olkaa’i',
      saveGovernanceBtn: 'Seera Mirkaneessa QR Olkaa’i',
      saveCommissionAccountBtn: 'Akkaawuntii Koomishinii Olkaa’i',
      saveGroupPolicyBtn: 'Imaammata Ergaa Garee Olkaa’i',
      forceDispatchBtn: 'Battalaan Bobbaasi',
      auditLogsTitle: 'Galmee Odiitii Sirnaa',
      activeAdminLabel: 'Bulchaa Hojjetu:',
      configuredAdminsLabel: 'Bulchitoota Qindaa’an',
      frozenDisputesSuffix: 'Waldhabdee Eeskroo Dhaabbate',
      dismissMessageAria: 'Ergaa cufi',
      allPaymentMethods: 'Maloota Kaffaltii Hunda',
      allTaxpayers: 'Daldalaa fi Konkolaachistoota Galmaa’an Hunda',
      fromDate: 'Guyyaa Irraa',
      toDate: 'Hanga Guyyaa',
      paymentChannel: 'Karaa Kaffaltii',
      taxpayerBusiness: 'Gibira Kaffalaa / Daldala',
      aggregatingTaxLedger: 'Galmee gibira mootummaa walitti qabaa jira...',
      noFrozenDisputes: 'Waldhabdeen eeskroo ykn ergaa dhaabbate tokkollee hin jiru.',
      noAuditLogs: 'Hanga ammaatti galmeen odiitii hin jiru.',
      unassigned: 'Hin Ramadamne',
    },
    presence: {
      activeNow: 'Amma sarara irra',
      minutesAgo: 'daqiiqaa dura',
      hoursAgo: 'sa’aatii dura',
      daysAgo: 'guyyaa dura',
      offline: 'Sarara ala',
      approxClockMin: 'daqiiqaa (sa’aatiin)',
      confirmedOnAccept: 'Yeroo fudhatamu mirkanaa’a',
    },
    authErrors: {
      bannerPrefix: 'Rakkoo seenumsaa:',
      dismiss: 'Cufi',
      serviceUnavailable: 'Tajaajilli mirkaneessa eenyummaa yeroodhaaf hin argamu.',
      domainUnauthorized: 'Domeenii hin hayyamamne. Deeggarsa quunnamaa.',
      invalidCredential: 'Iimeeyilii ykn jechi darbii sirrii miti.',
      emailInUse: 'Akkaawuntiin iimeeyilii kanaan duraan jira. Seenuu yaali.',
      weakPassword: 'Jechi darbii yoo xiqqaate qubee 6 qabaachuu qaba.',
      invalidEmail: 'Maaloo teessoo iimeeyilii sirrii galchi.',
      tooManyRequests: 'Yaaliin baay’ateera. Yeroo muraasa booda irra deebi’ii yaali.',
      requiresRecentLogin: 'Nageenyaaf jecha darbii osoo hin jijjiirin dura ba’iitii deebi’ii seeni.',
      accountExistsDiffCred: 'Iimeeyiliin kun mala seensaa biraan walqabateera.',
      networkFailed: 'Yeroo seenaa rakkoon interneetii uumameera.',
      popupBlocked: 'Foddaan popup biraawuzariin dhoorkameera. Maaloo hayyami.',
      popupClosed: 'Foddaan seensaa osoo hin xumuramin cufameera.',
      operationNotAllowed: 'Malli seensaa kun ammaaf hin banamne.',
      fallbackFailed: 'Seenuun hin milkoofne. Irra deebi’ii yaali.',
    },
    notifications: {
      moreUnreadSingular: 'beeksisa hin dubbifamne dabalataa',
      moreUnreadPlural: 'beeksisawwan hin dubbifamne dabalataa',
      viewAll: 'Hunda Ilaali',
      markAllRead: 'Hunda akka dubbifametti qabi',
      unreadMessage: 'Ergaa Hin Dubbifamne',
      unreadOffer: 'Gaaffii / Dhiyeessii Hin Dubbifamne',
      unreadAlert: 'Akeekkachiisa Hin Dubbifamne',
      unreadNotification: 'Beeksisa Hin Dubbifamne',
      markRead: 'Dubbifame',
      openMessage: 'Ergaa Bani',
      open: 'Bani',
      staysVisibleHint: 'Hanga dubbistutti asitti mul’ata',
      readAndDismiss: 'Dubbisiitii Cufi',
    },
    chat: {
      playPauseVoice: 'Ergaa sagalee taphachiisi ykn dhaabi',
      voiceLabel: 'Sagalee',
      defaultTitle: 'Marii Kallattii',
      defaultPlaceholder: 'Deebii barreessuuf ergaa galchi...',
      micUnavailable: 'Biraawuzara kana irratti sagalee waraabuun hin hojjetu.',
      micDenied: 'Hayyamni maayikiroofoonii dhoorkameera. Ergaa sagalee erguuf hayyami.',
      sendingVoiceFailed: 'Ergaa sagalee erguun hin danda’amne.',
      sendMsgFailed: 'Ergaa erguun hin danda’amne.',
      signInPrompt: 'Marii kallattii jalqabuuf seenaa.',
      selfAdNotice: 'Kun beeksisa keeti. Gaaffiiwwan maamilaa Poortaalii Daldalaa → Ergaawwan keessatti mul’atu.',
      liveBadge: 'Kallattii',
      connectingBadge: 'Walqabachaa jira',
      loadingConversation: 'Marii fe’aa jira...',
      noMessagesYet: 'Ergaan homtuu hin jiru',
      voiceHintPlaceholder: 'Ergaa barreessi ykn sagalee waraabi...',
      senderProvider: 'Kennituu',
      senderAdmin: 'Bulchaa',
      senderCustomer: 'Maamila',
      youLabel: 'Ati',
      recordingVoice: 'Sagalee waraabaa jira...',
      stopSendVoice: 'Dhaabii Ergi',
      recordVoiceAria: 'Ergaa sagalee waraabi',
      sendingBtn: 'Ergaa jira...',
      sendBtn: 'Ergi',
      contractOffersHeading: 'Dhiyeessii Waliigaltee fi Fudhannaa',
    },
    contracts: {
      heading: 'Waliigaltee Tajaajilaa fi Dhiyeessii',
      oneClickHint: 'Dhiyeessii waliigaltee seera qabeessa ergi ykn cuqaasa tokkoon fudhadhu',
      createBtn: '+ Waliigaltee Uumi',
      hideForm: 'Unka Dhoksi',
      signInPrompt: 'Waliigaltee tajaajilaa erguu ykn fudhachuuf seeni.',
      typeFixed: 'Tajaajila Gatii Dhaabbataa',
      typePerHour: 'Gatii Sa’aatiin',
      typeOneTime: 'Kontiraata Yeroo Tokkoo',
      typeFullTime: 'Qacarrii Yeroo Guutuu',
      typePerDay: 'Kontiraata Guyyaan',
      typePerMonth: 'Waliigaltee Ji’aan',
      schedCompletion: 'Yeroo Xumuramutti',
      schedMilestone: '50% Dursaa / 50% Dhumaa',
      schedMonthly: 'Kaffaltii Ji’aa',
      schedHourly: 'Kaffaltii Sa’aatii',
      titleLabel: 'Mata-duree Waliigaltee / Daangaa Hojii *',
      titlePlaceholder: 'fkn: Sarara Elektirikaa Mana Guutuu',
      typeLabel: 'Gosa Waliigaltee / Gatii',
      priceLabel: 'Gatii Dhiyaate (ETB) *',
      scheduleLabel: 'Sagantaa Kaffaltii',
      startDateLabel: 'Guyyaa Jalqabaa',
      endDateLabel: 'Guyyaa Xumuraa (Dirqama Miti)',
      deliverablesLabel: 'Bu’aawwan fi Haalota',
      deliverablesPlaceholder: 'Hojiiwwan ijoo, meeshaalee, wabii ykn sa’aatii hojii...',
      sendOfferBtn: 'Dhiyeessii Waliigaltee Ergi',
      sendingOfferBtn: 'Waliigaltee Ergaa Jira...',
      emptyMsg: 'Hanga ammaatti dhiyeessiin waliigaltee hin ergamne. Termoota dhiyeessuuf "+ Waliigaltee Uumi" tuqi.',
      serviceGiverLabel: 'Kennituu Tajaajilaa:',
      clientLabel: 'Maamila:',
      deliverablesPrefix: 'Bu’aawwan:',
      timelinePrefix: 'Yeroo:',
      tbd: 'Kan Murtaa’u',
      openTimeline: 'Banaa',
      notePrefix: 'Yaadannoo:',
      awaitingOther: 'Dhiyeessiin ergameera · Deebii garee biraa eegaa jira',
      withdrawOffer: 'Dhiyeessii Haqi',
      acceptContract: 'Waliigaltee Fudhadhu',
      counterOfferBtn: 'Gatii Deebii Dhiyeessi',
      declineBtn: 'Didi',
      counterPriceLabel: 'Gatii Deebii Yaadame (ETB)',
      counterNotePlaceholder: 'Sababa ykn haala fooyya’e...',
      sendCounterBtn: 'Gatii Deebii Ergi',
      startWorkBtn: 'Hojii Jalqabi',
      markCompletedBtn: 'Hojiin Xumurameera Jedhi',
      contractCompleted: 'Waliigalteen Xumurameera',
      statusUpdated: 'gara kanatti haaromfame',
      titlePriceRequired: 'Mata-duree waliigaltee fi gatii sirrii ETBn galchi.',
      offerSent: 'Dhiyeessiin waliigaltee garee biraatti ergameera.',
      couldNotSend: 'Dhiyeessii waliigaltee erguun hin danda’amne.',
      counterPositiveRequired: 'Gatii deebii sirrii ETBn galchi.',
      counterSent: 'Gatiin deebii ergameera.',
      couldNotCounter: 'Gatii deebii erguun hin danda’amne.',
      couldNotUpdate: 'Waliigaltee haaromsuun hin danda’amne.',
    },
    map: {
      servicePopup: 'Tajaajila',
      openMapTitle: 'Kaartaa OpenStreetMap Kallattii',
      greenLiveGps: 'Magariisa: GPS Kallattii',
      amberStorefront: 'Keelloo: Bakka Suuqii',
      centerMyGps: 'GPS Koo Irra Kaa’i',
      realTimeActive: 'GPS Kallattii Hojjetaa Jira',
      useRealTimeGps: 'GPS Kallattii Fayyadami',
      gpsNotSupported: 'Biraawuzara kana keessatti GPS hin deeggaramu.',
      capturingGps: 'Koo’oordineetii GPS kallattii qabachaa jira...',
      gpsCapturedSuccess: 'GPS kallattii qabameera',
      gpsErrorPrefix: 'GPS argachuun hin danda’amne',
      gpsPrompt: 'Bakka sirrii qabachuuf "GPS Kallattii Fayyadami" tuqi ykn kaartaa tuqi.',
      pinnedPopup: 'Kan Filatame',
      driverTelemetryTitle: 'Hordoffii Konkolaachisaa Kallattii',
      gpsActiveStatus: 'GPS HOJJETAA JIRA',
      waitingDriverGps: 'Mallattoo GPS konkolaachisaa eegaa jira...',
      routeHubLabel: 'Wiirtuu Daandii',
      stopPrefix: 'Buufata',
      assignedPartnerLive: 'Konkolaachisaa Ramadame · Bakka Kallattii',
      routeCorridorLabel: 'Daandii Qindaa’aa',
      stopsUnit: 'buufata',
      osrmRouteLabel: 'Daandii OSRM',
      osrmFallbackHint: 'Tilmaama sarara kallattii fayyadamaa jira (OSRM sarara ala).',
      pickupPrefix: 'Ka’umsa:',
      destinationPrefix: 'Ga’umsa:',
      loadingKnownLocations: 'Iddoowwan beekamoo fe’aa jira...',
      selectKnownLocation: 'Iddoo Beekamaa Filadhu',
      pinPrefix: 'Tuqa:',
    },
    listingVisual: {
      companyLogo: 'Faajjii Dhaabbataa',
      cvAttached: 'CVn Hidhameera',
      cvIncluded: 'CV Qaba',
      introVideo: 'Viidiyoo Seensaa',
      youtubeIntro: 'Viidiyoo YouTube',
      viewImage: 'Suuraa ilaali',
      prevImage: 'Suuraa duraa',
      nextImage: 'Suuraa itti aanu',
      types: {
        PRODUCT: 'Mi’a / Oomisha',
        FOOD: 'Nyaataa fi Dhugaatii',
        SERVICE: 'Tajaajila',
        RENTAL: 'Kireessaa',
        JOB: 'Hojii Banaa',
        HEALTHCARE: 'Fayyaa',
        EDUCATION: 'Barnoota',
        TRANSPORT: 'Geejjiba',
        JOB_SEEKER: 'Hojii Barbaadaa',
      },
    },
  },
};
