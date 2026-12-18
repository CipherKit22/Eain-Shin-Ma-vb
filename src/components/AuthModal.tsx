import React from 'react';
import { APP_LOGO } from '../data/images';
import { TRANSLATIONS, type Language } from '../i18n/translations';
import { api } from '../services/api';
import type { AuthUser, AvatarKey } from '../types';
import { Avatar } from './Avatar';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { ThemeToggle, type AppTheme } from './ThemeToggle';
import { getNrcValidationError, normalizeMyanmarNrc } from '../utils/nrc';
import { getPasswordValidationError } from '../utils/password';

interface AuthScreenProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  initialMode?: 'login' | 'signup';
  onBackToLanding?: () => void;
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
  theme,
  onChangeTheme,
  initialMode = 'login',
  onBackToLanding,
  noticeMessage,
  onAuthSuccess,
}) => {
  const t = TRANSLATIONS[language];
  const [mode, setMode] = React.useState<'login' | 'signup'>(initialMode);
  React.useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [name, setName] = React.useState('');
  const [nrc, setNrc] = React.useState('');
  const avatarKey: Exclude<AvatarKey, 'anon'> = 'thiri';
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const authCardRef = React.useRef<HTMLDivElement | null>(null);

  const switchAuthMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setError(null);
    authCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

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
      const nrcError = getNrcValidationError(nrc, language);
      if (nrcError) {
        setError(nrcError);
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

    if (mode === 'signup') {
      const pwError = getPasswordValidationError(password, language);
      if (pwError) {
        setError(pwError);
        return;
      }
    } else if (!password) {
      setError(
        language === 'my'
          ? 'စကားဝှက်ကို ထည့်သွင်းပါ။'
          : 'Please enter your password.'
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
              nrc: normalizeMyanmarNrc(nrc) || nrc.trim(),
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

  const welcomeHeadline =
    language === 'my' ? 'AMoe-အမိုး မှ ကြိုဆိုပါတယ်' : 'Welcome to AMoe-အမိုး';

  return (
    <div className="min-h-screen bg-light-surface flex flex-col">
      {/* Top Submit Loader Bar */}
      {submitting && (
        <div
          aria-hidden="true"
          className="fixed top-0 inset-x-0 z-50 h-1 bg-light-primary/20 overflow-hidden pointer-events-none"
        >
          <div className="h-full bg-saffron animate-loader-bar rounded-full" />
        </div>
      )}

      {/* Clean Top Bar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-light-outline-variant">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => (onBackToLanding ? onBackToLanding() : switchAuthMode('login'))}
            className="flex items-center gap-2.5 min-w-0 shrink text-left rounded-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            <div className="w-9 h-9 rounded-xl bg-white border border-light-outline-variant p-0.5 flex items-center justify-center shadow-xs shrink-0 overflow-hidden">
              <img
                src={APP_LOGO}
                alt={t.brandName}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0 flex flex-col">
              <span className="font-display text-title-md text-light-on-surface truncate font-bold whitespace-nowrap leading-tight">
                {t.brandName}
              </span>
              <span className="font-label text-[10px] font-semibold text-[#7A3045] truncate leading-tight">
                A Community for Mothers
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="px-3 py-1.5 rounded-xl border border-light-outline-variant bg-white hover:bg-light-surface-container-low text-light-on-surface font-label text-label-md font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                  arrow_back
                </span>
                <span>{language === 'my' ? 'ပင်မစာမျက်နှာ' : 'Home'}</span>
              </button>
            )}
            <ThemeToggle theme={theme} onChangeTheme={onChangeTheme} language={language} compact />
            <LanguageSwitcher language={language} onChangeLanguage={onChangeLanguage} />
          </div>
        </div>
      </header>

      {/* Simple, Clean Welcome + Log In / Sign Up Together */}
      <main className="flex-1 flex items-center justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left: Clean & Simple Welcome */}
          <section
            aria-label={welcomeHeadline}
            className="lg:col-span-6 flex flex-col items-start gap-5 animate-fade-slide"
          >
            <div className="w-14 h-14 rounded-2xl bg-white border border-[#E4E8DA] p-1 shadow-card flex items-center justify-center overflow-hidden">
              <img
                src={APP_LOGO}
                alt={t.brandName}
                className="w-full h-full object-contain"
              />
            </div>

            <h1 className="font-display text-display-lg-mobile sm:text-headline-lg lg:text-display-lg text-light-on-surface [text-wrap:balance]">
              {welcomeHeadline}
            </h1>

            <p className="text-body-lg text-light-on-surface-variant">
              {language === 'my' ? t.brandSubtitle : t.brandTagline}
            </p>

            {/* Botanical Linen & Rose Palette Accent */}
            <div className="flex items-center gap-2 pt-1" aria-hidden="true">
              <span className="h-1.5 w-8 rounded-full bg-[#265C52]" />
              <span className="h-1.5 w-6 rounded-full bg-[#3F8A68]" />
              <span className="h-1.5 w-5 rounded-full bg-[#D96B83]" />
              <span className="h-1.5 w-5 rounded-full bg-[#E8B86B]" />
              <span className="h-1.5 w-4 rounded-full bg-[#F9DDE4] border border-[#E4E8DA]" />
            </div>
          </section>

          {/* Right: Clean Log In & Mother Sign Up Card */}
          <section
            ref={authCardRef}
            aria-label={mode === 'login' ? t.authLoginBtn : t.authSignupBtn}
            className="lg:col-span-6 w-full max-w-md lg:ml-auto bg-white border border-light-outline-variant rounded-3xl p-6 sm:p-8 shadow-card flex flex-col gap-5 animate-fade-slide"
          >
            <h2 className="font-display text-headline-sm text-light-on-surface">
              {mode === 'login' ? t.authWelcomeBack : t.authCreateTitle}
            </h2>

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
                onClick={() => switchAuthMode('login')}
                className={`py-2 rounded-lg font-label text-label-md font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-active-nav-pill shadow-xs'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {t.authLoginBtn}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchAuthMode('signup')}
                className={`py-2 rounded-lg font-label text-label-md font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  mode === 'signup'
                    ? 'bg-active-nav-pill shadow-xs'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {t.authSignupBtn}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              {mode === 'signup' && (
                <>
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

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-light-on-surface">
                      {t.authNrcLabel}
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={nrc}
                      onChange={(e) => setNrc(e.target.value)}
                      placeholder={t.authNrcPlaceholder}
                      className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md font-mono text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    />
                    <span className="text-[11px] text-light-on-surface-variant">
                      {language === 'my'
                        ? 'ဥပမာ - 12/YaKaNa(N)123456 သို့မဟုတ် ၁၂/ရကန(နိုင်)၁၂၃၄၅၆'
                        : 'Example: 12/YaKaNa(N)123456 or 12/LaMaNa(Naing)123456'}
                    </span>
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
                        {language === 'my'
                          ? 'မိခင် (Admin / Full Access)'
                          : 'Mother (Full Access)'}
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
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  {t.authPasswordLabel}
                </span>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'signup' ? 8 : undefined}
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
                {mode === 'signup' && (
                  <PasswordStrengthMeter
                    password={password}
                    language={language}
                    className="mt-1.5"
                  />
                )}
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
                className="mt-1 w-full py-3 px-5 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-lg font-semibold shadow-xs transition-colors disabled:opacity-75 cursor-pointer flex items-center justify-center gap-2.5"
              >
                {submitting && (
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded-full border-2 border-on-saffron border-t-transparent animate-loader-ring shrink-0"
                  />
                )}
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
                onClick={() => switchAuthMode(mode === 'login' ? 'signup' : 'login')}
                className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
              >
                {mode === 'login' ? t.authSwitchToSignup : t.authSwitchToLogin}
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
