import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  KeyRound,
  Landmark,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Phone,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { paymentApi, userApi } from '../api/index.ts';
import type { BankDirectoryItem, KnownLocationRecord } from '../types/nearestyou.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { extractSubCitiesFromKnownLocations } from '../utils/geo.ts';
import {
  translateRole,
  translateStatus,
  TRANSLATIONS,
  type AppLanguage,
} from '../utils/i18n.ts';

interface AccountProfileModalProps {
  open: boolean;
  onClose: () => void;
  language: AppLanguage;
  selectedSubCity: string;
  knownLocations?: KnownLocationRecord[];
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeSubCity: (name: string) => void;
  onOpenProviderKyc: () => void;
  onOpenActivity: () => void;
  onNotify: (msg: string) => void;
}

async function compressAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Could not read image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not load image file.'));
    reader.readAsDataURL(file);
  });
}

export const AccountProfileModal: React.FC<AccountProfileModalProps> = ({
  open,
  onClose,
  language,
  selectedSubCity,
  knownLocations,
  onChangeLanguage,
  onChangeSubCity,
  onOpenProviderKyc,
  onOpenActivity,
  onNotify,
}) => {
  const subCities = useMemo(() => extractSubCitiesFromKnownLocations(knownLocations), [knownLocations]);
  const {
    firebaseUser,
    dbUser,
    authError,
    clearAuthError,
    updateAccountProfile,
    updateAccountPassword,
    linkEmailPassword,
    sendPasswordReset,
    refreshProfile,
    logout,
  } = useAuth();

  const [tab, setTab] = useState<'PROFILE' | 'PAYOUT' | 'SECURITY' | 'ROLES'>('PROFILE');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [defaultSubCity, setDefaultSubCity] = useState(selectedSubCity);
  const [preferredLanguage, setPreferredLanguage] = useState<AppLanguage>(language);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('');

  const t = TRANSLATIONS[language].profileModal;
  const tc = TRANSLATIONS[language].common;
  // Personal payout account state (drivers & independent service givers)
  const [banks, setBanks] = useState<BankDirectoryItem[]>([]);
  const [payoutBankCode, setPayoutBankCode] = useState('128');
  const [payoutBankName, setPayoutBankName] = useState('Commercial Bank of Ethiopia (CBE)');
  const [payoutAccountNumber, setPayoutAccountNumber] = useState('');
  const [payoutAccountName, setPayoutAccountName] = useState('');
  const [payoutTelebirrNumber, setPayoutTelebirrNumber] = useState('');
  const [payoAccountHandle, setPayoAccountHandle] = useState('');
  const [preferredPayoutGateway, setPreferredPayoutGateway] = useState<'BOTH' | 'CHAPA' | 'PAYO'>('BOTH');

  // Security tab state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [loadingBanks, setLoadingBanks] = useState(false);
  const [localMsg, setLocalMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!open || !firebaseUser) return;
    setFullName(dbUser?.fullName || firebaseUser.displayName || '');
    setPhoneNumber(dbUser?.phoneNumber || '');
    setDefaultSubCity(dbUser?.defaultSubCity || selectedSubCity);
    const dbLang = dbUser?.preferredLanguage;
    setPreferredLanguage(
      dbLang === 'am' || dbLang === 'om' || dbLang === 'en' ? dbLang : language
    );
    setProfilePhotoUrl(dbUser?.profilePhotoUrl || firebaseUser.photoURL || '');
    setPayoutBankCode(dbUser?.payoutBankCode || '128');
    setPayoutBankName(dbUser?.payoutBankName || 'Commercial Bank of Ethiopia (CBE)');
    setPayoutAccountNumber(dbUser?.payoutAccountNumber || '');
    setPayoutAccountName(dbUser?.payoutAccountName || dbUser?.fullName || '');
    setPayoutTelebirrNumber(dbUser?.payoutTelebirrNumber || dbUser?.phoneNumber || '');
    setPayoAccountHandle(dbUser?.payoAccountHandle || '');
    const prefGw = dbUser?.preferredPayoutGateway;
    setPreferredPayoutGateway(
      prefGw === 'CHAPA' || prefGw === 'PAYO' ? prefGw : 'BOTH'
    );
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setLocalMsg(null);
    clearAuthError();
    setLoadingBanks(true);
    paymentApi
      .getBanks()
      .then((res) => {
        if (Array.isArray(res.data)) setBanks(res.data);
      })
      .catch(() => {})
      .finally(() => setLoadingBanks(false));
  }, [open, firebaseUser, dbUser]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !firebaseUser) return null;

  const providerIds = (firebaseUser.providerData || []).map((p) => p.providerId);
  const hasPasswordProvider = Boolean(dbUser?.hasPassword || providerIds.includes('password'));
  const hasGoogleProvider = providerIds.includes('google.com');

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressAvatarDataUrl(file);
      setProfilePhotoUrl(compressed);
      setLocalMsg(null);
    } catch {
      setLocalMsg({
        type: 'err',
        text:
          language === 'am'
            ? 'የተመረጠውን ፎቶ ማዘጋጀት አልተቻለም።'
            : language === 'om'
              ? 'Suuraa filatame qopheessuun hin danda’amne.'
              : 'Could not process the selected photo.',
      });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalMsg(null);
    if (!fullName.trim()) {
      setLocalMsg({
        type: 'err',
        text:
          language === 'am'
            ? 'ሙሉ ስም ያስፈልጋል።'
            : language === 'om'
              ? 'Maqaan guutuun barbaachisaa dha.'
              : 'Full Name is required.',
      });
      return;
    }
    const sc = subCities.find((c) => c.name === defaultSubCity) || subCities[0];
    setSaving(true);
    try {
      const updated = await updateAccountProfile({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        preferredLanguage,
        defaultSubCity: sc.name,
        defaultLat: sc.lat,
        defaultLng: sc.lng,
        profilePhotoUrl,
      });
      if (updated) {
        onChangeLanguage(preferredLanguage);
        onChangeSubCity(sc.name);
        setLocalMsg({
          type: 'ok',
          text:
            preferredLanguage === 'am'
              ? 'መገለጫው ተቀምጧል እና ተመሳስሏል።'
              : preferredLanguage === 'om'
                ? 'Piroofayiliin olkaa’ameera; wal-simsiifameera.'
                : 'Profile saved and synchronized.',
        });
        onNotify(
          preferredLanguage === 'am'
            ? 'መገለጫው ታድሷል።'
            : preferredLanguage === 'om'
              ? 'Piroofayiliin haaromfameera.'
              : 'Profile updated.'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalMsg(null);
    if (newPassword.length < 6) {
      setLocalMsg({
        type: 'err',
        text:
          language === 'am'
            ? 'አዲሱ የይለፍ ቃል ቢያንስ 6 ፊደላት/ቁጥሮች መሆን አለበት።'
            : language === 'om'
              ? 'Jechi darbii haaraan yoo xiqqaate qubee 6 qabaachuu qaba.'
              : 'New password must be at least 6 characters.',
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setLocalMsg({
        type: 'err',
        text:
          language === 'am'
            ? 'አዲሶቹ የይለፍ ቃላት አይመሳሰሉም።'
            : language === 'om'
              ? 'Jechi darbii haaraan wal hin simne.'
              : 'New passwords do not match.',
      });
      return;
    }
    setSaving(true);
    try {
      const ok = hasPasswordProvider
        ? await updateAccountPassword(currentPassword, newPassword)
        : await linkEmailPassword(newPassword);
      if (ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
        setLocalMsg({
          type: 'ok',
          text: hasPasswordProvider
            ? language === 'am'
              ? 'የይለፍ ቃል በተሳካ ሁኔታ ተዘምኗል።'
              : language === 'om'
                ? 'Jechi darbii milkaa’inaan haaromfameera.'
                : 'Password updated successfully.'
            : language === 'am'
              ? 'ኢሜይል እና የይለፍ ቃል መግቢያ ከመለያዎ ጋር ተገናኝቷል።'
              : language === 'om'
                ? 'Iimeeyilii fi jecha darbiin seenuun akkaawuntii keessanitti hidhameera.'
                : 'Email & password sign-in linked to your account.',
        });
        onNotify(
          language === 'am'
            ? 'የመለያ ደህንነት ታድሷል።'
            : language === 'om'
              ? 'Nageenyi akkaawuntii haaromfameera.'
              : 'Account security updated.'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSendReset = async () => {
    if (!firebaseUser.email) return;
    setLocalMsg(null);
    setSaving(true);
    try {
      const ok = await sendPasswordReset(firebaseUser.email);
      if (ok) {
        setLocalMsg({
          type: 'ok',
          text:
            language === 'am'
              ? `የይለፍ ቃል ዳግም ማስጀመሪያ ኢሜይል ወደ ${firebaseUser.email} ተልኳል።`
              : language === 'om'
                ? `Iimeeyiliin jecha darbii haaromsuu gara ${firebaseUser.email} ergameera.`
                : `Password reset email sent to ${firebaseUser.email}.`,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSavePayoutAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalMsg(null);
    if (!payoutAccountNumber.trim() && !payoutTelebirrNumber.trim() && !payoAccountHandle.trim()) {
      setLocalMsg({
        type: 'err',
        text:
          language === 'am'
            ? 'ቢያንስ አንድ የክፍያ መቀበያ ሂሳብ ያስገቡ (ባንክ፣ ቴሌብር ወይም ፓዮ)።'
            : language === 'om'
              ? 'Yoo xiqqaate akkaawuntii kaffaltii tokko galchi (Baankii, Telebirr ykn Payo).'
              : 'Enter at least one payout account (Bank Account, Telebirr, or Payo handle).',
      });
      return;
    }
    setSaving(true);
    try {
      const matchedBank = banks.find((b) => b.code === payoutBankCode);
      const res = await userApi.updatePayoutAccount({
        payoutBankCode,
        payoutBankName: matchedBank?.name || payoutBankName,
        payoutAccountNumber: payoutAccountNumber.trim(),
        payoutAccountName: payoutAccountName.trim() || fullName.trim(),
        payoutTelebirrNumber: payoutTelebirrNumber.trim(),
        payoAccountHandle: payoAccountHandle.trim(),
        preferredPayoutGateway,
      });
      await refreshProfile();
      const subId = res.data?.chapaSubaccountId;
      setLocalMsg({
        type: 'ok',
        text: subId
          ? language === 'am'
            ? `የግል የክፍያ ሂሳብ ተቀምጦ የቻፓ ንዑስ ሂሳብ (${subId}) ተዘጋጅቷል።`
            : language === 'om'
              ? `Akkaawuntiin kaffaltii olkaa’ameera; subaccount Chapa (${subId}) qophaa’eera.`
              : `Own payout account saved & Chapa subaccount (${subId}) provisioned.`
          : language === 'am'
            ? 'የግል የሽያጭ ክፍያ መቀበያ ሂሳብ ተቀምጧል።'
            : language === 'om'
              ? 'Akkaawuntiin kaffaltii gurgurtaa kallattii olkaa’ameera.'
              : 'Own payout account saved for direct sales settlement.',
      });
      onNotify(
        language === 'am'
          ? 'የግል የሽያጭ ክፍያ ሂሳብ ተቀምጧል።'
          : language === 'om'
            ? 'Akkaawuntiin kaffaltii dhuunfaa olkaa’ameera.'
            : 'Personal sales payout account saved.'
      );
    } catch (err: any) {
      setLocalMsg({
        type: 'err',
        text:
          err?.response?.data?.error ||
          (language === 'am'
            ? 'የክፍያ ሂሳብን ማስቀመጥ አልተቻለም።'
            : language === 'om'
              ? 'Akkaawuntii kaffaltii olkaa’uun hin danda’amne.'
              : 'Could not save payout account.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const displayInitial = (fullName || firebaseUser.email || 'U').charAt(0).toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B3A]/55 p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#172B3A]/10 bg-white shadow-2xl my-auto"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#172B3A]/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3 min-w-0">
            {profilePhotoUrl ? (
              <img
                src={profilePhotoUrl}
                alt={fullName || 'Profile'}
                className="h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-full border border-[#172B3A]/15 object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full bg-[#176B52] font-display text-lg font-bold text-white">
                {displayInitial}
              </div>
            )}
            <div className="min-w-0">
              <h2
                id="profile-modal-title"
                className="truncate font-display text-base sm:text-lg font-bold text-[#172B3A]"
              >
                {dbUser?.fullName || firebaseUser.displayName || t.titleFallback}
              </h2>
              <p className="truncate text-xs text-[#172B3A]/65">{firebaseUser.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tc.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#172B3A]/60 hover:bg-[#F4F6F5] hover:text-[#172B3A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5] p-1 text-xs">
          {[
            { id: 'PROFILE', label: t.tabProfile },
            { id: 'PAYOUT', label: t.tabPayout },
            { id: 'SECURITY', label: t.tabSecurity },
            { id: 'ROLES', label: t.tabRoles },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id as typeof tab);
                setLocalMsg(null);
              }}
              className={`min-h-[38px] rounded-lg px-2 font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-white text-[#176B52] shadow-sm'
                  : 'text-[#172B3A]/65 hover:text-[#172B3A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {(localMsg || authError) && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              localMsg?.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-[#176B52]'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {localMsg?.text || authError}
          </div>
        )}

        {/* TAB 1: Profile Details */}
        {tab === 'PROFILE' && (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-3 text-xs">
              <div className="flex items-center gap-2 text-[#172B3A]/75">
                <Camera className="h-4 w-4 text-[#176B52]" />
                <span>{t.profilePhoto}</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="cursor-pointer rounded-lg border border-[#176B52]/30 bg-white px-3 py-1.5 font-semibold text-[#176B52] hover:bg-emerald-50">
                  {t.uploadPhoto}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {profilePhotoUrl && (
                  <button
                    type="button"
                    onClick={() => setProfilePhotoUrl('')}
                    className="rounded-lg border border-[#172B3A]/15 bg-white px-2.5 py-1.5 font-medium text-[#172B3A]/70 hover:bg-red-50 hover:text-red-700"
                  >
                    {t.removePhoto}
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">{t.fullNameLabel}</label>
                <div className="relative mt-1">
                  <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#172B3A]/45" />
                  <input
                    required
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#172B3A]/15 pl-8 pr-3 text-xs focus:border-[#176B52] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {t.phoneNumber}
                </label>
                <div className="relative mt-1">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#172B3A]/45" />
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+251 9..."
                    className="h-10 w-full rounded-lg border border-[#172B3A]/15 pl-8 pr-3 text-xs focus:border-[#176B52] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {t.defaultSubCity}
                </label>
                <div className="relative mt-1">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#176B52]" />
                  <select
                    value={defaultSubCity}
                    onChange={(e) => setDefaultSubCity(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] pl-8 pr-2 text-xs font-medium focus:border-[#176B52] focus:outline-none"
                  >
                    {subCities.map((sc) => (
                      <option key={sc.name} value={sc.name}>
                        {sc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172B3A]/75">
                  {t.preferredLanguage}
                </label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as AppLanguage)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-3 text-xs font-semibold focus:border-[#176B52] focus:outline-none"
                >
                  <option value="en">EN · English</option>
                  <option value="am">AM · አማርኛ</option>
                  <option value="om">OM · Afaan Oromoo</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving ? t.savingProfile : t.saveProfile}
            </button>
          </form>
        )}

        {/* TAB 1B: Personal Payout Collection Account (Drivers & Individual Service Givers) */}
        {tab === 'PAYOUT' && (
          <form onSubmit={handleSavePayoutAccount} className="space-y-3.5 text-xs">
            <div className="rounded-xl border border-[#176B52]/20 bg-emerald-50/40 p-3 space-y-1">
              <p className="flex items-center gap-1.5 font-semibold text-[#176B52]">
                <Landmark className="h-3.5 w-3.5" />
                {t.payoutHeading}
              </p>
              <p className="text-[11px] text-[#172B3A]/75">
                {t.payoutDesc}
              </p>
              {dbUser?.chapaSubaccountId && (
                <p className="font-mono text-[11px] font-semibold text-[#176B52]">
                  {t.chapaSubaccountId}: {dbUser.chapaSubaccountId}
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between">
                  <label className="block font-medium text-[#172B3A]/75">{t.ethiopianBank}</label>
                  {loadingBanks && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#176B52]">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {t.loadingBanks}
                    </span>
                  )}
                </div>
                <select
                  value={payoutBankCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    setPayoutBankCode(code);
                    const b = banks.find((x) => x.code === code);
                    if (b) setPayoutBankName(b.name);
                  }}
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-2.5 text-xs"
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
                <label className="block font-medium text-[#172B3A]/75">{t.accountNumber}</label>
                <input
                  type="text"
                  value={payoutAccountNumber}
                  onChange={(e) => setPayoutAccountNumber(e.target.value)}
                  placeholder="e.g., 1000123456789"
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-medium text-[#172B3A]/75">{t.accountHolderName}</label>
                <input
                  type="text"
                  value={payoutAccountName}
                  onChange={(e) => setPayoutAccountName(e.target.value)}
                  placeholder="Registered bank account name"
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block font-medium text-[#172B3A]/75">{t.telebirrNumber}</label>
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
                <label className="block font-medium text-[#172B3A]/75">{t.payoHandle}</label>
                <input
                  type="text"
                  value={payoAccountHandle}
                  onChange={(e) => setPayoAccountHandle(e.target.value)}
                  placeholder="@payo_handle or phone"
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block font-medium text-[#172B3A]/75">{t.preferredGateway}</label>
                <select
                  value={preferredPayoutGateway}
                  onChange={(e) =>
                    setPreferredPayoutGateway(e.target.value as 'BOTH' | 'CHAPA' | 'PAYO')
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 bg-[#F4F6F5] px-2.5 text-xs font-semibold"
                >
                  <option value="BOTH">{t.bothGateways}</option>
                  <option value="CHAPA">{t.chapaSplit}</option>
                  <option value="PAYO">{t.payoDirect}</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#176B52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125641] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving ? t.savingPayout : t.savePayout}
            </button>
          </form>
        )}

        {/* TAB 2: Security & Password */}
        {tab === 'SECURITY' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-3.5 text-xs space-y-2">
              <p className="font-semibold text-[#172B3A] flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-[#176B52]" />
                {t.connectedSignIn}
              </p>
              <div className="flex flex-wrap gap-2">
                {hasPasswordProvider && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#176B52]/30 bg-white px-2.5 py-1 font-medium text-[#176B52]">
                    <CheckCircle2 className="h-3 w-3" />
                    {t.emailPassword}
                  </span>
                )}
                {hasGoogleProvider && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#176B52]/30 bg-white px-2.5 py-1 font-medium text-[#176B52]">
                    <CheckCircle2 className="h-3 w-3" />
                    {t.googleAccount}
                  </span>
                )}
              </div>
            </div>

            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              <p className="text-xs font-semibold text-[#172B3A]">
                {hasPasswordProvider ? t.changePassword : t.addPassword}
              </p>

              {hasPasswordProvider && (
                <div>
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {t.currentPassword}
                  </label>
                  <div className="relative mt-1">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#172B3A]/45" />
                    <input
                      required
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder={t.currentPassword}
                      className="h-10 w-full rounded-lg border border-[#172B3A]/15 pl-8 pr-3 text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {t.newPasswordMin}
                  </label>
                  <input
                    required
                    minLength={6}
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t.newPasswordMin}
                    className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172B3A]/75">
                    {t.confirmNewPassword}
                  </label>
                  <input
                    required
                    minLength={6}
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder={t.confirmNewPassword}
                    className="mt-1 h-10 w-full rounded-lg border border-[#172B3A]/15 px-3 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex flex-1 min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#172B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#176B52] disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {saving
                    ? t.updating
                    : hasPasswordProvider
                      ? t.updatePassword
                      : t.setPassword}
                </button>
                {hasPasswordProvider && firebaseUser.email && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSendReset}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#172B3A]/15 px-3 py-2 text-xs font-semibold text-[#172B3A] hover:bg-[#F4F6F5] disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {t.emailResetLink}
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* TAB 3: Roles & KYC Summary */}
        {tab === 'ROLES' && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#172B3A]/10 bg-[#F4F6F5]/60 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[#172B3A]/65">{t.accountStatus}</span>
                <span className="font-mono font-bold text-[#176B52]">
                  {translateStatus(dbUser?.accountStatus || 'ACTIVE', language)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#172B3A]/65">{t.providerKyc}</span>
                <span className="font-mono font-semibold text-[#172B3A]">
                  {translateStatus(dbUser?.providerVerificationStatus || 'UNREGISTERED', language)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#172B3A]/65">{t.livenessCheck}</span>
                <span className="font-mono font-semibold text-[#172B3A]">
                  {translateStatus(dbUser?.livenessStatus || 'NOT_STARTED', language)}
                </span>
              </div>
              {dbUser?.faydaIdNumber && (
                <div className="flex items-center justify-between">
                  <span className="text-[#172B3A]/65">{t.faydaId}</span>
                  <span className="font-mono font-semibold text-[#172B3A]">
                    {dbUser.faydaIdNumber}
                  </span>
                </div>
              )}
              {dbUser?.createdAt && (
                <div className="flex items-center justify-between">
                  <span className="text-[#172B3A]/65">{t.memberSince}</span>
                  <span className="font-mono text-[#172B3A]">
                    {new Date(dbUser.createdAt).toLocaleDateString()}
                  </span>
                </div>
              )}
              <div className="border-t border-[#172B3A]/10 pt-2">
                <p className="text-[#172B3A]/65 mb-1.5">{t.activeRoles}</p>
                <div className="flex flex-wrap gap-1.5">
                  {(dbUser?.roles || ['CUSTOMER']).map((role) => (
                    <span
                      key={role}
                      className="inline-flex items-center gap-1 rounded border border-[#176B52]/25 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#176B52]"
                    >
                      <ShieldCheck className="h-3 w-3" />
                      {translateRole(role, language)}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div
              className={`grid gap-2 ${
                dbUser?.providerVerificationStatus === 'VERIFIED'
                  ? 'grid-cols-1'
                  : 'grid-cols-1 min-[380px]:grid-cols-2'
              }`}
            >
              {dbUser?.providerVerificationStatus !== 'VERIFIED' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProviderKyc();
                  }}
                  className="min-h-[40px] rounded-lg border border-[#176B52]/30 bg-emerald-50/50 px-3 py-2 font-semibold text-[#176B52] hover:bg-emerald-50"
                >
                  {t.providerKycQr}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenActivity();
                }}
                className="min-h-[40px] rounded-lg border border-[#172B3A]/15 px-3 py-2 font-semibold text-[#172B3A] hover:bg-[#F4F6F5]"
              >
                {t.myActivity}
              </button>
            </div>
          </div>
        )}
        </div>

        {/* Footer Sign Out */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#172B3A]/10 bg-[#F4F6F5]/50 px-4 py-3 sm:px-6">
          <span className="text-[11px] text-[#172B3A]/55">
            {dbUser?.defaultSubCity || selectedSubCity} ·{' '}
            {preferredLanguage.toUpperCase()}
          </span>
          <button
            type="button"
            disabled={signingOut}
            onClick={async () => {
              setSigningOut(true);
              try {
                await logout();
                onClose();
                onNotify(
                  language === 'am'
                    ? 'ወጥተዋል።'
                    : language === 'om'
                      ? 'Baateerta.'
                      : 'Signed out.'
                );
              } finally {
                setSigningOut(false);
              }
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#172B3A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#176B52] disabled:opacity-60"
          >
            {signingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            {signingOut ? t.signingOut : t.signOut}
          </button>
        </div>
      </div>
    </div>
  );
};
