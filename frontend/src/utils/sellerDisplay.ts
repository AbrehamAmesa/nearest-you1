import type { Business, Listing } from '../types/nearestyou.ts';
import type { AppLanguage } from './i18n.ts';

const SERVICE_GIVER_TYPES = new Set([
  'JOB_SEEKER',
  'SERVICE',
  'HEALTHCARE',
  'EDUCATION',
  'TRANSPORT',
  'EVENT',
]);

const LABELS: Record<
  AppLanguage,
  {
    serviceGiver: string;
    jobSeeker: string;
    verifiedEmployer: string;
    verifiedPropertyHost: string;
    verifiedSeller: string;
  }
> = {
  en: {
    serviceGiver: 'Service Giver',
    jobSeeker: 'Job Seeker',
    verifiedEmployer: 'Verified Employer',
    verifiedPropertyHost: 'Verified Property Host',
    verifiedSeller: 'Verified Seller',
  },
  am: {
    serviceGiver: 'አገልግሎት ሰጪ',
    jobSeeker: 'ስራ ፈላጊ',
    verifiedEmployer: 'የተረጋገጠ አሰሪ',
    verifiedPropertyHost: 'የተረጋገጠ አከራይ',
    verifiedSeller: 'የተረጋገጠ ሻጭ',
  },
  om: {
    serviceGiver: 'Kennituu Tajaajilaa',
    jobSeeker: 'Barbaadaa Hojii',
    verifiedEmployer: 'Hojjechiisaa Mirkanaa’e',
    verifiedPropertyHost: 'Abbaa Qabeenyaa Mirkanaa’e',
    verifiedSeller: 'Gurguraa Mirkanaa’e',
  },
};

/**
 * Extracts the advertiser's personal name from their User Profile (`ownerFullName`),
 * falling back to `businessName` only when a separate user profile name is unavailable.
 */
export function getAdvertiserProfileName(
  business?: Pick<Business, 'ownerFullName' | 'businessName'> | null,
  lang: AppLanguage = 'en'
): string {
  const profileName = business?.ownerFullName?.trim();
  if (profileName && profileName.toLowerCase() !== 'nearest you user') {
    return profileName;
  }
  const bizName = business?.businessName?.trim();
  if (bizName) {
    return bizName;
  }
  return LABELS[lang].serviceGiver;
}

/**
 * Service givers (including individual job seekers advertising themselves) display their
 * user profile name publicly on discovery cards, recommendations, and listing previews.
 * Other sellers (retail products, food, rentals, employer job ads) hide their name
 * publicly and display it at message / order communication time only.
 */
export function isServiceGiverOrJobSeeker(
  listing?: Pick<Listing, 'listingType'> | null,
  business?: Pick<Business, 'profileType'> | null
): boolean {
  if (business?.profileType === 'INDIVIDUAL_JOB_SEEKER') {
    return true;
  }
  const type = (listing?.listingType || '').toUpperCase();
  return SERVICE_GIVER_TYPES.has(type);
}

export function getPublicProviderLabel(
  listing?: Pick<Listing, 'listingType'> | null,
  business?: Pick<Business, 'ownerFullName' | 'businessName' | 'profileType'> | null,
  lang: AppLanguage = 'en'
): string {
  if (isServiceGiverOrJobSeeker(listing, business)) {
    return getAdvertiserProfileName(business, lang);
  }
  const type = (listing?.listingType || '').toUpperCase();
  const l = LABELS[lang];
  if (type === 'JOB') return l.verifiedEmployer;
  if (type === 'RENTAL') return l.verifiedPropertyHost;
  return l.verifiedSeller;
}

export function getMessageTimeProviderLabel(
  listing?: Pick<Listing, 'listingType'> | null,
  business?: Pick<Business, 'ownerFullName' | 'businessName' | 'profileType'> | null,
  lang: AppLanguage = 'en'
): string {
  const profileName = getAdvertiserProfileName(business, lang);
  const bizName = business?.businessName?.trim();
  if (
    bizName &&
    bizName !== profileName &&
    business?.profileType !== 'INDIVIDUAL_JOB_SEEKER' &&
    listing?.listingType !== 'JOB_SEEKER'
  ) {
    return `${profileName} (${bizName})`;
  }
  return profileName;
}

export function getPublicProviderRoleLabel(
  listing?: Pick<Listing, 'listingType'> | null,
  business?: Pick<Business, 'profileType'> | null,
  lang: AppLanguage = 'en'
): string | null {
  const l = LABELS[lang];
  if (
    listing?.listingType === 'JOB_SEEKER' ||
    business?.profileType === 'INDIVIDUAL_JOB_SEEKER'
  ) {
    return l.jobSeeker;
  }
  if (isServiceGiverOrJobSeeker(listing, business)) {
    return l.serviceGiver;
  }
  return null;
}
