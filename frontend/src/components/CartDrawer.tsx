import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Loader2, Minus, Plus, Route, ShoppingBag, Trash2, Users, X } from 'lucide-react';
import type {
  CartItem,
  GroupDeliveryPolicy,
  GroupDeliveryQuote,
  OrderRecord,
  PlatformPolicy,
} from '../types/nearestyou.ts';
import { calculateDistanceKm, formatEtb } from '../utils/geo.ts';
import {
  calculateCatalogItemBuyerTaxEtb,
  calculateDeliveryFeeForDistance,
  calculateReturnLoss,
  getListingPolicy,
} from '../utils/listingPolicy.ts';
import { getPublicProviderLabel } from '../utils/sellerDisplay.ts';
import { TRANSLATIONS, type AppLanguage } from '../utils/i18n.ts';
import { groupDeliveryApi } from '../api/index.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (listingId: number, delta: number) => void;
  onRemoveItem: (listingId: number) => void;
  onClearCart: () => void;
  userLat: number;
  userLng: number;
  subCityName: string;
  policy: PlatformPolicy;
  groupDeliveryPolicy?: GroupDeliveryPolicy;
  language?: AppLanguage;
  onOrderSuccess: (orders: OrderRecord[]) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  userLat,
  userLng,
  subCityName,
  policy,
  groupDeliveryPolicy,
  language = 'en',
  onOrderSuccess,
}) => {
  const { firebaseUser, openAuthModal, authFetch } = useAuth();
  const t = TRANSLATIONS[language].cart;
  const tc = TRANSLATIONS[language].common;
  const mainRoadLabel =
    language === 'am' ? 'ዋና መንገድ አቅራቢያ' : language === 'om' ? 'Daandii Guddaa Bira' : 'Near Main Road';
  const minUnit = language === 'am' ? 'ደቂቃ' : language === 'om' ? 'daq' : 'min';
  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [deliveryMode, setDeliveryMode] = useState<'STANDARD' | 'GROUP'>('STANDARD');
  const [deliveryAddress, setDeliveryAddress] = useState(`${subCityName || 'Addis Ababa'}, ${mainRoadLabel}`);
  const [addressTouched, setAddressTouched] = useState(false);

  React.useEffect(() => {
    if (!addressTouched && subCityName) {
      setDeliveryAddress(`${subCityName}, ${mainRoadLabel}`);
    }
  }, [subCityName, addressTouched, mainRoadLabel]);
  const [paymentMethod, setPaymentMethod] = useState<
    'CHAPA' | 'PAYO' | 'TELEBIRR' | 'CBE_BIRR' | 'BANK_TRANSFER' | 'CASH'
  >('CHAPA');
  const [groupQuotes, setGroupQuotes] = useState<Record<number, GroupDeliveryQuote>>({});
  const [quotingGroup, setQuotingGroup] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const vendorGroups = useMemo(() => {
    const map = new Map<
      number,
      {
        business: CartItem['business'];
        items: CartItem[];
        distanceKm: number;
        subtotal: number;
        discountSavings: number;
        deliverySupported: boolean;
        freeDeliveryMaxKm: number;
        effectiveFulfillment: 'DELIVERY' | 'PICKUP';
        deliveryCoveredByProvider: boolean;
        deliveryFee: number;
        taxAmount: number;
        sellerTaxCount: number;
        buyerTaxCount: number;
        taxSummaryMode: 'SELLER' | 'BUYER' | 'MIXED';
        total: number;
        isFoodOrder: boolean;
        immediateAcceptance: boolean;
        estimatedReadyMinutes: number;
        estimatedDeliveryMinutes: number;
        returnPolicy: {
          returnable: boolean;
          returnWindowDays: number;
          returnLossPercent: number;
          returnLossFixedEtb: number;
          deliveryFeeNonRefundableOnReturn: boolean;
        };
      }
    >();

    for (const item of items) {
      const bId = item.business.id;
      const existing = map.get(bId);
      const orig = Number(item.listing.basePrice);
      const active = item.listing.discountPrice ? Number(item.listing.discountPrice) : orig;
      const lineSub = active * item.quantity;
      const lineSavings = item.listing.discountPrice ? (orig - active) * item.quantity : 0;
      const itemPol = getListingPolicy(item.listing);
      const lineBuyerTax = calculateCatalogItemBuyerTaxEtb(
        lineSub,
        itemPol.taxResponsibility,
        policy.taxRatePercent
      );
      const isSellerTax = itemPol.taxResponsibility === 'SELLER';

      if (!existing) {
        const dist = calculateDistanceKm(
          userLat,
          userLng,
          Number(item.business.latitude),
          Number(item.business.longitude)
        );
        map.set(bId, {
          business: item.business,
          items: [item],
          distanceKm: dist,
          subtotal: lineSub,
          discountSavings: lineSavings,
          deliverySupported: itemPol.deliveryAvailable,
          freeDeliveryMaxKm: itemPol.deliveryAvailable ? itemPol.freeDeliveryMaxKm : 0,
          effectiveFulfillment: 'PICKUP',
          deliveryCoveredByProvider: false,
          deliveryFee: 0,
          taxAmount: lineBuyerTax,
          sellerTaxCount: isSellerTax ? 1 : 0,
          buyerTaxCount: isSellerTax ? 0 : 1,
          taxSummaryMode: isSellerTax ? 'SELLER' : 'BUYER',
          total: 0,
          isFoodOrder: itemPol.isFood,
          immediateAcceptance: !itemPol.isFood && itemPol.immediateAcceptance,
          estimatedReadyMinutes: itemPol.estimatedReadyMinutes,
          estimatedDeliveryMinutes: itemPol.estimatedDeliveryMinutes,
          returnPolicy: {
            returnable: itemPol.returnable,
            returnWindowDays: itemPol.returnWindowDays,
            returnLossPercent: itemPol.returnLossPercent,
            returnLossFixedEtb: itemPol.returnLossFixedEtb,
            deliveryFeeNonRefundableOnReturn: itemPol.deliveryFeeNonRefundableOnReturn,
          },
        });
      } else {
        existing.items.push(item);
        existing.subtotal += lineSub;
        existing.discountSavings += lineSavings;
        existing.taxAmount += lineBuyerTax;
        existing.sellerTaxCount += isSellerTax ? 1 : 0;
        existing.buyerTaxCount += isSellerTax ? 0 : 1;
        existing.deliverySupported = existing.deliverySupported && itemPol.deliveryAvailable;
        existing.freeDeliveryMaxKm = existing.deliverySupported
          ? Math.min(existing.freeDeliveryMaxKm, itemPol.freeDeliveryMaxKm)
          : 0;
        existing.isFoodOrder = existing.isFoodOrder || itemPol.isFood;
        existing.immediateAcceptance =
          !existing.isFoodOrder && existing.immediateAcceptance && itemPol.immediateAcceptance;
        existing.estimatedReadyMinutes = Math.max(
          existing.estimatedReadyMinutes,
          itemPol.estimatedReadyMinutes
        );
        existing.estimatedDeliveryMinutes = Math.max(
          existing.estimatedDeliveryMinutes,
          itemPol.estimatedDeliveryMinutes
        );
        existing.returnPolicy = {
          returnable: existing.returnPolicy.returnable && itemPol.returnable,
          returnWindowDays: Math.min(
            existing.returnPolicy.returnWindowDays || itemPol.returnWindowDays,
            itemPol.returnWindowDays
          ),
          returnLossPercent: Math.max(
            existing.returnPolicy.returnLossPercent,
            itemPol.returnLossPercent
          ),
          returnLossFixedEtb: Math.max(
            existing.returnPolicy.returnLossFixedEtb,
            itemPol.returnLossFixedEtb
          ),
          deliveryFeeNonRefundableOnReturn:
            existing.returnPolicy.deliveryFeeNonRefundableOnReturn ||
            itemPol.deliveryFeeNonRefundableOnReturn,
        };
      }
    }

    return Array.from(map.values()).map((g) => {
      const effectiveFulfillment: 'DELIVERY' | 'PICKUP' =
        fulfillmentType === 'DELIVERY' && g.deliverySupported ? 'DELIVERY' : 'PICKUP';
      const delivCalc = calculateDeliveryFeeForDistance(
        g.distanceKm,
        effectiveFulfillment === 'DELIVERY',
        g.freeDeliveryMaxKm,
        policy
      );
      const standardDeliveryFee = delivCalc.feeEtb;
      const quote = groupQuotes[g.business.id];
      const useGroupShare =
        effectiveFulfillment === 'DELIVERY' &&
        deliveryMode === 'GROUP' &&
        !delivCalc.coveredByProvider &&
        standardDeliveryFee > 0 &&
        Boolean(quote?.eligible);
      const deliveryFee = useGroupShare
        ? Math.min(standardDeliveryFee, Number(quote?.sharedDeliveryFee ?? standardDeliveryFee))
        : standardDeliveryFee;
      const deliverySavingsEtb = useGroupShare
        ? Math.max(0, Math.round((standardDeliveryFee - deliveryFee) * 100) / 100)
        : 0;
      const taxAmount = Math.round(g.taxAmount * 100) / 100;
      const taxSummaryMode: 'SELLER' | 'BUYER' | 'MIXED' =
        g.sellerTaxCount > 0 && g.buyerTaxCount > 0
          ? 'MIXED'
          : g.sellerTaxCount > 0
            ? 'SELLER'
            : 'BUYER';
      const total = Math.round((g.subtotal + deliveryFee + taxAmount) * 100) / 100;
      const returnLoss = calculateReturnLoss(g.subtotal, deliveryFee, g.returnPolicy, 1);
      return {
        ...g,
        effectiveFulfillment,
        deliveryCoveredByProvider: delivCalc.coveredByProvider,
        standardDeliveryFee,
        deliveryFee,
        deliverySavingsEtb,
        groupQuote: quote || null,
        usingGroupDelivery: useGroupShare,
        taxAmount,
        taxSummaryMode,
        total,
        returnLoss,
      };
    });
  }, [items, userLat, userLng, fulfillmentType, deliveryMode, groupQuotes, policy]);

  const anyGroupNeedsDeliveryAddress = vendorGroups.some(
    (g) => g.effectiveFulfillment === 'DELIVERY'
  );
  const eligibleDeliveryVendorsKey = useMemo(
    () =>
      vendorGroups
        .filter((g) => g.effectiveFulfillment === 'DELIVERY' && !g.deliveryCoveredByProvider)
        .map((g) => `${g.business.id}:${g.distanceKm}:${g.standardDeliveryFee}`)
        .join('|'),
    [vendorGroups]
  );

  useEffect(() => {
    if (
      !open ||
      fulfillmentType !== 'DELIVERY' ||
      groupDeliveryPolicy?.enabled === false ||
      !eligibleDeliveryVendorsKey
    ) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setQuotingGroup(true);
      try {
        const targets = vendorGroups.filter(
          (g) =>
            g.effectiveFulfillment === 'DELIVERY' &&
            !g.deliveryCoveredByProvider &&
            g.standardDeliveryFee > 0
        );
        const results = await Promise.allSettled(
          targets.map((g) =>
            groupDeliveryApi.quote({
              sourceType: 'ORDER_BATCH',
              businessId: g.business.id,
              pickupLat: Number(g.business.latitude),
              pickupLng: Number(g.business.longitude),
              dropoffLat: userLat,
              dropoffLng: userLng,
              deliveryAddress,
              subCity: subCityName,
              distanceKm: g.distanceKm,
              standardFeeOverride: g.standardDeliveryFee,
            })
          )
        );
        if (cancelled) return;
        const next: Record<number, GroupDeliveryQuote> = {};
        targets.forEach((g, idx) => {
          const r = results[idx];
          if (r && r.status === 'fulfilled' && r.value?.data) {
            next[g.business.id] = r.value.data as GroupDeliveryQuote;
          }
        });
        setGroupQuotes(next);
      } finally {
        if (!cancelled) setQuotingGroup(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    open,
    fulfillmentType,
    eligibleDeliveryVendorsKey,
    deliveryAddress,
    userLat,
    userLng,
    subCityName,
    groupDeliveryPolicy?.enabled,
  ]);

  const totalGroupSavings = vendorGroups.reduce((s, g) => s + g.deliverySavingsEtb, 0);
  const aggregatedQuoteSummary = useMemo(() => {
    const paidGroups = vendorGroups.filter(
      (g) => g.effectiveFulfillment === 'DELIVERY' && !g.deliveryCoveredByProvider && g.standardDeliveryFee > 0
    );
    if (paidGroups.length === 0) return null;
    const standardSum = paidGroups.reduce((s, g) => s + g.standardDeliveryFee, 0);
    const sharedSum = paidGroups.reduce((s, g) => {
      const q = groupQuotes[g.business.id];
      return s + (q?.eligible ? Number(q.sharedDeliveryFee) : g.standardDeliveryFee);
    }, 0);
    const savingsSum = Math.max(0, Math.round((standardSum - sharedSum) * 100) / 100);
    const firstEligible = paidGroups
      .map((g) => groupQuotes[g.business.id])
      .find((q) => q?.eligible);
    return {
      standardSum,
      sharedSum,
      savingsSum,
      firstEligible: firstEligible || null,
    };
  }, [vendorGroups, groupQuotes]);

  const grandTotal = vendorGroups.reduce((sum, g) => sum + g.total, 0);

  const handleCheckout = async () => {
    setErrorMsg(null);
    if (!firebaseUser) {
      openAuthModal('signin');
      return;
    }
    if (anyGroupNeedsDeliveryAddress && !deliveryAddress.trim()) {
      setErrorMsg(
        language === 'am'
          ? 'እባክዎ የመላኪያ መለያ ምልክት ወይም የመንገድ አድራሻ ያስገቡ።'
          : language === 'om'
            ? 'Maaloo mallattoo iddoo ykn teessoo daandii ergaa galchaa.'
            : 'Please provide your Addis Ababa delivery landmark or street address.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const pickupAtPrefix =
        language === 'am' ? 'መውሰጃ ቦታ፡' : language === 'om' ? 'Bakka Fudhannaa:' : 'Pickup at';
      const payload = {
        paymentMethod,
        groups: vendorGroups.map((g) => ({
          businessId: g.business.id,
          orderType: g.isFoodOrder ? 'FOOD' : 'PRODUCT',
          fulfillmentType: g.effectiveFulfillment,
          deliveryAddress:
            g.effectiveFulfillment === 'PICKUP'
              ? `${pickupAtPrefix} ${g.business.landmark}, ${g.business.subCity}`
              : deliveryAddress,
          deliveryFee: g.deliveryFee,
          distanceKm: g.distanceKm,
          deliveryMode:
            g.effectiveFulfillment === 'DELIVERY' &&
            deliveryMode === 'GROUP' &&
            g.groupQuote?.eligible
              ? 'GROUP'
              : 'STANDARD',
          deliveryLat: userLat,
          deliveryLng: userLng,
          subCity: subCityName,
          roadName: g.groupQuote?.roadName || undefined,
          items: g.items.map((i) => ({
            listingId: i.listing.id,
            quantity: i.quantity,
            variant: i.variant,
          })),
        })),
      };

      const res = await authFetch('/api/v1/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error ||
            (language === 'am'
              ? 'ክፍያው እና ትዕዛዙ አልተሳካም።'
              : language === 'om'
                ? 'Kaffaltii fi ajajni hin milkoofne.'
                : 'Checkout failed.')
        );
      }
      const createdOrders: OrderRecord[] = Array.isArray(data.orders) ? data.orders : [];
      onClearCart();
      onOrderSuccess(createdOrders);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : language === 'am'
            ? 'ትዕዛዙን ማጠናቀቅ አልተቻለም።'
            : language === 'om'
              ? 'Ajaja xumuruun hin danda’amne.'
              : 'Unable to complete checkout.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#172B3A]/40 backdrop-blur-[2px]">
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-[#172B3A]/10 px-4 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-semibold text-[#172B3A] sm:text-lg">
              {t.title}
            </h2>
            <p className="text-xs text-[#172B3A]/60">
              {t.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tc.close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#172B3A]/10 text-[#172B3A]/70 hover:bg-[#F4F6F5] hover:text-[#172B3A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 sm:px-6 sm:py-5 sm:space-y-6">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <ShoppingBag className="h-10 w-10 text-[#172B3A]/25" />
              <p className="mt-4 text-sm font-medium text-[#172B3A]">{t.emptyTitle}</p>
              <p className="mt-1 max-w-xs text-xs text-[#172B3A]/60">
                {t.emptyDesc}
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <span className="text-xs font-medium text-[#172B3A]/70">{t.fulfillmentOption}</span>
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F4F6F5] p-1">
                  <button
                    type="button"
                    onClick={() => setFulfillmentType('DELIVERY')}
                    className={`min-h-[40px] rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                      fulfillmentType === 'DELIVERY'
                        ? 'bg-white text-[#176B52] shadow-sm'
                        : 'text-[#172B3A]/70 hover:text-[#172B3A]'
                    }`}
                  >
                    {t.doorDelivery}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillmentType('PICKUP')}
                    className={`min-h-[40px] rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                      fulfillmentType === 'PICKUP'
                        ? 'bg-white text-[#176B52] shadow-sm'
                        : 'text-[#172B3A]/70 hover:text-[#172B3A]'
                    }`}
                  >
                    {t.storePickup}
                  </button>
                </div>
              </div>

              {anyGroupNeedsDeliveryAddress && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#172B3A]/75">
                      {t.deliveryAddressLabel} ({subCityName})
                    </label>
                    <input
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => {
                        setAddressTouched(true);
                        setDeliveryAddress(e.target.value);
                      }}
                      placeholder={t.deliveryAddressPlaceholder}
                      className="mt-1.5 w-full rounded-lg border border-[#172B3A]/15 bg-white px-3.5 py-2.5 text-sm text-[#172B3A] focus:border-[#176B52] focus:outline-none"
                    />
                  </div>

                  {groupDeliveryPolicy?.enabled !== false && aggregatedQuoteSummary && (
                    <div className="space-y-2 rounded-xl border border-[#172B3A]/12 bg-[#F4F6F5]/75 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#172B3A]">
                          <Route className="h-3.5 w-3.5 text-[#176B52]" />
                          {t.deliverySpeedSharing}
                        </span>
                        {quotingGroup && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#176B52]">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            {t.calculatingShare}
                          </span>
                        )}
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setDeliveryMode('STANDARD')}
                          className={`rounded-lg border p-2.5 text-left transition-colors ${
                            deliveryMode === 'STANDARD'
                              ? 'border-[#172B3A] bg-white shadow-sm'
                              : 'border-[#172B3A]/12 bg-white/60 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold text-[#172B3A]">
                              {t.standardDelivery}
                            </span>
                            <span className="font-mono text-xs font-bold tabular-nums text-[#172B3A]">
                              {formatEtb(aggregatedQuoteSummary.standardSum)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#172B3A]/65">
                            {t.directSingleTrip} · ~
                            {aggregatedQuoteSummary.firstEligible?.standardEstimatedMinutes || 25} {minUnit}
                          </p>
                        </button>

                        <button
                          type="button"
                          disabled={!aggregatedQuoteSummary.firstEligible}
                          onClick={() => setDeliveryMode('GROUP')}
                          className={`rounded-lg border p-2.5 text-left transition-colors disabled:opacity-55 ${
                            deliveryMode === 'GROUP'
                              ? 'border-[#176B52] bg-emerald-50/70 shadow-sm'
                              : 'border-[#172B3A]/12 bg-white/60 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#176B52]">
                              <Users className="h-3.5 w-3.5" />
                              {t.groupDelivery}
                            </span>
                            <span className="font-mono text-xs font-bold tabular-nums text-[#176B52]">
                              {formatEtb(aggregatedQuoteSummary.sharedSum)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#172B3A]/75">
                            {aggregatedQuoteSummary.savingsSum > 0
                              ? `${formatEtb(aggregatedQuoteSummary.savingsSum)} · ~${aggregatedQuoteSummary.firstEligible?.estimatedDeliveryMinutes || 35} ${minUnit}`
                              : t.sharedSameRoad}
                          </p>
                        </button>
                      </div>

                      {deliveryMode === 'GROUP' && aggregatedQuoteSummary.firstEligible && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#176B52]/25 bg-white px-3 py-2 text-[11px] text-[#172B3A]/80">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-[#176B52]" />
                            {aggregatedQuoteSummary.firstEligible.matchedExistingGroup
                              ? `${t.joiningBatch} ${aggregatedQuoteSummary.firstEligible.matchingGroupCode} · ${aggregatedQuoteSummary.firstEligible.roadName}`
                              : `${t.newBatch} · ${aggregatedQuoteSummary.firstEligible.roadName} · ${language === 'am' ? 'ከፍተኛ' : language === 'om' ? 'olaanaa' : 'max'} ${aggregatedQuoteSummary.firstEligible.maxWaitMinutes || groupDeliveryPolicy?.maxWaitMinutes || 12} ${minUnit}`}
                          </span>
                          <span className="font-mono font-semibold text-[#176B52] tabular-nums">
                            {aggregatedQuoteSummary.firstEligible.savingsPercent}% {t.lowerFee}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-5">
                {vendorGroups.map((group) => (
                  <div
                    key={group.business.id}
                    className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/50 p-4"
                  >
                    <div className="flex items-baseline justify-between border-b border-[#172B3A]/10 pb-3">
                      <div>
                        <h3 className="text-sm font-semibold text-[#172B3A]">
                          {getPublicProviderLabel(group.items[0]?.listing, group.business)}
                        </h3>
                        <p className="text-xs text-[#172B3A]/60">
                          {group.business.subCity} · {group.distanceKm} {TRANSLATIONS[language].discover.kmAway}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-medium tabular-nums text-[#176B52]">
                        {formatEtb(group.total)}
                      </span>
                    </div>

                    <div className="divide-y divide-[#172B3A]/10">
                      {group.items.map((item) => {
                        const unitPrice = item.listing.discountPrice
                          ? Number(item.listing.discountPrice)
                          : Number(item.listing.basePrice);
                        return (
                          <div key={item.listing.id} className="flex flex-wrap items-center justify-between gap-2.5 py-3 sm:flex-nowrap sm:gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-[#172B3A]">
                                {item.listing.title}
                              </p>
                              <p className="font-mono text-xs tabular-nums text-[#172B3A]/65">
                                {formatEtb(unitPrice)} / {item.listing.pricingUnit}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.listing.id, -1)}
                                aria-label={language === 'am' ? 'መጠን ቀንስ' : language === 'om' ? 'Baay’ina hir’isi' : 'Decrease quantity'}
                                className="flex h-10 w-10 items-center justify-center rounded-md border border-[#172B3A]/15 bg-white text-[#172B3A] hover:bg-[#F4F6F5]"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-6 text-center font-mono text-xs font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.listing.id, 1)}
                                aria-label={language === 'am' ? 'መጠን ጨምር' : language === 'om' ? 'Baay’ina dabali' : 'Increase quantity'}
                                className="flex h-10 w-10 items-center justify-center rounded-md border border-[#172B3A]/15 bg-white text-[#172B3A] hover:bg-[#F4F6F5]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(item.listing.id)}
                                aria-label={tc.remove}
                                className="ml-0.5 flex h-10 w-10 items-center justify-center rounded-md text-[#172B3A]/45 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-3 space-y-1 border-t border-[#172B3A]/10 pt-3 text-xs">
                      <div className="flex justify-between text-[#172B3A]/70">
                        <span>{t.vendorSubtotal}</span>
                        <span className="font-mono tabular-nums">{formatEtb(group.subtotal)}</span>
                      </div>
                      {group.discountSavings > 0 && (
                        <div className="flex justify-between text-[#176B52]">
                          <span>{t.discountSavings}</span>
                          <span className="font-mono tabular-nums">
                            -{formatEtb(group.discountSavings)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-[#172B3A]/70">
                        <span>
                          {t.deliveryLabel} (
                          {group.effectiveFulfillment === 'DELIVERY'
                            ? group.deliveryCoveredByProvider
                              ? `${group.distanceKm} km · ${t.providerCovered} (0–${group.freeDeliveryMaxKm} km)`
                              : group.usingGroupDelivery
                                ? `${group.distanceKm} km · ${t.groupRoadShare} (${group.groupQuote?.roadName || (language === 'am' ? 'መስመር' : language === 'om' ? 'Daandii' : 'Corridor')})`
                                : group.freeDeliveryMaxKm > 0
                                  ? `${group.distanceKm} km · ${group.freeDeliveryMaxKm} km (${t.beyondFreeKm})`
                                  : `${group.distanceKm} km`
                            : t.storePickupShort}
                          )
                        </span>
                        <span className="font-mono tabular-nums">
                          {group.deliveryCoveredByProvider ? (
                            t.freeZero
                          ) : group.usingGroupDelivery ? (
                            <>
                              <span className="mr-1.5 line-through text-[#172B3A]/40">
                                {formatEtb(group.standardDeliveryFee)}
                              </span>
                              <span className="font-semibold text-[#176B52]">
                                {formatEtb(group.deliveryFee)}
                              </span>
                            </>
                          ) : (
                            formatEtb(group.deliveryFee)
                          )}
                        </span>
                      </div>
                      {group.usingGroupDelivery && group.deliverySavingsEtb > 0 && (
                        <div className="flex justify-between text-[#176B52]">
                          <span>{t.groupDeliverySavings}</span>
                          <span className="font-mono font-semibold tabular-nums">
                            -{formatEtb(group.deliverySavingsEtb)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-[#172B3A]/70">
                        <span>
                          {group.taxSummaryMode === 'SELLER'
                            ? t.taxFromSeller
                            : group.taxSummaryMode === 'MIXED'
                              ? `VAT (${policy.taxRatePercent}% ${t.taxBuyerMixed})`
                              : `VAT (${policy.taxRatePercent}% · ${t.taxBuyer})`}
                        </span>
                        <span className="font-mono tabular-nums">
                          {group.taxSummaryMode === 'SELLER'
                            ? t.noTaxAdded
                            : formatEtb(group.taxAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between pt-1 font-semibold text-[#172B3A]">
                        <span>{t.vendorOrderTotal}</span>
                        <span className="font-mono tabular-nums">{formatEtb(group.total)}</span>
                      </div>
                    </div>

                    {/* Per-Vendor Acceptance, ETA & Unsatisfied Return Buyer-Loss Disclosure */}
                    <div className="mt-3 space-y-1 rounded-lg border border-[#172B3A]/12 bg-white p-2.5 text-[11px] text-[#172B3A]/80">
                      {!group.deliverySupported && (
                        <p className="font-semibold text-amber-800">
                          {t.withoutDelivery} {group.business.landmark}, {group.business.subCity}
                        </p>
                      )}
                      <p>
                        <strong className="text-[#172B3A]">{t.acceptanceTime}</strong>{' '}
                        {group.isFoodOrder
                          ? `${t.foodRequestNote} (~${group.estimatedReadyMinutes} ${minUnit} / ~${group.estimatedDeliveryMinutes} ${minUnit})`
                          : group.immediateAcceptance
                            ? `${t.immediateAcceptNote} (~${group.estimatedReadyMinutes} ${minUnit} / ~${group.estimatedDeliveryMinutes} ${minUnit})`
                            : `${t.orderRequestNote} (~${group.estimatedReadyMinutes} ${minUnit} / ~${group.estimatedDeliveryMinutes} ${minUnit})`}
                      </p>
                      <p>
                        <strong className="text-[#172B3A]">{t.returnLossLabel}</strong>{' '}
                        {group.returnPolicy.returnable ? (
                          <>
                            {t.returnableWithin} {group.returnPolicy.returnWindowDays}{' '}
                            {language === 'am' ? 'ቀን' : language === 'om' ? 'g' : 'd'}.{' '}
                            <span className="font-mono tabular-nums">
                              {t.itemLoss}: {formatEtb(group.returnLoss.itemLossEtb)} ·{' '}
                              {group.effectiveFulfillment === 'DELIVERY'
                                ? group.returnPolicy.deliveryFeeNonRefundableOnReturn
                                  ? `${t.nonRefundableFee} (${formatEtb(group.deliveryFee)})`
                                  : `${t.deliveryRefunded} (${formatEtb(group.deliveryFee)})`
                                : t.noDeliveryFee}
                              {' · '}
                              {t.totalBuyerLoss}:{' '}
                              <strong className="text-[#172B3A]">
                                {formatEtb(group.returnLoss.totalLossEtb)}
                              </strong>{' '}
                              ({t.refund}: {formatEtb(group.returnLoss.refundEtb)})
                            </span>
                          </>
                        ) : (
                          <span className="font-semibold text-red-700">
                            {t.nonReturnableFinalSale} ({formatEtb(group.returnLoss.totalLossEtb)})
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-[#172B3A]/75">{t.ethiopianPaymentMethod}</span>
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                  {[
                    { id: 'CHAPA', label: t.chapaSplitPay },
                    { id: 'PAYO', label: t.payoDirect },
                    { id: 'TELEBIRR', label: t.telebirr },
                    { id: 'CBE_BIRR', label: t.cbeBirr },
                    { id: 'BANK_TRANSFER', label: t.bankTransfer },
                    { id: 'CASH', label: t.cashOnDelivery },
                  ].map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id as typeof paymentMethod)}
                      className={`min-h-[40px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        paymentMethod === pm.id
                          ? 'border-[#176B52] bg-[#176B52]/8 text-[#176B52]'
                          : 'border-[#172B3A]/15 bg-white text-[#172B3A]/75 hover:border-[#172B3A]/30'
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
                {(paymentMethod === 'CHAPA' || paymentMethod === 'PAYO') && (
                  <p className="rounded-lg border border-[#176B52]/20 bg-emerald-50/60 px-3 py-2 text-[11px] text-[#172B3A]/80">
                    {paymentMethod === 'CHAPA' ? t.chapaDesc : t.payoDesc}
                  </p>
                )}
              </div>
            </>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {errorMsg}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#172B3A]/10 bg-white px-4 py-4 sm:px-6">
            {totalGroupSavings > 0 && (
              <div className="mb-2 flex items-center justify-between rounded-lg bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-[#176B52]">
                <span>{t.sameRoadSavings}</span>
                <span className="font-mono tabular-nums">-{formatEtb(totalGroupSavings)}</span>
              </div>
            )}
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <span className="text-xs sm:text-sm font-medium text-[#172B3A]/75">
                {t.combinedCheckoutTotal} ({vendorGroups.length}{' '}
                {vendorGroups.length === 1 ? t.vendorOrderSingular : t.vendorOrderPlural})
              </span>
              <span className="font-mono text-lg sm:text-xl font-bold tabular-nums text-[#172B3A] shrink-0">
                {formatEtb(grandTotal)}
              </span>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleCheckout}
              className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#125641] disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {submitting
                  ? t.processingOrders
                  : firebaseUser
                    ? `${t.confirmAndPay} ${formatEtb(grandTotal)}`
                    : t.signInToCheckout}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
