import React from 'react';
import type { Language } from '../i18n/translations';
import { evaluatePasswordStrength, type PasswordStrengthLevel } from '../utils/password';

interface PasswordStrengthMeterProps {
  password: string;
  language: Language;
  className?: string;
}

const LEVEL_STYLES: Record<
  Exclude<PasswordStrengthLevel, 'empty'>,
  { bar: string; text: string; en: string; my: string }
> = {
  weak: {
    bar: 'bg-[#C4455E]',
    text: 'text-[#C4455E]',
    en: 'Weak',
    my: 'အားနည်းသည်',
  },
  fair: {
    bar: 'bg-[#B77D24]',
    text: 'text-[#B77D24]',
    en: 'Fair',
    my: 'သင့်တင့်သည်',
  },
  good: {
    bar: 'bg-[#3F8A68]',
    text: 'text-[#3F8A68]',
    en: 'Good',
    my: 'ကောင်းမွန်သည်',
  },
  strong: {
    bar: 'bg-[#265C52]',
    text: 'text-[#265C52]',
    en: 'Strong',
    my: 'အားကောင်းသည်',
  },
};

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({
  password,
  language,
  className = '',
}) => {
  const evalResult = evaluatePasswordStrength(password);
  const activeStyle =
    evalResult.level === 'empty' ? null : LEVEL_STYLES[evalResult.level];

  const rules = [
    {
      met: evalResult.hasMinLength,
      label: language === 'my' ? 'အနည်းဆုံး ၈ လုံး' : '8+ characters',
    },
    {
      met: evalResult.hasLetter,
      label: language === 'my' ? 'စာလုံး (A-Z / a-z)' : 'Letter (A-Z / a-z)',
    },
    {
      met: evalResult.hasNumber,
      label: language === 'my' ? 'ဂဏန်း ၁ လုံး (0-9)' : '1 number (0-9)',
    },
    {
      met: evalResult.hasSymbol,
      label: language === 'my' ? 'သင်္ကေတ ၁ ခု (!@#...)' : '1 symbol (!@#$...)',
    },
  ];

  return (
    <div
      className={`rounded-xl bg-light-surface-container-low/90 border border-light-outline-variant p-2.5 flex flex-col gap-2 ${className}`}
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-label">
        <span className="text-light-on-surface-variant font-medium">
          {language === 'my' ? 'စကားဝှက် အားကောင်းမှု' : 'Password strength'}
        </span>
        <span className={`font-semibold ${activeStyle ? activeStyle.text : 'text-light-on-surface-variant'}`}>
          {activeStyle
            ? language === 'my'
              ? activeStyle.my
              : activeStyle.en
            : language === 'my'
            ? 'စကားဝှက်ထည့်ပါ'
            : 'Enter password'}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5" role="progressbar" aria-valuenow={evalResult.bars} aria-valuemin={0} aria-valuemax={4}>
        {[1, 2, 3, 4].map((segment) => {
          const filled = segment <= evalResult.bars;
          return (
            <span
              key={segment}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                filled && activeStyle ? activeStyle.bar : 'bg-light-outline-variant/80'
              }`}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-x-2 gap-y-1">
        {rules.map((rule) => (
          <div
            key={rule.label}
            className={`inline-flex items-center gap-1 text-[11px] font-label transition-colors ${
              rule.met ? 'text-[#265C52] font-semibold' : 'text-light-on-surface-variant'
            }`}
          >
            <span
              className="material-symbols-outlined text-[14px] shrink-0"
              aria-hidden="true"
            >
              {rule.met ? 'check_circle' : 'radio_button_unchecked'}
            </span>
            <span className="truncate">{rule.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
