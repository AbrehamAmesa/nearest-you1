import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Landmark,
  Loader2,
  Receipt,
  ShieldCheck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { paymentApi } from '../api/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  AccountSnapshot,
  DeliveryPaymentSummary,
  PaymentTransactionRecord,
} from '../types/nearestyou.ts';
import { formatEtb } from '../utils/geo.ts';
import { TRANSLATIONS, type AppLanguage } from '../utils/i18n.ts';

export interface PaymentReferenceLookup {
  transactionType: 'ORDER' | 'BOOKING' | 'DELIVERY' | 'RIDE';
  referenceId: number;
  referenceCode: string;
  title?: string;
  customerName?: string | null;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  grossAmount?: number | string | null;
  taxAmount?: number | string | null;
  escrowStatus?: string | null;
  createdAt?: string | null;
  deliveryMode?: string | null;
  originalDeliveryFee?: number | string | null;
  sharedDeliveryFee?: number | string | null;
  deliverySavings?: number | string | null;
  roadName?: string | null;
}

interface PaymentDetailsModalProps {
  open: boolean;
  language?: AppLanguage;
  transaction?: PaymentTransactionRecord | null;
  txRef?: string | null;
  lookup?: PaymentReferenceLookup | null;
  deliverySummary?: DeliveryPaymentSummary | null;
  viewerRole?: 'RECEIVER' | 'PAYER' | 'PARCEL_RECEIVER' | 'ADMIN';
  onClose: () => void;
}

const DETAILS_COPY: Record<
  AppLanguage,
  {
    titlePrefix: string;
    closeAria: string;
    subtitleParcel: string;
    subtitlePayer: string;
    subtitleReceiver: string;
    loading: string;
    loadError: string;
    paidVerifiedVia: string;
    paymentStatusLabel: string;
    referenceLabel: string;
    escrowLabel: string;
    grossPaid: string;
    groupApplied: string;
    groupFeeReduced: (orig: string, shared: string) => string;
    savedPrefix: string;
    grossVatCard: string;
    includesVat: string;
    yourNetSales: string;
    providerNetSales: string;
    platformCommission: string;
    txVerificationHeading: string;
    senderPayer: string;
    paidTimestamp: string;
    txRefLabel: string;
    settlementIdLabel: string;
    payerReceiptRefLabel: string;
    receiverPayoutAccount: string;
    platformCommissionPool: string;
    pendingSetup: string;
    submittedProof: string;
    directSettledNote: (gw: string, status: string) => string;
    copy: string;
    bankPrefix: string;
    acctPrefix: string;
    accountPrefix: string;
    telebirrPrefix: string;
    payoHandlePrefix: string;
    chapaSubaccountPrefix: string;
    customerFallback: string;
  }
> = {
  en: {
    titlePrefix: 'Payment Details',
    closeAria: 'Close payment details',
    subtitleParcel: 'Verified payment confirmation for your incoming parcel',
    subtitlePayer: 'Verified payment receipt and transaction confirmation',
    subtitleReceiver: 'Verified incoming payment receipt and settlement breakdown',
    loading: 'Loading verified payment details...',
    loadError: 'Could not load payment details.',
    paidVerifiedVia: 'Paid & Verified via',
    paymentStatusLabel: 'Payment Status:',
    referenceLabel: 'Reference:',
    escrowLabel: 'Escrow:',
    grossPaid: 'Gross Paid',
    groupApplied: 'Smart Group Delivery Applied',
    groupFeeReduced: (orig, shared) =>
      `Standard fee ${orig} reduced to shared fee ${shared}`,
    savedPrefix: 'Saved',
    grossVatCard: 'Gross Amount & VAT',
    includesVat: 'Includes Tax/VAT:',
    yourNetSales: 'Your Net Sales',
    providerNetSales: 'Provider Net Sales',
    platformCommission: 'Platform Commission',
    txVerificationHeading: 'Transaction & Payer Verification',
    senderPayer: 'Sender / Payer',
    paidTimestamp: 'Paid / Settled Timestamp',
    txRefLabel: 'Gateway Tx Reference',
    settlementIdLabel: 'Settlement ID',
    payerReceiptRefLabel: 'Payer Receipt / FT Reference',
    receiverPayoutAccount: 'Receiver Payout Account',
    platformCommissionPool: 'Platform Commission Pool',
    pendingSetup: 'Pending account setup',
    submittedProof: 'Submitted Transfer Receipt Proof',
    directSettledNote: (gw, status) =>
      `Settled directly via ${gw} (${status}). Chapa & Payo receipts include full gateway reference IDs when processed via online checkout.`,
    copy: 'Copy',
    bankPrefix: 'Bank:',
    acctPrefix: 'Acct',
    accountPrefix: 'Account:',
    telebirrPrefix: 'Telebirr:',
    payoHandlePrefix: 'Payo Handle:',
    chapaSubaccountPrefix: 'Chapa Subaccount:',
    customerFallback: 'Customer',
  },
  am: {
    titlePrefix: 'የክፍያ ዝርዝር',
    closeAria: 'የክፍያ ዝርዝር ዝጋ',
    subtitleParcel: 'ለሚመጣልዎ እቃ የተረጋገጠ የክፍያ ማረጋገጫ',
    subtitlePayer: 'የተረጋገጠ የክፍያ ደረሰኝ እና የግብይት ማረጋገጫ',
    subtitleReceiver: 'የተረጋገጠ ገቢ ክፍያ ደረሰኝ እና የስሌት ዝርዝር',
    loading: 'የተረጋገጡ የክፍያ ዝርዝሮችን በመጫን ላይ...',
    loadError: 'የክፍያ ዝርዝርን መጫን አልተቻለም።',
    paidVerifiedVia: 'ተከፍሎ የተረጋገጠው በ',
    paymentStatusLabel: 'የክፍያ ሁኔታ:',
    referenceLabel: 'መለያ:',
    escrowLabel: 'ኤስክሮ:',
    grossPaid: 'ጠቅላላ የተከፈለ',
    groupApplied: 'ብልጥ የጋራ መላኪያ ተግብሯል',
    groupFeeReduced: (orig, shared) =>
      `መደበኛው ${orig} ክፍያ ወደ ${shared} የጋራ ክፍያ ቀንሷል`,
    savedPrefix: 'ተቆጥቧል',
    grossVatCard: 'ጠቅላላ መጠን እና VAT',
    includesVat: 'ታክስ/VAT ያካትታል:',
    yourNetSales: 'የእርስዎ የተጣራ ሽያጭ',
    providerNetSales: 'የአገልግሎት ሰጪው የተጣራ ሽያጭ',
    platformCommission: 'የመድረኩ ኮሚሽን',
    txVerificationHeading: 'የግብይት እና የከፋይ ማረጋገጫ',
    senderPayer: 'ላኪ / ከፋይ',
    paidTimestamp: 'የተከፈለበት ሰዓት',
    txRefLabel: 'የክፍያ መለያ ቁጥር (Tx Ref)',
    settlementIdLabel: 'የክፍያ ማስተላለፊያ መለያ',
    payerReceiptRefLabel: 'የከፋይ ደረሰኝ / FT ቁጥር',
    receiverPayoutAccount: 'የተቀባዩ የክፍያ ሂሳብ',
    platformCommissionPool: 'የመድረኩ ኮሚሽን ሂሳብ',
    pendingSetup: 'የሂሳብ ማዋቀር በመጠባበቅ ላይ',
    submittedProof: 'የቀረበ የዝውውር ደረሰኝ ምስል',
    directSettledNote: (gw, status) =>
      `በ${gw} (${status}) ተከፍሏል። በኦንላይን Chapa እና Payo የተፈጸሙ ክፍያዎች ሙሉ የባንክ መለያ ቁጥር ይይዛሉ።`,
    copy: 'ቅዳ',
    bankPrefix: 'ባንክ:',
    acctPrefix: 'ሂሳብ',
    accountPrefix: 'ሂሳብ:',
    telebirrPrefix: 'ቴሌብር:',
    payoHandlePrefix: 'የPayo መለያ:',
    chapaSubaccountPrefix: 'Chapa ንዑስ ሂሳብ:',
    customerFallback: 'ደንበኛ',
  },
  om: {
    titlePrefix: 'Bal’ina Kaffaltii',
    closeAria: 'Bal’ina kaffaltii cufi',
    subtitleParcel: 'Mirkaneessa kaffaltii mi’a gara kee dhufuuf taasifame',
    subtitlePayer: 'Nagahee kaffaltii mirkanaa’ee fi mirkaneessa daldalaa',
    subtitleReceiver: 'Nagahee galii mirkanaa’ee fi addaan baafannaa kaffaltii',
    loading: 'Bal’ina kaffaltii mirkanaa’e fe’aa jira...',
    loadError: 'Bal’ina kaffaltii fe’uun hin danda’amne.',
    paidVerifiedVia: 'Kaffalamee Mirkanaa’eera:',
    paymentStatusLabel: 'Haala Kaffaltii:',
    referenceLabel: 'Ibsaa:',
    escrowLabel: 'Eeskroo:',
    grossPaid: 'Ida’ama Kaffalame',
    groupApplied: 'Ergaan Garee Qaroon Hojiirra Ooleera',
    groupFeeReduced: (orig, shared) =>
      `Kaffaltiin idilee ${orig} gara qooddii ${shared}tti hir’ateera`,
    savedPrefix: 'Qusatame',
    grossVatCard: 'Ida’ama Waliigalaa & VAT',
    includesVat: 'Gibira/VAT dabalata:',
    yourNetSales: 'Gurgurtaa Qulqulluu Kee',
    providerNetSales: 'Gurgurtaa Qulqulluu Kennituu',
    platformCommission: 'Koomishinii Sirnaa',
    txVerificationHeading: 'Mirkaneessa Daldalaa & Kaffalaa',
    senderPayer: 'Ergaa / Kaffalaa',
    paidTimestamp: 'Yeroo Kaffalame',
    txRefLabel: 'Ibsaa Kaffaltii (Tx Ref)',
    settlementIdLabel: 'Eenyummeessa Kaffaltii',
    payerReceiptRefLabel: 'Nagahee Kaffalaa / FT',
    receiverPayoutAccount: 'Akkaawuntii Kaffaltii Fudhataa',
    platformCommissionPool: 'Kuusaa Koomishinii Sirnaa',
    pendingSetup: 'Qindaa’ina akkaawuntii eeggataa jira',
    submittedProof: 'Ragaa Nagahee Dabarsaa Dhiyaate',
    directSettledNote: (gw, status) =>
      `Kallattiin karaa ${gw} (${status}) xumurameera. Nagaheewwan Chapa fi Payo ibsaa guutuu of keessaa qabu.`,
    copy: 'Garagalchi',
    bankPrefix: 'Baankii:',
    acctPrefix: 'Herrega',
    accountPrefix: 'Herrega:',
    telebirrPrefix: 'Telebirr:',
    payoHandlePrefix: 'Handle Payo:',
    chapaSubaccountPrefix: 'Chapa Subaccount:',
    customerFallback: 'Maamila',
  },
};

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderAccountDetails(
  snapshot: AccountSnapshot | null | undefined,
  copy: (typeof DETAILS_COPY)['en']
) {
  if (!snapshot) {
    return <p className="text-[11px] text-[#172B3A]/60">{copy.pendingSetup}</p>;
  }
  const holder = snapshot.accountName || snapshot.accountHolderName || snapshot.ownerLabel;
  return (
    <div className="space-y-1 text-[11px] text-[#172B3A]/85">
      {holder && <p className="font-semibold text-[#172B3A]">{holder}</p>}
      {snapshot.bankName && (
        <p>
          {copy.bankPrefix} <span className="font-medium">{snapshot.bankName}</span>
          {snapshot.accountNumber ? ` · ${copy.acctPrefix} ${snapshot.accountNumber}` : ''}
        </p>
      )}
      {!snapshot.bankName && snapshot.accountNumber && (
        <p>{copy.accountPrefix} {snapshot.accountNumber}</p>
      )}
      {snapshot.telebirrNumber && <p>{copy.telebirrPrefix} {snapshot.telebirrNumber}</p>}
      {snapshot.payoAccountHandle && <p>{copy.payoHandlePrefix} {snapshot.payoAccountHandle}</p>}
      {snapshot.chapaSubaccountId && (
        <p className="font-mono text-[10px] text-[#176B52]">
          {copy.chapaSubaccountPrefix} {snapshot.chapaSubaccountId}
        </p>
      )}
      {snapshot.chapaSettlementLabel && <p>{snapshot.chapaSettlementLabel}</p>}
      {snapshot.summaryLabel && !snapshot.bankName && !snapshot.telebirrNumber && !snapshot.payoAccountHandle && (
        <p className="text-[#172B3A]/70">{snapshot.summaryLabel}</p>
      )}
    </div>
  );
}

export const PaymentDetailsModal: React.FC<PaymentDetailsModalProps> = ({
  open,
  language = 'en',
  transaction: propTx,
  txRef,
  lookup,
  deliverySummary,
  viewerRole = 'RECEIVER',
  onClose,
}) => {
  const copy = DETAILS_COPY[language];
  const tc = TRANSLATIONS[language].common;
  const { dbUser } = useAuth();
  const canViewCommission = viewerRole === 'ADMIN' || Boolean(dbUser?.isAdmin);
  const [fetchedTx, setFetchedTx] = useState<PaymentTransactionRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setFetchedTx(null);
      setErrorMsg(null);
      setLoading(false);
      return;
    }
    if (propTx) {
      setFetchedTx(propTx);
      setErrorMsg(null);
      setLoading(false);
      return;
    }
    if (deliverySummary) {
      setFetchedTx(null);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    if (txRef) {
      setLoading(true);
      setErrorMsg(null);
      paymentApi
        .getByTxRef(txRef)
        .then((res) => {
          if (!cancelled) setFetchedTx(res.data as PaymentTransactionRecord);
        })
        .catch((err: any) => {
          if (!cancelled) {
            setErrorMsg(err?.response?.data?.error || copy.loadError);
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else if (lookup) {
      setLoading(true);
      setErrorMsg(null);
      paymentApi
        .getByReference(lookup.transactionType, lookup.referenceId)
        .then((res) => {
          if (cancelled) return;
          const rows: PaymentTransactionRecord[] = Array.isArray(res.data) ? res.data : [];
          const best = rows.find((r) => r.status === 'PAID') || rows[0] || null;
          setFetchedTx(best);
        })
        .catch((err: any) => {
          if (!cancelled) {
            setErrorMsg(err?.response?.data?.error || copy.loadError);
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [open, propTx, txRef, lookup?.transactionType, lookup?.referenceId, deliverySummary, copy.loadError]);

  if (!open) return null;

  const activeTx = propTx || fetchedTx;

  const handleCopy = (key: string, val?: string | null) => {
    if (!val || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(val).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    });
  };

  // Resolve unified display model whether backed by PaymentTransactionRecord, DeliveryPaymentSummary, or fallback lookup
  const statusUpper = (
    activeTx?.status ||
    deliverySummary?.paymentStatus ||
    lookup?.paymentStatus ||
    'PENDING'
  ).toUpperCase();
  const isPaid =
    statusUpper === 'PAID' ||
    statusUpper === 'SUCCESSFUL' ||
    statusUpper === 'RELEASED';

  const gatewayLabel =
    activeTx?.gateway ||
    deliverySummary?.gateway ||
    deliverySummary?.paymentMethod ||
    lookup?.paymentMethod ||
    'DIGITAL';
  const gatewayMode = activeTx?.gatewayMode || deliverySummary?.gatewayMode || null;
  const displayTxRef = activeTx?.txRef || deliverySummary?.txRef || txRef || null;
  const displayRefCode =
    activeTx?.referenceCode || deliverySummary?.referenceCode || lookup?.referenceCode || '—';
  const displayType =
    activeTx?.transactionType || lookup?.transactionType || 'DELIVERY';
  const grossAmount = Number(
    activeTx?.grossAmount ?? deliverySummary?.grossAmount ?? lookup?.grossAmount ?? 0
  );
  const taxAmount = Number(
    activeTx?.taxAmount ?? deliverySummary?.taxAmount ?? lookup?.taxAmount ?? 0
  );
  const commissionAmount =
    activeTx?.commissionAmount != null
      ? Number(activeTx.commissionAmount)
      : deliverySummary?.commissionAmount != null
        ? Number(deliverySummary.commissionAmount)
        : null;
  const providerAmount =
    activeTx?.providerAmount != null
      ? Number(activeTx.providerAmount)
      : deliverySummary?.providerAmount != null
        ? Number(deliverySummary.providerAmount)
        : null;
  const paidAt = activeTx?.paidAt || deliverySummary?.paidAt || lookup?.createdAt || null;
  const customerName =
    activeTx?.customerName || deliverySummary?.customerName || lookup?.customerName || copy.customerFallback;
  const customerEmail = activeTx?.customerEmail || deliverySummary?.customerEmail || null;
  const gatewayTransactionId =
    activeTx?.gatewayTransactionId || deliverySummary?.gatewayTransactionId || null;
  const payerReceiptRef =
    activeTx?.payerReceiptReference || deliverySummary?.payerReceiptReference || null;
  const payerReceiptImg =
    activeTx?.payerReceiptImageUrl || deliverySummary?.payerReceiptImageUrl || null;
  const providerSnap =
    activeTx?.providerPayoutAccountSnapshot || deliverySummary?.providerPayoutAccountSnapshot || null;
  const platformSnap =
    activeTx?.platformCommissionAccountSnapshot ||
    deliverySummary?.platformCommissionAccountSnapshot ||
    null;
  const commissionLegStatus =
    activeTx?.commissionLegStatus || deliverySummary?.commissionLegStatus || null;
  const providerLegStatus =
    activeTx?.providerLegStatus || deliverySummary?.providerLegStatus || null;
  const escrowStatus = deliverySummary?.escrowStatus || lookup?.escrowStatus || null;

  return (
    <div
      className="fixed inset-0 z-[1250] flex items-center justify-center overflow-y-auto bg-[#172B3A]/65 p-3 sm:p-5 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-auto flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#172B3A]/15 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#172B3A]/10 bg-[#172B3A] px-4 py-3.5 sm:px-5 sm:py-4 text-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#176B52] text-white">
                <Receipt className="h-4 w-4" />
              </span>
              <h2 className="break-words font-display text-base font-bold sm:text-lg">
                {copy.titlePrefix} · {displayRefCode}
              </h2>
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                  isPaid
                    ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/30'
                    : 'bg-amber-400/20 text-amber-200 border border-amber-300/30'
                }`}
              >
                {statusUpper}
              </span>
            </div>
            <p className="mt-1 text-xs text-white/75">
              {viewerRole === 'PARCEL_RECEIVER'
                ? copy.subtitleParcel
                : viewerRole === 'PAYER'
                  ? copy.subtitlePayer
                  : copy.subtitleReceiver}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeAria}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-[#172B3A]/70">
              <Loader2 className="h-6 w-6 animate-spin text-[#176B52]" />
              <p>{copy.loading}</p>
            </div>
          ) : errorMsg ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
              {errorMsg}
            </div>
          ) : (
            <>
              {/* Top Status & Amount Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#176B52]/25 bg-emerald-50/50 p-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 font-semibold text-[#176B52]">
                    {isPaid ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0 text-amber-700" />
                    )}
                    <span>
                      {isPaid
                        ? `${copy.paidVerifiedVia} ${gatewayLabel}${gatewayMode ? ` (${gatewayMode})` : ''}`
                        : `${copy.paymentStatusLabel} ${statusUpper} (${gatewayLabel})`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#172B3A]/75">
                    {displayType} {copy.referenceLabel} <strong className="font-mono">{displayRefCode}</strong>
                    {escrowStatus ? ` · ${copy.escrowLabel} ${escrowStatus}` : ''}
                  </p>
                </div>

                <div className="text-left sm:text-right font-mono">
                  <p className="text-[10px] uppercase tracking-wide text-[#172B3A]/60">
                    {copy.grossPaid}
                  </p>
                  <p className="text-xl font-bold tabular-nums text-[#172B3A]">
                    {formatEtb(grossAmount)}
                  </p>
                </div>
              </div>

              {lookup?.deliveryMode === 'GROUP' && Number(lookup.deliverySavings || 0) > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#176B52]/25 bg-emerald-50/40 px-4 py-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#176B52]">
                      {copy.groupApplied}{lookup.roadName ? ` · ${lookup.roadName}` : ''}
                    </p>
                    <p className="text-[11px] text-[#172B3A]/70">
                      {copy.groupFeeReduced(
                        formatEtb(lookup.originalDeliveryFee || 0),
                        formatEtb(lookup.sharedDeliveryFee || 0)
                      )}
                    </p>
                  </div>
                  <span className="font-mono font-bold tabular-nums text-[#176B52]">
                    {copy.savedPrefix} {formatEtb(lookup.deliverySavings || 0)}
                  </span>
                </div>
              )}

              {/* Financial Breakdown */}
              {(() => {
                const showProviderNet =
                  providerAmount !== null &&
                  viewerRole !== 'PARCEL_RECEIVER' &&
                  (viewerRole === 'RECEIVER' || canViewCommission);
                const showCommission =
                  canViewCommission &&
                  commissionAmount !== null &&
                  viewerRole !== 'PARCEL_RECEIVER';
                const colClass =
                  showProviderNet && showCommission
                    ? 'sm:grid-cols-3'
                    : showProviderNet || showCommission
                      ? 'sm:grid-cols-2'
                      : 'grid-cols-1';
                return (
                  <div className={`grid gap-3 ${colClass}`}>
                    <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/70 p-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#172B3A]/60">
                        {copy.grossVatCard}
                      </p>
                      <p className="mt-1 font-mono text-base font-bold tabular-nums text-[#172B3A]">
                        {formatEtb(grossAmount)}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#172B3A]/65">
                        {copy.includesVat} {formatEtb(taxAmount)}
                      </p>
                    </div>

                    {showProviderNet && (
                      <div className="rounded-xl border border-[#176B52]/25 bg-emerald-50/40 p-3.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#176B52]">
                          {viewerRole === 'RECEIVER' ? copy.yourNetSales : copy.providerNetSales}
                        </p>
                        <p className="mt-1 font-mono text-base font-bold tabular-nums text-[#176B52]">
                          {formatEtb(providerAmount!)}
                        </p>
                        {providerLegStatus && (
                          <p className="mt-0.5 font-mono text-[10px] text-[#176B52]">
                            {providerLegStatus}
                          </p>
                        )}
                      </div>
                    )}

                    {showCommission && (
                      <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/70 p-3.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#172B3A]/60">
                          {copy.platformCommission}
                          {activeTx?.commissionRate != null
                            ? ` (${Number(activeTx.commissionRate).toFixed(2)}%)`
                            : ''}
                        </p>
                        <p className="mt-1 font-mono text-base font-bold tabular-nums text-[#172B3A]">
                          {formatEtb(commissionAmount!)}
                        </p>
                        {commissionLegStatus && (
                          <p className="mt-0.5 font-mono text-[10px] text-[#172B3A]/65">
                            {commissionLegStatus}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Metadata & References */}
              <div className="rounded-xl border border-[#172B3A]/10 bg-white p-4 space-y-2.5">
                <h3 className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wide text-[#172B3A]">
                  <CreditCard className="h-3.5 w-3.5 text-[#176B52]" />
                  {copy.txVerificationHeading}
                </h3>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] text-[#172B3A]/55">{copy.senderPayer}</p>
                    <p className="flex items-center gap-1 font-semibold text-[#172B3A]">
                      <User className="h-3 w-3 text-[#176B52]" />
                      {customerName}
                    </p>
                    {customerEmail && viewerRole !== 'PARCEL_RECEIVER' && (
                      <p className="text-[11px] text-[#172B3A]/65">{customerEmail}</p>
                    )}
                  </div>

                  <div>
                    <p className="text-[10px] text-[#172B3A]/55">{copy.paidTimestamp}</p>
                    <p className="font-mono font-semibold text-[#172B3A]">
                      {formatDateTime(paidAt)}
                    </p>
                  </div>

                  {displayTxRef && (
                    <div className="min-w-0">
                      <p className="text-[10px] text-[#172B3A]/55">{copy.txRefLabel}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="break-all font-mono font-bold text-[#172B3A]">{displayTxRef}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy('txRef', displayTxRef)}
                          className="inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded border border-[#172B3A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#172B3A] hover:bg-[#F4F6F5]"
                        >
                          {copiedKey === 'txRef' ? (
                            <Check className="h-3 w-3 text-[#176B52]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {copy.copy}
                        </button>
                      </div>
                    </div>
                  )}

                  {gatewayTransactionId && (
                    <div className="min-w-0">
                      <p className="text-[10px] text-[#172B3A]/55">
                        {gatewayLabel} {copy.settlementIdLabel}
                      </p>
                      <p className="break-all font-mono font-semibold text-[#172B3A]">
                        {gatewayTransactionId}
                      </p>
                    </div>
                  )}

                  {payerReceiptRef && (
                    <div className="min-w-0">
                      <p className="text-[10px] text-[#172B3A]/55">{copy.payerReceiptRefLabel}</p>
                      <p className="break-all font-mono font-semibold text-[#176B52]">{payerReceiptRef}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Settlement Account Snapshots (hidden for anonymous parcel receiver; Platform Pool hidden for non-admins) */}
              {viewerRole !== 'PARCEL_RECEIVER' && (providerSnap || (canViewCommission && platformSnap)) && (
                <div className={`grid gap-3 ${canViewCommission && platformSnap && providerSnap ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
                  {providerSnap && (
                    <div className="rounded-xl border border-[#176B52]/20 bg-emerald-50/25 p-3.5 space-y-1.5">
                      <p className="flex items-center gap-1.5 font-semibold text-[#176B52]">
                        <Building2 className="h-3.5 w-3.5" />
                        {copy.receiverPayoutAccount}
                      </p>
                      {renderAccountDetails(providerSnap, copy)}
                    </div>
                  )}

                  {canViewCommission && platformSnap && (
                    <div className="rounded-xl border border-[#172B3A]/15 bg-[#F4F6F5]/60 p-3.5 space-y-1.5">
                      <p className="flex items-center gap-1.5 font-semibold text-[#172B3A]">
                        <Landmark className="h-3.5 w-3.5 text-[#176B52]" />
                        {copy.platformCommissionPool}
                      </p>
                      {renderAccountDetails(platformSnap, copy)}
                    </div>
                  )}
                </div>
              )}

              {/* Uploaded Receipt Proof Image if available */}
              {payerReceiptImg && (
                <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5] p-3.5 space-y-2">
                  <p className="flex items-center gap-1.5 font-semibold text-[#172B3A]">
                    <ShieldCheck className="h-4 w-4 text-[#176B52]" />
                    {copy.submittedProof}
                  </p>
                  <img
                    src={payerReceiptImg}
                    alt={copy.submittedProof}
                    className="max-h-72 w-full rounded-lg border border-[#172B3A]/10 bg-white object-contain"
                  />
                </div>
              )}

              {!activeTx && !deliverySummary?.txRef && lookup && (
                <div className="flex items-start gap-2 rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5] p-3 text-[11px] text-[#172B3A]/75">
                  <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-[#176B52]" />
                  <span>
                    {copy.directSettledNote(gatewayLabel, statusUpper)}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end border-t border-[#172B3A]/10 bg-[#F4F6F5] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg bg-[#172B3A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#176B52]"
          >
            {tc.close}
          </button>
        </div>
      </div>
    </div>
  );
};
