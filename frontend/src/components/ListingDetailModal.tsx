import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  ImagePlus,
  Loader2,
  Lock,
  Pencil,
  Play,
  ShieldAlert,
  ShieldCheck,
  Star,
  Upload,
  User,
  Video,
  X,
} from 'lucide-react';
import type { BookingRecord, Business, Listing, ListingMetadata, ReviewItem } from '../types/nearestyou.ts';
import { calculateDistanceKm, formatEtb } from '../utils/geo.ts';
import { formatPricingModelLabel, TRANSLATIONS, type AppLanguage } from '../utils/i18n.ts';
import {
  compressImageFile,
  extractYouTubeVideoId,
  getListingImages,
  getYouTubeEmbedUrl,
  MAX_PRODUCT_IMAGES,
  readFileAsDataUrl,
} from '../utils/media.ts';
import {
  getAdvertiserProfileName,
  getMessageTimeProviderLabel,
  getPublicProviderLabel,
  getPublicProviderRoleLabel,
  isServiceGiverOrJobSeeker,
} from '../utils/sellerDisplay.ts';
import { businessApi } from '../api/index.ts';
import { calculateReturnLoss, getListingPolicy } from '../utils/listingPolicy.ts';
import { ContractOfferSection } from './ContractOfferSection.tsx';
import { ListingVisual } from './ListingVisual.tsx';
import { LiveChatPanel } from './LiveChatPanel.tsx';
import { useAuth } from '../context/AuthContext.tsx';

interface ListingDetailModalProps {
  listing: Listing | null;
  business: Business | null;
  reviews: ReviewItem[];
  userLat: number;
  userLng: number;
  language?: AppLanguage;
  initialEditMode?: boolean;
  onClose: () => void;
  onAddToCart: (listing: Listing, business: Business, variant?: string) => void;
  onActionSuccess: (message: string) => void;
  onMessageDelivered?: (info: {
    recipientLabel: string;
    preview: string;
    threadKey: string;
  }) => void;
  onListingUpdated?: (updated: Listing) => void;
  onBookingCreated?: (booking: BookingRecord) => void;
}

const LISTING_MODAL_COPY: Record<
  AppLanguage,
  {
    ownAdBookingError: string;
    ownAdJobError: string;
    requestFailed: string;
    unableComplete: string;
    appFailed: string;
    failedSubmitApp: string;
    maxImagesError: (max: number) => string;
    failedProcessImage: string;
    failedReadCv: string;
    failedReadLogo: string;
    titleDescRequired: string;
    invalidYoutube: string;
    basePricePositive: string;
    confirmTaxBeforeSaving: string;
    unableSaveChanges: string;
    serviceRequestSent: (ref: string, price: string) => string;
    bookingConfirmed: (ref: string, price: string) => string;
    appOfferSubmitted: (title: string) => string;
    savedChanges: (title: string) => string;
    defaultApplicant: string;
    defaultSkillsNote: string;
    defaultCoverLetter: string;
    kmAway: string;
    previewAd: string;
    editAd: string;
    closeAria: string;
    youtubeIntroTitle: string;
    openOnYoutube: string;
    cvTitle: string;
    cvFallback: string;
    downloadViewCv: string;
    individualJobSeeker: string;
    verifiedServiceGiver: string;
    licenseLabel: string;
    skillsLabel: string;
    experienceLabel: string;
    locationLabel: string;
    contactLabel: string;
    hoursLabel: string;
    sellerIdentityHiddenHint: string;
    pricingFormulaTitle: string;
    verifiedReviewsTitle: string;
    currencyLabel: string;
    negotiable: string;
    calloutFeeLine: (amt: string) => string;
    depositLine: (amt: string) => string;
    editTitleHeading: string;
    nonSensitiveFields: string;
    adTitleLabel: string;
    descriptionLabel: string;
    pricingTypeLabel: string;
    pricingUnitLabel: string;
    negotiableCheck: string;
    priceEtbLabel: string;
    discountPriceLabel: string;
    optionalPlaceholder: string;
    calloutFeeLabel: string;
    depositLabel: string;
    optOneTime: string;
    optFullTime: string;
    optPerHour: string;
    optPerDay: string;
    optPerMonth: string;
    optPerSession: string;
    optFixed: string;
    optPerUnit: string;
    optCalculated: string;
    optQuote: string;
    skillsSearchableLabel: string;
    skillsPlaceholder: string;
    experienceSummaryLabel: string;
    experiencePlaceholder: string;
    cvDocumentLabel: string;
    replaceCv: string;
    uploadCv: string;
    removeCv: string;
    youtubeLinkLabel: string;
    companyLogoLabel: string;
    uploadLogo: string;
    pasteLogoUrl: string;
    photosLabel: string;
    addPhotos: string;
    pasteImageUrl: string;
    addBtn: string;
    policySectionTitle: string;
    deliveryAvailLabel: string;
    withDeliveryOption: string;
    pickupOnlyOption: string;
    orderAcceptLabel: string;
    foodOrderRequestNote: string;
    immediateAcceptOption: string;
    requestAcceptOption: string;
    readyTimeLabel: string;
    deliveryTimeLabel: string;
    providerRadiusLabel: string;
    radiusFreeNote: (km: number) => string;
    radiusBuyerPaysNote: string;
    taxRespTitle: string;
    taxSellerTitle: string;
    taxSellerDesc: string;
    taxBuyerTitle: string;
    taxBuyerDesc: string;
    taxConfirmSeller: string;
    taxConfirmBuyer: string;
    unsatisfiedTitle: string;
    returnableOption: string;
    nonReturnableOption: string;
    windowDaysLabel: string;
    buyerLossPctLabel: string;
    fixedDeductionLabel: string;
    buyerLosesDeliveryCheck: string;
    conditionNotePlaceholder: string;
    previewReturnSummary: (item: string, freeKm: number, deliv: string, lost: string, refund: string) => string;
    availabilityLabel: string;
    availAvailable: string;
    availUnavailable: string;
    availOutOfStock: string;
    listingVisibilityLabel: string;
    visActive: string;
    visDraft: string;
    protectedFieldsTitle: string;
    protectedFieldsHint: string;
    profileField: string;
    typeField: string;
    currencyField: string;
    verificationField: string;
    licenseField: string;
    savingChanges: string;
    saveAdChanges: string;
    cancel: string;
    yourAdTitle: string;
    yourAdDesc: string;
    statusLabel: string;
    deliveryLabel: string;
    taxVatLabel: string;
    returnIfUnsatisfiedLabel: string;
    nonReturnable: string;
    verificationLockedLabel: string;
    editAdNonSensitiveBtn: string;
    taxSellerShort: string;
    taxBuyerShort: string;
    withDeliveryShort: (mins: number, freeKm: number) => string;
    pickupOnlyShort: string;
    returnSummaryShort: (days: number, pct: number, fixed: string) => string;
    disclosureTitle: string;
    deliveryBold: string;
    taxVatBold: string;
    orderAcceptBold: string;
    ifUnsatisfiedBold: string;
    withDeliveryDisclosure: (ready: number, deliv: number, freeKm: number) => string;
    pickupOnlyDisclosure: (landmark: string, subCity: string, ready: number) => string;
    taxSellerDisclosure: string;
    taxBuyerDisclosure: string;
    foodOrderDisclosure: string;
    immediateAcceptDisclosure: (ready: number, deliv: number) => string;
    requestAcceptDisclosure: string;
    returnableDisclosure: (days: number, pct: number, fixed: string, delivAvailable: boolean, nonRefundable: boolean) => string;
    nonReturnableDisclosure: string;
    sampleBuyerLoss: (item: string, delivAvailable: boolean, freeKm: number, estDeliv: string, lost: string, refund: string) => string;
    sellerNotePrefix: string;
    selectVariant: string;
    addToCartPrefix: string;
    noExtraTax: string;
    plusVat: string;
    contactLiveChat: (name: string) => string;
    contactWriteMessage: (name: string) => string;
    maskedMessageTitle: string;
    wsRepliesSubtitle: (model: string) => string;
    writeMessagePlaceholder: string;
    scheduleVisitBtn: string;
    scheduleServiceBtn: string;
    calculatorTitle: string;
    distanceLabel: string;
    crewWorkersLabel: string;
    workersUnit: string;
    surfaceAreaLabel: string;
    durationQtyLabel: (unit: string) => string;
    startDateLabel: string;
    preferredDateLabel: string;
    endDateLabel: string;
    preferredTimeLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    itemizedEstimateTitle: string;
    totalPayableLabel: string;
    baseMovingFee: string;
    distanceLine: (km: number, rate: number) => string;
    crewLine: (workers: number, rate: number) => string;
    dedicatedVehicleFee: string;
    surfaceAreaLine: (sqm: number, rate: number) => string;
    monthlyRentalLine: (months: number, base: string) => string;
    dailyRentalLine: (days: number, base: string) => string;
    refundableDepositLine: string;
    calloutInspectionLine: string;
    cashLabel: string;
    sending: string;
    sendHireProposalNeg: string;
    sendHireProposal: (amt: string) => string;
    sendQuoteRequest: (amt: string) => string;
    sendServiceRequest: (amt: string) => string;
    reserveDates: (amt: string) => string;
    confirmBooking: (amt: string) => string;
    employmentTypeLabel: string;
    verifiedVacancyFallback: string;
    fullNamePlaceholder: string;
    phonePlaceholder: string;
    keySkillsPlaceholder: string;
    yearsExpPlaceholder: string;
    expectedCompPlaceholder: string;
    coverLetterPlaceholder: string;
    submittingApp: string;
    submitJobApp: string;
    liveChatTitle: (name: string) => string;
    messageEmployer: string;
    messageSeller: string;
    sellerRevealedSubtitle: string;
    writeMessageBelowSubtitle: string;
  }
> = {
  en: {
    ownAdBookingError: 'You cannot send a service request or booking to your own advertisement.',
    ownAdJobError: 'You cannot apply to your own job advertisement.',
    requestFailed: 'Request failed.',
    unableComplete: 'Unable to complete request.',
    appFailed: 'Application failed.',
    failedSubmitApp: 'Failed to submit application.',
    maxImagesError: (max) => `Maximum ${max} images allowed.`,
    failedProcessImage: 'Failed to process selected image(s).',
    failedReadCv: 'Failed to read CV document.',
    failedReadLogo: 'Failed to read company logo.',
    titleDescRequired: 'Title and description are required.',
    invalidYoutube: 'Please enter a valid YouTube video URL (youtube.com or youtu.be).',
    basePricePositive: 'Base price must be greater than 0 ETB.',
    confirmTaxBeforeSaving:
      'Please confirm whether tax is covered by the seller or added for the buyer before saving.',
    unableSaveChanges: 'Unable to save advertisement changes.',
    serviceRequestSent: (ref, price) => `Service request ${ref} sent (${price}).`,
    bookingConfirmed: (ref, price) => `Booking ${ref} confirmed for ${price}.`,
    appOfferSubmitted: (title) => `Application offer submitted for "${title}".`,
    savedChanges: (title) => `Saved changes to "${title}".`,
    defaultApplicant: 'Applicant',
    defaultSkillsNote: 'Verified local experience',
    defaultCoverLetter: 'Interested in this position via Nearest You.',
    kmAway: 'km away',
    previewAd: 'Preview Ad',
    editAd: 'Edit Ad',
    closeAria: 'Close listing details',
    youtubeIntroTitle: 'Workforce Intro Video (YouTube)',
    openOnYoutube: 'Open on YouTube',
    cvTitle: 'Workforce CV / Portfolio',
    cvFallback: 'Candidate CV document',
    downloadViewCv: 'Download / View CV',
    individualJobSeeker: 'Individual Job Seeker',
    verifiedServiceGiver: 'Verified Service Giver',
    licenseLabel: 'License',
    skillsLabel: 'Skills:',
    experienceLabel: 'Experience:',
    locationLabel: 'Location:',
    contactLabel: 'Contact:',
    hoursLabel: 'Hours:',
    sellerIdentityHiddenHint: 'Seller identity is revealed when you start a message or place an order.',
    pricingFormulaTitle: 'Disclosed Pricing Formula (Mandatory Transparency)',
    verifiedReviewsTitle: 'Verified Customer Reviews',
    currencyLabel: 'Currency:',
    negotiable: 'Negotiable',
    calloutFeeLine: (amt) => `+ Call-out fee: ${amt}`,
    depositLine: (amt) => `Refundable security deposit: ${amt}`,
    editTitleHeading: 'Edit Advertisement Details',
    nonSensitiveFields: 'Non-sensitive fields',
    adTitleLabel: 'Advertisement Title',
    descriptionLabel: 'Description',
    pricingTypeLabel: 'Pricing / Engagement Type',
    pricingUnitLabel: 'Pricing Unit',
    negotiableCheck: 'Negotiable / Quote on contact',
    priceEtbLabel: 'Price (ETB)',
    discountPriceLabel: 'Discount Price (Optional)',
    optionalPlaceholder: 'Optional',
    calloutFeeLabel: 'Call-out Fee (ETB)',
    depositLabel: 'Deposit (ETB)',
    optOneTime: 'One-Time Contract',
    optFullTime: 'Full-Time',
    optPerHour: 'Per Hour Payment',
    optPerDay: 'Per Day',
    optPerMonth: 'Per Month',
    optPerSession: 'Per Session',
    optFixed: 'Fixed Price',
    optPerUnit: 'Per Unit',
    optCalculated: 'Calculated Rate',
    optQuote: 'Quote / Negotiable',
    skillsSearchableLabel: 'Skills (Searchable)',
    skillsPlaceholder: 'e.g., Electrical, Plumbing',
    experienceSummaryLabel: 'Experience Summary',
    experiencePlaceholder: 'Years & shift preference',
    cvDocumentLabel: 'CV Document',
    replaceCv: 'Replace CV',
    uploadCv: 'Upload CV',
    removeCv: 'Remove CV',
    youtubeLinkLabel: 'YouTube Intro Link',
    companyLogoLabel: 'Company Logo',
    uploadLogo: 'Upload Logo',
    pasteLogoUrl: 'Or paste logo URL...',
    photosLabel: 'Photos',
    addPhotos: 'Add Photos',
    pasteImageUrl: 'Or paste image URL...',
    addBtn: 'Add',
    policySectionTitle: 'Delivery, Order Acceptance & Unsatisfied Return Policy',
    deliveryAvailLabel: 'Delivery Availability',
    withDeliveryOption: 'With Delivery Available',
    pickupOnlyOption: 'Without Delivery (Store Pickup Only)',
    orderAcceptLabel: 'Order Acceptance Mode',
    foodOrderRequestNote: 'Food Order Request (Seller reviews & confirms ready/delivery time)',
    immediateAcceptOption: 'Immediate Acceptance on Checkout',
    requestAcceptOption: 'Order Request (Seller Accepts First)',
    readyTimeLabel: 'Approx. Ready Time (minutes)',
    deliveryTimeLabel: 'Approx. Delivery Time (minutes)',
    providerRadiusLabel: 'Provider-Covered Delivery Radius (0 to X km)',
    radiusFreeNote: (km) =>
      `0 to ${km} km delivery is from you (0 ETB for buyer); beyond ${km} km buyer pays.`,
    radiusBuyerPaysNote: 'When 0 km, buyer pays distance delivery (no extra flat fee needed).',
    taxRespTitle: 'Tax Responsibility (Seller Must Confirm First)',
    taxSellerTitle: 'Tax from Seller (Included)',
    taxSellerDesc: 'Buyer pays only the visible amount; no tax added.',
    taxBuyerTitle: 'Tax from Buyer (Added)',
    taxBuyerDesc: 'VAT added on top of visible price at checkout.',
    taxConfirmSeller: 'I confirm tax is from the seller (buyer pays only visible amount, no tax added).',
    taxConfirmBuyer: 'I confirm tax is from the buyer (VAT added at checkout).',
    unsatisfiedTitle: 'If Buyer Is Unsatisfied (Returnability)',
    returnableOption: 'Returnable within Return Window',
    nonReturnableOption: 'Cannot Be Returned (Final Sale — 100% Loss)',
    windowDaysLabel: 'Window (Days)',
    buyerLossPctLabel: 'Buyer Loss (%)',
    fixedDeductionLabel: 'Fixed Deduction (ETB)',
    buyerLosesDeliveryCheck: 'Buyer loses delivery fee if returned unsatisfied',
    conditionNotePlaceholder: 'Condition note (e.g., original seal/packaging required)',
    previewReturnSummary: (item, freeKm, deliv, lost, refund) =>
      `Preview (1 unit @ ${item}${freeKm > 0 ? ` + 0 ETB delivery within 0–${freeKm} km` : ` + ${deliv} delivery`}): Buyer loses ${lost} · Refund ${refund}`,
    availabilityLabel: 'Availability',
    availAvailable: 'AVAILABLE',
    availUnavailable: 'UNAVAILABLE',
    availOutOfStock: 'OUT_OF_STOCK',
    listingVisibilityLabel: 'Listing Visibility',
    visActive: 'ACTIVE (Visible in Search)',
    visDraft: 'DRAFT (Hidden)',
    protectedFieldsTitle: 'Protected Fields (Cannot Be Edited)',
    protectedFieldsHint:
      'Identity, verification status, category, license, and currency are locked for marketplace safety.',
    profileField: 'Profile',
    typeField: 'Type',
    currencyField: 'Currency',
    verificationField: 'Verification',
    licenseField: 'License',
    savingChanges: 'Saving Changes...',
    saveAdChanges: 'Save Advertisement Changes',
    cancel: 'Cancel',
    yourAdTitle: 'This is your advertisement',
    yourAdDesc:
      'You cannot send messages, orders, or service requests to yourself. Clients who contact you appear in your Messages & Live Chat inbox.',
    statusLabel: 'Status',
    deliveryLabel: 'Delivery',
    taxVatLabel: 'Tax / VAT',
    returnIfUnsatisfiedLabel: 'Return if Unsatisfied',
    nonReturnable: 'Non-Returnable',
    verificationLockedLabel: 'Verification (Locked)',
    editAdNonSensitiveBtn: 'Edit Advertisement (Non-Sensitive Fields)',
    taxSellerShort: 'From Seller (Buyer pays visible amount only)',
    taxBuyerShort: 'From Buyer (+VAT added at checkout)',
    withDeliveryShort: (mins, freeKm) =>
      `With Delivery (~${mins} min${freeKm > 0 ? ` · Free 0–${freeKm} km` : ' · Buyer pays delivery'})`,
    pickupOnlyShort: 'Without Delivery (Pickup Only)',
    returnSummaryShort: (days, pct, fixed) => `${days}d · ${pct}% + ${fixed} loss`,
    disclosureTitle: 'Delivery, Tax, Acceptance & Unsatisfied Return Disclosure',
    deliveryBold: 'Delivery:',
    taxVatBold: 'Tax / VAT:',
    orderAcceptBold: 'Order Acceptance:',
    ifUnsatisfiedBold: 'If Unsatisfied (Returns):',
    withDeliveryDisclosure: (ready, deliv, freeKm) =>
      `With Delivery · Ready in ~${ready} min · Deliverable in ~${deliv} min · ${
        freeKm > 0
          ? `Free from 0–${freeKm} km (covered by provider); buyer pays beyond ${freeKm} km`
          : 'Buyer pays distance delivery fee'
      }`,
    pickupOnlyDisclosure: (landmark, subCity, ready) =>
      `Without Delivery (Store Pickup Only at ${landmark}, ${subCity}) · Ready in ~${ready} min`,
    taxSellerDisclosure:
      'Tax is covered by Seller — Buyer pays only the visible price (no extra tax added at checkout).',
    taxBuyerDisclosure:
      'Tax is paid by Buyer — Platform VAT is added on top of the visible price at checkout.',
    foodOrderDisclosure:
      'Order Request — Seller reviews your order and confirms exact prep & delivery time.',
    immediateAcceptDisclosure: (ready, deliv) =>
      `Immediate Acceptance — Confirmed on checkout with ~${ready} min ready / ~${deliv} min delivery.`,
    requestAcceptDisclosure:
      'Order Request — Seller accepts/rejects and confirms ready & delivery time.',
    returnableDisclosure: (days, pct, fixed, delivAvailable, nonRefundable) =>
      `Returnable within ${days} day(s). Deduction: ${pct}% item fee${fixed ? ` + ${fixed}` : ''}. ${
        delivAvailable
          ? nonRefundable
            ? 'Buyer loses the delivery fee upon return.'
            : 'Delivery fee is refunded on return.'
          : ''
      }`,
    nonReturnableDisclosure:
      'Non-Returnable (Final Sale). Buyer bears 100% of item and delivery cost if unsatisfied.',
    sampleBuyerLoss: (item, delivAvailable, freeKm, estDeliv, lost, refund) =>
      `Sample buyer loss (1 unit @ ${item}${
        delivAvailable
          ? freeKm > 0
            ? ` + 0 ETB delivery within 0–${freeKm} km`
            : ` + ${estDeliv} est. delivery`
          : ''
      }): ${lost} lost (Refund: ${refund})`,
    sellerNotePrefix: 'Seller note:',
    selectVariant: 'Select Variant / Option',
    addToCartPrefix: 'Add to Cart',
    noExtraTax: '(No extra tax)',
    plusVat: '(+VAT)',
    contactLiveChat: (name) => `Contact & Live Chat · ${name}`,
    contactWriteMessage: (name) => `Contact & Write Message · ${name}`,
    maskedMessageTitle: 'Contact & Write Message',
    wsRepliesSubtitle: (model) => `${model} · Instant WebSocket replies`,
    writeMessagePlaceholder: 'Write a message to contact or reply...',
    scheduleVisitBtn: 'Schedule Visit / Dated Engagement Request (Optional)',
    scheduleServiceBtn: 'Schedule Service Date & Estimate Request (Optional)',
    calculatorTitle: 'Interactive Price Calculator',
    distanceLabel: 'Distance',
    crewWorkersLabel: 'Crew / Workers',
    workersUnit: 'workers',
    surfaceAreaLabel: 'Surface Area',
    durationQtyLabel: (unit) => `Duration / Quantity (${unit}s)`,
    startDateLabel: 'Start Date',
    preferredDateLabel: 'Preferred Date',
    endDateLabel: 'End Date (Overlap Protected)',
    preferredTimeLabel: 'Preferred Time',
    notesLabel: 'Service / Reservation Notes',
    notesPlaceholder: 'Floor level, gate instructions, or special needs',
    itemizedEstimateTitle: 'Itemized Estimate Before Confirmation',
    totalPayableLabel: 'Total Payable',
    baseMovingFee: 'Base moving / setup fee',
    distanceLine: (km, rate) => `Distance (${km} km × ${rate} ETB)`,
    crewLine: (workers, rate) => `Crew (${workers} workers × ${rate} ETB)`,
    dedicatedVehicleFee: 'Dedicated vehicle fee',
    surfaceAreaLine: (sqm, rate) => `Surface area (${sqm} m² × ${rate} ETB)`,
    monthlyRentalLine: (months, base) => `Monthly rental (${months} mo × ${base})`,
    dailyRentalLine: (days, base) => `Daily rental (${days} days × ${base})`,
    refundableDepositLine: 'Refundable security deposit',
    calloutInspectionLine: 'Call-out / inspection fee',
    cashLabel: 'Cash',
    sending: 'Sending...',
    sendHireProposalNeg: 'Send Hire Proposal (Negotiable)',
    sendHireProposal: (amt) => `Send Hire Proposal · ${amt}`,
    sendQuoteRequest: (amt) => `Send Service Quote Request · Est. ${amt}`,
    sendServiceRequest: (amt) => `Send Service Request · ${amt}`,
    reserveDates: (amt) => `Reserve Dates · ${amt}`,
    confirmBooking: (amt) => `Confirm Booking · ${amt}`,
    employmentTypeLabel: 'Employment Type:',
    verifiedVacancyFallback: 'Verified Vacancy',
    fullNamePlaceholder: 'Full name',
    phonePlaceholder: 'Phone (+251...)',
    keySkillsPlaceholder: 'Key skills (e.g., Java, Electrical)',
    yearsExpPlaceholder: 'Years experience',
    expectedCompPlaceholder: 'Expected compensation (ETB)',
    coverLetterPlaceholder: 'Brief experience summary and availability...',
    submittingApp: 'Submitting Application...',
    submitJobApp: 'Submit Job Application',
    liveChatTitle: (name) => `Live Chat · ${name}`,
    messageEmployer: 'Message Employer',
    messageSeller: 'Message Seller',
    sellerRevealedSubtitle: 'Seller name is revealed when you send a message',
    writeMessageBelowSubtitle: 'Write a message below for instant replies',
  },
  am: {
    ownAdBookingError: 'ለራስዎ ማስታወቂያ የአገልግሎት ጥያቄ ወይም ቦታ ማስያዝ መላክ አይችሉም።',
    ownAdJobError: 'ለራስዎ የስራ ማስታወቂያ ማመልከት አይችሉም።',
    requestFailed: 'ጥያቄው አልተሳካም።',
    unableComplete: 'ጥያቄውን ማጠናቀቅ አልተቻለም።',
    appFailed: 'ማመልከቻው አልተሳካም።',
    failedSubmitApp: 'ማመልከቻውን መላክ አልተቻለም።',
    maxImagesError: (max) => `ቢበዛ ${max} ምስሎች ብቻ ይፈቀዳሉ።`,
    failedProcessImage: 'የተመረጠውን ምስል ማዘጋጀት አልተቻለም።',
    failedReadCv: 'የሲቪ ሰነዱን ማንበብ አልተቻለም።',
    failedReadLogo: 'የድርጅቱን ሎጎ ማንበብ አልተቻለም።',
    titleDescRequired: 'ርዕስ እና መግለጫ ያስፈልጋሉ።',
    invalidYoutube: 'እባክዎ ትክክለኛ የYouTube ቪዲዮ ሊንክ ያስገቡ (youtube.com ወይም youtu.be)።',
    basePricePositive: 'መነሻ ዋጋ ከ0 ብር በላይ መሆን አለበት።',
    confirmTaxBeforeSaving: 'እባክዎ ከማስቀመጥዎ በፊት ግብር በሻጭ ወይም በገዢ እንደሚሸፈን ያረጋግጡ።',
    unableSaveChanges: 'የማስታወቂያ ለውጦችን ማስቀመጥ አልተቻለም።',
    serviceRequestSent: (ref, price) => `የአገልግሎት ጥያቄ ${ref} ተልኳል (${price})።`,
    bookingConfirmed: (ref, price) => `ቦታ ማስያዝ ${ref} በ${price} ተረጋግጧል።`,
    appOfferSubmitted: (title) => `ለ"${title}" የስራ ማመልከቻ ቀርቧል።`,
    savedChanges: (title) => `በ"${title}" ላይ የተደረጉ ለውጦች ተቀምጠዋል።`,
    defaultApplicant: 'አመልካች',
    defaultSkillsNote: 'የተረጋገጠ አካባቢያዊ ልምድ',
    defaultCoverLetter: 'በNearest You በኩል ለዚህ ስራ ፍላጎት አለኝ።',
    kmAway: 'ኪ.ሜ ርቀት',
    previewAd: 'ማስታወቂያ እይ',
    editAd: 'ማስታወቂያ አርትዕ',
    closeAria: 'የዝርዝር መስኮቱን ዝጋ',
    youtubeIntroTitle: 'የሰራተኛ መግቢያ ቪዲዮ (YouTube)',
    openOnYoutube: 'በYouTube ክፈት',
    cvTitle: 'የሰራተኛ ሲቪ / ፖርትፎሊዮ',
    cvFallback: 'የእጩ ሲቪ ሰነድ',
    downloadViewCv: 'ሲቪ አውርድ / እይ',
    individualJobSeeker: 'ግለሰብ ስራ ፈላጊ',
    verifiedServiceGiver: 'የተረጋገጠ አገልግሎት ሰጪ',
    licenseLabel: 'ፈቃድ',
    skillsLabel: 'ክህሎቶች:',
    experienceLabel: 'ልምድ:',
    locationLabel: 'አድራሻ:',
    contactLabel: 'ስልክ:',
    hoursLabel: 'የስራ ሰዓት:',
    sellerIdentityHiddenHint: 'መልዕክት ሲጀምሩ ወይም ትዕዛዝ ሲያስገቡ የሻጩ ማንነት ይታያል።',
    pricingFormulaTitle: 'ግልጽ የዋጋ ስሌት ቀመር',
    verifiedReviewsTitle: 'የተረጋገጡ የደንበኛ ግምገማዎች',
    currencyLabel: 'ምንዛሬ:',
    negotiable: 'በድርድር',
    calloutFeeLine: (amt) => `+ የመነሻ/ጥሪ ክፍያ: ${amt}`,
    depositLine: (amt) => `ተመላሽ የዋስትና ተቀማጭ: ${amt}`,
    editTitleHeading: 'የማስታወቂያ ዝርዝሮችን አርትዕ',
    nonSensitiveFields: 'ሊስተካከሉ የሚችሉ መረጃዎች',
    adTitleLabel: 'የማስታወቂያ ርዕስ',
    descriptionLabel: 'መግለጫ',
    pricingTypeLabel: 'የዋጋ / የውል አይነት',
    pricingUnitLabel: 'የዋጋ መለኪያ',
    negotiableCheck: 'በድርድር / ሲገናኙ የሚወሰን',
    priceEtbLabel: 'ዋጋ (ብር)',
    discountPriceLabel: 'የቅናሽ ዋጋ (አማራጭ)',
    optionalPlaceholder: 'አማራጭ',
    calloutFeeLabel: 'የጥሪ ክፍያ (ብር)',
    depositLabel: 'ተቀማጭ ገንዘብ (ብር)',
    optOneTime: 'የአንድ ጊዜ ውል',
    optFullTime: 'ሙሉ ጊዜ',
    optPerHour: 'በሰዓት ክፍያ',
    optPerDay: 'በቀን',
    optPerMonth: 'በወር',
    optPerSession: 'በክፍለ ጊዜ',
    optFixed: 'ቋሚ ዋጋ',
    optPerUnit: 'በእቃ',
    optCalculated: 'የተሰላ ዋጋ',
    optQuote: 'በድርድር / ጥያቄ',
    skillsSearchableLabel: 'ክህሎቶች (ለፍለጋ)',
    skillsPlaceholder: 'ለምሳሌ፡ ኤሌክትሪክ፣ ቧንቧ',
    experienceSummaryLabel: 'የልምድ ማጠቃለያ',
    experiencePlaceholder: 'ዓመታት እና የስራ ሰዓት ምርጫ',
    cvDocumentLabel: 'የሲቪ ሰነድ',
    replaceCv: 'ሲቪ ቀይር',
    uploadCv: 'ሲቪ ጫን',
    removeCv: 'ሲቪ አስወግድ',
    youtubeLinkLabel: 'የYouTube መግቢያ ሊንክ',
    companyLogoLabel: 'የድርጅት ሎጎ',
    uploadLogo: 'ሎጎ ጫን',
    pasteLogoUrl: 'ወይም የሎጎ ሊንክ ይለጥፉ...',
    photosLabel: 'ፎቶዎች',
    addPhotos: 'ፎቶ ጨምር',
    pasteImageUrl: 'ወይም የምስል ሊንክ ይለጥፉ...',
    addBtn: 'ጨምር',
    policySectionTitle: 'የማድረስ፣ የትዕዛዝ መቀበያ እና የመመለሻ ፖሊሲ',
    deliveryAvailLabel: 'የማድረስ አገልግሎት',
    withDeliveryOption: 'ማድረስ አለ',
    pickupOnlyOption: 'ማድረስ የለም (ከሱቅ ብቻ መውሰድ)',
    orderAcceptLabel: 'የትዕዛዝ መቀበያ ሁኔታ',
    foodOrderRequestNote: 'የምግብ ትዕዛዝ ጥያቄ (ሻጩ አይቶ የዝግጅት እና የማድረሻ ጊዜን ያረጋግጣል)',
    immediateAcceptOption: 'ሲከፈል ወዲያውኑ መቀበል',
    requestAcceptOption: 'የትዕዛዝ ጥያቄ (ሻጩ በመጀመሪያ ያጸድቃል)',
    readyTimeLabel: 'ግምታዊ የዝግጅት ጊዜ (ደቂቃ)',
    deliveryTimeLabel: 'ግምታዊ የማድረሻ ጊዜ (ደቂቃ)',
    providerRadiusLabel: 'በሻጩ የሚሸፈን የነጻ ማድረሻ ርቀት (0 እስከ X ኪ.ሜ)',
    radiusFreeNote: (km) =>
      `ከ0 እስከ ${km} ኪ.ሜ ማድረስ በእርስዎ ይሸፈናል (ለገዢው 0 ብር)፤ ከ${km} ኪ.ሜ በላይ ገዢው ይከፍላል።`,
    radiusBuyerPaysNote: '0 ኪ.ሜ ሲሆን ገዢው የርቀት ማድረሻ ክፍያ ይከፍላል።',
    taxRespTitle: 'የግብር / ቫት ኃላፊነት (ሻጩ መጀመሪያ ማረጋገጥ አለበት)',
    taxSellerTitle: 'ግብር ከሻጭ (ተካቷል)',
    taxSellerDesc: 'ገዢው የሚታየውን ዋጋ ብቻ ይከፍላል፤ ተጨማሪ ግብር አይታከልም።',
    taxBuyerTitle: 'ግብር ከገዢ (ይጨመራል)',
    taxBuyerDesc: 'በክፍያ ወቅት በሚታየው ዋጋ ላይ ቫት ይጨመራል።',
    taxConfirmSeller: 'ግብሩ በሻጩ እንደሚሸፈን አረጋግጣለሁ (ተጨማሪ ግብር አይታከልም)።',
    taxConfirmBuyer: 'ግብሩ በገዢው እንደሚከፈል አረጋግጣለሁ (በክፍያ ወቅት ቫት ይታከላል)።',
    unsatisfiedTitle: 'ገዢው ካልረካ (የመመለስ መብት)',
    returnableOption: 'በመመለሻ ጊዜ ውስጥ ሊመለስ ይችላል',
    nonReturnableOption: 'ሊመለስ አይችልም (የመጨረሻ ሽያጭ — 100% ኪሳራ)',
    windowDaysLabel: 'የጊዜ ገደብ (ቀናት)',
    buyerLossPctLabel: 'የገዢ ቅናሽ / ኪሳራ (%)',
    fixedDeductionLabel: 'ቋሚ ተቀናሽ (ብር)',
    buyerLosesDeliveryCheck: 'እቃው ከተመለሰ ገዢው የማድረሻ ክፍያውን አይመለስለትም',
    conditionNotePlaceholder: 'የመመለሻ ሁኔታ ማስታወሻ (ለምሳሌ፡ ማሸጊያው ሳይከፈት)',
    previewReturnSummary: (item, freeKm, deliv, lost, refund) =>
      `ቅድመ እይታ (1 እቃ @ ${item}${freeKm > 0 ? ` + 0–${freeKm} ኪ.ሜ ነጻ` : ` + ${deliv} ማድረሻ`}): ገዢው ${lost} ያጣል · ተመላሽ ${refund}`,
    availabilityLabel: 'ተገኝነት',
    availAvailable: 'ይገኛል',
    availUnavailable: 'አይገኝም',
    availOutOfStock: 'አልቋል',
    listingVisibilityLabel: 'የማስታወቂያ እይታ',
    visActive: 'ንቁ (በፍለጋ ይታያል)',
    visDraft: 'ረቂቅ (ተደብቋል)',
    protectedFieldsTitle: 'የተጠበቁ መረጃዎች (ሊስተካከሉ አይችሉም)',
    protectedFieldsHint: 'ለገበያ ደህንነት ማንነት፣ የማረጋገጫ ሁኔታ፣ ዘርፍ፣ ፈቃድ እና ምንዛሬ ተቆልፈዋል።',
    profileField: 'መገለጫ',
    typeField: 'አይነት',
    currencyField: 'ምንዛሬ',
    verificationField: 'ማረጋገጫ',
    licenseField: 'ፈቃድ',
    savingChanges: 'ለውጦችን በማስቀመጥ ላይ...',
    saveAdChanges: 'የማስታወቂያ ለውጦችን አስቀምጥ',
    cancel: 'ሰርዝ',
    yourAdTitle: 'ይህ የራስዎ ማስታወቂያ ነው',
    yourAdDesc:
      'ለራስዎ መልዕክት፣ ትዕዛዝ ወይም የአገልግሎት ጥያቄ መላክ አይችሉም። ደንበኞች ሲያገኙዎት በመልዕክት ሳጥንዎ ውስጥ ይታያሉ።',
    statusLabel: 'ሁኔታ',
    deliveryLabel: 'ማድረስ',
    taxVatLabel: 'ግብር / ቫት',
    returnIfUnsatisfiedLabel: 'ካልረኩ መመለስ',
    nonReturnable: 'አይመለስም',
    verificationLockedLabel: 'ማረጋገጫ (የተቆለፈ)',
    editAdNonSensitiveBtn: 'ማስታወቂያ አርትዕ (የሚፈቀዱ መረጃዎች)',
    taxSellerShort: 'ከሻጭ (ገዢው የሚታየውን ዋጋ ብቻ ይከፍላል)',
    taxBuyerShort: 'ከገዢ (+ቫት በክፍያ ወቅት ይታከላል)',
    withDeliveryShort: (mins, freeKm) =>
      `ማድረስ አለ (~${mins} ደቂቃ${freeKm > 0 ? ` · 0–${freeKm} ኪ.ሜ ነጻ` : ' · ገዢው ይከፍላል'})`,
    pickupOnlyShort: 'ማድረስ የለም (ከሱቅ ብቻ)',
    returnSummaryShort: (days, pct, fixed) => `${days}ቀ · ${pct}% + ${fixed} ቅናሽ`,
    disclosureTitle: 'የማድረስ፣ ግብር፣ መቀበያ እና የመመለሻ ግልጽ መረጃ',
    deliveryBold: 'ማድረስ:',
    taxVatBold: 'ግብር / ቫት:',
    orderAcceptBold: 'ትዕዛዝ መቀበል:',
    ifUnsatisfiedBold: 'ካልረኩ (መመለስ):',
    withDeliveryDisclosure: (ready, deliv, freeKm) =>
      `ማድረስ አለ · በ~${ready} ደቂቃ ይዘጋጃል · በ~${deliv} ደቂቃ ይደርሳል · ${
        freeKm > 0
          ? `ከ0–${freeKm} ኪ.ሜ ነጻ (በአቅራቢው ይሸፈናል)፤ ከ${freeKm} ኪ.ሜ በላይ ገዢው ይከፍላል`
          : 'ገዢው የርቀት ማድረሻ ክፍያ ይከፍላል'
      }`,
    pickupOnlyDisclosure: (landmark, subCity, ready) =>
      `ማድረስ የለም (ከ${landmark}, ${subCity} መውሰድ ብቻ) · በ~${ready} ደቂቃ ይዘጋጃል`,
    taxSellerDisclosure: 'ግብሩ በሻጩ ይሸፈናል — ገዢው የሚታየውን ዋጋ ብቻ ይከፍላል (ተጨማሪ ግብር የለም)።',
    taxBuyerDisclosure: 'ግብሩ በገዢው ይከፈላል — በክፍያ ወቅት የመድረኩ ቫት ይጨመራል።',
    foodOrderDisclosure: 'የትዕዛዝ ጥያቄ — ሻጩ ትዕዛዝዎን አይቶ የዝግጅትና የማድረሻ ጊዜን ያረጋግጣል።',
    immediateAcceptDisclosure: (ready, deliv) =>
      `ወዲያውኑ መቀበል — ሲከፍሉ በ~${ready} ደቂቃ ዝግጁ / በ~${deliv} ደቂቃ ማድረስ ይረጋገጣል።`,
    requestAcceptDisclosure: 'የትዕዛዝ ጥያቄ — ሻጩ አይቶ ይቀበላል ወይም ሰዓቱን ያረጋግጣል።',
    returnableDisclosure: (days, pct, fixed, delivAvailable, nonRefundable) =>
      `በ${days} ቀን ውስጥ መመለስ ይቻላል። ተቀናሽ: ${pct}%${fixed ? ` + ${fixed}` : ''}። ${
        delivAvailable
          ? nonRefundable
            ? 'ሲመለስ የማድረሻ ክፍያ አይመለስም።'
            : 'ሲመለስ የማድረሻ ክፍያም ይመለሳል።'
          : ''
      }`,
    nonReturnableDisclosure: 'አይመለስም (የመጨረሻ ሽያጭ)። ገዢው ካልረካ 100% ወጪውን ይሸፍናል።',
    sampleBuyerLoss: (item, delivAvailable, freeKm, estDeliv, lost, refund) =>
      `ምሳሌ የገዢ ኪሳራ (1 እቃ @ ${item}${
        delivAvailable
          ? freeKm > 0
            ? ` + 0–${freeKm} ኪ.ሜ ነጻ ማድረስ`
            : ` + ${estDeliv} ግምታዊ ማድረሻ`
          : ''
      }): ${lost} ይቀነሳል (ተመላሽ: ${refund})`,
    sellerNotePrefix: 'የሻጭ ማስታወሻ:',
    selectVariant: 'አይነት / አማራጭ ይምረጡ',
    addToCartPrefix: 'ወደ ቅርጫት ጨምር',
    noExtraTax: '(ተጨማሪ ግብር የለም)',
    plusVat: '(+ቫት)',
    contactLiveChat: (name) => `ያግኙና በቀጥታ ያውሩ · ${name}`,
    contactWriteMessage: (name) => `ያግኙና መልዕክት ይጻፉ · ${name}`,
    maskedMessageTitle: 'ያግኙና መልዕክት ይጻፉ',
    wsRepliesSubtitle: (model) => `${model} · ፈጣን የቀጥታ መልስ`,
    writeMessagePlaceholder: 'ለመገናኘት ወይም ለመመለስ መልዕክት ይጻፉ...',
    scheduleVisitBtn: 'ቀጠሮ / ቀን የተወሰነለት ጥያቄ ያስይዙ (አማራጭ)',
    scheduleServiceBtn: 'የአገልግሎት ቀን እና ግምት ጥያቄ ያስይዙ (አማራጭ)',
    calculatorTitle: 'ቀጥተኛ የዋጋ ማስያ',
    distanceLabel: 'ርቀት',
    crewWorkersLabel: 'ሰራተኞች',
    workersUnit: 'ሰራተኞች',
    surfaceAreaLabel: 'የቦታ ስፋት',
    durationQtyLabel: (unit) => `ቆይታ / ብዛት (${unit})`,
    startDateLabel: 'መጀመሪያ ቀን',
    preferredDateLabel: 'የሚፈለግ ቀን',
    endDateLabel: 'መጨረሻ ቀን (ግጭት የሌለው)',
    preferredTimeLabel: 'የሚፈለግ ሰዓት',
    notesLabel: 'የአገልግሎት / የቦታ ማስያዝ ማስታወሻ',
    notesPlaceholder: 'የፎቅ ደረጃ፣ የበር መመሪያ ወይም ልዩ ፍላጎት',
    itemizedEstimateTitle: 'ከማረጋገጥ በፊት ዝርዝር የዋጋ ግምት',
    totalPayableLabel: 'ጠቅላላ የሚከፈል',
    baseMovingFee: 'መነሻ / የዝግጅት ክፍያ',
    distanceLine: (km, rate) => `ርቀት (${km} ኪ.ሜ × ${rate} ብር)`,
    crewLine: (workers, rate) => `ሰራተኞች (${workers} × ${rate} ብር)`,
    dedicatedVehicleFee: 'የተለየ ተሽከርካሪ ክፍያ',
    surfaceAreaLine: (sqm, rate) => `የቦታ ስፋት (${sqm} ካ.ሜ × ${rate} ብር)`,
    monthlyRentalLine: (months, base) => `ወርሃዊ ኪራይ (${months} ወር × ${base})`,
    dailyRentalLine: (days, base) => `ዕለታዊ ኪራይ (${days} ቀን × ${base})`,
    refundableDepositLine: 'ተመላሽ የዋስትና ተቀማጭ',
    calloutInspectionLine: 'የጥሪ / የፍተሻ ክፍያ',
    cashLabel: 'ጥሬ ገንዘብ',
    sending: 'በመላክ ላይ...',
    sendHireProposalNeg: 'የቅጥር ጥያቄ ላክ (በድርድር)',
    sendHireProposal: (amt) => `የቅጥር ጥያቄ ላክ · ${amt}`,
    sendQuoteRequest: (amt) => `የዋጋ ግምት ጥያቄ ላክ · ግምት ${amt}`,
    sendServiceRequest: (amt) => `የአገልግሎት ጥያቄ ላክ · ${amt}`,
    reserveDates: (amt) => `ቀናትን አስይዝ · ${amt}`,
    confirmBooking: (amt) => `ቦታ ማስያዝን አረጋግጥ · ${amt}`,
    employmentTypeLabel: 'የቅጥር አይነት:',
    verifiedVacancyFallback: 'የተረጋገጠ ክፍት የስራ ቦታ',
    fullNamePlaceholder: 'ሙሉ ስም',
    phonePlaceholder: 'ስልክ (+251...)',
    keySkillsPlaceholder: 'ዋና ክህሎቶች (ለምሳሌ፡ ጃቫ፣ ኤሌክትሪክ)',
    yearsExpPlaceholder: 'የልምድ ዓመታት',
    expectedCompPlaceholder: 'የሚጠበቅ ደመወዝ (ብር)',
    coverLetterPlaceholder: 'አጭር የልምድ ማጠቃለያ እና የሚገኙበት ጊዜ...',
    submittingApp: 'ማመልከቻ በመላክ ላይ...',
    submitJobApp: 'የስራ ማመልከቻ ላክ',
    liveChatTitle: (name) => `ቀጥታ ውይይት · ${name}`,
    messageEmployer: 'ለቀጣሪው መልዕክት ላክ',
    messageSeller: 'ለሻጩ መልዕክት ላክ',
    sellerRevealedSubtitle: 'መልዕክት ሲልኩ የሻጩ ስም ይታያል',
    writeMessageBelowSubtitle: 'ፈጣን መልስ ለማግኘት ከታች መልዕክት ይጻፉ',
  },
  om: {
    ownAdBookingError: 'Beeksisa kee irratti gaaffii tajaajilaa ykn qabannaa erguu hin dandeessu.',
    ownAdJobError: 'Beeksisa hojii kee irratti iyyachuu hin dandeessu.',
    requestFailed: 'Gaaffichi hin milkoofne.',
    unableComplete: 'Gaafficha xumuruun hin danda’amne.',
    appFailed: 'Iyyannoon hin milkoofne.',
    failedSubmitApp: 'Iyyannoo erguun hin danda’amne.',
    maxImagesError: (max) => `Yeroo tokkotti suuraawwan hanga ${max} qofa hayyamama.`,
    failedProcessImage: 'Suuraa filatame qopheessuun hin danda’amne.',
    failedReadCv: 'Sanada CV dubbisuun hin danda’amne.',
    failedReadLogo: 'Mallattoo dhaabbataa dubbisuun hin danda’amne.',
    titleDescRequired: 'Mata-duree fi ibsi ni barbaachisu.',
    invalidYoutube: 'Maaloo liinkii viidiyoo YouTube sirrii galchaa (youtube.com ykn youtu.be).',
    basePricePositive: 'Gatiin ka’umsaa ETB 0 ol ta’uu qaba.',
    confirmTaxBeforeSaving:
      'Olkaa’uun dura gibirri gurgurtaan moo bitataan akka kaffalamu mirkaneessaa.',
    unableSaveChanges: 'Jijjiirama beeksisa olkaa’uun hin danda’amne.',
    serviceRequestSent: (ref, price) => `Gaaffiin tajaajilaa ${ref} ergameera (${price}).`,
    bookingConfirmed: (ref, price) => `Qabannaan ${ref} (${price}) mirkanaa’eera.`,
    appOfferSubmitted: (title) => `Iyyannoon hojii "${title}"f ergameera.`,
    savedChanges: (title) => `Jijjiiramni "${title}" olkaa’ameera.`,
    defaultApplicant: 'Iyyataa',
    defaultSkillsNote: 'Muuxannoo naannoo mirkanaa’e',
    defaultCoverLetter: 'Karaa Nearest You hojii kanaaf fedhii qaba.',
    kmAway: 'km fageenya',
    previewAd: 'Beeksisa Ilaali',
    editAd: 'Beeksisa Gulaali',
    closeAria: 'Bal’ina beeksisaa cufi',
    youtubeIntroTitle: 'Viidiyoo Seensaa Hojjetaa (YouTube)',
    openOnYoutube: 'YouTube Irratti Bani',
    cvTitle: 'CV / Poortifooliyoo Hojjetaa',
    cvFallback: 'Sanada CV dorgomaa',
    downloadViewCv: 'CV Buufadhu / Ilaali',
    individualJobSeeker: 'Barbaadaa Hojii Dhuunfaa',
    verifiedServiceGiver: 'Kennituu Tajaajilaa Mirkanaa’e',
    licenseLabel: 'Hayyama',
    skillsLabel: 'Ogummaa:',
    experienceLabel: 'Muuxannoo:',
    locationLabel: 'Bakka:',
    contactLabel: 'Bilbila:',
    hoursLabel: 'Sa’aatii Hojii:',
    sellerIdentityHiddenHint: 'Yeroo ergaa jalqabdu ykn ajajju eenyummaan gurgurtaa ni mul’ata.',
    pricingFormulaTitle: 'Foormulaa Gatii Ifa Ta’e',
    verifiedReviewsTitle: 'Yaada Maamiltoota Mirkanaa’an',
    currencyLabel: 'Maallaqa:',
    negotiable: 'Mariidhaan',
    calloutFeeLine: (amt) => `+ Kaffaltii waamichaa: ${amt}`,
    depositLine: (amt) => `Qabsiisa wabii deebi’u: ${amt}`,
    editTitleHeading: 'Bal’ina Beeksisa Gulaali',
    nonSensitiveFields: 'Odeeffannoo gulaalamuu danda’u',
    adTitleLabel: 'Mata-duree Beeksisaa',
    descriptionLabel: 'Ibsa',
    pricingTypeLabel: 'Gosa Gatii / Waliigaltee',
    pricingUnitLabel: 'Safartuu Gatii',
    negotiableCheck: 'Mariidhaan / Yeroo qunnamtii murtaa’u',
    priceEtbLabel: 'Gatii (ETB)',
    discountPriceLabel: 'Gatii Hir’ifame (Filannoo)',
    optionalPlaceholder: 'Filannoo',
    calloutFeeLabel: 'Kaffaltii Waamichaa (ETB)',
    depositLabel: 'Qabsiisa (ETB)',
    optOneTime: 'Waliigaltee Yeroo Tokkoo',
    optFullTime: 'Yeroo Guutuu',
    optPerHour: 'Kaffaltii Sa’aatiin',
    optPerDay: 'Guyyaan',
    optPerMonth: 'Ji’aan',
    optPerSession: 'Marsaan',
    optFixed: 'Gatii Dhaabbataa',
    optPerUnit: 'Tokkoon',
    optCalculated: 'Gatii Shallagame',
    optQuote: 'Mariidhaan / Tilmaama',
    skillsSearchableLabel: 'Ogummaawwan (Barbaachaaf)',
    skillsPlaceholder: 'fkn: Elektiriika, Ujummoo bishaanii',
    experienceSummaryLabel: 'Cuunfaa Muuxannoo',
    experiencePlaceholder: 'Waggaa fi filannoo sa’aatii',
    cvDocumentLabel: 'Sanada CV',
    replaceCv: 'CV Jijjiiri',
    uploadCv: 'CV Olkaa’i',
    removeCv: 'CV Haqi',
    youtubeLinkLabel: 'Liinkii Seensaa YouTube',
    companyLogoLabel: 'Mallattoo Dhaabbataa',
    uploadLogo: 'Mallattoo Olkaa’i',
    pasteLogoUrl: 'Ykn URL mallattoo maxxansi...',
    photosLabel: 'Suuraawwan',
    addPhotos: 'Suuraa Dabali',
    pasteImageUrl: 'Ykn URL suuraa maxxansi...',
    addBtn: 'Dabali',
    policySectionTitle: 'Imaammata Geejjibaa, Fudhannaa Ajajaa fi Deebisuu',
    deliveryAvailLabel: 'Tajaajila Geejjibaa',
    withDeliveryOption: 'Geejjibni Ni Jira',
    pickupOnlyOption: 'Geejjiba Malee (Suuqiidhaa Fudhachuu Qofa)',
    orderAcceptLabel: 'Haala Fudhannaa Ajajaa',
    foodOrderRequestNote: 'Gaaffii Ajaja Nyaataa (Gurgurtaan ilaalee yeroo qophii fi geejjibaa mirkaneessa)',
    immediateAcceptOption: 'Yeroo Kaffaltii Battalumatti Fudhachuu',
    requestAcceptOption: 'Gaaffii Ajajaa (Gurgurtaan Dura Mirkaneessa)',
    readyTimeLabel: 'Tilmaama Yeroo Qophii (daqiiqaa)',
    deliveryTimeLabel: 'Tilmaama Yeroo Geejjibaa (daqiiqaa)',
    providerRadiusLabel: 'Fageenya Geejjibaa Bilisaa Kennituun Haguugamu (0 hanga X km)',
    radiusFreeNote: (km) =>
      `Geejjibni 0 hanga ${km} km siin haguugama (bitataaf ETB 0); ${km} km ol bitataan kaffala.`,
    radiusBuyerPaysNote: 'Yoo 0 km ta’e, bitataan kaffaltii fageenyaa kaffala.',
    taxRespTitle: 'Itti Gaafatamummaa Gibiraa (Gurgurtaan Dura Mirkaneessuu Qaba)',
    taxSellerTitle: 'Gibira Gurgurtaa Irraa (Keessatti Hammatame)',
    taxSellerDesc: 'Bitataan gatii mul’atu qofa kaffala; gibirri dabalataa hin jiru.',
    taxBuyerTitle: 'Gibira Bitataa Irraa (Ni Dabalama)',
    taxBuyerDesc: 'Yeroo kaffaltii gatii mul’atu irratti VAT ni dabalama.',
    taxConfirmSeller: 'Gibirri gurgurtaan akka haguugamu nan mirkaneessa (gibirri dabalataa hin jiru).',
    taxConfirmBuyer: 'Gibirri bitataan akka kaffalamu nan mirkaneessa (VAT ni dabalama).',
    unsatisfiedTitle: 'Yoo Bitataan Hin Quufne (Deebisuu)',
    returnableOption: 'Yeroo Deebisuu Keessatti Ni Deebi’a',
    nonReturnableOption: 'Hin Deebi’u (Gurgurtaa Dhumaa — Kisaaraa 100%)',
    windowDaysLabel: 'Yeroo (Guyyoota)',
    buyerLossPctLabel: 'Kisaaraa Bitataa (%)',
    fixedDeductionLabel: 'Hir’ifama Dhaabbataa (ETB)',
    buyerLosesDeliveryCheck: 'Yoo deebi’e bitataan kaffaltii geejjibaa hin argatu',
    conditionNotePlaceholder: 'Yaada haalaa (fkn: saamsaan jalqabaa cufamuu qaba)',
    previewReturnSummary: (item, freeKm, deliv, lost, refund) =>
      `Dur-argii (1 @ ${item}${freeKm > 0 ? ` + 0–${freeKm} km bilisa` : ` + ${deliv} geejjiba`}): Bitataan ${lost} dhaba · Deebi’u ${refund}`,
    availabilityLabel: 'Argamuu',
    availAvailable: 'NI ARGAMA',
    availUnavailable: 'HIN ARGAMU',
    availOutOfStock: 'DHUMEERA',
    listingVisibilityLabel: 'Mul’ina Beeksisaa',
    visActive: 'HOJJETAA (Barbaacha Keessatti Mul’ata)',
    visDraft: 'WIXINEE (Dhokataa)',
    protectedFieldsTitle: 'Odeeffannoo Eegamaa (Hin Gulaalamu)',
    protectedFieldsHint:
      'Eenyummaa, mirkaneessi, gosa, hayyamni fi maallaqni nageenya gabaaaf cufamaniiru.',
    profileField: 'Profaayila',
    typeField: 'Gosa',
    currencyField: 'Maallaqa',
    verificationField: 'Mirkaneessa',
    licenseField: 'Hayyama',
    savingChanges: 'Jijjiirama Olkaa’aa jira...',
    saveAdChanges: 'Jijjiirama Beeksisa Olkaa’i',
    cancel: 'Haqi',
    yourAdTitle: 'Kun beeksisa keeti',
    yourAdDesc:
      'Ofii keetiif ergaa, ajaja ykn gaaffii tajaajilaa erguu hin dandeessu. Maamiltoonni si qunnaman sanduuqa ergaa kee keessatti mul’atu.',
    statusLabel: 'Haala',
    deliveryLabel: 'Geejjiba',
    taxVatLabel: 'Gibira / VAT',
    returnIfUnsatisfiedLabel: 'Yoo Hin Quufne Deebisuu',
    nonReturnable: 'Hin Deebi’u',
    verificationLockedLabel: 'Mirkaneessa (Cufame)',
    editAdNonSensitiveBtn: 'Beeksisa Gulaali (Odeeffannoo Hayyamamu)',
    taxSellerShort: 'Gurgurtaa Irraa (Bitataan gatii mul’atu qofa kaffala)',
    taxBuyerShort: 'Bitataa Irraa (+VAT yeroo kaffaltii ni dabalama)',
    withDeliveryShort: (mins, freeKm) =>
      `Geejjiba Waliin (~${mins} daq${freeKm > 0 ? ` · 0–${freeKm} km Bilisa` : ' · Bitataan kaffala'})`,
    pickupOnlyShort: 'Geejjiba Malee (Suuqiidhaa Qofa)',
    returnSummaryShort: (days, pct, fixed) => `${days}g · ${pct}% + ${fixed} hir’ifama`,
    disclosureTitle: 'Ibsa Ifaa Geejjibaa, Gibiraa, Fudhannaa fi Deebisuu',
    deliveryBold: 'Geejjiba:',
    taxVatBold: 'Gibira / VAT:',
    orderAcceptBold: 'Fudhannaa Ajajaa:',
    ifUnsatisfiedBold: 'Yoo Hin Quufne (Deebisuu):',
    withDeliveryDisclosure: (ready, deliv, freeKm) =>
      `Geejjiba Waliin · ~${ready} daq keessatti qophaa’a · ~${deliv} daq keessatti ga’a · ${
        freeKm > 0
          ? `0–${freeKm} km bilisa (kennituun haguugama); ${freeKm} km ol bitataan kaffala`
          : 'Bitataan kaffaltii geejjibaa fageenyaa kaffala'
      }`,
    pickupOnlyDisclosure: (landmark, subCity, ready) =>
      `Geejjiba Malee (${landmark}, ${subCity} irraa fudhachuu qofa) · ~${ready} daq keessatti qophaa’a`,
    taxSellerDisclosure:
      'Gibirri gurgurtaan haguugama — Bitataan gatii mul’atu qofa kaffala (gibirri dabalataa hin jiru).',
    taxBuyerDisclosure: 'Gibirri bitataan kaffalama — Yeroo kaffaltii VAT sirnaa ni dabalama.',
    foodOrderDisclosure:
      'Gaaffii Ajajaa — Gurgurtaan ajaja kee ilaalee yeroo qophii fi geejjibaa mirkaneessa.',
    immediateAcceptDisclosure: (ready, deliv) =>
      `Battalumatti Fudhachuu — Yeroo kaffaltii qophii ~${ready} daq / geejjiba ~${deliv} daq waliin mirkanaa’a.`,
    requestAcceptDisclosure: 'Gaaffii Ajajaa — Gurgurtaan ilaalee fudhata ykn yeroo mirkaneessa.',
    returnableDisclosure: (days, pct, fixed, delivAvailable, nonRefundable) =>
      `Guyyoota ${days} keessatti deebi’uu danda’a. Hir’ifama: ${pct}%${fixed ? ` + ${fixed}` : ''}. ${
        delivAvailable
          ? nonRefundable
            ? 'Yeroo deebi’u kaffaltiin geejjibaa hin deebi’u.'
            : 'Yeroo deebi’u kaffaltiin geejjibaas ni deebi’a.'
          : ''
      }`,
    nonReturnableDisclosure:
      'Hin Deebi’u (Gurgurtaa Dhumaa). Yoo hin quufne bitataan baasii 100% baata.',
    sampleBuyerLoss: (item, delivAvailable, freeKm, estDeliv, lost, refund) =>
      `Fakkeenya kisaaraa bitataa (1 @ ${item}${
        delivAvailable
          ? freeKm > 0
            ? ` + 0–${freeKm} km geejjiba bilisaa`
            : ` + tilmaama geejjibaa ${estDeliv}`
          : ''
      }): ${lost} hir’ifama (Deebi’u: ${refund})`,
    sellerNotePrefix: 'Yaada gurgurtaa:',
    selectVariant: 'Filannoo Filadhu',
    addToCartPrefix: 'Gara Kuusaatti Dabali',
    noExtraTax: '(Gibira dabalataa malee)',
    plusVat: '(+VAT)',
    contactLiveChat: (name) => `Qunnamtii & Haasa’a Kallattii · ${name}`,
    contactWriteMessage: (name) => `Qunnamii & Ergaa Barreessi · ${name}`,
    maskedMessageTitle: 'Qunnamii & Ergaa Barreessi',
    wsRepliesSubtitle: (model) => `${model} · Deebii saffisaa kallattii`,
    writeMessagePlaceholder: 'Qunnamuuf ykn deebisuuf ergaa barreessi...',
    scheduleVisitBtn: 'Guyyaa Daawwannaa / Gaaffii Tajaajilaa Qabsiisi (Filannoo)',
    scheduleServiceBtn: 'Guyyaa Tajaajilaa fi Tilmaama Qabsiisi (Filannoo)',
    calculatorTitle: 'Herrega Gatii Kallattii',
    distanceLabel: 'Fageenya',
    crewWorkersLabel: 'Hojjettoota',
    workersUnit: 'hojjettoota',
    surfaceAreaLabel: 'Bal’ina Bakkaa',
    durationQtyLabel: (unit) => `Turtii / Baay’ina (${unit})`,
    startDateLabel: 'Guyyaa Jalqabaa',
    preferredDateLabel: 'Guyyaa Filatame',
    endDateLabel: 'Guyyaa Xumuraa (Walitti hin bu’u)',
    preferredTimeLabel: 'Sa’aatii Filatame',
    notesLabel: 'Yaada Tajaajilaa / Qabannaa',
    notesPlaceholder: 'Sadarkaa fooqii, qajeelfama karraa ykn fedhii addaa',
    itemizedEstimateTitle: 'Tilmaama Bal’aa Mirkaneessa Duraa',
    totalPayableLabel: 'Ida’ama Kaffalamu',
    baseMovingFee: 'Kaffaltii ka’umsaa / qophii',
    distanceLine: (km, rate) => `Fageenya (${km} km × ${rate} ETB)`,
    crewLine: (workers, rate) => `Hojjettoota (${workers} × ${rate} ETB)`,
    dedicatedVehicleFee: 'Kaffaltii konkolaataa addaa',
    surfaceAreaLine: (sqm, rate) => `Bal’ina (${sqm} m² × ${rate} ETB)`,
    monthlyRentalLine: (months, base) => `Kireessuu ji’aa (ji’a ${months} × ${base})`,
    dailyRentalLine: (days, base) => `Kireessuu guyyaa (guyyaa ${days} × ${base})`,
    refundableDepositLine: 'Qabsiisa wabii deebi’u',
    calloutInspectionLine: 'Kaffaltii waamichaa / sakatta’insaa',
    cashLabel: 'Maallaqa Callaa',
    sending: 'Ergamaa jira...',
    sendHireProposalNeg: 'Gaaffii Qacarrii Ergi (Mariidhaan)',
    sendHireProposal: (amt) => `Gaaffii Qacarrii Ergi · ${amt}`,
    sendQuoteRequest: (amt) => `Gaaffii Tilmaama Gatii Ergi · Tilm. ${amt}`,
    sendServiceRequest: (amt) => `Gaaffii Tajaajilaa Ergi · ${amt}`,
    reserveDates: (amt) => `Guyyoota Qabadhu · ${amt}`,
    confirmBooking: (amt) => `Qabannaa Mirkaneessi · ${amt}`,
    employmentTypeLabel: 'Gosa Qacarrii:',
    verifiedVacancyFallback: 'Bakka Duwwaa Mirkanaa’e',
    fullNamePlaceholder: 'Maqaa guutuu',
    phonePlaceholder: 'Bilbila (+251...)',
    keySkillsPlaceholder: 'Ogummaawwan ijoo (fkn: Java, Elektiriika)',
    yearsExpPlaceholder: 'Waggaa muuxannoo',
    expectedCompPlaceholder: 'Mindaa eegamu (ETB)',
    coverLetterPlaceholder: 'Cuunfaa muuxannoo fi yeroo hojiif qophii taatan...',
    submittingApp: 'Iyyannoon ergamaa jira...',
    submitJobApp: 'Iyyannoo Hojii Ergi',
    liveChatTitle: (name) => `Haasa’a Kallattii · ${name}`,
    messageEmployer: 'Hojjechiisaaf Ergaa Ergi',
    messageSeller: 'Gurgurtaaf Ergaa Ergi',
    sellerRevealedSubtitle: 'Yeroo ergaa ergitu maqaan gurgurtaa ni mul’ata',
    writeMessageBelowSubtitle: 'Deebii saffisaaf armaan gaditti ergaa barreessi',
  },
};

export const ListingDetailModal: React.FC<ListingDetailModalProps> = ({
  listing,
  business,
  reviews,
  userLat,
  userLng,
  language = 'en',
  initialEditMode = false,
  onClose,
  onAddToCart,
  onActionSuccess,
  onMessageDelivered,
  onListingUpdated,
  onBookingCreated,
}) => {
  const copy = LISTING_MODAL_COPY[language];
  const commonT = TRANSLATIONS[language].common;
  const { firebaseUser, dbUser, openAuthModal, authFetch } = useAuth();
  const todayIso = new Date().toISOString().slice(0, 10);
  const twoDaysLaterIso = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const [selectedVariant, setSelectedVariant] = useState<string>('');
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [scheduledDate, setScheduledDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(twoDaysLaterIso);
  const [scheduledTime, setScheduledTime] = useState('10:00');
  const [distanceKm, setDistanceKm] = useState(5);
  const [workers, setWorkers] = useState(2);
  const [areaSqm, setAreaSqm] = useState(35);
  const [units, setUnits] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<'CHAPA' | 'PAYO' | 'TELEBIRR' | 'CBE_BIRR' | 'CASH'>('CHAPA');
  const [notes, setNotes] = useState('');

  // Workforce application state
  const [applicantName, setApplicantName] = useState(dbUser?.fullName || '');
  const [applicantPhone, setApplicantPhone] = useState(dbUser?.phoneNumber || '');
  const [skills, setSkills] = useState('');
  const [experienceYears, setExperienceYears] = useState(1);
  const [expectedComp, setExpectedComp] = useState(0);
  const [coverLetter, setCoverLetter] = useState('');

  // Service proposal / collapsible contract state
  const [showServiceProposalForm, setShowServiceProposalForm] = useState(false);
  const [contractRefreshSignal, setContractRefreshSignal] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Owner non-sensitive Edit state
  const [editMode, setEditMode] = useState(initialEditMode);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPricingModel, setEditPricingModel] = useState('FIXED');
  const [editPricingUnit, setEditPricingUnit] = useState('item');
  const [editBasePrice, setEditBasePrice] = useState('');
  const [editDiscountPrice, setEditDiscountPrice] = useState('');
  const [editCalloutFee, setEditCalloutFee] = useState('');
  const [editDepositAmount, setEditDepositAmount] = useState('');
  const [editNegotiable, setEditNegotiable] = useState(false);
  const [editAvailabilityStatus, setEditAvailabilityStatus] = useState('AVAILABLE');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'DRAFT'>('ACTIVE');
  const [editImages, setEditImages] = useState<string[]>([]);
  const [editImageUrlInput, setEditImageUrlInput] = useState('');
  const [editSkills, setEditSkills] = useState('');
  const [editExperienceSummary, setEditExperienceSummary] = useState('');
  const [editIntroVideoUrl, setEditIntroVideoUrl] = useState('');
  const [editCvUrl, setEditCvUrl] = useState('');
  const [editCvFileName, setEditCvFileName] = useState('');
  const [editCompanyLogoUrl, setEditCompanyLogoUrl] = useState('');
  const [editDeliveryAvailable, setEditDeliveryAvailable] = useState(true);
  const [editFreeDeliveryMaxKm, setEditFreeDeliveryMaxKm] = useState('0');
  const [editTaxResponsibility, setEditTaxResponsibility] = useState<'SELLER' | 'BUYER'>('BUYER');
  const [editTaxConfirmed, setEditTaxConfirmed] = useState(true);
  const [editImmediateAcceptance, setEditImmediateAcceptance] = useState(true);
  const [editEstimatedReadyMinutes, setEditEstimatedReadyMinutes] = useState('15');
  const [editEstimatedDeliveryMinutes, setEditEstimatedDeliveryMinutes] = useState('45');
  const [editReturnable, setEditReturnable] = useState(true);
  const [editReturnWindowDays, setEditReturnWindowDays] = useState('3');
  const [editReturnLossPercent, setEditReturnLossPercent] = useState('0');
  const [editReturnLossFixedEtb, setEditReturnLossFixedEtb] = useState('0');
  const [editDeliveryFeeNonRefundable, setEditDeliveryFeeNonRefundable] = useState(true);
  const [editReturnPolicyNote, setEditReturnPolicyNote] = useState('');
  const [editMediaBusy, setEditMediaBusy] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const isOwner = Boolean(
    business?.ownerUid &&
      ((dbUser?.uid && business.ownerUid === dbUser.uid) ||
        (firebaseUser?.uid && business.ownerUid === firebaseUser.uid))
  );

  useEffect(() => {
    if (!listing) return;
    const pol = getListingPolicy(listing);
    setGalleryIndex(0);
    setErrorMsg(null);
    setEditError(null);
    setEditMode(Boolean(initialEditMode && isOwner));
    setEditTitle(listing.title || '');
    setEditDescription(listing.description || '');
    setEditPricingModel(listing.pricingModel || 'FIXED');
    setEditPricingUnit(listing.pricingUnit || 'item');
    setEditBasePrice(listing.basePrice ? String(listing.basePrice) : '0');
    setEditDiscountPrice(listing.discountPrice ? String(listing.discountPrice) : '');
    setEditCalloutFee(listing.calloutFee ? String(listing.calloutFee) : '');
    setEditDepositAmount(listing.depositAmount ? String(listing.depositAmount) : '');
    setEditNegotiable(Boolean(listing.isUnpaid && Number(listing.basePrice) === 0));
    setEditAvailabilityStatus(listing.availabilityStatus || 'AVAILABLE');
    setEditStatus(listing.status === 'DRAFT' ? 'DRAFT' : 'ACTIVE');
    setEditImages(getListingImages(listing));
    setEditImageUrlInput('');
    setEditSkills(listing.metadata?.skills || '');
    setEditExperienceSummary(listing.metadata?.experienceSummary || '');
    setEditIntroVideoUrl(listing.metadata?.introVideoUrl || '');
    setEditCvUrl(listing.metadata?.cvUrl || '');
    setEditCvFileName(listing.metadata?.cvFileName || '');
    setEditCompanyLogoUrl(listing.metadata?.companyLogoUrl || '');
    setEditDeliveryAvailable(pol.deliveryAvailable);
    setEditFreeDeliveryMaxKm(String(pol.freeDeliveryMaxKm || 0));
    setEditTaxResponsibility(pol.taxResponsibility);
    setEditTaxConfirmed(pol.taxConfirmedBySeller);
    setEditImmediateAcceptance(pol.immediateAcceptance);
    setEditEstimatedReadyMinutes(String(pol.estimatedReadyMinutes));
    setEditEstimatedDeliveryMinutes(String(pol.estimatedDeliveryMinutes));
    setEditReturnable(pol.returnable);
    setEditReturnWindowDays(String(pol.returnWindowDays || (pol.isFood ? 1 : 3)));
    setEditReturnLossPercent(String(pol.returnLossPercent));
    setEditReturnLossFixedEtb(String(pol.returnLossFixedEtb));
    setEditDeliveryFeeNonRefundable(pol.deliveryFeeNonRefundableOnReturn);
    setEditReturnPolicyNote(pol.returnPolicyNote);
  }, [listing, initialEditMode, isOwner]);

  useEffect(() => {
    if (!listing) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [listing, onClose]);

  const formulaEstimate = useMemo(() => {
    if (!listing) return { breakdown: [], total: 0 };
    const base = listing.discountPrice ? Number(listing.discountPrice) : Number(listing.basePrice);
    const callout = Number(listing.calloutFee ?? 0);
    const deposit = Number(listing.depositAmount ?? 0);
    const breakdown: Array<{ label: string; amount: number }> = [];
    let total = 0;

    if (listing.pricingModel === 'CALCULATED' && listing.pricingFormula) {
      const f = listing.pricingFormula;
      if (f.baseFee) {
        breakdown.push({ label: copy.baseMovingFee, amount: f.baseFee });
        total += f.baseFee;
      }
      if (f.perKmRate) {
        const dAmt = distanceKm * f.perKmRate;
        breakdown.push({ label: copy.distanceLine(distanceKm, f.perKmRate), amount: dAmt });
        total += dAmt;
      }
      if (f.perWorkerRate) {
        const wAmt = workers * f.perWorkerRate;
        breakdown.push({ label: copy.crewLine(workers, f.perWorkerRate), amount: wAmt });
        total += wAmt;
      }
      if (f.vehicleFee) {
        breakdown.push({ label: copy.dedicatedVehicleFee, amount: f.vehicleFee });
        total += f.vehicleFee;
      }
      if (f.perSqmRate) {
        const areaAmt = areaSqm * f.perSqmRate;
        breakdown.push({ label: copy.surfaceAreaLine(areaSqm, f.perSqmRate), amount: areaAmt });
        total += areaAmt;
      }
    } else if (listing.listingType === 'RENTAL') {
      const s = new Date(scheduledDate);
      const e = new Date(endDate || scheduledDate);
      const days = Math.max(1, Math.ceil((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1);
      if (listing.pricingModel === 'PER_MONTH') {
        const months = Math.max(1, Math.ceil(days / 30));
        const rent = months * base;
        breakdown.push({ label: copy.monthlyRentalLine(months, formatEtb(base)), amount: rent });
        total += rent;
      } else {
        const rent = days * base;
        breakdown.push({ label: copy.dailyRentalLine(days, formatEtb(base)), amount: rent });
        total += rent;
      }
      if (deposit > 0) {
        breakdown.push({ label: copy.refundableDepositLine, amount: deposit });
        total += deposit;
      }
    } else {
      const svcAmt = units * base;
      breakdown.push({ label: `${units} ${listing.pricingUnit} × ${formatEtb(base)}`, amount: svcAmt });
      total += svcAmt;
      if (callout > 0) {
        breakdown.push({ label: copy.calloutInspectionLine, amount: callout });
        total += callout;
      }
    }

    return { breakdown, total };
  }, [listing, distanceKm, workers, areaSqm, units, scheduledDate, endDate, copy]);

  if (!listing || !business) return null;

  const distKm = calculateDistanceKm(userLat, userLng, Number(business.latitude), Number(business.longitude));
  const listingReviews = reviews.filter((r) => r.businessId === business.id);
  const variants = listing.metadata?.variants || [];
  const activeVariant = selectedVariant || variants[0] || undefined;

  const ensureAuth = async () => {
    if (!firebaseUser) {
      openAuthModal('signin');
      return false;
    }
    return true;
  };

  const isCartItem = listing.listingType === 'PRODUCT' || listing.listingType === 'FOOD';
  const isJob = listing.listingType === 'JOB';
  const isRental = listing.listingType === 'RENTAL';
  const isEvent = listing.listingType === 'EVENT';
  const isJobSeeker =
    listing.listingType === 'JOB_SEEKER' || business.profileType === 'INDIVIDUAL_JOB_SEEKER';
  const isServiceDelivering = !isCartItem && !isJob && !isRental && !isEvent;
  const isWorkforceOrSeeker = isJobSeeker || isServiceDelivering || isEvent;
  const isNegotiable = listing.isUnpaid && Number(listing.basePrice) === 0;
  const contactThreadKey = `contact:${business.id}:${listing.id}:${dbUser?.uid || firebaseUser?.uid || 'guest'}`;
  const showProviderName = isServiceGiverOrJobSeeker(listing, business);
  const providerLabel = getPublicProviderLabel(listing, business);
  const providerRole = getPublicProviderRoleLabel(listing, business);
  const advertiserProfileName = getAdvertiserProfileName(business);
  const messageTimeLabel = getMessageTimeProviderLabel(listing, business);
  const headerProviderLabel = showProviderName || isOwner ? advertiserProfileName : providerLabel;

  const handleBookOrReserve = async () => {
    if (isOwner) {
      setErrorMsg(copy.ownAdBookingError);
      return;
    }
    setErrorMsg(null);
    if (!(await ensureAuth())) return;
    setSubmitting(true);
    try {
      const res = await authFetch('/api/v1/bookings', {
        method: 'POST',
        body: JSON.stringify({
          listingId: listing.id,
          scheduledDate,
          endDate: isRental ? endDate : undefined,
          scheduledTime,
          parameters: { distanceKm, workers, areaSqm, units },
          paymentMethod,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || copy.requestFailed);
      onBookingCreated?.(data as BookingRecord);
      onActionSuccess(
        isServiceDelivering
          ? copy.serviceRequestSent(data.bookingReference, formatEtb(data.agreedPrice))
          : copy.bookingConfirmed(data.bookingReference, formatEtb(data.agreedPrice))
      );
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : copy.unableComplete);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyJob = async () => {
    if (isOwner) {
      setErrorMsg(copy.ownAdJobError);
      return;
    }
    setErrorMsg(null);
    if (!(await ensureAuth())) return;
    setSubmitting(true);
    try {
      const res = await authFetch(`/api/v1/jobs/${listing.id}/applications`, {
        method: 'POST',
        body: JSON.stringify({
          applicantName: applicantName || dbUser?.fullName || firebaseUser?.displayName || copy.defaultApplicant,
          applicantPhone,
          skills: skills || copy.defaultSkillsNote,
          experienceYears,
          expectedCompensation: expectedComp || Number(listing.basePrice),
          coverLetter: coverLetter || copy.defaultCoverLetter,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || copy.appFailed);
      onActionSuccess(copy.appOfferSubmitted(listing.title));
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : copy.failedSubmitApp);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditUploadPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setEditError(null);
    const remaining = MAX_PRODUCT_IMAGES - editImages.length;
    if (remaining <= 0) {
      setEditError(copy.maxImagesError(MAX_PRODUCT_IMAGES));
      return;
    }
    setEditMediaBusy(true);
    try {
      const chosen = Array.from(files).slice(0, remaining);
      const compressed = await Promise.all(chosen.map((f) => compressImageFile(f)));
      setEditImages((prev) => {
        const next = [...prev];
        compressed.forEach((src) => {
          if (next.length < MAX_PRODUCT_IMAGES && !next.includes(src)) {
            next.push(src);
          }
        });
        return next;
      });
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : copy.failedProcessImage);
    } finally {
      setEditMediaBusy(false);
    }
  };

  const handleEditAddImageUrl = () => {
    setEditError(null);
    const trimmed = editImageUrlInput.trim();
    if (!trimmed) return;
    if (editImages.length >= MAX_PRODUCT_IMAGES) {
      setEditError(copy.maxImagesError(MAX_PRODUCT_IMAGES));
      return;
    }
    if (!editImages.includes(trimmed)) {
      setEditImages((prev) => [...prev, trimmed]);
    }
    setEditImageUrlInput('');
  };

  const handleEditUploadCv = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setEditError(null);
    setEditMediaBusy(true);
    try {
      const file = files[0];
      const dataUrl = await readFileAsDataUrl(file, 3 * 1024 * 1024);
      setEditCvUrl(dataUrl);
      setEditCvFileName(file.name);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : copy.failedReadCv);
    } finally {
      setEditMediaBusy(false);
    }
  };

  const handleEditUploadLogo = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setEditError(null);
    setEditMediaBusy(true);
    try {
      const compressed = await compressImageFile(files[0], 600, 0.85);
      setEditCompanyLogoUrl(compressed);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : copy.failedReadLogo);
    } finally {
      setEditMediaBusy(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);

    if (!editTitle.trim() || !editDescription.trim()) {
      setEditError(copy.titleDescRequired);
      return;
    }
    if (editIntroVideoUrl.trim() && !extractYouTubeVideoId(editIntroVideoUrl.trim())) {
      setEditError(copy.invalidYoutube);
      return;
    }
    if (editImages.length > MAX_PRODUCT_IMAGES) {
      setEditError(copy.maxImagesError(MAX_PRODUCT_IMAGES));
      return;
    }

    const numericBase = editNegotiable && isJobSeeker ? 0 : Number(editBasePrice);
    if ((!editNegotiable || !isJobSeeker) && (Number.isNaN(numericBase) || numericBase <= 0)) {
      setEditError(copy.basePricePositive);
      return;
    }

    const safeMeta: ListingMetadata = { ...(listing.metadata || {}) };
    if (isJob) {
      safeMeta.companyLogoUrl = editCompanyLogoUrl.trim() || undefined;
    }
    if (isCartItem) {
      if (!editTaxConfirmed) {
        setEditError(copy.confirmTaxBeforeSaving);
        return;
      }
      const readyMin = Math.max(5, Math.round(Number(editEstimatedReadyMinutes) || 15));
      const delivMin = Math.max(readyMin, Math.round(Number(editEstimatedDeliveryMinutes) || 45));
      safeMeta.deliveryAvailable = editDeliveryAvailable;
      safeMeta.freeDeliveryMaxKm = editDeliveryAvailable
        ? Math.max(0, Number(editFreeDeliveryMaxKm) || 0)
        : 0;
      safeMeta.taxResponsibility = editTaxResponsibility;
      safeMeta.taxConfirmedBySeller = true;
      safeMeta.immediateAcceptance =
        listing.listingType === 'FOOD' ? false : editImmediateAcceptance;
      safeMeta.estimatedReadyMinutes = readyMin;
      safeMeta.estimatedDeliveryMinutes = delivMin;
      safeMeta.returnable = editReturnable;
      safeMeta.returnWindowDays = editReturnable
        ? Math.max(1, Math.round(Number(editReturnWindowDays) || 3))
        : 0;
      safeMeta.returnLossPercent = editReturnable
        ? Math.min(100, Math.max(0, Number(editReturnLossPercent) || 0))
        : 100;
      safeMeta.returnLossFixedEtb = editReturnable
        ? Math.max(0, Number(editReturnLossFixedEtb) || 0)
        : 0;
      safeMeta.deliveryFeeNonRefundableOnReturn = !editReturnable || editDeliveryFeeNonRefundable;
      safeMeta.returnPolicyNote = editReturnPolicyNote.trim() || undefined;
    }
    if (isWorkforceOrSeeker) {
      safeMeta.skills = editSkills.trim() || undefined;
      safeMeta.experienceSummary = editExperienceSummary.trim() || undefined;
      safeMeta.introVideoUrl = editIntroVideoUrl.trim() || undefined;
      safeMeta.cvUrl = editCvUrl.trim() || undefined;
      safeMeta.cvFileName = editCvUrl.trim() ? editCvFileName || 'CV-Document' : undefined;
    }

    const finalImages = isJob ? [] : editImages.slice(0, MAX_PRODUCT_IMAGES);
    const primaryImage =
      finalImages[0] || (isJob && editCompanyLogoUrl.trim() ? editCompanyLogoUrl.trim() : null);

    setEditSaving(true);
    try {
      const res = await businessApi.updateListing(listing.id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        imageUrl: primaryImage,
        imageUrls: finalImages,
        pricingModel: editPricingModel,
        pricingUnit: editPricingUnit.trim() || 'item',
        basePrice: numericBase,
        discountPrice: editDiscountPrice ? Number(editDiscountPrice) : null,
        calloutFee: editCalloutFee ? Number(editCalloutFee) : null,
        depositAmount: editDepositAmount ? Number(editDepositAmount) : null,
        isQuoteBased: editNegotiable && isJobSeeker ? true : listing.isQuoteBased,
        isUnpaid: editNegotiable && isJobSeeker,
        metadata: safeMeta,
        availabilityStatus: editAvailabilityStatus,
        status: editStatus,
      });
      const updated: Listing = res.data;
      onListingUpdated?.(updated);
      onActionSuccess(copy.savedChanges(updated.title));
      setEditMode(false);
    } catch (err: unknown) {
      const serverErr =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        (err instanceof Error ? err.message : copy.unableSaveChanges);
      setEditError(serverErr);
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-x-hidden bg-[#172B3A]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[94dvh] w-full max-w-4xl overflow-x-hidden overflow-y-auto rounded-t-2xl border border-[#172B3A]/10 bg-white shadow-2xl sm:max-h-[92vh] sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#172B3A]/10 bg-white px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#172B3A]/65">
              {(showProviderName || isOwner) && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#176B52]">
                  <User className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{headerProviderLabel}</span>
                </span>
              )}
              {!showProviderName && !isOwner && (
                <span className="font-medium text-[#172B3A]/70">{headerProviderLabel}</span>
              )}
              {providerRole && (
                <span className="rounded bg-[#176B52]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#176B52]">
                  {providerRole}
                </span>
              )}
              <span>·</span>
              <span>{business.subCity}</span>
              <span>·</span>
              <span className="font-mono tabular-nums">{distKm} {copy.kmAway}</span>
            </div>
            <h2 className="mt-0.5 truncate font-display text-base font-bold text-[#172B3A] sm:text-xl">
              {listing.title}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {isOwner && (
              <button
                type="button"
                onClick={() => setEditMode((prev) => !prev)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition sm:h-10 ${
                  editMode
                    ? 'border border-[#172B3A]/20 bg-[#F4F6F5] text-[#172B3A]'
                    : 'bg-[#176B52] text-white hover:bg-[#125641]'
                }`}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{editMode ? copy.previewAd : copy.editAd}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={copy.closeAria}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#172B3A]/10 text-[#172B3A]/70 hover:bg-[#F4F6F5] sm:h-10 sm:w-10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="grid gap-5 p-4 sm:gap-7 sm:p-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-5 sm:space-y-6 lg:col-span-5">
            {(() => {
              const gallery = getListingImages(listing);
              const youtubeEmbed = getYouTubeEmbedUrl(listing.metadata?.introVideoUrl);
              return (
                <>
                  <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/80 p-3 sm:p-4">
                    <ListingVisual
                      imageUrl={listing.imageUrl}
                      imageUrls={listing.imageUrls}
                      companyLogoUrl={listing.metadata?.companyLogoUrl}
                      introVideoUrl={listing.metadata?.introVideoUrl}
                      cvUrl={listing.metadata?.cvUrl}
                      title={listing.title}
                      listingType={listing.listingType}
                      className="mx-auto aspect-[3/4] w-full max-w-[260px] rounded-xl border border-[#172B3A]/10 shadow-xs sm:max-w-[290px]"
                      showSlideControls={gallery.length > 1}
                      activeSlideIndex={galleryIndex}
                      onSlideChange={setGalleryIndex}
                    />
                  </div>

                  {gallery.length > 1 && (
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                      {gallery.map((src, idx) => (
                        <button
                          key={`${src.slice(0, 32)}-${idx}`}
                          type="button"
                          onClick={() => setGalleryIndex(idx)}
                          className={`aspect-[3/4] overflow-hidden rounded-lg border transition-all ${
                            idx === galleryIndex % gallery.length
                              ? 'border-[#176B52] ring-2 ring-[#176B52]/30'
                              : 'border-[#172B3A]/15 opacity-75 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={src}
                            alt={`${listing.title} thumbnail ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-[50%_20%]"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {youtubeEmbed && (
                    <div className="overflow-hidden rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#172B3A]/10 px-3.5 py-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#172B3A]">
                          <Play className="h-3.5 w-3.5 text-[#176B52]" />
                          {copy.youtubeIntroTitle}
                        </span>
                        <a
                          href={listing.metadata?.introVideoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#176B52] hover:underline"
                        >
                          {copy.openOnYoutube}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      <div className="aspect-video w-full bg-black">
                        <iframe
                          src={youtubeEmbed}
                          title={`${listing.title} intro video`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="h-full w-full border-0"
                        />
                      </div>
                    </div>
                  )}

                  {listing.metadata?.cvUrl && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#176B52]/20 bg-[#F4F6F5] px-4 py-3 text-xs">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-[#176B52]" />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#172B3A]">{copy.cvTitle}</p>
                          <p className="truncate text-[11px] text-[#172B3A]/65">
                            {listing.metadata.cvFileName || copy.cvFallback}
                          </p>
                        </div>
                      </div>
                      <a
                        href={listing.metadata.cvUrl}
                        download={listing.metadata.cvFileName || `cv-${listing.id}`}
                        className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-[#176B52] px-3 py-1.5 font-semibold text-white hover:bg-[#125641]"
                      >
                        {copy.downloadViewCv}
                      </a>
                    </div>
                  )}
                </>
              );
            })()}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#172B3A]/65">
                <span className="inline-flex items-center gap-1 font-medium text-[#176B52]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {isJobSeeker
                    ? copy.individualJobSeeker
                    : showProviderName
                      ? business.verificationStatus === 'APPROVED'
                        ? copy.verifiedServiceGiver
                        : business.verificationStatus
                      : business.verificationStatus === 'APPROVED'
                        ? providerLabel
                        : business.verificationStatus}
                </span>
                {(showProviderName || isOwner) && (
                  <>
                    <span>·</span>
                    <span className="font-semibold text-[#172B3A]">
                      {advertiserProfileName}
                      {business.businessName &&
                      business.businessName !== advertiserProfileName &&
                      !isJobSeeker
                        ? ` (${business.businessName})`
                        : ''}
                    </span>
                  </>
                )}
                {!isJobSeeker && (showProviderName || isOwner) && (
                  <>
                    <span>·</span>
                    <span className="break-words">{copy.licenseLabel} {business.licenseNumber}</span>
                  </>
                )}
                <span>·</span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-[#F4A62A] text-[#F4A62A]" />
                  {Number(listing.ratingAvg).toFixed(1)} ({listing.ratingCount})
                </span>
              </div>
              <p className="mt-3 break-words text-sm leading-relaxed text-[#172B3A]/85">
                {listing.description}
              </p>
              {(listing.metadata?.skills || listing.metadata?.experienceSummary) && (
                <div className="mt-3 space-y-1 rounded-lg border border-[#172B3A]/10 bg-[#F4F6F5] p-3 text-xs text-[#172B3A]/80">
                  {listing.metadata.skills && (
                    <p className="break-words">
                      <strong className="text-[#172B3A]">{copy.skillsLabel}</strong> {listing.metadata.skills}
                    </p>
                  )}
                  {listing.metadata.experienceSummary && (
                    <p className="break-words">
                      <strong className="text-[#172B3A]">{copy.experienceLabel}</strong>{' '}
                      {listing.metadata.experienceSummary}
                    </p>
                  )}
                </div>
              )}
              <p className="mt-2 break-words text-xs text-[#172B3A]/60">
                {copy.locationLabel} {business.landmark}, {business.subCity}
                {(showProviderName || isOwner) && ` · ${copy.contactLabel} ${business.contactPhone}`} · {copy.hoursLabel}{' '}
                {business.openingHours}
              </p>
              {!showProviderName && !isOwner && (
                <p className="mt-1.5 text-[11px] font-medium text-[#176B52]">
                  {copy.sellerIdentityHiddenHint}
                </p>
              )}
            </div>

            {listing.pricingFormula?.factors && (
              <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5] p-4">
                <h3 className="text-xs font-semibold text-[#172B3A]">
                  {copy.pricingFormulaTitle}
                </h3>
                <ul className="mt-2 space-y-1 text-xs text-[#172B3A]/75">
                  {listing.pricingFormula.factors.map((f, idx) => (
                    <li key={idx} className="break-words">
                      · {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {listingReviews.length > 0 && (
              <div className="border-t border-[#172B3A]/10 pt-4">
                <h3 className="text-xs font-semibold text-[#172B3A]">{copy.verifiedReviewsTitle}</h3>
                <div className="mt-2 space-y-3">
                  {listingReviews.slice(0, 3).map((r) => (
                    <div key={r.id} className="text-xs">
                      <p className="break-words font-medium text-[#172B3A]">
                        {r.customerName} · {r.rating}/5 ★ ·{' '}
                        <span className="font-mono text-[#172B3A]/50">{r.transactionRef}</span>
                      </p>
                      <p className="mt-0.5 break-words text-[#172B3A]/75">{r.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Contiguous Module: Owner View/Edit OR Customer Contact & Transaction */}
          <div className="min-w-0 lg:col-span-7">
            <div className="min-w-0 space-y-4 rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-3.5 sm:space-y-5 sm:p-5">
              <div className="border-b border-[#172B3A]/10 pb-4">
                <p className="text-xs font-medium text-[#172B3A]/60">
                  {formatPricingModelLabel(listing.pricingModel, language)} · {copy.currencyLabel} {listing.currency}
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#176B52]">
                    {isNegotiable
                      ? copy.negotiable
                      : formatEtb(listing.discountPrice || listing.basePrice)}
                  </span>
                  {!isNegotiable && (
                    <span className="text-sm text-[#172B3A]/70">/ {listing.pricingUnit}</span>
                  )}
                  {listing.discountPrice && (
                    <span className="font-mono text-sm tabular-nums text-[#172B3A]/45 line-through">
                      {formatEtb(listing.basePrice)}
                    </span>
                  )}
                  {listing.salaryMax && (
                    <span className="font-mono text-sm tabular-nums text-[#172B3A]/75">
                      – {formatEtb(listing.salaryMax)}
                    </span>
                  )}
                </div>
                {listing.calloutFee && (
                  <p className="mt-1 font-mono text-xs tabular-nums text-[#172B3A]/70">
                    {copy.calloutFeeLine(formatEtb(listing.calloutFee))}
                  </p>
                )}
                {listing.depositAmount && (
                  <p className="mt-1 font-mono text-xs tabular-nums text-[#172B3A]/70">
                    {copy.depositLine(formatEtb(listing.depositAmount))}
                  </p>
                )}
              </div>

              {isOwner ? (
                editMode ? (
                  <form onSubmit={handleSaveEdit} className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-[#172B3A]">
                        {copy.editTitleHeading}
                      </h3>
                      <span className="text-[11px] font-medium text-[#176B52]">
                        {copy.nonSensitiveFields}
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.adTitleLabel}
                      </label>
                      <input
                        required
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="mt-1 h-10 w-full min-w-0 rounded-lg border border-[#172B3A]/15 bg-white px-3 text-xs focus:border-[#176B52] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#172B3A]/75">
                        {copy.descriptionLabel}
                      </label>
                      <textarea
                        required
                        rows={3}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="mt-1 w-full min-w-0 rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 text-xs focus:border-[#176B52] focus:outline-none"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          {copy.pricingTypeLabel}
                        </label>
                        <select
                          value={editPricingModel}
                          onChange={(e) => {
                            const next = e.target.value;
                            setEditPricingModel(next);
                            if (next === 'ONE_TIME_CONTRACT') setEditPricingUnit('contract');
                            else if (next === 'FULL_TIME') setEditPricingUnit('month');
                            else if (next === 'PER_HOUR') setEditPricingUnit('hour');
                            else if (next === 'PER_DAY') setEditPricingUnit('day');
                            else if (next === 'PER_MONTH') setEditPricingUnit('month');
                            else if (next === 'PER_SESSION') setEditPricingUnit('session');
                            else if (next === 'PER_UNIT') setEditPricingUnit('item');
                          }}
                          className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 text-xs font-medium"
                        >
                          <option value="ONE_TIME_CONTRACT">{copy.optOneTime}</option>
                          <option value="FULL_TIME">{copy.optFullTime}</option>
                          <option value="PER_HOUR">{copy.optPerHour}</option>
                          <option value="PER_DAY">{copy.optPerDay}</option>
                          <option value="PER_MONTH">{copy.optPerMonth}</option>
                          <option value="PER_SESSION">{copy.optPerSession}</option>
                          <option value="FIXED">{copy.optFixed}</option>
                          <option value="PER_UNIT">{copy.optPerUnit}</option>
                          <option value="CALCULATED">{copy.optCalculated}</option>
                          <option value="QUOTE">{copy.optQuote}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          {copy.pricingUnitLabel}
                        </label>
                        <input
                          required
                          type="text"
                          value={editPricingUnit}
                          onChange={(e) => setEditPricingUnit(e.target.value)}
                          className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 text-xs"
                        />
                      </div>
                    </div>

                    {isJobSeeker && (
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#176B52]">
                        <input
                          type="checkbox"
                          checked={editNegotiable}
                          onChange={(e) => setEditNegotiable(e.target.checked)}
                          className="h-4 w-4 accent-[#176B52]"
                        />
                        {copy.negotiableCheck}
                      </label>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                      {(!editNegotiable || !isJobSeeker) && (
                        <div>
                          <label className="block text-xs font-medium text-[#172B3A]/75">
                            {copy.priceEtbLabel}
                          </label>
                          <input
                            type="number"
                            min={1}
                            step="any"
                            value={editBasePrice}
                            onChange={(e) => setEditBasePrice(e.target.value)}
                            className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 font-mono text-xs"
                          />
                        </div>
                      )}
                      {!isJobSeeker && (
                        <div>
                          <label className="block text-xs font-medium text-[#172B3A]/75">
                            {copy.discountPriceLabel}
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={editDiscountPrice}
                            onChange={(e) => setEditDiscountPrice(e.target.value)}
                            placeholder={copy.optionalPlaceholder}
                            className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 font-mono text-xs"
                          />
                        </div>
                      )}
                    </div>

                    {!isJobSeeker && !isJob && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-[#172B3A]/75">
                            {copy.calloutFeeLabel}
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={editCalloutFee}
                            onChange={(e) => setEditCalloutFee(e.target.value)}
                            placeholder={copy.optionalPlaceholder}
                            className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#172B3A]/75">
                            {copy.depositLabel}
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={editDepositAmount}
                            onChange={(e) => setEditDepositAmount(e.target.value)}
                            placeholder={copy.optionalPlaceholder}
                            className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 font-mono text-xs"
                          />
                        </div>
                      </div>
                    )}

                    {isWorkforceOrSeeker && (
                      <div className="space-y-3 rounded-lg border border-[#172B3A]/10 bg-white p-3">
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-medium text-[#172B3A]/75">
                              Skills (Searchable)
                            </label>
                            <input
                              type="text"
                              value={editSkills}
                              onChange={(e) => setEditSkills(e.target.value)}
                              placeholder="e.g., Electrical, Plumbing"
                              className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 px-2.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[#172B3A]/75">
                              Experience Summary
                            </label>
                            <input
                              type="text"
                              value={editExperienceSummary}
                              onChange={(e) => setEditExperienceSummary(e.target.value)}
                              placeholder="Years & shift preference"
                              className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 px-2.5 text-xs"
                            />
                          </div>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-medium text-[#172B3A]/75">
                              CV Document
                            </label>
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-[#F4F6F5] px-2.5 py-1.5 text-[11px] font-semibold text-[#176B52]">
                                <Upload className="h-3.5 w-3.5" />
                                {editCvUrl ? 'Replace CV' : 'Upload CV'}
                                <input
                                  type="file"
                                  accept=".pdf,.doc,.docx,image/*"
                                  disabled={editMediaBusy}
                                  className="sr-only"
                                  onChange={(e) => {
                                    handleEditUploadCv(e.target.files);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              {editCvUrl && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditCvUrl('');
                                    setEditCvFileName('');
                                  }}
                                  className="text-[11px] font-medium text-red-600 hover:underline"
                                >
                                  Remove CV
                                </button>
                              )}
                            </div>
                            {editCvFileName && (
                              <p className="mt-1 truncate text-[10px] text-[#176B52]">
                                {editCvFileName}
                              </p>
                            )}
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[#172B3A]/75">
                              YouTube Intro Link
                            </label>
                            <div className="relative mt-1">
                              <Video className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#176B52]" />
                              <input
                                type="url"
                                value={editIntroVideoUrl}
                                onChange={(e) => setEditIntroVideoUrl(e.target.value)}
                                placeholder="https://youtube.com/watch?v=..."
                                className="h-9 w-full rounded-lg border border-[#172B3A]/15 pl-8 pr-2.5 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {isJob && (
                      <div className="space-y-2 rounded-lg border border-[#172B3A]/10 bg-white p-3">
                        <label className="block text-[11px] font-medium text-[#172B3A]/75">
                          Company Logo
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-[#F4F6F5] px-2.5 py-1.5 text-[11px] font-semibold text-[#176B52]">
                            <Upload className="h-3.5 w-3.5" />
                            Upload Logo
                            <input
                              type="file"
                              accept="image/*"
                              disabled={editMediaBusy}
                              className="sr-only"
                              onChange={(e) => {
                                handleEditUploadLogo(e.target.files);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <input
                            type="url"
                            value={editCompanyLogoUrl.startsWith('data:') ? '' : editCompanyLogoUrl}
                            onChange={(e) => setEditCompanyLogoUrl(e.target.value)}
                            placeholder="Or paste logo URL..."
                            className="h-9 min-w-0 flex-1 rounded-lg border border-[#172B3A]/15 px-2.5 text-xs"
                          />
                        </div>
                      </div>
                    )}

                    {!isJob && (
                      <div className="space-y-2 rounded-lg border border-[#172B3A]/10 bg-white p-3">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#172B3A]">
                            <ImagePlus className="h-3.5 w-3.5 text-[#176B52]" />
                            Photos ({editImages.length}/{MAX_PRODUCT_IMAGES})
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-[#F4F6F5] px-2.5 py-1.5 text-[11px] font-semibold text-[#176B52]">
                            <Upload className="h-3.5 w-3.5" />
                            Add Photos
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              disabled={editMediaBusy || editImages.length >= MAX_PRODUCT_IMAGES}
                              className="sr-only"
                              onChange={(e) => {
                                handleEditUploadPhotos(e.target.files);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            <input
                              type="url"
                              value={editImageUrlInput}
                              onChange={(e) => setEditImageUrlInput(e.target.value)}
                              placeholder="Or paste image URL..."
                              className="h-9 min-w-0 flex-1 rounded-lg border border-[#172B3A]/15 px-2.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={handleEditAddImageUrl}
                              disabled={
                                editImages.length >= MAX_PRODUCT_IMAGES || !editImageUrlInput.trim()
                              }
                              className="h-9 shrink-0 rounded-lg border border-[#172B3A]/15 px-2.5 text-xs font-semibold text-[#172B3A] disabled:opacity-45"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                        {editImages.length > 0 && (
                          <div className="grid grid-cols-4 gap-2 pt-1 sm:grid-cols-5">
                            {editImages.map((src, idx) => (
                              <div
                                key={`${src.slice(0, 24)}-${idx}`}
                                className="relative aspect-[3/4] overflow-hidden rounded-lg border border-[#172B3A]/15"
                              >
                                <img
                                  src={src}
                                  alt={`Edit preview ${idx + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover object-[50%_20%]"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditImages((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  aria-label={`Remove photo ${idx + 1}`}
                                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#172B3A]/80 text-white"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {isCartItem && (
                      <div className="space-y-3 rounded-lg border border-[#172B3A]/12 bg-white p-3">
                        <p className="text-xs font-bold text-[#172B3A]">
                          Delivery, Order Acceptance &amp; Unsatisfied Return Policy
                        </p>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-medium text-[#172B3A]/75">
                              Delivery Availability
                            </label>
                            <select
                              value={editDeliveryAvailable ? 'WITH_DELIVERY' : 'PICKUP_ONLY'}
                              onChange={(e) =>
                                setEditDeliveryAvailable(e.target.value === 'WITH_DELIVERY')
                              }
                              className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 px-2.5 text-xs"
                            >
                              <option value="WITH_DELIVERY">With Delivery Available</option>
                              <option value="PICKUP_ONLY">Without Delivery (Store Pickup Only)</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-[#172B3A]/75">
                              Order Acceptance Mode
                            </label>
                            {listing.listingType === 'FOOD' ? (
                              <p className="mt-1.5 text-[11px] font-medium text-amber-800">
                                Food Order Request (Seller reviews &amp; confirms ready/delivery time)
                              </p>
                            ) : (
                              <select
                                value={editImmediateAcceptance ? 'IMMEDIATE' : 'REQUEST'}
                                onChange={(e) =>
                                  setEditImmediateAcceptance(e.target.value === 'IMMEDIATE')
                                }
                                className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 px-2.5 text-xs"
                              >
                                <option value="IMMEDIATE">Immediate Acceptance on Checkout</option>
                                <option value="REQUEST">Order Request (Seller Accepts First)</option>
                              </select>
                            )}
                          </div>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-medium text-[#172B3A]/75">
                              Approx. Ready Time (minutes)
                            </label>
                            <input
                              type="number"
                              min={5}
                              value={editEstimatedReadyMinutes}
                              onChange={(e) => setEditEstimatedReadyMinutes(e.target.value)}
                              className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 px-2.5 font-mono text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[#172B3A]/75">
                              Approx. Delivery Time (minutes)
                            </label>
                            <input
                              type="number"
                              min={5}
                              disabled={!editDeliveryAvailable}
                              value={editEstimatedDeliveryMinutes}
                              onChange={(e) => setEditEstimatedDeliveryMinutes(e.target.value)}
                              className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 px-2.5 font-mono text-xs disabled:bg-slate-100"
                            />
                          </div>
                        </div>

                        {editDeliveryAvailable && (
                          <div className="rounded-lg border border-[#176B52]/20 bg-[#F4F6F5]/60 p-2.5">
                            <label className="block text-[11px] font-semibold text-[#172B3A]">
                              Provider-Covered Delivery Radius (0 to X km)
                            </label>
                            <div className="mt-1 flex items-center gap-2">
                              <span className="font-mono text-[11px] text-[#172B3A]/70">0 km →</span>
                              <input
                                type="number"
                                min={0}
                                step="0.5"
                                value={editFreeDeliveryMaxKm}
                                onChange={(e) => setEditFreeDeliveryMaxKm(e.target.value)}
                                className="h-9 w-28 rounded-lg border border-[#172B3A]/15 bg-white px-2.5 font-mono text-xs"
                              />
                              <span className="font-mono text-[11px] text-[#172B3A]/70">km</span>
                            </div>
                            <p className="mt-1 text-[10px] text-[#172B3A]/65">
                              {Number(editFreeDeliveryMaxKm) > 0
                                ? `0 to ${Number(editFreeDeliveryMaxKm)} km delivery is from you (0 ETB for buyer); beyond ${Number(editFreeDeliveryMaxKm)} km buyer pays.`
                                : 'When 0 km, buyer pays distance delivery (no extra flat fee needed).'}
                            </p>
                          </div>
                        )}

                        <div className="space-y-2 rounded-lg border border-[#F4A62A]/45 bg-amber-50/50 p-2.5">
                          <p className="text-[11px] font-bold text-[#172B3A]">
                            Tax Responsibility (Seller Must Confirm First)
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            <label
                              className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 transition-colors ${
                                editTaxResponsibility === 'SELLER'
                                  ? 'border-[#176B52] bg-emerald-50/70'
                                  : 'border-[#172B3A]/15 bg-white'
                              }`}
                            >
                              <input
                                type="radio"
                                name="editTaxResponsibility"
                                checked={editTaxResponsibility === 'SELLER'}
                                onChange={() => {
                                  setEditTaxResponsibility('SELLER');
                                  setEditTaxConfirmed(false);
                                }}
                                className="mt-0.5 accent-[#176B52]"
                              />
                              <div>
                                <p className="text-[11px] font-bold text-[#172B3A]">
                                  Tax from Seller (Included)
                                </p>
                                <p className="text-[10px] text-[#172B3A]/70">
                                  Buyer pays only the visible amount; no tax added.
                                </p>
                              </div>
                            </label>
                            <label
                              className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 transition-colors ${
                                editTaxResponsibility === 'BUYER'
                                  ? 'border-[#176B52] bg-emerald-50/70'
                                  : 'border-[#172B3A]/15 bg-white'
                              }`}
                            >
                              <input
                                type="radio"
                                name="editTaxResponsibility"
                                checked={editTaxResponsibility === 'BUYER'}
                                onChange={() => {
                                  setEditTaxResponsibility('BUYER');
                                  setEditTaxConfirmed(false);
                                }}
                                className="mt-0.5 accent-[#176B52]"
                              />
                              <div>
                                <p className="text-[11px] font-bold text-[#172B3A]">
                                  Tax from Buyer (Added)
                                </p>
                                <p className="text-[10px] text-[#172B3A]/70">
                                  VAT added on top of visible price at checkout.
                                </p>
                              </div>
                            </label>
                          </div>
                          <label className="flex cursor-pointer items-start gap-2 text-[11px] font-semibold text-[#172B3A]">
                            <input
                              type="checkbox"
                              checked={editTaxConfirmed}
                              onChange={(e) => setEditTaxConfirmed(e.target.checked)}
                              className="mt-0.5 h-3.5 w-3.5 accent-[#176B52]"
                            />
                            <span>
                              {editTaxResponsibility === 'SELLER'
                                ? 'I confirm tax is from the seller (buyer pays only visible amount, no tax added).'
                                : 'I confirm tax is from the buyer (VAT added at checkout).'}
                            </span>
                          </label>
                        </div>

                        <div className="space-y-2 border-t border-[#172B3A]/10 pt-2.5">
                          <label className="block text-[11px] font-medium text-[#172B3A]/75">
                            If Buyer Is Unsatisfied (Returnability)
                          </label>
                          <select
                            value={editReturnable ? 'RETURNABLE' : 'NON_RETURNABLE'}
                            onChange={(e) => setEditReturnable(e.target.value === 'RETURNABLE')}
                            className="h-9 w-full rounded-lg border border-[#172B3A]/15 px-2.5 text-xs"
                          >
                            <option value="RETURNABLE">Returnable within Return Window</option>
                            <option value="NON_RETURNABLE">Cannot Be Returned (Final Sale — 100% Loss)</option>
                          </select>

                          {editReturnable && (
                            <div className="grid gap-2 sm:grid-cols-3">
                              <div>
                                <label className="block text-[10px] font-medium text-[#172B3A]/70">
                                  Window (Days)
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={editReturnWindowDays}
                                  onChange={(e) => setEditReturnWindowDays(e.target.value)}
                                  className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 px-2 font-mono text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-medium text-[#172B3A]/70">
                                  Buyer Loss (%)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={editReturnLossPercent}
                                  onChange={(e) => setEditReturnLossPercent(e.target.value)}
                                  className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 px-2 font-mono text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-medium text-[#172B3A]/70">
                                  Fixed Deduction (ETB)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={editReturnLossFixedEtb}
                                  onChange={(e) => setEditReturnLossFixedEtb(e.target.value)}
                                  className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 px-2 font-mono text-xs"
                                />
                              </div>
                            </div>
                          )}

                          <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-medium text-[#172B3A]">
                            <input
                              type="checkbox"
                              checked={!editReturnable || editDeliveryFeeNonRefundable}
                              disabled={!editReturnable}
                              onChange={(e) => setEditDeliveryFeeNonRefundable(e.target.checked)}
                              className="h-3.5 w-3.5 accent-[#176B52]"
                            />
                            Buyer loses delivery fee if returned unsatisfied
                          </label>

                          <input
                            type="text"
                            value={editReturnPolicyNote}
                            onChange={(e) => setEditReturnPolicyNote(e.target.value)}
                            placeholder="Condition note (e.g., original seal/packaging required)"
                            className="h-9 w-full rounded-lg border border-[#172B3A]/15 px-2.5 text-xs"
                          />

                          {(() => {
                            const sampleItem = Number(editDiscountPrice || editBasePrice) || 0;
                            const freeKm = editDeliveryAvailable
                              ? Math.max(0, Number(editFreeDeliveryMaxKm) || 0)
                              : 0;
                            const sampleDeliv = editDeliveryAvailable && freeKm === 0 ? 120 : 0;
                            const loss = calculateReturnLoss(sampleItem, sampleDeliv, {
                              returnable: editReturnable,
                              returnLossPercent: Number(editReturnLossPercent) || 0,
                              returnLossFixedEtb: Number(editReturnLossFixedEtb) || 0,
                              deliveryFeeNonRefundableOnReturn:
                                !editReturnable || editDeliveryFeeNonRefundable,
                            });
                            return (
                              <p className="rounded bg-[#F4F6F5] px-2.5 py-1.5 font-mono text-[11px] tabular-nums text-[#172B3A]/80">
                                Preview (1 unit @ {formatEtb(sampleItem)}
                                {freeKm > 0
                                  ? ` + 0 ETB delivery within 0–${freeKm} km`
                                  : ` + ${formatEtb(sampleDeliv)} delivery`}
                                ): Buyer loses {formatEtb(loss.totalLossEtb)} · Refund{' '}
                                {formatEtb(loss.refundEtb)}
                              </p>
                            );
                          })()}
                        </div>
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          Availability
                        </label>
                        <select
                          value={editAvailabilityStatus}
                          onChange={(e) => setEditAvailabilityStatus(e.target.value)}
                          className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 text-xs font-medium"
                        >
                          <option value="AVAILABLE">AVAILABLE</option>
                          <option value="UNAVAILABLE">UNAVAILABLE</option>
                          {isCartItem && <option value="OUT_OF_STOCK">OUT_OF_STOCK</option>}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#172B3A]/75">
                          Listing Visibility
                        </label>
                        <select
                          value={editStatus}
                          onChange={(e) =>
                            setEditStatus(e.target.value === 'DRAFT' ? 'DRAFT' : 'ACTIVE')
                          }
                          className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 text-xs font-medium"
                        >
                          <option value="ACTIVE">ACTIVE (Visible in Search)</option>
                          <option value="DRAFT">DRAFT (Hidden)</option>
                        </select>
                      </div>
                    </div>

                    {/* Protected Sensitive Fields (Read-Only) */}
                    <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-[11px] text-amber-950">
                      <p className="flex items-center gap-1.5 font-semibold">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                        Protected Fields (Cannot Be Edited)
                      </p>
                      <p className="mt-1 break-words opacity-85">
                        Profile: <strong>{business.businessName}</strong> · Type:{' '}
                        <strong>{listing.listingType}</strong> · Currency:{' '}
                        <strong>{listing.currency}</strong> · Verification:{' '}
                        <strong>{business.verificationStatus}</strong>
                        {!isJobSeeker && ` · License: ${business.licenseNumber}`}
                      </p>
                      <p className="mt-0.5 text-[10px] opacity-75">
                        Identity, verification status, category, license, and currency are locked
                        for marketplace safety.
                      </p>
                    </div>

                    {editError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 break-words">
                        {editError}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={editSaving || editMediaBusy}
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
                      >
                        {editSaving ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        {editSaving ? 'Saving Changes...' : 'Save Advertisement Changes'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditMode(false)}
                        className="min-h-[42px] rounded-lg border border-[#172B3A]/20 bg-white px-4 py-2 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#176B52]/25 bg-white p-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#176B52]">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        <span>This is your advertisement</span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#172B3A]/75">
                        You cannot send messages, orders, or service requests to yourself. Clients
                        who contact you appear in your Messages &amp; Live Chat inbox.
                      </p>
                    </div>

                    <div className="rounded-lg border border-[#172B3A]/10 bg-white p-3.5 text-xs space-y-1.5">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#172B3A]/65">Availability</span>
                        <span className="font-semibold text-[#176B52]">
                          {listing.availabilityStatus}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#172B3A]/65">Status</span>
                        <span className="font-semibold text-[#172B3A]">{listing.status}</span>
                      </div>
                      {isCartItem && (() => {
                        const pol = getListingPolicy(listing);
                        return (
                          <>
                            <div className="flex justify-between gap-2">
                              <span className="text-[#172B3A]/65">Delivery</span>
                              <span className="font-semibold text-[#172B3A]">
                                {pol.deliveryAvailable
                                  ? `With Delivery (~${pol.estimatedDeliveryMinutes} min${
                                      pol.freeDeliveryMaxKm > 0
                                        ? ` · Free 0–${pol.freeDeliveryMaxKm} km`
                                        : ' · Buyer pays delivery'
                                    })`
                                  : 'Without Delivery (Pickup Only)'}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-[#172B3A]/65">Tax / VAT</span>
                              <span className="font-semibold text-[#172B3A]">
                                {pol.taxResponsibility === 'SELLER'
                                  ? 'From Seller (Buyer pays visible amount only)'
                                  : 'From Buyer (+VAT added at checkout)'}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-[#172B3A]/65">Return if Unsatisfied</span>
                              <span className="font-semibold text-[#172B3A]">
                                {pol.returnable
                                  ? `${pol.returnWindowDays}d · ${pol.returnLossPercent}% + ${formatEtb(pol.returnLossFixedEtb)} loss`
                                  : 'Non-Returnable'}
                              </span>
                            </div>
                          </>
                        );
                      })()}
                      <div className="flex justify-between gap-2">
                        <span className="text-[#172B3A]/65">Verification (Locked)</span>
                        <span className="font-semibold text-[#172B3A]">
                          {business.verificationStatus}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditMode(true)}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#176B52] px-5 py-3 text-sm font-semibold text-white hover:bg-[#125641]"
                    >
                      <Pencil className="h-4 w-4" />
                      Edit Advertisement (Non-Sensitive Fields)
                    </button>
                  </div>
                )
              ) : (
                <>
                  {isCartItem && (
                    <div className="space-y-4">
                      {(() => {
                        const pol = getListingPolicy(listing);
                        const itemPrice = Number(listing.discountPrice || listing.basePrice) || 0;
                        const sampleDeliveryFee =
                          pol.deliveryAvailable && pol.freeDeliveryMaxKm === 0 ? 120 : 0;
                        const loss = calculateReturnLoss(itemPrice, sampleDeliveryFee, pol, 1);
                        return (
                          <div className="space-y-2 rounded-xl border border-[#172B3A]/12 bg-white p-3.5 text-xs">
                            <p className="font-bold text-[#172B3A]">
                              Delivery, Tax, Acceptance &amp; Unsatisfied Return Disclosure
                            </p>
                            <div className="space-y-1 text-[#172B3A]/80">
                              <p>
                                <strong className="text-[#172B3A]">Delivery:</strong>{' '}
                                {pol.deliveryAvailable
                                  ? `With Delivery · Ready in ~${pol.estimatedReadyMinutes} min · Deliverable in ~${pol.estimatedDeliveryMinutes} min · ${
                                      pol.freeDeliveryMaxKm > 0
                                        ? `Free from 0–${pol.freeDeliveryMaxKm} km (covered by provider); buyer pays beyond ${pol.freeDeliveryMaxKm} km`
                                        : 'Buyer pays distance delivery fee'
                                    }`
                                  : `Without Delivery (Store Pickup Only at ${business.landmark}, ${business.subCity}) · Ready in ~${pol.estimatedReadyMinutes} min`}
                              </p>
                              <p>
                                <strong className="text-[#172B3A]">Tax / VAT:</strong>{' '}
                                {pol.taxResponsibility === 'SELLER'
                                  ? 'Tax is covered by Seller — Buyer pays only the visible price (no extra tax added at checkout).'
                                  : 'Tax is paid by Buyer — Platform VAT is added on top of the visible price at checkout.'}
                              </p>
                              <p>
                                <strong className="text-[#172B3A]">Order Acceptance:</strong>{' '}
                                {pol.isFood
                                  ? 'Order Request — Seller reviews your order and confirms exact prep & delivery time.'
                                  : pol.immediateAcceptance
                                    ? `Immediate Acceptance — Confirmed on checkout with ~${pol.estimatedReadyMinutes} min ready / ~${pol.estimatedDeliveryMinutes} min delivery.`
                                    : 'Order Request — Seller accepts/rejects and confirms ready & delivery time.'}
                              </p>
                              <p>
                                <strong className="text-[#172B3A]">If Unsatisfied (Returns):</strong>{' '}
                                {pol.returnable
                                  ? `Returnable within ${pol.returnWindowDays} day(s). Deduction: ${pol.returnLossPercent}% item fee${pol.returnLossFixedEtb > 0 ? ` + ${formatEtb(pol.returnLossFixedEtb)}` : ''}. ${
                                      pol.deliveryAvailable
                                        ? pol.deliveryFeeNonRefundableOnReturn
                                          ? 'Buyer loses the delivery fee upon return.'
                                          : 'Delivery fee is refunded on return.'
                                        : ''
                                    }`
                                  : 'Non-Returnable (Final Sale). Buyer bears 100% of item and delivery cost if unsatisfied.'}
                              </p>
                              <p className="font-mono text-[11px] tabular-nums text-[#176B52]">
                                Sample buyer loss (1 unit @ {formatEtb(itemPrice)}
                                {pol.deliveryAvailable
                                  ? pol.freeDeliveryMaxKm > 0
                                    ? ` + 0 ETB delivery within 0–${pol.freeDeliveryMaxKm} km`
                                    : ` + ${formatEtb(sampleDeliveryFee)} est. delivery`
                                  : ''}
                                ):{' '}
                                <strong>{formatEtb(loss.totalLossEtb)} lost</strong> (Refund:{' '}
                                <strong>{formatEtb(loss.refundEtb)}</strong>)
                              </p>
                              {pol.returnPolicyNote && (
                                <p className="text-[11px] text-[#172B3A]/65">
                                  Seller note: {pol.returnPolicyNote}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {variants.length > 0 && (
                        <div>
                          <span className="block text-xs font-medium text-[#172B3A]/75">
                            Select Variant / Option
                          </span>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {variants.map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => setSelectedVariant(v)}
                                className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium ${
                                  activeVariant === v
                                    ? 'border-[#176B52] bg-[#176B52] text-white'
                                    : 'border-[#172B3A]/15 bg-white text-[#172B3A]'
                                }`}
                              >
                                {v}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          onAddToCart(listing, business, activeVariant);
                          onClose();
                        }}
                        className="w-full min-h-[44px] rounded-lg bg-[#176B52] px-5 py-3 text-sm font-semibold text-white hover:bg-[#125641]"
                      >
                        Add to Cart · {formatEtb(listing.discountPrice || listing.basePrice)}{' '}
                        {getListingPolicy(listing).taxResponsibility === 'SELLER'
                          ? '(No extra tax)'
                          : '(+VAT)'}
                      </button>
                    </div>
                  )}

                  {!isCartItem && !isJob && (
                    <div className="min-w-0 space-y-4">
                      {isServiceDelivering && (
                        <div className="min-w-0 space-y-3">
                          <LiveChatPanel
                            threadKey={contactThreadKey}
                            businessId={business.id}
                            listingId={listing.id}
                            recipientUid={business.ownerUid}
                            title={
                              isJobSeeker
                                ? `Contact & Live Chat · ${advertiserProfileName}`
                                : `Contact & Write Message · ${messageTimeLabel}`
                            }
                            maskedTitle="Contact & Write Message"
                            revealTitleOnMessage={!showProviderName}
                            subtitle={`${formatPricingModelLabel(listing.pricingModel)} · Instant WebSocket replies`}
                            placeholder="Write a message to contact or reply..."
                            onMessageSent={(text) =>
                              onMessageDelivered?.({
                                recipientLabel: messageTimeLabel,
                                preview: text,
                                threadKey: contactThreadKey,
                              })
                            }
                            onContractUpdated={() => setContractRefreshSignal((n) => n + 1)}
                          />

                          <ContractOfferSection
                            threadKey={contactThreadKey}
                            businessId={business.id}
                            listingId={listing.id}
                            recipientUid={business.ownerUid}
                            defaultContractType={listing.pricingModel}
                            defaultTitle={listing.title}
                            defaultAmount={Number(listing.discountPrice || listing.basePrice || 0)}
                            isOwner={isOwner}
                            compact
                            refreshSignal={contractRefreshSignal}
                            onContractChanged={() => setContractRefreshSignal((n) => n + 1)}
                          />

                          <button
                            type="button"
                            onClick={() => setShowServiceProposalForm((prev) => !prev)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#172B3A]/15 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5]"
                          >
                            <span className="min-w-0 break-words">
                              {isJobSeeker
                                ? 'Schedule Visit / Dated Engagement Request (Optional)'
                                : 'Schedule Service Date & Estimate Request (Optional)'}
                            </span>
                            {showServiceProposalForm ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-[#176B52]" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-[#176B52]" />
                            )}
                          </button>
                        </div>
                      )}

                      {(!isServiceDelivering || showServiceProposalForm) && (
                        <div className="space-y-4">
                          {listing.pricingModel === 'CALCULATED' && listing.pricingFormula && (
                            <div className="space-y-3 rounded-lg border border-[#172B3A]/10 bg-white p-4">
                              <p className="text-xs font-semibold text-[#172B3A]">
                                Interactive Price Calculator
                              </p>
                              {listing.pricingFormula.perKmRate && (
                                <div>
                                  <div className="flex justify-between text-xs">
                                    <span>Distance</span>
                                    <span className="font-mono font-semibold tabular-nums">
                                      {distanceKm} km
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={1}
                                    max={40}
                                    value={distanceKm}
                                    onChange={(e) => setDistanceKm(Number(e.target.value))}
                                    className="mt-1 w-full accent-[#176B52]"
                                  />
                                </div>
                              )}
                              {listing.pricingFormula.perWorkerRate && (
                                <div>
                                  <div className="flex justify-between text-xs">
                                    <span>Crew / Workers</span>
                                    <span className="font-mono font-semibold tabular-nums">
                                      {workers} workers
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={1}
                                    max={8}
                                    value={workers}
                                    onChange={(e) => setWorkers(Number(e.target.value))}
                                    className="mt-1 w-full accent-[#176B52]"
                                  />
                                </div>
                              )}
                              {listing.pricingFormula.perSqmRate && (
                                <div>
                                  <div className="flex justify-between text-xs">
                                    <span>Surface Area</span>
                                    <span className="font-mono font-semibold tabular-nums">
                                      {areaSqm} m²
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={10}
                                    max={250}
                                    step={5}
                                    value={areaSqm}
                                    onChange={(e) => setAreaSqm(Number(e.target.value))}
                                    className="mt-1 w-full accent-[#176B52]"
                                  />
                                </div>
                              )}
                            </div>
                          )}

                          {listing.pricingModel !== 'CALCULATED' &&
                            listing.listingType !== 'RENTAL' && (
                              <div>
                                <label className="block text-xs font-medium text-[#172B3A]/75">
                                  Duration / Quantity ({listing.pricingUnit}s)
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={24}
                                  value={units}
                                  onChange={(e) => setUnits(Math.max(1, Number(e.target.value)))}
                                  className="mt-1 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 font-mono text-sm tabular-nums"
                                />
                              </div>
                            )}

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label className="block text-xs font-medium text-[#172B3A]/75">
                                {listing.listingType === 'RENTAL' ? 'Start Date' : 'Preferred Date'}
                              </label>
                              <input
                                type="date"
                                value={scheduledDate}
                                onChange={(e) => setScheduledDate(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 font-mono text-xs"
                              />
                            </div>
                            {listing.listingType === 'RENTAL' ? (
                              <div>
                                <label className="block text-xs font-medium text-[#172B3A]/75">
                                  End Date (Overlap Protected)
                                </label>
                                <input
                                  type="date"
                                  value={endDate}
                                  onChange={(e) => setEndDate(e.target.value)}
                                  className="mt-1 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 font-mono text-xs"
                                />
                              </div>
                            ) : (
                              <div>
                                <label className="block text-xs font-medium text-[#172B3A]/75">
                                  Preferred Time
                                </label>
                                <input
                                  type="time"
                                  value={scheduledTime}
                                  onChange={(e) => setScheduledTime(e.target.value)}
                                  className="mt-1 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 font-mono text-xs"
                                />
                              </div>
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#172B3A]/75">
                              Service / Reservation Notes
                            </label>
                            <input
                              type="text"
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              placeholder="Floor level, gate instructions, or special needs"
                              className="mt-1 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 text-xs"
                            />
                          </div>

                          {/* Transparent Itemized Breakdown */}
                          <div className="space-y-1.5 rounded-lg border border-[#172B3A]/10 bg-white p-3.5 text-xs">
                            <p className="font-semibold text-[#172B3A]">
                              Itemized Estimate Before Confirmation
                            </p>
                            {formulaEstimate.breakdown.map((line, i) => (
                              <div
                                key={i}
                                className="flex justify-between gap-2 text-[#172B3A]/75"
                              >
                                <span className="min-w-0 break-words">{line.label}</span>
                                <span className="shrink-0 font-mono tabular-nums">
                                  {formatEtb(line.amount)}
                                </span>
                              </div>
                            ))}
                            <div className="flex justify-between gap-2 border-t border-[#172B3A]/10 pt-2 font-semibold text-[#172B3A]">
                              <span>Total Payable</span>
                              <span className="shrink-0 font-mono text-sm tabular-nums text-[#176B52]">
                                {formatEtb(formulaEstimate.total)}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 min-[420px]:grid-cols-3 gap-1.5 sm:grid-cols-5 sm:gap-2">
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
                                className={`min-h-[38px] min-w-0 truncate rounded-lg border px-2 py-1.5 text-xs font-semibold ${
                                  paymentMethod === pm.id
                                    ? 'border-[#176B52] bg-[#176B52]/10 text-[#176B52]'
                                    : 'border-[#172B3A]/15 bg-white text-[#172B3A]/75'
                                }`}
                              >
                                {pm.label}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            disabled={submitting}
                            onClick={handleBookOrReserve}
                            className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-5 py-3 text-sm font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
                          >
                            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                            {submitting
                              ? 'Sending...'
                              : isJobSeeker
                                ? isNegotiable
                                  ? 'Send Hire Proposal (Negotiable)'
                                  : `Send Hire Proposal · ${formatEtb(formulaEstimate.total)}`
                                : isServiceDelivering
                                  ? listing.isQuoteBased
                                    ? `Send Service Quote Request · Est. ${formatEtb(formulaEstimate.total)}`
                                    : `Send Service Request · ${formatEtb(formulaEstimate.total)}`
                                  : listing.listingType === 'RENTAL'
                                    ? `Reserve Dates · ${formatEtb(formulaEstimate.total)}`
                                    : `Confirm Booking · ${formatEtb(formulaEstimate.total)}`}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {isJob && (
                    <div className="space-y-3">
                      <p className="text-xs font-medium text-[#172B3A]/75">
                        Employment Type: {listing.metadata?.employmentType || 'Contract'} ·{' '}
                        {listing.metadata?.contractType || 'Verified Vacancy'}
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={applicantName}
                          onChange={(e) => setApplicantName(e.target.value)}
                          placeholder="Full name"
                          className="min-w-0 rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          value={applicantPhone}
                          onChange={(e) => setApplicantPhone(e.target.value)}
                          placeholder="Phone (+251...)"
                          className="min-w-0 rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={skills}
                          onChange={(e) => setSkills(e.target.value)}
                          placeholder="Key skills (e.g., Java, Electrical)"
                          className="min-w-0 rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 text-xs"
                        />
                        <input
                          type="number"
                          min={0}
                          value={experienceYears}
                          onChange={(e) => setExperienceYears(Number(e.target.value))}
                          placeholder="Years experience"
                          className="min-w-0 rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 font-mono text-xs"
                        />
                      </div>
                      <input
                        type="number"
                        value={expectedComp || Number(listing.basePrice)}
                        onChange={(e) => setExpectedComp(Number(e.target.value))}
                        placeholder="Expected compensation (ETB)"
                        className="w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 font-mono text-xs"
                      />
                      <textarea
                        rows={3}
                        value={coverLetter}
                        onChange={(e) => setCoverLetter(e.target.value)}
                        placeholder="Brief experience summary and availability..."
                        className="w-full rounded-lg border border-[#172B3A]/15 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleApplyJob}
                        className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-5 py-3 text-sm font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
                      >
                        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        {submitting ? 'Submitting Application...' : 'Submit Job Application'}
                      </button>
                    </div>
                  )}

                  {errorMsg && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 break-words">
                      {errorMsg}
                    </div>
                  )}

                  {!isServiceDelivering && (
                    <div className="min-w-0 border-t border-[#172B3A]/10 pt-4">
                      <LiveChatPanel
                        compact
                        threadKey={contactThreadKey}
                        businessId={business.id}
                        listingId={listing.id}
                        recipientUid={business.ownerUid}
                        title={`Live Chat · ${messageTimeLabel}`}
                        maskedTitle={isJob ? 'Message Employer' : 'Message Seller'}
                        revealTitleOnMessage={!showProviderName}
                        subtitle={
                          !showProviderName
                            ? 'Seller name is revealed when you send a message'
                            : 'Write a message below for instant replies'
                        }
                        placeholder="Write a message to contact or reply..."
                        onMessageSent={(text) =>
                          onMessageDelivered?.({
                            recipientLabel: messageTimeLabel,
                            preview: text,
                            threadKey: contactThreadKey,
                          })
                        }
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
