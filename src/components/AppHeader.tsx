import React from 'react';
import { APP_LOGO } from '../data/images';
import { TRANSLATIONS, formatDigits, type Language } from '../i18n/translations';
import type { AppView, AuthUser, FamilyMember } from '../types';
import { Avatar } from './Avatar';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ThemeToggle, type AppTheme } from './ThemeToggle';

interface AppHeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  unreadNotifications: number;
  onOpenComposer: () => void;
  authUser: AuthUser | null;
  currentUser: FamilyMember | null;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  currentView,
  onNavigate,
  unreadNotifications,
  onOpenComposer,
  authUser,
  currentUser,
  language,
  onChangeLanguage,
  theme,
  onChangeTheme,
}) => {
  const t = TRANSLATIONS[language];
  const isHouseholdActive = currentView === 'household';
  const isAdmin = authUser?.role === 'admin';
  const canAccessFullApp = isAdmin || authUser?.role === 'mother';

  const navItems: { id: AppView; label: string }[] = isAdmin
    ? [
        { id: 'admin', label: t.navAdmin },
        { id: 'community', label: t.navCommunity },
        { id: 'market', label: t.navMarket },
        { id: 'household', label: t.navHousehold },
        { id: 'history', label: t.navHistory },
        { id: 'finance', label: t.navFinance },
        { id: 'alerts', label: t.navAlerts },
      ]
    : canAccessFullApp
    ? [
        { id: 'community', label: t.navCommunity },
        { id: 'market', label: t.navMarket },
        { id: 'household', label: t.navHousehold },
        { id: 'history', label: t.navHistory },
        { id: 'finance', label: t.navFinance },
        { id: 'alerts', label: t.navAlerts },
      ]
    : [
        { id: 'household', label: t.navHousehold },
        { id: 'history', label: t.navHistory },
        { id: 'alerts', label: t.navAlerts },
      ];

  const displayName = currentUser?.name ?? authUser?.name ?? t.navProfile;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-8 h-16 flex items-center justify-between gap-3">
        {/* Zone 1: Brand Wordmark (Press logo or text to reach Home screen) */}
        <button
          type="button"
          onClick={() => onNavigate(isAdmin ? 'admin' : canAccessFullApp ? 'community' : 'household')}
          className="flex items-center gap-2.5 min-w-0 shrink text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-xl cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-white border border-light-outline-variant p-0.5 flex items-center justify-center shadow-xs shrink-0 overflow-hidden">
            <img
              src={APP_LOGO}
              alt={t.brandName}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0 flex flex-col">
            <span className="font-display text-title-md text-light-on-surface truncate font-bold leading-tight">
              {t.brandName}
            </span>
            <span className="font-label text-[10px] font-semibold text-[#7A3045] truncate leading-tight">
              {language === 'my' ? "Mother's Forum • မိခင်များဖိုရမ်" : "Mother's Forum"}
            </span>
          </div>
        </button>

        {/* Zone 2: Role-Filtered Navigation */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const active =
              item.id === 'household' ? isHouseholdActive : currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`px-3 py-1.5 rounded-xl font-label text-label-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-active-nav-pill font-semibold'
                    : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Actions & Profile Link */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden sm:block">
            <LanguageSwitcher language={language} onChangeLanguage={onChangeLanguage} />
          </div>

          <ThemeToggle theme={theme} onChangeTheme={onChangeTheme} language={language} compact />

          <button
            type="button"
            onClick={() => onNavigate('alerts')}
            aria-label={t.navAlerts}
            aria-current={currentView === 'alerts' ? 'page' : undefined}
            className={`relative inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors cursor-pointer shrink-0 ${
              currentView === 'alerts'
                ? 'bg-active-nav-pill border-[#D96B83]/40'
                : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              notifications
            </span>
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#D96B83] text-white text-[10px] font-label flex items-center justify-center tabular-nums">
                {formatDigits(unreadNotifications, language)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label={t.navProfile}
            aria-current={currentView === 'profile' ? 'page' : undefined}
            title={displayName}
            className={`w-9 h-9 rounded-full shrink-0 cursor-pointer flex items-center justify-center transition-all ${
              currentView === 'profile'
                ? 'ring-2 ring-[#D96B83] ring-offset-2'
                : 'hover:opacity-90'
            }`}
          >
            <Avatar
              avatarKey={currentUser?.avatarKey ?? authUser?.avatarKey ?? 'thiri'}
              alt={displayName}
              className="w-9 h-9"
            />
          </button>

          {canAccessFullApp && (
            <button
              type="button"
              onClick={onOpenComposer}
              aria-label={t.newPostBtn}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 h-9 rounded-xl bg-[#265C52] hover:bg-[#1B463E] text-white font-label text-label-md font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add
              </span>
              <span className="hidden sm:inline">{t.newPostBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Slim Mobile Quick Strip */}
      <div className="md:hidden border-t border-light-outline-variant bg-light-surface-container-low px-3 h-10 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1">
          {navItems.map((item) => {
            const active =
              item.id === 'household' ? isHouseholdActive : currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`px-2.5 py-1 rounded-lg font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-active-nav-pill font-semibold'
                    : 'text-light-on-surface-variant'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
