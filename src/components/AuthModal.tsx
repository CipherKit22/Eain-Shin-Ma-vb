import React from 'react';
import { TRANSLATIONS, type Language } from '../i18n/translations';
import { api } from '../services/api';
import type { AuthUser, AvatarKey } from '../types';
import { Avatar } from './Avatar';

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

function isValidPhoneOrEmail(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  }
  const digits = trimmed.replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(digits)) return false;
  const count = digits.startsWith('+') ? digits.length - 1 : digits.length;
  return count >= 8 && count <= 15;
}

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
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [name, setName] = React.useState('');
  const [avatarKey, setAvatarKey] = React.useState<Exclude<AvatarKey, 'anon'>>('thiri');
  const [roleLabel, setRoleLabel] = React.useState(AVATAR_CHOICES[0].role[language]);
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

    const cleanIdentifier = identifier.trim();
    if (!isValidPhoneOrEmail(cleanIdentifier)) {
      setError(
        language === 'my'
          ? 'မှန်ကန်သော ဖုန်းနံပါတ် (သို့) အီးမေးလ် ထည့်သွင်းပါ။'
          : 'Please enter a valid phone number or email address.'
      );
      return;
    }

    if (password.length < 6) {
      setError(
        language === 'my'
          ? 'စကားဝှက် အနည်းဆုံး စာလုံး ၆ လုံး ရှိရပါမည်။'
          : 'Password must be at least 6 characters.'
      );
      return;
    }

    if (mode === 'signup' && !name.trim()) {
      setError(
        language === 'my' ? 'သင့်အမည်ကို ထည့်သွင်းပါ။' : 'Please enter your name.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'login'
          ? await api.login({ identifier: cleanIdentifier, password })
          : await api.signup({
              identifier: cleanIdentifier,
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
          ? 'လုပ်ဆောင်မှု မအောင်မြင်ပါ။ ထပ်မံကြိုးစားပါ။'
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
      className="fixed inset-0 z-50 bg-light-on-surface/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white border border-light-outline-variant rounded-2xl max-w-md w-full p-5 sm:p-7 shadow-xl flex flex-col gap-5 max-h-[92dvh] overflow-y-auto">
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
          <div className="px-3.5 py-2.5 rounded-xl bg-light-primary-container/70 border border-light-primary/20 text-light-on-primary-container text-label-md">
            {noticeMessage}
          </div>
        )}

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

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {mode === 'signup' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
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

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    {t.memberRoleLabel}
                  </span>
                  <select
                    value={avatarKey}
                    onChange={(e) =>
                      setAvatarKey(e.target.value as Exclude<AvatarKey, 'anon'>)
                    }
                    className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  >
                    {AVATAR_CHOICES.map((choice) => (
                      <option key={choice.key} value={choice.key}>
                        {choice.role[language]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant">
                <Avatar
                  avatarKey={avatarKey}
                  alt={name.trim() || roleLabel}
                  className="w-8 h-8"
                />
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-md text-light-on-surface truncate">
                    {name.trim() || (language === 'my' ? 'သင့်အမည်' : 'Your Name')}
                  </span>
                  <span className="text-label-sm text-light-on-surface-variant">{roleLabel}</span>
                </div>
              </div>
            </>
          )}

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">
              {t.authEmailLabel}
            </span>
            <input
              type="text"
              inputMode="email"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={t.authEmailPlaceholder}
              className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
            <span className="text-label-sm text-light-on-surface-variant">
              {t.authIdentifierHint}
            </span>
          </label>

          <label className="flex flex-col gap-1">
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
  );
};
