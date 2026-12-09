import React from 'react';
import { X } from 'lucide-react';
import type { Business, Listing } from '../types/nearestyou.ts';
import { calculateDistanceKm, formatEtb } from '../utils/geo.ts';
import { formatPricingModelLabel, TRANSLATIONS, type AppLanguage } from '../utils/i18n.ts';
import { getListingPolicy } from '../utils/listingPolicy.ts';
import { getPublicProviderLabel } from '../utils/sellerDisplay.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface CompareDrawerProps {
  open: boolean;
  onClose: () => void;
  listings: Listing[];
  businessesMap: Map<number, Business>;
  userLat: number;
  userLng: number;
  language?: AppLanguage;
  onRemove: (id: number) => void;
  onSelectListing: (listing: Listing) => void;
}

export const CompareDrawer: React.FC<CompareDrawerProps> = ({
  open,
  onClose,
  listings,
  businessesMap,
  userLat,
  userLng,
  language = 'en',
  onRemove,
  onSelectListing,
}) => {
  const { dbUser, firebaseUser } = useAuth();
  if (!open) return null;
  const t = TRANSLATIONS[language].compare;
  const tc = TRANSLATIONS[language].common;

  const isOwnBiz = (biz?: Business) =>
    Boolean(
      biz?.ownerUid &&
        ((dbUser?.uid && biz.ownerUid === dbUser.uid) ||
          (firebaseUser?.uid && biz.ownerUid === firebaseUser.uid))
    );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-x-hidden bg-[#172B3A]/45 p-2 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#172B3A]/10 bg-white shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#172B3A]/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-semibold text-[#172B3A] sm:text-lg">
              {t.title}
            </h2>
            <p className="truncate text-xs text-[#172B3A]/60">
              {t.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tc.close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#172B3A]/10 text-[#172B3A]/70 hover:bg-[#F4F6F5]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-6">
          {listings.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#172B3A]/60">
              {t.emptyHint}
            </p>
          ) : (
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#172B3A]/10">
                  <th className="py-3 pr-4 text-xs font-semibold text-[#172B3A]/60">{t.attribute}</th>
                  {listings.map((item) => (
                    <th key={item.id} className="px-4 py-3 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-[#172B3A]">{item.title}</span>
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          className="text-xs text-[#172B3A]/45 hover:text-red-600"
                        >
                          {t.remove}
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172B3A]/10 text-xs">
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">{t.provider}</td>
                  {listings.map((item) => {
                    const biz = businessesMap.get(item.businessId);
                    return (
                      <td key={item.id} className="px-4 py-3 text-[#172B3A]">
                        {getPublicProviderLabel(item, biz)} ·{' '}
                        {biz?.verificationStatus === 'APPROVED' ? tc.verified : tc.pending}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">{t.distance}</td>
                  {listings.map((item) => {
                    const biz = businessesMap.get(item.businessId);
                    const dist = biz
                      ? calculateDistanceKm(userLat, userLng, Number(biz.latitude), Number(biz.longitude))
                      : 0;
                    return (
                      <td key={item.id} className="px-4 py-3 font-mono tabular-nums text-[#172B3A]">
                        {dist} km ({biz?.subCity})
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">{t.displayedPrice}</td>
                  {listings.map((item) => {
                    const active = item.discountPrice || item.basePrice;
                    return (
                      <td key={item.id} className="px-4 py-3 font-mono font-semibold tabular-nums text-[#176B52]">
                        {formatEtb(active)} / {item.pricingUnit}
                        {item.discountPrice && (
                          <span className="ml-2 font-normal text-[#172B3A]/45 line-through">
                            {formatEtb(item.basePrice)}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">{t.pricingModel}</td>
                  {listings.map((item) => (
                    <td key={item.id} className="px-4 py-3 text-[#172B3A]">
                      {formatPricingModelLabel(item.pricingModel, language)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">{t.additionalFees}</td>
                  {listings.map((item) => {
                    const calloutLabel =
                      language === 'am' ? 'መነሻ ክፍያ፡' : language === 'om' ? 'Kaffaltii Waamichaa:' : 'Call-out:';
                    const depositLabel =
                      language === 'am' ? 'ማስያዣ፡' : language === 'om' ? 'Qabsiisa:' : 'Deposit:';
                    const minChargeLabel =
                      language === 'am' ? 'ዝቅተኛ ክፍያ፡' : language === 'om' ? 'Kaffaltii Xiqqaa:' : 'Min charge:';
                    return (
                      <td key={item.id} className="px-4 py-3 font-mono tabular-nums text-[#172B3A]">
                        {item.calloutFee
                          ? `${calloutLabel} ${formatEtb(item.calloutFee)}`
                          : item.depositAmount
                            ? `${depositLabel} ${formatEtb(item.depositAmount)}`
                            : item.minimumCharge
                              ? `${minChargeLabel} ${formatEtb(item.minimumCharge)}`
                              : t.none}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">{t.deliveryAcceptance}</td>
                  {listings.map((item) => {
                    const isOrderable = item.listingType === 'PRODUCT' || item.listingType === 'FOOD';
                    if (!isOrderable) {
                      return (
                        <td key={item.id} className="px-4 py-3 text-[#172B3A]/65">
                          {t.directContract}
                        </td>
                      );
                    }
                    const pol = getListingPolicy(item);
                    const minUnit = language === 'am' ? 'ደቂቃ' : language === 'om' ? 'daq' : 'min';
                    return (
                      <td key={item.id} className="px-4 py-3 text-[#172B3A]">
                        {pol.deliveryAvailable
                          ? `${t.withDelivery} (~${pol.estimatedDeliveryMinutes} ${minUnit}${
                              pol.freeDeliveryMaxKm > 0
                                ? ` · ${tc.free} 0–${pol.freeDeliveryMaxKm} km`
                                : ` · ${t.buyerPaysDelivery}`
                            })`
                          : t.withoutDelivery}{' '}
                        ·{' '}
                        {pol.isFood
                          ? t.orderRequest
                          : pol.immediateAcceptance
                            ? `${t.immediateAccept} (~${pol.estimatedReadyMinutes} ${minUnit})`
                            : t.sellerAccept}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">{t.taxVat}</td>
                  {listings.map((item) => {
                    const isOrderable = item.listingType === 'PRODUCT' || item.listingType === 'FOOD';
                    if (!isOrderable) {
                      return (
                        <td key={item.id} className="px-4 py-3 text-[#172B3A]/65">
                          {t.perServiceAgreement}
                        </td>
                      );
                    }
                    const pol = getListingPolicy(item);
                    return (
                      <td key={item.id} className="px-4 py-3 text-[#172B3A]">
                        {pol.taxResponsibility === 'SELLER' ? t.taxFromSeller : t.taxFromBuyer}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">{t.unsatisfiedReturnLoss}</td>
                  {listings.map((item) => {
                    const isOrderable = item.listingType === 'PRODUCT' || item.listingType === 'FOOD';
                    if (!isOrderable) {
                      return (
                        <td key={item.id} className="px-4 py-3 text-[#172B3A]/65">
                          {t.perContractTerms}
                        </td>
                      );
                    }
                    const pol = getListingPolicy(item);
                    const dayUnit = language === 'am' ? ' ቀን' : language === 'om' ? 'g' : 'd';
                    return (
                      <td key={item.id} className="px-4 py-3 font-mono tabular-nums text-[#172B3A]">
                        {pol.returnable
                          ? `${pol.returnWindowDays}${dayUnit} · ${pol.returnLossPercent}% + ${formatEtb(pol.returnLossFixedEtb)}${
                              pol.deliveryAvailable
                                ? pol.deliveryFeeNonRefundableOnReturn
                                  ? ` · ${t.lossesDeliveryFee}`
                                  : ` · ${t.deliveryRefunded}`
                                : ''
                            }`
                          : t.nonReturnableLoss}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">{t.ratingAvailability}</td>
                  {listings.map((item) => (
                    <td key={item.id} className="px-4 py-3 font-mono tabular-nums text-[#172B3A]">
                      {Number(item.ratingAvg).toFixed(1)} ★ ({item.ratingCount}) ·{' '}
                      {item.availabilityStatus === 'AVAILABLE' ? tc.available : tc.unavailable}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4" />
                  {listings.map((item) => {
                    const biz = businessesMap.get(item.businessId);
                    const mine = isOwnBiz(biz);
                    return (
                      <td key={item.id} className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectListing(item);
                          }}
                          className="min-h-[40px] rounded-lg bg-[#176B52] px-3 py-2 text-xs font-semibold text-white hover:bg-[#125641] whitespace-nowrap"
                        >
                          {mine ? t.viewEditMyAd : t.inspectProceed}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
