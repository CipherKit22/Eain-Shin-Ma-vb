import React from 'react';
import { APP_LOGO, IMAGES } from '../data/images';
import {
  CATEGORY_LABELS,
  TRANSLATIONS,
  formatDigits,
  type Language,
} from '../i18n/translations';
import { api } from '../services/api';
import type { ForumCategoryId, PublicSummary } from '../types';
import { ResilientImage } from './Avatar';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ThemeToggle, type AppTheme } from './ThemeToggle';

interface LandingViewProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
}

const TOPIC_META: {
  id: Exclude<ForumCategoryId, 'all'>;
  icon: string;
  accentBg: string;
  accentText: string;
}[] = [
  { id: 'cooking', icon: 'skillet', accentBg: 'bg-[#FCF0D8]', accentText: 'text-[#6E4A10]' },
  { id: 'parenting', icon: 'child_care', accentBg: 'bg-[#F9DDE4]', accentText: 'text-[#7A3045]' },
  { id: 'household', icon: 'cleaning_services', accentBg: 'bg-[#E6F3EC]', accentText: 'text-[#1B463E]' },
  { id: 'finance', icon: 'account_balance_wallet', accentBg: 'bg-[#F5E5D3]', accentText: 'text-[#6A2B3E]' },
  { id: 'wellness', icon: 'spa', accentBg: 'bg-[#F4D8DF]', accentText: 'text-[#6E2B3F]' },
  { id: 'business', icon: 'storefront', accentBg: 'bg-[#EAEFE2]', accentText: 'text-[#265C52]' },
];

export const LandingView: React.FC<LandingViewProps> = ({
  language,
  onChangeLanguage,
  theme,
  onChangeTheme,
  onOpenAuth,
}) => {
  const t = TRANSLATIONS[language];
  const [summary, setSummary] = React.useState<PublicSummary | null>(null);

  React.useEffect(() => {
    let active = true;
    api
      .publicSummary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setSummary({ families: 0, members: 0, posts: 0, tasks: 0 });
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = [
    {
      label: t.heroFamiliesLabel,
      value: summary?.families ?? 0,
      unit: t.heroMembersUnit,
      icon: 'cottage',
      dotColor: 'bg-[#265C52]',
    },
    {
      label: t.heroMembersLabel,
      value: summary?.members ?? 0,
      unit: t.heroMembersUnit,
      icon: 'diversity_3',
      dotColor: 'bg-[#D96B83]',
    },
    {
      label: t.heroPostsLabel,
      value: summary?.posts ?? 0,
      unit: t.heroPostsUnit,
      icon: 'forum',
      dotColor: 'bg-[#E8B86B]',
    },
    {
      label: t.heroTasksLabel,
      value: summary?.tasks ?? 0,
      unit: '',
      icon: 'task_alt',
      dotColor: 'bg-[#3F8A68]',
    },
  ];

  const featureCards = [
    {
      icon: 'forum',
      badgeClass: 'bg-[#F4D8DF] text-[#6E2B3F]',
      title: t.help1Title,
      desc:
        language === 'my'
          ? 'အိမ်ရှင်မဖိုရမ်တွင် ချက်ပြုတ်နည်း၊ ကလေးပြုစုရေးနှင့် အိမ်မှုအကြံဉာဏ်များကို မဲခွဲမေးခွန်း သို့မဟုတ် အမည်မဖော်ဘဲ ဆွေးနွေးမျှဝေပါ။'
          : 'Share recipes, parenting advice, and practical home tips in discussions, polls, or anonymous Q&A posts.',
    },
    {
      icon: 'cleaning_services',
      badgeClass: 'bg-[#E6F3EC] text-[#1B463E]',
      title: t.help2Title,
      desc:
        language === 'my'
          ? 'မိသားစုဝင်အားလုံးက တာဝန်များကို အတူတူမြင်တွေ့နိုင်ပြီး မိမိတာဝန်ကိုသာ စတင်/ပြီးစီးလုပ်ဆောင်နိုင်ပါသည်။ Rest Day နှင့် မှတ်တမ်းလည်း ပါဝင်ပါသည်။'
          : 'Everyone in the family sees daily chores together, handles their own assigned tasks, toggles Rest Day, and logs Family History.',
    },
    {
      icon: 'calendar_month',
      badgeClass: 'bg-[#FCF0D8] text-[#6E4A10]',
      title: t.help3Title,
      desc: t.help3Desc,
    },
  ];

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <a
            href="#top"
            className="flex items-center gap-2.5 min-w-0 shrink rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            <div className="w-9 h-9 rounded-xl bg-white border border-light-outline-variant p-0.5 flex items-center justify-center shadow-xs shrink-0 overflow-hidden">
              <img
                src={APP_LOGO}
                alt={t.brandName}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0 flex flex-col">
              <span className="font-display text-title-md text-light-on-surface font-bold truncate leading-tight">
                {t.brandName}
              </span>
              <span className="font-label text-[10px] font-semibold text-[#7A3045] truncate leading-tight">
                {language === 'my' ? "Mother's Forum • မိခင်များဖိုရမ်" : "Mother's Forum"}
              </span>
            </div>
          </a>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-1">
            <a
              href="#features"
              className="px-3.5 py-1.5 rounded-xl font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors"
            >
              {t.landingNavHowItHelps}
            </a>
            <a
              href="#topics"
              className="px-3.5 py-1.5 rounded-xl font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors"
            >
              {t.landingNavCommunity}
            </a>
            <a
              href="#household-roles"
              className="px-3.5 py-1.5 rounded-xl font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors"
            >
              {t.landingNavHousehold}
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <LanguageSwitcher language={language} onChangeLanguage={onChangeLanguage} />
            </div>

            <ThemeToggle theme={theme} onChangeTheme={onChangeTheme} language={language} compact />

            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-3.5 py-2 rounded-xl border border-light-outline-variant bg-white hover:bg-light-surface-container-low text-light-on-surface font-label text-label-md font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.landingLogin}
            </button>

            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="px-4 py-2 rounded-xl bg-[#265C52] hover:bg-[#1B463E] text-white font-label text-label-md font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.ctaButton}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pt-12 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Hero Copy */}
            <div className="lg:col-span-6 flex flex-col items-start gap-5 animate-fade-slide">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full tag-pill font-label text-label-md font-semibold">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  spa
                </span>
                <span>{t.heroBadge}</span>
              </div>

              <h1 className="font-display text-display-lg-mobile sm:text-headline-lg lg:text-display-lg text-light-on-surface [text-wrap:balance]">
                {t.heroTitle}
              </h1>

              <p className="text-body-lg text-light-on-surface-variant max-w-xl">
                {t.heroBody}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="px-6 py-3 rounded-xl bg-[#265C52] hover:bg-[#1B463E] text-white font-label text-label-lg font-semibold shadow-card transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  <span>{t.ctaButton}</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-5 py-3 rounded-xl bg-white border border-light-outline-variant hover:border-[#265C52]/40 text-light-on-surface font-label text-label-lg font-semibold shadow-card transition-colors cursor-pointer"
                >
                  {t.landingLogin}
                </button>

                <a
                  href="#features"
                  className="px-3 py-2 font-label text-label-lg text-[#265C52] hover:underline inline-flex items-center gap-1"
                >
                  <span>{t.heroLearnMore}</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    south
                  </span>
                </a>
              </div>

              {/* Mobile Language Switcher */}
              <div className="sm:hidden pt-1">
                <LanguageSwitcher language={language} onChangeLanguage={onChangeLanguage} />
              </div>

              {/* Live Public Stats */}
              <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-white border border-light-outline-variant rounded-2xl p-3.5 shadow-card flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`w-2 h-2 rounded-full ${stat.dotColor}`} aria-hidden="true" />
                      <span
                        className="material-symbols-outlined text-title-md text-light-on-surface-variant"
                        aria-hidden="true"
                      >
                        {stat.icon}
                      </span>
                    </div>
                    <div className="font-display text-headline-sm font-bold text-light-on-surface tabular-nums">
                      {formatDigits(stat.value, language)}
                      {stat.unit ? ` ${stat.unit}` : ''}
                    </div>
                    <div className="font-label text-label-sm text-light-on-surface-variant truncate">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Hero Visual Card */}
            <div className="lg:col-span-6 animate-fade-slide">
              <div className="relative bg-white border border-light-outline-variant rounded-3xl p-3 shadow-card">
                <div className="overflow-hidden rounded-2xl aspect-[4/3] bg-light-surface-container-low">
                  <ResilientImage
                    src={IMAGES.welcomeHero}
                    alt={t.heroTitle}
                    fallbackIcon="cottage"
                    className="w-full h-full object-cover object-center"
                  />
                </div>

                {/* Floating Visual Summary Pills */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <div className="rounded-2xl bg-[#F2F5EC] border border-[#E4E8DA] p-3.5 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#3F8A68]/15 text-[#1B463E] flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                        task_alt
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-title text-label-lg font-semibold text-light-on-surface truncate">
                        {t.householdPreviewTitle}
                      </p>
                      <p className="text-label-sm text-light-on-surface-variant truncate">
                        {language === 'my'
                          ? 'မိသားစုဝင်တိုင်း မြင်နိုင်ပြီး မိမိတာဝန်ကို လုပ်ဆောင်မည်'
                          : 'Shared visibility, personal ownership'}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-active-topic-row border border-[#E4E8DA] p-3.5 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/80 text-[#6E2B3F] flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                        payments
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-title text-label-lg font-semibold text-[#6A2B3E] truncate">
                        {t.navFinance}
                      </p>
                      <p className="text-label-sm text-[#7A3045] truncate">
                        {language === 'my'
                          ? 'နေ့စဉ်ပြက္ခဒိန်နှင့် လစဉ်ဘတ်ဂျက်'
                          : 'Daily calendar & monthly budget plan'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Features Section */}
        <section
          id="features"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 border-t border-light-outline-variant/80"
        >
          <div className="max-w-2xl mb-8 flex flex-col gap-2">
            <h2 className="font-display text-headline-md sm:text-headline-lg text-light-on-surface">
              {t.howHelpsTitle}
            </h2>
            <p className="text-body-md text-light-on-surface-variant">{t.howHelpsSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {featureCards.map((card) => (
              <article
                key={card.title}
                className="bg-white border border-light-outline-variant rounded-2xl p-6 shadow-card flex flex-col gap-4"
              >
                <div
                  className={`w-12 h-12 rounded-2xl ${card.badgeClass} flex items-center justify-center shrink-0`}
                >
                  <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                    {card.icon}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  <h3 className="font-display text-title-lg text-light-on-surface">{card.title}</h3>
                  <p className="text-body-md text-light-on-surface-variant leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Community Topics Strip */}
        <section
          id="topics"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 border-t border-light-outline-variant/80"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div className="flex flex-col gap-1.5">
              <h2 className="font-display text-headline-md sm:text-headline-lg text-light-on-surface">
                {t.categoriesTitle}
              </h2>
              <p className="text-body-md text-light-on-surface-variant">{t.categoriesSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="self-start sm:self-auto px-4 py-2 rounded-xl bg-[#F9DDE4] text-[#7A3045] hover:opacity-90 font-label text-label-md font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              <span>{t.viewAllCategories}</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {TOPIC_META.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="text-left bg-white border border-light-outline-variant hover:border-[#D96B83]/50 rounded-2xl p-5 shadow-card flex items-center gap-4 transition-colors cursor-pointer group"
              >
                <div
                  className={`w-11 h-11 rounded-xl ${topic.accentBg} ${topic.accentText} flex items-center justify-center shrink-0`}
                >
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    {topic.icon}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-title text-title-md text-light-on-surface group-hover:text-[#265C52] transition-colors truncate">
                    {CATEGORY_LABELS[topic.id][language]}
                  </div>
                  <div className="text-label-sm text-light-on-surface-variant mt-0.5">
                    {language === 'my' ? 'ဖိုရမ်တွင် ပါဝင်ဆွေးနွေးမည်' : 'Join discussion in forum'}
                  </div>
                </div>
                <span
                  className="material-symbols-outlined text-title-md text-light-on-surface-variant group-hover:text-[#265C52]"
                  aria-hidden="true"
                >
                  chevron_right
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Household Roles & Collaboration */}
        <section
          id="household-roles"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 border-t border-light-outline-variant/80"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5">
              <div className="bg-white border border-light-outline-variant rounded-3xl p-3 shadow-card">
                <div className="overflow-hidden rounded-2xl aspect-[4/3] bg-light-surface-container-low">
                  <ResilientImage
                    src={IMAGES.fatherDaughter}
                    alt={t.householdPreviewTitle}
                    fallbackIcon="diversity_1"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <span className="self-start px-3 py-1 rounded-full tag-pill font-label text-label-sm font-semibold">
                  {language === 'my' ? 'မိသားစု ပူးပေါင်းဆောင်ရွက်မှု' : 'Family Teamwork'}
                </span>
                <h2 className="font-display text-headline-md sm:text-headline-lg text-light-on-surface">
                  {language === 'my'
                    ? 'မိခင်နှင့် မိသားစုဝင်များအတွက် ရှင်းလင်းသော အခန်းကဏ္ဍများ'
                    : 'Clear roles for Mother and every family member'}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white border border-light-outline-variant rounded-2xl p-5 shadow-card flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#F4D8DF] text-[#6E2B3F] flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        shield_person
                      </span>
                    </div>
                    <h3 className="font-display text-title-md text-light-on-surface">
                      {language === 'my' ? 'မိခင်အကောင့်' : 'Mother Account'}
                    </h3>
                  </div>
                  <p className="text-body-md text-light-on-surface-variant">
                    {language === 'my'
                      ? 'ဖိုရမ်၊ ငွေစာရင်းပြက္ခဒိန်၊ ဘတ်ဂျက်အစီအစဉ်နှင့် အိမ်မှုတာဝန်များကို စီမံပြီး မိသားစုဝင် Login ID များ ထုတ်ပေးနိုင်ပါသည်။'
                      : 'Full access to Community Forum, monthly budgets & daily expense calendar, task creation, and family Login ID setup.'}
                  </p>
                </div>

                <div className="bg-white border border-light-outline-variant rounded-2xl p-5 shadow-card flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#E6F3EC] text-[#1B463E] flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        group
                      </span>
                    </div>
                    <h3 className="font-display text-title-md text-light-on-surface">
                      {language === 'my' ? 'မိသားစုဝင်အကောင့်' : 'Family Member Account'}
                    </h3>
                  </div>
                  <p className="text-body-md text-light-on-surface-variant">
                    {language === 'my'
                      ? 'မိခင်ပေးသော ID ဖြင့် ဝင်ရောက်ကာ မိသားစုဝင်အားလုံး၏ တာဝန်များကို ကြည့်ရှုခြင်း၊ မိမိတာဝန်ကို လုပ်ဆောင်ခြင်းနှင့် Rest Day ဖွင့်/ပိတ်ခြင်း ပြုလုပ်နိုင်ပါသည်။'
                      : 'Sign in with Mother’s Login ID to see everyone’s tasks, complete your own assigned chores, track History, and toggle Rest Day.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 pt-4">
          <div className="rounded-3xl bg-white border border-light-outline-variant p-6 sm:p-10 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex flex-col gap-2 max-w-2xl">
              <h2 className="font-display text-headline-md sm:text-headline-lg text-light-on-surface">
                {t.ctaTitle}
              </h2>
              <p className="text-body-md text-light-on-surface-variant">{t.ctaBody}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-5 py-3 rounded-xl border border-light-outline-variant bg-[#F2F5EC] hover:bg-[#EAEFE2] text-light-on-surface font-label text-label-lg font-semibold transition-colors cursor-pointer"
              >
                {t.landingLogin}
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="px-6 py-3 rounded-xl bg-[#265C52] hover:bg-[#1B463E] text-white font-label text-label-lg font-semibold shadow-xs transition-colors cursor-pointer"
              >
                {t.ctaButton}
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-light-outline-variant bg-white/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white border border-light-outline-variant p-0.5 flex items-center justify-center overflow-hidden shrink-0">
              <img
                src={APP_LOGO}
                alt={t.brandName}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-title-md font-bold text-light-on-surface leading-tight">
                {t.brandName}
              </span>
              <span className="font-label text-[10px] font-semibold text-[#7A3045] leading-tight">
                {language === 'my' ? "Mother's Forum • မိခင်များဖိုရမ်" : "Mother's Forum"}
              </span>
            </div>
            <span className="text-label-md text-light-on-surface-variant">
              — {language === 'my' ? t.brandSubtitle : t.brandTagline}
            </span>
          </div>

          <div className="flex items-center gap-4 text-label-md text-light-on-surface-variant">
            <a href="#features" className="hover:text-light-on-surface">
              {t.landingNavHowItHelps}
            </a>
            <a href="#topics" className="hover:text-light-on-surface">
              {t.landingNavCommunity}
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="text-[#265C52] font-semibold hover:underline cursor-pointer"
            >
              {t.landingLogin}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
