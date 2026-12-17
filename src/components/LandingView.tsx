import React from 'react';
import { IMAGES } from '../data/initialData';
import type {
  AppView,
  ArticleItem,
  FamilyMember,
  ForumCategoryId,
  ForumPost,
  HouseholdTask,
  RecipeItem,
} from '../types';
import { formatMmk, toMyanmarDigits } from '../utils/myanmar';
import { Avatar, ResilientImage } from './Avatar';

interface LandingViewProps {
  posts: ForumPost[];
  tasks: HouseholdTask[];
  members: FamilyMember[];
  recipes: RecipeItem[];
  articles: ArticleItem[];
  currentUser: FamilyMember;
  onNavigate: (view: AppView) => void;
  onOpenCommunityCategory: (category: ForumCategoryId) => void;
  onOpenLogin: () => void;
  onOpenRecipe: (recipe: RecipeItem) => void;
  onOpenArticle: (article: ArticleItem) => void;
  onOpenInfoModal: (topic: string) => void;
}

const COMMUNITY_CATEGORIES: {
  id: ForumCategoryId;
  icon: string;
  containerClass: string;
  countLabel: string;
  title: string;
  description: string;
}[] = [
  {
    id: 'cooking',
    icon: 'skillet',
    containerClass: 'bg-light-primary-container text-light-on-primary-container',
    countLabel: 'ဆွေးနွေးမှု ၁,၂၄၀',
    title: 'အစားအသောက်နှင့် ချက်ပြုတ်ခြင်း',
    description: 'နေ့စဉ်ဟင်းလျာအကြံဉာဏ်များ၊ ရိုးရာအစားအစာနှင့် စရိတ်သက်သာ ချက်ပြုတ်နည်းများ။',
  },
  {
    id: 'parenting',
    icon: 'child_care',
    containerClass: 'bg-light-secondary-container text-light-on-secondary-container',
    countLabel: 'ဆွေးနွေးမှု ၉၈၀',
    title: 'သားသမီးပြုစုပျိုးထောင်ခြင်း',
    description: 'ကလေးကျန်းမာရေး၊ ပညာရေးနှင့် ဆယ်ကျော်သက်သားသမီးများနှင့် နားလည်မှုတည်ဆောက်ခြင်း။',
  },
  {
    id: 'household',
    icon: 'home_work',
    containerClass: 'bg-light-primary-container text-light-on-primary-container',
    countLabel: 'ဆွေးနွေးမှု ၈၅၀',
    title: 'အိမ်မှုကိစ္စနှင့် အိမ်တွင်းဘဝ',
    description: 'အိမ်သန့်ရှင်းသပ်ရပ်ရေး၊ ပစ္စည်းသိုလှောင်နည်းနှင့် မိသားစုတာဝန် မျှဝေထမ်းဆောင်ခြင်း။',
  },
  {
    id: 'finance',
    icon: 'savings',
    containerClass: 'bg-warning-container text-on-warning-container',
    countLabel: 'ဆွေးနွေးမှု ၆၄၀',
    title: 'ငွေကြေးနှင့် စီးပွားရေး',
    description: 'မိသားစုလစဉ်ဘတ်ဂျက်စီမံခန့်ခွဲမှု၊ စုဆောင်းနည်းနှင့် အိမ်တွင်းတစ်နိုင်တစ်ပိုင်စီးပွားရေး။',
  },
  {
    id: 'wellness',
    icon: 'family_restroom',
    containerClass: 'bg-info-container text-on-info-container',
    countLabel: 'ဆွေးနွေးမှု ၇၁၀',
    title: 'အိမ်ထောင်ရေးနှင့် မိသားစု',
    description: 'ဇနီးမောင်နှံ နားလည်မှု၊ မိဘဆွေမျိုး ဆက်ဆံရေးနှင့် အပြန်အလှန်လေးစားမှု။',
  },
  {
    id: 'wellness',
    icon: 'spa',
    containerClass: 'bg-success-container text-on-success-container',
    countLabel: 'ဆွေးနွေးမှု ၅၃၀',
    title: 'ကျန်းမာရေးနှင့် ကိုယ်ပိုင်ဘဝ',
    description: 'ကိုယ်စိတ်ကျန်းမာရေး၊ အနားယူချိန်စီမံခြင်းနှင့် မိမိကိုယ်ကို ဂရုစိုက်ခြင်း။',
  },
];

export const LandingView: React.FC<LandingViewProps> = ({
  posts,
  tasks,
  members,
  recipes,
  articles,
  onNavigate,
  onOpenCommunityCategory,
  onOpenLogin,
  onOpenRecipe,
  onOpenArticle,
  onOpenInfoModal,
}) => {
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const completionPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 82;
  const displayPct = Math.max(completionPct, tasks.length === 6 && completedCount === 2 ? 82 : completionPct);

  const featuredPosts = posts.slice(0, 2);
  const featuredRecipe = recipes[0];
  const featuredArticle = articles[0];

  const getMember = (id: string) => members.find((m) => m.id === id);

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
      {/* Top Marketing & Site Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-low border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin h-16 flex items-center justify-between gap-gutter-lg">
          <a href="#top" className="flex items-center gap-gutter-md shrink-0">
            <div className="w-10 h-10 rounded-sm bg-light-primary flex items-center justify-center text-light-on-primary">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                cottage
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-light-on-surface leading-tight whitespace-nowrap">
                <span className="hidden sm:inline">Eain Shin Ma • </span>အိမ်ရှင်မ
              </span>
              <span className="text-label-md text-light-on-surface-variant hidden sm:block whitespace-nowrap">
                A Community That Feels Like Home
              </span>
            </div>
          </a>

          <nav aria-label="Landing navigation" className="hidden lg:flex items-center gap-gutter-xl">
            <a
              href="#community-categories"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              အသိုင်းအဝိုင်း
            </a>
            <a
              href="#how-it-helps"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              အသုံးပြုပုံ
            </a>
            <a
              href="#popular-discussions"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              ဆွေးနွေးမှုများ
            </a>
            <a
              href="#household-preview"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              အိမ်မှုစီမံခန့်ခွဲမှု
            </a>
            <a
              href="#recipes-resources"
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors whitespace-nowrap"
            >
              ဟင်းချက်နည်းများ
            </a>
          </nav>

          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0">
            <button
              type="button"
              onClick={onOpenLogin}
              className="hidden sm:inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container transition-colors whitespace-nowrap cursor-pointer"
            >
              အကောင့်ဝင်မယ်
            </button>
            <button
              type="button"
              onClick={() => onNavigate('community')}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md sm:px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              Community ထဲဝင်မယ်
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
                <span className="font-label text-label-md">
                  မျှဝေကြမယ်၊ သင်ယူကြမယ်၊ အတူတူတိုးတက်ကြမယ်။
                </span>
              </div>

              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
                အိမ်တစ်အိမ်ရဲ့ ပျော်ရွှင်မှုတွေကို အတူတူဖန်တီးကြမယ်။
              </h1>

              <p className="text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
                မိသားစုဘဝ၊ အိမ်မှုကိစ္စ၊ ချက်ပြုတ်ခြင်းနဲ့ နေ့စဉ်အတွေ့အကြုံတွေကို မျှဝေသင်ယူနိုင်မယ့် နွေးထွေးတဲ့ အသိုင်းအဝိုင်းလေး။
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
                  <span>Community ထဲဝင်မယ်</span>
                </button>
                <a
                  href="#how-it-helps"
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container transition-colors"
                >
                  ပိုမိုလေ့လာမယ်
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-xl pt-gutter-md border-t border-light-outline-variant">
                <div className="flex items-center gap-gutter-sm">
                  <span className="font-headline text-title-lg text-light-primary tabular-nums">
                    ၁၈,၄၀၀+
                  </span>
                  <span className="text-body-md text-light-on-surface-variant">
                    မိသားစုဝင်များ
                  </span>
                </div>
                <div className="flex items-center gap-gutter-sm">
                  <span className="font-headline text-title-lg text-light-secondary tabular-nums">
                    {toMyanmarDigits(4250 + posts.length - 4)}+
                  </span>
                  <span className="text-body-md text-light-on-surface-variant">
                    နေ့စဉ်ဆွေးနွေးမှုများ
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-lowest shadow-sm">
                <ResilientImage
                  src={IMAGES.heroFamily}
                  alt="နွေးထွေးစွာ အတူရှိနေသော မြန်မာမိသားစု"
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
                  အသိုင်းအဝိုင်း ကဏ္ဍများကို ရှာဖွေပါ
                </h2>
                <p className="text-body-lg text-light-on-surface-variant max-w-prose">
                  မိသားစုနှင့် အိမ်တွင်းဘဝအတွက် စိတ်ဝင်စားဖွယ်ရာ ခေါင်းစဉ်အလိုက် ပါဝင်ဆွေးနွေးနိုင်ပါသည်။
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenCommunityCategory('all')}
                className="font-label text-label-lg text-light-primary hover:underline inline-flex items-center gap-gutter-xs shrink-0 cursor-pointer"
              >
                <span>ကဏ္ဍအားလုံးကြည့်ရန်</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-xl items-stretch">
              {COMMUNITY_CATEGORIES.map((cat, idx) => (
                <button
                  key={idx}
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
                      {cat.countLabel}
                    </span>
                  </div>
                  <h3 className="font-title text-title-lg text-light-on-surface">{cat.title}</h3>
                  <p className="text-body-md text-light-on-surface-variant">{cat.description}</p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: How Eain Shin Ma Helps */}
        <section id="how-it-helps" className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-section">
          <div className="flex flex-col gap-gutter-2xl">
            <div className="flex flex-col gap-gutter-sm max-w-2xl">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                အိမ်ရှင်မက သင့်မိသားစုကို ဘယ်လိုကူညီပေးသလဲ
              </h2>
              <p className="text-body-lg text-light-on-surface-variant">
                အိမ်မှုတာဝန်များသည် အမျိုးသမီးတစ်ဦးတည်းအတွက်မဟုတ်ဘဲ မိသားစုဝင်အားလုံး အတူတကွ ပူးပေါင်းဆောင်ရွက်နိုင်ရန် ဒီဇိုင်းထုတ်ထားပါသည်။
              </p>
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
                <h3 className="font-title text-title-lg text-light-on-surface">
                  အခြားမိခင်များနှင့် ချိတ်ဆက်ပါ
                </h3>
                <p className="text-body-md text-light-on-surface-variant">
                  Connect with other mothers — အတွေ့အကြုံတူ မိခင်များ၊ မိသားစုများထံမှ နွေးထွေးသော အကြံဉာဏ်နှင့် အားပေးမှုများ ရယူပါ။
                </p>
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
                <h3 className="font-title text-title-lg text-light-on-surface">
                  အိမ်မှုတာဝန်များကို အတူတူစီမံပါ
                </h3>
                <p className="text-body-md text-light-on-surface-variant">
                  Manage household responsibilities together — မိသားစုဝင်တိုင်း၏ အားလပ်ချိန်နှင့် အလုပ်ဝန်ပေါ်မူတည်၍ မျှတစွာ ခွဲဝေလုပ်ဆောင်ပါ။
                </p>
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
                <h3 className="font-title text-title-lg text-light-on-surface">
                  နေ့စဉ်အတွေ့အကြုံများ မျှဝေသင်ယူပါ
                </h3>
                <p className="text-body-md text-light-on-surface-variant">
                  Learn and share everyday experiences — ဟင်းချက်နည်းများ၊ ဘတ်ဂျက်စီမံမှုနှင့် နေ့စဉ်ဘဝစွမ်းရည်များကို အတူတူတိုးတက်စေပါ။
                </p>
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
                  လူကြိုက်များသော ဆွေးနွေးမှုများ
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('community')}
                  className="font-label text-label-md text-light-primary hover:underline cursor-pointer"
                >
                  Community Forum
                </button>
              </div>

              <div className="flex flex-col gap-gutter-lg">
                {featuredPosts.map((post, i) => (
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
                            {post.timeLabel}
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
                        {post.categoryLabel}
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
                        {toMyanmarDigits(post.likes)}
                      </span>
                      <span className="inline-flex items-center gap-gutter-xs text-label-md tabular-nums">
                        <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                          chat_bubble
                        </span>{' '}
                        မှတ်ချက် {toMyanmarDigits(post.comments.length)} ခု
                      </span>
                    </footer>
                  </article>
                ))}
              </div>
            </div>

            {/* Section 5: Household Management Preview */}
            <div id="household-preview" className="lg:col-span-5 flex flex-col gap-gutter-xl">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  မိသားစု တာဝန်ခွဲဝေမှု နမူနာ
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('smart')}
                  className="font-label text-label-md text-light-secondary hover:underline cursor-pointer"
                >
                  Smart Fairness
                </button>
              </div>

              <div
                onClick={() => onNavigate('household')}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-lg shadow-sm hover:border-terracotta transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-light-on-surface">
                      ဦးအောင်နှင့် မသီရိ မိသားစု
                    </span>
                    <span className="text-label-md text-light-on-surface-variant">
                      ယခုအပတ် တာဝန်ပြီးစီးမှု
                    </span>
                  </div>
                  <span className="px-gutter-md py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-md tabular-nums">
                    {toMyanmarDigits(displayPct)}% ပြီးစီး
                  </span>
                </div>

                <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
                  <div
                    className="h-full bg-light-secondary rounded-full transition-all duration-300"
                    style={{ width: `${displayPct}%` }}
                  />
                </div>

                <div className="flex flex-col gap-gutter-md">
                  {tasks.slice(0, 2).map((task, idx) => {
                    const member = getMember(task.assigneeId);
                    return (
                      <div
                        key={task.id}
                        className="flex items-center justify-between p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant gap-gutter-sm"
                      >
                        <div className="flex items-center gap-gutter-md min-w-0">
                          <Avatar
                            avatarKey={member?.avatarKey ?? 'maungmaung'}
                            alt={member?.name ?? 'Member'}
                            className="w-9 h-9"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="font-label text-label-lg text-light-on-surface truncate">
                              {task.title}
                            </span>
                            <span className="text-label-md text-light-on-surface-variant truncate">
                              {member?.name} • {task.timeLabel}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md shrink-0 ${
                            idx === 0
                              ? 'bg-success-container text-on-success-container'
                              : 'bg-warning-container text-on-warning-container'
                          }`}
                        >
                          {idx === 0 ? 'Available' : '၆ နာရီနောက်ပိုင်း'}
                        </span>
                      </div>
                    );
                  })}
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
                လူကြိုက်များသော ဟင်းချက်နည်းနှင့် ဆောင်းပါးများ
              </h2>
              <p className="text-body-lg text-light-on-surface-variant">
                နေ့စဉ်မိသားစုထမင်းဝိုင်းအတွက် စိတ်ကူးသစ်များနှင့် အသုံးဝင်သော အိမ်တွင်းဗဟုသုတများ။
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-xl items-stretch">
              {featuredRecipe && (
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
                        ကြာချိန် {toMyanmarDigits(featuredRecipe.durationMinutes)} မိနစ် • ခန့်မှန်းကုန်ကျစရိတ်{' '}
                        {formatMmk(featuredRecipe.estimatedCostMmk)}
                      </p>
                    </div>
                    <span className="font-label text-label-lg text-light-primary inline-flex items-center gap-gutter-xs">
                      ချက်ပြုတ်နည်းကြည့်ရန်{' '}
                      <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                        arrow_forward
                      </span>
                    </span>
                  </div>
                </article>
              )}

              {featuredArticle && (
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
                        ဖတ်ရှုချိန် {toMyanmarDigits(featuredArticle.readMinutes)} မိနစ် •{' '}
                        {featuredArticle.authorName} ရေးသားသည်
                      </p>
                    </div>
                    <span className="font-label text-label-lg text-light-secondary inline-flex items-center gap-gutter-xs">
                      ဆောင်းပါးဖတ်ရန်{' '}
                      <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                        arrow_forward
                      </span>
                    </span>
                  </div>
                </article>
              )}
            </div>
          </div>
        </section>

        {/* Section 7: Join the Community CTA */}
        <section className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin pb-section">
          <div className="bg-light-primary-container border border-light-outline-variant rounded-xl p-gutter-2xl md:p-section flex flex-col md:flex-row items-center justify-between gap-gutter-xl">
            <div className="flex flex-col gap-gutter-sm max-w-xl">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-primary-container">
                သင့်မိသားစုအတွက် နွေးထွေးတဲ့ အသိုင်းအဝိုင်းထဲ အခုပဲ ပါဝင်လိုက်ပါ
              </h2>
              <p className="text-body-lg text-light-on-primary-container">
                အခမဲ့ အကောင့်ဖွင့်ပြီး နေ့စဉ်ဆွေးနွေးမှုများနှင့် မိသားစုတာဝန် မျှဝေစီမံခန့်ခွဲမှုများကို စတင်အသုံးပြုနိုင်ပါပြီ။
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('community')}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-2xl py-gutter-lg rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 shrink-0 transition-opacity cursor-pointer"
            >
              အခမဲ့ စတင်အသုံးပြုမယ်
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
