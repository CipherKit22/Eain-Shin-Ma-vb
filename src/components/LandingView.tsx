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
  onOpenRecipe: (recipe: RecipeItem) => void;
  onOpenArticle: (article: ArticleItem) => void;
  onOpenInfoModal: (topic: string) => void;
}

const COMMUNITY_CATEGORIES: {
  id: Exclude<ForumCategoryId, 'all'>;
  icon: string;
  title: { my: string; en: string };
  description: { my: string; en: string };
}[] = [
  {
    id: 'cooking',
    icon: 'skillet',
    title: { my: 'အစားအသောက်', en: 'Cooking & Food' },
    description: {
      my: 'နေ့စဉ်ဟင်းလျာနှင့် စရိတ်သက်သာ ချက်ပြုတ်နည်းများ။',
      en: 'Daily meal ideas and budget-friendly home dishes.',
    },
  },
  {
    id: 'parenting',
    icon: 'child_care',
    title: { my: 'သားသမီးပြုစုရေး', en: 'Parenting' },
    description: {
      my: 'ကလေးကျန်းမာရေး၊ ပညာရေးနှင့် နားလည်မှုတည်ဆောက်ခြင်း။',
      en: 'Child care, school routines, and family harmony.',
    },
  },
  {
    id: 'household',
    icon: 'home_work',
    title: { my: 'အိမ်မှုစီမံခန့်ခွဲမှု', en: 'Household' },
    description: {
      my: 'အိမ်သန့်ရှင်းရေးနှင့် မိသားစုတာဝန် မျှဝေဆောင်ရွက်ခြင်း။',
      en: 'Cleaning routines and fair chore sharing.',
    },
  },
  {
    id: 'finance',
    icon: 'savings',
    title: { my: 'မိသားစု ငွေကြေး', en: 'Finance' },
    description: {
      my: 'လစဉ်ဘတ်ဂျက်စီမံမှုနှင့် စုဆောင်းငွေ မှတ်တမ်းတင်ခြင်း။',
      en: 'Monthly budgets and smart household spending.',
    },
  },
  {
    id: 'business',
    icon: 'storefront',
    title: { my: 'အိမ်တွင်းစီးပွားရေး', en: 'Home Business' },
    description: {
      my: 'အိမ်မှနေ၍ ဝင်ငွေရှာဖွေနိုင်မည့် အကြံဉာဏ်များ။',
      en: 'Small shop and home-based income tips.',
    },
  },
  {
    id: 'wellness',
    icon: 'spa',
    title: { my: 'ကျန်းမာရေး', en: 'Wellness' },
    description: {
      my: 'ကိုယ်စိတ်ကျန်းမာရေးနှင့် အနားယူချိန် စီမံခြင်း။',
      en: 'Rest days, mental health, and self-care.',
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

  const requireLoginThen = (action: () => void) => {
    if (!isAuthenticated) {
      onOpenAuth('login');
      return;
    }
    action();
  };

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
      {/* Clean 3-Zone Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-3">
          <a href="#top" className="flex items-center gap-2.5 min-w-0 shrink">
            <div className="w-9 h-9 rounded-xl bg-light-primary flex items-center justify-center text-light-on-primary shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                cottage
              </span>
            </div>
            <span className="font-display text-title-md text-light-on-surface truncate font-bold">
              {t.brandName}
            </span>
          </a>

          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-6">
            <a
              href="#how-it-helps"
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              {t.landingNavHowItHelps}
            </a>
            <a
              href="#community-categories"
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              {t.landingNavCommunity}
            </a>
            {isAuthenticated && (
              <a
                href="#recipes-resources"
                className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
              >
                {t.landingNavRecipes}
              </a>
            )}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSwitcher language={language} onChangeLanguage={onChangeLanguage} />

            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  aria-label={t.navProfile}
                  className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1 rounded-xl border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container cursor-pointer"
                >
                  <Avatar
                    avatarKey={currentUser?.avatarKey ?? authUser?.avatarKey ?? 'thiri'}
                    alt={currentUser?.name ?? authUser?.name ?? 'Member'}
                    className="w-6 h-6"
                  />
                  <span className="font-label text-label-sm text-light-on-surface max-w-24 truncate">
                    {currentUser?.name ?? authUser?.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('community')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-md font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{t.authOpenWorkspace}</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-3 py-1.5 sm:py-2 rounded-xl bg-white border border-light-outline-variant text-light-on-surface font-label text-label-sm sm:text-label-md font-semibold hover:bg-light-surface-container-low transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.authLoginBtn}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="px-3.5 py-1.5 sm:py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-sm sm:text-label-md font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.authSignupBtn}
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Clean Hero Section */}
        <section className="max-w-7xl mx-auto px-4 md:px-8 py-10 md:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 flex flex-col gap-5">
              <span className="font-label text-label-md text-light-primary font-semibold">
                {t.heroBadge}
              </span>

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
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-lg font-semibold transition-colors cursor-pointer"
                    >
                      <span>{t.landingEnterCommunity}</span>
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('profile')}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low transition-colors cursor-pointer"
                    >
                      {t.navProfile}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signup')}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-lg font-semibold transition-colors cursor-pointer"
                    >
                      <span>{t.authSignupBtn}</span>
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-white border border-light-outline-variant text-light-on-surface font-label text-label-lg font-semibold hover:bg-light-surface-container-low transition-colors cursor-pointer"
                    >
                      {t.authLoginBtn}
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-4 border-t border-light-outline-variant text-body-md text-light-on-surface-variant">
                <span>
                  <strong className="font-display text-title-md text-light-on-surface tabular-nums">
                    {formatDigits(memberCount, language)}
                    {t.heroMembersUnit ? ` ${t.heroMembersUnit}` : ''}
                  </strong>{' '}
                  {t.heroMembersLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="font-display text-title-md text-light-on-surface tabular-nums">
                    {formatDigits(postCount, language)}
                    {t.heroPostsUnit ? ` ${t.heroPostsUnit}` : ''}
                  </strong>{' '}
                  {t.heroPostsLabel}
                </span>
                <span aria-hidden="true" className="hidden sm:inline">
                  ·
                </span>
                <span className="hidden sm:inline">
                  <strong className="font-display text-title-md text-light-on-surface tabular-nums">
                    {formatDigits(recipeCount, language)}
                  </strong>{' '}
                  {t.navRecipes}
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl overflow-hidden border border-light-outline-variant bg-white">
                <ResilientImage
                  src={IMAGES.welcomeHero}
                  alt={
                    language === 'my'
                      ? 'နွေးထွေးစွာ အတူရှိနေသော မြန်မာမိသားစု'
                      : 'Warm Myanmar family lifestyle illustration'
                  }
                  className="w-full h-72 sm:h-80 md:h-96 object-cover"
                  fallbackIcon="cottage"
                />
              </div>
            </div>
          </div>
        </section>

        {/* How It Helps — Clean 3 Features */}
        <section
          id="how-it-helps"
          className="bg-light-surface-container-low border-y border-light-outline-variant py-12 md:py-16"
        >
          <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col gap-8">
            <div className="flex flex-col gap-1.5 max-w-2xl">
              <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                {t.howHelpsTitle}
              </h2>
              <p className="text-body-lg text-light-on-surface-variant">{t.howHelpsSubtitle}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              <button
                type="button"
                onClick={() => requireLoginThen(() => onNavigate('community'))}
                className="text-left bg-white border border-light-outline-variant rounded-2xl p-6 flex flex-col gap-3 hover:border-light-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-headline-md text-light-primary" aria-hidden="true">
                  groups
                </span>
                <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                  {t.help1Title}
                </h3>
                <p className="text-body-md text-light-on-surface-variant">{t.help1Desc}</p>
              </button>

              <button
                type="button"
                onClick={() => requireLoginThen(() => onNavigate('household'))}
                className="text-left bg-white border border-light-outline-variant rounded-2xl p-6 flex flex-col gap-3 hover:border-light-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-headline-md text-light-secondary" aria-hidden="true">
                  handshake
                </span>
                <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                  {t.help2Title}
                </h3>
                <p className="text-body-md text-light-on-surface-variant">{t.help2Desc}</p>
              </button>

              <button
                type="button"
                onClick={() => requireLoginThen(() => onNavigate('recipes'))}
                className="text-left bg-white border border-light-outline-variant rounded-2xl p-6 flex flex-col gap-3 hover:border-light-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-headline-md text-warning" aria-hidden="true">
                  menu_book
                </span>
                <h3 className="font-display text-title-lg text-light-on-surface font-semibold">
                  {t.help3Title}
                </h3>
                <p className="text-body-md text-light-on-surface-variant">{t.help3Desc}</p>
              </button>
            </div>
          </div>
        </section>

        {/* Topics Grid */}
        <section id="community-categories" className="max-w-7xl mx-auto px-4 md:px-8 py-12 md:py-16">
          <div className="flex flex-col gap-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                  {t.categoriesTitle}
                </h2>
                <p className="text-body-md text-light-on-surface-variant">{t.categoriesSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => requireLoginThen(() => onOpenCommunityCategory('all'))}
                className="self-start sm:self-auto font-label text-label-md text-light-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{t.viewAllCategories}</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
              {COMMUNITY_CATEGORIES.map((cat) => {
                const count = isAuthenticated
                  ? posts.filter((p) => p.category === cat.id).length
                  : null;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => requireLoginThen(() => onOpenCommunityCategory(cat.id))}
                    className="text-left h-full bg-white border border-light-outline-variant rounded-2xl p-5 hover:border-light-primary transition-colors flex flex-col gap-2.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="material-symbols-outlined text-headline-sm text-light-primary"
                        aria-hidden="true"
                      >
                        {cat.icon}
                      </span>
                      {count !== null && (
                        <span className="text-label-sm text-light-on-surface-variant tabular-nums">
                          {formatDigits(count, language)} {t.discussionCountSuffix}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-title-md text-light-on-surface font-semibold">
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

        {/* Live Authenticated Previews */}
        {isAuthenticated && (
          <section
            id="recipes-resources"
            className="bg-light-surface-container-low border-t border-light-outline-variant py-12 md:py-16"
          >
            <div className="max-w-7xl mx-auto px-4 md:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 flex flex-col gap-4">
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

                {featuredPosts.length === 0 ? (
                  <div className="bg-white border border-light-outline-variant rounded-2xl p-6 flex flex-col gap-3">
                    <p className="text-body-md text-light-on-surface-variant">
                      {t.noDiscussionsHint}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('community')}
                      className="self-start px-4 py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-md font-semibold cursor-pointer"
                    >
                      {t.createFirstPost}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {featuredPosts.map((post) => (
                      <article
                        key={post.id}
                        onClick={() => onNavigate('community')}
                        className="bg-white border border-light-outline-variant rounded-2xl p-5 flex flex-col gap-2 hover:border-light-primary transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-label-sm text-light-on-surface-variant">
                          <span className="font-medium text-light-on-surface">{post.authorName}</span>
                          <span>
                            {CATEGORY_LABELS[post.category]?.[language] ?? post.categoryLabel} ·{' '}
                            {localizeTimeLabel(post.timeLabel, language)}
                          </span>
                        </div>
                        <h3 className="font-display text-title-md text-light-on-surface font-semibold">
                          {post.title}
                        </h3>
                        <p className="text-body-md text-light-on-surface-variant line-clamp-2">
                          {post.body}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-headline-md text-light-on-surface">
                    {t.householdPreviewTitle}
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('household')}
                    className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
                  >
                    {t.navHousehold}
                  </button>
                </div>

                <div
                  onClick={() => onNavigate('household')}
                  className="bg-white border border-light-outline-variant rounded-2xl p-5 flex flex-col gap-4 hover:border-light-primary transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-title text-title-md text-light-on-surface">
                      {t.weeklyCompletion}
                    </span>
                    <span className="font-display text-title-md text-light-primary font-bold tabular-nums">
                      {formatDigits(displayPct, language)}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
                    <div
                      className="h-full bg-light-primary rounded-full transition-all duration-300"
                      style={{ width: `${displayPct}%` }}
                    />
                  </div>
                  {featuredRecipe && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenRecipe(featuredRecipe);
                      }}
                      className="text-left pt-3 border-t border-light-outline-variant flex items-center justify-between gap-2 text-label-md text-light-on-surface hover:text-light-primary cursor-pointer"
                    >
                      <span className="truncate">{featuredRecipe.title}</span>
                      <span className="text-label-sm text-light-on-surface-variant shrink-0 tabular-nums">
                        {formatMmk(featuredRecipe.estimatedCostMmk, language)}
                      </span>
                    </button>
                  )}
                  {featuredArticle && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenArticle(featuredArticle);
                      }}
                      className="text-left pt-3 border-t border-light-outline-variant flex items-center justify-between gap-2 text-label-md text-light-on-surface hover:text-light-primary cursor-pointer"
                    >
                      <span className="truncate">{featuredArticle.title}</span>
                      <span className="text-label-sm text-light-on-surface-variant shrink-0 tabular-nums">
                        {formatDigits(featuredArticle.readMinutes, language)} {t.minutesUnit}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Calm Bottom CTA for Signed Out Users */}
        {!isAuthenticated && (
          <section className="max-w-7xl mx-auto px-4 md:px-8 pb-14">
            <div className="rounded-3xl bg-white border border-light-outline-variant p-8 md:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex flex-col gap-1.5 max-w-xl">
                <h2 className="font-display text-headline-sm md:text-headline-md text-light-on-surface">
                  {t.ctaTitle}
                </h2>
                <p className="text-body-md text-light-on-surface-variant">{t.ctaBody}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="self-start md:self-auto px-6 py-3 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-lg font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {t.ctaButton}
              </button>
            </div>
          </section>
        )}
      </main>

      <footer className="bg-white border-t border-light-outline-variant py-6">
        <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-label-md text-light-on-surface-variant">
          <span className="font-display font-semibold text-light-on-surface">{t.brandName}</span>
          <div className="flex flex-wrap items-center gap-5">
            {['About Us', 'Privacy Policy', 'Terms of Service', 'Contact'].map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => onOpenInfoModal(topic)}
                className="hover:text-light-primary cursor-pointer"
              >
                {topic}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
};
