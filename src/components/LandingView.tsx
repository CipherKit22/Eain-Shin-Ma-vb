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
  FamilyMember,
  ForumCategoryId,
  ForumPost,
  HouseholdTask,
  RecipeItem,
} from '../types';
import { Avatar, ResilientImage } from './Avatar';
import { LanguageSwitcher } from './LanguageSwitcher';

interface LandingViewProps {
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
  onOpenLogin: () => void;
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
  onOpenLogin,
  onOpenRecipe,
  onOpenArticle,
  onOpenInfoModal,
}) => {
  const t = TRANSLATIONS[language];
  const completedCount = tasks.filter((item) => item.status === 'completed').length;
  const displayPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const featuredPosts = posts.slice(0, 2);
  const featuredRecipe = recipes[0];
  const featuredArticle = articles[0];

  const getMember = (id: string) => members.find((m) => m.id === id);

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
      {/* Top Marketing & Site Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-low border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <a href="#top" className="flex items-center gap-gutter-md shrink-0">
            <div className="w-10 h-10 rounded-sm bg-light-primary flex items-center justify-center text-light-on-primary">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                cottage
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-light-on-surface leading-tight whitespace-nowrap">
                <span className="hidden sm:inline">{t.brandFull}</span>
                <span className="sm:hidden">{t.brandName}</span>
              </span>
              <span className="text-label-md text-light-on-surface-variant hidden sm:block whitespace-nowrap">
                {t.brandTagline}
              </span>
            </div>
          </a>

          <nav aria-label="Landing navigation" className="hidden lg:flex items-center gap-gutter-lg">
            <a
              href="#community-categories"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              {t.landingNavCommunity}
            </a>
            <a
              href="#how-it-helps"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              {t.landingNavHowItHelps}
            </a>
            <a
              href="#popular-discussions"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              {t.landingNavDiscussions}
            </a>
            <a
              href="#household-preview"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              {t.landingNavHousehold}
            </a>
            <a
              href="#recipes-resources"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              {t.landingNavRecipes}
            </a>
          </nav>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <LanguageSwitcher language={language} onChangeLanguage={onChangeLanguage} />
            <button
              type="button"
              onClick={onOpenLogin}
              className="hidden sm:inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container transition-colors whitespace-nowrap cursor-pointer"
            >
              {currentUser ? currentUser.name : t.landingLogin}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('community')}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md sm:px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md sm:text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              {t.landingEnterCommunity}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Section 1: Hero Section */}
        <section className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-section">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-2xl items-center">
            <div className="lg:col-span-6 flex flex-col gap-gutter-xl">
              <div className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container w-fit">
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  diversity_3
                </span>
                <span className="font-label text-label-md">{t.heroBadge}</span>
              </div>

              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
                {t.heroTitle}
              </h1>

              <p className="text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
                {t.heroBody}
              </p>

              <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                <button
                  type="button"
                  onClick={() => onNavigate('community')}
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    forum
                  </span>
                  <span>{t.landingEnterCommunity}</span>
                </button>
                <a
                  href="#how-it-helps"
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container transition-colors"
                >
                  {t.heroLearnMore}
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-xl pt-gutter-md border-t border-light-outline-variant">
                <div className="flex items-center gap-gutter-sm">
                  <span className="font-headline text-title-lg text-light-primary tabular-nums">
                    {formatDigits(members.length, language)}
                    {t.heroMembersUnit ? ` ${t.heroMembersUnit}` : ''}
                  </span>
                  <span className="text-body-md text-light-on-surface-variant">
                    {t.heroMembersLabel}
                  </span>
                </div>
                <div className="flex items-center gap-gutter-sm">
                  <span className="font-headline text-title-lg text-light-secondary tabular-nums">
                    {formatDigits(posts.length, language)}
                    {t.heroPostsUnit ? ` ${t.heroPostsUnit}` : ''}
                  </span>
                  <span className="text-body-md text-light-on-surface-variant">
                    {t.heroPostsLabel}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-lowest shadow-sm">
                <ResilientImage
                  src={IMAGES.heroFamily}
                  alt={language === 'my' ? 'နွေးထွေးစွာ အတူရှိနေသော မြန်မာမိသားစု' : 'Warm Myanmar family together at home'}
                  className="w-full h-80 md:h-96 object-cover"
                  fallbackIcon="cottage"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Discover Our Community */}
        <section
          id="community-categories"
          className="bg-light-surface-container-low border-y border-light-outline-variant py-section"
        >
          <div className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin flex flex-col gap-gutter-2xl">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                  {t.categoriesTitle}
                </h2>
                <p className="text-body-lg text-light-on-surface-variant max-w-prose">
                  {t.categoriesSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenCommunityCategory('all')}
                className="font-label text-label-lg text-light-primary hover:underline inline-flex items-center gap-gutter-xs shrink-0 cursor-pointer"
              >
                <span>{t.viewAllCategories}</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-xl items-stretch">
              {COMMUNITY_CATEGORIES.map((cat) => {
                const count = posts.filter((p) => p.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onOpenCommunityCategory(cat.id)}
                    className="text-left h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl hover:border-terracotta transition-colors duration-150 flex flex-col gap-gutter-md cursor-pointer"
                  >
                    <div className="flex items-center justify-between w-full">
                      <div
                        className={`w-11 h-11 rounded-sm ${cat.containerClass} flex items-center justify-center`}
                      >
                        <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                          {cat.icon}
                        </span>
                      </div>
                      <span className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-label-md text-light-on-surface-variant tabular-nums">
                        {t.discussionCountPrefix ? `${t.discussionCountPrefix} ` : ''}
                        {formatDigits(count, language)} {t.discussionCountSuffix}
                      </span>
                    </div>
                    <h3 className="font-title text-title-lg text-light-on-surface">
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
        <section id="how-it-helps" className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-section">
          <div className="flex flex-col gap-gutter-2xl">
            <div className="flex flex-col gap-gutter-sm max-w-2xl">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                {t.howHelpsTitle}
              </h2>
              <p className="text-body-lg text-light-on-surface-variant">{t.howHelpsSubtitle}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-xl items-stretch">
              <button
                type="button"
                onClick={() => onNavigate('community')}
                className="text-left bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-md hover:border-terracotta transition-colors cursor-pointer"
              >
                <div className="w-12 h-12 rounded-sm bg-light-primary-container text-light-on-primary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    groups
                  </span>
                </div>
                <h3 className="font-title text-title-lg text-light-on-surface">{t.help1Title}</h3>
                <p className="text-body-md text-light-on-surface-variant">{t.help1Desc}</p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('smart')}
                className="text-left bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-md hover:border-terracotta transition-colors cursor-pointer"
              >
                <div className="w-12 h-12 rounded-sm bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    handshake
                  </span>
                </div>
                <h3 className="font-title text-title-lg text-light-on-surface">{t.help2Title}</h3>
                <p className="text-body-md text-light-on-surface-variant">{t.help2Desc}</p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('recipes')}
                className="text-left bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-md hover:border-terracotta transition-colors cursor-pointer"
              >
                <div className="w-12 h-12 rounded-sm bg-warning-container text-on-warning-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    menu_book
                  </span>
                </div>
                <h3 className="font-title text-title-lg text-light-on-surface">{t.help3Title}</h3>
                <p className="text-body-md text-light-on-surface-variant">{t.help3Desc}</p>
              </button>
            </div>
          </div>
        </section>

        {/* Section 4 & 5: Popular Discussions & Household Management Preview */}
        <section
          id="popular-discussions"
          className="bg-light-surface-container-low border-y border-light-outline-variant py-section"
        >
          <div className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-2xl items-start">
            {/* Popular Discussions */}
            <div className="lg:col-span-7 flex flex-col gap-gutter-xl">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-light-on-surface">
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

              <div className="flex flex-col gap-gutter-lg">
                {featuredPosts.length === 0 ? (
                  <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md">
                    <h3 className="font-title text-title-md text-light-on-surface">
                      {t.noDiscussionsYet}
                    </h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      {t.noDiscussionsHint}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('community')}
                      className="self-start px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                    >
                      {t.createFirstPost}
                    </button>
                  </div>
                ) : (
                  featuredPosts.map((post, i) => (
                    <article
                      key={post.id}
                      onClick={() => onNavigate('community')}
                      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md hover:border-terracotta transition-colors cursor-pointer"
                    >
                      <header className="flex items-center justify-between gap-gutter-md">
                        <div className="flex items-center gap-gutter-md">
                          <Avatar avatarKey={post.avatarKey} alt={post.authorName} className="w-10 h-10" />
                          <div className="flex flex-col">
                            <span className="font-label text-label-lg text-light-on-surface">
                              {post.authorName}
                            </span>
                            <span className="text-label-md text-light-on-surface-variant">
                              {localizeTimeLabel(post.timeLabel, language)}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md ${
                            i === 0
                              ? 'bg-light-primary-container text-light-on-primary-container'
                              : 'bg-light-secondary-container text-light-on-secondary-container'
                          }`}
                        >
                          {CATEGORY_LABELS[post.category]?.[language] ?? post.categoryLabel}
                        </span>
                      </header>
                      <h3 className="font-title text-title-lg text-light-on-surface">{post.title}</h3>
                      <p className="text-body-md text-light-on-surface-variant">{post.body}</p>
                      <footer className="flex items-center gap-gutter-xl pt-gutter-sm border-t border-light-outline-variant text-light-on-surface-variant">
                        <span className="inline-flex items-center gap-gutter-xs text-label-md tabular-nums">
                          <span
                            className="material-symbols-outlined text-body-lg text-light-primary"
                            aria-hidden="true"
                          >
                            favorite
                          </span>{' '}
                          {formatDigits(post.likes, language)}
                        </span>
                        <span className="inline-flex items-center gap-gutter-xs text-label-md tabular-nums">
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

            {/* Section 5: Household Management Preview */}
            <div id="household-preview" className="lg:col-span-5 flex flex-col gap-gutter-xl">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-light-on-surface">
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
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-lg shadow-sm hover:border-terracotta transition-colors cursor-pointer"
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
                  <span className="px-gutter-md py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-md tabular-nums">
                    {formatDigits(displayPct, language)}% {t.completedBadge}
                  </span>
                </div>

                <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
                  <div
                    className="h-full bg-light-secondary rounded-full transition-all duration-300"
                    style={{ width: `${displayPct}%` }}
                  />
                </div>

                <div className="flex flex-col gap-gutter-md">
                  {tasks.length === 0 ? (
                    <p className="text-body-md text-light-on-surface-variant py-gutter-sm">
                      {t.noTasksHint}
                    </p>
                  ) : (
                    tasks.slice(0, 2).map((task) => {
                      const member = getMember(task.assigneeId);
                      return (
                        <div
                          key={task.id}
                          className="flex items-center justify-between p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant gap-gutter-sm"
                        >
                          <div className="flex items-center gap-gutter-md min-w-0">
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
                                {member?.name ?? 'Member'} • {localizeTimeLabel(task.timeLabel, language)}
                              </span>
                            </div>
                          </div>
                          <span
                            className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md shrink-0 ${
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
        <section
          id="recipes-resources"
          className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-section"
        >
          <div className="flex flex-col gap-gutter-2xl">
            <div className="flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                {t.recipesResourcesTitle}
              </h2>
              <p className="text-body-lg text-light-on-surface-variant">
                {t.recipesResourcesSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-xl items-stretch">
              {featuredRecipe ? (
                <article
                  onClick={() => onOpenRecipe(featuredRecipe)}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col sm:flex-row hover:border-terracotta transition-colors cursor-pointer"
                >
                  <ResilientImage
                    src={featuredRecipe.image}
                    alt={featuredRecipe.imageAlt}
                    className="w-full sm:w-48 h-48 sm:h-auto object-cover shrink-0"
                    fallbackIcon="skillet"
                  />
                  <div className="p-gutter-xl flex flex-col justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-primary">
                        {featuredRecipe.categoryLabel}
                      </span>
                      <h3 className="font-title text-title-lg text-light-on-surface">
                        {featuredRecipe.title}
                      </h3>
                      <p className="text-body-md text-light-on-surface-variant">
                        {t.durationLabel} {formatDigits(featuredRecipe.durationMinutes, language)}{' '}
                        {t.minutesUnit} • {t.estCostLabel}{' '}
                        {formatMmk(featuredRecipe.estimatedCostMmk, language)}
                      </p>
                    </div>
                    <span className="font-label text-label-lg text-light-primary inline-flex items-center gap-gutter-xs">
                      {t.viewRecipeLink}{' '}
                      <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                        arrow_forward
                      </span>
                    </span>
                  </div>
                </article>
              ) : (
                <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-primary">{t.navRecipes}</span>
                    <h3 className="font-title text-title-lg text-light-on-surface">
                      {t.emptyRecipeTitle}
                    </h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      {t.emptyRecipeDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('recipes')}
                    className="self-start font-label text-label-lg text-light-primary inline-flex items-center gap-gutter-xs cursor-pointer"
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
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col sm:flex-row hover:border-terracotta transition-colors cursor-pointer"
                >
                  <ResilientImage
                    src={featuredArticle.image}
                    alt={featuredArticle.imageAlt}
                    className="w-full sm:w-48 h-48 sm:h-auto object-cover shrink-0"
                    fallbackIcon="menu_book"
                  />
                  <div className="p-gutter-xl flex flex-col justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-secondary">
                        {featuredArticle.categoryLabel}
                      </span>
                      <h3 className="font-title text-title-lg text-light-on-surface">
                        {featuredArticle.title}
                      </h3>
                      <p className="text-body-md text-light-on-surface-variant">
                        {t.readTimeLabel} {formatDigits(featuredArticle.readMinutes, language)}{' '}
                        {t.minutesUnit} • {t.writtenBySuffix} {featuredArticle.authorName}
                      </p>
                    </div>
                    <span className="font-label text-label-lg text-light-secondary inline-flex items-center gap-gutter-xs">
                      {t.readArticleLink}{' '}
                      <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                        arrow_forward
                      </span>
                    </span>
                  </div>
                </article>
              ) : (
                <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-secondary">
                      {t.navResources}
                    </span>
                    <h3 className="font-title text-title-lg text-light-on-surface">
                      {t.emptyArticleTitle}
                    </h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      {t.emptyArticleDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('resources')}
                    className="self-start font-label text-label-lg text-light-secondary inline-flex items-center gap-gutter-xs cursor-pointer"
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

        {/* Section 7: Join the Community CTA */}
        <section className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin pb-section">
          <div className="bg-light-primary-container border border-light-outline-variant rounded-xl p-gutter-2xl md:p-section flex flex-col md:flex-row items-center justify-between gap-gutter-xl">
            <div className="flex flex-col gap-gutter-sm max-w-xl">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-primary-container">
                {t.ctaTitle}
              </h2>
              <p className="text-body-lg text-light-on-primary-container">{t.ctaBody}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('community')}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-2xl py-gutter-lg rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 shrink-0 transition-opacity cursor-pointer"
            >
              {t.ctaButton}
            </button>
          </div>
        </section>
      </main>

      {/* Global Footer */}
      <footer className="bg-light-surface-container-low border-t border-light-outline-variant py-gutter-2xl">
        <div className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-xl">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-title-md text-light-on-surface">
              Eain Shin Ma (အိမ်ရှင်မ)
            </span>
            <span className="text-body-md text-light-on-surface-variant">
              A Community That Feels Like Home. © 2026
            </span>
          </div>
          <nav aria-label="Footer links" className="flex flex-wrap items-center gap-gutter-xl">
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
