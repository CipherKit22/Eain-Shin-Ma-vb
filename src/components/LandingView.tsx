import React from 'react';
import { IMAGES } from '../data/images';
import {
  CATEGORY_LABELS,
  TRANSLATIONS,
  formatDigits,
  formatMmk,
  localizeTimeLabel,
  type Language,
} from '../i18n/translations';
import type {
  AppView,
  ArticleItem,
  AuthUser,
  FamilyMember,
  ForumCategoryId,
  ForumPost,
  HouseholdTask,
  PublicSummary,
  RecipeItem,
} from '../types';
import { Avatar, ResilientImage } from './Avatar';
import { LanguageSwitcher } from './LanguageSwitcher';

interface LandingViewProps {
  isAuthenticated: boolean;
  authUser: AuthUser | null;
  publicSummary: PublicSummary | null;
  posts: ForumPost[];
  tasks: HouseholdTask[];
  members: FamilyMember[];
  recipes: RecipeItem[];
  articles: ArticleItem[];
  currentUser: FamilyMember | null;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onNavigate: (view: AppView) => void;
  onOpenCommunityCategory: (category: ForumCategoryId) => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onLogout: () => void;
  onOpenRecipe: (recipe: RecipeItem) => void;
  onOpenArticle: (article: ArticleItem) => void;
  onOpenInfoModal: (topic: string) => void;
}

const COMMUNITY_CATEGORIES: {
  id: Exclude<ForumCategoryId, 'all'>;
  icon: string;
  containerClass: string;
  title: { my: string; en: string };
  description: { my: string; en: string };
}[] = [
  {
    id: 'cooking',
    icon: 'skillet',
    containerClass: 'bg-light-primary-container text-light-on-primary-container',
    title: {
      my: 'အစားအသောက်နှင့် ချက်ပြုတ်ခြင်း',
      en: 'Cooking & Food',
    },
    description: {
      my: 'နေ့စဉ်ဟင်းလျာအကြံဉာဏ်များ၊ ရိုးရာအစားအစာနှင့် စရိတ်သက်သာ ချက်ပြုတ်နည်းများ။',
      en: 'Daily meal inspiration, traditional home dishes, and budget-smart cooking tips.',
    },
  },
  {
    id: 'parenting',
    icon: 'child_care',
    containerClass: 'bg-light-secondary-container text-light-on-secondary-container',
    title: {
      my: 'သားသမီးပြုစုပျိုးထောင်ခြင်း',
      en: 'Parenting & Children',
    },
    description: {
      my: 'ကလေးကျန်းမာရေး၊ ပညာရေးနှင့် ဆယ်ကျော်သက်သားသမီးများနှင့် နားလည်မှုတည်ဆောက်ခြင်း။',
      en: 'Child health, school routines, and building warm communication with kids.',
    },
  },
  {
    id: 'household',
    icon: 'home_work',
    containerClass: 'bg-light-primary-container text-light-on-primary-container',
    title: {
      my: 'အိမ်မှုကိစ္စနှင့် အိမ်တွင်းဘဝ',
      en: 'Household Management',
    },
    description: {
      my: 'အိမ်သန့်ရှင်းသပ်ရပ်ရေး၊ ပစ္စည်းသိုလှောင်နည်းနှင့် မိသားစုတာဝန် မျှဝေထမ်းဆောင်ခြင်း။',
      en: 'Home organization, cleaning routines, and fair chore coordination.',
    },
  },
  {
    id: 'finance',
    icon: 'savings',
    containerClass: 'bg-warning-container text-on-warning-container',
    title: {
      my: 'ငွေကြေးနှင့် စီးပွားရေး',
      en: 'Family Finance',
    },
    description: {
      my: 'မိသားစုလစဉ်ဘတ်ဂျက်စီမံခန့်ခွဲမှု၊ စုဆောင်းနည်းနှင့် အိမ်တွင်းတစ်နိုင်တစ်ပိုင်စီးပွားရေး။',
      en: 'Monthly household budgets, emergency savings, and smart expense tracking.',
    },
  },
  {
    id: 'business',
    icon: 'storefront',
    containerClass: 'bg-info-container text-on-info-container',
    title: {
      my: 'အိမ်တွင်းတစ်နိုင်တစ်ပိုင် စီးပွားရေး',
      en: 'Home Business',
    },
    description: {
      my: 'အိမ်မှနေ၍ ဝင်ငွေရှာဖွေနိုင်မည့် လက်မှုပညာ၊ အွန်လိုင်းရောင်းဝယ်ရေးနှင့် အကြံဉာဏ်များ။',
      en: 'Ideas and encouragement for crafts, small shops, and home-based income.',
    },
  },
  {
    id: 'wellness',
    icon: 'spa',
    containerClass: 'bg-success-container text-on-success-container',
    title: {
      my: 'ကျန်းမာရေးနှင့် ကိုယ်ပိုင်ဘဝ',
      en: "Women's Wellness",
    },
    description: {
      my: 'ကိုယ်စိတ်ကျန်းမာရေး၊ အနားယူချိန်စီမံခြင်းနှင့် မိမိကိုယ်ကို ဂရုစိုက်ခြင်း။',
      en: 'Physical & mental wellbeing, rest days, and sustainable self-care.',
    },
  },
];

export const LandingView: React.FC<LandingViewProps> = ({
  isAuthenticated,
  authUser,
  publicSummary,
  posts,
  tasks,
  members,
  recipes,
  articles,
  currentUser,
  language,
  onChangeLanguage,
  onNavigate,
  onOpenCommunityCategory,
  onOpenAuth,
  onLogout,
  onOpenRecipe,
  onOpenArticle,
  onOpenInfoModal,
}) => {
  const t = TRANSLATIONS[language];
  const completedCount = tasks.filter((item) => item.status === 'completed').length;
  const displayPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const memberCount = isAuthenticated ? members.length : publicSummary?.members ?? 0;
  const postCount = isAuthenticated ? posts.length : publicSummary?.posts ?? 0;
  const recipeCount = isAuthenticated ? recipes.length : publicSummary?.recipes ?? 0;

  const featuredPosts = posts.slice(0, 2);
  const featuredRecipe = recipes[0];
  const featuredArticle = articles[0];

  const getMember = (id: string) => members.find((m) => m.id === id);

  const requireLoginThen = (action: () => void) => {
    if (!isAuthenticated) {
      onOpenAuth('login');
      return;
    }
    action();
  };

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
      {/* Modern Frosted Top Welcome Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-8 h-16 flex items-center justify-between gap-2 sm:gap-3">
          <a href="#top" className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-light-primary flex items-center justify-center text-light-on-primary shadow-xs shrink-0">
              <span className="material-symbols-outlined text-title-md sm:text-title-lg" aria-hidden="true">
                cottage
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-display text-title-sm sm:text-title-md text-light-on-surface leading-tight truncate font-bold">
                <span className="hidden sm:inline">{t.brandFull}</span>
                <span className="sm:hidden">{t.brandName}</span>
              </span>
              <span className="text-label-sm text-light-on-surface-variant hidden sm:block truncate">
                {t.brandTagline}
              </span>
            </div>
          </a>

          <nav aria-label="Landing navigation" className="hidden lg:flex items-center gap-6">
            <a
              href="#community-categories"
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              {t.landingNavCommunity}
            </a>
            <a
              href="#how-it-helps"
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              {t.landingNavHowItHelps}
            </a>
            <a
              href="#popular-discussions"
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              {t.landingNavDiscussions}
            </a>
            <a
              href="#recipes-resources"
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              {t.landingNavRecipes}
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <LanguageSwitcher language={language} onChangeLanguage={onChangeLanguage} />

            {isAuthenticated ? (
              <>
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant">
                  <Avatar
                    avatarKey={currentUser?.avatarKey ?? authUser?.avatarKey ?? 'thiri'}
                    alt={currentUser?.name ?? authUser?.name ?? 'Member'}
                    className="w-6 h-6"
                  />
                  <span className="font-label text-label-md text-light-on-surface max-w-28 truncate">
                    {currentUser?.name ?? authUser?.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('community')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-sm sm:text-label-md font-semibold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{t.authOpenWorkspace}</span>
                  <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label={t.authLogoutBtn}
                  className="hidden md:inline-flex items-center justify-center px-3 py-2 rounded-xl bg-white border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.authLogoutBtn}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex items-center justify-center px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-white border border-light-outline-variant text-light-on-surface font-label text-label-sm sm:text-label-md font-semibold hover:bg-light-surface-container-low transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.authLoginBtn}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="inline-flex items-center justify-center px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-sm sm:text-label-md font-semibold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.authSignupBtn}
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Section 1: Welcome Hero */}
        <section className="max-w-7xl mx-auto px-4 md:px-8 py-12 md:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 flex flex-col gap-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-light-primary-container text-light-on-primary-container w-fit">
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  diversity_3
                </span>
                <span className="font-label text-label-md font-semibold">{t.heroBadge}</span>
              </div>

              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance tracking-tight">
                {t.heroTitle}
              </h1>

              <p className="text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
                {t.heroBody}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isAuthenticated ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate('community')}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-lg font-semibold shadow-xs transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        forum
                      </span>
                      <span>{t.landingEnterCommunity}</span>
                    </button>
                    <a
                      href="#how-it-helps"
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-white border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low transition-colors"
                    >
                      {t.heroLearnMore}
                    </a>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signup')}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-lg font-semibold shadow-xs transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        person_add
                      </span>
                      <span>{t.authSignupBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-white border border-light-outline-variant text-light-on-surface font-label text-label-lg font-semibold hover:bg-light-surface-container-low transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        login
                      </span>
                      <span>{t.authLoginBtn}</span>
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-5 border-t border-light-outline-variant">
                <div className="flex items-center gap-2">
                  <span className="font-display text-title-lg text-light-primary font-bold tabular-nums">
                    {formatDigits(memberCount, language)}
                    {t.heroMembersUnit ? ` ${t.heroMembersUnit}` : ''}
                  </span>
                  <span className="text-body-md text-light-on-surface-variant">
                    {t.heroMembersLabel}
                  </span>
                </div>
                <span className="text-light-outline" aria-hidden="true">
                  ·
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-display text-title-lg text-light-secondary font-bold tabular-nums">
                    {formatDigits(postCount, language)}
                    {t.heroPostsUnit ? ` ${t.heroPostsUnit}` : ''}
                  </span>
                  <span className="text-body-md text-light-on-surface-variant">
                    {t.heroPostsLabel}
                  </span>
                </div>
                <span className="text-light-outline hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <div className="hidden sm:flex items-center gap-2">
                  <span className="font-display text-title-lg text-light-primary font-bold tabular-nums">
                    {formatDigits(recipeCount, language)}
                  </span>
                  <span className="text-body-md text-light-on-surface-variant">{t.navRecipes}</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-white p-3 border border-light-outline-variant shadow-card">
                <div className="rounded-2xl overflow-hidden bg-light-surface-container-low">
                  <ResilientImage
                    src={IMAGES.welcomeHero}
                    alt={
                      language === 'my'
                        ? 'နွေးထွေးစွာ အတူရှိနေသော မြန်မာမိသားစု'
                        : 'Warm Myanmar family lifestyle home illustration'
                    }
                    className="w-full h-72 sm:h-80 md:h-96 object-cover"
                    fallbackIcon="cottage"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Locked Access Notice Banner when not signed in */}
        {!isAuthenticated && (
          <section className="max-w-7xl mx-auto px-4 md:px-8 pb-12">
            <div className="rounded-2xl bg-white border border-light-outline-variant shadow-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    verified_user
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-display text-title-md text-light-on-surface font-semibold">
                    {t.welcomeLockTitle}
                  </h2>
                  <p className="text-body-md text-light-on-surface-variant">{t.welcomeLockDesc}</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-4 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-md font-semibold hover:bg-light-surface-container cursor-pointer"
                >
                  {t.authLoginBtn}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="px-4 py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-md font-semibold cursor-pointer"
                >
                  {t.authSignupBtn}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Section 2: Discover Our Community */}
        <section
          id="community-categories"
          className="bg-light-surface-container-low border-y border-light-outline-variant py-14 md:py-16"
        >
          <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col gap-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex flex-col gap-2">
                <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                  {t.categoriesTitle}
                </h2>
                <p className="text-body-lg text-light-on-surface-variant max-w-prose">
                  {t.categoriesSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => requireLoginThen(() => onOpenCommunityCategory('all'))}
                className="font-label text-label-lg text-light-primary hover:underline inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <span>{t.viewAllCategories}</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
              {COMMUNITY_CATEGORIES.map((cat) => {
                const count = isAuthenticated
                  ? posts.filter((p) => p.category === cat.id).length
                  : null;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => requireLoginThen(() => onOpenCommunityCategory(cat.id))}
                    className="text-left h-full bg-white border border-light-outline-variant rounded-2xl p-6 shadow-card hover:border-light-primary transition-all duration-150 flex flex-col gap-3.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between w-full">
                      <div
                        className={`w-11 h-11 rounded-xl ${cat.containerClass} flex items-center justify-center`}
                      >
                        <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                          {cat.icon}
                        </span>
                      </div>
                      {count !== null ? (
                        <span className="px-3 py-1 rounded-full bg-light-surface-container text-label-md text-light-on-surface-variant tabular-nums">
                          {t.discussionCountPrefix ? `${t.discussionCountPrefix} ` : ''}
                          {formatDigits(count, language)} {t.discussionCountSuffix}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-label-sm text-light-on-surface-variant">
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            lock
                          </span>
                          <span>{t.authLoginBtn}</span>
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                      {cat.title[language]}
                    </h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      {cat.description[language]}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 3: How Eain Shin Ma Helps */}
        <section id="how-it-helps" className="max-w-7xl mx-auto px-4 md:px-8 py-14 md:py-16">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-2 max-w-2xl">
              <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                {t.howHelpsTitle}
              </h2>
              <p className="text-body-lg text-light-on-surface-variant">{t.howHelpsSubtitle}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              <button
                type="button"
                onClick={() => requireLoginThen(() => onNavigate('community'))}
                className="text-left bg-white border border-light-outline-variant rounded-2xl p-6 shadow-card flex flex-col gap-3.5 hover:border-light-primary transition-all cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    groups
                  </span>
                </div>
                <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                  {t.help1Title}
                </h3>
                <p className="text-body-md text-light-on-surface-variant">{t.help1Desc}</p>
              </button>

              <button
                type="button"
                onClick={() => requireLoginThen(() => onNavigate('smart'))}
                className="text-left bg-white border border-light-outline-variant rounded-2xl p-6 shadow-card flex flex-col gap-3.5 hover:border-light-primary transition-all cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    handshake
                  </span>
                </div>
                <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                  {t.help2Title}
                </h3>
                <p className="text-body-md text-light-on-surface-variant">{t.help2Desc}</p>
              </button>

              <button
                type="button"
                onClick={() => requireLoginThen(() => onNavigate('recipes'))}
                className="text-left bg-white border border-light-outline-variant rounded-2xl p-6 shadow-card flex flex-col gap-3.5 hover:border-light-primary transition-all cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-warning-container text-on-warning-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    menu_book
                  </span>
                </div>
                <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                  {t.help3Title}
                </h3>
                <p className="text-body-md text-light-on-surface-variant">{t.help3Desc}</p>
              </button>
            </div>
          </div>
        </section>

        {/* Section 4 & 5: Live Preview ONLY when authenticated; clean Sign-In Gate Preview when unauthenticated */}
        {isAuthenticated ? (
          <>
            <section
              id="popular-discussions"
              className="bg-light-surface-container-low border-y border-light-outline-variant py-14 md:py-16"
            >
              <div className="max-w-7xl mx-auto px-4 md:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7 flex flex-col gap-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-headline-md text-light-on-surface">
                      {t.recentDiscussionsTitle}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('community')}
                      className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
                    >
                      {t.navCommunity}
                    </button>
                  </div>

                  <div className="flex flex-col gap-4">
                    {featuredPosts.length === 0 ? (
                      <div className="bg-white border border-light-outline-variant rounded-2xl p-6 shadow-card flex flex-col gap-3">
                        <h3 className="font-title text-title-md text-light-on-surface">
                          {t.noDiscussionsYet}
                        </h3>
                        <p className="text-body-md text-light-on-surface-variant">
                          {t.noDiscussionsHint}
                        </p>
                        <button
                          type="button"
                          onClick={() => onNavigate('community')}
                          className="self-start px-5 py-2.5 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-md font-semibold cursor-pointer"
                        >
                          {t.createFirstPost}
                        </button>
                      </div>
                    ) : (
                      featuredPosts.map((post, i) => (
                        <article
                          key={post.id}
                          onClick={() => onNavigate('community')}
                          className="bg-white border border-light-outline-variant rounded-2xl p-6 shadow-card flex flex-col gap-3 hover:border-light-primary transition-all cursor-pointer"
                        >
                          <header className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <Avatar avatarKey={post.avatarKey} alt={post.authorName} className="w-10 h-10" />
                              <div className="flex flex-col min-w-0">
                                <span className="font-label text-label-lg text-light-on-surface truncate">
                                  {post.authorName}
                                </span>
                                <span className="text-label-md text-light-on-surface-variant">
                                  {localizeTimeLabel(post.timeLabel, language)}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`px-3 py-1 rounded-full font-label text-label-sm shrink-0 ${
                                i === 0
                                  ? 'bg-light-primary-container text-light-on-primary-container'
                                  : 'bg-light-secondary-container text-light-on-secondary-container'
                              }`}
                            >
                              {CATEGORY_LABELS[post.category]?.[language] ?? post.categoryLabel}
                            </span>
                          </header>
                          <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                            {post.title}
                          </h3>
                          <p className="text-body-md text-light-on-surface-variant">{post.body}</p>
                          <footer className="flex items-center gap-6 pt-3 border-t border-light-outline-variant text-light-on-surface-variant">
                            <span className="inline-flex items-center gap-1.5 text-label-md tabular-nums">
                              <span
                                className="material-symbols-outlined text-body-lg text-light-primary"
                                aria-hidden="true"
                              >
                                favorite
                              </span>{' '}
                              {formatDigits(post.likes, language)}
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-label-md tabular-nums">
                              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                                chat_bubble
                              </span>{' '}
                              {formatDigits(post.comments.length, language)} {t.commentsWord}
                            </span>
                          </footer>
                        </article>
                      ))
                    )}
                  </div>
                </div>

                <div id="household-preview" className="lg:col-span-5 flex flex-col gap-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-headline-md text-light-on-surface">
                      {t.householdPreviewTitle}
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('smart')}
                      className="font-label text-label-md text-light-secondary hover:underline cursor-pointer"
                    >
                      {t.smartFairnessLink}
                    </button>
                  </div>

                  <div
                    onClick={() => onNavigate('household')}
                    className="bg-white border border-light-outline-variant rounded-2xl p-6 shadow-card flex flex-col gap-4 hover:border-light-primary transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="font-title text-title-md text-light-on-surface">
                          {members.length > 0
                            ? `${members[0].name} ${t.familySuffix}`
                            : t.familyTasksDefaultTitle}
                        </span>
                        <span className="text-label-md text-light-on-surface-variant">
                          {t.weeklyCompletion} ({formatDigits(tasks.length, language)}{' '}
                          {t.discussionCountSuffix})
                        </span>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md tabular-nums">
                        {formatDigits(displayPct, language)}% {t.completedBadge}
                      </span>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
                      <div
                        className="h-full bg-light-secondary rounded-full transition-all duration-300"
                        style={{ width: `${displayPct}%` }}
                      />
                    </div>

                    <div className="flex flex-col gap-3">
                      {tasks.length === 0 ? (
                        <p className="text-body-md text-light-on-surface-variant py-2">
                          {t.noTasksHint}
                        </p>
                      ) : (
                        tasks.slice(0, 2).map((task) => {
                          const member = getMember(task.assigneeId);
                          return (
                            <div
                              key={task.id}
                              className="flex items-center justify-between p-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <Avatar
                                  avatarKey={member?.avatarKey ?? 'thiri'}
                                  alt={member?.name ?? 'Member'}
                                  className="w-9 h-9"
                                />
                                <div className="flex flex-col min-w-0">
                                  <span className="font-label text-label-lg text-light-on-surface truncate">
                                    {task.title}
                                  </span>
                                  <span className="text-label-md text-light-on-surface-variant truncate">
                                    {member?.name ?? 'Member'} · {localizeTimeLabel(task.timeLabel, language)}
                                  </span>
                                </div>
                              </div>
                              <span
                                className={`px-2.5 py-1 rounded-full font-label text-label-sm shrink-0 ${
                                  task.status === 'completed'
                                    ? 'bg-success-container text-on-success-container'
                                    : 'bg-warning-container text-on-warning-container'
                                }`}
                              >
                                {member?.availabilityLabel ?? task.status}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 6: Recipes & Resources */}
            <section id="recipes-resources" className="max-w-7xl mx-auto px-4 md:px-8 py-14 md:py-16">
              <div className="flex flex-col gap-8">
                <div className="flex flex-col gap-2">
                  <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                    {t.recipesResourcesTitle}
                  </h2>
                  <p className="text-body-lg text-light-on-surface-variant">
                    {t.recipesResourcesSubtitle}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                  {featuredRecipe ? (
                    <article
                      onClick={() => onOpenRecipe(featuredRecipe)}
                      className="bg-white border border-light-outline-variant rounded-2xl overflow-hidden shadow-card flex flex-col sm:flex-row hover:border-light-primary transition-all cursor-pointer"
                    >
                      <ResilientImage
                        src={featuredRecipe.image}
                        alt={featuredRecipe.imageAlt}
                        className="w-full sm:w-48 h-48 sm:h-auto object-cover shrink-0"
                        fallbackIcon="skillet"
                      />
                      <div className="p-6 flex flex-col justify-between gap-3">
                        <div className="flex flex-col gap-1.5">
                          <span className="font-label text-label-md text-light-primary">
                            {featuredRecipe.categoryLabel}
                          </span>
                          <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                            {featuredRecipe.title}
                          </h3>
                          <p className="text-body-md text-light-on-surface-variant">
                            {t.durationLabel} {formatDigits(featuredRecipe.durationMinutes, language)}{' '}
                            {t.minutesUnit} · {t.estCostLabel}{' '}
                            {formatMmk(featuredRecipe.estimatedCostMmk, language)}
                          </p>
                        </div>
                        <span className="font-label text-label-lg text-light-primary inline-flex items-center gap-1">
                          {t.viewRecipeLink}{' '}
                          <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                            arrow_forward
                          </span>
                        </span>
                      </div>
                    </article>
                  ) : (
                    <div className="bg-white border border-light-outline-variant rounded-2xl p-6 shadow-card flex flex-col justify-between gap-3">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-label text-label-md text-light-primary">{t.navRecipes}</span>
                        <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                          {t.emptyRecipeTitle}
                        </h3>
                        <p className="text-body-md text-light-on-surface-variant">
                          {t.emptyRecipeDesc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('recipes')}
                        className="self-start font-label text-label-lg text-light-primary inline-flex items-center gap-1 cursor-pointer"
                      >
                        {t.goToRecipes}
                        <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                          arrow_forward
                        </span>
                      </button>
                    </div>
                  )}

                  {featuredArticle ? (
                    <article
                      onClick={() => onOpenArticle(featuredArticle)}
                      className="bg-white border border-light-outline-variant rounded-2xl overflow-hidden shadow-card flex flex-col sm:flex-row hover:border-light-primary transition-all cursor-pointer"
                    >
                      <ResilientImage
                        src={featuredArticle.image}
                        alt={featuredArticle.imageAlt}
                        className="w-full sm:w-48 h-48 sm:h-auto object-cover shrink-0"
                        fallbackIcon="menu_book"
                      />
                      <div className="p-6 flex flex-col justify-between gap-3">
                        <div className="flex flex-col gap-1.5">
                          <span className="font-label text-label-md text-light-secondary">
                            {featuredArticle.categoryLabel}
                          </span>
                          <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                            {featuredArticle.title}
                          </h3>
                          <p className="text-body-md text-light-on-surface-variant">
                            {t.readTimeLabel} {formatDigits(featuredArticle.readMinutes, language)}{' '}
                            {t.minutesUnit} · {t.writtenBySuffix} {featuredArticle.authorName}
                          </p>
                        </div>
                        <span className="font-label text-label-lg text-light-secondary inline-flex items-center gap-1">
                          {t.readArticleLink}{' '}
                          <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                            arrow_forward
                          </span>
                        </span>
                      </div>
                    </article>
                  ) : (
                    <div className="bg-white border border-light-outline-variant rounded-2xl p-6 shadow-card flex flex-col justify-between gap-3">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-label text-label-md text-light-secondary">
                          {t.navResources}
                        </span>
                        <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                          {t.emptyArticleTitle}
                        </h3>
                        <p className="text-body-md text-light-on-surface-variant">
                          {t.emptyArticleDesc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('resources')}
                        className="self-start font-label text-label-lg text-light-secondary inline-flex items-center gap-1 cursor-pointer"
                      >
                        {t.goToResources}
                        <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                          arrow_forward
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </>
        ) : (
          <section
            id="popular-discussions"
            className="bg-light-surface-container-low border-y border-light-outline-variant py-14 md:py-16"
          >
            <div
              id="recipes-resources"
              className="max-w-7xl mx-auto px-4 md:px-8 grid grid-cols-1 md:grid-cols-3 gap-5"
            >
              {[
                {
                  icon: 'forum',
                  count: publicSummary?.posts ?? 0,
                  title: t.recentDiscussionsTitle,
                  desc: t.help1Desc,
                },
                {
                  icon: 'checklist',
                  count: publicSummary?.tasks ?? 0,
                  title: t.householdPreviewTitle,
                  desc: t.help2Desc,
                },
                {
                  icon: 'skillet',
                  count: (publicSummary?.recipes ?? 0) + (publicSummary?.articles ?? 0),
                  title: t.recipesResourcesTitle,
                  desc: t.help3Desc,
                },
              ].map((card) => (
                <button
                  key={card.icon}
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="text-left bg-white border border-light-outline-variant rounded-2xl p-6 shadow-card flex flex-col justify-between gap-4 hover:border-light-primary transition-all cursor-pointer"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <div className="w-11 h-11 rounded-xl bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
                        <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                          {card.icon}
                        </span>
                      </div>
                      <span className="font-display text-title-md text-light-primary font-bold tabular-nums">
                        {formatDigits(card.count, language)}
                      </span>
                    </div>
                    <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                      {card.title}
                    </h3>
                    <p className="text-body-md text-light-on-surface-variant">{card.desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-primary font-semibold">
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      lock
                    </span>
                    <span>{t.authLoginBtn}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Section 7: Join / Enter CTA */}
        <section className="max-w-7xl mx-auto px-3 sm:px-4 md:px-8 py-12 sm:py-14">
          <div className="bg-light-primary-container border border-light-primary/20 rounded-3xl p-6 sm:p-8 md:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex flex-col gap-2 max-w-xl">
              <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-primary-container">
                {t.ctaTitle}
              </h2>
              <p className="text-body-lg text-light-on-primary-container/90">{t.ctaBody}</p>
            </div>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => onNavigate('community')}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-lg font-semibold shadow-xs shrink-0 transition-colors cursor-pointer"
              >
                {t.ctaButton}
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl bg-white text-light-on-surface font-label text-label-lg font-semibold hover:bg-light-surface-container-low transition-colors cursor-pointer"
                >
                  {t.authLoginBtn}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="inline-flex items-center justify-center px-7 py-3.5 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-lg font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  {t.authSignupBtn}
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Global Footer */}
      <footer className="bg-white border-t border-light-outline-variant py-8">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex flex-col gap-1">
            <span className="font-display text-title-md text-light-on-surface font-bold">
              Eain Shin Ma (အိမ်ရှင်မ)
            </span>
            <span className="text-body-md text-light-on-surface-variant">
              A Community That Feels Like Home. © 2026
            </span>
          </div>
          <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
            {['About Us', 'Community Guidelines', 'Privacy Policy', 'Terms of Service', 'Contact'].map(
              (topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => onOpenInfoModal(topic)}
                  className="text-body-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                >
                  {topic}
                </button>
              )
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
};
