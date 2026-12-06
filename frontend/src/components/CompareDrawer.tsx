import React from 'react';
import { X } from 'lucide-react';
import type { Business, Listing } from '../types/nearestyou.ts';
import { calculateDistanceKm, formatEtb } from '../utils/geo.ts';
import { formatPricingModelLabel } from '../utils/i18n.ts';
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
  onRemove,
  onSelectListing,
}) => {
  const { dbUser, firebaseUser } = useAuth();
  if (!open) return null;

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
              Side-by-Side Price & Service Comparison
            </h2>
            <p className="truncate text-xs text-[#172B3A]/60">
              Transparent comparison across base rate, pricing unit, extra fees, and distance
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#172B3A]/10 text-[#172B3A]/70 hover:bg-[#F4F6F5]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-6">
          {listings.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#172B3A]/60">
              Select up to 3 listings using "+ Compare" to inspect prices side by side.
            </p>
          ) : (
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#172B3A]/10">
                  <th className="py-3 pr-4 text-xs font-semibold text-[#172B3A]/60">Attribute</th>
                  {listings.map((item) => (
                    <th key={item.id} className="px-4 py-3 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-[#172B3A]">{item.title}</span>
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          className="text-xs text-[#172B3A]/45 hover:text-red-600"
                        >
                          Remove
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#172B3A]/10 text-xs">
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">Provider</td>
                  {listings.map((item) => {
                    const biz = businessesMap.get(item.businessId);
                    return (
                      <td key={item.id} className="px-4 py-3 text-[#172B3A]">
                        {getPublicProviderLabel(item, biz)} ·{' '}
                        {biz?.verificationStatus === 'APPROVED' ? 'Verified' : 'Pending'}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">Distance</td>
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
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">Displayed Price</td>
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
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">Pricing Model</td>
                  {listings.map((item) => (
                    <td key={item.id} className="px-4 py-3 text-[#172B3A]">
                      {formatPricingModelLabel(item.pricingModel)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">Additional Fees / Deposit</td>
                  {listings.map((item) => (
                    <td key={item.id} className="px-4 py-3 font-mono tabular-nums text-[#172B3A]">
                      {item.calloutFee
                        ? `Call-out: ${formatEtb(item.calloutFee)}`
                        : item.depositAmount
                          ? `Deposit: ${formatEtb(item.depositAmount)}`
                          : item.minimumCharge
                            ? `Min charge: ${formatEtb(item.minimumCharge)}`
                            : 'None'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">Delivery &amp; Acceptance</td>
                  {listings.map((item) => {
                    const isOrderable = item.listingType === 'PRODUCT' || item.listingType === 'FOOD';
                    if (!isOrderable) {
                      return (
                        <td key={item.id} className="px-4 py-3 text-[#172B3A]/65">
                          Direct Contact &amp; Service Contract
                        </td>
                      );
                    }
                    const pol = getListingPolicy(item);
                    return (
                      <td key={item.id} className="px-4 py-3 text-[#172B3A]">
                        {pol.deliveryAvailable
                          ? `With Delivery (~${pol.estimatedDeliveryMinutes} min${
                              pol.freeDeliveryMaxKm > 0
                                ? ` · Free 0–${pol.freeDeliveryMaxKm} km`
                                : ' · Buyer pays delivery'
                            })`
                          : 'Without Delivery (Pickup Only)'}{' '}
                        ·{' '}
                        {pol.isFood
                          ? 'Order Request'
                          : pol.immediateAcceptance
                            ? `Immediate Accept (~${pol.estimatedReadyMinutes} min)`
                            : 'Seller Accept'}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">Tax / VAT</td>
                  {listings.map((item) => {
                    const isOrderable = item.listingType === 'PRODUCT' || item.listingType === 'FOOD';
                    if (!isOrderable) {
                      return (
                        <td key={item.id} className="px-4 py-3 text-[#172B3A]/65">
                          Per Service Agreement
                        </td>
                      );
                    }
                    const pol = getListingPolicy(item);
                    return (
                      <td key={item.id} className="px-4 py-3 text-[#172B3A]">
                        {pol.taxResponsibility === 'SELLER'
                          ? 'From Seller (Buyer pays visible amount only)'
                          : 'From Buyer (+VAT added at checkout)'}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">If Unsatisfied (Return Loss)</td>
                  {listings.map((item) => {
                    const isOrderable = item.listingType === 'PRODUCT' || item.listingType === 'FOOD';
                    if (!isOrderable) {
                      return (
                        <td key={item.id} className="px-4 py-3 text-[#172B3A]/65">
                          Per Service Contract Terms
                        </td>
                      );
                    }
                    const pol = getListingPolicy(item);
                    return (
                      <td key={item.id} className="px-4 py-3 font-mono tabular-nums text-[#172B3A]">
                        {pol.returnable
                          ? `${pol.returnWindowDays}d · ${pol.returnLossPercent}% + ${formatEtb(pol.returnLossFixedEtb)}${
                              pol.deliveryAvailable
                                ? pol.deliveryFeeNonRefundableOnReturn
                                  ? ' · Loses delivery fee'
                                  : ' · Delivery refunded'
                                : ''
                            }`
                          : 'Non-Returnable (100% loss)'}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-[#172B3A]/65">Rating & Availability</td>
                  {listings.map((item) => (
                    <td key={item.id} className="px-4 py-3 font-mono tabular-nums text-[#172B3A]">
                      {Number(item.ratingAvg).toFixed(1)} ★ ({item.ratingCount}) · {item.availabilityStatus}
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
                          {mine ? 'View / Edit My Ad' : 'Inspect & Proceed'}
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
