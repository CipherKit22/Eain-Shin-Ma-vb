import React from 'react';
import type { Language } from '../i18n/translations';

export type AppTheme = 'light' | 'dark';

interface ThemeToggleProps {
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  language: Language;
  compact?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  theme,
  onChangeTheme,
  language,
  compact = false,
}) => {
  const isDark = theme === 'dark';

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => onChangeTheme(isDark ? 'light' : 'dark')}
        aria-label={
          isDark
            ? language === 'my'
              ? 'Light Mode သို့ ပြောင်းမယ်'
              : 'Switch to Light Mode'
            : language === 'my'
            ? 'Dark Mode သို့ ပြောင်းမယ်'
            : 'Switch to Dark Mode'
        }
        title={isDark ? 'Light Mode' : 'Dark Mode'}
        className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer shrink-0"
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          {isDark ? 'light_mode' : 'dark_mode'}
        </span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={language === 'my' ? 'အလင်း/အမှောင် မုဒ်' : 'Color theme'}
      className="inline-flex items-center p-0.5 rounded-xl bg-light-surface-container border border-light-outline-variant shrink-0"
    >
      <button
        type="button"
        onClick={() => onChangeTheme('light')}
        aria-pressed={!isDark}
        aria-label={language === 'my' ? 'Light Mode' : 'Light Mode'}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
          !isDark
            ? 'bg-active-nav-pill shadow-xs font-semibold'
            : 'text-light-on-surface-variant hover:text-light-on-surface'
        }`}
      >
        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
          light_mode
        </span>
        <span className="hidden lg:inline">{language === 'my' ? 'နေ့' : 'Light'}</span>
      </button>
      <button
        type="button"
        onClick={() => onChangeTheme('dark')}
        aria-pressed={isDark}
        aria-label={language === 'my' ? 'Dark Mode' : 'Dark Mode'}
        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
          isDark
            ? 'bg-active-nav-pill shadow-xs font-semibold'
            : 'text-light-on-surface-variant hover:text-light-on-surface'
        }`}
      >
        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
          dark_mode
        </span>
        <span className="hidden lg:inline">{language === 'my' ? 'ည' : 'Dark'}</span>
      </button>
    </div>
  );
};
