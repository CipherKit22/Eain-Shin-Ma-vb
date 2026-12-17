import React from 'react';
import { TRANSLATIONS, type Language } from '../i18n/translations';
import { api } from '../services/api';
import type { AuthUser, AvatarKey } from '../types';
import { Avatar } from './Avatar';
import { LanguageSwitcher } from './LanguageSwitcher';

interface AuthScreenProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  noticeMessage?: string | null;
  onAuthSuccess: (user: AuthUser, token: string) => void;
}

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

function isValidLoginInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (isValidPhoneOrEmail(trimmed)) return true;
  // Also allow Mother-generated Family Member Login IDs (3–40 chars)
  return /^[a-zA-Z0-9._-]{3,40}$/.test(trimmed);
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  language,
  onChangeLanguage,
  noticeMessage,
  onAuthSuccess,
}) => {
  const t = TRANSLATIONS[language];
  const [mode, setMode] = React.useState<'login' | 'signup'>('login');
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [name, setName] = React.useState('');
  const avatarKey: Exclude<AvatarKey, 'anon'> = 'thiri';
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanIdentifier = identifier.trim();
    if (mode === 'signup') {
      if (!isValidPhoneOrEmail(cleanIdentifier)) {
        setError(
          language === 'my'
            ? 'မိခင်အကောင့်ဖွင့်ရန် မှန်ကန်သော ဖုန်းနံပါတ် သို့မဟုတ် အီးမေးလ် ထည့်သွင်းပါ။'
            : 'Mothers must register with a valid phone number or email address.'
        );
        return;
      }
      if (!name.trim()) {
        setError(
          language === 'my' ? 'မိခင်အမည်ကို ထည့်သွင်းပါ။' : 'Please enter your name.'
        );
        return;
      }
    } else if (!isValidLoginInput(cleanIdentifier)) {
      setError(
        language === 'my'
          ? 'မှန်ကန်သော ဖုန်းနံပါတ်၊ အီးမေးလ် သို့မဟုတ် Login ID ထည့်သွင်းပါ။'
          : 'Please enter a valid phone number, email, or family Login ID.'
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

    setSubmitting(true);
    try {
      const result =
        mode === 'login'
          ? await api.login({ identifier: cleanIdentifier, password })
          : await api.signup({
              identifier: cleanIdentifier,
              password,
              name: name.trim(),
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
    <div className="min-h-screen bg-light-surface flex flex-col">
      {/* Clean Brand Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className="flex items-center gap-2.5 min-w-0 shrink text-left rounded-xl cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-light-primary flex items-center justify-center text-light-on-primary shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                cottage
              </span>
            </div>
            <span className="font-display text-title-md text-light-on-surface truncate font-bold">
              {t.brandName}
            </span>
          </button>

          <LanguageSwitcher language={language} onChangeLanguage={onChangeLanguage} />
        </div>
      </header>

      {/* Direct Login / Mother Sign Up Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="bg-white border border-light-outline-variant rounded-2xl max-w-md w-full p-5 sm:p-7 shadow-sm flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-headline-sm text-light-on-surface">
              {mode === 'login' ? t.authWelcomeBack : t.authCreateTitle}
            </h1>
            <p className="text-body-md text-light-on-surface-variant">
              {mode === 'login' ? t.authLoginSubtitle : t.authSignupSubtitle}
            </p>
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
                <div className="px-3.5 py-2.5 rounded-xl bg-light-secondary-container/70 border border-light-primary/20 text-light-on-secondary-container text-label-sm">
                  {t.authSignupOnlyMotherHint}
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    {t.memberNameLabel}
                  </span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={language === 'my' ? 'ဥပမာ - ဒေါ်သီရိ' : 'e.g. Daw Thiri'}
                    className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </label>

                <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant">
                  <Avatar
                    avatarKey={avatarKey}
                    alt={name.trim() || (language === 'my' ? 'မေမေ' : 'Mother')}
                    className="w-8 h-8"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-md text-light-on-surface truncate">
                      {name.trim() || (language === 'my' ? 'မေမေ' : 'Mother')}
                    </span>
                    <span className="text-label-sm text-light-primary font-semibold">
                      {language === 'my' ? 'မိခင် (Admin / Full Access)' : 'Mother (Full Access)'}
                    </span>
                  </div>
                </div>
              </>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                {mode === 'signup' ? t.authSignupEmailLabel : t.authEmailLabel}
              </span>
              <input
                type="text"
                inputMode={mode === 'signup' ? 'email' : 'text'}
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={
                  mode === 'signup' ? t.authSignupEmailPlaceholder : t.authEmailPlaceholder
                }
                className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
              {mode === 'login' && (
                <span className="text-label-sm text-light-on-surface-variant">
                  {t.authIdentifierHint}
                </span>
              )}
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
      </main>
    </div>
  );
};
