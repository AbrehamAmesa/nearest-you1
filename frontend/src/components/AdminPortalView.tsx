import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Edit2,
  FileText,
  KeyRound,
  Landmark,
  Loader2,
  MapPin,
  Plus,
  Power,
  Printer,
  RefreshCw,
  Route,
  ShieldCheck,
  ShieldOff,
  Trash2,
  X,
} from 'lucide-react';
import {
  parseEntityId,
  sameEntityId,
  type AuditLogRecord,
  type BankDirectoryItem,
  type BookingRecord,
  type Business,
  type Category,
  type CategoryDocumentRequirement,
  type CommissionRecord,
  type DbUserRecord,
  type DeliveryGroupRecord,
  type DeliveryRecord,
  type DocumentType,
  type GovernmentTaxReport,
  type GroupDeliveryPolicy,
  type Listing,
  type OnboardingGovernance,
  type OrderRecord,
  type PlatformCommissionAccountConfig,
  type PlatformPolicy,
  type ProviderRegistration,
} from '../types/nearestyou.ts';
import { adminApi, paymentApi } from '../api/index.ts';
import { formatEtb } from '../utils/geo.ts';
import {
  TRANSLATIONS,
  getCategoryLabel,
  getDocumentLabel,
  translateRole,
  translateStatus,
  type AppLanguage,
} from '../utils/i18n.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface AdminPortalViewProps {
  policy: PlatformPolicy;
  groupDeliveryPolicy?: GroupDeliveryPolicy;
  governance: OnboardingGovernance;
  language: AppLanguage;
  onRefreshCatalog: () => void;
  onNotify: (msg: string, kind?: 'message' | 'offer' | 'success' | 'error') => void;
}

const ALL_PLATFORM_ROLES = [
  'CUSTOMER',
  'PROVIDER',
  'BUSINESS_OWNER',
  'DELIVERY_PARTNER',
  'PEER_VOUCHER',
  'PROVIDER_APPROVER',
  'ADMIN',
] as const;

const ADMIN_EXTRA_COPY: Record<AppLanguage, Record<string, string>> = {
  en: {
    adminRequired: 'Administrator privileges required.',
    docNameRequired: 'Document Name (English) is required.',
    docUpdated: 'Document Type "{name}" updated.',
    docRegistered: 'Document Type "{name}" registered. You can now map it to services below.',
    docSaveErr: 'Could not save document type.',
    docSaveNetErr: 'Network error saving document type.',
    docMarked: 'Document Type "{name}" marked {status}.',
    docStatusErr: 'Could not update document type status.',
    docStatusNetErr: 'Network error updating document type status.',
    docUnmappedDeleted: 'Document Type "{name}" unmapped from services and deleted.',
    docDeleted: 'Document Type "{name}" deleted.',
    docDeleteErr: 'Could not delete document type.',
    unmapAllDeleteBtn: 'Unmap from All Services & Delete',
    reqUpdated: 'Mapped service document requirement updated.',
    reqUpdateErr: 'Could not update document requirement.',
    selectActiveDocFirst: 'Register and select an active Document Type first before mapping.',
    reqMapped: 'Mapped "{name}" to service.',
    reqMapErr: 'Could not map document requirement.',
    reqMapNetErr: 'Network error mapping document requirement.',
    reqRemoved: 'Service document mapping removed.',
    reqRemoveErr: 'Could not remove document mapping.',
    providerRevokedMsg: 'Provider authority and roles revoked.',
    providerKycMarked: 'Provider KYC registration marked {status}.',
    providerVerifyErr: 'Could not update provider verification status.',
    providerVerifyNetErr: 'Network error updating provider verification status.',
    bizRevokedMsg: 'Business approval authority revoked.',
    bizVerifyMarked: 'Business verification set to {status}.',
    bizVerifyErr: 'Could not update business verification status.',
    bizVerifyNetErr: 'Network error updating business verification status.',
    serviceNameRequired: 'Service Name (English) is required.',
    catCommissionRange: 'Category commission rate must be between 0% and 50%.',
    catMinPriceErr: 'Minimum price must be 0 ETB or greater.',
    serviceUpdated: 'Service "{name}" updated dynamically.',
    serviceRegistered: 'Service "{name}" registered dynamically.',
    serviceSaveErr: 'Could not save dynamic service.',
    serviceSaveNetErr: 'Network error saving dynamic service.',
    serviceMarked: 'Service "{name}" marked {status}.',
    serviceStatusErr: 'Could not change service status.',
    serviceStatusNetErr: 'Network error changing service status.',
    serviceDeleted: 'Service "{name}" deleted.',
    serviceDeleteErr: 'Could not delete service.',
    setInactiveAction: 'Set "{name}" INACTIVE',
    policyCommissionRange: 'Platform commission percentage must be between 0% and 50%.',
    policyUpdatedAll: 'Platform policy and {rate}% commission updated across all categories.',
    policyUpdated: 'Platform pricing, commission rate, VAT, and delivery match radius updated.',
    policyUpdateErr: 'Could not update platform policy.',
    policyUpdateNetErr: 'Network error updating platform policy.',
    govSaved: 'Onboarding Peer QR & Role Approval governance saved.',
    govSaveErr: 'Could not save onboarding governance.',
    govSaveNetErr: 'Network error saving onboarding governance.',
    commAcctRequired: 'Enter the Platform Commission Collection Account number.',
    commAcctSaved: 'Single Platform Commission Account updated for Chapa & Payo.',
    commAcctErr: 'Could not update platform commission account.',
    groupPolicySaved: 'Smart Group Delivery routing and fee-sharing policy saved.',
    groupPolicyErr: 'Could not update Smart Group Delivery policy.',
    groupDispatched: 'Batch {code} force-dispatched to partner queue.',
    groupDispatchErr: 'Could not force dispatch batch.',
    userStatusMarked: 'User {email} marked {status}.',
    userStatusErr: 'Could not update user status.',
    userStatusNetErr: 'Network error updating user status.',
    adminGranted: '{email} Admin access granted.',
    adminRevoked: '{email} Admin access revoked.',
    adminRoleErr: 'Could not update admin role.',
    adminRoleNetErr: 'Network error updating admin role.',
    vouchEarlyGranted: '{email} 1-month tenure bypass granted (can vouch early).',
    vouchEarlyRevoked: '{email} 1-month tenure bypass revoked.',
    vouchEarlyErr: 'Could not update early vouch privilege.',
    vouchEarlyNetErr: 'Network error updating early vouch privilege.',
    rolesUpdated: 'Updated roles for {email}: {roles}',
    rolesUpdateErr: 'Could not update user roles.',
    rolesUpdateNetErr: 'Network error updating user roles.',
    conflictResolved: 'Conflict resolved: {resolution}.',
    conflictResolveErr: 'Could not resolve delivery conflict.',
    conflictResolveNetErr: 'Network error resolving delivery conflict.',
    docNameEnLabel: 'Document Name (EN) *',
    docNameEnPlaceholder: 'e.g., Commercial Trade License',
    docCodeLabel: 'Document Code',
    docCodePlaceholder: 'Auto-generated if blank (e.g., TRADE_LICENSE)',
    docNameAmLabel: 'Document Name (አማርኛ)',
    docNameOmLabel: 'Document Name (Afaan Oromoo)',
    defaultGuidanceLabel: 'Default Verification Guidance',
    defaultGuidancePlaceholder: 'Default instructions shown to providers when uploading this document...',
    defaultMandatory: 'Default Mandatory',
    defaultRequireDocNum: 'Default Require Document #',
    statusLabel: 'Status',
    activeOptionMapping: 'ACTIVE (Available for Service Mapping)',
    docCatalogTitle: 'Registered Document Type Catalog',
    docCatalogSubtitle: 'All reusable document types available to map to dynamic services.',
    activeSlashTotal: '{active} active / {total} total',
    noDocTypes: 'No Document Types registered yet. Register your first Document Type on the left.',
    servicesMappedSuffix: 'service(s) mapped',
    selectToMap: 'Select to Map ↓',
    targetServiceLabel: 'Target Dynamic Service Name',
    manageServiceNames: '+ Manage Service Names',
    registeredDocTypeLabel: 'Registered Document Type (from Step 1)',
    selectRegisteredDocPlaceholder: 'Select a registered Document Type...',
    alreadyMappedSuffix: ' — Already Mapped',
    serviceGuidanceLabel: 'Service-Specific Verification Guidance (Optional)',
    serviceGuidancePlaceholder: "Leave blank to inherit the Document Type's default guidance...",
    mandatoryForService: 'Mandatory for this Service',
    requireDocNumber: 'Require Document / License Number',
    mappedReqsFor: 'Mapped Requirements for {service}',
    selectedServiceFallback: 'Selected Service',
    mappedReqsSubtitle: 'Providers onboarding under this service must upload these documents.',
    mappedCountSuffix: 'mapped',
    noMappedReqs: 'No documents mapped to this service yet. Select a Document Type on the left to map it.',
    mandatoryBadge: 'MANDATORY',
    optionalBadge: 'OPTIONAL',
    codeLabel: 'Code',
    docNumberLabel: 'Doc Number',
    requiredLabel: 'Required',
    optionalLabel: 'Optional',
    noKycSubmissions: 'No users have submitted self-service Provider KYC registrations yet.',
    categoryFallback: 'Category #{id}',
    faydaIdLabel: 'Fayda ID',
    phoneLabel: 'Phone',
    aliveScoreLabel: 'Alive Score',
    gpsLabel: 'GPS',
    peerAuthBy: 'Peer Authenticated by',
    awaitingPeerQr: 'Awaiting 10-Min Peer QR Scan',
    expiresLabel: 'Expires',
    finalApprovalRole: 'Final Approval Role',
    optionalRevokeReason: 'Optional revocation reason...',
    optionalReviewNote: 'Optional review note...',
    verifiedProvider: 'Verified Provider',
    revokeAuthority: 'Revoke Authority',
    authorityRevoked: 'Authority Revoked',
    rejected: 'Rejected',
    reApproveProvider: 'Re-Approve Provider',
    approveProvider: 'Approve Provider',
    reject: 'Reject',
    faydaCardHeading: 'Fayda National ID Card',
    portraitHeading: 'Provider Portrait Photo',
    livenessHeading: 'Alive / Liveness Frame',
    submittedDocsHeading: 'Submitted Service Documents',
    inspect: 'Inspect',
    bizQueueTitle: 'Business Verification Queue',
    tinLabel: 'TIN',
    approved: 'Approved',
    reApprove: 'Re-Approve',
    approve: 'Approve',
    thBizSubCity: 'Business & Sub-City',
    thLicenseTinGps: 'License · TIN · GPS',
    thModeration: 'Moderation',
    usersTitle: 'Platform Users, Roles & Peer QR Exemptions',
    usersSubtitle: 'Configure roles (Provider, Delivery Partner, Peer Voucher, Provider Approver, Admin) and exceptional 1-month tenure bypass for QR authentication.',
    kycLabel: 'KYC',
    livenessLabel: 'Liveness',
    earlyVouchChecked: '✓ Early Vouch',
    earlyVouch: 'Early Vouch',
    allowEarlyVouch: 'Allow Early Vouch',
    revokeAdmin: 'Revoke Admin',
    makeAdmin: 'Make Admin',
    suspend: 'Suspend',
    restore: 'Restore',
    thNameEmail: 'Name & Email',
    thRolesQr: 'Roles & QR Governance',
    thKycLiveness: 'Provider KYC / Liveness',
    thAccountStatus: 'Account Status',
    thActions: 'Actions',
    superAdminLabel: 'SUPER ADMIN',
    adminUserLabel: 'ADMIN USER',
    standardUserLabel: 'Standard User',
    oneMoQrBypass: '1-Mo QR Bypass',
    serviceNameEnLabel: 'Service Name (English) *',
    serviceNameEnPlaceholder: 'e.g., Shops & Retail, Water Delivery, Veterinary Clinic',
    serviceNameAmLabel: 'Service Name (አማርኛ)',
    serviceNameOmLabel: 'Service Name (Afaan Oromoo)',
    serviceDescLabel: 'Service Description',
    serviceDescPlaceholder: 'Brief summary of providers and offerings in this service...',
    dynamicServiceTypeLabel: 'Dynamic Service Code / Type',
    defaultWorkflowLabel: 'Default Workflow / Listing Mode',
    commissionPctLabel: 'Commission %',
    minPriceEtbLabel: 'Min Price (ETB)',
    displayOrderLabel: 'Display Order',
    requireKycDocs: 'Require KYC & Document Verification',
    registeredDynamicServices: 'Registered Dynamic Services',
    registeredDynamicServicesSub: 'Rename services, map documents, or toggle availability without static presets.',
    docsSuffix: 'doc(s)',
    mapDocs: 'Map Docs',
    activate: 'Activate',
    deactivate: 'Deactivate',
    thServiceNames: 'Service Name (EN / AM / OM)',
    thTypeMode: 'Type & Mode',
    thFeeMin: 'Fee / Min',
    thDocsStatus: 'Docs / Status',
    policyFormTitle: 'Pricing, Commission, Delivery Radius & Fee Rules',
    policyFormDesc: 'Admin-only configuration. Platform commission applies to new orders, bookings, and deliveries (per-category overrides can also be set in the Categories tab, and the collection account is configured below). Commission rates and totals remain hidden from customers and service providers.',
    defaultCommPctLabel: 'Default Platform Commission (%)',
    defaultCommPctHint: 'Fallback rate (0–50%) used when a category has no custom override and for deliveries/rides.',
    vatRateLabel: 'VAT Rate (%)',
    deliveryMatchRadiusLabel: 'Delivery Match Radius (km)',
    deliveryBaseFeeLabel: 'Delivery Base Fee (ETB)',
    deliveryPerKmLabel: 'Delivery Per-km (ETB)',
    rideBaseFareLabel: 'Ride Base Fare (ETB)',
    ridePerKmLabel: 'Ride Per-km (ETB)',
    applyCommAllPrefix: 'Also apply',
    applyCommAllSuffix: 'commission rate to all existing service categories on save',
    govFormTitle: 'Peer QR Authentication & Approver Role Governance',
    govFormDesc: 'Control who can scan 10-minute Peer QR codes to authenticate new service providers (requiring 1-month tenure unless granted an exceptional role) and who performs final role-based KYC approval.',
    minAgeDaysLabel: 'Minimum Account Age to Vouch (Days)',
    qrExpiryMinLabel: 'QR Token Expiry (Minutes)',
    requirePeerQrLabel: 'Require Peer QR Vouching after First Provider Bootstrap',
    rolesPermittedQr: 'Roles Permitted to Scan Peer QR Codes',
    exceptionalVoucherRolesLabel: 'Exceptional Voucher Roles (Bypass {days}-Day Age Rule)',
    rolesAuthorizedApprove: 'Roles Authorized for Final Provider KYC Approval',
    commAcctTitle: 'Single Platform Commission Collection Account (Chapa & Payo)',
    commAcctDesc: 'All platform commission across every merchant order, service booking, and delivery routes into this single centralized account while service providers collect their net sales in their own accounts.',
    chapaEnabled: 'Chapa Enabled',
    payoEnabled: 'Payo Enabled',
    commHolderLabel: 'Commission Account Holder',
    settlementBankLabel: 'Ethiopian Settlement Bank',
    centralCommAcctLabel: 'Central Commission Account Number',
    telebirrWalletLabel: 'Telebirr Commission Wallet',
    chapaLabelField: 'Chapa Settlement Label',
    payoHandleField: 'Payo Pool Account Handle',
    groupPolicyTitle: 'Smart Group Delivery Policy (Same Road / Corridor Batching)',
    groupPolicyDesc: 'Configure grouping radius, road-network detour ratio, waiting time before automatic dispatch, and fair fee distribution rule across Ethiopia corridors.',
    groupEnabledLabel: 'Group Delivery Enabled',
    maxGroupingRadiusLabel: 'Max Grouping Radius (km)',
    maxDetourRatioLabel: 'Max Road Detour Ratio',
    maxOrdersBatchLabel: 'Max Orders / Batch',
    maxWaitWindowLabel: 'Max Wait Window (min)',
    feeSharingRuleLabel: 'Fee Sharing Rule',
    routeDiscountFactorLabel: 'Route Discount Factor',
    minCustomerSavingsLabel: 'Min Customer Savings (%)',
    eligibleSubCitiesLabel: 'Eligible Sub-Cities (Optional CSV)',
    eligibleSubCitiesPlaceholder: 'All if empty (e.g. Bole, Yeka)',
    eligibleRoadsLabel: 'Eligible Roads / Corridors (Optional comma-separated; leave empty for all roads)',
    eligibleRoadsPlaceholder: 'e.g. Bole Road, Churchill Avenue, Ring Road',
    noGroupedBatches: 'No grouped delivery batches created yet.',
    thBatchStatus: 'Batch & Status',
    thRoadCorridor: 'Road Corridor',
    thStops: 'Stops',
    thCombinedFeeSaved: 'Combined Fee / Saved',
    thPartner: 'Partner',
    thAction: 'Action',
    savedPrefix: 'Saved',
    refreshingBtn: 'Refreshing...',
    disputesColon: 'Disputes:',
    digitalPaymentsTitle: 'Digital Payments (Chapa / Payo / Telebirr / CBE / Bank)',
    grossTraceableVol: 'Gross Traceable Volume:',
    traceableSuffix: 'Traceable',
    cashCodTitle: 'Cash / COD Declared Transactions',
    grossCashVol: 'Gross Cash Volume:',
    commissionPrefix: 'Commission:',
    categoryColon: 'Category:',
    raisedByColon: 'Raised By:',
    statusColon: 'Status:',
    escrowFrozenColon: 'Escrow Frozen:',
    valueColon: 'Value:',
    claimColon: 'Claim:',
    disputeReportedFallback: 'Dispute reported',
    counterStatementColon: 'Opposing Counter-Statement:',
    conflictNotePlaceholder: 'Optional investigation resolution note...',
    splitSettlementBtn: 'Split Settlement',
    reassignDriverBtn: 'Reassign Driver',
    noTaxableTx: 'No taxable transactions matched the selected filters.',
    txShort: 'tx',
    baseColon: 'Base:',
    thTaxpayerEntity: 'Taxpayer / Entity',
    thTinLicense: 'TIN & Trade License',
    thTxCount: 'Tx Count',
    thTaxableBase: 'Taxable Base',
    thVat15: 'VAT (15%)',
    thWht2: 'WHT (2%)',
    thTotalTaxDue: 'Total Tax Due',
    thFiscalReceipt: 'Fiscal Receipt',
    thTxRefSource: 'Tx Ref & Source',
    thTaxpayerTin: 'Taxpayer / TIN',
    thPaymentSplit: 'Payment & Split Accounts',
    thTaxable: 'Taxable',
    thVatShort: 'VAT 15%',
    thWhtShort: 'WHT 2%',
    thTotalTax: 'Total Tax',
    providerColon: 'Provider:',
    commColon: 'Comm:',
    platformFallback: 'Platform',
    thTimestamp: 'Timestamp',
    thEntity: 'Entity',
    thDetails: 'Details',
    closePreviewAria: 'Close image preview',
  },
  am: {
    adminRequired: 'የአስተዳዳሪ ፈቃድ ያስፈልጋል።',
    docNameRequired: 'የሰነድ ስም (እንግሊዝኛ) ያስፈልጋል።',
    docUpdated: 'የሰነድ አይነት "{name}" ተዘምኗል።',
    docRegistered: 'የሰነድ አይነት "{name}" ተመዝግቧል። አሁን ከአገልግሎቶች ጋር ማገናኘት ይችላሉ።',
    docSaveErr: 'የሰነድ አይነቱን ማስቀመጥ አልተቻለም።',
    docSaveNetErr: 'የሰነድ አይነቱን በማስቀመጥ ላይ የኔትወርክ ስህተት አጋጥሟል።',
    docMarked: 'የሰነድ አይነት "{name}" ወደ {status} ተቀይሯል።',
    docStatusErr: 'የሰነድ አይነት ሁኔታን ማዘመን አልተቻለም።',
    docStatusNetErr: 'የሰነድ አይነት ሁኔታን በማዘመን ላይ የኔትወርክ ስህተት አጋጥሟል።',
    docUnmappedDeleted: 'የሰነድ አይነት "{name}" ከአገልግሎቶች ተነስቶ ተሰርዟል።',
    docDeleted: 'የሰነድ አይነት "{name}" ተሰርዟል።',
    docDeleteErr: 'የሰነድ አይነቱን መሰረዝ አልተቻለም።',
    unmapAllDeleteBtn: 'ከሁሉም አገልግሎቶች አንሳ እና ሰርዝ',
    reqUpdated: 'የተገናኘ የአገልግሎት ሰነድ መስፈርት ተዘምኗል።',
    reqUpdateErr: 'የሰነድ መስፈርቱን ማዘመን አልተቻለም።',
    selectActiveDocFirst: 'ከማገናኘትዎ በፊት መጀመሪያ ንቁ የሰነድ አይነት ይመዝግቡ እና ይምረጡ።',
    reqMapped: '"{name}" ከአገልግሎቱ ጋር ተገናኝቷል።',
    reqMapErr: 'የሰነድ መስፈርቱን ማገናኘት አልተቻለም።',
    reqMapNetErr: 'የሰነድ መስፈርቱን በማገናኘት ላይ የኔትወርክ ስህተት።',
    reqRemoved: 'የአገልግሎት ሰነድ ግንኙነት ተወግዷል።',
    reqRemoveErr: 'የሰነድ ግንኙነቱን ማስወገድ አልተቻለም።',
    providerRevokedMsg: 'የአቅራቢው ስልጣን እና ሚናዎች ተሰርዘዋል።',
    providerKycMarked: 'የአቅራቢ KYC ምዝገባ ወደ {status} ተቀይሯል።',
    providerVerifyErr: 'የአቅራቢ ማረጋገጫ ሁኔታን ማዘመን አልተቻለም።',
    providerVerifyNetErr: 'የአቅራቢ ማረጋገጫን በማዘመን ላይ የኔትወርክ ስህተት።',
    bizRevokedMsg: 'የንግድ ማጽደቂያ ስልጣን ተሰርዟል።',
    bizVerifyMarked: 'የንግድ ማረጋገጫ ወደ {status} ተቀይሯል።',
    bizVerifyErr: 'የንግድ ማረጋገጫ ሁኔታን ማዘመን አልተቻለም።',
    bizVerifyNetErr: 'የንግድ ማረጋገጫን በማዘመን ላይ የኔትወርክ ስህተት።',
    serviceNameRequired: 'የአገልግሎት ስም (እንግሊዝኛ) ያስፈልጋል።',
    catCommissionRange: 'የምድብ ኮሚሽን መጠን ከ0% እስከ 50% መሆን አለበት።',
    catMinPriceErr: 'ዝቅተኛው ዋጋ 0 ብር ወይም ከዚያ በላይ መሆን አለበት።',
    serviceUpdated: 'አገልግሎት "{name}" ተዘምኗል።',
    serviceRegistered: 'አገልግሎት "{name}" ተመዝግቧል።',
    serviceSaveErr: 'አገልግሎቱን ማስቀመጥ አልተቻለም።',
    serviceSaveNetErr: 'አገልግሎቱን በማስቀመጥ ላይ የኔትወርክ ስህተት።',
    serviceMarked: 'አገልግሎት "{name}" ወደ {status} ተቀይሯል።',
    serviceStatusErr: 'የአገልግሎቱን ሁኔታ መቀየር አልተቻለም።',
    serviceStatusNetErr: 'የአገልግሎቱን ሁኔታ በመቀየር ላይ የኔትወርክ ስህተት።',
    serviceDeleted: 'አገልግሎት "{name}" ተሰርዟል።',
    serviceDeleteErr: 'አገልግሎቱን መሰረዝ አልተቻለም።',
    setInactiveAction: '"{name}" ን የቦዘነ አድርግ',
    policyCommissionRange: 'የመድረክ ኮሚሽን መጠን ከ0% እስከ 50% መሆን አለበት።',
    policyUpdatedAll: 'የመድረክ ፖሊሲ እና የ{rate}% ኮሚሽን በሁሉም ምድቦች ላይ ተዘምኗል።',
    policyUpdated: 'የመድረክ ዋጋ፣ ኮሚሽን፣ VAT እና የመላኪያ ርቀት ተዘምኗል።',
    policyUpdateErr: 'የመድረክ ፖሊሲውን ማዘመን አልተቻለም።',
    policyUpdateNetErr: 'የመድረክ ፖሊሲውን በማዘመን ላይ የኔትወርክ ስህተት።',
    govSaved: 'የQR ማረጋገጫ እና የማጽደቅ ሚና መመሪያ ተቀምጧል።',
    govSaveErr: 'የQR ማረጋገጫ መመሪያን ማስቀመጥ አልተቻለም።',
    govSaveNetErr: 'የQR ማረጋገጫ መመሪያን በማስቀመጥ ላይ የኔትወርክ ስህተት።',
    commAcctRequired: 'የመድረክ ኮሚሽን መሰብሰቢያ ሂሳብ ቁጥር ያስገቡ።',
    commAcctSaved: 'የመድረክ ኮሚሽን ሂሳብ ለChapa እና Payo ተዘምኗል።',
    commAcctErr: 'የኮሚሽን ሂሳቡን ማዘመን አልተቻለም።',
    groupPolicySaved: 'የብልህ የቡድን መላኪያ እና የክፍያ መጋራት ፖሊሲ ተቀምጧል።',
    groupPolicyErr: 'የቡድን መላኪያ ፖሊሲውን ማዘመን አልተቻለም።',
    groupDispatched: 'ቡድን {code} በአስቸኳይ ወደ አሽከርካሪዎች ተልኳል።',
    groupDispatchErr: 'ቡድኑን መላክ አልተቻለም።',
    userStatusMarked: 'ተጠቃሚ {email} ወደ {status} ተቀይሯል።',
    userStatusErr: 'የተጠቃሚ ሁኔታን ማዘመን አልተቻለም።',
    userStatusNetErr: 'የተጠቃሚ ሁኔታን በማዘመን ላይ የኔትወርክ ስህተት።',
    adminGranted: 'ለ {email} የአስተዳዳሪ ፈቃድ ተሰጥቷል።',
    adminRevoked: 'የ {email} የአስተዳዳሪ ፈቃድ ተሰርዟል።',
    adminRoleErr: 'የአስተዳዳሪ ሚናን ማዘመን አልተቻለም።',
    adminRoleNetErr: 'የአስተዳዳሪ ሚናን በማዘመን ላይ የኔትወርክ ስህተት።',
    vouchEarlyGranted: 'ለ {email} የ1 ወር ቆይታ ነጻነት ተሰጥቷል (ቀድሞ ማረጋገጥ ይችላል)።',
    vouchEarlyRevoked: 'የ {email} የ1 ወር ቆይታ ነጻነት ተሰርዟል።',
    vouchEarlyErr: 'የቀድሞ QR ማረጋገጫ መብትን ማዘመን አልተቻለም።',
    vouchEarlyNetErr: 'የቀድሞ QR ማረጋገጫ መብትን በማዘመን ላይ የኔትወርክ ስህተት።',
    rolesUpdated: 'የ {email} ሚናዎች ተዘምነዋል፡ {roles}',
    rolesUpdateErr: 'የተጠቃሚ ሚናዎችን ማዘመን አልተቻለም።',
    rolesUpdateNetErr: 'የተጠቃሚ ሚናዎችን በማዘመን ላይ የኔትወርክ ስህተት።',
    conflictResolved: 'አለመግባባቱ ተፈቷል፡ {resolution}።',
    conflictResolveErr: 'የመላኪያ አለመግባባቱን መፍታት አልተቻለም።',
    conflictResolveNetErr: 'አለመግባባቱን በመፍታት ላይ የኔትወርክ ስህተት።',
    docNameEnLabel: 'የሰነድ ስም (እንግሊዝኛ) *',
    docNameEnPlaceholder: 'ለምሳሌ፡ Commercial Trade License',
    docCodeLabel: 'የሰነድ ኮድ',
    docCodePlaceholder: 'ባዶ ከተተወ በራሱ ይፈጠራል (TRADE_LICENSE)',
    docNameAmLabel: 'የሰነድ ስም (አማርኛ)',
    docNameOmLabel: 'የሰነድ ስም (Afaan Oromoo)',
    defaultGuidanceLabel: 'ነባሪ የማረጋገጫ መመሪያ',
    defaultGuidancePlaceholder: 'አቅራቢዎች ይህን ሰነድ ሲጭኑ የሚታይ ነባሪ መመሪያ...',
    defaultMandatory: 'በነባሪ ግዴታዊ',
    defaultRequireDocNum: 'በነባሪ የሰነድ ቁጥር ያስፈልጋል',
    statusLabel: 'ሁኔታ',
    activeOptionMapping: 'ንቁ (ከአገልግሎት ጋር ለማገናኘት ዝግጁ)',
    docCatalogTitle: 'የተመዘገቡ የሰነድ አይነቶች ካታሎግ',
    docCatalogSubtitle: 'ከተለዋዋጭ አገልግሎቶች ጋር ሊገናኙ የሚችሉ የሰነድ አይነቶች።',
    activeSlashTotal: '{active} ንቁ / {total} ጠቅላላ',
    noDocTypes: 'እስካሁን ምንም የሰነድ አይነት አልተመዘገበም። በግራ በኩል ይመዝግቡ።',
    servicesMappedSuffix: 'አገልግሎት(ቶች) ተገናኝተዋል',
    selectToMap: 'ለማገናኘት ምረጥ ↓',
    targetServiceLabel: 'የሚገናኝበት ተለዋዋጭ አገልግሎት ስም',
    manageServiceNames: '+ የአገልግሎት ስሞችን አስተዳድር',
    registeredDocTypeLabel: 'የተመዘገበ የሰነድ አይነት (ከደረጃ 1)',
    selectRegisteredDocPlaceholder: 'የተመዘገበ የሰነድ አይነት ይምረጡ...',
    alreadyMappedSuffix: ' — አስቀድሞ ተገናኝቷል',
    serviceGuidanceLabel: 'ለአገልግሎቱ የተለየ መመሪያ (አማራጭ)',
    serviceGuidancePlaceholder: 'የሰነድ አይነቱን ነባሪ መመሪያ ለመጠቀም ባዶ ይተዉት...',
    mandatoryForService: 'ለዚህ አገልግሎት ግዴታዊ',
    requireDocNumber: 'የሰነድ / የፈቃድ ቁጥር ያስፈልጋል',
    mappedReqsFor: 'ለ {service} የተገናኙ መስፈርቶች',
    selectedServiceFallback: 'የተመረጠ አገልግሎት',
    mappedReqsSubtitle: 'በዚህ አገልግሎት የሚመዘገቡ አቅራቢዎች እነዚህን ሰነዶች መጫን አለባቸው።',
    mappedCountSuffix: 'ተገናኝተዋል',
    noMappedReqs: 'ለዚህ አገልግሎት እስካሁን ሰነድ አልተገናኘም። በግራ በኩል የሰነድ አይነት ይምረጡ።',
    mandatoryBadge: 'ግዴታዊ',
    optionalBadge: 'አማራጭ',
    codeLabel: 'ኮድ',
    docNumberLabel: 'የሰነድ ቁጥር',
    requiredLabel: 'ያስፈልጋል',
    optionalLabel: 'አማራጭ',
    noKycSubmissions: 'እስካሁን ማንም የአቅራቢ KYC ምዝገባ አላቀረበም።',
    categoryFallback: 'ምድብ #{id}',
    faydaIdLabel: 'ፋይዳ መታወቂያ',
    phoneLabel: 'ስልክ',
    aliveScoreLabel: 'የህያውነት ነጥብ',
    gpsLabel: 'ጂፒኤስ',
    peerAuthBy: 'በQR ያረጋገጠው',
    awaitingPeerQr: 'የ10-ደቂቃ QR ቅኝት በመጠባበቅ ላይ',
    expiresLabel: 'ያበቃል',
    finalApprovalRole: 'የመጨረሻ አጽዳቂ ሚና',
    optionalRevokeReason: 'የስረዛ ምክንያት (አማራጭ)...',
    optionalReviewNote: 'የግምገማ ማስታወሻ (አማራጭ)...',
    verifiedProvider: 'የተረጋገጠ አቅራቢ',
    revokeAuthority: 'ስልጣን ሰርዝ',
    authorityRevoked: 'ስልጣን ተሰርዟል',
    rejected: 'ውድቅ የተደረገ',
    reApproveProvider: 'አቅራቢውን እንደገና አጽድቅ',
    approveProvider: 'አቅራቢውን አጽድቅ',
    reject: 'ውድቅ አድርግ',
    faydaCardHeading: 'የፋይዳ ብሄራዊ መታወቂያ ካርድ',
    portraitHeading: 'የአቅራቢው ፎቶ',
    livenessHeading: 'የህያውነት (Liveness) ፎቶ',
    submittedDocsHeading: 'የቀረቡ የአገልግሎት ሰነዶች',
    inspect: 'መርምር',
    bizQueueTitle: 'የንግድ ማረጋገጫ ወረፋ',
    tinLabel: 'ቲን (TIN)',
    approved: 'የተፈቀደ',
    reApprove: 'እንደገና አጽድቅ',
    approve: 'አጽድቅ',
    thBizSubCity: 'ንግድ እና ክፍለ ከተማ',
    thLicenseTinGps: 'ፈቃድ · TIN · ጂፒኤስ',
    thModeration: 'ማጽደቅ',
    usersTitle: 'የመድረክ ተጠቃሚዎች፣ ሚናዎች እና የQR ነጻነቶች',
    usersSubtitle: 'ሚናዎችን (አቅራቢ፣ የመላኪያ አጋር፣ የQR አረጋጋጭ፣ አጽዳቂ፣ አስተዳዳሪ) እና የ1 ወር ልዩ QR ማረጋገጫ ነጻነትን ያቀናብሩ።',
    kycLabel: 'KYC',
    livenessLabel: 'ህያውነት',
    earlyVouchChecked: '✓ ቀድሞ ማረጋገጥ',
    earlyVouch: 'ቀድሞ ማረጋገጥ',
    allowEarlyVouch: 'ቀድሞ ማረጋገጥን ፍቀድ',
    revokeAdmin: 'አስተዳዳሪነትን አንሳ',
    makeAdmin: 'አስተዳዳሪ አድርግ',
    suspend: 'አግድ',
    restore: 'መልስ',
    thNameEmail: 'ስም እና ኢሜይል',
    thRolesQr: 'ሚናዎች እና QR ህግ',
    thKycLiveness: 'አቅራቢ KYC / ህያውነት',
    thAccountStatus: 'የመለያ ሁኔታ',
    thActions: 'ድርጊቶች',
    superAdminLabel: 'ዋና አስተዳዳሪ',
    adminUserLabel: 'አስተዳዳሪ',
    standardUserLabel: 'መደበኛ ተጠቃሚ',
    oneMoQrBypass: 'የ1 ወር QR ነጻነት',
    serviceNameEnLabel: 'የአገልግሎት ስም (እንግሊዝኛ) *',
    serviceNameEnPlaceholder: 'ለምሳሌ፡ Shops & Retail, Water Delivery',
    serviceNameAmLabel: 'የአገልግሎት ስም (አማርኛ)',
    serviceNameOmLabel: 'የአገልግሎት ስም (Afaan Oromoo)',
    serviceDescLabel: 'የአገልግሎት መግለጫ',
    serviceDescPlaceholder: 'በዚህ አገልግሎት ውስጥ ያሉ አቅራቢዎች እና ስራዎች አጭር መግለጫ...',
    dynamicServiceTypeLabel: 'ተለዋዋጭ የአገልግሎት ኮድ / አይነት',
    defaultWorkflowLabel: 'ነባሪ የስራ ሂደት / የዝርዝር ሁኔታ',
    commissionPctLabel: 'ኮሚሽን %',
    minPriceEtbLabel: 'ዝቅተኛ ዋጋ (ብር)',
    displayOrderLabel: 'የማሳያ ቅደም ተከተል',
    requireKycDocs: 'KYC እና የሰነድ ማረጋገጫ ያስፈልጋል',
    registeredDynamicServices: 'የተመዘገቡ ተለዋዋጭ አገልግሎቶች',
    registeredDynamicServicesSub: 'ያለ ቋሚ ቅንብር ስሞችን ይቀይሩ፣ ሰነዶችን ያገናኙ ወይም ያብሩ/ያጥፉ።',
    docsSuffix: 'ሰነድ(ዶች)',
    mapDocs: 'ሰነድ አገናኝ',
    activate: 'አንቃ',
    deactivate: 'አቦዝን',
    thServiceNames: 'የአገልግሎት ስም (EN / AM / OM)',
    thTypeMode: 'አይነት እና ሁኔታ',
    thFeeMin: 'ክፍያ / ዝቅተኛ',
    thDocsStatus: 'ሰነዶች / ሁኔታ',
    policyFormTitle: 'ዋጋ፣ ኮሚሽን፣ የመላኪያ ርቀት እና የክፍያ ደንቦች',
    policyFormDesc: 'የአስተዳዳሪ ቅንብር። የመድረክ ኮሚሽን ለአዲስ ትዕዛዞች፣ ቀጠሮዎች እና መላኪያዎች ይተገበራል (የኮሚሽን ተመኖች ለደንበኞች እና አቅራቢዎች ተደብቀው ይቆያሉ)።',
    defaultCommPctLabel: 'ነባሪ የመድረክ ኮሚሽን (%)',
    defaultCommPctHint: 'ምድቡ የተለየ ተመን ከሌለው እና ለመላኪያ/ጉዞ የሚያገለግል ተመን (0–50%)።',
    vatRateLabel: 'የVAT ተመን (%)',
    deliveryMatchRadiusLabel: 'የመላኪያ ማገናኛ ርቀት (ኪ.ሜ)',
    deliveryBaseFeeLabel: 'መነሻ የመላኪያ ክፍያ (ብር)',
    deliveryPerKmLabel: 'በኪ.ሜ የመላኪያ ዋጋ (ብር)',
    rideBaseFareLabel: 'መነሻ የጉዞ ክፍያ (ብር)',
    ridePerKmLabel: 'በኪ.ሜ የጉዞ ዋጋ (ብር)',
    applyCommAllPrefix: 'በማስቀመጥ ጊዜ',
    applyCommAllSuffix: 'ኮሚሽን በሁሉም ነባር የአገልግሎት ምድቦች ላይ ተግብር',
    govFormTitle: 'የQR ማረጋገጫ እና የአጽዳቂ ሚና አስተዳደር',
    govFormDesc: 'አዳዲስ አቅራቢዎችን ለማረጋገጥ የ10-ደቂቃ QR ኮድ መቃኘት የሚችሉትን እና የመጨረሻውን የKYC ማጽደቂያ የሚሰጡ ሚናዎችን ይቆጣጠሩ።',
    minAgeDaysLabel: 'ለማረጋገጥ ዝቅተኛ የመለያ ቆይታ (ቀናት)',
    qrExpiryMinLabel: 'የQR ኮድ የሚያበቃበት ጊዜ (ደቂቃዎች)',
    requirePeerQrLabel: 'ከመጀመሪያው አቅራቢ በኋላ የQR ማረጋገጫ ይጠየቅ',
    rolesPermittedQr: 'የQR ኮድ መቃኘት የሚችሉ ሚናዎች',
    exceptionalVoucherRolesLabel: 'ልዩ አረጋጋጭ ሚናዎች (የ{days}-ቀን ደንብ ነጻነት)',
    rolesAuthorizedApprove: 'የመጨረሻ KYC ማጽደቅ የሚችሉ ሚናዎች',
    commAcctTitle: 'ነጠላ የመድረክ ኮሚሽን መሰብሰቢያ ሂሳብ (Chapa እና Payo)',
    commAcctDesc: 'ከእያንዳንዱ ትዕዛዝ፣ ቀጠሮ እና መላኪያ የሚገኘው የመድረክ ኮሚሽን ወደዚህ ማዕከላዊ ሂሳብ ይገባል፤ አቅራቢዎች የተጣራ ገቢያቸውን በራሳቸው ሂሳብ ይቀበላሉ።',
    chapaEnabled: 'Chapa ነቅቷል',
    payoEnabled: 'Payo ነቅቷል',
    commHolderLabel: 'የኮሚሽን ሂሳብ ባለቤት',
    settlementBankLabel: 'የኢትዮጵያ መክፈያ ባንክ',
    centralCommAcctLabel: 'ማዕከላዊ የኮሚሽን ሂሳብ ቁጥር',
    telebirrWalletLabel: 'የቴሌብር ኮሚሽን ዋሌት',
    chapaLabelField: 'የChapa መለያ ስም',
    payoHandleField: 'የPayo ሂሳብ መለያ',
    groupPolicyTitle: 'ብልህ የቡድን መላኪያ ፖሊሲ (ተመሳሳይ መንገድ ማሰባሰብ)',
    groupPolicyDesc: 'የመሰብሰቢያ ርቀትን፣ የመንገድ መጠምዘዝ ሬሾን፣ የመጠበቂያ ጊዜን እና የጋራ ክፍያ ክፍፍል ደንብን ያዋቅሩ።',
    groupEnabledLabel: 'የቡድን መላኪያ ነቅቷል',
    maxGroupingRadiusLabel: 'ከፍተኛ የመሰብሰቢያ ርቀት (ኪ.ሜ)',
    maxDetourRatioLabel: 'ከፍተኛ የመንገድ መጠምዘዝ ሬሾ',
    maxOrdersBatchLabel: 'ከፍተኛ ትዕዛዞች / ቡድን',
    maxWaitWindowLabel: 'ከፍተኛ የመጠበቂያ ጊዜ (ደቂቃ)',
    feeSharingRuleLabel: 'የክፍያ መጋራት ደንብ',
    routeDiscountFactorLabel: 'የመስመር ቅናሽ ሁኔታ',
    minCustomerSavingsLabel: 'ዝቅተኛ የደንበኛ ቁጠባ (%)',
    eligibleSubCitiesLabel: 'የተፈቀዱ ክፍለ ከተሞች (አማራጭ በኮማ)',
    eligibleSubCitiesPlaceholder: 'ባዶ ከሆነ ሁሉም (ምሳሌ፡ Bole, Yeka)',
    eligibleRoadsLabel: 'የተፈቀዱ መንገዶች (አማራጭ በኮማ፤ ለሁሉም ባዶ ይተዉት)',
    eligibleRoadsPlaceholder: 'ምሳሌ፡ Bole Road, Churchill Avenue, Ring Road',
    noGroupedBatches: 'እስካሁን ምንም የተሰባሰቡ የቡድን መላኪያዎች የሉም።',
    thBatchStatus: 'ቡድን እና ሁኔታ',
    thRoadCorridor: 'የመንገድ መስመር',
    thStops: 'መቆሚያዎች',
    thCombinedFeeSaved: 'ጠቅላላ ክፍያ / ቁጠባ',
    thPartner: 'አሽከርካሪ',
    thAction: 'ድርጊት',
    savedPrefix: 'ተቆጥቧል',
    refreshingBtn: 'በማደስ ላይ...',
    disputesColon: 'አለመግባባቶች:',
    digitalPaymentsTitle: 'ዲጂታል ክፍያዎች (Chapa / Payo / ቴሌብር / CBE / ባንክ)',
    grossTraceableVol: 'ጠቅላላ ክትትል የሚደረግበት ገቢ:',
    traceableSuffix: 'ተከታታይ',
    cashCodTitle: 'በጥሬ ገንዘብ / ሲደርስ የተመዘገቡ ግብይቶች',
    grossCashVol: 'ጠቅላላ የጥሬ ገንዘብ መጠን:',
    commissionPrefix: 'ኮሚሽን:',
    categoryColon: 'ምድብ:',
    raisedByColon: 'ያቀረበው:',
    statusColon: 'ሁኔታ:',
    escrowFrozenColon: 'የታገደ ኤስክሮ:',
    valueColon: 'ዋጋ:',
    claimColon: 'ቅሬታ:',
    disputeReportedFallback: 'አለመግባባት ቀርቧል',
    counterStatementColon: 'የተቃራኒ ወገን ምላሽ:',
    conflictNotePlaceholder: 'የምርመራ ውሳኔ ማስታወሻ (አማራጭ)...',
    splitSettlementBtn: 'ክፍያ ክፈል',
    reassignDriverBtn: 'አሽከርካሪ ቀይር',
    noTaxableTx: 'ከተመረጡት ማጣሪያዎች ጋር የሚዛመድ ታክስ የሚከፈልበት ግብይት የለም።',
    txShort: 'ግብይት',
    baseColon: 'መነሻ:',
    thTaxpayerEntity: 'ታክስ ከፋይ / ድርጅት',
    thTinLicense: 'TIN እና ንግድ ፈቃድ',
    thTxCount: 'የግብይት ብዛት',
    thTaxableBase: 'ታክስ የሚከፈልበት መጠን',
    thVat15: 'VAT (15%)',
    thWht2: 'WHT (2%)',
    thTotalTaxDue: 'ጠቅላላ ግብር',
    thFiscalReceipt: 'የግብር ደረሰኝ',
    thTxRefSource: 'መለያ እና ምንጭ',
    thTaxpayerTin: 'ከፋይ / TIN',
    thPaymentSplit: 'ክፍያ እና የተከፋፈሉ ሂሳቦች',
    thTaxable: 'ታክስ የሚከፈልበት',
    thVatShort: 'VAT 15%',
    thWhtShort: 'WHT 2%',
    thTotalTax: 'ጠቅላላ ግብር',
    providerColon: 'አቅራቢ:',
    commColon: 'ኮሚሽን:',
    platformFallback: 'መድረክ',
    thTimestamp: 'ጊዜ',
    thEntity: 'አካል',
    thDetails: 'ዝርዝር',
    closePreviewAria: 'የምስል እይታን ዝጋ',
  },
  om: {
    adminRequired: 'Hayyamni bulchaa ni barbaachisa.',
    docNameRequired: 'Maqaan sanadaa (Ingilizii) dirqama.',
    docUpdated: 'Gosti sanadaa "{name}" haaromfameera.',
    docRegistered: 'Gosti sanadaa "{name}" galmaaʼeera. Amma tajaajilootaan walqabsiisuu dandeessu.',
    docSaveErr: 'Gosa sanadaa olkaaʼuun hin dandaʼamne.',
    docSaveNetErr: 'Yeroo gosa sanadaa olkaaʼan rakkoon interneetii uumame.',
    docMarked: 'Gosti sanadaa "{name}" gara {status} jijjiirameera.',
    docStatusErr: 'Haala gosa sanadaa haaromsuun hin dandaʼamne.',
    docStatusNetErr: 'Yeroo haala gosa sanadaa haaromsan rakkoon interneetii uumame.',
    docUnmappedDeleted: 'Gosti sanadaa "{name}" tajaajiloota irraa hiikamee haqameera.',
    docDeleted: 'Gosti sanadaa "{name}" haqameera.',
    docDeleteErr: 'Gosa sanadaa haquun hin dandaʼamne.',
    unmapAllDeleteBtn: 'Tajaajila Hunda Irraa Hiikii Haqi',
    reqUpdated: 'Ulaagaan sanada tajaajilaa haaromfameera.',
    reqUpdateErr: 'Ulaagaa sanadaa haaromsuun hin dandaʼamne.',
    selectActiveDocFirst: 'Walqabsiisuu dura gosa sanadaa hojjetu galmeessiitii filadhu.',
    reqMapped: '"{name}" tajaajilaan walqabsiifameera.',
    reqMapErr: 'Ulaagaa sanadaa walqabsiisuun hin dandaʼamne.',
    reqMapNetErr: 'Yeroo ulaagaa sanadaa walqabsiisan rakkoon interneetii uumame.',
    reqRemoved: 'Walqabsiifamni sanada tajaajilaa kaafameera.',
    reqRemoveErr: 'Walqabsiifama sanadaa kaasuu hin dandeenye.',
    providerRevokedMsg: 'Aangoo fi gaheen dhiyeessaa haqameera.',
    providerKycMarked: 'Galmeen KYC dhiyeessaa gara {status} jijjiirameera.',
    providerVerifyErr: 'Haala mirkaneessa dhiyeessaa haaromsuun hin dandaʼamne.',
    providerVerifyNetErr: 'Yeroo mirkaneessa dhiyeessaa haaromsan rakkoon interneetii uumame.',
    bizRevokedMsg: 'Hayyamni mirkaneessa daldalaa haqameera.',
    bizVerifyMarked: 'Mirkaneessi daldalaa gara {status} jijjiirameera.',
    bizVerifyErr: 'Haala mirkaneessa daldalaa haaromsuun hin dandaʼamne.',
    bizVerifyNetErr: 'Yeroo mirkaneessa daldalaa haaromsan rakkoon interneetii uumame.',
    serviceNameRequired: 'Maqaan tajaajilaa (Ingilizii) dirqama.',
    catCommissionRange: 'Koomishiniin gosa tajaajilaa 0% fi 50% gidduu taʼuu qaba.',
    catMinPriceErr: 'Gatiin xiqqaan ETB 0 ykn isaa ol taʼuu qaba.',
    serviceUpdated: 'Tajaajilli "{name}" haaromfameera.',
    serviceRegistered: 'Tajaajilli "{name}" galmaaʼeera.',
    serviceSaveErr: 'Tajaajila olkaaʼuun hin dandaʼamne.',
    serviceSaveNetErr: 'Yeroo tajaajila olkaaʼan rakkoon interneetii uumame.',
    serviceMarked: 'Tajaajilli "{name}" gara {status} jijjiirameera.',
    serviceStatusErr: 'Haala tajaajilaa jijjiiruun hin dandaʼamne.',
    serviceStatusNetErr: 'Yeroo haala tajaajilaa jijjiiran rakkoon interneetii uumame.',
    serviceDeleted: 'Tajaajilli "{name}" haqameera.',
    serviceDeleteErr: 'Tajaajila haquun hin dandaʼamne.',
    setInactiveAction: '"{name}" Dhaabi',
    policyCommissionRange: 'Koomishiniin sirnaa 0% fi 50% gidduu taʼuu qaba.',
    policyUpdatedAll: 'Imaammanni sirnaa fi koomishiniin {rate}% gosoota hunda irratti haaromfameera.',
    policyUpdated: 'Gatiin sirnaa, koomishiniin, VAT fi fageenyi ergaa haaromfameera.',
    policyUpdateErr: 'Imaammata sirnaa haaromsuun hin dandaʼamne.',
    policyUpdateNetErr: 'Yeroo imaammata sirnaa haaromsan rakkoon interneetii uumame.',
    govSaved: 'Seerri mirkaneessa QR hiriyaa fi hayyama gahee olkaaʼameera.',
    govSaveErr: 'Seera mirkaneessa QR olkaaʼuun hin dandaʼamne.',
    govSaveNetErr: 'Yeroo seera QR olkaaʼan rakkoon interneetii uumame.',
    commAcctRequired: 'Lakkoofsa herrega walitti qabama koomishinii sirnaa galchi.',
    commAcctSaved: 'Herregni koomishinii sirnaa Chapa fi Payoʼf haaromfameera.',
    commAcctErr: 'Herrega koomishinii haaromsuun hin dandaʼamne.',
    groupPolicySaved: 'Imaammanni ergaa garee qaroo fi qoodinsa kaffaltii olkaaʼameera.',
    groupPolicyErr: 'Imaammata ergaa garee haaromsuun hin dandaʼamne.',
    groupDispatched: 'Gareen {code} dirqamaan gara tarree konkolaachisaa ergameera.',
    groupDispatchErr: 'Garee battalaan erguun hin dandaʼamne.',
    userStatusMarked: 'Fayyadamaan {email} gara {status} jijjiirameera.',
    userStatusErr: 'Haala fayyadamaa haaromsuun hin dandaʼamne.',
    userStatusNetErr: 'Yeroo haala fayyadamaa haaromsan rakkoon interneetii uumame.',
    adminGranted: 'Hayyamni bulchaa {email}ʼf kennameera.',
    adminRevoked: 'Hayyamni bulchaa {email} irraa kaafameera.',
    adminRoleErr: 'Gahee bulchaa haaromsuun hin dandaʼamne.',
    adminRoleNetErr: 'Yeroo gahee bulchaa haaromsan rakkoon interneetii uumame.',
    vouchEarlyGranted: 'Darbiinsi jiʼa 1 {email}ʼf kennameera (dursaa mirkaneessuu dandaʼa).',
    vouchEarlyRevoked: 'Darbiinsi jiʼa 1 {email} irraa kaafameera.',
    vouchEarlyErr: 'Mirga dursaa mirkaneessuu haaromsuun hin dandaʼamne.',
    vouchEarlyNetErr: 'Yeroo mirga QR haaromsan rakkoon interneetii uumame.',
    rolesUpdated: 'Gaheen {email} haaromfameera: {roles}',
    rolesUpdateErr: 'Gaheewwan fayyadamaa haaromsuun hin dandaʼamne.',
    rolesUpdateNetErr: 'Yeroo gaheewwan fayyadamaa haaromsan rakkoon interneetii uumame.',
    conflictResolved: 'Waldhabdeen furameera: {resolution}.',
    conflictResolveErr: 'Waldhabdee ergaa furuun hin dandaʼamne.',
    conflictResolveNetErr: 'Yeroo waldhabdee furan rakkoon interneetii uumame.',
    docNameEnLabel: 'Maqaa Sanadaa (EN) *',
    docNameEnPlaceholder: 'fkn: Commercial Trade License',
    docCodeLabel: 'Koodii Sanadaa',
    docCodePlaceholder: 'Duwwaa yoo taʼe ofumaan uumama (TRADE_LICENSE)',
    docNameAmLabel: 'Maqaa Sanadaa (አማርኛ)',
    docNameOmLabel: 'Maqaa Sanadaa (Afaan Oromoo)',
    defaultGuidanceLabel: 'Qajeelfama Mirkaneessaa Idilee',
    defaultGuidancePlaceholder: 'Qajeelfama yeroo dhiyeessitoonni sanada kana olkaaʼan mulʼatu...',
    defaultMandatory: 'Idileen Dirqama',
    defaultRequireDocNum: 'Idileen Lakkoofsa Sanadaa Barbaada',
    statusLabel: 'Haala',
    activeOptionMapping: 'HOJJETAA (Tajaajilaan Walqabsiisuuf Qophaaʼaa)',
    docCatalogTitle: 'Tarree Gosoota Sanadaa Galmaaʼan',
    docCatalogSubtitle: 'Gosoonni sanadaa tajaajiloota jijjiiramaatti hidhamuu dandaʼan hundi.',
    activeSlashTotal: '{active} hojjetaa / {total} waliigala',
    noDocTypes: 'Hanga ammaatti gosti sanadaa hin galmoofne. Bitaa irratti galmeessi.',
    servicesMappedSuffix: 'tajaajila(oota) hidhame',
    selectToMap: 'Hidhuuf Filadhu ↓',
    targetServiceLabel: 'Maqaa Tajaajilaa Hidhamu',
    manageServiceNames: '+ Maqaalee Tajaajilaa Bulchi',
    registeredDocTypeLabel: 'Gosa Sanadaa Galmaaʼe (Tarkaanfii 1 irraa)',
    selectRegisteredDocPlaceholder: 'Gosa sanadaa galmaaʼe filadhu...',
    alreadyMappedSuffix: ' — Duraan Hidhameera',
    serviceGuidanceLabel: 'Qajeelfama Tajaajilaa Addaa (Dirqama Miti)',
    serviceGuidancePlaceholder: 'Qajeelfama idilee gosa sanadaa fayyadamuuf duwwaa dhiisi...',
    mandatoryForService: 'Tajaajila Kanaaf Dirqama',
    requireDocNumber: 'Lakkoofsa Sanadaa / Hayyamaa Barbaada',
    mappedReqsFor: 'Ulaagaalee {service}ʼf Hidhaman',
    selectedServiceFallback: 'Tajaajila Filatame',
    mappedReqsSubtitle: 'Dhiyeessitoonni tajaajila kana jalatti galmaaʼan sanadoota kana olkaaʼuu qabu.',
    mappedCountSuffix: 'hidhame',
    noMappedReqs: 'Tajaajila kanaaf sanadni hin hidhamne. Bitaa irraa gosa sanadaa filadhu.',
    mandatoryBadge: 'DIRQAMA',
    optionalBadge: 'FILANNOO',
    codeLabel: 'Koodii',
    docNumberLabel: 'Lakkoofsa Sanadaa',
    requiredLabel: 'Dirqama',
    optionalLabel: 'Filannoo',
    noKycSubmissions: 'Hanga ammaatti eenyullee galmee KYC dhiyeessaa hin ergine.',
    categoryFallback: 'Gosa #{id}',
    faydaIdLabel: 'Waraqaa Faydaa',
    phoneLabel: 'Bilbila',
    aliveScoreLabel: 'Qabxii Lubbuu',
    gpsLabel: 'GPS',
    peerAuthBy: 'QR Hiriyaan Mirkanaaʼe',
    awaitingPeerQr: 'Skaanii QR Daqiiqaa 10 Eegaa Jira',
    expiresLabel: 'Yeroon Darbu',
    finalApprovalRole: 'Gahee Mirkaneessaa Dhumaa',
    optionalRevokeReason: 'Sababa haquu (dirqama miti)...',
    optionalReviewNote: 'Yaadannoo gamaaggamaa (dirqama miti)...',
    verifiedProvider: 'Dhiyeessaa Mirkaneeffame',
    revokeAuthority: 'Aangoo Haqi',
    authorityRevoked: 'Aangoon Haqame',
    rejected: 'Didame',
    reApproveProvider: 'Irra Deebiʼii Hayyami',
    approveProvider: 'Dhiyeessaa Hayyami',
    reject: 'Didi',
    faydaCardHeading: 'Kaardii Eenyummaa Biyyaalessaa Faydaa',
    portraitHeading: 'Suuraa Dhiyeessaa',
    livenessHeading: 'Suuraa Lubbuu (Liveness)',
    submittedDocsHeading: 'Sanadoota Tajaajilaa Dhiyaatan',
    inspect: 'Sakattaʼi',
    bizQueueTitle: 'Tarree Mirkaneessa Daldalaa',
    tinLabel: 'TIN',
    approved: 'Hayyamame',
    reApprove: 'Irra Deebiʼii Hayyami',
    approve: 'Hayyami',
    thBizSubCity: 'Daldalaa fi Kutaa Magaalaa',
    thLicenseTinGps: 'Hayyama · TIN · GPS',
    thModeration: 'Mirkaneessa',
    usersTitle: 'Fayyadamtoota Sirnaa, Gaheewwan fi Darbiinsa QR',
    usersSubtitle: 'Gaheewwan (Dhiyeessaa, Hiriyaa Ergaa, Mirkaneessaa QR, Hayyamaa, Bulchaa) fi darbiinsa jiʼa 1 qindeessaa.',
    kycLabel: 'KYC',
    livenessLabel: 'Lubbuu',
    earlyVouchChecked: '✓ Dursaa Mirkaneessuu',
    earlyVouch: 'Dursaa Mirkaneessuu',
    allowEarlyVouch: 'Dursaa Mirkaneessuu Hayyami',
    revokeAdmin: 'Bulchummaa Kaasi',
    makeAdmin: 'Bulchaa Taasisi',
    suspend: 'Dhorki',
    restore: 'Deebisi',
    thNameEmail: 'Maqaa fi Iimeeyilii',
    thRolesQr: 'Gaheewwan fi Seera QR',
    thKycLiveness: 'KYC Dhiyeessaa / Lubbuu',
    thAccountStatus: 'Haala Herregaa',
    thActions: 'Tarkaanfiiwwan',
    superAdminLabel: 'BULCHAA OLAANAA',
    adminUserLabel: 'BULCHAA',
    standardUserLabel: 'Fayyadamaa Idilee',
    oneMoQrBypass: 'Darbiinsa QR Jiʼa 1',
    serviceNameEnLabel: 'Maqaa Tajaajilaa (Ingilizii) *',
    serviceNameEnPlaceholder: 'fkn: Shops & Retail, Water Delivery',
    serviceNameAmLabel: 'Maqaa Tajaajilaa (አማርኛ)',
    serviceNameOmLabel: 'Maqaa Tajaajilaa (Afaan Oromoo)',
    serviceDescLabel: 'Ibsa Tajaajilaa',
    serviceDescPlaceholder: 'Ibsa gabaabaa dhiyeessitootaa fi hojii tajaajila kanaa...',
    dynamicServiceTypeLabel: 'Koodii / Gosa Tajaajilaa Jijjiiramaa',
    defaultWorkflowLabel: 'Haala Hojii / Tarree Idilee',
    commissionPctLabel: 'Koomishinii %',
    minPriceEtbLabel: 'Gatii Xiqqaa (ETB)',
    displayOrderLabel: 'Tartiiba Mulʼataa',
    requireKycDocs: 'KYC fi Mirkaneessa Sanadaa Barbaada',
    registeredDynamicServices: 'Tajaajiloota Jijjiiramaa Galmaaʼan',
    registeredDynamicServicesSub: 'Maqaalee jijjiiraa, sanadoota hidhaa ykn banaa/dhaabaa.',
    docsSuffix: 'sanada',
    mapDocs: 'Sanada Hidhi',
    activate: 'Bani',
    deactivate: 'Dhaabi',
    thServiceNames: 'Maqaa Tajaajilaa (EN / AM / OM)',
    thTypeMode: 'Gosa fi Haala',
    thFeeMin: 'Kaffaltii / Xiqqaa',
    thDocsStatus: 'Sanada / Haala',
    policyFormTitle: 'Gatii, Koomishinii, Fageenya Ergaa fi Seera Kaffaltii',
    policyFormDesc: 'Qindaaʼina bulchaa qofa. Koomishiniin sirnaa ajajoota, qabannaa fi ergaa haaraa irratti hojjeta (hammi koomishinii maamilaa fi dhiyeessitoota jalaa dhokfama).',
    defaultCommPctLabel: 'Koomishinii Sirnaa Idilee (%)',
    defaultCommPctHint: 'Hamma (0–50%) yeroo gosti tajaajilaa tilmaama addaa hin qabneef fayyadu.',
    vatRateLabel: 'Hamma VAT (%)',
    deliveryMatchRadiusLabel: 'Fageenya Walitti Fidinsa Ergaa (km)',
    deliveryBaseFeeLabel: 'Kaffaltii Buʼuuraa Ergaa (ETB)',
    deliveryPerKmLabel: 'Ergaa Km Tokkoof (ETB)',
    rideBaseFareLabel: 'Kaffaltii Buʼuuraa Imalaa (ETB)',
    ridePerKmLabel: 'Imala Km Tokkoof (ETB)',
    applyCommAllPrefix: 'Yeroo olkaaʼamu koomishinii',
    applyCommAllSuffix: 'gosoota tajaajilaa hunda irratti hojii irra oolchi',
    govFormTitle: 'Mirkaneessa QR Hiriyaa fi Bulchiinsa Gahee Hayyamaa',
    govFormDesc: 'Eenyu koodii QR daqiiqaa 10 skaanii gochuu akka dandaʼuu fi eenyu hayyama KYC dhumaa akka kennu toʼadhaa.',
    minAgeDaysLabel: 'Umurii Herregaa Xiqqaa Mirkaneessaaf (Guyyaa)',
    qrExpiryMinLabel: 'Yeroo Darbiinsa Token QR (Daqiiqaa)',
    requirePeerQrLabel: 'Dhiyeessaa Jalqabaa Booda QR Hiriyaa Gaafadhu',
    rolesPermittedQr: 'Gaheewwan Koodii QR Skaanii Gochuu Dandaʼan',
    exceptionalVoucherRolesLabel: 'Gaheewwan Addaa (Seera Guyyaa {days} Irra Darban)',
    rolesAuthorizedApprove: 'Gaheewwan Hayyama KYC Dhumaa Kennuu Dandaʼan',
    commAcctTitle: 'Herrega Walitti Qabama Koomishinii Sirnaa Tokko (Chapa fi Payo)',
    commAcctDesc: 'Koomishiniin ajaja daldalaa, qabannaa fi ergaa hunda irraa argamu gara herrega wiirtuu kanaatti gala; dhiyeessitoonni galii qulqulluu herrega isaaniitti fudhatu.',
    chapaEnabled: 'Chapa Banaa',
    payoEnabled: 'Payo Banaa',
    commHolderLabel: 'Abbaa Herrega Koomishinii',
    settlementBankLabel: 'Baankii Kaffaltii Itoophiyaa',
    centralCommAcctLabel: 'Lakkoofsa Herrega Koomishinii Wiirtuu',
    telebirrWalletLabel: 'Waletii Koomishinii Telebirr',
    chapaLabelField: 'Maqaa Kaffaltii Chapa',
    payoHandleField: 'Herrega Pool Payo',
    groupPolicyTitle: 'Imaammata Ergaa Garee Qaroo (Daandii Tokkoo)',
    groupPolicyDesc: 'Fageenya walitti qabamaa, reeshiyoo jallina daandii, yeroo eeggannoo fi seera qoodinsa kaffaltii qindeessaa.',
    groupEnabledLabel: 'Ergaan Garee Banaa Dha',
    maxGroupingRadiusLabel: 'Fageenya Guddaa Walitti Qabamaa (km)',
    maxDetourRatioLabel: 'Reeshiyoo Jallina Daandii Guddaa',
    maxOrdersBatchLabel: 'Ajaja Guddaa / Garee',
    maxWaitWindowLabel: 'Yeroo Eeggannoo Guddaa (daq)',
    feeSharingRuleLabel: 'Seera Qoodinsa Kaffaltii',
    routeDiscountFactorLabel: 'Hamma Hirʼina Daandii',
    minCustomerSavingsLabel: 'Qusannoo Maamilaa Xiqqaa (%)',
    eligibleSubCitiesLabel: 'Kutaalee Magaalaa Hayyamaman (CSV)',
    eligibleSubCitiesPlaceholder: 'Duwwaa yoo taʼe hunda (fkn Bole, Yeka)',
    eligibleRoadsLabel: 'Daandiiwwan Hayyamaman (koomaan adda baafaman; hundaaf duwwaa dhiisi)',
    eligibleRoadsPlaceholder: 'fkn Bole Road, Churchill Avenue, Ring Road',
    noGroupedBatches: 'Hanga ammaatti gareen ergaa daandii tokkoo hin uumamne.',
    thBatchStatus: 'Garee fi Haala',
    thRoadCorridor: 'Daandii Waloo',
    thStops: 'Buufata',
    thCombinedFeeSaved: 'Kaffaltii Waliigalaa / Qusannoo',
    thPartner: 'Konkolaachisaa',
    thAction: 'Tarkaanfii',
    savedPrefix: 'Qusatame',
    refreshingBtn: 'Haaromsaa jira...',
    disputesColon: 'Waldhabdee:',
    digitalPaymentsTitle: 'Kaffaltii Diijitaalaa (Chapa / Payo / Telebirr / CBE / Baankii)',
    grossTraceableVol: 'Hamma Hordofamu Waliigalaa:',
    traceableSuffix: 'Kan Hordofamu',
    cashCodTitle: 'Daddabarsa Maallaqa Callaa / COD Labsame',
    grossCashVol: 'Hamma Maallaqa Callaa Waliigalaa:',
    commissionPrefix: 'Koomishinii:',
    categoryColon: 'Gosa:',
    raisedByColon: 'Kan Dhiyeesse:',
    statusColon: 'Haala:',
    escrowFrozenColon: 'Eeskroo Dhaabbate:',
    valueColon: 'Gatii:',
    claimColon: 'Himata:',
    disputeReportedFallback: 'Waldhabdeen gabaafameera',
    counterStatementColon: 'Deebii Faallaa:',
    conflictNotePlaceholder: 'Yaadannoo furmaata qorannoo (dirqama miti)...',
    splitSettlementBtn: 'Kaffaltii Qoodi',
    reassignDriverBtn: 'Konkolaachisaa Jijjiiri',
    noTaxableTx: 'Daddabarsi gibirri irra jiru calaltuu filatameen wal simu hin jiru.',
    txShort: 'daddabarsa',
    baseColon: 'Buʼuura:',
    thTaxpayerEntity: 'Gibira Kaffalaa / Dhaabbata',
    thTinLicense: 'TIN fi Hayyama Daldalaa',
    thTxCount: 'Lakkoofsa Daddabarsaa',
    thTaxableBase: 'Buʼuura Gibiraa',
    thVat15: 'VAT (15%)',
    thWht2: 'WHT (2%)',
    thTotalTaxDue: 'Gibira Waliigalaa',
    thFiscalReceipt: 'Nagahee Gibiraa',
    thTxRefSource: 'Lakk. Wabii fi Madda',
    thTaxpayerTin: 'Kaffalaa / TIN',
    thPaymentSplit: 'Kaffaltii fi Herrega Qoodame',
    thTaxable: 'Gibira Irratti',
    thVatShort: 'VAT 15%',
    thWhtShort: 'WHT 2%',
    thTotalTax: 'Gibira Waliigalaa',
    providerColon: 'Dhiyeessaa:',
    commColon: 'Koom:',
    platformFallback: 'Sirna',
    thTimestamp: 'Yeroo',
    thEntity: 'Qaama',
    thDetails: 'Balʼina',
    closePreviewAria: 'Mulʼata suuraa cufi',
  },
};

export const AdminPortalView: React.FC<AdminPortalViewProps> = ({
  policy,
  groupDeliveryPolicy,
  governance,
  language,
  onRefreshCatalog,
  onNotify,
}) => {
  const t = TRANSLATIONS[language].admin;
  const tc = TRANSLATIONS[language].common;
  const ex = ADMIN_EXTRA_COPY[language];
  const lvTypes = TRANSLATIONS[language].listingVisual.types;
  const fmt = (tpl: string, vars: Record<string, string | number>) =>
    Object.entries(vars).reduce(
      (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v)),
      tpl
    );
  const { firebaseUser, dbUser, refreshProfile, openAuthModal, authFetch } = useAuth();
  const [tab, setTab] = useState<
    'REQUIREMENTS' | 'PROVIDER_KYC' | 'VERIFICATION' | 'CATEGORIES' | 'POLICY' | 'TAX_REPORT' | 'AUDIT'
  >('REQUIREMENTS');
  const [accessDeniedMsg, setAccessDeniedMsg] = useState<string | null>(null);

  const [usersList, setUsersList] = useState<DbUserRecord[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);
  const [requirements, setRequirements] = useState<CategoryDocumentRequirement[]>([]);
  const [providerRegs, setProviderRegs] = useState<ProviderRegistration[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>([]);
  const [deliveryGroups, setDeliveryGroups] = useState<DeliveryGroupRecord[]>([]);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  // Government Tax Report state
  const [taxReport, setTaxReport] = useState<GovernmentTaxReport | null>(null);
  const [loadingTax, setLoadingTax] = useState(false);
  const [taxFromDate, setTaxFromDate] = useState('');
  const [taxToDate, setTaxToDate] = useState('');
  const [taxPaymentFilter, setTaxPaymentFilter] = useState('ALL');
  const [taxBusinessFilter, setTaxBusinessFilter] = useState('ALL');

  // Step 1: Registered Document Type Master Registry State
  const [editingDocTypeId, setEditingDocTypeId] = useState<number | null>(null);
  const [dtName, setDtName] = useState('');
  const [dtNameAm, setDtNameAm] = useState('');
  const [dtNameOm, setDtNameOm] = useState('');
  const [dtCode, setDtCode] = useState('');
  const [dtDescription, setDtDescription] = useState('');
  const [dtDefaultMandatory, setDtDefaultMandatory] = useState(true);
  const [dtDefaultDocNumber, setDtDefaultDocNumber] = useState(true);
  const [dtStatus, setDtStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  // Step 2: Service Document Requirement Mapper State
  const [editingRequirementId, setEditingRequirementId] = useState<number | null>(null);
  const [reqCategoryId, setReqCategoryId] = useState<number>(1);
  const [reqDocumentTypeId, setReqDocumentTypeId] = useState<number>(0);
  const [reqDescription, setReqDescription] = useState('');
  const [reqMandatory, setReqMandatory] = useState(true);
  const [reqDocNumber, setReqDocNumber] = useState(true);

  // Inline Delete Confirmations & Form Refs
  const [confirmDeleteDocTypeId, setConfirmDeleteDocTypeId] = useState<number | null>(null);
  const [confirmDeleteReqId, setConfirmDeleteReqId] = useState<number | null>(null);
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<number | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const docTypeFormRef = useRef<HTMLFormElement | null>(null);
  const reqFormRef = useRef<HTMLFormElement | null>(null);
  const categoryFormRef = useRef<HTMLFormElement | null>(null);

  // Image Inspection Modal for KYC
  const [previewImage, setPreviewImage] = useState<{ title: string; url: string } | null>(null);
  const [reviewNoteInput, setReviewNoteInput] = useState<Record<number, string>>({});
  const [conflictNotes, setConflictNotes] = useState<Record<number, string>>({});

  // Dynamic Service Name / Category CRUD State
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [catName, setCatName] = useState('');
  const [catNameAm, setCatNameAm] = useState('');
  const [catNameOm, setCatNameOm] = useState('');
  const [catDescription, setCatDescription] = useState('');
  const [catType, setCatType] = useState('SERVICE');
  const [catDefaultListingType, setCatDefaultListingType] = useState('SERVICE');
  const [catCommission, setCatCommission] = useState('10');
  const [catMinPrice, setCatMinPrice] = useState('100');
  const [catRequiresVerification, setCatRequiresVerification] = useState(true);
  const [catDisplayOrder, setCatDisplayOrder] = useState('1');
  const [catStatus, setCatStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  // Policy edit state
  const [taxRate, setTaxRate] = useState(policy.taxRatePercent);
  const [defaultCommissionPercent, setDefaultCommissionPercent] = useState(
    policy.defaultCommissionPercent ?? 10
  );
  const [applyCommissionToAllCategories, setApplyCommissionToAllCategories] = useState(false);
  const [deliveryBase, setDeliveryBase] = useState(policy.deliveryBaseFee);
  const [deliveryPerKm, setDeliveryPerKm] = useState(policy.deliveryPerKmRate);
  const [rideBase, setRideBase] = useState(policy.rideBaseFare);
  const [ridePerKm, setRidePerKm] = useState(policy.ridePerKmRate);
  const [matchRadiusKm, setMatchRadiusKm] = useState(policy.deliveryMatchRadiusKm ?? 5);

  // Smart Group Delivery policy edit state
  const [grpEnabled, setGrpEnabled] = useState(groupDeliveryPolicy?.enabled ?? true);
  const [grpMaxDistKm, setGrpMaxDistKm] = useState(groupDeliveryPolicy?.maxGroupingDistanceKm ?? 3.5);
  const [grpMaxDetourRatio, setGrpMaxDetourRatio] = useState(groupDeliveryPolicy?.maxDetourRatio ?? 1.35);
  const [grpMaxOrders, setGrpMaxOrders] = useState(groupDeliveryPolicy?.maxOrdersPerGroup ?? 5);
  const [grpMaxWaitMin, setGrpMaxWaitMin] = useState(groupDeliveryPolicy?.maxWaitMinutes ?? 12);
  const [grpFeeRule, setGrpFeeRule] = useState(groupDeliveryPolicy?.feeSharingRule ?? 'EQUAL_SPLIT');
  const [grpDiscountFactor, setGrpDiscountFactor] = useState(groupDeliveryPolicy?.routeDiscountFactor ?? 0.72);
  const [grpMinSavingsPct, setGrpMinSavingsPct] = useState(groupDeliveryPolicy?.minSavingsPercent ?? 10);
  const [grpEligibleRoadsText, setGrpEligibleRoadsText] = useState(
    (groupDeliveryPolicy?.eligibleRoads || []).join(', ')
  );
  const [grpEligibleZonesText, setGrpEligibleZonesText] = useState(
    (groupDeliveryPolicy?.eligibleZones || []).join(', ')
  );

  // Onboarding & Peer QR Governance edit state
  const [minAccountAgeDays, setMinAccountAgeDays] = useState(governance.minAccountAgeDays);
  const [qrExpiryMinutes, setQrExpiryMinutes] = useState(governance.qrExpiryMinutes);
  const [allowedVoucherRoles, setAllowedVoucherRoles] = useState<string[]>(
    governance.allowedVoucherRoles
  );
  const [exceptionalVoucherRoles, setExceptionalVoucherRoles] = useState<string[]>(
    governance.exceptionalVoucherRoles
  );
  const [allowedApproverRoles, setAllowedApproverRoles] = useState<string[]>(
    governance.allowedApproverRoles
  );
  const [requirePeerQrAfterFirstProvider, setRequirePeerQrAfterFirstProvider] = useState(
    governance.requirePeerQrAfterFirstProvider
  );

  // Single Platform Commission Collection Account state (Chapa & Payo)
  const [banks, setBanks] = useState<BankDirectoryItem[]>([]);
  const [commAcct, setCommAcct] = useState<PlatformCommissionAccountConfig>({
    accountHolderName: '',
    bankCode: '',
    bankName: '',
    accountNumber: '',
    telebirrNumber: '',
    chapaSettlementLabel: '',
    payoAccountHandle: '',
    chapaEnabled: true,
    payoEnabled: true,
  });
  const [savingCommAcct, setSavingCommAcct] = useState(false);
  const [loadingPortal, setLoadingPortal] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const showFeedback = (
    kind: 'success' | 'error',
    message: string,
    action?: { actionLabel: string; onAction: () => void }
  ) => {
    setAdminFeedback({ kind, message, ...action });
    onNotify(message, kind);
    window.setTimeout(() => {
      feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 30);
  };

  const extractAxiosError = (err: any, fallback: string) => {
    const msg =
      err?.response?.data?.error ||
      err?.response?.data?.message ||
      err?.message;
    return typeof msg === 'string' && msg.trim() ? msg.trim() : fallback;
  };

  useEffect(() => {
    setTaxRate(policy.taxRatePercent);
    if (policy.defaultCommissionPercent !== undefined) {
      setDefaultCommissionPercent(policy.defaultCommissionPercent);
    }
    setDeliveryBase(policy.deliveryBaseFee);
    setDeliveryPerKm(policy.deliveryPerKmRate);
    setRideBase(policy.rideBaseFare);
    setRidePerKm(policy.ridePerKmRate);
    setMatchRadiusKm(policy.deliveryMatchRadiusKm ?? 5);
  }, [policy]);

  useEffect(() => {
    setMinAccountAgeDays(governance.minAccountAgeDays);
    setQrExpiryMinutes(governance.qrExpiryMinutes);
    setAllowedVoucherRoles(governance.allowedVoucherRoles);
    setExceptionalVoucherRoles(governance.exceptionalVoucherRoles);
    setAllowedApproverRoles(governance.allowedApproverRoles);
    setRequirePeerQrAfterFirstProvider(governance.requirePeerQrAfterFirstProvider);
  }, [governance]);

  useEffect(() => {
    if (!groupDeliveryPolicy) return;
    setGrpEnabled(groupDeliveryPolicy.enabled);
    setGrpMaxDistKm(groupDeliveryPolicy.maxGroupingDistanceKm);
    setGrpMaxDetourRatio(groupDeliveryPolicy.maxDetourRatio);
    setGrpMaxOrders(groupDeliveryPolicy.maxOrdersPerGroup);
    setGrpMaxWaitMin(groupDeliveryPolicy.maxWaitMinutes);
    setGrpFeeRule(groupDeliveryPolicy.feeSharingRule);
    setGrpDiscountFactor(groupDeliveryPolicy.routeDiscountFactor);
    setGrpMinSavingsPct(groupDeliveryPolicy.minSavingsPercent);
    setGrpEligibleRoadsText((groupDeliveryPolicy.eligibleRoads || []).join(', '));
    setGrpEligibleZonesText((groupDeliveryPolicy.eligibleZones || []).join(', '));
  }, [groupDeliveryPolicy]);

  const loadAdminData = async () => {
    if (!firebaseUser) return;
    setAccessDeniedMsg(null);
    setLoadingPortal(true);
    try {
      const res = await authFetch('/api/v1/admin/portal');
      if (res.status === 403) {
        const err = await res.json().catch(() => ({}));
        setAccessDeniedMsg(err.error || ex.adminRequired);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        const docTypes: DocumentType[] = data.documentTypes || [];
        const loadedReqs: CategoryDocumentRequirement[] = data.documentRequirements || [];
        const loadedCats: Category[] = data.categories || [];
        setUsersList(data.users || []);
        setBusinesses(data.businesses || []);
        setCategories(loadedCats);
        setDocumentTypes(docTypes);
        setRequirements(loadedReqs);
        setProviderRegs(data.providerRegistrations || []);
        setListings(data.listings || []);
        setOrders(data.orders || []);
        setBookings(data.bookings || []);
        setDeliveries(data.deliveries || []);
        setDeliveryGroups(Array.isArray(data.deliveryGroups) ? data.deliveryGroups : []);
        setCommissions(data.commissions || []);
        setAuditLogs(data.auditLogs || []);

        if (Array.isArray(data.settings)) {
          const findSetting = (key: string) =>
            data.settings.find(
              (s: { settingKey?: string; settingValue?: Record<string, any> }) =>
                s.settingKey === key
            )?.settingValue;

          const pricingVal = findSetting('pricing_policy');
          if (pricingVal) {
            if (pricingVal.taxRatePercent !== undefined) setTaxRate(Number(pricingVal.taxRatePercent));
            if (pricingVal.defaultCommissionPercent !== undefined) {
              setDefaultCommissionPercent(Number(pricingVal.defaultCommissionPercent) || 0);
            }
            if (pricingVal.deliveryBaseFee !== undefined) setDeliveryBase(Number(pricingVal.deliveryBaseFee));
            if (pricingVal.deliveryPerKmRate !== undefined) setDeliveryPerKm(Number(pricingVal.deliveryPerKmRate));
            if (pricingVal.rideBaseFare !== undefined) setRideBase(Number(pricingVal.rideBaseFare));
            if (pricingVal.ridePerKmRate !== undefined) setRidePerKm(Number(pricingVal.ridePerKmRate));
            if (pricingVal.deliveryMatchRadiusKm !== undefined) {
              setMatchRadiusKm(Number(pricingVal.deliveryMatchRadiusKm) || 5);
            }
          }

          const govVal = findSetting('onboarding_governance');
          if (govVal) {
            if (govVal.minAccountAgeDays !== undefined) setMinAccountAgeDays(Number(govVal.minAccountAgeDays));
            if (govVal.qrExpiryMinutes !== undefined) setQrExpiryMinutes(Number(govVal.qrExpiryMinutes) || 10);
            if (Array.isArray(govVal.allowedVoucherRoles)) setAllowedVoucherRoles(govVal.allowedVoucherRoles);
            if (Array.isArray(govVal.exceptionalVoucherRoles)) setExceptionalVoucherRoles(govVal.exceptionalVoucherRoles);
            if (Array.isArray(govVal.allowedApproverRoles)) setAllowedApproverRoles(govVal.allowedApproverRoles);
            if (govVal.requirePeerQrAfterFirstProvider !== undefined) {
              setRequirePeerQrAfterFirstProvider(Boolean(govVal.requirePeerQrAfterFirstProvider));
            }
          }

          const groupVal = findSetting('group_delivery_policy');
          if (groupVal) {
            if (groupVal.enabled !== undefined) setGrpEnabled(Boolean(groupVal.enabled));
            if (groupVal.maxGroupingDistanceKm !== undefined) setGrpMaxDistKm(Number(groupVal.maxGroupingDistanceKm));
            if (groupVal.maxDetourRatio !== undefined) setGrpMaxDetourRatio(Number(groupVal.maxDetourRatio));
            if (groupVal.maxOrdersPerGroup !== undefined) setGrpMaxOrders(Number(groupVal.maxOrdersPerGroup));
            if (groupVal.maxWaitMinutes !== undefined) setGrpMaxWaitMin(Number(groupVal.maxWaitMinutes));
            if (groupVal.feeSharingRule) setGrpFeeRule(String(groupVal.feeSharingRule));
            if (groupVal.routeDiscountFactor !== undefined) setGrpDiscountFactor(Number(groupVal.routeDiscountFactor));
            if (groupVal.minSavingsPercent !== undefined) setGrpMinSavingsPct(Number(groupVal.minSavingsPercent));
            if (Array.isArray(groupVal.eligibleRoads)) setGrpEligibleRoadsText(groupVal.eligibleRoads.join(', '));
            if (Array.isArray(groupVal.eligibleZones)) setGrpEligibleZonesText(groupVal.eligibleZones.join(', '));
          }

          const commVal = findSetting('platform_commission_account');
          if (commVal) {
            setCommAcct((prev) => ({ ...prev, ...commVal }));
          }
        }

        const effectiveCatId =
          loadedCats.length && !loadedCats.some((c) => sameEntityId(c.id, reqCategoryId))
            ? loadedCats[0].id
            : reqCategoryId;
        if (!sameEntityId(effectiveCatId, reqCategoryId)) {
          setReqCategoryId(effectiveCatId);
        }

        const activeDocTypes = docTypes.filter((d) => d.status === 'ACTIVE');
        const mappedIdsForCat = new Set(
          loadedReqs.filter((r) => r.categoryId === effectiveCatId).map((r) => r.documentTypeId)
        );
        const currentSelectedIsValid =
          editingRequirementId !== null ||
          activeDocTypes.some((d) => d.id === reqDocumentTypeId && !mappedIdsForCat.has(d.id));
        if (activeDocTypes.length && !currentSelectedIsValid) {
          const firstUnmapped =
            activeDocTypes.find((d) => !mappedIdsForCat.has(d.id)) || null;
          if (firstUnmapped) {
            setReqDocumentTypeId(firstUnmapped.id);
            setReqMandatory(firstUnmapped.defaultMandatory);
            setReqDocNumber(firstUnmapped.defaultRequiresDocumentNumber);
          } else {
            setReqDocumentTypeId(0);
          }
        }
      }
      paymentApi
        .getConfig()
        .then((cfgRes) => {
          const cfg = cfgRes.data;
          if (Array.isArray(cfg?.banks)) setBanks(cfg.banks);
          if (cfg?.platformCommissionAccount) {
            setCommAcct((prev) => ({ ...prev, ...cfg.platformCommissionAccount }));
          }
        })
        .catch(() => {});
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingPortal(false);
    }
  };

  const loadTaxReport = async () => {
    if (!firebaseUser) return;
    setLoadingTax(true);
    try {
      const params = new URLSearchParams();
      if (taxFromDate) params.set('fromDate', taxFromDate);
      if (taxToDate) params.set('toDate', taxToDate);
      if (taxPaymentFilter !== 'ALL') params.set('paymentMethod', taxPaymentFilter);
      if (taxBusinessFilter !== 'ALL') params.set('businessId', taxBusinessFilter);
      const res = await authFetch(`/api/v1/admin/tax-report?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setTaxReport(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingTax(false);
    }
  };

  useEffect(() => {
    if (firebaseUser) loadAdminData();
  }, [firebaseUser]);

  useEffect(() => {
    if (firebaseUser && tab === 'TAX_REPORT') {
      loadTaxReport();
    }
  }, [firebaseUser, tab, taxFromDate, taxToDate, taxPaymentFilter, taxBusinessFilter]);

  const resetDocTypeForm = () => {
    setEditingDocTypeId(null);
    setDtName('');
    setDtNameAm('');
    setDtNameOm('');
    setDtCode('');
    setDtDescription('');
    setDtDefaultMandatory(true);
    setDtDefaultDocNumber(true);
    setDtStatus('ACTIVE');
  };

  const startEditDocType = (dt: DocumentType) => {
    setConfirmDeleteDocTypeId(null);
    setEditingDocTypeId(dt.id);
    setDtName(dt.documentName);
    setDtNameAm(dt.documentNameAm || '');
    setDtNameOm(dt.documentNameOm || '');
    setDtCode(dt.documentCode);
    setDtDescription(dt.description || '');
    setDtDefaultMandatory(dt.defaultMandatory);
    setDtDefaultDocNumber(dt.defaultRequiresDocumentNumber);
    setDtStatus(dt.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE');
    window.setTimeout(() => {
      docTypeFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 30);
  };

  const handleSaveDocumentType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dtName.trim()) {
      showFeedback('error', ex.docNameRequired);
      return;
    }
    setBusyKey('doc-type-save');
    try {
      const isEdit = editingDocTypeId !== null;
      const url = isEdit
        ? `/api/v1/admin/document-types/${editingDocTypeId}`
        : '/api/v1/admin/document-types';
      const res = await authFetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          documentName: dtName.trim(),
          documentCode: dtCode.trim() || undefined,
          documentNameAm: dtNameAm.trim() || dtName.trim(),
          documentNameOm: dtNameOm.trim() || dtName.trim(),
          description: dtDescription.trim(),
          defaultMandatory: dtDefaultMandatory,
          defaultRequiresDocumentNumber: dtDefaultDocNumber,
          ...(isEdit ? { status: dtStatus } : {}),
        }),
      });
      if (res.ok) {
        const saved: DocumentType = await res.json();
        const docLabel = getDocumentLabel(saved, language);
        showFeedback(
          'success',
          fmt(isEdit ? ex.docUpdated : ex.docRegistered, { name: docLabel })
        );
        if (!isEdit && saved.status === 'ACTIVE') {
          setReqDocumentTypeId(saved.id);
          setReqMandatory(saved.defaultMandatory);
          setReqDocNumber(saved.defaultRequiresDocumentNumber);
        }
        resetDocTypeForm();
        loadAdminData();
        onRefreshCatalog();
      } else {
        const err = await res.json().catch(() => ({}));
        showFeedback('error', err.error || err.message || ex.docSaveErr);
      }
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.docSaveNetErr));
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleDocTypeStatus = async (dt: DocumentType) => {
    setBusyKey(`doc-toggle-${dt.id}`);
    try {
      const nextStatus = dt.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const res = await authFetch(`/api/v1/admin/document-types/${dt.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          documentName: dt.documentName,
          documentCode: dt.documentCode,
          documentNameAm: dt.documentNameAm || dt.documentName,
          documentNameOm: dt.documentNameOm || dt.documentName,
          description: dt.description,
          defaultMandatory: dt.defaultMandatory,
          defaultRequiresDocumentNumber: dt.defaultRequiresDocumentNumber,
          status: nextStatus,
        }),
      });
      if (res.ok) {
        showFeedback(
          'success',
          fmt(ex.docMarked, {
            name: getDocumentLabel(dt, language),
            status: translateStatus(nextStatus, language),
          })
        );
        loadAdminData();
        onRefreshCatalog();
      } else {
        const err = await res.json().catch(() => ({}));
        showFeedback('error', err.error || err.message || ex.docStatusErr);
      }
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.docStatusNetErr));
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteDocType = async (dt: DocumentType, force = false) => {
    setBusyKey(`doc-del-${dt.id}`);
    setConfirmDeleteDocTypeId(null);
    try {
      await adminApi.deleteDocumentType(dt.id, force);
      const docLabel = getDocumentLabel(dt, language);
      showFeedback(
        'success',
        fmt(force ? ex.docUnmappedDeleted : ex.docDeleted, { name: docLabel })
      );
      if (editingDocTypeId === dt.id) resetDocTypeForm();
      loadAdminData();
      onRefreshCatalog();
    } catch (err: any) {
      const msg = extractAxiosError(err, ex.docDeleteErr);
      const isMappedBlock = /mapped to \d+ service/i.test(msg);
      showFeedback(
        'error',
        msg,
        isMappedBlock
          ? {
              actionLabel: ex.unmapAllDeleteBtn,
              onAction: () => handleDeleteDocType(dt, true),
            }
          : undefined
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleSelectDocTypeForMapping = (docTypeId: number) => {
    setEditingRequirementId(null);
    setReqDocumentTypeId(docTypeId);
    const chosen = documentTypes.find((d) => d.id === docTypeId);
    if (chosen) {
      setReqMandatory(chosen.defaultMandatory);
      setReqDocNumber(chosen.defaultRequiresDocumentNumber);
    }
  };

  const handleChangeReqCategory = (nextCatId: number) => {
    setEditingRequirementId(null);
    setReqCategoryId(nextCatId);
    setReqDescription('');
    const mappedIds = new Set(
      requirements.filter((r) => r.categoryId === nextCatId).map((r) => r.documentTypeId)
    );
    const firstUnmapped = documentTypes.find(
      (d) => d.status === 'ACTIVE' && !mappedIds.has(d.id)
    );
    if (firstUnmapped) {
      setReqDocumentTypeId(firstUnmapped.id);
      setReqMandatory(firstUnmapped.defaultMandatory);
      setReqDocNumber(firstUnmapped.defaultRequiresDocumentNumber);
    } else {
      setReqDocumentTypeId(0);
    }
  };

  const resetRequirementForm = () => {
    setEditingRequirementId(null);
    setReqDescription('');
    const mappedIds = new Set(
      requirements.filter((r) => r.categoryId === reqCategoryId).map((r) => r.documentTypeId)
    );
    const firstUnmapped = documentTypes.find(
      (d) => d.status === 'ACTIVE' && !mappedIds.has(d.id)
    );
    if (firstUnmapped) {
      setReqDocumentTypeId(firstUnmapped.id);
      setReqMandatory(firstUnmapped.defaultMandatory);
      setReqDocNumber(firstUnmapped.defaultRequiresDocumentNumber);
    } else {
      setReqDocumentTypeId(0);
    }
  };

  const startEditRequirement = (req: CategoryDocumentRequirement) => {
    setConfirmDeleteReqId(null);
    setEditingRequirementId(req.id);
    setReqCategoryId(req.categoryId);
    if (req.documentTypeId) setReqDocumentTypeId(req.documentTypeId);
    setReqDescription(req.description || '');
    setReqMandatory(req.isMandatory);
    setReqDocNumber(req.requiresDocumentNumber);
    window.setTimeout(() => {
      reqFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 30);
  };

  const handleSaveRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingRequirementId !== null) {
      setBusyKey('req-add');
      try {
        await adminApi.updateRequirement(editingRequirementId, {
          description: reqDescription,
          isMandatory: reqMandatory,
          requiresDocumentNumber: reqDocNumber,
        });
        showFeedback('success', ex.reqUpdated);
        resetRequirementForm();
        loadAdminData();
        onRefreshCatalog();
      } catch (err: any) {
        showFeedback('error', extractAxiosError(err, ex.reqUpdateErr));
      } finally {
        setBusyKey(null);
      }
      return;
    }

    if (!reqDocumentTypeId) {
      showFeedback('error', ex.selectActiveDocFirst);
      return;
    }
    setBusyKey('req-add');
    try {
      const chosenDoc = documentTypes.find((d) => d.id === reqDocumentTypeId);
      const res = await authFetch('/api/v1/admin/requirements', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: reqCategoryId,
          documentTypeId: reqDocumentTypeId,
          description: reqDescription,
          isMandatory: reqMandatory,
          requiresDocumentNumber: reqDocNumber,
        }),
      });
      if (res.ok) {
        showFeedback(
          'success',
          fmt(ex.reqMapped, {
            name: chosenDoc ? getDocumentLabel(chosenDoc, language) : ex.registeredDocTypeLabel,
          })
        );
        resetRequirementForm();
        loadAdminData();
        onRefreshCatalog();
      } else {
        const err = await res.json().catch(() => ({}));
        showFeedback('error', err.error || err.message || ex.reqMapErr);
      }
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.reqMapNetErr));
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteRequirement = async (id: number) => {
    setBusyKey(`req-del-${id}`);
    setConfirmDeleteReqId(null);
    try {
      await adminApi.deleteRequirement(id);
      if (editingRequirementId === id) resetRequirementForm();
      showFeedback('success', ex.reqRemoved);
      loadAdminData();
      onRefreshCatalog();
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.reqRemoveErr));
    } finally {
      setBusyKey(null);
    }
  };

  const handleVerifyProvider = async (
    regId: number,
    status: 'VERIFIED' | 'REJECTED' | 'REVOKED'
  ) => {
    setBusyKey(`kyc-${regId}-${status}`);
    try {
      const res = await authFetch(`/api/v1/admin/providers/${regId}/verify`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          reviewNotes: reviewNoteInput[regId] || undefined,
        }),
      });
      if (res.ok) {
        showFeedback(
          'success',
          status === 'REVOKED'
            ? ex.providerRevokedMsg
            : fmt(ex.providerKycMarked, { status: translateStatus(status, language) })
        );
        await refreshProfile();
        loadAdminData();
        onRefreshCatalog();
      } else {
        const err = await res.json().catch(() => ({}));
        showFeedback('error', err.error || err.message || ex.providerVerifyErr);
      }
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.providerVerifyNetErr));
    } finally {
      setBusyKey(null);
    }
  };

  const handleVerifyBusiness = async (
    id: number,
    verificationStatus: 'APPROVED' | 'REJECTED' | 'REVOKED'
  ) => {
    setBusyKey(`biz-${id}-${verificationStatus}`);
    try {
      const res = await authFetch(`/api/v1/admin/businesses/${id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ verificationStatus }),
      });
      if (res.ok) {
        showFeedback(
          'success',
          verificationStatus === 'REVOKED'
            ? ex.bizRevokedMsg
            : fmt(ex.bizVerifyMarked, { status: translateStatus(verificationStatus, language) })
        );
        loadAdminData();
        onRefreshCatalog();
      } else {
        const err = await res.json().catch(() => ({}));
        showFeedback('error', err.error || err.message || ex.bizVerifyErr);
      }
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.bizVerifyNetErr));
    } finally {
      setBusyKey(null);
    }
  };

  const resetCategoryForm = () => {
    setEditingCategoryId(null);
    setCatName('');
    setCatNameAm('');
    setCatNameOm('');
    setCatDescription('');
    setCatType('SERVICE');
    setCatDefaultListingType('SERVICE');
    setCatCommission('10');
    setCatMinPrice('100');
    setCatRequiresVerification(true);
    setCatDisplayOrder(String(categories.length + 1));
    setCatStatus('ACTIVE');
  };

  const startEditCategory = (c: Category) => {
    setConfirmDeleteCategoryId(null);
    setEditingCategoryId(c.id);
    setCatName(c.name);
    setCatNameAm(c.nameAm || '');
    setCatNameOm(c.nameOm || '');
    setCatDescription(c.description || '');
    setCatType(c.categoryType || 'SERVICE');
    setCatDefaultListingType(c.defaultListingType || 'SERVICE');
    setCatCommission(String(c.commissionRate));
    setCatMinPrice(String(c.minPriceEtb));
    setCatRequiresVerification(c.requiresVerification);
    setCatDisplayOrder(String(c.displayOrder || 1));
    setCatStatus(c.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE');
    window.setTimeout(() => {
      categoryFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 30);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      showFeedback('error', ex.serviceNameRequired);
      return;
    }
    const parsedComm = Number(catCommission);
    const parsedMin = Number(catMinPrice);
    const parsedOrder = Number(catDisplayOrder);
    if (!Number.isFinite(parsedComm) || parsedComm < 0 || parsedComm > 50) {
      showFeedback('error', ex.catCommissionRange);
      return;
    }
    if (!Number.isFinite(parsedMin) || parsedMin < 0) {
      showFeedback('error', ex.catMinPriceErr);
      return;
    }
    setBusyKey('cat-save');
    try {
      const isEdit = editingCategoryId !== null;
      const url = isEdit
        ? `/api/v1/admin/categories/${editingCategoryId}`
        : '/api/v1/admin/categories';
      const res = await authFetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: catName.trim(),
          nameAm: catNameAm.trim() || catName.trim(),
          nameOm: catNameOm.trim() || catName.trim(),
          description: catDescription.trim(),
          categoryType: catType.trim() || 'SERVICE',
          defaultListingType: catDefaultListingType,
          commissionRate: parsedComm,
          minPriceEtb: parsedMin,
          requiresVerification: catRequiresVerification,
          displayOrder: Number.isFinite(parsedOrder) && parsedOrder >= 1 ? Math.round(parsedOrder) : 1,
          ...(isEdit ? { status: catStatus } : {}),
        }),
      });
      if (res.ok) {
        const displayName =
          language === 'am'
            ? catNameAm.trim() || catName.trim()
            : language === 'om'
              ? catNameOm.trim() || catName.trim()
              : catName.trim();
        showFeedback(
          'success',
          fmt(isEdit ? ex.serviceUpdated : ex.serviceRegistered, { name: displayName })
        );
        resetCategoryForm();
        loadAdminData();
        onRefreshCatalog();
      } else {
        const err = await res.json().catch(() => ({}));
        showFeedback('error', err.error || err.message || ex.serviceSaveErr);
      }
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.serviceSaveNetErr));
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleCategoryStatus = async (c: Category, forcedNextStatus?: 'ACTIVE' | 'INACTIVE') => {
    setBusyKey(`cat-toggle-${c.id}`);
    try {
      const nextStatus = forcedNextStatus || (c.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
      const res = await authFetch(`/api/v1/admin/categories/${c.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        showFeedback(
          'success',
          fmt(ex.serviceMarked, {
            name: getCategoryLabel(c, language),
            status: translateStatus(nextStatus, language),
          })
        );
        loadAdminData();
        onRefreshCatalog();
      } else {
        const err = await res.json().catch(() => ({}));
        showFeedback('error', err.error || err.message || ex.serviceStatusErr);
      }
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.serviceStatusNetErr));
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteCategory = async (c: Category) => {
    setBusyKey(`cat-del-${c.id}`);
    setConfirmDeleteCategoryId(null);
    try {
      await adminApi.deleteCategory(c.id);
      showFeedback('success', fmt(ex.serviceDeleted, { name: getCategoryLabel(c, language) }));
      if (editingCategoryId === c.id) resetCategoryForm();
      loadAdminData();
      onRefreshCatalog();
    } catch (err: any) {
      const msg = extractAxiosError(err, ex.serviceDeleteErr);
      const isReferenced = /referenced by/i.test(msg);
      showFeedback(
        'error',
        msg,
        isReferenced && c.status === 'ACTIVE'
          ? {
              actionLabel: fmt(ex.setInactiveAction, { name: getCategoryLabel(c, language) }),
              onAction: () => handleToggleCategoryStatus(c, 'INACTIVE'),
            }
          : undefined
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeTax = Number.isFinite(Number(taxRate)) ? Math.max(0, Number(taxRate)) : 15;
    const rawComm = Number(defaultCommissionPercent);
    if (!Number.isFinite(rawComm) || rawComm < 0 || rawComm > 50) {
      showFeedback('error', ex.policyCommissionRange);
      return;
    }
    setBusyKey('policy-save');
    try {
      const res = await authFetch('/api/v1/admin/pricing-policy', {
        method: 'PUT',
        body: JSON.stringify({
          currency: 'ETB',
          taxRatePercent: safeTax,
          defaultCommissionPercent: rawComm,
          applyCommissionToAllCategories,
          deliveryBaseFee: Number.isFinite(Number(deliveryBase)) ? Math.max(0, Number(deliveryBase)) : 80,
          deliveryPerKmRate: Number.isFinite(Number(deliveryPerKm)) ? Math.max(0, Number(deliveryPerKm)) : 25,
          expressMultiplier: 1.4,
          rideBaseFare: Number.isFinite(Number(rideBase)) ? Math.max(0, Number(rideBase)) : 100,
          ridePerKmRate: Number.isFinite(Number(ridePerKm)) ? Math.max(0, Number(ridePerKm)) : 35,
          deliveryMatchRadiusKm: Number.isFinite(Number(matchRadiusKm)) ? Math.max(1, Number(matchRadiusKm)) : 5,
        }),
      });
      if (res.ok) {
        showFeedback(
          'success',
          applyCommissionToAllCategories
            ? fmt(ex.policyUpdatedAll, { rate: rawComm })
            : ex.policyUpdated
        );
        setApplyCommissionToAllCategories(false);
        onRefreshCatalog();
        loadAdminData();
      } else {
        const err = await res.json().catch(() => ({}));
        showFeedback('error', err.error || err.message || ex.policyUpdateErr);
      }
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.policyUpdateNetErr));
    } finally {
      setBusyKey(null);
    }
  };

  const toggleRoleInList = (list: string[], setList: (next: string[]) => void, role: string) => {
    if (list.includes(role)) {
      setList(list.filter((r) => r !== role));
    } else {
      setList([...list, role]);
    }
  };

  const handleSaveGovernance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('gov-save');
    try {
      const safeAge = Number.isFinite(Number(minAccountAgeDays))
        ? Math.max(0, Math.min(365, Math.round(Number(minAccountAgeDays))))
        : 30;
      const safeQrMin = Number.isFinite(Number(qrExpiryMinutes))
        ? Math.max(1, Math.min(60, Math.round(Number(qrExpiryMinutes))))
        : 10;
      const res = await authFetch('/api/v1/admin/onboarding-governance', {
        method: 'PUT',
        body: JSON.stringify({
          minAccountAgeDays: safeAge,
          qrExpiryMinutes: safeQrMin,
          allowedVoucherRoles,
          exceptionalVoucherRoles,
          allowedApproverRoles,
          requirePeerQrAfterFirstProvider,
        }),
      });
      if (res.ok) {
        showFeedback('success', ex.govSaved);
        onRefreshCatalog();
        loadAdminData();
      } else {
        const err = await res.json().catch(() => ({}));
        showFeedback('error', err.error || err.message || ex.govSaveErr);
      }
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.govSaveNetErr));
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveCommissionAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commAcct.accountNumber.trim()) {
      showFeedback('error', ex.commAcctRequired);
      return;
    }
    setSavingCommAcct(true);
    try {
      const matchedBank = banks.find((b) => b.code === commAcct.bankCode);
      const res = await adminApi.updateCommissionAccount({
        ...commAcct,
        bankName: matchedBank?.name || commAcct.bankName,
      });
      const updatedCfg = res.data?.settingValue ?? res.data;
      if (updatedCfg && typeof updatedCfg === 'object' && 'accountNumber' in updatedCfg) {
        setCommAcct((prev) => ({ ...prev, ...updatedCfg }));
      }
      showFeedback('success', ex.commAcctSaved);
      loadAdminData();
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.commAcctErr));
    } finally {
      setSavingCommAcct(false);
    }
  };

  const handleSaveGroupDeliveryPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('group-policy-save');
    try {
      const parseCommaList = (raw: string) =>
        raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      await adminApi.updateGroupDeliveryPolicy({
        enabled: grpEnabled,
        maxGroupingDistanceKm: Number.isFinite(Number(grpMaxDistKm)) ? Number(grpMaxDistKm) : 3.5,
        maxDetourRatio: Number.isFinite(Number(grpMaxDetourRatio)) ? Number(grpMaxDetourRatio) : 1.35,
        maxOrdersPerGroup: Number.isFinite(Number(grpMaxOrders)) ? Number(grpMaxOrders) : 5,
        maxWaitMinutes: Number.isFinite(Number(grpMaxWaitMin)) ? Number(grpMaxWaitMin) : 12,
        feeSharingRule: grpFeeRule,
        routeDiscountFactor: Number.isFinite(Number(grpDiscountFactor)) ? Number(grpDiscountFactor) : 0.72,
        minSavingsPercent: Number.isFinite(Number(grpMinSavingsPct)) ? Number(grpMinSavingsPct) : 10,
        eligibleRoads: parseCommaList(grpEligibleRoadsText),
        eligibleZones: parseCommaList(grpEligibleZonesText),
      });
      showFeedback('success', ex.groupPolicySaved);
      onRefreshCatalog();
      loadAdminData();
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.groupPolicyErr));
    } finally {
      setBusyKey(null);
    }
  };

  const handleForceDispatchGroup = async (groupId: number, groupCode: string) => {
    setBusyKey(`grp-dispatch-${groupId}`);
    try {
      await adminApi.forceDispatchDeliveryGroup(groupId);
      showFeedback('success', fmt(ex.groupDispatched, { code: groupCode }));
      loadAdminData();
    } catch (err: any) {
      showFeedback('error', extractAxiosError(err, ex.groupDispatchErr));
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleUserStatus = async (u: DbUserRecord) => {
    setBusyKey(`user-status-${u.id}`);
    try {
      const next = u.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
      const res = await authFetch(`/api/v1/admin/users/${u.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ accountStatus: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify(
          fmt(ex.userStatusMarked, { email: u.email, status: translateStatus(next, language) }),
          'success'
        );
        loadAdminData();
      } else {
        onNotify(data.error || ex.userStatusErr, 'error');
      }
    } catch {
      onNotify(ex.userStatusNetErr, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleAdminRole = async (u: DbUserRecord) => {
    setBusyKey(`user-admin-${u.id}`);
    try {
      const nextAdmin = !u.isAdmin;
      const res = await authFetch(`/api/v1/admin/users/${u.id}/admin-role`, {
        method: 'POST',
        body: JSON.stringify({ isAdmin: nextAdmin }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify(
          fmt(nextAdmin ? ex.adminGranted : ex.adminRevoked, { email: u.email }),
          'success'
        );
        await refreshProfile();
        loadAdminData();
      } else {
        onNotify(data.error || ex.adminRoleErr, 'error');
      }
    } catch {
      onNotify(ex.adminRoleNetErr, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleEarlyVouch = async (u: DbUserRecord) => {
    setBusyKey(`user-vouch-${u.id}`);
    try {
      const next = !u.canVouchEarly;
      const res = await authFetch(`/api/v1/admin/users/${u.id}/vouch-early`, {
        method: 'POST',
        body: JSON.stringify({ canVouchEarly: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify(
          fmt(next ? ex.vouchEarlyGranted : ex.vouchEarlyRevoked, { email: u.email }),
          'success'
        );
        await refreshProfile();
        loadAdminData();
      } else {
        onNotify(data.error || ex.vouchEarlyErr, 'error');
      }
    } catch {
      onNotify(ex.vouchEarlyNetErr, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleSpecificRole = async (u: DbUserRecord, role: string) => {
    setBusyKey(`user-role-${u.id}-${role}`);
    try {
      const current = new Set(u.roles || ['CUSTOMER']);
      if (current.has(role)) current.delete(role);
      else current.add(role);
      const res = await authFetch(`/api/v1/admin/users/${u.id}/roles`, {
        method: 'POST',
        body: JSON.stringify({ roles: Array.from(current) }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify(
          fmt(ex.rolesUpdated, {
            email: u.email,
            roles: ((data.roles || []) as string[]).map((r) => translateRole(r, language)).join(', '),
          }),
          'success'
        );
        await refreshProfile();
        loadAdminData();
      } else {
        onNotify(data.error || ex.rolesUpdateErr, 'error');
      }
    } catch {
      onNotify(ex.rolesUpdateNetErr, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleResolveConflict = async (
    id: number,
    resolution: 'REFUND_SENDER' | 'RELEASE_DRIVER' | 'SPLIT_SETTLEMENT' | 'REASSIGN_DRIVER'
  ) => {
    setBusyKey(`conflict-${id}-${resolution}`);
    try {
      const note = (conflictNotes[id] || '').trim();
      const res = await authFetch(`/api/v1/admin/deliveries/${id}/resolve-conflict`, {
        method: 'POST',
        body: JSON.stringify({ resolution, note: note || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        onNotify(
          fmt(ex.conflictResolved, { resolution: translateStatus(resolution, language) }),
          'success'
        );
        loadAdminData();
        if (tab === 'TAX_REPORT') loadTaxReport();
      } else {
        onNotify(data.error || ex.conflictResolveErr, 'error');
      }
    } catch {
      onNotify(ex.conflictResolveNetErr, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleExportTaxCsv = () => {
    if (!taxReport) return;
    const headers = [
      'FiscalReceiptNo',
      'TaxPeriod',
      'TransactionRef',
      'SourceType',
      'BusinessName',
      'TIN',
      'PaymentMethod',
      'TaxableAmountETB',
      'VAT_15_Percent_ETB',
      'WithholdingTax_2_Percent_ETB',
      'TotalTaxDueETB',
      'PlatformCommissionETB',
      'CreatedAt',
    ];
    const rows = taxReport.ledger.map((row) => [
      row.fiscalReceiptNumber || '',
      row.taxPeriod || '',
      row.transactionRef,
      row.transactionType,
      `"${(row.businessName || '').replace(/"/g, '""')}"`,
      row.tinNumber || '',
      row.paymentMethod,
      row.taxableAmount,
      row.vatAmount,
      row.withholdingTaxAmount,
      Number((row.vatAmount + row.withholdingTaxAmount).toFixed(2)),
      row.commissionAmount,
      row.createdAt,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nearestyou-mor-tax-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPlatformCommission = commissions.reduce((s, c) => s + Number(c.commissionAmount), 0);
  const totalGrossVolume = commissions.reduce((s, c) => s + Number(c.grossAmount), 0);
  const adminUsers = usersList.filter((u) => u.isAdmin || u.roles.includes('ADMIN'));
  const selectedCategoryReqs = requirements.filter((r) => r.categoryId === reqCategoryId);
  const disputedDeliveries = deliveries.filter(
    (d) => d.status === 'DISPUTED' || d.escrowStatus === 'FROZEN_DISPUTE'
  );

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#172B3A]">
          {language === 'am' ? 'መግባት ያስፈልጋል' : language === 'om' ? 'Seenuun Barbaachisa' : 'Authentication Required'}
        </h1>
        <p className="text-sm text-[#172B3A]/70">
          {language === 'am'
            ? 'ይህን ኮንሶል ለመጠቀም በተፈቀደ የፕላትፎርም መለያ ይግቡ።'
            : language === 'om'
              ? 'Konsoolii kana fayyadamuuf herrega hayyamameen seenaa.'
              : 'Sign in with an authorized platform account to access this console.'}
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('signin')}
          className="mt-4 min-h-[44px] rounded-lg bg-[#176B52] px-6 py-3 text-sm font-semibold text-white hover:bg-[#125641]"
        >
          {TRANSLATIONS[language].nav.signIn}
        </button>
      </div>
    );
  }

  if (accessDeniedMsg) {
    return (
      <div className="mx-auto max-w-xl px-4 sm:px-6 py-20 text-center space-y-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
          <p className="font-display text-lg font-bold">
            {language === 'am' ? 'የተገደበ መዳረሻ' : language === 'om' ? 'Hayyama Daangeffame' : 'Restricted Access'}
          </p>
          <p className="mt-2 text-xs">{accessDeniedMsg}</p>
          <p className="mt-2 text-xs">
            {language === 'am' ? 'የገቡበት መለያ:' : language === 'om' ? 'Herrega seentan:' : 'Signed in as:'}{' '}
            <strong>{firebaseUser.email}</strong>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 sm:space-y-8 px-3.5 sm:px-6 py-5 sm:py-8">
      {/* Header & Tabs */}
      <div className="flex flex-col gap-4 border-b border-[#172B3A]/10 pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#172B3A]">{t.title}</h1>
            <p className="mt-1 text-sm text-[#172B3A]/70">{t.subtitle}</p>
          </div>
          <button
            type="button"
            disabled={loadingPortal}
            onClick={loadAdminData}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[#172B3A]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingPortal ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{loadingPortal ? tc.loading : tc.refresh}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-[#172B3A]/10 bg-white p-1">
          {[
            { id: 'REQUIREMENTS', label: `${t.tabRequirements} (${requirements.length})` },
            { id: 'PROVIDER_KYC', label: `${t.tabProviderKyc} (${providerRegs.length})` },
            { id: 'VERIFICATION', label: t.tabBusinessesUsers },
            { id: 'CATEGORIES', label: `${t.tabCategories} (${categories.length})` },
            { id: 'POLICY', label: t.tabPolicy },
            { id: 'TAX_REPORT', label: t.tabTaxReport },
            { id: 'AUDIT', label: `${t.tabAudit} (${auditLogs.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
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

      {loadingPortal && usersList.length === 0 && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#172B3A]/10 bg-white px-4 py-3 text-xs text-[#172B3A]/75">
          <Loader2 className="h-4 w-4 animate-spin text-[#176B52]" />
          <span>{tc.loadingWorkspace}</span>
        </div>
      )}

      {adminFeedback && (
        <div
          ref={feedbackRef}
          role="status"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-sm ${
            adminFeedback.kind === 'success'
              ? 'border-[#176B52]/30 bg-emerald-50 text-[#125641]'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {adminFeedback.kind === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#176B52]" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span className="break-words">{adminFeedback.message}</span>
          </div>
          <div className="flex items-center gap-2">
            {adminFeedback.actionLabel && adminFeedback.onAction && (
              <button
                type="button"
                onClick={() => {
                  const fn = adminFeedback.onAction;
                  setAdminFeedback(null);
                  fn?.();
                }}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white transition-colors ${
                  adminFeedback.kind === 'success'
                    ? 'bg-[#176B52] hover:bg-[#125641]'
                    : 'bg-red-700 hover:bg-red-800'
                }`}
              >
                {adminFeedback.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => setAdminFeedback(null)}
              aria-label={t.dismissMessageAria}
              className="rounded-md p-1 opacity-70 hover:bg-black/5 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Active Admin Account Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#176B52]/25 bg-white px-3.5 sm:px-5 py-3.5 text-xs">
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          <KeyRound className="h-4 w-4 shrink-0 text-[#176B52]" />
          <span className="font-semibold text-[#172B3A] break-all">
            {t.activeAdminLabel} {dbUser?.email || firebaseUser.email}
          </span>
          <span className="hidden sm:inline text-[#172B3A]/40">·</span>
          <span className="font-semibold text-[#176B52] break-all">
            {t.configuredAdminsLabel} ({adminUsers.length}):{' '}
            {adminUsers.map((a) => a.email).join(', ') || dbUser?.email || firebaseUser.email}
          </span>
        </div>
        {disputedDeliveries.length > 0 && (
          <button
            type="button"
            onClick={() => setTab('TAX_REPORT')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-red-50 px-3 py-1 font-semibold text-red-700"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {disputedDeliveries.length} {t.frozenDisputesSuffix}
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-[#172B3A]/10 bg-white p-5">
          <p className="text-xs text-[#172B3A]/60">
            {language === 'am' ? 'የተመዘገቡ ተጠቃሚዎች' : language === 'om' ? 'Fayyadamtoota Galmaaʼan' : 'Registered Users'}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{usersList.length}</p>
        </div>
        <div className="rounded-xl border border-[#172B3A]/10 bg-white p-5">
          <p className="text-xs text-[#172B3A]/60">
            {language === 'am' ? 'የተረጋገጡ አቅራቢዎች (KYC)' : language === 'om' ? 'Dhiyeessitoota Mirkanaaʼan (KYC)' : 'Provider KYC Verified'}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {providerRegs.filter((p) => p.status === 'VERIFIED').length} / {providerRegs.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#172B3A]/10 bg-white p-5">
          <p className="text-xs text-[#172B3A]/60">
            {language === 'am' ? 'የተፈቀዱ ንግዶች' : language === 'om' ? 'Daldalawwan Hayyamaman' : 'Approved Businesses'}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {businesses.filter((b) => b.verificationStatus === 'APPROVED').length} /{' '}
            {businesses.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#172B3A]/10 bg-white p-5">
          <p className="text-xs text-[#172B3A]/60">
            {language === 'am' ? 'ትዕዛዞች · ቦታ ማስያዝ · ጉዞዎች' : language === 'om' ? 'Ajaja · Beellama · Geejjiba' : 'Orders · Bookings · Rides'}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {orders.length} · {bookings.length} · {deliveries.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#172B3A]/10 bg-white p-5">
          <p className="text-xs text-[#172B3A]/60">
            {language === 'am' ? 'የመድረክ ኮሚሽን / GMV' : language === 'om' ? 'Koomishinii / GMV' : 'Platform Commission / GMV'}
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#176B52]">
            {formatEtb(totalPlatformCommission)}
          </p>
          <p className="font-mono text-[11px] tabular-nums text-[#172B3A]/55">
            GMV: {formatEtb(totalGrossVolume)} · {listings.length}
          </p>
        </div>
      </div>

      {/* TAB 1: Two-Step Document Type Registry & Service Mapping */}
      {tab === 'REQUIREMENTS' && (
        <div className="space-y-8">
          {/* Workflow Stepper Strip */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#176B52]/20 bg-emerald-50/40 px-5 py-3.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#176B52]">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#176B52] text-[11px] text-white">
                1
              </span>
              {t.step1Title} ({documentTypes.length})
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[#172B3A]/40" />
            <span className="inline-flex items-center gap-1.5 font-bold text-[#172B3A]">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#172B3A] text-[11px] text-white">
                2
              </span>
              {t.step2Title} ({requirements.length})
            </span>
          </div>

          {/* STEP 1: Document Type Master Registry */}
          <div className="grid gap-8 lg:grid-cols-12">
            <form
              ref={docTypeFormRef}
              onSubmit={handleSaveDocumentType}
              className={`space-y-4 rounded-2xl border p-4 sm:p-6 lg:col-span-5 transition-colors ${
                editingDocTypeId !== null
                  ? 'border-[#176B52] bg-emerald-50/15 ring-2 ring-[#176B52]/20'
                  : 'border-[#172B3A]/10 bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2 border-b border-[#172B3A]/10 pb-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[#172B3A]">
                    <Plus className="h-4 w-4 text-[#176B52]" />
                    {editingDocTypeId ? t.updateDocBtn : t.step1Title}
                  </h2>
                  <p className="mt-1 text-xs text-[#172B3A]/65">
                    {language === 'am'
                      ? 'ከአገልግሎቶች ጋር ከማገናኘትዎ በፊት እንደገና ጥቅም ላይ የሚውሉ የKYC/ፈቃድ ሰነድ አይነቶችን (EN፣ አማርኛ፣ Afaan Oromoo) ይመዝግቡ።'
                      : language === 'om'
                        ? 'Tajaajilootaan walqabsiisuu keessan dura gosoota sanada KYC/hayyamaa (EN, አማርኛ, Afaan Oromoo) galmeessaa.'
                        : 'Define reusable KYC/license document types first (EN, አማርኛ, Afaan Oromoo) before mapping them to services.'}
                  </p>
                </div>
                {editingDocTypeId && (
                  <button
                    type="button"
                    onClick={resetDocTypeForm}
                    className="rounded-md border border-[#172B3A]/15 px-2.5 py-1 text-[11px] font-semibold text-[#172B3A]/75 hover:bg-[#F4F6F5]"
                  >
                    {t.cancelEditBtn}
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {ex.docNameEnLabel}
                  </label>
                  <input
                    required
                    type="text"
                    value={dtName}
                    onChange={(e) => setDtName(e.target.value)}
                    placeholder={ex.docNameEnPlaceholder}
                    className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {ex.docCodeLabel}
                  </label>
                  <input
                    type="text"
                    value={dtCode}
                    onChange={(e) => setDtCode(e.target.value.toUpperCase())}
                    placeholder={ex.docCodePlaceholder}
                    className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {ex.docNameAmLabel}
                  </label>
                  <input
                    type="text"
                    value={dtNameAm}
                    onChange={(e) => setDtNameAm(e.target.value)}
                    placeholder="የንግድ ፈቃድ"
                    className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {ex.docNameOmLabel}
                  </label>
                  <input
                    type="text"
                    value={dtNameOm}
                    onChange={(e) => setDtNameOm(e.target.value)}
                    placeholder="Hayyama Daldalaa"
                    className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.defaultGuidanceLabel}
                </label>
                <textarea
                  rows={2}
                  value={dtDescription}
                  onChange={(e) => setDtDescription(e.target.value)}
                  placeholder={ex.defaultGuidancePlaceholder}
                  className="mt-1 w-full rounded-lg border border-[#172B3A]/15 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                  <input
                    type="checkbox"
                    checked={dtDefaultMandatory}
                    onChange={(e) => setDtDefaultMandatory(e.target.checked)}
                    className="h-4 w-4 accent-[#176B52]"
                  />
                  {ex.defaultMandatory}
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                  <input
                    type="checkbox"
                    checked={dtDefaultDocNumber}
                    onChange={(e) => setDtDefaultDocNumber(e.target.checked)}
                    className="h-4 w-4 accent-[#176B52]"
                  />
                  {ex.defaultRequireDocNum}
                </label>
              </div>

              {editingDocTypeId && (
                <div>
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {ex.statusLabel}
                  </label>
                  <select
                    value={dtStatus}
                    onChange={(e) => setDtStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                    className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-semibold"
                  >
                    <option value="ACTIVE">{ex.activeOptionMapping}</option>
                    <option value="INACTIVE">{tc.inactive}</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={busyKey === 'doc-type-save'}
                className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#172B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#176B52] disabled:opacity-60"
              >
                {busyKey === 'doc-type-save' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {busyKey === 'doc-type-save'
                  ? tc.saving
                  : editingDocTypeId
                    ? t.updateDocBtn
                    : t.registerDocBtn}
              </button>
            </form>

            <div className="rounded-2xl border border-[#172B3A]/10 bg-white p-4 sm:p-6 space-y-4 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#172B3A]/10 pb-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#172B3A]">
                    {ex.docCatalogTitle}
                  </h2>
                  <p className="text-xs text-[#172B3A]/60">{ex.docCatalogSubtitle}</p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#176B52]">
                  {fmt(ex.activeSlashTotal, {
                    active: documentTypes.filter((d) => d.status === 'ACTIVE').length,
                    total: documentTypes.length,
                  })}
                </span>
              </div>

              {documentTypes.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#172B3A]/60">{ex.noDocTypes}</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {documentTypes.map((dt) => {
                    const mappedServicesCount = requirements.filter(
                      (r) => r.documentTypeId === dt.id || r.documentCode === dt.documentCode
                    ).length;
                    const isActive = dt.status === 'ACTIVE';
                    return (
                      <div
                        key={dt.id}
                        className={`flex flex-col justify-between gap-3 rounded-xl border p-4 text-xs transition-colors ${
                          editingDocTypeId === dt.id
                            ? 'border-[#176B52] bg-emerald-50/40 ring-1 ring-[#176B52]/30'
                            : isActive
                              ? 'border-[#172B3A]/10 bg-[#F4F6F5]/50'
                              : 'border-amber-200 bg-amber-50/40 opacity-80'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-[#172B3A]">
                              {getDocumentLabel(dt, language)}
                            </p>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                isActive
                                  ? 'bg-emerald-100 text-[#176B52]'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {translateStatus(dt.status, language)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#172B3A]/65">
                            EN: {dt.documentName} · AM: {dt.documentNameAm || dt.documentName} · OM:{' '}
                            {dt.documentNameOm || dt.documentName}
                          </p>
                          <p className="font-mono text-[10px] text-[#172B3A]/55">
                            {dt.documentCode} · {mappedServicesCount} {ex.servicesMappedSuffix}
                          </p>
                          <p className="text-[11px] text-[#172B3A]/70 line-clamp-2">
                            {dt.description}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#172B3A]/10 pt-2">
                          <button
                            type="button"
                            disabled={!isActive}
                            onClick={() => handleSelectDocTypeForMapping(dt.id)}
                            className="rounded border border-[#176B52]/30 bg-white px-2 py-1 text-[11px] font-semibold text-[#176B52] hover:bg-emerald-50 disabled:opacity-40"
                          >
                            {ex.selectToMap}
                          </button>
                          <div className="flex items-center gap-1">
                            {confirmDeleteDocTypeId === dt.id ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busyKey === `doc-del-${dt.id}`}
                                  onClick={() => handleDeleteDocType(dt)}
                                  className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                >
                                  {busyKey === `doc-del-${dt.id}` && (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  )}
                                  {t.confirmDeleteBtn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteDocTypeId(null)}
                                  className="rounded border border-[#172B3A]/15 bg-white px-2 py-1 text-[10px] font-semibold text-[#172B3A]/75 hover:bg-[#F4F6F5]"
                                >
                                  {tc.cancel}
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEditDocType(dt)}
                                  aria-label={`Edit ${dt.documentName}`}
                                  className="rounded p-1.5 text-[#172B3A]/65 hover:bg-white hover:text-[#172B3A]"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `doc-toggle-${dt.id}`}
                                  onClick={() => handleToggleDocTypeStatus(dt)}
                                  aria-label={`Toggle ${dt.documentName} status`}
                                  className="rounded p-1.5 text-[#172B3A]/65 hover:bg-white hover:text-[#176B52] disabled:opacity-50"
                                >
                                  {busyKey === `doc-toggle-${dt.id}` ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Power className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `doc-del-${dt.id}`}
                                  onClick={() => setConfirmDeleteDocTypeId(dt.id)}
                                  aria-label={`Delete ${dt.documentName}`}
                                  className="rounded p-1.5 text-[#172B3A]/55 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                                >
                                  {busyKey === `doc-del-${dt.id}` ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* STEP 2: Map Registered Document Type to Dynamic Service */}
          <div className="grid gap-8 lg:grid-cols-12">
            <form
              ref={reqFormRef}
              onSubmit={handleSaveRequirement}
              className={`space-y-4 rounded-2xl border p-4 sm:p-6 lg:col-span-5 transition-colors ${
                editingRequirementId !== null
                  ? 'border-[#176B52] bg-emerald-50/15 ring-2 ring-[#176B52]/20'
                  : 'border-[#172B3A]/10 bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2 border-b border-[#172B3A]/10 pb-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[#172B3A]">
                    {editingRequirementId !== null ? (
                      <Edit2 className="h-4 w-4 text-[#176B52]" />
                    ) : (
                      <Plus className="h-4 w-4 text-[#176B52]" />
                    )}
                    {editingRequirementId !== null ? t.updateReqBtn : t.step2Title}
                  </h2>
                  <p className="mt-1 text-xs text-[#172B3A]/65">
                    {editingRequirementId !== null
                      ? language === 'am'
                        ? 'የአገልግሎት መመሪያን፣ ግዴታዊ ሁኔታን ወይም የሰነድ ቁጥር መስፈርትን ያዘምኑ።'
                        : language === 'om'
                          ? 'Qajeelfama tajaajilaa, dirqama taʼuu fi lakkoofsa sanadaa haaromsaa.'
                          : 'Update service-specific guidance, mandatory status, or document number requirement.'
                      : language === 'am'
                        ? 'የተመዘገበ አገልግሎት ይምረጡ እና ከላይ የተመዘገበ የሰነድ አይነት ያገናኙ።'
                        : language === 'om'
                          ? 'Maqaa tajaajilaa filadhaatii gosa sanadaa olii wajjin walqabsiisaa.'
                          : 'Choose a registered Service Name and pick a registered Document Type above.'}
                  </p>
                </div>
                {editingRequirementId !== null && (
                  <button
                    type="button"
                    onClick={resetRequirementForm}
                    className="rounded-md border border-[#172B3A]/15 px-2.5 py-1 text-[11px] font-semibold text-[#172B3A]/75 hover:bg-[#F4F6F5]"
                  >
                    {t.cancelEditBtn}
                  </button>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {ex.targetServiceLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => setTab('CATEGORIES')}
                    className="text-[11px] font-semibold text-[#176B52] hover:underline"
                  >
                    {ex.manageServiceNames}
                  </button>
                </div>
                <select
                  value={reqCategoryId}
                  disabled={editingRequirementId !== null}
                  onChange={(e) => handleChangeReqCategory(parseEntityId(e.target.value) as number)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-semibold disabled:opacity-70"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getCategoryLabel(c, language)} ({translateStatus(c.status, language)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.registeredDocTypeLabel}
                </label>
                <select
                  required={editingRequirementId === null}
                  disabled={editingRequirementId !== null}
                  value={reqDocumentTypeId || ''}
                  onChange={(e) => handleSelectDocTypeForMapping(parseEntityId(e.target.value) as number)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-semibold disabled:opacity-70"
                >
                  <option value="" disabled>
                    {ex.selectRegisteredDocPlaceholder}
                  </option>
                  {documentTypes
                    .filter((d) => d.status === 'ACTIVE' || d.id === reqDocumentTypeId)
                    .map((dt) => {
                      const alreadyMapped =
                        editingRequirementId === null &&
                        selectedCategoryReqs.some(
                          (r) => r.documentTypeId === dt.id || r.documentCode === dt.documentCode
                        );
                      return (
                        <option key={dt.id} value={dt.id} disabled={alreadyMapped}>
                          {getDocumentLabel(dt, language)} ({dt.documentCode})
                          {alreadyMapped ? ex.alreadyMappedSuffix : ''}
                        </option>
                      );
                    })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.serviceGuidanceLabel}
                </label>
                <textarea
                  rows={2}
                  value={reqDescription}
                  onChange={(e) => setReqDescription(e.target.value)}
                  placeholder={ex.serviceGuidancePlaceholder}
                  className="mt-1 w-full rounded-lg border border-[#172B3A]/15 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                  <input
                    type="checkbox"
                    checked={reqMandatory}
                    onChange={(e) => setReqMandatory(e.target.checked)}
                    className="h-4 w-4 accent-[#176B52]"
                  />
                  {ex.mandatoryForService}
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                  <input
                    type="checkbox"
                    checked={reqDocNumber}
                    onChange={(e) => setReqDocNumber(e.target.checked)}
                    className="h-4 w-4 accent-[#176B52]"
                  />
                  {ex.requireDocNumber}
                </label>
              </div>

              <button
                type="submit"
                disabled={
                  busyKey === 'req-add' ||
                  (editingRequirementId === null &&
                    documentTypes.filter((d) => d.status === 'ACTIVE').length === 0)
                }
                className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
              >
                {busyKey === 'req-add' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {busyKey === 'req-add'
                  ? tc.saving
                  : editingRequirementId !== null
                    ? t.updateReqBtn
                    : t.mapDocBtn}
              </button>
            </form>

            <div className="rounded-2xl border border-[#172B3A]/10 bg-white p-4 sm:p-6 space-y-4 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#172B3A]/10 pb-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#172B3A]">
                    {fmt(ex.mappedReqsFor, {
                      service: getCategoryLabel(
                        categories.find((c) => c.id === reqCategoryId),
                        language,
                        ex.selectedServiceFallback
                      ),
                    })}
                  </h2>
                  <p className="text-xs text-[#172B3A]/60">{ex.mappedReqsSubtitle}</p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#176B52]">
                  {selectedCategoryReqs.length} {ex.mappedCountSuffix}
                </span>
              </div>

              <div className="space-y-3">
                {selectedCategoryReqs.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#172B3A]/60">{ex.noMappedReqs}</p>
                ) : (
                  selectedCategoryReqs.map((req) => (
                    <div
                      key={req.id}
                      className={`flex items-start justify-between gap-4 rounded-xl border p-4 text-xs transition-colors ${
                        editingRequirementId === req.id
                          ? 'border-[#176B52] bg-emerald-50/40 ring-1 ring-[#176B52]/30'
                          : 'border-[#172B3A]/10 bg-[#F4F6F5]/50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[#172B3A]">
                          {getDocumentLabel(req, language)} ·{' '}
                          <span className="font-mono text-[11px] text-[#176B52]">
                            {req.isMandatory ? ex.mandatoryBadge : ex.optionalBadge}
                          </span>
                        </p>
                        <p className="mt-0.5 text-[#172B3A]/70">{req.description}</p>
                        <p className="mt-1 font-mono text-[10px] text-[#172B3A]/50">
                          {ex.codeLabel}: {req.documentCode} · {ex.docNumberLabel}:{' '}
                          {req.requiresDocumentNumber ? ex.requiredLabel : ex.optionalLabel}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {confirmDeleteReqId === req.id ? (
                          <>
                            <button
                              type="button"
                              disabled={busyKey === `req-del-${req.id}`}
                              onClick={() => handleDeleteRequirement(req.id)}
                              className="inline-flex items-center gap-1 rounded bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                            >
                                {busyKey === `req-del-${req.id}` && (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                )}
                                {tc.remove}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteReqId(null)}
                                className="rounded border border-[#172B3A]/15 bg-white px-2 py-1 text-[11px] font-semibold text-[#172B3A]/75 hover:bg-[#F4F6F5]"
                              >
                                {tc.cancel}
                              </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditRequirement(req)}
                              aria-label={`Edit ${req.documentName}`}
                              className="rounded-md p-1.5 text-[#172B3A]/65 hover:bg-white hover:text-[#172B3A]"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `req-del-${req.id}`}
                              onClick={() => setConfirmDeleteReqId(req.id)}
                              aria-label={`Remove ${req.documentName}`}
                              className="rounded-md p-1.5 text-[#172B3A]/50 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                            >
                              {busyKey === `req-del-${req.id}` ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Provider KYC & Liveness Queue */}
      {tab === 'PROVIDER_KYC' && (
        <div className="space-y-4">
          {providerRegs.length === 0 ? (
            <div className="rounded-2xl border border-[#172B3A]/10 bg-white p-12 text-center text-xs text-[#172B3A]/60">
              {ex.noKycSubmissions}
            </div>
          ) : (
            providerRegs.map((reg) => {
              const cat = categories.find((c) => c.id === reg.serviceCategoryId);
              return (
                <div
                  key={reg.id}
                  className="rounded-2xl border border-[#172B3A]/10 bg-white p-4 sm:p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#172B3A]/10 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-display text-lg font-bold text-[#172B3A]">
                          {reg.fullName}
                        </span>
                        <span>·</span>
                        <span className="font-semibold text-[#176B52]">
                          {getCategoryLabel(
                            cat,
                            language,
                            fmt(ex.categoryFallback, { id: reg.serviceCategoryId })
                          )}
                        </span>
                        <span>·</span>
                        <span className="font-mono font-bold text-[#172B3A]">
                          {translateStatus(reg.status, language)}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-xs text-[#172B3A]/70">
                        {ex.faydaIdLabel}: {reg.faydaIdNumber} · {ex.phoneLabel}: {reg.phoneNumber}{' '}
                        · {ex.aliveScoreLabel}: {reg.livenessScore}% (
                        {translateStatus(reg.livenessPassed ? 'PASSED' : 'PENDING', language)})
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#172B3A]/70">
                        <MapPin className="h-3.5 w-3.5 text-[#176B52]" />
                        {reg.subCity}, {reg.landmark} · {ex.gpsLabel}: {Number(reg.latitude).toFixed(5)},{' '}
                        {Number(reg.longitude).toFixed(5)}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-mono text-[#172B3A]/75">
                        {reg.vouchedByName ? (
                          <span className="rounded bg-emerald-50 px-2 py-0.5 text-[#176B52]">
                            {ex.peerAuthBy}: {reg.vouchedByName}{' '}
                            {reg.vouchedAt
                              ? `(${new Date(reg.vouchedAt).toLocaleDateString()})`
                              : ''}
                          </span>
                        ) : reg.status === 'PENDING_PEER_AUTH' ? (
                          <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-900">
                            {ex.awaitingPeerQr}{' '}
                            {reg.qrExpiresAt
                              ? `(${ex.expiresLabel} ${new Date(reg.qrExpiresAt).toLocaleTimeString()})`
                              : ''}
                          </span>
                        ) : null}
                        {reg.approvedByRole && (
                          <span className="rounded bg-[#F4F6F5] px-2 py-0.5">
                            {ex.finalApprovalRole}: {translateRole(reg.approvedByRole, language)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={reviewNoteInput[reg.id] || ''}
                        onChange={(e) =>
                          setReviewNoteInput((prev) => ({ ...prev, [reg.id]: e.target.value }))
                        }
                        placeholder={
                          reg.status === 'VERIFIED' ? ex.optionalRevokeReason : ex.optionalReviewNote
                        }
                        className="h-9 rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                      />
                      {reg.status === 'VERIFIED' ? (
                        <>
                          <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#176B52]/30 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#176B52]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {ex.verifiedProvider}
                          </span>
                          <button
                            type="button"
                            disabled={busyKey?.startsWith(`kyc-${reg.id}-`)}
                            onClick={() => handleVerifyProvider(reg.id, 'REVOKED')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-4 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            {busyKey === `kyc-${reg.id}-REVOKED` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <ShieldOff className="h-3.5 w-3.5" />
                            )}
                            {ex.revokeAuthority}
                          </button>
                        </>
                      ) : reg.status === 'REJECTED' || reg.status === 'REVOKED' ? (
                        <>
                          <span className="inline-flex min-h-[36px] items-center rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">
                            {reg.status === 'REVOKED' ? ex.authorityRevoked : ex.rejected}
                          </span>
                          <button
                            type="button"
                            disabled={busyKey?.startsWith(`kyc-${reg.id}-`)}
                            onClick={() => handleVerifyProvider(reg.id, 'VERIFIED')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
                          >
                            {busyKey === `kyc-${reg.id}-VERIFIED` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            {ex.reApproveProvider}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={busyKey?.startsWith(`kyc-${reg.id}-`)}
                            onClick={() => handleVerifyProvider(reg.id, 'VERIFIED')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
                          >
                            {busyKey === `kyc-${reg.id}-VERIFIED` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            {ex.approveProvider}
                          </button>
                          <button
                            type="button"
                            disabled={busyKey?.startsWith(`kyc-${reg.id}-`)}
                            onClick={() => handleVerifyProvider(reg.id, 'REJECTED')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#172B3A]/20 px-4 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                          >
                            {busyKey === `kyc-${reg.id}-REJECTED` && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            {ex.reject}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    {reg.faydaFrontImage && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-[#172B3A]/70">
                          {ex.faydaCardHeading}
                        </p>
                        <img
                          src={reg.faydaFrontImage}
                          alt={ex.faydaCardHeading}
                          onClick={() =>
                            setPreviewImage({
                              title: `${reg.fullName} — ${ex.faydaCardHeading}`,
                              url: reg.faydaFrontImage!,
                            })
                          }
                          className="h-32 w-full cursor-pointer rounded-lg border border-[#172B3A]/10 object-cover"
                        />
                      </div>
                    )}
                    {reg.profilePhotoImage && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-[#172B3A]/70">
                          {ex.portraitHeading}
                        </p>
                        <img
                          src={reg.profilePhotoImage}
                          alt={ex.portraitHeading}
                          onClick={() =>
                            setPreviewImage({
                              title: `${reg.fullName} — ${ex.portraitHeading}`,
                              url: reg.profilePhotoImage!,
                            })
                          }
                          className="h-32 w-full cursor-pointer rounded-lg border border-[#172B3A]/10 object-cover"
                        />
                      </div>
                    )}
                    {reg.livenessSelfieImage && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-[#172B3A]/70">
                          {ex.livenessHeading}
                        </p>
                        <img
                          src={reg.livenessSelfieImage}
                          alt={ex.livenessHeading}
                          onClick={() =>
                            setPreviewImage({
                              title: `${reg.fullName} — ${ex.livenessHeading}`,
                              url: reg.livenessSelfieImage!,
                            })
                          }
                          className="h-32 w-full cursor-pointer rounded-lg border border-[#176B52]/30 object-cover"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#172B3A]">
                      {ex.submittedDocsHeading} ({reg.documents?.length || 0})
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {(reg.documents || []).map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#172B3A]">
                              {doc.documentName}
                            </p>
                            <p className="truncate font-mono text-[11px] text-[#172B3A]/65">
                              {doc.documentNumber || doc.fileName}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImage({ title: doc.documentName, url: doc.fileDataUrl })
                            }
                            className="inline-flex items-center gap-1 rounded border border-[#172B3A]/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#176B52]"
                          >
                            <FileText className="h-3 w-3" />
                            {ex.inspect}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: Businesses & Admin Users */}
      {tab === 'VERIFICATION' && (
        <div className="space-y-8">
          <div className="rounded-2xl border border-[#172B3A]/10 bg-white overflow-hidden">
            <div className="border-b border-[#172B3A]/10 px-5 py-4">
              <h2 className="font-display text-base font-semibold text-[#172B3A]">
                {ex.bizQueueTitle}
              </h2>
            </div>

            {/* Mobile Cards (< md) */}
            <div className="divide-y divide-[#172B3A]/10 md:hidden">
              {businesses.map((b) => (
                <div key={`mb-${b.id}`} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#172B3A]">{b.businessName}</p>
                      <p className="text-[#172B3A]/60">
                        {b.subCity} · {b.landmark}
                      </p>
                    </div>
                    <span className="font-semibold text-[#176B52]">
                      {translateStatus(b.verificationStatus, language)}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[#172B3A]/75">
                    {b.licenseNumber} {b.tinNumber ? `· ${ex.tinLabel} ${b.tinNumber}` : ''} ·{' '}
                    {Number(b.latitude).toFixed(4)}, {Number(b.longitude).toFixed(4)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {b.verificationStatus === 'APPROVED' ? (
                      <>
                        <span className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#176B52]/30 bg-emerald-50 px-3 py-1.5 font-semibold text-[#176B52]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {ex.approved}
                        </span>
                        <button
                          type="button"
                          disabled={busyKey?.startsWith(`biz-${b.id}-`)}
                          onClick={() => handleVerifyBusiness(b.id, 'REVOKED')}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 font-semibold text-red-700 disabled:opacity-50"
                        >
                          {busyKey === `biz-${b.id}-REVOKED` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ShieldOff className="h-3.5 w-3.5" />
                          )}
                          {ex.revokeAuthority}
                        </button>
                      </>
                    ) : b.verificationStatus === 'REJECTED' ||
                      b.verificationStatus === 'REVOKED' ||
                      b.verificationStatus === 'SUSPENDED' ? (
                      <button
                        type="button"
                        disabled={busyKey?.startsWith(`biz-${b.id}-`)}
                        onClick={() => handleVerifyBusiness(b.id, 'APPROVED')}
                        className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#176B52] px-3 py-1.5 font-semibold text-white disabled:opacity-50"
                      >
                        {busyKey === `biz-${b.id}-APPROVED` && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        {ex.reApprove}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={busyKey?.startsWith(`biz-${b.id}-`)}
                          onClick={() => handleVerifyBusiness(b.id, 'APPROVED')}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#176B52] px-3 py-1.5 font-semibold text-white disabled:opacity-50"
                        >
                          {busyKey === `biz-${b.id}-APPROVED` && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          {ex.approve}
                        </button>
                        <button
                          type="button"
                          disabled={busyKey?.startsWith(`biz-${b.id}-`)}
                          onClick={() => handleVerifyBusiness(b.id, 'REJECTED')}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#172B3A]/20 px-3 py-1.5 font-semibold text-[#172B3A] disabled:opacity-50"
                        >
                          {busyKey === `biz-${b.id}-REJECTED` && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          {ex.reject}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{ex.thBizSubCity}</th>
                    <th className="px-4 py-3 font-semibold">{ex.thLicenseTinGps}</th>
                    <th className="px-4 py-3 font-semibold">{ex.statusLabel}</th>
                    <th className="px-4 py-3 font-semibold text-right">{ex.thModeration}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172B3A]/10">
                  {businesses.map((b) => (
                    <tr key={b.id} className="hover:bg-[#F4F6F5]/45">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#172B3A]">{b.businessName}</p>
                        <p className="text-[#172B3A]/60">
                          {b.subCity} · {b.landmark}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <p>
                          {b.licenseNumber} {b.tinNumber ? `· ${ex.tinLabel} ${b.tinNumber}` : ''}
                        </p>
                        <p className="text-[11px] text-[#172B3A]/55">
                          {Number(b.latitude).toFixed(4)}, {Number(b.longitude).toFixed(4)}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#176B52]">
                        {translateStatus(b.verificationStatus, language)}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {b.verificationStatus === 'APPROVED' ? (
                          <>
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#176B52]/30 bg-emerald-50 px-2.5 py-1 font-semibold text-[#176B52]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {ex.approved}
                            </span>
                            <button
                              type="button"
                              disabled={busyKey?.startsWith(`biz-${b.id}-`)}
                              onClick={() => handleVerifyBusiness(b.id, 'REVOKED')}
                              className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              {busyKey === `biz-${b.id}-REVOKED` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ShieldOff className="h-3.5 w-3.5" />
                              )}
                              {ex.revokeAuthority}
                            </button>
                          </>
                        ) : b.verificationStatus === 'REJECTED' ||
                          b.verificationStatus === 'REVOKED' ||
                          b.verificationStatus === 'SUSPENDED' ? (
                          <button
                            type="button"
                            disabled={busyKey?.startsWith(`biz-${b.id}-`)}
                            onClick={() => handleVerifyBusiness(b.id, 'APPROVED')}
                            className="inline-flex items-center gap-1 rounded-md bg-[#176B52] px-3 py-1.5 font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
                          >
                            {busyKey === `biz-${b.id}-APPROVED` && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            {ex.reApprove}
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busyKey?.startsWith(`biz-${b.id}-`)}
                              onClick={() => handleVerifyBusiness(b.id, 'APPROVED')}
                              className="inline-flex items-center gap-1 rounded-md bg-[#176B52] px-3 py-1.5 font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
                            >
                              {busyKey === `biz-${b.id}-APPROVED` && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              )}
                              {ex.approve}
                            </button>
                            <button
                              type="button"
                              disabled={busyKey?.startsWith(`biz-${b.id}-`)}
                              onClick={() => handleVerifyBusiness(b.id, 'REJECTED')}
                              className="inline-flex items-center gap-1 rounded-md border border-[#172B3A]/20 px-3 py-1.5 font-semibold text-[#172B3A] hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                            >
                              {busyKey === `biz-${b.id}-REJECTED` && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              )}
                              {ex.reject}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-[#172B3A]/10 bg-white overflow-hidden">
            <div className="border-b border-[#172B3A]/10 px-5 py-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-[#172B3A]">
                  {ex.usersTitle}
                </h2>
                <p className="text-xs text-[#172B3A]/60">{ex.usersSubtitle}</p>
              </div>
              <ShieldCheck className="h-5 w-5 text-[#176B52]" />
            </div>

            {/* Mobile Cards (< md) */}
            <div className="divide-y divide-[#172B3A]/10 md:hidden">
              {usersList.map((u) => {
                const isProtectedSuper = u.roles?.includes('SUPER_ADMIN');
                const isSelf = u.uid === dbUser?.uid;
                return (
                  <div key={`mu-${u.id}`} className="p-4 space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#172B3A]">{u.fullName}</p>
                        <p className="text-[#172B3A]/60 break-all">{u.email}</p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-bold text-[#176B52]">
                        {translateStatus(u.accountStatus, language)}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-[#172B3A]/70">
                      {ex.kycLabel}: {translateStatus(u.providerVerificationStatus, language)} ·{' '}
                      {ex.livenessLabel}: {translateStatus(u.livenessStatus, language)}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          'PROVIDER',
                          'BUSINESS_OWNER',
                          'DELIVERY_PARTNER',
                          'PEER_VOUCHER',
                          'PROVIDER_APPROVER',
                          'ADMIN',
                        ] as const
                      ).map((r) => {
                        const active = u.roles?.includes(r);
                        const disabled =
                          (r === 'ADMIN' && (isProtectedSuper || isSelf)) ||
                          busyKey === `user-role-${u.id}-${r}`;
                        return (
                          <button
                            key={r}
                            type="button"
                            disabled={disabled}
                            onClick={() => handleToggleSpecificRole(u, r)}
                            className={`inline-flex min-h-[36px] items-center gap-1 rounded border px-2.5 py-1 text-[10px] font-semibold disabled:opacity-45 ${
                              active
                                ? 'border-[#176B52] bg-[#176B52]/10 text-[#176B52]'
                                : 'border-[#172B3A]/15 bg-white text-[#172B3A]/60'
                            }`}
                          >
                            {busyKey === `user-role-${u.id}-${r}` && (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            )}
                            {active ? '✓ ' : '+ '}
                            {translateRole(r, language)}
                          </button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        disabled={busyKey === `user-vouch-${u.id}`}
                        onClick={() => handleToggleEarlyVouch(u)}
                        className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold disabled:opacity-45 ${
                          u.canVouchEarly
                            ? 'border-[#F4A62A] bg-amber-50 text-amber-900'
                            : 'border-[#172B3A]/15 text-[#172B3A]/70'
                        }`}
                      >
                        {busyKey === `user-vouch-${u.id}` && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        {u.canVouchEarly ? ex.earlyVouchChecked : ex.earlyVouch}
                      </button>
                      <button
                        type="button"
                        disabled={isProtectedSuper || isSelf || busyKey === `user-admin-${u.id}`}
                        onClick={() => handleToggleAdminRole(u)}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-[#176B52]/30 px-2 py-1 text-[11px] font-semibold text-[#176B52] disabled:opacity-40"
                      >
                        {busyKey === `user-admin-${u.id}` && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        {u.isAdmin ? ex.revokeAdmin : ex.makeAdmin}
                      </button>
                      <button
                        type="button"
                        disabled={isProtectedSuper || isSelf || busyKey === `user-status-${u.id}`}
                        onClick={() => handleToggleUserStatus(u)}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-[#172B3A]/15 px-2 py-1 text-[11px] font-medium disabled:opacity-40"
                      >
                        {busyKey === `user-status-${u.id}` && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        {u.accountStatus === 'ACTIVE' ? ex.suspend : ex.restore}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-xs">
                <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{ex.thNameEmail}</th>
                    <th className="px-4 py-3 font-semibold">{ex.thRolesQr}</th>
                    <th className="px-4 py-3 font-semibold">{ex.thKycLiveness}</th>
                    <th className="px-4 py-3 font-semibold">{ex.thAccountStatus}</th>
                    <th className="px-4 py-3 font-semibold text-right">{ex.thActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172B3A]/10">
                  {usersList.map((u) => {
                    const isProtectedSuper = u.roles?.includes('SUPER_ADMIN');
                    const isSelf = u.uid === dbUser?.uid;
                    return (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#172B3A]">{u.fullName}</p>
                          <p className="text-[#172B3A]/60">{u.email}</p>
                        </td>
                        <td className="px-4 py-3 text-[#172B3A]/75 space-y-1.5">
                          <p className="font-semibold text-[#176B52]">
                            {isProtectedSuper
                              ? ex.superAdminLabel
                              : u.isAdmin
                                ? ex.adminUserLabel
                                : ex.standardUserLabel}
                            {u.canVouchEarly ? ` · ${ex.oneMoQrBypass}` : ''}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              [
                                'PROVIDER',
                                'BUSINESS_OWNER',
                                'DELIVERY_PARTNER',
                                'PEER_VOUCHER',
                                'PROVIDER_APPROVER',
                                'ADMIN',
                              ] as const
                            ).map((r) => {
                              const active = u.roles?.includes(r);
                              const disabled =
                                (r === 'ADMIN' && (isProtectedSuper || isSelf)) ||
                                busyKey === `user-role-${u.id}-${r}`;
                              return (
                                <button
                                  key={r}
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => handleToggleSpecificRole(u, r)}
                                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold disabled:opacity-45 ${
                                    active
                                      ? 'border-[#176B52] bg-[#176B52]/10 text-[#176B52]'
                                      : 'border-[#172B3A]/15 bg-white text-[#172B3A]/60'
                                  }`}
                                >
                                  {busyKey === `user-role-${u.id}-${r}` && (
                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                  )}
                                  {active ? '✓ ' : '+ '}
                                  {translateRole(r, language)}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">
                          {translateStatus(u.providerVerificationStatus, language)} ·{' '}
                          {ex.livenessLabel}: {translateStatus(u.livenessStatus, language)}
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          {translateStatus(u.accountStatus, language)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busyKey === `user-vouch-${u.id}`}
                              onClick={() => handleToggleEarlyVouch(u)}
                              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold disabled:opacity-45 ${
                                u.canVouchEarly
                                  ? 'border-[#F4A62A] bg-amber-50 text-amber-900'
                                  : 'border-[#172B3A]/15 text-[#172B3A]/75 hover:bg-[#F4F6F5]'
                              }`}
                            >
                              {busyKey === `user-vouch-${u.id}` && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              {u.canVouchEarly ? ex.earlyVouchChecked : ex.allowEarlyVouch}
                            </button>
                            <button
                              type="button"
                              disabled={
                                isProtectedSuper || isSelf || busyKey === `user-admin-${u.id}`
                              }
                              onClick={() => handleToggleAdminRole(u)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#176B52]/30 px-2.5 py-1 text-[11px] font-semibold text-[#176B52] hover:bg-emerald-50 disabled:opacity-40"
                            >
                              {busyKey === `user-admin-${u.id}` && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              {u.isAdmin ? ex.revokeAdmin : ex.makeAdmin}
                            </button>
                            <button
                              type="button"
                              disabled={
                                isProtectedSuper || isSelf || busyKey === `user-status-${u.id}`
                              }
                              onClick={() => handleToggleUserStatus(u)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#172B3A]/15 px-2.5 py-1 text-[11px] font-medium hover:bg-[#F4F6F5] disabled:opacity-40"
                            >
                              {busyKey === `user-status-${u.id}` && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              {u.accountStatus === 'ACTIVE' ? ex.suspend : ex.restore}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'CATEGORIES' && (
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            ref={categoryFormRef}
            onSubmit={handleSaveCategory}
            className={`space-y-4 rounded-2xl border p-4 sm:p-6 lg:col-span-5 transition-colors ${
              editingCategoryId !== null
                ? 'border-[#176B52] bg-emerald-50/15 ring-2 ring-[#176B52]/20'
                : 'border-[#172B3A]/10 bg-white'
            }`}
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#172B3A]/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#172B3A]">
                  {editingCategoryId ? t.updateCategoryBtn : t.addCategoryBtn}
                </h2>
                <p className="mt-1 text-xs text-[#172B3A]/65">
                  {language === 'am'
                    ? 'ሁሉም የአገልግሎት ስሞች በEN፣ አማርኛ እና Afaan Oromoo እዚህ በተለዋዋጭ ይተዳደራሉ።'
                    : language === 'om'
                      ? 'Maqaaleen tajaajilaa hundi afaan EN, አማርኛ fi Afaan Oromootiin asitti bulfamu.'
                      : 'All service names (such as Shops & Retail, Water Delivery, Healthcare, or custom services) are managed dynamically here in EN, አማርኛ, and Afaan Oromoo.'}
                </p>
              </div>
              {editingCategoryId && (
                <button
                  type="button"
                  onClick={resetCategoryForm}
                  className="rounded-md border border-[#172B3A]/15 px-2.5 py-1 text-[11px] font-semibold text-[#172B3A]/75 hover:bg-[#F4F6F5]"
                >
                  {t.cancelEditBtn}
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#172B3A]/75">
                {ex.serviceNameEnLabel}
              </label>
              <input
                required
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder={ex.serviceNameEnPlaceholder}
                className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.serviceNameAmLabel}
                </label>
                <input
                  type="text"
                  value={catNameAm}
                  onChange={(e) => setCatNameAm(e.target.value)}
                  placeholder="ሱቆች እና ችርቻሮ"
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.serviceNameOmLabel}
                </label>
                <input
                  type="text"
                  value={catNameOm}
                  onChange={(e) => setCatNameOm(e.target.value)}
                  placeholder="Suuqiiwwanii fi Daldala"
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#172B3A]/75">
                {ex.serviceDescLabel}
              </label>
              <textarea
                rows={2}
                value={catDescription}
                onChange={(e) => setCatDescription(e.target.value)}
                placeholder={ex.serviceDescPlaceholder}
                className="mt-1 w-full rounded-lg border border-[#172B3A]/15 px-3 py-2 text-xs"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.dynamicServiceTypeLabel}
                </label>
                <input
                  type="text"
                  list="dynamic-service-types"
                  value={catType}
                  onChange={(e) => setCatType(e.target.value.toUpperCase())}
                  placeholder="SERVICE, RETAIL, LOGISTICS..."
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
                <datalist id="dynamic-service-types">
                  <option value="RETAIL" />
                  <option value="FOOD" />
                  <option value="SERVICE" />
                  <option value="DELIVERY" />
                  <option value="RENTAL" />
                  <option value="JOB" />
                  <option value="HEALTHCARE" />
                  <option value="EDUCATION" />
                  <option value="AGRICULTURE" />
                  <option value="EVENTS" />
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.defaultWorkflowLabel}
                </label>
                <select
                  value={catDefaultListingType}
                  onChange={(e) => setCatDefaultListingType(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-2 text-xs font-semibold"
                >
                  <option value="PRODUCT">PRODUCT ({lvTypes.PRODUCT})</option>
                  <option value="FOOD">FOOD ({lvTypes.FOOD})</option>
                  <option value="SERVICE">SERVICE ({lvTypes.SERVICE})</option>
                  <option value="RENTAL">RENTAL ({lvTypes.RENTAL})</option>
                  <option value="JOB">JOB ({lvTypes.JOB})</option>
                  <option value="HEALTHCARE">HEALTHCARE ({lvTypes.HEALTHCARE})</option>
                  <option value="EDUCATION">EDUCATION ({lvTypes.EDUCATION})</option>
                  <option value="TRANSPORT">TRANSPORT ({lvTypes.TRANSPORT})</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.commissionPctLabel}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={50}
                  value={catCommission}
                  onChange={(e) => setCatCommission(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.minPriceEtbLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  value={catMinPrice}
                  onChange={(e) => setCatMinPrice(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.displayOrderLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  value={catDisplayOrder}
                  onChange={(e) => setCatDisplayOrder(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={catRequiresVerification}
                  onChange={(e) => setCatRequiresVerification(e.target.checked)}
                  className="h-4 w-4 accent-[#176B52]"
                />
                {ex.requireKycDocs}
              </label>

              {editingCategoryId && (
                <select
                  value={catStatus}
                  onChange={(e) => setCatStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                  className="h-9 rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-2.5 text-xs font-semibold"
                >
                  <option value="ACTIVE">{tc.active}</option>
                  <option value="INACTIVE">{tc.inactive}</option>
                </select>
              )}
            </div>

            <button
              type="submit"
              disabled={busyKey === 'cat-save'}
              className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
            >
              {busyKey === 'cat-save' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {busyKey === 'cat-save'
                ? tc.saving
                : editingCategoryId
                  ? t.updateCategoryBtn
                  : t.addCategoryBtn}
            </button>
          </form>

          <div className="rounded-2xl border border-[#172B3A]/10 bg-white overflow-hidden lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#172B3A]/10 px-5 py-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#172B3A]">
                  {ex.registeredDynamicServices} ({categories.length})
                </h3>
                <p className="text-xs text-[#172B3A]/60">{ex.registeredDynamicServicesSub}</p>
              </div>
            </div>

            {/* Mobile Cards (< md) */}
            <div className="divide-y divide-[#172B3A]/10 md:hidden">
              {categories.map((c) => {
                const mappedDocs = requirements.filter((r) => r.categoryId === c.id).length;
                const isActive = c.status === 'ACTIVE';
                return (
                  <div
                    key={`mc-${c.id}`}
                    className={`p-4 space-y-2.5 text-xs ${
                      editingCategoryId === c.id ? 'bg-emerald-50/40' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#172B3A]">{c.name}</p>
                        <p className="text-[#172B3A]/65">
                          {c.nameAm} · {c.nameOm || c.name}
                        </p>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                          isActive
                            ? 'bg-emerald-100 text-[#176B52]'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {translateStatus(c.status, language)}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-[#172B3A]/65">
                      {c.categoryType} → {c.defaultListingType || 'SERVICE'} · {c.commissionRate}%
                      · {formatEtb(c.minPriceEtb)} · {mappedDocs} {ex.docsSuffix}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          handleChangeReqCategory(c.id);
                          setTab('REQUIREMENTS');
                        }}
                        className="rounded border border-[#176B52]/30 px-2.5 py-1 text-[11px] font-semibold text-[#176B52]"
                      >
                        {ex.mapDocs}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditCategory(c)}
                        className="rounded border border-[#172B3A]/15 px-2.5 py-1 text-[11px] font-semibold text-[#172B3A]"
                      >
                        {tc.edit}
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `cat-toggle-${c.id}`}
                        onClick={() => handleToggleCategoryStatus(c)}
                        className="inline-flex items-center gap-1 rounded border border-[#172B3A]/15 px-2.5 py-1 text-[11px] font-medium disabled:opacity-50"
                      >
                        {busyKey === `cat-toggle-${c.id}` && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        {isActive ? ex.deactivate : ex.activate}
                      </button>
                      {confirmDeleteCategoryId === c.id ? (
                        <>
                          <button
                            type="button"
                            disabled={busyKey === `cat-del-${c.id}`}
                            onClick={() => handleDeleteCategory(c)}
                            className="inline-flex items-center gap-1 rounded bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                          >
                            {busyKey === `cat-del-${c.id}` && (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            )}
                            {t.confirmDeleteBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCategoryId(null)}
                            className="rounded border border-[#172B3A]/15 px-2.5 py-1 text-[11px] font-semibold text-[#172B3A]/75"
                          >
                            {tc.cancel}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={busyKey === `cat-del-${c.id}`}
                          onClick={() => setConfirmDeleteCategoryId(c.id)}
                          className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-700 disabled:opacity-50"
                        >
                          {busyKey === `cat-del-${c.id}` && (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          )}
                          {tc.delete}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{ex.thServiceNames}</th>
                    <th className="px-4 py-3 font-semibold">{ex.thTypeMode}</th>
                    <th className="px-4 py-3 font-semibold">{ex.thFeeMin}</th>
                    <th className="px-4 py-3 font-semibold">{ex.thDocsStatus}</th>
                    <th className="px-4 py-3 font-semibold text-right">{ex.thActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172B3A]/10">
                  {categories.map((c) => {
                    const mappedDocs = requirements.filter((r) => r.categoryId === c.id).length;
                    const isActive = c.status === 'ACTIVE';
                    return (
                      <tr
                        key={c.id}
                        className={
                          editingCategoryId === c.id
                            ? 'bg-emerald-50/40'
                            : !isActive
                              ? 'bg-amber-50/30 opacity-80'
                              : ''
                        }
                      >
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#172B3A]">{c.name}</p>
                          <p className="text-[11px] text-[#172B3A]/60">
                            AM: {c.nameAm} · OM: {c.nameOm || c.name}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">
                          <p className="font-semibold text-[#172B3A]">{c.categoryType}</p>
                          <p className="text-[#172B3A]/60">{c.defaultListingType || 'SERVICE'}</p>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-[11px]">
                          <p>{c.commissionRate}%</p>
                          <p className="text-[#172B3A]/60">{formatEtb(c.minPriceEtb)}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">
                          <p>
                            {mappedDocs} {ex.docsSuffix}
                          </p>
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              isActive
                                ? 'bg-emerald-100 text-[#176B52]'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {translateStatus(c.status, language)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                handleChangeReqCategory(c.id);
                                setTab('REQUIREMENTS');
                              }}
                              className="rounded border border-[#176B52]/30 px-2 py-1 text-[11px] font-semibold text-[#176B52] hover:bg-emerald-50"
                            >
                              {ex.mapDocs}
                            </button>
                            {confirmDeleteCategoryId === c.id ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busyKey === `cat-del-${c.id}`}
                                  onClick={() => handleDeleteCategory(c)}
                                  className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                >
                                  {busyKey === `cat-del-${c.id}` && (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  )}
                                  {t.confirmDeleteBtn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCategoryId(null)}
                                  className="rounded border border-[#172B3A]/15 px-2 py-1 text-[11px] font-semibold text-[#172B3A]/75 hover:bg-[#F4F6F5]"
                                >
                                  {tc.cancel}
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEditCategory(c)}
                                  aria-label={`Edit ${c.name}`}
                                  className="rounded p-1.5 text-[#172B3A]/65 hover:bg-[#F4F6F5] hover:text-[#172B3A]"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `cat-toggle-${c.id}`}
                                  onClick={() => handleToggleCategoryStatus(c)}
                                  aria-label={`Toggle ${c.name} status`}
                                  className="rounded p-1.5 text-[#172B3A]/65 hover:bg-[#F4F6F5] hover:text-[#176B52] disabled:opacity-50"
                                >
                                  {busyKey === `cat-toggle-${c.id}` ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Power className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `cat-del-${c.id}`}
                                  onClick={() => setConfirmDeleteCategoryId(c.id)}
                                  aria-label={`Delete ${c.name}`}
                                  className="rounded p-1.5 text-[#172B3A]/55 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                                >
                                  {busyKey === `cat-del-${c.id}` ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'POLICY' && (
        <div className="grid gap-8 lg:grid-cols-2">
          <form
            onSubmit={handleSavePolicy}
            className="space-y-4 rounded-2xl border border-[#172B3A]/10 bg-white p-4 sm:p-6"
          >
            <h2 className="font-display text-lg font-semibold text-[#172B3A]">
              {ex.policyFormTitle}
            </h2>
            <p className="text-xs text-[#172B3A]/65">{ex.policyFormDesc}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.defaultCommPctLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.25}
                  value={defaultCommissionPercent}
                  onChange={(e) => setDefaultCommissionPercent(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#176B52]/35 bg-emerald-50/30 px-3 font-mono text-xs font-semibold"
                />
                <p className="mt-1 text-[11px] text-[#172B3A]/60">{ex.defaultCommPctHint}</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.vatRateLabel}
                </label>
                <input
                  type="number"
                  value={taxRate}
                  onChange={(e) => setTaxRate(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.deliveryMatchRadiusLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  step={0.5}
                  value={matchRadiusKm}
                  onChange={(e) => setMatchRadiusKm(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.deliveryBaseFeeLabel}
                </label>
                <input
                  type="number"
                  value={deliveryBase}
                  onChange={(e) => setDeliveryBase(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.deliveryPerKmLabel}
                </label>
                <input
                  type="number"
                  value={deliveryPerKm}
                  onChange={(e) => setDeliveryPerKm(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.rideBaseFareLabel}
                </label>
                <input
                  type="number"
                  value={rideBase}
                  onChange={(e) => setRideBase(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.ridePerKmLabel}
                </label>
                <input
                  type="number"
                  value={ridePerKm}
                  onChange={(e) => setRidePerKm(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#172B3A]/10 bg-[#F4F6F5]/70 px-3 py-2 text-xs font-medium text-[#172B3A]">
              <input
                type="checkbox"
                checked={applyCommissionToAllCategories}
                onChange={(e) => setApplyCommissionToAllCategories(e.target.checked)}
                className="h-4 w-4 accent-[#176B52]"
              />
              <span>
                {ex.applyCommAllPrefix} <strong>{defaultCommissionPercent}%</strong>{' '}
                {ex.applyCommAllSuffix}
              </span>
            </label>
            <button
              type="submit"
              disabled={busyKey === 'policy-save'}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
            >
              {busyKey === 'policy-save' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {busyKey === 'policy-save' ? tc.saving : t.savePolicyBtn}
            </button>
          </form>

          {/* Onboarding Governance & Peer QR Policy */}
          <form
            onSubmit={handleSaveGovernance}
            className="space-y-4 rounded-2xl border border-[#172B3A]/10 bg-white p-4 sm:p-6"
          >
            <h2 className="font-display text-lg font-semibold text-[#172B3A]">
              {ex.govFormTitle}
            </h2>
            <p className="text-xs text-[#172B3A]/65">{ex.govFormDesc}</p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.minAgeDaysLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={minAccountAgeDays}
                  onChange={(e) => setMinAccountAgeDays(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.qrExpiryMinLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={qrExpiryMinutes}
                  onChange={(e) => setQrExpiryMinutes(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#172B3A]">
              <input
                type="checkbox"
                checked={requirePeerQrAfterFirstProvider}
                onChange={(e) => setRequirePeerQrAfterFirstProvider(e.target.checked)}
                className="h-4 w-4 accent-[#176B52]"
              />
              {ex.requirePeerQrLabel}
            </label>

            <div className="space-y-2 border-t border-[#172B3A]/10 pt-3">
              <p className="text-xs font-semibold text-[#172B3A]">{ex.rolesPermittedQr}</p>
              <div className="flex flex-wrap gap-2">
                {ALL_PLATFORM_ROLES.map((r) => (
                  <label
                    key={`av-${r}`}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#172B3A]/15 bg-[#F4F6F5] px-2.5 py-1 text-[11px] font-medium"
                  >
                    <input
                      type="checkbox"
                      checked={allowedVoucherRoles.includes(r)}
                      onChange={() =>
                        toggleRoleInList(allowedVoucherRoles, setAllowedVoucherRoles, r)
                      }
                      className="accent-[#176B52]"
                    />
                    {translateRole(r, language)}
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#172B3A]">
                {fmt(ex.exceptionalVoucherRolesLabel, { days: minAccountAgeDays })}
              </p>
              <div className="flex flex-wrap gap-2">
                {ALL_PLATFORM_ROLES.map((r) => (
                  <label
                    key={`ev-${r}`}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#172B3A]/15 bg-amber-50/60 px-2.5 py-1 text-[11px] font-medium"
                  >
                    <input
                      type="checkbox"
                      checked={exceptionalVoucherRoles.includes(r)}
                      onChange={() =>
                        toggleRoleInList(exceptionalVoucherRoles, setExceptionalVoucherRoles, r)
                      }
                      className="accent-[#176B52]"
                    />
                    {translateRole(r, language)}
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#172B3A]">{ex.rolesAuthorizedApprove}</p>
              <div className="flex flex-wrap gap-2">
                {ALL_PLATFORM_ROLES.map((r) => (
                  <label
                    key={`ap-${r}`}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#172B3A]/15 bg-emerald-50/50 px-2.5 py-1 text-[11px] font-medium"
                  >
                    <input
                      type="checkbox"
                      checked={allowedApproverRoles.includes(r)}
                      onChange={() =>
                        toggleRoleInList(allowedApproverRoles, setAllowedApproverRoles, r)
                      }
                      className="accent-[#176B52]"
                    />
                    {translateRole(r, language)}
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={busyKey === 'gov-save'}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#172B3A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#176B52] disabled:opacity-60"
            >
              {busyKey === 'gov-save' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {busyKey === 'gov-save' ? tc.saving : t.saveGovernanceBtn}
            </button>
          </form>

          {/* Single Platform Commission Collection Account (Chapa & Payo) */}
          <form
            onSubmit={handleSaveCommissionAccount}
            className="space-y-4 rounded-2xl border border-[#176B52]/25 bg-white p-4 sm:p-6 lg:col-span-2"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#172B3A]/10 pb-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[#172B3A]">
                  <Landmark className="h-5 w-5 text-[#176B52]" />
                  {ex.commAcctTitle}
                </h2>
                <p className="mt-1 text-xs text-[#172B3A]/65">{ex.commAcctDesc}</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={commAcct.chapaEnabled}
                    onChange={(e) =>
                      setCommAcct((p) => ({ ...p, chapaEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#176B52]"
                  />
                  {ex.chapaEnabled}
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={commAcct.payoEnabled}
                    onChange={(e) =>
                      setCommAcct((p) => ({ ...p, payoEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#176B52]"
                  />
                  {ex.payoEnabled}
                </label>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.commHolderLabel}
                </label>
                <input
                  required
                  type="text"
                  value={commAcct.accountHolderName}
                  onChange={(e) =>
                    setCommAcct((p) => ({ ...p, accountHolderName: e.target.value }))
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.settlementBankLabel}
                </label>
                <select
                  value={commAcct.bankCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    const matched = banks.find((b) => b.code === code);
                    setCommAcct((p) => ({
                      ...p,
                      bankCode: code,
                      bankName: matched?.name || p.bankName,
                    }));
                  }}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs"
                >
                  {(banks.length > 0
                    ? banks
                    : [
                        { code: '128', name: 'Commercial Bank of Ethiopia (CBE)', currency: 'ETB' },
                        { code: '855', name: 'Telebirr', currency: 'ETB' },
                      ]
                  ).map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.centralCommAcctLabel}
                </label>
                <input
                  required
                  type="text"
                  value={commAcct.accountNumber}
                  onChange={(e) =>
                    setCommAcct((p) => ({ ...p, accountNumber: e.target.value }))
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.telebirrWalletLabel}
                </label>
                <input
                  type="tel"
                  value={commAcct.telebirrNumber || ''}
                  onChange={(e) =>
                    setCommAcct((p) => ({ ...p, telebirrNumber: e.target.value }))
                  }
                  placeholder="+251 9..."
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.chapaLabelField}
                </label>
                <input
                  type="text"
                  value={commAcct.chapaSettlementLabel || ''}
                  onChange={(e) =>
                    setCommAcct((p) => ({ ...p, chapaSettlementLabel: e.target.value }))
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.payoHandleField}
                </label>
                <input
                  type="text"
                  value={commAcct.payoAccountHandle || ''}
                  onChange={(e) =>
                    setCommAcct((p) => ({ ...p, payoAccountHandle: e.target.value }))
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingCommAcct}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
            >
              {savingCommAcct && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {savingCommAcct ? tc.saving : t.saveCommissionAccountBtn}
            </button>
          </form>

          {/* Smart Group Delivery Policy & Live Batch Monitor */}
          <form
            onSubmit={handleSaveGroupDeliveryPolicy}
            className="space-y-4 rounded-2xl border border-[#176B52]/25 bg-white p-4 sm:p-6 lg:col-span-2"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#172B3A]/10 pb-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-[#172B3A]">
                  <Route className="h-5 w-5 text-[#176B52]" />
                  {ex.groupPolicyTitle}
                </h2>
                <p className="mt-1 text-xs text-[#172B3A]/65">{ex.groupPolicyDesc}</p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#176B52]/25 bg-emerald-50/60 px-3 py-2 text-xs font-semibold text-[#176B52]">
                <input
                  type="checkbox"
                  checked={grpEnabled}
                  onChange={(e) => setGrpEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#176B52]"
                />
                {ex.groupEnabledLabel}
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.maxGroupingRadiusLabel}
                </label>
                <input
                  type="number"
                  step={0.1}
                  min={0.5}
                  max={25}
                  value={grpMaxDistKm}
                  onChange={(e) => setGrpMaxDistKm(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.maxDetourRatioLabel}
                </label>
                <input
                  type="number"
                  step={0.05}
                  min={1.05}
                  max={2.5}
                  value={grpMaxDetourRatio}
                  onChange={(e) => setGrpMaxDetourRatio(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.maxOrdersBatchLabel}
                </label>
                <input
                  type="number"
                  min={2}
                  max={12}
                  value={grpMaxOrders}
                  onChange={(e) => setGrpMaxOrders(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.maxWaitWindowLabel}
                </label>
                <input
                  type="number"
                  min={2}
                  max={60}
                  value={grpMaxWaitMin}
                  onChange={(e) => setGrpMaxWaitMin(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.feeSharingRuleLabel}
                </label>
                <select
                  value={grpFeeRule}
                  onChange={(e) => setGrpFeeRule(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-medium"
                >
                  <option value="EQUAL_SPLIT">{translateStatus('EQUAL_SPLIT', language)}</option>
                  <option value="DISTANCE_WEIGHTED">
                    {translateStatus('DISTANCE_WEIGHTED', language)}
                  </option>
                  <option value="BASE_PLUS_MARGINAL">
                    {translateStatus('BASE_PLUS_MARGINAL', language)}
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.routeDiscountFactorLabel}
                </label>
                <input
                  type="number"
                  step={0.02}
                  min={0.35}
                  max={0.95}
                  value={grpDiscountFactor}
                  onChange={(e) => setGrpDiscountFactor(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.minCustomerSavingsLabel}
                </label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={grpMinSavingsPct}
                  onChange={(e) => setGrpMinSavingsPct(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {ex.eligibleSubCitiesLabel}
                </label>
                <input
                  type="text"
                  value={grpEligibleZonesText}
                  onChange={(e) => setGrpEligibleZonesText(e.target.value)}
                  placeholder={ex.eligibleSubCitiesPlaceholder}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#172B3A]/75">
                {ex.eligibleRoadsLabel}
              </label>
              <input
                type="text"
                value={grpEligibleRoadsText}
                onChange={(e) => setGrpEligibleRoadsText(e.target.value)}
                placeholder={ex.eligibleRoadsPlaceholder}
                className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={busyKey === 'group-policy-save'}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
            >
              {busyKey === 'group-policy-save' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {busyKey === 'group-policy-save' ? tc.saving : t.saveGroupPolicyBtn}
            </button>
          </form>

          <div className="space-y-4 rounded-2xl border border-[#172B3A]/10 bg-white p-4 sm:p-6 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#172B3A]/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#172B3A]">
                  {language === 'am'
                    ? `የተሰባሰቡ የመንገድ ማድረሻ ቡድኖች (${deliveryGroups.length})`
                    : language === 'om'
                      ? `Gareewwan Ergaa Daandii Waloo (${deliveryGroups.length})`
                      : `Grouped Road Delivery Batches (${deliveryGroups.length})`}
                </h2>
                <p className="text-xs text-[#172B3A]/65">
                  {language === 'am'
                    ? 'ንቁ የመንገድ መስመሮችን፣ የተቀናጀ ክፍያን እና የደንበኛ ቁጠባን ይቆጣጠሩ ወይም አስቀድመው ይላኩ።'
                    : language === 'om'
                      ? 'Daandiiwwan ergaa, kaffaltii waloo fi qusannoo maamilaa hordofaa ykn dursaa ergaa.'
                      : 'Monitor active road corridors, combined payouts, customer savings, and force dispatch forming batches early when needed.'}
                </p>
              </div>
              <button
                type="button"
                onClick={loadAdminData}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#172B3A]/15 px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {tc.refresh}
              </button>
            </div>

            {deliveryGroups.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#172B3A]/60">{ex.noGroupedBatches}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">{ex.thBatchStatus}</th>
                      <th className="px-3 py-2.5 font-semibold">{ex.thRoadCorridor}</th>
                      <th className="px-3 py-2.5 font-semibold">{ex.thStops}</th>
                      <th className="px-3 py-2.5 font-semibold">{ex.thCombinedFeeSaved}</th>
                      <th className="px-3 py-2.5 font-semibold">{ex.thPartner}</th>
                      <th className="px-3 py-2.5 text-right font-semibold">{ex.thAction}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172B3A]/10">
                    {deliveryGroups.map((g) => (
                      <tr key={g.id} className="hover:bg-[#F4F6F5]/50">
                        <td className="px-3 py-2.5">
                          <p className="font-mono font-bold text-[#172B3A]">{g.groupCode}</p>
                          <p className="text-[11px] font-semibold text-[#176B52]">
                            {translateStatus(g.status, language)}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-[#172B3A]">{g.roadName}</p>
                          <p className="text-[11px] text-[#172B3A]/60">
                            {g.zoneName || 'Addis Ababa'} · {g.totalRouteDistanceKm || '—'} km
                          </p>
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums">
                          {g.memberCount}/{g.maxCapacity}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums">
                          <p className="font-semibold text-[#172B3A]">
                            {formatEtb(g.combinedRouteFee || 0)}
                          </p>
                          <p className="text-[11px] text-[#176B52]">
                            {ex.savedPrefix} {formatEtb(g.totalSavingsEtb || 0)}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-[11px]">
                          {g.driverName || t.unassigned}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {g.status === 'FORMING' ? (
                            <button
                              type="button"
                              disabled={busyKey === `grp-dispatch-${g.id}`}
                              onClick={() => handleForceDispatchGroup(g.id, g.groupCode)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-[#172B3A] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#176B52] disabled:opacity-60"
                            >
                              {busyKey === `grp-dispatch-${g.id}` && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              {t.forceDispatchBtn}
                            </button>
                          ) : (
                            <span className="font-mono text-[11px] text-[#172B3A]/55">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: GOVERNMENT TAX CONTROL REPORT & ESCROW DISPUTE RESOLUTION */}
      {tab === 'TAX_REPORT' && (
        <div className="space-y-8">
          <div className="rounded-2xl border border-[#172B3A]/10 bg-white p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#172B3A]/10 pb-4">
              <div>
                <h2 className="flex items-center gap-2 font-display text-xl font-bold text-[#172B3A]">
                  <Landmark className="h-5 w-5 text-[#176B52]" />
                  {t.taxReportTitle}
                </h2>
                <p className="mt-1 text-xs text-[#172B3A]/70">{t.taxReportSubtitle}</p>
              </div>
              <div className="flex flex-wrap gap-2 print:hidden">
                <button
                  type="button"
                  disabled={loadingTax}
                  onClick={loadTaxReport}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#172B3A]/15 px-3 py-1.5 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingTax ? 'animate-spin' : ''}`} />
                  {loadingTax ? ex.refreshingBtn : t.refreshReport}
                </button>
                <button
                  type="button"
                  onClick={handleExportTaxCsv}
                  disabled={!taxReport}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#176B52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.exportCsv}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#172B3A] px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {t.printReport}
                </button>
              </div>
            </div>

            {/* Tax Filters */}
            <div className="grid gap-3 sm:grid-cols-4 print:hidden">
              <div>
                <label className="block text-[11px] font-medium text-[#172B3A]/65">
                  {t.fromDate}
                </label>
                <input
                  type="date"
                  value={taxFromDate}
                  onChange={(e) => setTaxFromDate(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#172B3A]/65">
                  {t.toDate}
                </label>
                <input
                  type="date"
                  value={taxToDate}
                  onChange={(e) => setTaxToDate(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#172B3A]/65">
                  {t.paymentChannel}
                </label>
                <select
                  value={taxPaymentFilter}
                  onChange={(e) => setTaxPaymentFilter(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-2.5 text-xs"
                >
                  <option value="ALL">{t.allPaymentMethods}</option>
                  <option value="CHAPA">{translateStatus('CHAPA', language)}</option>
                  <option value="PAYO">{translateStatus('PAYO', language)}</option>
                  <option value="TELEBIRR">{translateStatus('TELEBIRR', language)}</option>
                  <option value="CBE_BIRR">{translateStatus('CBE_BIRR', language)}</option>
                  <option value="DIGITAL_BANK">{translateStatus('DIGITAL_BANK', language)}</option>
                  <option value="CASH">{translateStatus('CASH', language)}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#172B3A]/65">
                  {t.taxpayerBusiness}
                </label>
                <select
                  value={taxBusinessFilter}
                  onChange={(e) => setTaxBusinessFilter(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-2.5 text-xs"
                >
                  <option value="ALL">{t.allTaxpayers}</option>
                  {businesses.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.businessName} {b.tinNumber ? `(${ex.tinLabel} ${b.tinNumber})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingTax && !taxReport ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#172B3A]/65">
                <Loader2 className="h-4 w-4 animate-spin text-[#176B52]" />
                <span>{t.aggregatingTaxLedger}</span>
              </div>
            ) : (
              taxReport && (
                <>
                  {/* 6 Fiscal KPI Cards */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
                    <div className="rounded-xl border border-[#176B52]/30 bg-emerald-50/40 p-4">
                      <p className="text-[11px] font-medium text-[#172B3A]/70">{t.totalTaxDue}</p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#176B52]">
                        {formatEtb(taxReport.summary.totalTaxDueEtb)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-4">
                      <p className="text-[11px] font-medium text-[#172B3A]/70">{t.vatCollected}</p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#172B3A]">
                        {formatEtb(taxReport.summary.totalVatCollectedEtb)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-4">
                      <p className="text-[11px] font-medium text-[#172B3A]/70">{t.whtCollected}</p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#172B3A]">
                        {formatEtb(taxReport.summary.totalWithholdingTaxEtb)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-4">
                      <p className="text-[11px] font-medium text-[#172B3A]/70">{t.taxableBase}</p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#172B3A]">
                        {formatEtb(taxReport.summary.totalTaxableBaseEtb)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-4">
                      <p className="text-[11px] font-medium text-[#172B3A]/70">
                        {t.digitalCompliance}
                      </p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#176B52]">
                        {taxReport.summary.digitalComplianceRatePercent}%
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-4">
                      <p className="text-[11px] font-medium text-[#172B3A]/70">{t.escrowHeldKpi}</p>
                      <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#172B3A]">
                        {formatEtb(taxReport.summary.escrowHeldTotalEtb)}
                      </p>
                      <p className="font-mono text-[11px] font-semibold text-red-700">
                        {ex.disputesColon} {taxReport.summary.activeDisputeCount}
                      </p>
                    </div>
                  </div>

                  {/* Digital vs Cash Tax Audit Strip */}
                  <div className="grid gap-4 sm:grid-cols-2 text-xs">
                    <div className="rounded-xl border border-[#176B52]/20 bg-emerald-50/30 p-4 flex flex-wrap justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#176B52] break-words">
                          {ex.digitalPaymentsTitle}
                        </p>
                        <p className="text-[#172B3A]/65">
                          {ex.grossTraceableVol} {formatEtb(taxReport.summary.digitalGrossEtb)}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#176B52] break-words">
                          {translateStatus('CHAPA', language)}:{' '}
                          {formatEtb(taxReport.summary.chapaGrossEtb || 0)} ·{' '}
                          {translateStatus('PAYO', language)}:{' '}
                          {formatEtb(taxReport.summary.payoGrossEtb || 0)}
                        </p>
                      </div>
                      <p className="font-mono font-bold text-[#176B52] tabular-nums shrink-0">
                        {taxReport.summary.digitalComplianceRatePercent}% {ex.traceableSuffix}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 flex flex-wrap justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-amber-900">{ex.cashCodTitle}</p>
                        <p className="text-[#172B3A]/65">
                          {ex.grossCashVol} {formatEtb(taxReport.summary.cashGrossEtb)}
                        </p>
                      </div>
                      <p className="font-mono font-bold text-amber-900 tabular-nums shrink-0">
                        {ex.commissionPrefix} {formatEtb(taxReport.summary.totalPlatformCommissionEtb)}
                      </p>
                    </div>
                  </div>
                </>
              )
            )}
          </div>

          {/* Anti-Theft Escrow & Structured Conflict Resolution Queue */}
          <div className="rounded-2xl border border-[#172B3A]/10 bg-white p-4 sm:p-6 space-y-4">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#172B3A]">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              {t.disputesQueueTitle} ({disputedDeliveries.length})
            </h3>
            {disputedDeliveries.length === 0 ? (
              <p className="text-xs text-[#172B3A]/60">{t.noFrozenDisputes}</p>
            ) : (
              <div className="space-y-4">
                {disputedDeliveries.map((d) => (
                  <div
                    key={d.id}
                    className="space-y-3 rounded-xl border border-red-200 bg-red-50/40 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <p className="font-mono font-bold text-[#172B3A]">
                          {d.trackingCode} · {d.pickupLocation} → {d.destinationLocation}
                        </p>
                        <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                          <span className="rounded bg-red-100 px-2 py-0.5 font-semibold text-red-800">
                            {ex.categoryColon}{' '}
                            {translateStatus(d.conflictCategory || 'HANDOVER_DISPUTE', language)}
                          </span>
                          <span className="rounded bg-white px-2 py-0.5 font-semibold text-[#172B3A]">
                            {ex.raisedByColon}{' '}
                            {translateRole(d.conflictRaisedByRole || 'PARTY', language)}
                          </span>
                          <span className="rounded bg-white px-2 py-0.5 font-semibold text-[#176B52]">
                            {ex.statusColon} {translateStatus(d.conflictStatus || 'OPEN', language)}
                          </span>
                        </div>
                      </div>
                      <div className="font-mono font-bold text-red-800">
                        {ex.escrowFrozenColon} {formatEtb(d.escrowAmount || d.totalFee)} ·{' '}
                        {ex.valueColon} {formatEtb(d.declaredValue || 0)}
                      </div>
                    </div>

                    <p className="text-red-900">
                      <strong>{ex.claimColon}</strong>{' '}
                      {d.disputeReason || ex.disputeReportedFallback}
                    </p>
                    {d.conflictCounterStatement && (
                      <p className="rounded-lg border border-[#172B3A]/15 bg-white p-2.5 text-[#172B3A]">
                        <strong>{ex.counterStatementColon}</strong> {d.conflictCounterStatement}
                      </p>
                    )}

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <input
                        type="text"
                        value={conflictNotes[d.id] || ''}
                        onChange={(e) =>
                          setConflictNotes((prev) => ({ ...prev, [d.id]: e.target.value }))
                        }
                        placeholder={ex.conflictNotePlaceholder}
                        className="h-10 flex-1 rounded-lg border border-[#172B3A]/15 bg-white px-3 text-xs"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyKey?.startsWith(`conflict-${d.id}-`)}
                          onClick={() => handleResolveConflict(d.id, 'REFUND_SENDER')}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                        >
                          {busyKey === `conflict-${d.id}-REFUND_SENDER` && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          {t.resolveRefund}
                        </button>
                        <button
                          type="button"
                          disabled={busyKey?.startsWith(`conflict-${d.id}-`)}
                          onClick={() => handleResolveConflict(d.id, 'RELEASE_DRIVER')}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#176B52] px-3 py-1.5 font-semibold text-white hover:bg-[#125641] disabled:opacity-50"
                        >
                          {busyKey === `conflict-${d.id}-RELEASE_DRIVER` && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          {t.resolveRelease}
                        </button>
                        <button
                          type="button"
                          disabled={busyKey?.startsWith(`conflict-${d.id}-`)}
                          onClick={() => handleResolveConflict(d.id, 'SPLIT_SETTLEMENT')}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#F4A62A] px-3 py-1.5 font-bold text-[#172B3A] disabled:opacity-50"
                        >
                          {busyKey === `conflict-${d.id}-SPLIT_SETTLEMENT` && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          {ex.splitSettlementBtn}
                        </button>
                        <button
                          type="button"
                          disabled={busyKey?.startsWith(`conflict-${d.id}-`)}
                          onClick={() => handleResolveConflict(d.id, 'REASSIGN_DRIVER')}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#172B3A] px-3 py-1.5 font-semibold text-white disabled:opacity-50"
                        >
                          {busyKey === `conflict-${d.id}-REASSIGN_DRIVER` && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          {ex.reassignDriverBtn}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Registered Taxpayer Breakdown */}
          {taxReport && (
            <div className="rounded-2xl border border-[#172B3A]/10 bg-white overflow-hidden">
              <div className="border-b border-[#172B3A]/10 px-5 py-4">
                <h3 className="font-display text-base font-bold text-[#172B3A]">
                  {t.taxpayerBreakdownTitle}
                </h3>
              </div>

              {/* Mobile Cards (< md) */}
              <div className="divide-y divide-[#172B3A]/10 md:hidden">
                {taxReport.taxpayers.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[#172B3A]/60">{ex.noTaxableTx}</p>
                ) : (
                  taxReport.taxpayers.map((tp, idx) => (
                    <div key={`mtp-${idx}`} className="p-4 space-y-1.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold text-[#172B3A]">{tp.businessName}</span>
                        <span className="font-mono font-bold text-[#176B52]">
                          {formatEtb(tp.totalTaxDue)}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[#172B3A]/65">
                        {ex.tinLabel}: {tp.tinNumber || 'PENDING-TIN'} · {tp.transactionCount}{' '}
                        {ex.txShort} · {ex.baseColon} {formatEtb(tp.taxableAmount)}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                    <tr>
                      <th className="px-4 py-3 font-semibold">{ex.thTaxpayerEntity}</th>
                      <th className="px-4 py-3 font-semibold">{ex.thTinLicense}</th>
                      <th className="px-4 py-3 font-semibold text-right">{ex.thTxCount}</th>
                      <th className="px-4 py-3 font-semibold text-right">{ex.thTaxableBase}</th>
                      <th className="px-4 py-3 font-semibold text-right">{ex.thVat15}</th>
                      <th className="px-4 py-3 font-semibold text-right">{ex.thWht2}</th>
                      <th className="px-4 py-3 font-semibold text-right">{ex.thTotalTaxDue}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172B3A]/10">
                    {taxReport.taxpayers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-[#172B3A]/60">
                          {ex.noTaxableTx}
                        </td>
                      </tr>
                    ) : (
                      taxReport.taxpayers.map((tp, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#172B3A]">{tp.businessName}</p>
                            <p className="text-[#172B3A]/60">{tp.subCity}</p>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px]">
                            <p>
                              {ex.tinLabel}: {tp.tinNumber || 'PENDING-TIN'}
                            </p>
                            <p className="text-[#172B3A]/55">{tp.licenseNumber}</p>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {tp.transactionCount}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatEtb(tp.taxableAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatEtb(tp.vatAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatEtb(tp.withholdingTaxAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#176B52]">
                            {formatEtb(tp.totalTaxDue)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Itemized Government Fiscal Receipt Ledger */}
          {taxReport && (
            <div className="rounded-2xl border border-[#172B3A]/10 bg-white overflow-hidden">
              <div className="border-b border-[#172B3A]/10 px-5 py-4">
                <h3 className="font-display text-base font-bold text-[#172B3A]">
                  {t.fiscalLedgerTitle} ({taxReport.ledger.length})
                </h3>
              </div>

              {/* Mobile Cards (< md) */}
              <div className="divide-y divide-[#172B3A]/10 md:hidden">
                {taxReport.ledger.map((row) => (
                  <div key={`mled-${row.id}`} className="p-4 space-y-1.5 text-xs">
                    <div className="flex flex-wrap justify-between gap-2 font-mono">
                      <span className="font-semibold text-[#172B3A] break-all">
                        {row.fiscalReceiptNumber || `NY-REC-${row.id}`}
                      </span>
                      <span className="font-bold text-[#176B52] shrink-0">
                        {formatEtb(row.vatAmount + row.withholdingTaxAmount)}
                      </span>
                    </div>
                    <p className="text-[#172B3A]/80 break-words">
                      {row.businessName} · {translateStatus(row.transactionType, language)} ·{' '}
                      {translateStatus(row.paymentMethod, language)}
                    </p>
                    <p className="font-mono text-[11px] text-[#172B3A]/60 break-words">
                      {ex.baseColon} {formatEtb(row.taxableAmount)} · {ex.thVatShort}:{' '}
                      {formatEtb(row.vatAmount)}
                    </p>
                  </div>
                ))}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                    <tr>
                      <th className="px-4 py-3 font-semibold">{ex.thFiscalReceipt}</th>
                      <th className="px-4 py-3 font-semibold">{ex.thTxRefSource}</th>
                      <th className="px-4 py-3 font-semibold">{ex.thTaxpayerTin}</th>
                      <th className="px-4 py-3 font-semibold">{ex.thPaymentSplit}</th>
                      <th className="px-4 py-3 font-semibold text-right">{ex.thTaxable}</th>
                      <th className="px-4 py-3 font-semibold text-right">{ex.thVatShort}</th>
                      <th className="px-4 py-3 font-semibold text-right">{ex.thWhtShort}</th>
                      <th className="px-4 py-3 font-semibold text-right">{ex.thTotalTax}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172B3A]/10">
                    {taxReport.ledger.map((row) => (
                      <tr key={row.id}>
                        <td className="px-4 py-3 font-mono font-semibold text-[#172B3A]">
                          <p>{row.fiscalReceiptNumber || `NY-REC-${row.id}`}</p>
                          <p className="text-[10px] text-[#172B3A]/55">{row.taxPeriod}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">
                          <p>{row.transactionRef}</p>
                          <p className="text-[#172B3A]/55">
                            {translateStatus(row.transactionType, language)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#172B3A]">{row.businessName}</p>
                          <p className="font-mono text-[10px] text-[#172B3A]/55">
                            {ex.tinLabel}: {row.tinNumber || ex.platformFallback}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">
                          <p className="font-semibold text-[#172B3A]">
                            {translateStatus(row.gateway || row.paymentMethod, language)}
                          </p>
                          {row.providerPayoutAccount && (
                            <p className="text-[10px] text-[#176B52] truncate max-w-[200px]">
                              {ex.providerColon} {row.providerPayoutAccount}
                            </p>
                          )}
                          {row.platformCommissionAccount && (
                            <p className="text-[10px] text-[#172B3A]/55 truncate max-w-[200px]">
                              {ex.commColon} {row.platformCommissionAccount}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {formatEtb(row.taxableAmount)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {formatEtb(row.vatAmount)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {formatEtb(row.withholdingTaxAmount)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#176B52]">
                          {formatEtb(row.vatAmount + row.withholdingTaxAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'AUDIT' && (
        <div className="rounded-2xl border border-[#172B3A]/10 bg-white overflow-hidden">
          <div className="border-b border-[#172B3A]/10 px-5 py-4">
            <h2 className="font-display text-base font-semibold text-[#172B3A]">
              {t.auditLogsTitle} ({auditLogs.length})
            </h2>
          </div>
          <div className="divide-y divide-[#172B3A]/10 md:hidden">
            {auditLogs.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-[#172B3A]/60">{t.noAuditLogs}</p>
            ) : (
              auditLogs.map((log) => (
                <div key={`maudit-${log.id}`} className="p-4 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#172B3A]">{log.action}</span>
                    <span className="font-mono text-[11px] text-[#176B52]">
                      {log.entityType} #{log.entityId}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[#172B3A]/60">
                    {new Date(log.createdAt).toLocaleString()}
                  </p>
                  <p className="font-mono text-[11px] text-[#172B3A]/75 break-all">
                    {JSON.stringify(log.details || {})}
                  </p>
                </div>
              ))
            )}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-[#172B3A]/10 bg-[#F4F6F5] text-[#172B3A]/70">
                <tr>
                  <th className="px-4 py-3 font-semibold">{ex.thTimestamp}</th>
                  <th className="px-4 py-3 font-semibold">{ex.thAction}</th>
                  <th className="px-4 py-3 font-semibold">{ex.thEntity}</th>
                  <th className="px-4 py-3 font-semibold">{ex.thDetails}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172B3A]/10">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-[#172B3A]/60">
                      {t.noAuditLogs}
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-3 font-mono text-[#172B3A]/65">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#172B3A]">{log.action}</td>
                      <td className="px-4 py-3 font-mono">
                        {log.entityType} #{log.entityId}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#172B3A]/70">
                        {JSON.stringify(log.details || {})}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {previewImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B3A]/70 p-3 sm:p-4">
          <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-[#172B3A]/10 px-4 sm:px-5 py-3">
              <p className="font-display text-sm font-semibold text-[#172B3A] truncate">
                {previewImage.title}
              </p>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label={ex.closePreviewAria}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-[#F4F6F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto bg-[#F4F6F5] p-3 sm:p-4">
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-[70vh] w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
