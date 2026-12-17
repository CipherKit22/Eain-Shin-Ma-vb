import React from 'react';
import { TRANSLATIONS, formatDigits, type Language } from '../i18n/translations';
import type { AuthUser, AvailabilityStatus, AvatarKey, FamilyMember } from '../types';
import { Avatar } from './Avatar';
import { LanguageSwitcher } from './LanguageSwitcher';

interface ProfileViewProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  authUser: AuthUser | null;
  members: FamilyMember[];
  currentUser: FamilyMember | null;
  myTasksCount: number;
  savedPostsCount: number;
  onSelectUser: (memberId: string) => void;
  onCreateMember: (payload: {
    name: string;
    roleLabel: string;
    avatarKey: AvatarKey;
  }) => Promise<boolean> | boolean;
  onUpdateAvailability: (memberId: string, status: AvailabilityStatus, label: string) => void;
  onLogout: () => void;
}

const AVATAR_OPTIONS: { key: Exclude<AvatarKey, 'anon'>; label: { my: string; en: string } }[] = [
  { key: 'thiri', label: { my: 'မေမေ', en: 'Mother' } },
  { key: 'koaung', label: { my: 'ဖေဖေ', en: 'Father' } },
  { key: 'maungmaung', label: { my: 'သား', en: 'Son' } },
  { key: 'hinn', label: { my: 'သမီး', en: 'Daughter' } },
  { key: 'maymay', label: { my: 'အခြား', en: 'Other' } },
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  language,
  onChangeLanguage,
  authUser,
  members,
  currentUser,
  myTasksCount,
  savedPostsCount,
  onSelectUser,
  onCreateMember,
  onUpdateAvailability,
  onLogout,
}) => {
  const t = TRANSLATIONS[language];
  const [name, setName] = React.useState('');
  const [avatarKey, setAvatarKey] = React.useState<Exclude<AvatarKey, 'anon'>>('thiri');
  const [roleLabel, setRoleLabel] = React.useState(AVATAR_OPTIONS[0].label[language]);
  const [error, setError] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    const matched = AVATAR_OPTIONS.find((opt) => opt.key === avatarKey);
    if (matched) setRoleLabel(matched.label[language]);
  }, [avatarKey, language]);

  const activeName = currentUser?.name ?? authUser?.name ?? '';
  const activeRole = currentUser?.roleLabel ?? authUser?.roleLabel ?? '';
  const activeAvatar = currentUser?.avatarKey ?? authUser?.avatarKey ?? 'thiri';
  const contactText = authUser?.phone || authUser?.email || '—';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !roleLabel.trim()) {
      setError(
        language === 'my'
          ? 'အမည်နှင့် အခန်းကဏ္ဍကို ဖြည့်သွင်းပါ။'
          : 'Please enter both name and role.'
      );
      return;
    }
    setError('');
    setSubmitting(true);
    const ok = await onCreateMember({
      name: name.trim(),
      roleLabel: roleLabel.trim(),
      avatarKey,
    });
    setSubmitting(false);
    if (ok) {
      setName('');
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-3 sm:px-4 md:px-8 py-6 sm:py-8 flex flex-col gap-6 pb-24 md:pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            {t.profileTitle}
          </h1>
          <p className="text-body-md text-light-on-surface-variant">{t.profileSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-light-outline-variant text-error hover:bg-error/10 font-label text-label-md font-semibold transition-colors cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            logout
          </span>
          <span>{t.authLogoutBtn}</span>
        </button>
      </div>

      {/* Main Account & Stats Card */}
      <section className="bg-white border border-light-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar avatarKey={activeAvatar} alt={activeName || 'Member'} className="w-16 h-16" />
            <div className="flex flex-col min-w-0 gap-0.5">
              <h2 className="font-display text-headline-sm text-light-on-surface truncate">
                {activeName}
              </h2>
              <p className="text-body-md text-light-on-surface-variant truncate">
                {activeRole}
                {currentUser?.handle ? ` · ${currentUser.handle}` : ''}
              </p>
              <p className="text-label-md text-light-on-surface-variant font-mono truncate">
                {contactText}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="text-label-md text-light-on-surface-variant">
                {t.profileLanguageLabel}
              </span>
              <LanguageSwitcher language={language} onChangeLanguage={onChangeLanguage} />
            </div>
          </div>
        </div>

        {/* Availability Bar */}
        {currentUser && (
          <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-light-outline-variant">
            <span className="font-label text-label-md text-light-on-surface-variant mr-1">
              {t.yourStatusLabel}
            </span>
            {[
              { status: 'available' as const, label: t.statusAvailable, badge: 'Available now' },
              { status: 'busy' as const, label: t.statusBusy, badge: 'Busy right now' },
              { status: 'rest' as const, label: t.statusRest, badge: 'Taking Rest' },
            ].map((opt) => {
              const active = currentUser.availability === opt.status;
              return (
                <button
                  key={opt.status}
                  type="button"
                  onClick={() => onUpdateAvailability(currentUser.id, opt.status, opt.badge)}
                  className={`px-3.5 py-1.5 rounded-xl font-label text-label-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-light-primary-container border-light-primary text-light-on-primary-container font-semibold'
                      : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Clean 3-column metrics strip */}
        <div className="grid grid-cols-3 divide-x divide-light-outline-variant pt-4 border-t border-light-outline-variant">
          <div className="pr-3 sm:pr-6 flex flex-col gap-0.5">
            <span className="text-label-sm sm:text-label-md text-light-on-surface-variant">
              {t.profileStatsTasks}
            </span>
            <span className="font-display text-headline-sm text-light-on-surface tabular-nums">
              {formatDigits(myTasksCount, language)}
            </span>
          </div>
          <div className="px-3 sm:px-6 flex flex-col gap-0.5">
            <span className="text-label-sm sm:text-label-md text-light-on-surface-variant">
              {t.profileStatsHours}
            </span>
            <span className="font-display text-headline-sm text-light-on-surface tabular-nums">
              {formatDigits(currentUser?.weeklyHours ?? 0, language)}
            </span>
          </div>
          <div className="pl-3 sm:pl-6 flex flex-col gap-0.5">
            <span className="text-label-sm sm:text-label-md text-light-on-surface-variant">
              {t.profileStatsSaved}
            </span>
            <span className="font-display text-headline-sm text-light-on-surface tabular-nums">
              {formatDigits(savedPostsCount, language)}
            </span>
          </div>
        </div>
      </section>

      {/* Family Members & Add New Member */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Switch Family Profile */}
        <section className="lg:col-span-7 bg-white border border-light-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-title-lg text-light-on-surface">
              {t.profileModalTitle}
            </h2>
            <p className="text-body-md text-light-on-surface-variant">{t.profileModalDesc}</p>
          </div>

          {members.length === 0 ? (
            <p className="text-body-md text-light-on-surface-variant py-4">
              {t.noMembersProfileHint}
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-light-outline-variant border-t border-light-outline-variant">
              {members.map((m) => {
                const selected = currentUser?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectUser(m.id)}
                    className="py-3.5 px-2 flex items-center justify-between gap-3 text-left hover:bg-light-surface-container-low transition-colors rounded-xl cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar avatarKey={m.avatarKey} alt={m.name} className="w-10 h-10" />
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-md text-light-on-surface truncate">
                          {m.name}
                        </span>
                        <span className="text-label-md text-light-on-surface-variant truncate">
                          {m.roleLabel} · {formatDigits(m.weeklyHours, language)} {t.hoursPerWeek}
                        </span>
                      </div>
                    </div>
                    {selected ? (
                      <span className="inline-flex items-center gap-1 font-label text-label-md text-light-primary shrink-0">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          check_circle
                        </span>
                      </span>
                    ) : (
                      <span className="text-label-sm text-light-on-surface-variant shrink-0">
                        {language === 'my' ? 'ရွေးမယ်' : 'Switch'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Add Member Card */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-light-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col gap-4"
        >
          <h2 className="font-display text-title-lg text-light-on-surface">
            {t.addNewMemberHeading}
          </h2>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">
              {t.memberNameLabel}
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={language === 'my' ? 'ဥပမာ - ကိုအောင်' : 'e.g. Ko Aung'}
              className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md focus:border-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">
              {t.memberRoleLabel}
            </span>
            <select
              value={avatarKey}
              onChange={(e) => setAvatarKey(e.target.value as Exclude<AvatarKey, 'anon'>)}
              className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md focus:border-light-primary focus:outline-none"
            >
              {AVATAR_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label[language]}
                </option>
              ))}
            </select>
          </label>

          {error && <p className="text-label-md text-error">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-5 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-lg font-semibold disabled:opacity-60 cursor-pointer"
          >
            {submitting ? t.savingBtn : t.addMemberBtn}
          </button>
        </form>
      </div>
    </main>
  );
};
