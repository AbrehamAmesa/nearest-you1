import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Landmark,
  Loader2,
  ShieldCheck,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { paymentApi } from '../api/index.ts';
import type {
  PaymentGatewayConfig,
  PaymentInitTarget,
  PaymentTransactionRecord,
} from '../types/nearestyou.ts';
import { formatEtb } from '../utils/geo.ts';
import { TRANSLATIONS, type AppLanguage } from '../utils/i18n.ts';
import { compressImageFile } from '../utils/media.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface PaymentGatewayModalProps {
  targets: PaymentInitTarget[];
  language?: AppLanguage;
  onClose: () => void;
  onPaymentSettled: (tx: PaymentTransactionRecord) => void;
  onNotify: (msg: string) => void;
}

const GATEWAY_COPY: Record<
  AppLanguage,
  {
    headerBadge: string;
    closeAria: string;
    vendorSettlements: string;
    completed: string;
    chapaTitle: string;
    chapaDesc: string;
    payoTitle: string;
    payoDesc: string;
    notConfigured: string;
    preparingSession: string;
    providerAccount: string;
    bankLabel: string;
    acctLabel: string;
    accountPending: string;
    commissionAccount: string;
    commissionPoolFallback: string;
    chapaHostedTitle: string;
    chapaHostedDesc: string;
    proceedChapa: string;
    verifyChapa: string;
    chapaMissingKeys: string;
    verifyingChapa: string;
    authorizeVerifyPrefix: string;
    viaChapa: string;
    payoTransferTitle: string;
    awaitingVerification: string;
    paidBadge: string;
    expiredBadge: string;
    payoFlowDesc: string;
    openPayoPage: string;
    payoMissingUrl: string;
    autoConfirmTitle: string;
    autoConfirmDesc: string;
    checkingPayment: string;
    checkStatusNow: string;
    payoNotApprovedYet: string;
    initError: string;
    verifyFailed: string;
    payoStatusError: string;
    payoVerifiedNotify: (txRef: string) => string;
    settledNotify: (gateway: string, txRef: string) => string;
  }
> = {
  en: {
    headerBadge: 'Secure Booking Payment · Chapa & Payo',
    closeAria: 'Close payment modal',
    vendorSettlements: 'Vendor Settlements',
    completed: 'Completed',
    chapaTitle: 'Chapa Checkout',
    chapaDesc: 'Hosted payment page with server-side transaction verification.',
    payoTitle: 'Payo Bank Transfer',
    payoDesc: 'Customer pays by bank transfer; Payo verifies the receipt and notifies Nearest You.',
    notConfigured:
      'Online payments are not configured yet. Add your Chapa test credentials or Payo project API key to the backend environment, then restart the service.',
    preparingSession: 'Preparing secure payment session...',
    providerAccount: 'Service Provider Own Account',
    bankLabel: 'Bank',
    acctLabel: 'Acct',
    accountPending: 'Provider payout account pending setup (escrow tracked).',
    commissionAccount: 'Platform Commission Account',
    commissionPoolFallback: 'Nearest You Platform Commission Pool',
    chapaHostedTitle: 'Chapa Hosted Checkout',
    chapaHostedDesc:
      "Click below to complete your payment on Chapa's hosted checkout page (Telebirr, CBE Birr, Awash, Abyssinia, or Card). Once done, return here and click Verify.",
    proceedChapa: 'Proceed to Chapa Checkout',
    verifyChapa: 'Verify Chapa Payment',
    chapaMissingKeys:
      'Chapa test credentials are not configured on this backend. Add a Chapa TEST secret key to enable the real hosted sandbox checkout. Nearest You will not simulate or mark a payment as successful without provider verification.',
    verifyingChapa: 'Verifying Chapa Split...',
    authorizeVerifyPrefix: 'Authorize & Verify',
    viaChapa: 'via Chapa',
    payoTransferTitle: 'Payo Bank Transfer',
    awaitingVerification: 'AWAITING VERIFICATION',
    paidBadge: 'PAID',
    expiredBadge: 'EXPIRED',
    payoFlowDesc:
      'Payo securely displays the bank account, transfer reference and receipt-upload form. Complete the transfer on the Payo page. Nearest You will confirm this booking only after Payo approves the receipt and sends a valid signed webhook.',
    openPayoPage: 'Open secure Payo payment page',
    payoMissingUrl:
      'Payo has not returned a hosted payment link. Check that PAYO_API_KEY and the Payo project are configured on the backend.',
    autoConfirmTitle: 'Automatic confirmation is enabled.',
    autoConfirmDesc:
      'This window checks the payment status every five seconds. Do not submit a receipt reference here as proof of payment.',
    checkingPayment: 'Checking payment...',
    checkStatusNow: 'Check payment status now',
    payoNotApprovedYet:
      'Payo has not approved this payment yet. This page will continue checking automatically.',
    initError: 'Could not initialize payment session.',
    verifyFailed: 'Chapa verification failed.',
    payoStatusError: 'Could not refresh Payo payment status.',
    payoVerifiedNotify: (txRef) =>
      `Payment verified by Payo (${txRef}). Your booking is now confirmed.`,
    settledNotify: (gw, txRef) =>
      `Payment verified via ${gw} (${txRef}). The payment status has been updated.`,
  },
  am: {
    headerBadge: 'ደህንነቱ የተጠበቀ ክፍያ · Chapa እና Payo',
    closeAria: 'የክፍያ መስኮቱን ዝጋ',
    vendorSettlements: 'የሻጮች ክፍያ',
    completed: 'ተጠናቋል',
    chapaTitle: 'Chapa ክፍያ',
    chapaDesc: 'ከሰርቨር በኩል የሚረጋገጥ ደህንነቱ የተጠበቀ የክፍያ ገጽ።',
    payoTitle: 'Payo የባንክ ዝውውር',
    payoDesc: 'ደንበኛው በባንክ ይልካል፤ Payo ደረሰኙን አረጋግጦ ለNearest You ያሳውቃል።',
    notConfigured:
      'የኦንላይን ክፍያ ገና አልተዋቀረም። እባክዎ የChapa ወይም የPayo መለያ ቁልፎችን በባክኤንድ ውስጥ ያስገቡ።',
    preparingSession: 'ደህንነቱ የተጠበቀ የክፍያ ክፍለ-ጊዜ በማዘጋጀት ላይ...',
    providerAccount: 'የአገልግሎት ሰጪው የራሱ ሂሳብ',
    bankLabel: 'ባንክ',
    acctLabel: 'ሂሳብ',
    accountPending: 'የአገልግሎት ሰጪው የክፍያ ሂሳብ ገና አልተሞላም (በኤስክሮ ይያዛል)።',
    commissionAccount: 'የመድረኩ የኮሚሽን ሂሳብ',
    commissionPoolFallback: 'የNearest You ኮሚሽን መሰብሰቢያ ሂሳብ',
    chapaHostedTitle: 'Chapa ኦንላይን ክፍያ',
    chapaHostedDesc:
      'በChapa ገጽ ላይ በቴሌብር፣ CBE Birr፣ አዋሽ፣ አቢሲኒያ ወይም በካርድ ለመክፈል ከታች ያለውን ይጫኑ። ከጨረሱ በኋላ እዚህ ተመልሰው "አረጋግጥ" የሚለውን ይንኩ።',
    proceedChapa: 'ወደ Chapa ክፍያ ገጽ ሂድ',
    verifyChapa: 'የChapa ክፍያ አረጋግጥ',
    chapaMissingKeys:
      'የChapa መለያ ቁልፎች በባክኤንድ ውስጥ አልተዋቀሩም። ያለ አቅራቢው ማረጋገጫ ክፍያ እንደተፈጸመ አይቆጠርም።',
    verifyingChapa: 'የChapa ክፍያ በማረጋገጥ ላይ...',
    authorizeVerifyPrefix: 'አረጋግጥና ክፈል',
    viaChapa: 'በChapa',
    payoTransferTitle: 'Payo የባንክ ዝውውር',
    awaitingVerification: 'ማረጋገጫ በመጠባበቅ ላይ',
    paidBadge: 'ተከፍሏል',
    expiredBadge: 'ጊዜው አልፏል',
    payoFlowDesc:
      'Payo የባንክ ሂሳቡን፣ የዝውውር መለያውን እና የደረሰኝ መጫኛውን ያሳያል። ዝውውሩን በPayo ገጽ ላይ ያጠናቅቁ፤ Payo ሲያጸድቀው ትዕዛዙ በራሱ ይረጋገጣል።',
    openPayoPage: 'ደህንነቱ የተጠበቀ የPayo ክፍያ ገጽ ክፈት',
    payoMissingUrl: 'Payo የክፍያ ሊንክ አልላከም። PAYO_API_KEY በባክኤንድ ላይ መዋቀሩን ያረጋግጡ።',
    autoConfirmTitle: 'ራስ-ሰር ማረጋገጫ ነቅቷል።',
    autoConfirmDesc:
      'ይህ መስኮት በየ5 ሰከንዱ የክፍያውን ሁኔታ ይፈትሻል። እዚህ ጋር የደረሰኝ ቁጥር ማስገባት አያስፈልግም።',
    checkingPayment: 'ክፍያውን በመፈተሽ ላይ...',
    checkStatusNow: 'የክፍያ ሁኔታ አሁን ፈትሽ',
    payoNotApprovedYet: 'Payo ይህን ክፍያ ገና አላጸደቀውም። ገጹ በራሱ መፈተሹን ይቀጥላል።',
    initError: 'የክፍያ ክፍለ-ጊዜውን መጀመር አልተቻለም።',
    verifyFailed: 'የChapa ማረጋገጫ አልተሳካም።',
    payoStatusError: 'የPayo ክፍያ ሁኔታን ማደስ አልተቻለም።',
    payoVerifiedNotify: (txRef) => `ክፍያው በPayo (${txRef}) ተረጋግጧል። ትዕዛዝዎ ጸድቋል።`,
    settledNotify: (gw, txRef) => `ክፍያው በ${gw} (${txRef}) ተረጋግጧል። ሁኔታው ታድሷል።`,
  },
  om: {
    headerBadge: 'Kaffaltii Nageenya Qabu · Chapa & Payo',
    closeAria: 'Foddaa kaffaltii cufi',
    vendorSettlements: 'Kaffaltii Gurgurtootaa',
    completed: 'Xumurame',
    chapaTitle: 'Kaffaltii Chapa',
    chapaDesc: 'Fuula kaffaltii mirkaneessa sarvarii waliin hojjetu.',
    payoTitle: 'Dabarsa Baankii Payo',
    payoDesc: 'Maamilaan dabarsa baankiitiin kaffala; Payo nagahee mirkaneessee Nearest You beeksisa.',
    notConfigured:
      'Kaffaltiin toora interneetii ammallee hin qindaa’in. Furtuuwwan Chapa ykn Payo gara sirna duubaa dabalaa.',
    preparingSession: 'Waltajjii kaffaltii nageenya qabu qopheessaa jira...',
    providerAccount: 'Akkaawuntii Dhuunfaa Tajaajila Kennituu',
    bankLabel: 'Baankii',
    acctLabel: 'Herrega',
    accountPending: 'Akkaawuntiin kaffaltii kennituu hin qindaa’in (Eeskroo keessatti qabama).',
    commissionAccount: 'Akkaawuntii Koomishinii Sirnaa',
    commissionPoolFallback: 'Akkaawuntii Koomishinii Nearest You',
    chapaHostedTitle: 'Fuula Kaffaltii Chapa',
    chapaHostedDesc:
      'Telebirr, CBE Birr, Awash, Abyssinia ykn kaardiidhaan kaffaluuf armaan gadii tuqaa. Erga xumurtanii asitti deebi’aa "Mirkaneessi" tuqaa.',
    proceedChapa: 'Gara Fuula Kaffaltii Chapa Deemi',
    verifyChapa: 'Kaffaltii Chapa Mirkaneessi',
    chapaMissingKeys:
      'Furtuun yaalii Chapa sirna duubaa irratti hin qindaa’in. Mirkaneessa malee kaffaltiin akka milkaa’etti hin lakkaa’amu.',
    verifyingChapa: 'Kaffaltii Chapa mirkaneessaa jira...',
    authorizeVerifyPrefix: 'Mirkaneessii Kaffali',
    viaChapa: 'Chapa’n',
    payoTransferTitle: 'Dabarsa Baankii Payo',
    awaitingVerification: 'MIRKANEESSA EEGGATAA JIRA',
    paidBadge: 'KAFFALAMEERA',
    expiredBadge: 'YEROO ISAA DARBEERA',
    payoFlowDesc:
      'Payo lakkoofsa baankii, ibsaa fi bakka nagahee itti olkaa’an agarsiisa. Fuula Payo irratti dabarsa xumuraa; yeroo Payo mirkaneessu ajajni ofumaan mirkanaa’a.',
    openPayoPage: 'Fuula kaffaltii Payo nageenya qabu bani',
    payoMissingUrl: 'Payo liinkii kaffaltii hin deebisne. PAYO_API_KEY sirna duubaa irratti mirkaneessaa.',
    autoConfirmTitle: 'Mirkaneessi ofumaan hojjetu banameera.',
    autoConfirmDesc:
      'Foddaan kun sekondii 5-5tti haala kaffaltii ni sakatta’a. Asitti lakkoofsa nagahee hin galchinaa.',
    checkingPayment: 'Kaffaltii sakatta’aa jira...',
    checkStatusNow: 'Haala kaffaltii amma ilaali',
    payoNotApprovedYet: 'Payo ammallee kaffaltii kana hin mirkaneessine. Ofumaan ilaaluu itti fufa.',
    initError: 'Kaffaltii jalqabuun hin danda’amne.',
    verifyFailed: 'Mirkaneessi Chapa hin milkoofne.',
    payoStatusError: 'Haala kaffaltii Payo haaromsuun hin danda’amne.',
    payoVerifiedNotify: (txRef) => `Kaffaltiin Payo (${txRef})n mirkanaa’eera. Qabannaan kee mirkanaa’eera.`,
    settledNotify: (gw, txRef) => `Kaffaltiin karaa ${gw} (${txRef}) mirkanaa’eera.`,
  },
};

export const PaymentGatewayModal: React.FC<PaymentGatewayModalProps> = ({
  targets,
  language = 'en',
  onClose,
  onPaymentSettled,
  onNotify,
}) => {
  const copy = GATEWAY_COPY[language];
  const { dbUser, firebaseUser } = useAuth();
  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedGateway, setSelectedGateway] = useState<'CHAPA' | 'PAYO'>(
    targets[0]?.gateway || 'CHAPA'
  );
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig | null>(null);
  const [txMap, setTxMap] = useState<Record<number, PaymentTransactionRecord>>({});
  const [paidIds, setPaidIds] = useState<Record<number, boolean>>({});
  const [initializing, setInitializing] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Chapa simulator selection when CHAPA_SECRET_KEY is not configured in dev
  const [chapaRail, setChapaRail] = useState<'telebirr' | 'cbebirr' | 'card'>('telebirr');

  // Payo dual-leg receipt state
  const [payoReceiptRef, setPayoReceiptRef] = useState('');
  const [payoReceiptImage, setPayoReceiptImage] = useState('');
  const [providerLegChecked, setProviderLegChecked] = useState(true);
  const [commissionLegChecked, setCommissionLegChecked] = useState(true);
  const [payoNotes, setPayoNotes] = useState('');

  const currentTarget = targets[activeIdx] || null;
  const currentTx = currentTarget ? txMap[activeIdx] || null : null;

  useEffect(() => {
    paymentApi
      .getConfig()
      .then((res) => setGatewayConfig(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (targets.length > 0) {
      setActiveIdx(0);
      setSelectedGateway(targets[0].gateway || 'CHAPA');
      setTxMap({});
      setPaidIds({});
      setErrorMsg(null);
    }
  }, [targets]);

  useEffect(() => {
    if (!gatewayConfig) return;
    const chapaAvailable = gatewayConfig.gateways?.chapa?.enabled !== false;
    const payoAvailable = gatewayConfig.gateways?.payo?.enabled !== false;
    if (selectedGateway === 'CHAPA' && !chapaAvailable && payoAvailable) setSelectedGateway('PAYO');
    else if (selectedGateway === 'PAYO' && !payoAvailable && chapaAvailable) setSelectedGateway('CHAPA');
  }, [gatewayConfig, selectedGateway]);

  const initForCurrentTarget = useCallback(
    async (gw: 'CHAPA' | 'PAYO', idx: number, target: PaymentInitTarget) => {
      setInitializing(true);
      setErrorMsg(null);
      try {
        const res = await paymentApi.initialize({
          gateway: gw,
          transactionType: target.transactionType,
          referenceId: target.referenceId,
          returnUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
          customerEmail: dbUser?.email || firebaseUser?.email || undefined,
          phoneNumber: dbUser?.phoneNumber || undefined,
        });
        const tx: PaymentTransactionRecord = res.data;
        setTxMap((prev) => ({ ...prev, [idx]: tx }));
        if (tx.status === 'PAID') {
          setPaidIds((prev) => ({ ...prev, [idx]: true }));
        }
      } catch (err: any) {
        const msg =
          err?.response?.data?.error ||
          err?.message ||
          copy.initError;
        setErrorMsg(msg);
      } finally {
        setInitializing(false);
      }
    },
    [dbUser?.email, dbUser?.phoneNumber, firebaseUser?.email, copy.initError]
  );

  useEffect(() => {
    if (!currentTarget) return;
    const existing = txMap[activeIdx];
    if (!existing || existing.gateway !== selectedGateway) {
      initForCurrentTarget(selectedGateway, activeIdx, currentTarget);
    }
  }, [activeIdx, selectedGateway, currentTarget, txMap, initForCurrentTarget]);

  useEffect(() => {
    if (!currentTx || currentTx.gateway !== 'PAYO' || currentTx.status !== 'AWAITING_RECEIPT') return;
    const timer = window.setInterval(async () => {
      try {
        const response = await paymentApi.verify(currentTx.txRef);
        const refreshed: PaymentTransactionRecord = response.data;
        setTxMap((prev) => ({ ...prev, [activeIdx]: refreshed }));
        if (refreshed.status === 'PAID') {
          const nextPaid = { ...paidIds, [activeIdx]: true };
          setPaidIds(nextPaid);
          onPaymentSettled(refreshed);
          const nextUnpaidIdx = targets.findIndex((_, i) => i !== activeIdx && !nextPaid[i]);
          if (nextUnpaidIdx >= 0) {
            setActiveIdx(nextUnpaidIdx);
            setSelectedGateway(targets[nextUnpaidIdx].gateway || 'CHAPA');
          } else {
            onNotify(copy.payoVerifiedNotify(refreshed.txRef));
            onClose();
          }
        }
      } catch {
        // Temporary polling failures do not change the payment state.
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [currentTx?.txRef, currentTx?.gateway, currentTx?.status, activeIdx, paidIds, targets, onPaymentSettled, onNotify, onClose, copy]);

  if (!currentTarget) return null;

  const handleCopy = (key: string, val?: string | null) => {
    if (!val || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(val).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    });
  };

  const handleAdvanceOrClose = (settledTx: PaymentTransactionRecord, nextPaidMap: Record<number, boolean>) => {
    onPaymentSettled(settledTx);
    const nextUnpaidIdx = targets.findIndex((_, i) => i !== activeIdx && !nextPaidMap[i]);
    if (nextUnpaidIdx >= 0) {
      setActiveIdx(nextUnpaidIdx);
      setSelectedGateway(targets[nextUnpaidIdx].gateway || selectedGateway);
      setPayoReceiptRef('');
      setPayoReceiptImage('');
      setPayoNotes('');
    } else {
      onNotify(copy.settledNotify(settledTx.gateway, settledTx.txRef));
      onClose();
    }
  };

  const handleVerifyChapa = async () => {
    if (!currentTx) return;
    setProcessing(true);
    setErrorMsg(null);
    try {
      const res = await paymentApi.verify(currentTx.txRef);
      const settled: PaymentTransactionRecord = res.data;
      setTxMap((prev) => ({ ...prev, [activeIdx]: settled }));
      const nextPaid = { ...paidIds, [activeIdx]: true };
      setPaidIds(nextPaid);
      handleAdvanceOrClose(settled, nextPaid);
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.error || copy.verifyFailed);
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmPayo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTx) return;
    if (!payoReceiptRef.trim()) {
      setErrorMsg('Enter your Payo / bank transfer reference number (e.g., FT2411...) to verify.');
      return;
    }
    setProcessing(true);
    setErrorMsg(null);
    try {
      const res = await paymentApi.confirmPayo(currentTx.txRef, {
        receiptReference: payoReceiptRef.trim(),
        receiptImageUrl: payoReceiptImage || undefined,
        providerTransferConfirmed: providerLegChecked,
        commissionTransferConfirmed: commissionLegChecked,
        notes: payoNotes.trim() || undefined,
      });
      const settled: PaymentTransactionRecord = res.data;
      setTxMap((prev) => ({ ...prev, [activeIdx]: settled }));
      const nextPaid = { ...paidIds, [activeIdx]: true };
      setPaidIds(nextPaid);
      handleAdvanceOrClose(settled, nextPaid);
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.error || 'Payo confirmation failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleUploadReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      setPayoReceiptImage(dataUrl);
    } catch {
      setErrorMsg('Could not read the selected receipt image.');
    }
  };

  const isAdminViewer = Boolean(dbUser?.isAdmin);
  const providerAcc = currentTx?.providerPayoutAccountSnapshot;
  const commissionAcc = isAdminViewer
    ? currentTx?.platformCommissionAccountSnapshot || gatewayConfig?.platformCommissionAccount
    : null;
  const chapaEnabled = gatewayConfig?.gateways?.chapa?.enabled !== false;
  const payoEnabled = gatewayConfig?.gateways?.payo?.enabled !== false;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#172B3A]/60 p-3 sm:p-5 overflow-y-auto backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={copy.headerBadge}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-2xl border border-[#172B3A]/15 bg-white shadow-2xl my-auto overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#172B3A]/10 bg-[#172B3A] px-4 py-3.5 sm:px-5 sm:py-4 text-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              {copy.headerBadge}
            </div>
            <h2 className="mt-0.5 truncate font-display text-base sm:text-lg font-bold">
              {currentTarget.title}
            </h2>
            <p className="break-all font-mono text-[11px] text-white/70">
              {currentTarget.transactionType} · {currentTarget.referenceCode} ·{' '}
              {formatEtb(currentTarget.amountEtb)}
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

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Multi-vendor checkout switcher */}
          {targets.length > 1 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[#172B3A]/70">
                {copy.vendorSettlements} ({Object.keys(paidIds).filter((k) => paidIds[Number(k)]).length}/
                {targets.length} {copy.completed})
              </p>
              <div className="flex flex-wrap gap-2">
                {targets.map((tg, idx) => {
                  const isPaid = Boolean(paidIds[idx]);
                  const active = idx === activeIdx;
                  return (
                    <button
                      key={`${tg.transactionType}-${tg.referenceId}`}
                      type="button"
                      onClick={() => {
                        setActiveIdx(idx);
                        setSelectedGateway(tg.gateway || selectedGateway);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'border-[#176B52] bg-emerald-50 text-[#176B52]'
                          : isPaid
                            ? 'border-emerald-200 bg-emerald-50/50 text-[#176B52]/75'
                            : 'border-[#172B3A]/15 bg-white text-[#172B3A]/75'
                      }`}
                    >
                      {isPaid && <CheckCircle2 className="h-3.5 w-3.5 text-[#176B52]" />}
                      {tg.referenceCode} · {formatEtb(tg.amountEtb)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Gateway Switcher */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!chapaEnabled || initializing}
              onClick={() => setSelectedGateway('CHAPA')}
              className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                selectedGateway === 'CHAPA'
                  ? 'border-[#176B52] bg-emerald-50/70 ring-1 ring-[#176B52]'
                  : 'border-[#172B3A]/15 bg-white hover:border-[#172B3A]/35'
              } disabled:opacity-45`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172B3A]">
                  <CreditCard className="h-4 w-4 text-[#176B52]" />
                  {copy.chapaTitle}
                </span>
                <span className="font-mono text-[10px] font-semibold text-[#176B52]">
                  {gatewayConfig?.gateways?.chapa?.mode || 'SANDBOX'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#172B3A]/65">
                {copy.chapaDesc}
              </p>
            </button>

            <button
              type="button"
              disabled={!payoEnabled || initializing}
              onClick={() => setSelectedGateway('PAYO')}
              className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                selectedGateway === 'PAYO'
                  ? 'border-[#176B52] bg-emerald-50/70 ring-1 ring-[#176B52]'
                  : 'border-[#172B3A]/15 bg-white hover:border-[#172B3A]/35'
              } disabled:opacity-45`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172B3A]">
                  <Wallet className="h-4 w-4 text-[#176B52]" />
                  {copy.payoTitle}
                </span>
                <span className="font-mono text-[10px] font-semibold text-[#176B52]">
                  {gatewayConfig?.gateways?.payo?.mode || 'DIRECT'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#172B3A]/65">
                {copy.payoDesc}
              </p>
            </button>
          </div>
          {!chapaEnabled && !payoEnabled && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
              {copy.notConfigured}
            </div>
          )}

          {initializing ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 py-10 text-xs font-semibold text-[#172B3A]/70">
              <Loader2 className="h-4 w-4 animate-spin text-[#176B52]" />
              {copy.preparingSession}
            </div>
          ) : currentTx ? (
            <>
              {selectedGateway === 'CHAPA' && (
                <>
              {/* Chapa settlement breakdown */}
              <div className={`grid gap-3 ${isAdminViewer ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
                {/* Leg 1: Service Provider's Own Account */}
                <div className="rounded-xl border border-[#176B52]/25 bg-emerald-50/40 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#176B52]">
                      <Building2 className="h-3.5 w-3.5" />
                      {copy.providerAccount}
                    </span>
                    <span className="font-mono text-sm font-bold text-[#172B3A]">
                      {formatEtb(
                        isAdminViewer
                          ? Number(currentTx.providerAmount)
                          : Number(currentTx.grossAmount)
                      )}
                    </span>
                  </div>

                  <div className="space-y-1 text-[11px] text-[#172B3A]/80">
                    <p className="font-semibold text-[#172B3A]">
                      {providerAcc?.accountName || providerAcc?.ownerLabel || 'Service Provider'}
                    </p>
                    {providerAcc?.bankName && (
                      <p>
                        {copy.bankLabel}: <span className="font-medium">{providerAcc.bankName}</span>
                      </p>
                    )}
                    {providerAcc?.accountNumber ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-white/80 px-2 py-1 font-mono text-[11px]">
                        <span className="break-all">{copy.acctLabel}: {providerAcc.accountNumber}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy('prov-acct', providerAcc.accountNumber)}
                          className="text-[#176B52] hover:underline"
                        >
                          {copiedKey === 'prov-acct' ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-amber-800">
                        {providerAcc?.summaryLabel || copy.accountPending}
                      </p>
                    )}
                    {providerAcc?.telebirrNumber && (
                      <div className="flex items-center justify-between gap-2 rounded bg-white/80 px-2 py-1 font-mono text-[11px]">
                        <span>Telebirr: {providerAcc.telebirrNumber}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy('prov-tel', providerAcc.telebirrNumber)}
                          className="text-[#176B52]"
                        >
                          {copiedKey === 'prov-tel' ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    )}
                    {providerAcc?.payoAccountHandle && (
                      <p className="font-mono text-[10px] text-[#172B3A]/70">
                        Payo ID: {providerAcc.payoAccountHandle}
                      </p>
                    )}
                    {currentTx.chapaSubaccountId && (
                      <p className="font-mono text-[10px] text-[#176B52]">
                        Chapa Subaccount: {currentTx.chapaSubaccountId}
                      </p>
                    )}
                  </div>
                </div>

                {/* Leg 2: Single Platform Commission Account (Admin Only) */}
                {isAdminViewer && (
                  <div className="rounded-xl border border-[#172B3A]/15 bg-[#F4F6F5]/70 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#172B3A]">
                        <Landmark className="h-3.5 w-3.5 text-[#C88A1E]" />
                        {copy.commissionAccount}
                      </span>
                      <span className="font-mono text-sm font-bold text-[#172B3A]">
                        {formatEtb(Number(currentTx.commissionAmount))}
                      </span>
                    </div>

                    <div className="space-y-1 text-[11px] text-[#172B3A]/80">
                      <p className="font-semibold text-[#172B3A]">
                        {commissionAcc?.accountHolderName || copy.commissionPoolFallback}
                      </p>
                      <p>
                        {copy.bankLabel}:{' '}
                        <span className="font-medium">
                          {commissionAcc?.bankName || 'Commercial Bank of Ethiopia (CBE)'}
                        </span>
                      </p>
                      {commissionAcc?.accountNumber && (
                        <div className="flex items-center justify-between gap-2 rounded bg-white px-2 py-1 font-mono text-[11px]">
                          <span>{copy.acctLabel}: {commissionAcc.accountNumber}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy('plat-acct', commissionAcc.accountNumber)}
                            className="text-[#176B52]"
                          >
                            {copiedKey === 'plat-acct' ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                      {commissionAcc?.telebirrNumber && (
                        <div className="flex items-center justify-between gap-2 rounded bg-white px-2 py-1 font-mono text-[11px]">
                          <span>Telebirr: {commissionAcc.telebirrNumber}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy('plat-tel', commissionAcc.telebirrNumber)}
                            className="text-[#176B52]"
                          >
                            {copiedKey === 'plat-tel' ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                      {commissionAcc?.payoAccountHandle && (
                        <p className="font-mono text-[10px] text-[#172B3A]/70">
                          Payo Pool Handle: {commissionAcc.payoAccountHandle}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

                </>
              )}

              {/* CHAPA FLOW */}
              {selectedGateway === 'CHAPA' && (
                <div className="rounded-xl border border-[#172B3A]/15 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#172B3A]/10 pb-2.5">
                    <div>
                      <h3 className="text-xs font-bold text-[#172B3A]">
                        {copy.chapaHostedTitle} ({currentTx.gatewayMode})
                      </h3>
                      <p className="break-all font-mono text-[11px] text-[#172B3A]/60">
                        Ref: {currentTx.txRef} · {formatEtb(Number(currentTx.grossAmount))}
                      </p>
                    </div>
                    <span className="rounded-md bg-emerald-50 px-2 py-1 font-mono text-[10px] font-bold text-[#176B52]">
                      {currentTx.status}
                    </span>
                  </div>

                  {currentTx.gatewayCheckoutUrl ? (
                    <div className="space-y-3">
                      <p className="text-xs text-[#172B3A]/75">
                        {copy.chapaHostedDesc}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={currentTx.gatewayCheckoutUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#172B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#176B52]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          {copy.proceedChapa}
                        </a>
                        <button
                          type="button"
                          disabled={processing}
                          onClick={handleVerifyChapa}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
                        >
                          {processing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          {copy.verifyChapa}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                        {copy.chapaMissingKeys}
                      </div>
                      <button
                        type="button"
                        disabled={processing}
                        onClick={handleVerifyChapa}
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#176B52] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
                      >
                        {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                        {processing
                          ? copy.verifyingChapa
                          : `${copy.authorizeVerifyPrefix} ${formatEtb(Number(currentTx.grossAmount))} ${copy.viaChapa}`}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* PAYO FLOW */}
              {selectedGateway === 'PAYO' && (
                <div className="rounded-xl border border-[#172B3A]/15 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#172B3A]/10 pb-2.5">
                    <div>
                      <h3 className="text-xs font-bold text-[#172B3A]">{copy.payoTransferTitle} ({currentTx.gatewayMode})</h3>
                      <p className="break-all font-mono text-[11px] text-[#172B3A]/60">
                        Ref: {currentTx.txRef} · {formatEtb(Number(currentTx.grossAmount))}
                      </p>
                    </div>
                    <span className={`rounded-md px-2.5 py-1 text-[10px] font-bold ${currentTx.status === 'PAID' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {currentTx.status === 'PAID' ? copy.paidBadge : currentTx.status === 'FAILED' ? copy.expiredBadge : copy.awaitingVerification}
                    </span>
                  </div>
                  <p className="text-xs leading-5 text-[#172B3A]/75">
                    {copy.payoFlowDesc}
                  </p>
                  {currentTx.gatewayCheckoutUrl ? (
                    <a href={currentTx.gatewayCheckoutUrl} target="_blank" rel="noopener noreferrer"
                      className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#172B3A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#176B52]">
                      <ExternalLink className="h-4 w-4" /> {copy.openPayoPage}
                    </a>
                  ) : (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      {copy.payoMissingUrl}
                    </div>
                  )}
                  <div className="rounded-lg border border-[#176B52]/20 bg-emerald-50/50 p-3 text-xs text-[#172B3A]/80">
                    <strong>{copy.autoConfirmTitle}</strong> {copy.autoConfirmDesc}
                  </div>
                  <button type="button" onClick={async () => {
                    setProcessing(true);
                    try {
                      const response = await paymentApi.verify(currentTx.txRef);
                      const refreshed: PaymentTransactionRecord = response.data;
                      setTxMap((prev) => ({ ...prev, [activeIdx]: refreshed }));
                      if (refreshed.status === 'PAID') {
                        const nextPaid = { ...paidIds, [activeIdx]: true };
                        setPaidIds(nextPaid);
                        handleAdvanceOrClose(refreshed, nextPaid);
                      } else {
                        setErrorMsg(copy.payoNotApprovedYet);
                      }
                    } catch (err: any) {
                      setErrorMsg(err?.response?.data?.error || copy.payoStatusError);
                    } finally {
                      setProcessing(false);
                    }
                  }} disabled={processing} className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#176B52]/40 px-4 py-2 text-xs font-semibold text-[#176B52] hover:bg-emerald-50/40 disabled:opacity-60">
                    {processing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {processing ? copy.checkingPayment : copy.checkStatusNow}
                  </button>
                </div>
              )}
            </>
          ) : null}

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
