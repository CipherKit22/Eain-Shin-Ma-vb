import React from 'react';
import { TRANSLATIONS, type Language } from '../i18n/translations';
import type { AppView, UserRole } from '../types';

interface MobileBottomNavProps {
  currentView: AppView;
  userRole: UserRole;
  onNavigate: (view: AppView) => void;
  unreadNotifications: number;
  language: Language;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  userRole,
  onNavigate,
  unreadNotifications,
  language,
}) => {
  const t = TRANSLATIONS[language];
  const isHousehold = currentView === 'household';
  const isAdmin = userRole === 'admin';
  const canAccessFullApp = isAdmin || userRole === 'mother';

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className={`md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-light-outline-variant min-h-16 grid ${
        isAdmin ? 'grid-cols-7' : canAccessFullApp ? 'grid-cols-6' : 'grid-cols-4'
      } items-center px-0.5 pb-[env(safe-area-inset-bottom)] shadow-sm`}
    >
      {isAdmin && (
        <button
          type="button"
          onClick={() => onNavigate('admin')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
            currentView === 'admin'
              ? 'bg-active-nav-pill font-semibold'
              : 'text-light-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            admin_panel_settings
          </span>
          <span className="text-[10px] leading-tight truncate max-w-full px-0.5">
            {t.navAdmin}
          </span>
        </button>
      )}

      {canAccessFullApp && (
        <>
          <button
            type="button"
            onClick={() => onNavigate('community')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
              currentView === 'community'
                ? 'bg-active-nav-pill font-semibold'
                : 'text-light-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              forum
            </span>
            <span className="text-[10px] leading-tight truncate max-w-full px-0.5">
              {t.navCommunity}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('market')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
              currentView === 'market'
                ? 'bg-active-nav-pill font-semibold'
                : 'text-light-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              storefront
            </span>
            <span className="text-[10px] leading-tight truncate max-w-full px-0.5">
              {t.navMarket}
            </span>
          </button>
        </>
      )}

      <button
        type="button"
        onClick={() => onNavigate('household')}
        className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
          isHousehold ? 'bg-active-nav-pill font-semibold' : 'text-light-on-surface-variant'
        }`}
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          checklist
        </span>
        <span className="text-[11px] leading-tight truncate max-w-full px-1">{t.navHousehold}</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('history')}
        className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
          currentView === 'history'
            ? 'bg-active-nav-pill font-semibold'
            : 'text-light-on-surface-variant'
        }`}
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          history
        </span>
        <span className="text-[11px] leading-tight truncate max-w-full px-1">{t.navHistory}</span>
      </button>

      {canAccessFullApp ? (
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
            currentView === 'finance'
              ? 'bg-active-nav-pill font-semibold'
              : 'text-light-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            account_balance_wallet
          </span>
          <span className="text-[11px] leading-tight truncate max-w-full px-1">
            {t.navFinance}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onNavigate('alerts')}
          aria-current={currentView === 'alerts' ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
            currentView === 'alerts'
              ? 'bg-active-nav-pill font-semibold'
              : 'text-light-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            notifications
          </span>
          {unreadNotifications > 0 && (
            <span className="absolute top-1.5 right-6 w-2 h-2 rounded-full bg-[#D96B83]" />
          )}
          <span className="text-[11px] leading-tight truncate max-w-full px-1">{t.navAlerts}</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => onNavigate('profile')}
        aria-current={currentView === 'profile' ? 'page' : undefined}
        className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
          currentView === 'profile'
            ? 'bg-active-nav-pill font-semibold'
            : 'text-light-on-surface-variant'
        }`}
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          person
        </span>
        <span className="text-[11px] leading-tight truncate max-w-full px-1">{t.navProfile}</span>
      </button>
    </nav>
  );
};
