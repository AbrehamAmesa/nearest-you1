import { TRANSLATIONS, type AppLanguage } from './i18n.ts';

export interface PresenceStatusDisplay {
  isActiveNow: boolean;
  label: string;
  shortLabel: string;
}

export function formatLastSeenStatus(
  lastSeenAt?: string | null,
  activeLastMinute?: boolean,
  nowMs = Date.now(),
  lang: AppLanguage = 'en'
): PresenceStatusDisplay {
  const tp = TRANSLATIONS[lang]?.presence || TRANSLATIONS.en.presence;
  if (lastSeenAt) {
    const ts = new Date(lastSeenAt).getTime();
    if (!Number.isNaN(ts)) {
      const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
      if (diffSec <= 65) {
        return {
          isActiveNow: true,
          label: tp.activeNow,
          shortLabel: tp.activeNow,
        };
      }
      if (diffSec < 3600) {
        const mins = Math.max(1, Math.floor(diffSec / 60));
        const text = tp.minutesAgo.replace('{n}', String(mins));
        return {
          isActiveNow: false,
          label: text,
          shortLabel: text,
        };
      }
      if (diffSec < 86400) {
        const hrs = Math.floor(diffSec / 3600);
        const text = tp.hoursAgo.replace('{n}', String(hrs));
        return {
          isActiveNow: false,
          label: text,
          shortLabel: text,
        };
      }
      const days = Math.floor(diffSec / 86400);
      const text = tp.daysAgo.replace('{n}', String(days));
      return {
        isActiveNow: false,
        label: text,
        shortLabel: text,
      };
    }
  }

  if (activeLastMinute) {
    return {
      isActiveNow: true,
      label: tp.activeNow,
      shortLabel: tp.activeNow,
    };
  }

  return {
    isActiveNow: false,
    label: tp.offline,
    shortLabel: tp.offline,
  };
}

export function formatEtaClock(
  isoOrNull?: string | null,
  fallbackMinutes?: number | null,
  lang: AppLanguage = 'en'
): string {
  const tp = TRANSLATIONS[lang]?.presence || TRANSLATIONS.en.presence;
  const minUnit = lang === 'am' ? 'ደቂቃ' : lang === 'om' ? 'daq' : 'min';
  if (isoOrNull) {
    const d = new Date(isoOrNull);
    if (!Number.isNaN(d.getTime())) {
      const clock = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (fallbackMinutes && fallbackMinutes > 0) {
        return tp.approxClockMin
          .replace('{min}', String(fallbackMinutes))
          .replace('{clock}', clock);
      }
      return clock;
    }
  }
  if (fallbackMinutes && fallbackMinutes > 0) {
    return `~${fallbackMinutes} ${minUnit}`;
  }
  return tp.confirmedOnAccept;
}
