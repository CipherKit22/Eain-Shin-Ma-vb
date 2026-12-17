import React from 'react';
import { TRANSLATIONS, formatDigits, type Language } from '../i18n/translations';
import type { AppView, AuthUser, FamilyMember } from '../types';
import { Avatar } from './Avatar';
import { LanguageSwitcher } from './LanguageSwitcher';

interface AppHeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  unreadNotifications: number;
  onOpenNotifications: () => void;
  onOpenMessages: () => void;
  onOpenProfile: () => void;
  onOpenComposer: () => void;
  onLogout: () => void;
  authUser: AuthUser | null;
  currentUser: FamilyMember | null;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  currentView,
  onNavigate,
  searchQuery,
  onSearchChange,
  unreadNotifications,
  onOpenNotifications,
  onOpenMessages,
  onOpenProfile,
  onOpenComposer,
  onLogout,
  authUser,
  currentUser,
  language,
  onChangeLanguage,
}) => {
  const t = TRANSLATIONS[language];
  const isHouseholdActive = currentView === 'household' || currentView === 'smart';

  const navItems: { id: AppView; label: string }[] = [
    { id: 'landing', label: t.navHome },
    { id: 'community', label: t.navCommunity },
    { id: 'household', label: t.navHousehold },
    { id: 'recipes', label: t.navRecipes },
    { id: 'finance', label: t.navFinance },
    { id: 'resources', label: t.navResources },
  ];

  const displayName = currentUser?.name ?? authUser?.name ?? t.addProfileTitle;

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="flex items-center gap-2.5 shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-xl cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-light-primary flex items-center justify-center text-light-on-primary shadow-xs">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              cottage
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-display text-title-md text-light-on-surface leading-tight whitespace-nowrap font-bold">
              {t.brandName}
            </span>
            <span className="text-label-sm text-light-on-surface-variant hidden sm:block whitespace-nowrap">
              {t.brandSubtitle}
            </span>
          </div>
        </button>

        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
          {navItems.map((item) => {
            const active =
              item.id === 'household' ? isHouseholdActive : currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`px-3 py-2 rounded-xl font-label text-label-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-light-primary-container text-light-on-primary-container font-semibold'
                    : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden xl:flex relative items-center w-40">
            <span
              className="absolute left-3 text-light-on-surface-variant pointer-events-none"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-title-md">search</span>
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label={t.searchPlaceholder}
              placeholder={t.searchPlaceholder}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </div>

          <LanguageSwitcher language={language} onChangeLanguage={onChangeLanguage} />

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={t.navAlerts}
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              notifications
            </span>
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-light-primary text-light-on-primary text-[10px] font-label flex items-center justify-center tabular-nums">
                {formatDigits(unreadNotifications, language)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenMessages}
            aria-label="Messages"
            className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              mail
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label={displayName}
            title={displayName}
            className="w-10 h-10 rounded-full overflow-hidden shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-light-primary bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-on-surface"
          >
            {currentUser || authUser ? (
              <Avatar
                avatarKey={currentUser?.avatarKey ?? authUser?.avatarKey ?? 'thiri'}
                alt={displayName}
                className="w-10 h-10"
              />
            ) : (
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                person_add
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label={t.authLogoutBtn}
            title={t.authLogoutBtn}
            className="hidden md:inline-flex items-center justify-center w-10 h-10 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:text-error hover:bg-error/10 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              logout
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenComposer}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-md font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              edit_square
            </span>
            <span className="hidden sm:inline">{t.newPostBtn}</span>
          </button>
        </div>
      </div>

      {/* Tablet / Mobile Secondary Nav & Search Strip */}
      <div className="lg:hidden border-t border-light-outline-variant bg-light-surface-container-low px-4 py-2 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1 shrink-0">
          {navItems.map((item) => {
            const active =
              item.id === 'household' ? isHouseholdActive : currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`px-3 py-1.5 rounded-xl font-label text-label-sm whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-light-primary-container text-light-on-primary-container font-semibold'
                    : 'text-light-on-surface-variant'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <div className="relative items-center w-36 sm:w-48 shrink-0 flex">
          <span
            className="absolute left-2.5 text-light-on-surface-variant pointer-events-none"
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-body-md">search</span>
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label={t.searchPlaceholder}
            placeholder={t.searchPlaceholder}
            className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-white border border-light-outline-variant text-label-md text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </div>
      </div>
    </header>
  );
};
