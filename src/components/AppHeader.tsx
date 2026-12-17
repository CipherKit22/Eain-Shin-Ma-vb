import React from 'react';
import type { AppView, FamilyMember } from '../types';
import { toMyanmarDigits } from '../utils/myanmar';
import { Avatar } from './Avatar';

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
  currentUser: FamilyMember;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'landing', label: 'Home' },
  { id: 'community', label: 'Community' },
  { id: 'household', label: 'Household' },
  { id: 'recipes', label: 'Recipes' },
  { id: 'finance', label: 'Family Finance' },
  { id: 'resources', label: 'Resources' },
];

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
  currentUser,
}) => {
  const isHouseholdActive = currentView === 'household' || currentView === 'smart';

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-low border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin h-16 flex items-center justify-between gap-gutter-lg">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="flex items-center gap-gutter-md shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary rounded-sm"
        >
          <div className="w-10 h-10 rounded-sm bg-light-primary flex items-center justify-center text-light-on-primary">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              cottage
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-light-on-surface leading-tight whitespace-nowrap">
              Eain Shin Ma
            </span>
            <span className="text-label-md text-light-on-surface-variant hidden sm:block whitespace-nowrap">
              အိမ်ရှင်မ အသိုင်းအဝိုင်း
            </span>
          </div>
        </button>

        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-gutter-xs">
          {NAV_ITEMS.map((item) => {
            const active =
              item.id === 'household' ? isHouseholdActive : currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`px-gutter-sm py-gutter-sm rounded-sm font-label text-label-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-light-primary-container text-light-on-primary-container'
                    : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <div className="hidden 2xl:flex relative items-center w-44">
            <span
              className="absolute left-gutter-md text-light-on-surface-variant pointer-events-none"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-title-md">search</span>
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search community and household"
              placeholder="ရှာဖွေပါ..."
              className="w-full pl-9 pr-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications"
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              notifications
            </span>
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-light-primary text-light-on-primary text-[10px] font-label flex items-center justify-center tabular-nums">
                {toMyanmarDigits(unreadNotifications)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenMessages}
            aria-label="Messages"
            className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              mail
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label={`User profile (${currentUser.name})`}
            title={currentUser.name}
            className="w-10 h-10 rounded-full overflow-hidden shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            <Avatar avatarKey={currentUser.avatarKey} alt={currentUser.name} className="w-10 h-10" />
          </button>

          <button
            type="button"
            onClick={onOpenComposer}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              edit_square
            </span>
            <span className="hidden sm:inline">ပို့စ်တင်မယ်</span>
          </button>
        </div>
      </div>
    </header>
  );
};
