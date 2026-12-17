import React from 'react';
import { IMAGES } from '../data/images';
import { TRANSLATIONS, type Language } from '../i18n/translations';
import { api } from '../services/api';
import type { AuthUser, AvatarKey } from '../types';
import { Avatar, ResilientImage } from './Avatar';

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'signup';
  language: Language;
  noticeMessage?: string | null;
  onClose: () => void;
  onAuthSuccess: (user: AuthUser, token: string) => void;
}

const AVATAR_CHOICES: {
  key: Exclude<AvatarKey, 'anon'>;
  role: { my: string; en: string };
}[] = [
  { key: 'thiri', role: { my: 'မေမေ', en: 'Mother' } },
  { key: 'koaung', role: { my: 'ဖေဖေ', en: 'Father' } },
  { key: 'maungmaung', role: { my: 'သား', en: 'Son' } },
  { key: 'hinn', role: { my: 'သမီး', en: 'Daughter' } },
  { key: 'maymay', role: { my: 'မိသားစုဝင်', en: 'Family Member' } },
];

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode,
  language,
  noticeMessage,
  onClose,
  onAuthSuccess,
}) => {
  const t = TRANSLATIONS[language];
  const [mode, setMode] = React.useState<'login' | 'signup'>(initialMode);
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [name, setName] = React.useState('');
  const [avatarKey, setAvatarKey] = React.useState<Exclude<AvatarKey, 'anon'>>('thiri');
  const [roleLabel, setRoleLabel] = React.useState(
    AVATAR_CHOICES[0].role[language]
  );
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setPassword('');
    }
  }, [open, initialMode]);

  React.useEffect(() => {
    const matched = AVATAR_CHOICES.find((c) => c.key === avatarKey);
    if (matched) {
      setRoleLabel(matched.role[language]);
    }
  }, [avatarKey, language]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(
        language === 'my'
          ? 'မှန်ကန်သော အီးမေးလ်လိပ်စာကို ထည့်သွင်းပါ။'
          : 'Please enter a valid email address.'
      );
      return;
    }

    if (password.length < 6) {
      setError(
        language === 'my'
          ? 'စကားဝှက်သည် အနည်းဆုံး စာလုံး ၆ လုံး ရှိရပါမည်။'
          : 'Password must be at least 6 characters.'
      );
      return;
    }

    if (mode === 'signup' && !name.trim()) {
      setError(
        language === 'my'
          ? 'သင့်အမည်ကို ထည့်သွင်းပေးပါ။'
          : 'Please enter your name.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'login'
          ? await api.login({ email: cleanEmail, password })
          : await api.signup({
              email: cleanEmail,
              password,
              name: name.trim(),
              roleLabel: roleLabel.trim() || AVATAR_CHOICES[0].role[language],
              avatarKey,
            });
      onAuthSuccess(result.user, result.token);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : language === 'my'
          ? 'လုပ်ဆောင်မှု မအောင်မြင်ပါ။ ထပ်မံကြိုးစားကြည့်ပါ။'
          : 'Authentication failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-3xl max-w-3xl w-full overflow-hidden shadow-xl grid grid-cols-1 md:grid-cols-12 max-h-[92dvh]">
        {/* Visual Side Panel */}
        <div className="hidden md:flex md:col-span-5 bg-light-surface-container p-6 flex-col justify-between gap-6 border-r border-light-outline-variant">
          <div className="flex flex-col gap-3">
            <div className="inline-flex items-center gap-2 w-fit px-3 py-1.5 rounded-full bg-light-primary-container text-light-on-primary-container">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                cottage
              </span>
              <span className="font-label text-label-sm font-semibold">{t.brandName}</span>
            </div>
            <h3 className="font-display text-headline-sm text-light-on-surface leading-snug">
              {t.brandFull}
            </h3>
            <p className="text-body-md text-light-on-surface-variant">
              {t.brandTagline}
            </p>
          </div>

          <div className="rounded-2xl overflow-hidden bg-white p-2 shadow-card border border-light-outline-variant">
            <ResilientImage
              src={IMAGES.authIllustration}
              alt={language === 'my' ? 'မိသားစုနှင့် အိမ်တွင်းဘဝ သရုပ်ဖော်ပုံ' : 'Warm home coordination illustration'}
              className="w-full h-52 object-cover rounded-xl"
              fallbackIcon="cottage"
            />
          </div>

          <div className="flex flex-col gap-2 text-label-md text-light-on-surface-variant">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-light-primary text-title-md" aria-hidden="true">
                verified_user
              </span>
              <span>
                {language === 'my'
                  ? 'မိသားစုအချက်အလက်များ လုံခြုံစွာ သိမ်းဆည်းမှု'
                  : 'Private & verified family workspace'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-light-primary text-title-md" aria-hidden="true">
                translate
              </span>
              <span>
                {language === 'my'
                  ? 'မြန်မာ / English နှစ်ဘာသာ အပြည့်အဝ'
                  : 'Full Burmese & English support'}
              </span>
            </div>
          </div>
        </div>

        {/* Form Panel */}
        <div className="md:col-span-7 p-4 sm:p-8 flex flex-col gap-4 sm:gap-5 overflow-y-auto">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="auth-modal-title" className="font-display text-headline-sm text-light-on-surface">
                {mode === 'login' ? t.authWelcomeBack : t.authCreateTitle}
              </h2>
              <p className="text-body-md text-light-on-surface-variant">
                {mode === 'login' ? t.authLoginSubtitle : t.authSignupSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-xl text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-title-lg">close</span>
            </button>
          </div>

          {noticeMessage && (
            <div className="px-3.5 py-2.5 rounded-xl bg-light-primary-container/70 border border-light-primary/25 text-light-on-primary-container text-label-md flex items-center gap-2">
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                lock_open
              </span>
              <span>{noticeMessage}</span>
            </div>
          )}

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 p-1 rounded-xl bg-light-surface-container border border-light-outline-variant gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-lg font-label text-label-md font-semibold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-light-on-surface shadow-xs'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {t.authLoginBtn}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`py-2 rounded-lg font-label text-label-md font-semibold transition-all cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-light-on-surface shadow-xs'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {t.authSignupBtn}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {mode === 'signup' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface">
                      {t.memberNameLabel}
                    </span>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={language === 'my' ? 'ဥပမာ - သီရိ' : 'e.g. Thiri'}
                      className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface">
                      {t.memberRoleLabel}
                    </span>
                    <input
                      type="text"
                      required
                      value={roleLabel}
                      onChange={(e) => setRoleLabel(e.target.value)}
                      placeholder={language === 'my' ? 'မေမေ / ဖေဖေ' : 'Mother / Father'}
                      className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    />
                  </label>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    {t.memberAvatarLabel}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {AVATAR_CHOICES.map((choice) => {
                      const active = avatarKey === choice.key;
                      return (
                        <button
                          key={choice.key}
                          type="button"
                          onClick={() => setAvatarKey(choice.key)}
                          className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-label-sm cursor-pointer transition-all ${
                            active
                              ? 'bg-light-primary-container border-light-primary text-light-on-primary-container font-semibold'
                              : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container'
                          }`}
                        >
                          <Avatar avatarKey={choice.key} alt={choice.role[language]} className="w-6 h-6" />
                          <span>{choice.role[language]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                {t.authEmailLabel}
              </span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@family.com"
                className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                {t.authPasswordLabel}
              </span>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 p-1 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </label>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl bg-error/10 border border-error/25 text-error text-label-md"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 w-full py-3 px-5 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-lg font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
            >
              <span>
                {submitting
                  ? mode === 'login'
                    ? t.authSigningIn
                    : t.authCreatingAccount
                  : mode === 'login'
                  ? t.authLoginBtn
                  : t.authSignupBtn}
              </span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </form>

          <div className="pt-2 border-t border-light-outline-variant text-center">
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'signup' : 'login');
                setError(null);
              }}
              className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
            >
              {mode === 'login' ? t.authSwitchToSignup : t.authSwitchToLogin}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
