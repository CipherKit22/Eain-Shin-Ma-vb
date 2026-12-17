import React from 'react';
import { formatDigits, formatRelativeTime, type Language } from '../i18n/translations';
import type { AuthUser, FamilyLocationShare, FamilyMember } from '../types';
import { Avatar } from './Avatar';

interface LocationShareCardProps {
  language: Language;
  authUser: AuthUser | null;
  currentUser: FamilyMember | null;
  members: FamilyMember[];
  locations: FamilyLocationShare[];
  onShareLocation: (payload: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    isLive: boolean;
    durationMinutes?: number;
    note?: string;
    triggerAlert?: boolean;
  }) => Promise<void>;
  onStopLiveLocation: () => Promise<void>;
  onRefreshLocations: () => void;
}

const LIVE_DURATIONS = [15, 30, 60] as const;

export const LocationShareCard: React.FC<LocationShareCardProps> = ({
  language,
  authUser,
  currentUser,
  members,
  locations,
  onShareLocation,
  onStopLiveLocation,
  onRefreshLocations,
}) => {
  const isParentManager = authUser?.role === 'mother' || authUser?.role === 'admin';
  const myMemberId = currentUser?.id ?? authUser?.memberId ?? authUser?.id ?? '';

  const [noteDraft, setNoteDraft] = React.useState('');
  const [liveDurationMin, setLiveDurationMin] = React.useState<number>(15);
  const [sendingOneShot, setSendingOneShot] = React.useState(false);
  const [startingLive, setStartingLive] = React.useState(false);
  const [isLiveActive, setIsLiveActive] = React.useState(false);
  const [liveExpiresAtMs, setLiveExpiresAtMs] = React.useState<number | null>(null);
  const [remainingSec, setRemainingSec] = React.useState<number>(0);
  const [geoError, setGeoError] = React.useState<string | null>(null);

  const watchIdRef = React.useRef<number | null>(null);
  const lastLiveSentAtRef = React.useRef<number>(0);
  const latestCoordsRef = React.useRef<{ lat: number; lng: number; acc?: number } | null>(null);

  const stopWatcher = React.useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsLiveActive(false);
    setLiveExpiresAtMs(null);
    setRemainingSec(0);
  }, []);

  React.useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  // Countdown + periodic heartbeat while live location is active
  React.useEffect(() => {
    if (!isLiveActive || !liveExpiresAtMs) return;
    const tick = () => {
      const leftMs = liveExpiresAtMs - Date.now();
      if (leftMs <= 0) {
        stopWatcher();
        void onStopLiveLocation();
        return;
      }
      setRemainingSec(Math.ceil(leftMs / 1000));

      const coords = latestCoordsRef.current;
      if (coords && Date.now() - lastLiveSentAtRef.current >= 15000) {
        lastLiveSentAtRef.current = Date.now();
        const minsLeft = Math.max(1, Math.ceil(leftMs / 60000));
        void onShareLocation({
          lat: coords.lat,
          lng: coords.lng,
          accuracyMeters: coords.acc,
          isLive: true,
          durationMinutes: minsLeft,
          note: noteDraft.trim() || undefined,
          triggerAlert: false,
        });
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [isLiveActive, liveExpiresAtMs, noteDraft, onShareLocation, onStopLiveLocation, stopWatcher]);

  const formatGeoError = (err: unknown): string => {
    if (err && typeof err === 'object' && 'code' in err) {
      const code = Number((err as { code?: unknown }).code);
      if (code === 1) {
        return language === 'my'
          ? 'တည်နေရာ ခွင့်ပြုချက် ပိတ်ထားပါသည်။ Browser Location ခွင့်ပြုပေးပါ။'
          : 'Location permission denied. Please allow location access in your browser.';
      }
      if (code === 2) {
        return language === 'my'
          ? 'GPS တည်နေရာ ရှာဖွေ၍ မရနိုင်သေးပါ။'
          : 'Location signal is currently unavailable.';
      }
      if (code === 3) {
        return language === 'my'
          ? 'တည်နေရာ ရယူချိန် ကျော်လွန်သွားပါသည်။ ထပ်မံကြိုးစားပါ။'
          : 'Location request timed out. Please try again.';
      }
    }
    return language === 'my'
      ? 'တည်နေရာ ပေးပို့၍ မရပါ။'
      : 'Could not read your GPS location.';
  };

  const getCurrentPositionAsync = (): Promise<GeolocationPosition> =>
    new Promise((resolve, reject) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        reject(new Error('Geolocation not supported'));
        return;
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 8000,
      });
    });

  const handleSendCurrentLocation = async () => {
    setGeoError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError(
        language === 'my'
          ? 'ဤစက်/Browser တွင် GPS တည်နေရာ မပံ့ပိုးပါ။'
          : 'Geolocation is not supported in this browser.'
      );
      return;
    }
    setSendingOneShot(true);
    try {
      const pos = await getCurrentPositionAsync();
      await onShareLocation({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracyMeters: pos.coords.accuracy,
        isLive: false,
        note: noteDraft.trim() || undefined,
        triggerAlert: true,
      });
    } catch (err) {
      setGeoError(formatGeoError(err));
    } finally {
      setSendingOneShot(false);
    }
  };

  const handleStartLiveLocation = async () => {
    setGeoError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError(
        language === 'my'
          ? 'ဤစက်/Browser တွင် GPS တည်နေရာ မပံ့ပိုးပါ။'
          : 'Geolocation is not supported in this browser.'
      );
      return;
    }
    setStartingLive(true);
    try {
      const pos = await getCurrentPositionAsync();
      const expMs = Date.now() + liveDurationMin * 60 * 1000;
      latestCoordsRef.current = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        acc: pos.coords.accuracy,
      };
      lastLiveSentAtRef.current = Date.now();
      await onShareLocation({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracyMeters: pos.coords.accuracy,
        isLive: true,
        durationMinutes: liveDurationMin,
        note: noteDraft.trim() || undefined,
        triggerAlert: true,
      });

      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }

      watchIdRef.current = navigator.geolocation.watchPosition(
        (nextPos) => {
          latestCoordsRef.current = {
            lat: nextPos.coords.latitude,
            lng: nextPos.coords.longitude,
            acc: nextPos.coords.accuracy,
          };
          if (Date.now() - lastLiveSentAtRef.current >= 15000) {
            lastLiveSentAtRef.current = Date.now();
            const minsLeft = Math.max(1, Math.ceil((expMs - Date.now()) / 60000));
            void onShareLocation({
              lat: nextPos.coords.latitude,
              lng: nextPos.coords.longitude,
              accuracyMeters: nextPos.coords.accuracy,
              isLive: true,
              durationMinutes: minsLeft,
              note: noteDraft.trim() || undefined,
              triggerAlert: false,
            });
          }
        },
        () => {
          // Keep existing coordinates on transient watch failure
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );

      setLiveExpiresAtMs(expMs);
      setIsLiveActive(true);
    } catch (err) {
      setGeoError(formatGeoError(err));
      stopWatcher();
    } finally {
      setStartingLive(false);
    }
  };

  const handleStopLive = async () => {
    stopWatcher();
    await onStopLiveLocation();
  };

  const quickNotes =
    language === 'my'
      ? ['အိမ်ပြန်လာနေပြီ', 'ကျောင်းရောက်ပါပြီ', 'ဘေးကင်းပါတယ်']
      : ['On the way home', 'Arrived at school', 'Safe here'];

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${formatDigits(m, language)}:${formatDigits(String(s).padStart(2, '0'), language)}`;
  };

  const resolvedLocations = React.useMemo(() => {
    const memberMap = new Map(members.map((m) => [m.id, m]));
    return locations.map((loc) => {
      const m = memberMap.get(loc.memberId);
      const isNotExpired =
        loc.isLive && (!loc.expiresAt || new Date(loc.expiresAt).getTime() > Date.now());
      return {
        ...loc,
        memberName: m?.name ?? loc.memberName,
        roleLabel: m?.roleLabel ?? loc.roleLabel,
        avatarKey: m?.avatarKey ?? loc.avatarKey,
        isLive: isNotExpired,
      };
    });
  }, [locations, members]);

  return (
    <div className="bg-white border border-light-outline-variant rounded-2xl p-5 shadow-card flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#E6F3EC] text-[#1B463E] flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              location_on
            </span>
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-title-lg text-light-on-surface truncate">
              {language === 'my'
                ? 'မိဘများထံ တည်နေရာ ပေးပို့ခြင်း'
                : 'Family Location & Live Share'}
            </h2>
            <p className="text-label-sm text-light-on-surface-variant">
              {isParentManager
                ? language === 'my'
                  ? 'သား/သမီးနှင့် မိသားစုဝင်များ ပေးပို့ထားသော တည်နေရာနှင့် Live Location များ'
                  : 'View current pins and live locations shared by children & family'
                : language === 'my'
                ? 'မိဘများထံ လက်ရှိတည်နေရာ ပေးပို့နိုင်သလို Live Location လည်း မျှဝေနိုင်ပါသည်'
                : 'Send your current location to parents or share live location updates'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefreshLocations}
          aria-label={language === 'my' ? 'ပြန်စစ်မယ်' : 'Refresh locations'}
          title={language === 'my' ? 'ပြန်စစ်မယ်' : 'Refresh'}
          className="p-2 rounded-xl border border-light-outline-variant bg-[#F2F5EC] hover:bg-[#EAEFE2] text-[#265C52] cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            refresh
          </span>
        </button>
      </div>

      {/* Sender Controls (Primarily for Son / Daughter / Family Members, and accessible to any member) */}
      <div className="rounded-2xl bg-[#F7F6EF] border border-[#E4E8DA] p-3.5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {quickNotes.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setNoteDraft(preset)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-label cursor-pointer transition-colors ${
                noteDraft === preset
                  ? 'tag-pill border-[#D96B83]/40 font-semibold'
                  : 'bg-white border-[#E4E8DA] text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          placeholder={
            language === 'my'
              ? 'တိုတိုမှတ်ချက် (ဥပမာ - အိမ်ပြန်လာနေပြီ)...'
              : 'Optional note (e.g. On my way home)...'
          }
          className="w-full px-3 py-2 rounded-xl bg-white border border-light-outline-variant text-body-md text-light-on-surface focus:border-[#265C52] focus:outline-none"
        />

        {isLiveActive ? (
          <div className="rounded-xl bg-[#E6F3EC] border border-[#3F8A68]/35 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#3F8A68] opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-[#3F8A68]" />
              </span>
              <div className="flex flex-col">
                <span className="font-label text-label-md font-semibold text-[#1B463E]">
                  {language === 'my'
                    ? 'မိဘများထံ Live Location မျှဝေနေပါသည်'
                    : 'Sharing Live Location with Parents'}
                </span>
                <span className="text-[11px] text-[#265C52] tabular-nums">
                  {language === 'my'
                    ? `ကျန်ချိန် ${formatCountdown(remainingSec)}`
                    : `${formatCountdown(remainingSec)} remaining`}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleStopLive()}
              className="px-3.5 py-2 rounded-xl bg-[#D96B83] hover:opacity-90 text-white font-label text-label-sm font-semibold cursor-pointer shrink-0"
            >
              {language === 'my' ? 'Live ပိတ်မယ်' : 'Stop Live'}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-label-sm font-label text-light-on-surface-variant">
                {language === 'my' ? 'Live Location ကြာချိန်:' : 'Live duration:'}
              </span>
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-white border border-light-outline-variant">
                {LIVE_DURATIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setLiveDurationMin(mins)}
                    className={`px-2.5 py-1 rounded-md font-label text-[11px] font-semibold cursor-pointer ${
                      liveDurationMin === mins
                        ? 'bg-active-nav-pill'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {formatDigits(mins, language)} {language === 'my' ? 'မိနစ်' : 'min'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={sendingOneShot || startingLive}
                onClick={() => void handleSendCurrentLocation()}
                className="py-2.5 px-3.5 rounded-xl bg-[#265C52] hover:bg-[#1B463E] text-white font-label text-label-md font-semibold disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  my_location
                </span>
                <span>
                  {sendingOneShot
                    ? language === 'my'
                      ? 'ပေးပို့နေသည်...'
                      : 'Sending...'
                    : language === 'my'
                    ? 'လက်ရှိတည်နေရာ ပို့မယ်'
                    : 'Send Current Location'}
                </span>
              </button>

              <button
                type="button"
                disabled={sendingOneShot || startingLive}
                onClick={() => void handleStartLiveLocation()}
                className="py-2.5 px-3.5 rounded-xl bg-[#F9DDE4] hover:opacity-90 border border-[#D96B83]/35 text-[#7A3045] font-label text-label-md font-semibold disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  share_location
                </span>
                <span>
                  {startingLive
                    ? language === 'my'
                      ? 'စတင်နေသည်...'
                      : 'Starting...'
                    : language === 'my'
                    ? 'Live Location မျှဝေမယ်'
                    : 'Share Live Location'}
                </span>
              </button>
            </div>
          </div>
        )}

        {geoError && (
          <p role="alert" className="text-label-sm text-error bg-error-container px-3 py-2 rounded-xl">
            {geoError}
          </p>
        )}
      </div>

      {/* Shared Family Locations List */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-md font-semibold text-light-on-surface">
            {language === 'my' ? 'မျှဝေထားသော တည်နေရာများ' : 'Shared Family Locations'}
          </span>
          <span className="text-label-sm text-light-on-surface-variant tabular-nums">
            {formatDigits(resolvedLocations.length, language)}
          </span>
        </div>

        {resolvedLocations.length === 0 ? (
          <p className="text-body-sm text-light-on-surface-variant bg-[#F2F5EC]/60 border border-[#E4E8DA] rounded-xl p-3.5">
            {language === 'my'
              ? 'တည်နေရာ မျှဝေထားခြင်း မရှိသေးပါ။'
              : 'No locations shared yet.'}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {resolvedLocations.map((loc) => {
              const mapUrl = `https://www.google.com/maps?q=${loc.lat.toFixed(6)},${loc.lng.toFixed(6)}`;
              const isMine = Boolean(myMemberId && loc.memberId === myMemberId);
              return (
                <article
                  key={loc.id}
                  className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                    loc.isLive
                      ? 'bg-[#E6F3EC]/55 border-[#3F8A68]/45'
                      : 'bg-light-surface-container-low border-light-outline-variant'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Avatar avatarKey={loc.avatarKey} alt={loc.memberName} className="w-8 h-8" />
                    <div className="flex flex-col min-w-0 gap-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-title text-title-sm font-semibold text-light-on-surface truncate">
                          {loc.memberName}
                        </span>
                        <span className="text-[11px] text-light-on-surface-variant">
                          ({loc.roleLabel})
                        </span>
                        {loc.isLive ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3F8A68] text-white text-[10px] font-label font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            LIVE
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-white border border-light-outline-variant text-[10px] font-label text-light-on-surface-variant">
                            {language === 'my' ? 'လက်ရှိပင်' : 'Pin'}
                          </span>
                        )}
                        {isMine && (
                          <span className="px-1.5 py-0.5 rounded-full tag-pill text-[10px] font-label font-semibold">
                            {language === 'my' ? 'သင်' : 'You'}
                          </span>
                        )}
                      </div>

                      {loc.note && (
                        <p className="text-label-md text-light-on-surface truncate">{loc.note}</p>
                      )}

                      <span className="text-[11px] text-light-on-surface-variant tabular-nums">
                        {formatRelativeTime(loc.updatedAt, 'Just now', language)} ·{' '}
                        {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
                        {loc.accuracyMeters !== undefined ? ` (±${loc.accuracyMeters}m)` : ''}
                      </span>
                    </div>
                  </div>

                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="self-start sm:self-center shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#265C52]/30 hover:bg-[#265C52] hover:text-white text-[#265C52] font-label text-label-sm font-semibold transition-colors"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      open_in_new
                    </span>
                    <span>{language === 'my' ? 'မြေပုံဖွင့်မယ်' : 'Open Map'}</span>
                  </a>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
