export const PASSWORD_MIN_LENGTH = 8;

export type PasswordStrengthLevel = 'empty' | 'weak' | 'fair' | 'good' | 'strong';

export interface PasswordEvaluation {
  hasMinLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
  hasMixedCase: boolean;
  isLong: boolean;
  isValid: boolean;
  level: PasswordStrengthLevel;
  bars: 0 | 1 | 2 | 3 | 4;
}

const LETTER_REGEX = /\p{L}/u;
const NUMBER_REGEX = /\d/;
const SYMBOL_REGEX = /[^\p{L}\p{N}\s]/u;

export function evaluatePasswordStrength(password: string): PasswordEvaluation {
  const hasMinLength = password.length >= PASSWORD_MIN_LENGTH;
  const hasLetter = LETTER_REGEX.test(password);
  const hasNumber = NUMBER_REGEX.test(password);
  const hasSymbol = SYMBOL_REGEX.test(password);
  const hasMixedCase = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const isLong = password.length >= 12;
  const isValid = hasMinLength && hasLetter && hasNumber && hasSymbol;

  if (!password) {
    return {
      hasMinLength,
      hasLetter,
      hasNumber,
      hasSymbol,
      hasMixedCase,
      isLong,
      isValid,
      level: 'empty',
      bars: 0,
    };
  }

  let points = 0;
  if (hasMinLength) points += 1;
  if (hasLetter) points += 1;
  if (hasNumber) points += 1;
  if (hasSymbol) points += 1;
  if (hasMixedCase) points += 1;
  if (isLong) points += 1;

  if (!hasMinLength || points <= 2) {
    return {
      hasMinLength,
      hasLetter,
      hasNumber,
      hasSymbol,
      hasMixedCase,
      isLong,
      isValid,
      level: 'weak',
      bars: 1,
    };
  }

  if (!isValid || points === 3) {
    return {
      hasMinLength,
      hasLetter,
      hasNumber,
      hasSymbol,
      hasMixedCase,
      isLong,
      isValid,
      level: 'fair',
      bars: 2,
    };
  }

  if (points <= 4) {
    return {
      hasMinLength,
      hasLetter,
      hasNumber,
      hasSymbol,
      hasMixedCase,
      isLong,
      isValid,
      level: 'good',
      bars: 3,
    };
  }

  return {
    hasMinLength,
    hasLetter,
    hasNumber,
    hasSymbol,
    hasMixedCase,
    isLong,
    isValid,
    level: 'strong',
    bars: 4,
  };
}

export function getPasswordValidationError(
  password: string,
  language: 'en' | 'my' = 'en'
): string | null {
  const result = evaluatePasswordStrength(password);
  if (result.isValid) return null;

  return language === 'my'
    ? 'စကားဝှက်တွင် အနည်းဆုံး စာလုံး ၈ လုံး ပါဝင်ရမည်ဖြစ်ပြီး စာလုံး၊ ဂဏန်း ၁ လုံးနှင့် သင်္ကေတ ၁ ခု ပါဝင်ရပါမည်။'
    : 'Password must be at least 8 characters and include letters, at least 1 number, and at least 1 symbol.';
}
