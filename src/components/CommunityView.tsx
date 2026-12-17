import React from 'react';
import { IMAGES } from '../data/initialData';
import type {
  FamilyMember,
  ForumCategoryId,
  ForumFeedTab,
  ForumPost,
  ForumSortTab,
} from '../types';
import { toMyanmarDigits } from '../utils/myanmar';
import { Avatar, ResilientImage } from './Avatar';

interface CommunityViewProps {
  posts: ForumPost[];
  currentUser: FamilyMember;
  activeCategory: ForumCategoryId;
  onCategoryChange: (cat: ForumCategoryId) => void;
  searchQuery: string;
  followedAuthorIds: string[];
  onToggleFollow: (authorId: string) => void;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onDeletePost: (postId: string) => void;
  isComposerOpen: boolean;
  composerPreset: 'default' | 'photo' | 'poll' | 'anonymous';
  onOpenComposer: (preset?: 'default' | 'photo' | 'poll' | 'anonymous') => void;
  onCloseComposer: () => void;
  onCreatePost: (payload: {
    category: Exclude<ForumCategoryId, 'all'>;
    title: string;
    body: string;
    isAnonymous: boolean;
    image?: string;
    pollOptions?: string[];
  }) => void;
  onShowToast: (msg: string) => void;
}

const FEED_TABS: { id: ForumFeedTab; icon: string; label: string }[] = [
  { id: 'home', icon: 'home', label: 'Community Home' },
  { id: 'my-feed', icon: 'dynamic_feed', label: 'My Feed' },
  { id: 'following', icon: 'group', label: 'Following' },
  { id: 'saved', icon: 'bookmark', label: 'Saved Posts' },
  { id: 'my-discussions', icon: 'forum', label: 'My Discussions' },
];

const CATEGORIES: {
  id: ForumCategoryId;
  icon: string;
  iconClass: string;
  label: string;
  badgeClass: string;
}[] = [
  {
    id: 'all',
    icon: 'apps',
    iconClass: 'text-light-primary',
    label: 'အားလုံး',
    badgeClass: 'bg-light-surface-container text-light-on-surface',
  },
  {
    id: 'cooking',
    icon: 'skillet',
    iconClass: 'text-light-primary',
    label: 'Cooking & Food',
    badgeClass: 'bg-light-primary-container text-light-on-primary-container',
  },
  {
    id: 'parenting',
    icon: 'child_care',
    iconClass: 'text-light-secondary',
    label: 'Parenting & Children',
    badgeClass: 'bg-light-secondary-container text-light-on-secondary-container',
  },
  {
    id: 'household',
    icon: 'home_work',
    iconClass: 'text-light-primary',
    label: 'Household Management',
    badgeClass: 'bg-light-secondary-container text-light-on-secondary-container',
  },
  {
    id: 'finance',
    icon: 'savings',
    iconClass: 'text-warning',
    label: 'Family Finance',
    badgeClass: 'bg-light-surface-container text-light-on-surface',
  },
  {
    id: 'wellness',
    icon: 'spa',
    iconClass: 'text-success',
    label: "Women's Wellness",
    badgeClass: 'bg-success-container text-on-success-container',
  },
  {
    id: 'business',
    icon: 'storefront',
    iconClass: 'text-information',
    label: 'Home Business',
    badgeClass: 'bg-info-container text-on-info-container',
  },
];

const TRENDING_TAGS = ['#ညစာဟင်းလျာ', '#မိသားစုတာဝန်', '#စုဆောင်းငွေ', '#ကလေးအာဟာရ'];

const ACTIVE_MEMBERS = [
  {
    id: 'maymay',
    name: 'မေမေတစ်ယောက်',
    subtitle: 'ဟင်းချက်နည်း မျှဝေသူ',
    avatarKey: 'maymay' as const,
  },
  {
    id: 'koaung',
    name: 'ကိုအောင်',
    subtitle: 'အိမ်မှုကိစ္စ ကူညီသူ',
    avatarKey: 'koaung' as const,
  },
];

export const CommunityView: React.FC<CommunityViewProps> = ({
  posts,
  currentUser,
  activeCategory,
  onCategoryChange,
  searchQuery,
  followedAuthorIds,
  onToggleFollow,
  onToggleLike,
  onToggleSave,
  onVotePoll,
  onAddComment,
  onDeletePost,
  isComposerOpen,
  composerPreset,
  onOpenComposer,
  onCloseComposer,
  onCreatePost,
  onShowToast,
}) => {
  const [feedTab, setFeedTab] = React.useState<ForumFeedTab>('home');
  const [sortTab, setSortTab] = React.useState<ForumSortTab>('popular');
  const [activeTag, setActiveTag] = React.useState<string | null>(null);
  const [expandedComments, setExpandedComments] = React.useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = React.useState<Record<string, string>>({});
  const [openMenuPostId, setOpenMenuPostId] = React.useState<string | null>(null);

  // Composer modal state
  const [newCategory, setNewCategory] = React.useState<Exclude<ForumCategoryId, 'all'>>('cooking');
  const [newTitle, setNewTitle] = React.useState('');
  const [newBody, setNewBody] = React.useState('');
  const [isAnonymous, setIsAnonymous] = React.useState(false);
  const [includePhoto, setIncludePhoto] = React.useState(false);
  const [selectedPhoto, setSelectedPhoto] = React.useState(IMAGES.chickenCurry);
  const [includePoll, setIncludePoll] = React.useState(false);
  const [pollOpt1, setPollOpt1] = React.useState('');
  const [pollOpt2, setPollOpt2] = React.useState('');
  const [formError, setFormError] = React.useState('');

  React.useEffect(() => {
    if (isComposerOpen) {
      setFormError('');
      setIsAnonymous(composerPreset === 'anonymous');
      setIncludePhoto(composerPreset === 'photo');
      setIncludePoll(composerPreset === 'poll');
    }
  }, [isComposerOpen, composerPreset]);

  const filteredPosts = React.useMemo(() => {
    let list = [...posts];

    if (feedTab === 'following') {
      list = list.filter((p) => followedAuthorIds.includes(p.authorId));
    } else if (feedTab === 'saved') {
      list = list.filter((p) => p.savedByMe);
    } else if (feedTab === 'my-discussions') {
      list = list.filter((p) => p.authorId === currentUser.id);
    } else if (feedTab === 'my-feed') {
      list = list.filter(
        (p) =>
          followedAuthorIds.includes(p.authorId) ||
          p.authorId === currentUser.id ||
          p.category === 'cooking' ||
          p.category === 'household'
      );
    }

    if (activeCategory !== 'all') {
      list = list.filter((p) => p.category === activeCategory);
    }

    if (activeTag) {
      list = list.filter((p) => p.tags.includes(activeTag));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.body.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          p.categoryLabel.toLowerCase().includes(q)
      );
    }

    if (sortTab === 'popular') {
      list.sort((a, b) => b.likes - a.likes);
    } else if (sortTab === 'latest') {
      list.sort((a, b) => a.minutesAgo - b.minutesAgo);
    } else if (sortTab === 'unanswered') {
      list = list.filter((p) => p.comments.length === 0);
    }

    return list;
  }, [posts, feedTab, activeCategory, activeTag, searchQuery, sortTab, followedAuthorIds, currentUser.id]);

  const handlePublish = () => {
    if (!newTitle.trim() || !newBody.trim()) {
      setFormError('ခေါင်းစဉ်နှင့် အကြောင်းအရာကို ဖြည့်စွက်ပေးပါ။');
      return;
    }

    const validPollOpts = includePoll
      ? [pollOpt1.trim(), pollOpt2.trim()].filter(Boolean)
      : undefined;

    if (includePoll && (!validPollOpts || validPollOpts.length < 2)) {
      setFormError('မဲခွဲမေးခွန်းအတွက် ရွေးချယ်စရာ အနည်းဆုံး ၂ ခု ထည့်သွင်းပေးပါ။');
      return;
    }

    onCreatePost({
      category: newCategory,
      title: newTitle.trim(),
      body: newBody.trim(),
      isAnonymous,
      image: includePhoto ? selectedPhoto : undefined,
      pollOptions: validPollOpts,
    });

    setNewTitle('');
    setNewBody('');
    setIsAnonymous(false);
    setIncludePhoto(false);
    setIncludePoll(false);
    setPollOpt1('');
    setPollOpt2('');
    onCloseComposer();
    onShowToast('ဆွေးနွေးမှုအသစ်ကို အောင်မြင်စွာ တင်ပြီးပါပြီ။');
  };

  const getCategoryBadgeClass = (catId: ForumCategoryId) =>
    CATEGORIES.find((c) => c.id === catId)?.badgeClass ??
    'bg-light-surface-container text-light-on-surface';

  return (
    <div className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start pb-24 md:pb-gutter-2xl">
      {/* Left Sidebar (Navigation & Categories) */}
      <aside className="hidden lg:flex lg:col-span-3 flex-col gap-gutter-xl sticky top-20">
        <nav
          aria-label="Community feeds"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs"
        >
          {FEED_TABS.map((tab) => {
            const active = feedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFeedTab(tab.id)}
                className={`flex items-center gap-gutter-md px-gutter-md py-gutter-sm rounded-sm font-label text-label-lg text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-light-primary-container text-light-on-primary-container'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-on-surface">ကဏ္ဍများ (Categories)</h2>
          <div className="flex flex-col gap-gutter-xs">
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onCategoryChange(cat.id)}
                  className={`flex items-center justify-between px-gutter-md py-gutter-sm rounded-sm font-label text-label-md text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-light-surface-container text-light-on-surface'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container'
                  }`}
                >
                  <span className="inline-flex items-center gap-gutter-sm">
                    <span
                      className={`material-symbols-outlined text-body-lg ${cat.iconClass}`}
                      aria-hidden="true"
                    >
                      {cat.icon}
                    </span>
                    <span>{cat.label}</span>
                  </span>
                  {cat.id === 'all' && (
                    <span className="text-label-md text-light-on-surface-variant tabular-nums">
                      {toMyanmarDigits(4250 + posts.length - 4)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Center Main Discussion Feed */}
      <main className="lg:col-span-6 flex flex-col gap-gutter-lg">
        {/* Mobile Category Strip */}
        <div className="flex lg:hidden items-center gap-gutter-sm overflow-x-auto pb-gutter-xs">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onCategoryChange(cat.id)}
              className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md whitespace-nowrap shrink-0 border cursor-pointer ${
                activeCategory === cat.id
                  ? 'bg-light-primary-container text-light-on-primary-container border-light-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Quick Post Composer Trigger Card */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <Avatar avatarKey={currentUser.avatarKey} alt={currentUser.name} className="w-10 h-10" />
            <button
              type="button"
              onClick={() => onOpenComposer('default')}
              className="flex-1 text-left px-gutter-lg py-gutter-sm rounded-full bg-light-surface-container border border-light-outline-variant text-body-md text-light-on-surface-variant hover:bg-light-surface-container-high transition-colors cursor-pointer"
            >
              ဒီနေ့ ဘာတွေ မျှဝေချင်ပါသလဲ၊ မေးမြန်းချင်ပါသလဲ...
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <div className="flex items-center gap-gutter-md">
              <button
                type="button"
                onClick={() => onOpenComposer('photo')}
                className="inline-flex items-center gap-gutter-xs text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
              >
                <span
                  className="material-symbols-outlined text-title-md text-light-secondary"
                  aria-hidden="true"
                >
                  image
                </span>
                <span>ဓာတ်ပုံ</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenComposer('poll')}
                className="inline-flex items-center gap-gutter-xs text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
              >
                <span
                  className="material-symbols-outlined text-title-md text-light-primary"
                  aria-hidden="true"
                >
                  poll
                </span>
                <span>မဲခွဲမေးခွန်း</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenComposer('anonymous')}
                className="inline-flex items-center gap-gutter-xs text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
              >
                <span
                  className="material-symbols-outlined text-title-md text-information"
                  aria-hidden="true"
                >
                  visibility_off
                </span>
                <span>အမည်မဖော်ဘဲမေးရန်</span>
              </button>
            </div>
          </div>
        </div>

        {/* Active Tag Filter Banner */}
        {activeTag && (
          <div className="flex items-center justify-between px-gutter-lg py-gutter-sm rounded-sm bg-light-secondary-container text-light-on-secondary-container">
            <span className="font-label text-label-md">
              ခေါင်းစဉ်ဖြင့် စစ်ထုတ်ထားသည်: <strong>{activeTag}</strong>
            </span>
            <button
              type="button"
              onClick={() => setActiveTag(null)}
              className="font-label text-label-md underline cursor-pointer"
            >
              အားလုံးပြန်ပြမယ်
            </button>
          </div>
        )}

        {/* Horizontal Sort Tabs */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-gutter-lg pt-gutter-md">
          <div role="tablist" aria-label="Sort discussions" className="flex items-center gap-gutter-xl overflow-x-auto">
            {[
              { id: 'popular' as const, label: 'လူကြိုက်များသော' },
              { id: 'latest' as const, label: 'နောက်ဆုံးတင်ထားသော' },
              { id: 'unanswered' as const, label: 'မဖြေရသေးသော မေးခွန်းများ' },
            ].map((tab) => {
              const selected = sortTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSortTab(tab.id)}
                  className={`pb-gutter-md border-b-2 font-label text-label-lg whitespace-nowrap transition-colors cursor-pointer ${
                    selected
                      ? 'border-light-primary text-light-primary'
                      : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Empty State */}
        {filteredPosts.length === 0 && (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-2xl flex flex-col items-center text-center gap-gutter-md">
            <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant">
              forum
            </span>
            <h3 className="font-title text-title-lg text-light-on-surface">
              ရွေးချယ်ထားသော ကဏ္ဍတွင် ဆွေးနွေးမှု မရှိသေးပါ
            </h3>
            <p className="text-body-md text-light-on-surface-variant">
              စစ်ထုတ်မှုများကို ပြန်လည်ဖယ်ရှားကြည့်ပါ သို့မဟုတ် ဆွေးနွေးမှုအသစ် စတင်လိုက်ပါ။
            </p>
            <div className="flex items-center gap-gutter-md">
              <button
                type="button"
                onClick={() => {
                  setFeedTab('home');
                  setSortTab('popular');
                  onCategoryChange('all');
                  setActiveTag(null);
                }}
                className="px-gutter-lg py-gutter-sm rounded-sm border border-light-outline-variant text-light-on-surface font-label text-label-md cursor-pointer"
              >
                အားလုံးပြန်ကြည့်မယ်
              </button>
              <button
                type="button"
                onClick={() => onOpenComposer('default')}
                className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
              >
                ပို့စ်အသစ်တင်မယ်
              </button>
            </div>
          </div>
        )}

        {/* Discussion Cards */}
        {filteredPosts.map((post) => {
          const commentsOpen = Boolean(expandedComments[post.id]);
          const commentDraft = commentDrafts[post.id] ?? '';

          return (
            <article
              key={post.id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md"
            >
              <header className="flex items-start justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md">
                  <Avatar
                    avatarKey={post.isAnonymous ? 'anon' : post.avatarKey}
                    alt={post.authorName}
                    className="w-10 h-10"
                  />
                  <div className="flex flex-col">
                    <div className="flex items-center gap-gutter-xs flex-wrap">
                      <span className="font-label text-label-lg text-light-on-surface">
                        {post.authorName}
                      </span>
                      {post.isAnonymous ? (
                        <span className="px-gutter-sm py-gutter-xs rounded-full bg-info-container text-on-info-container text-label-md">
                          Anonymous
                        </span>
                      ) : (
                        <span className="text-label-md text-light-on-surface-variant">
                          {post.authorHandle}
                        </span>
                      )}
                    </div>
                    <span className="text-label-md text-light-on-surface-variant">
                      {post.timeLabel}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-gutter-xs relative">
                  <span
                    className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md whitespace-nowrap ${getCategoryBadgeClass(
                      post.category
                    )}`}
                  >
                    {post.categoryLabel}
                  </span>
                  <button
                    type="button"
                    aria-label="More options"
                    onClick={() =>
                      setOpenMenuPostId((prev) => (prev === post.id ? null : post.id))
                    }
                    className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      more_horiz
                    </span>
                  </button>
                  {openMenuPostId === post.id && (
                    <div className="absolute right-0 top-9 z-20 w-44 bg-light-surface-container-lowest border border-light-outline-variant rounded-sm shadow-md py-1 flex flex-col">
                      <button
                        type="button"
                        onClick={() => {
                          onToggleSave(post.id);
                          setOpenMenuPostId(null);
                        }}
                        className="px-gutter-md py-gutter-sm text-left text-label-md text-light-on-surface hover:bg-light-surface-container cursor-pointer"
                      >
                        {post.savedByMe ? 'သိမ်းဆည်းမှုမှ ဖယ်ရှားမည်' : 'ပို့စ်ကို သိမ်းဆည်းမည်'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onShowToast('လင့်ခ်ကို ကူးယူပြီးပါပြီ။');
                          setOpenMenuPostId(null);
                        }}
                        className="px-gutter-md py-gutter-sm text-left text-label-md text-light-on-surface hover:bg-light-surface-container cursor-pointer"
                      >
                        လင့်ခ်ကူးယူမည်
                      </button>
                      {post.authorId === currentUser.id && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeletePost(post.id);
                            setOpenMenuPostId(null);
                          }}
                          className="px-gutter-md py-gutter-sm text-left text-label-md text-error hover:bg-error-container cursor-pointer"
                        >
                          ပို့စ်ကို ဖျက်မည်
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </header>

              <div className="flex flex-col gap-gutter-sm">
                <h3 className="font-title text-title-lg text-light-on-surface">{post.title}</h3>
                <p className="text-body-md text-light-on-surface">{post.body}</p>

                {post.image && (
                  <div className="rounded-sm overflow-hidden border border-light-outline-variant mt-gutter-xs">
                    <ResilientImage
                      src={post.image}
                      alt={post.imageAlt ?? post.title}
                      className="w-full h-56 object-cover"
                      fallbackIcon="skillet"
                    />
                  </div>
                )}

                {/* Poll Options */}
                {post.poll && (
                  <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
                    {post.poll.options.map((opt) => {
                      const pct =
                        post.poll && post.poll.totalVotes > 0
                          ? Math.round((opt.votes / post.poll.totalVotes) * 100)
                          : 0;
                      const isVoted = post.poll?.votedOptionId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onVotePoll(post.id, opt.id)}
                          className={`relative overflow-hidden text-left px-gutter-lg py-gutter-md rounded-sm border flex items-center justify-between transition-colors cursor-pointer ${
                            isVoted
                              ? 'border-light-primary bg-light-primary-container'
                              : 'border-light-outline-variant bg-light-surface-container-low hover:border-light-primary'
                          }`}
                        >
                          <div
                            className="absolute inset-y-0 left-0 bg-light-primary/10 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                          <span className="relative z-10 font-label text-label-md text-light-on-surface">
                            {opt.label}
                          </span>
                          <span
                            className={`relative z-10 font-label text-label-md tabular-nums ${
                              isVoted ? 'text-light-primary' : 'text-light-on-surface-variant'
                            }`}
                          >
                            {toMyanmarDigits(pct)}%
                          </span>
                        </button>
                      );
                    })}
                    <span className="text-label-md text-light-on-surface-variant tabular-nums">
                      မဲပေးသူ စုစုပေါင်း {toMyanmarDigits(post.poll.totalVotes)} ဦး
                    </span>
                  </div>
                )}
              </div>

              <footer className="flex items-center justify-between pt-gutter-md border-t border-light-outline-variant">
                <div className="flex items-center gap-gutter-lg">
                  <button
                    type="button"
                    onClick={() => onToggleLike(post.id)}
                    className={`inline-flex items-center gap-gutter-xs text-label-md transition-colors cursor-pointer ${
                      post.likedByMe
                        ? 'text-light-primary'
                        : 'text-light-on-surface-variant hover:text-light-primary'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-title-md ${
                        post.likedByMe ? 'material-symbols-filled' : ''
                      }`}
                      aria-hidden="true"
                    >
                      favorite
                    </span>
                    <span className="tabular-nums">{toMyanmarDigits(post.likes)}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                    }
                    className="inline-flex items-center gap-gutter-xs text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      chat_bubble
                    </span>
                    <span className="tabular-nums">
                      {toMyanmarDigits(post.comments.length)} မှတ်ချက်
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-gutter-md">
                  <button
                    type="button"
                    aria-label="Save post"
                    onClick={() => onToggleSave(post.id)}
                    className={`cursor-pointer transition-colors ${
                      post.savedByMe
                        ? 'text-light-primary'
                        : 'text-light-on-surface-variant hover:text-light-primary'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-title-md ${
                        post.savedByMe ? 'material-symbols-filled' : ''
                      }`}
                      aria-hidden="true"
                    >
                      bookmark
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Share post"
                    onClick={() => onShowToast('ဆွေးနွေးမှုလင့်ခ်ကို ကူးယူပြီးပါပြီ။')}
                    className="text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      share
                    </span>
                  </button>
                </div>
              </footer>

              {/* Expandable Comments Section */}
              {commentsOpen && (
                <div className="pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-md">
                  {post.comments.length === 0 ? (
                    <p className="text-body-md text-light-on-surface-variant">
                      ပထမဆုံး မှတ်ချက်ပေးသူ ဖြစ်လိုက်ပါ။
                    </p>
                  ) : (
                    <div className="flex flex-col gap-gutter-sm">
                      {post.comments.map((c) => (
                        <div
                          key={c.id}
                          className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-start gap-gutter-sm"
                        >
                          <Avatar avatarKey={c.avatarKey} alt={c.authorName} className="w-8 h-8" />
                          <div className="flex flex-col gap-gutter-xs flex-1">
                            <div className="flex items-center justify-between gap-gutter-sm">
                              <span className="font-label text-label-md text-light-on-surface">
                                {c.authorName}
                              </span>
                              <span className="text-label-sm text-light-on-surface-variant">
                                {c.timeLabel}
                              </span>
                            </div>
                            <p className="text-body-md text-light-on-surface">{c.text}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!commentDraft.trim()) return;
                      onAddComment(post.id, commentDraft.trim());
                      setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
                    }}
                    className="flex items-center gap-gutter-sm"
                  >
                    <input
                      type="text"
                      value={commentDraft}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      placeholder="မှတ်ချက် ရေးသားပါ..."
                      className="flex-1 px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 cursor-pointer shrink-0"
                    >
                      ပေးပို့မယ်
                    </button>
                  </form>
                </div>
              )}
            </article>
          );
        })}
      </main>

      {/* Right Sidebar (Trending, Featured Members, Guidelines) */}
      <aside className="hidden lg:flex lg:col-span-3 flex-col gap-gutter-xl sticky top-20">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-on-surface">
            ရေပန်းစားနေသော ခေါင်းစဉ်များ
          </h2>
          <div className="flex flex-wrap gap-gutter-sm">
            {TRENDING_TAGS.map((tag) => {
              const selected = activeTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag((prev) => (prev === tag ? null : tag))}
                  className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md transition-colors cursor-pointer ${
                    selected
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-on-surface">
            တက်ကြွသော အဖွဲ့ဝင်များ
          </h2>
          <div className="flex flex-col gap-gutter-md">
            {ACTIVE_MEMBERS.map((member) => {
              const isFollowing = followedAuthorIds.includes(member.id);
              return (
                <div key={member.id} className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <Avatar avatarKey={member.avatarKey} alt={member.name} className="w-9 h-9" />
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-label-md text-light-on-surface truncate">
                        {member.name}
                      </span>
                      <span className="text-label-md text-light-on-surface-variant truncate">
                        {member.subtitle}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFollow(member.id)}
                    className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-md shrink-0 transition-colors cursor-pointer ${
                      isFollowing
                        ? 'bg-light-secondary text-light-on-secondary'
                        : 'bg-light-primary-container text-light-on-primary-container hover:opacity-90'
                    }`}
                  >
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-light-secondary-container border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm text-light-on-secondary-container">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              verified_user
            </span>
            <h2 className="font-title text-title-md">အသိုင်းအဝိုင်း စည်းမျဉ်းများ</h2>
          </div>
          <p className="text-body-md text-light-on-secondary-container">
            တစ်ဦးကိုတစ်ဦး လေးစားစွာ ဆွေးနွေးပါ။ ကိုယ်ရေးကိုယ်တာ အချက်အလက်များကို ကာကွယ်ပါ။
          </p>
        </div>
      </aside>

      {/* Post Composer Modal */}
      {isComposerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="composer-modal-title"
          className="fixed inset-0 z-50 bg-soft-brown/50 flex items-center justify-center p-gutter-lg"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-xl w-full p-gutter-xl flex flex-col gap-gutter-lg shadow-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
              <h2 id="composer-modal-title" className="font-headline text-headline-sm text-light-on-surface">
                ဆွေးနွေးမှုအသစ် တင်မယ်
              </h2>
              <button
                type="button"
                onClick={onCloseComposer}
                aria-label="Close"
                className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">ကဏ္ဍရွေးချယ်ပါ</span>
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as Exclude<ForumCategoryId, 'all'>)
                  }
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface"
                >
                  <option value="cooking">Cooking &amp; Food</option>
                  <option value="parenting">Parenting &amp; Children</option>
                  <option value="household">Household Management</option>
                  <option value="finance">Family Finance</option>
                  <option value="wellness">Women's Wellness</option>
                  <option value="business">Home Business</option>
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">ခေါင်းစဉ်</span>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="ဆွေးနွေးလိုသည့် ခေါင်းစဉ်..."
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">အကြောင်းအရာ</span>
                <textarea
                  rows={4}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder="သင့်အတွေ့အကြုံ သို့မဟုတ် မေးခွန်းကို ရေးသားပါ..."
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface"
                />
              </label>

              <div className="flex flex-wrap gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setIncludePhoto((v) => !v)}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm border font-label text-label-md cursor-pointer ${
                    includePhoto
                      ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md">image</span>
                  ဓာတ်ပုံထည့်မည်
                </button>
                <button
                  type="button"
                  onClick={() => setIncludePoll((v) => !v)}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm border font-label text-label-md cursor-pointer ${
                    includePoll
                      ? 'bg-light-primary-container text-light-on-primary-container border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md">poll</span>
                  မဲခွဲမေးခွန်းထည့်မည်
                </button>
              </div>

              {includePhoto && (
                <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-md text-light-on-surface">
                    ဓာတ်ပုံရွေးချယ်ပါ
                  </span>
                  <div className="grid grid-cols-3 gap-gutter-sm">
                    {[
                      { src: IMAGES.chickenCurry, label: 'ဟင်းလျာ' },
                      { src: IMAGES.fatherDaughter, label: 'မီးဖိုချောင်' },
                      { src: IMAGES.heroFamily, label: 'မိသားစု' },
                    ].map((opt) => (
                      <button
                        key={opt.src}
                        type="button"
                        onClick={() => setSelectedPhoto(opt.src)}
                        className={`rounded-sm overflow-hidden border-2 cursor-pointer ${
                          selectedPhoto === opt.src
                            ? 'border-light-primary'
                            : 'border-light-outline-variant'
                        }`}
                      >
                        <img
                          src={opt.src}
                          alt={opt.label}
                          className="w-full h-16 object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {includePoll && (
                <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-md text-light-on-surface">
                    မဲပေးရန် ရွေးချယ်စရာများ
                  </span>
                  <input
                    type="text"
                    value={pollOpt1}
                    onChange={(e) => setPollOpt1(e.target.value)}
                    placeholder="ရွေးချယ်စရာ ၁"
                    className="w-full px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-body-md"
                  />
                  <input
                    type="text"
                    value={pollOpt2}
                    onChange={(e) => setPollOpt2(e.target.value)}
                    placeholder="ရွေးချယ်စရာ ၂"
                    className="w-full px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-body-md"
                  />
                </div>
              )}

              <label className="flex items-center justify-between p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant cursor-pointer">
                <span className="font-label text-label-md text-light-on-surface">
                  အမည်မဖော်ဘဲ တင်မည် (Anonymous)
                </span>
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="rounded-sm text-light-primary focus:ring-light-primary"
                />
              </label>

              {formError && (
                <p className="text-label-md text-error bg-error-container px-gutter-md py-gutter-sm rounded-sm">
                  {formError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-gutter-md pt-gutter-md border-t border-light-outline-variant">
              <button
                type="button"
                onClick={onCloseComposer}
                className="px-gutter-lg py-gutter-sm rounded-sm border border-light-outline-variant text-light-on-surface font-label text-label-lg cursor-pointer"
              >
                ပယ်ဖျက်မယ်
              </button>
              <button
                type="button"
                onClick={handlePublish}
                className="px-gutter-xl py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer"
              >
                တင်မယ် (Publish)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
