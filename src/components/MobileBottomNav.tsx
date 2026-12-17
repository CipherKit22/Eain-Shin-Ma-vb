import React from 'react';
import type { AppView } from '../types';

interface MobileBottomNavProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
  unreadNotifications: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  onNavigate,
  onOpenNotifications,
  onOpenProfile,
  unreadNotifications,
}) => {
  const isHousehold = currentView === 'household' || currentView === 'smart';

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-light-surface-container-low border-t border-light-outline-variant h-16 grid grid-cols-5 items-center"
    >
      <button
        type="button"
        onClick={() => onNavigate('landing')}
        className={`flex flex-col items-center justify-center gap-gutter-xs cursor-pointer ${
          currentView === 'landing' ? 'text-light-primary' : 'text-light-on-surface-variant'
        }`}
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          home
        </span>
        <span className="text-label-sm">Home</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('community')}
        className={`flex flex-col items-center justify-center gap-gutter-xs cursor-pointer ${
          currentView === 'community' ? 'text-light-primary' : 'text-light-on-surface-variant'
        }`}
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          forum
        </span>
        <span className="text-label-sm">Community</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('household')}
        className={`flex flex-col items-center justify-center gap-gutter-xs cursor-pointer ${
          isHousehold ? 'text-light-primary' : 'text-light-on-surface-variant'
        }`}
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          checklist
        </span>
        <span className="text-label-sm">Household</span>
      </button>

      <button
        type="button"
        onClick={onOpenNotifications}
        className="relative flex flex-col items-center justify-center gap-gutter-xs text-light-on-surface-variant cursor-pointer"
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          notifications
        </span>
        {unreadNotifications > 0 && (
          <span className="absolute top-1 right-4 w-2 h-2 rounded-full bg-light-primary" />
        )}
        <span className="text-label-sm">Alerts</span>
      </button>

      <button
        type="button"
        onClick={onOpenProfile}
        className="flex flex-col items-center justify-center gap-gutter-xs text-light-on-surface-variant cursor-pointer"
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          person
        </span>
        <span className="text-label-sm">Profile</span>
      </button>
    </nav>
  );
};
