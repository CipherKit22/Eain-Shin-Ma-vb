const MYANMAR_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];

function toAsciiDigits(input: string): string {
  let out = input;
  for (let i = 0; i < MYANMAR_DIGITS.length; i++) {
    out = out.replaceAll(MYANMAR_DIGITS[i], String(i));
  }
  return out;
}

const NRC_REGEX =
  /^(1[0-4]|[1-9])\/[A-Za-z\u1000-\u104F]{2,14}\((?:N|Naing|E|P|C|နိုင်|ဧည့်|ပြု)\)\d{6}$/i;

export function normalizeMyanmarNrc(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const compact = raw
    .trim()
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s*\(\s*/g, '(')
    .replace(/\s*\)\s*/g, ')')
    .replace(/\s+/g, '');

  if (!compact || compact.length > 40) return null;
  const asciiCheck = toAsciiDigits(compact);
  if (!NRC_REGEX.test(asciiCheck)) return null;
  return compact;
}

export function getNrcValidationError(raw: string, language: 'en' | 'my' = 'en'): string | null {
  if (!raw.trim()) {
    return language === 'my'
      ? 'မှတ်ပုံတင်အမှတ် (NRC) ကို ထည့်သွင်းပါ။'
      : 'Please enter your NRC number.';
  }
  if (!normalizeMyanmarNrc(raw)) {
    return language === 'my'
      ? 'မှတ်ပုံတင်အမှတ် (NRC) ပုံစံ မမှန်ကန်ပါ။ ဥပမာ - 12/YaKaNa(N)123456 သို့မဟုတ် ၁၂/ရကန(နိုင်)၁၂၃၄၅၆'
      : 'Please enter a valid NRC number (e.g., 12/YaKaNa(N)123456).';
  }
  return null;
}
