import React from 'react';
import { IMAGES } from '../data/images';
import {
  CATEGORY_LABELS,
  TRANSLATIONS,
  formatDigits,
  localizeTimeLabel,
  type Language,
} from '../i18n/translations';
import type {
  FamilyMember,
  ForumCategoryId,
  ForumFeedTab,
  ForumPost,
  ForumSortTab,
} from '../types';
import { Avatar, ResilientImage } from './Avatar';

interface CommunityViewProps {
  language: Language;
  posts: ForumPost[];
  members: FamilyMember[];
  currentUser: FamilyMember | null;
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
    tags?: string[];
    pollOptions?: string[];
  }) => Promise<boolean> | boolean;
  onOpenProfile: () => void;
  onShowToast: (msg: string) => void;
}

const CATEGORIES_META: {
  id: ForumCategoryId;
  icon: string;
  iconClass: string;
  badgeClass: string;
}[] = [
  {
    id: 'all',
    icon: 'apps',
    iconClass: 'text-light-primary',
    badgeClass: 'bg-light-surface-container text-light-on-surface',
  },
  {
    id: 'cooking',
    icon: 'skillet',
    iconClass: 'text-light-primary',
    badgeClass: 'bg-light-primary-container text-light-on-primary-container',
  },
  {
    id: 'parenting',
    icon: 'child_care',
    iconClass: 'text-light-secondary',
    badgeClass: 'bg-light-secondary-container text-light-on-secondary-container',
  },
  {
    id: 'household',
    icon: 'home_work',
    iconClass: 'text-light-primary',
    badgeClass: 'bg-light-secondary-container text-light-on-secondary-container',
  },
  {
    id: 'finance',
    icon: 'savings',
    iconClass: 'text-warning',
    badgeClass: 'bg-light-surface-container text-light-on-surface',
  },
  {
    id: 'wellness',
    icon: 'spa',
    iconClass: 'text-success',
    badgeClass: 'bg-success-container text-on-success-container',
  },
  {
    id: 'business',
    icon: 'storefront',
    iconClass: 'text-information',
    badgeClass: 'bg-info-container text-on-info-container',
  },
];

function isValidHttpsOrAssetUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const CommunityView: React.FC<CommunityViewProps> = ({
  language,
  posts,
  members,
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
  onOpenProfile,
  onShowToast,
}) => {
  const t = TRANSLATIONS[language];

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
  const [newTagsInput, setNewTagsInput] = React.useState('');
  const [isAnonymous, setIsAnonymous] = React.useState(false);
  const [includePhoto, setIncludePhoto] = React.useState(false);
  const [selectedPhoto, setSelectedPhoto] = React.useState<string>(IMAGES.chickenCurry);
  const [customPhotoUrl, setCustomPhotoUrl] = React.useState('');
  const [includePoll, setIncludePoll] = React.useState(false);
  const [pollOpt1, setPollOpt1] = React.useState('');
  const [pollOpt2, setPollOpt2] = React.useState('');
  const [formError, setFormError] = React.useState('');
  const [publishing, setPublishing] = React.useState(false);

  React.useEffect(() => {
    if (isComposerOpen) {
      setFormError('');
      setIsAnonymous(composerPreset === 'anonymous');
      setIncludePhoto(composerPreset === 'photo');
      setIncludePoll(composerPreset === 'poll');
    }
  }, [isComposerOpen, composerPreset]);

  React.useEffect(() => {
    if (!openMenuPostId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuPostId(null);
    };
    const handleClick = () => setOpenMenuPostId(null);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('click', handleClick);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('click', handleClick);
    };
  }, [openMenuPostId]);

  const feedTabs: { id: ForumFeedTab; icon: string; label: string }[] = [
    { id: 'home', icon: 'home', label: t.feedHome },
    { id: 'my-feed', icon: 'dynamic_feed', label: t.feedMyFeed },
    { id: 'following', icon: 'group', label: t.feedFollowing },
    { id: 'saved', icon: 'bookmark', label: t.feedSaved },
    { id: 'my-discussions', icon: 'forum', label: t.feedMyDiscussions },
  ];

  const getCategoryLabel = (id: ForumCategoryId) =>
    id === 'all' ? t.allLabel : CATEGORY_LABELS[id][language];

  const trendingTags = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of posts) {
      for (const tag of post.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag]) => tag);
  }, [posts]);

  const activeMembers = React.useMemo(() => {
    return members.filter((m) => m.id !== currentUser?.id);
  }, [members, currentUser]);

  const filteredPosts = React.useMemo(() => {
    let list = [...posts];

    if (feedTab === 'following') {
      list = list.filter((p) => followedAuthorIds.includes(p.authorId));
    } else if (feedTab === 'saved') {
      list = list.filter((p) => p.savedByMe);
    } else if (feedTab === 'my-discussions') {
      list = currentUser ? list.filter((p) => p.authorId === currentUser.id) : [];
    } else if (feedTab === 'my-feed') {
      list = list.filter(
        (p) =>
          followedAuthorIds.includes(p.authorId) ||
          (currentUser && p.authorId === currentUser.id) ||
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
          p.categoryLabel.toLowerCase().includes(q) ||
          p.tags.some((tag) => tag.toLowerCase().includes(q))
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
  }, [posts, feedTab, activeCategory, activeTag, searchQuery, sortTab, followedAuthorIds, currentUser]);

  const handleCopyPostLink = (postId: string) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#${postId}`;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    onShowToast(
      language === 'my' ? 'ဆွေးနွေးမှုလင့်ခ်ကို ကူးယူပြီးပါပြီ။' : 'Discussion link copied to clipboard.'
    );
  };

  const handlePublish = async () => {
    if (!currentUser && !isAnonymous) {
      setFormError(
        language === 'my'
          ? 'မိသားစုအကောင့်တစ်ခု ရွေးချယ်ပါ သို့မဟုတ် "အမည်မဖော်ဘဲ တင်မည်" ကို ရွေးပါ။'
          : 'Select a family profile or enable "Post Anonymously".'
      );
      return;
    }

    if (!newTitle.trim() || !newBody.trim()) {
      setFormError(
        language === 'my'
          ? 'ခေါင်းစဉ်နှင့် အကြောင်းအရာကို ဖြည့်စွက်ပေးပါ။'
          : 'Please enter both a discussion title and details.'
      );
      return;
    }

    let finalPhoto: string | undefined;
    if (includePhoto) {
      const trimmedUrl = customPhotoUrl.trim();
      if (trimmedUrl) {
        if (!isValidHttpsOrAssetUrl(trimmedUrl)) {
          setFormError(
            language === 'my'
              ? 'ဓာတ်ပုံ URL သည် https:// ဖြင့် စတင်ရပါမည်။'
              : 'Custom image URL must start with https://'
          );
          return;
        }
        finalPhoto = trimmedUrl;
      } else {
        finalPhoto = selectedPhoto;
      }
    }

    const validPollOpts = includePoll
      ? [pollOpt1.trim(), pollOpt2.trim()].filter(Boolean)
      : undefined;

    if (includePoll && (!validPollOpts || validPollOpts.length < 2)) {
      setFormError(
        language === 'my'
          ? 'မဲခွဲမေးခွန်းအတွက် ရွေးချယ်စရာ အနည်းဆုံး ၂ ခု ထည့်သွင်းပေးပါ။'
          : 'Please provide at least 2 poll options.'
      );
      return;
    }

    const parsedTags = newTagsInput
      .split(/[\s,]+/)
      .map((tag) => tag.trim())
      .filter(Boolean)
      .map((tag) => (tag.startsWith('#') ? tag : `#${tag}`))
      .slice(0, 6);

    setPublishing(true);
    const ok = await onCreatePost({
      category: newCategory,
      title: newTitle.trim(),
      body: newBody.trim(),
      isAnonymous,
      image: finalPhoto,
      tags: parsedTags,
      pollOptions: validPollOpts,
    });
    setPublishing(false);

    if (ok) {
      setNewTitle('');
      setNewBody('');
      setNewTagsInput('');
      setCustomPhotoUrl('');
      setIsAnonymous(false);
      setIncludePhoto(false);
      setIncludePoll(false);
      setPollOpt1('');
      setPollOpt2('');
      onCloseComposer();
    }
  };

  const getCategoryBadgeClass = (catId: ForumCategoryId) =>
    CATEGORIES_META.find((c) => c.id === catId)?.badgeClass ??
    'bg-light-surface-container text-light-on-surface';

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-page-margin py-5 sm:py-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-gutter-xl items-start pb-24 md:pb-gutter-2xl">
      {/* Left Sidebar (Navigation & Categories) */}
      <aside className="hidden lg:flex lg:col-span-3 flex-col gap-gutter-xl sticky top-20">
        <nav
          aria-label="Community feeds"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs"
        >
          {feedTabs.map((tab) => {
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
          <h2 className="font-title text-title-md text-light-on-surface">{t.categoriesHeading}</h2>
          <div className="flex flex-col gap-gutter-xs">
            {CATEGORIES_META.map((cat) => {
              const active = activeCategory === cat.id;
              const catCount =
                cat.id === 'all'
                  ? posts.length
                  : posts.filter((p) => p.category === cat.id).length;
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
                    <span>{getCategoryLabel(cat.id)}</span>
                  </span>
                  <span className="text-label-md text-light-on-surface-variant tabular-nums">
                    {formatDigits(catCount, language)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Center Main Discussion Feed */}
      <main className="lg:col-span-6 flex flex-col gap-gutter-lg">
        {/* Mobile Feed Tabs Strip */}
        <div className="flex lg:hidden items-center gap-gutter-sm overflow-x-auto pb-gutter-xs">
          {feedTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFeedTab(tab.id)}
              className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-md whitespace-nowrap shrink-0 border cursor-pointer ${
                feedTab === tab.id
                  ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Mobile Category Strip */}
        <div className="flex lg:hidden items-center gap-gutter-sm overflow-x-auto pb-gutter-xs">
          {CATEGORIES_META.map((cat) => (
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
              {getCategoryLabel(cat.id)}
            </button>
          ))}
        </div>

        {/* Mobile/Tablet Trending Tags & Active Members Strip */}
        {(trendingTags.length > 0 || activeMembers.length > 0) && (
          <div className="lg:hidden flex flex-col gap-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-3.5">
            {trendingTags.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <span className="text-label-sm font-label text-light-on-surface-variant shrink-0 mr-1">
                  {t.trendingTagsTitle}:
                </span>
                {trendingTags.map((tag) => {
                  const selected = activeTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setActiveTag((prev) => (prev === tag ? null : tag))}
                      className={`px-2.5 py-1 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container text-light-on-surface'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            )}
            {activeMembers.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pt-1 border-t border-light-outline-variant/60">
                <span className="text-label-sm font-label text-light-on-surface-variant shrink-0">
                  {t.activeMembersTitle}:
                </span>
                {activeMembers.map((member) => {
                  const isFollowing = followedAuthorIds.includes(member.id);
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => onToggleFollow(member.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-label-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        isFollowing
                          ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                          : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant'
                      }`}
                    >
                      <Avatar avatarKey={member.avatarKey} alt={member.name} className="w-5 h-5" />
                      <span className="max-w-24 truncate">{member.name}</span>
                      <span className="opacity-80">
                        {isFollowing ? `· ${t.following}` : `+ ${t.follow}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Quick Post Composer Trigger Card */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 sm:p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <Avatar
              avatarKey={currentUser?.avatarKey ?? 'anon'}
              alt={currentUser?.name ?? 'Guest'}
              className="w-10 h-10"
            />
            <button
              type="button"
              onClick={() => onOpenComposer('default')}
              className="flex-1 text-left px-gutter-lg py-gutter-sm rounded-full bg-light-surface-container border border-light-outline-variant text-body-md text-light-on-surface-variant hover:bg-light-surface-container-high transition-colors cursor-pointer"
            >
              {t.composerTriggerPlaceholder}
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <div className="flex flex-wrap items-center gap-gutter-md">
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
                <span>{t.photoBtn}</span>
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
                <span>{t.pollBtn}</span>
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
                <span>{t.anonBtn}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Active Tag Filter Banner */}
        {activeTag && (
          <div className="flex items-center justify-between px-gutter-lg py-gutter-sm rounded-sm bg-light-secondary-container text-light-on-secondary-container">
            <span className="font-label text-label-md">
              {t.filteredByTag} <strong>{activeTag}</strong>
            </span>
            <button
              type="button"
              onClick={() => setActiveTag(null)}
              className="font-label text-label-md underline cursor-pointer"
            >
              {t.showAllBtn}
            </button>
          </div>
        )}

        {/* Horizontal Sort Tabs */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-gutter-lg pt-gutter-md">
          <div
            role="tablist"
            aria-label="Sort discussions"
            className="flex items-center gap-gutter-xl overflow-x-auto"
          >
            {[
              { id: 'popular' as const, label: t.sortPopular },
              { id: 'latest' as const, label: t.sortLatest },
              { id: 'unanswered' as const, label: t.sortUnanswered },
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
            <h3 className="font-title text-title-lg text-light-on-surface">{t.emptyPostsTitle}</h3>
            <p className="text-body-md text-light-on-surface-variant">{t.emptyPostsDesc}</p>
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
                {t.resetFiltersBtn}
              </button>
              <button
                type="button"
                onClick={() => onOpenComposer('default')}
                className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
              >
                {t.createFirstPost}
              </button>
            </div>
          </div>
        )}

        {/* Discussion Cards */}
        {filteredPosts.map((post) => {
          const commentsOpen = Boolean(expandedComments[post.id]);
          const commentDraft = commentDrafts[post.id] ?? '';
          const canFollowAuthor =
            !post.isAnonymous &&
            post.authorId !== 'anon' &&
            post.authorId !== currentUser?.id;
          const isFollowingAuthor = followedAuthorIds.includes(post.authorId);

          return (
            <article
              key={post.id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 sm:p-gutter-xl flex flex-col gap-gutter-md"
            >
              <header className="flex flex-wrap items-start justify-between gap-2 sm:gap-gutter-md">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Avatar
                    avatarKey={post.isAnonymous ? 'anon' : post.avatarKey}
                    alt={post.authorName}
                    className="w-10 h-10"
                  />
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-gutter-xs flex-wrap">
                      <span className="font-label text-label-lg text-light-on-surface truncate">
                        {post.authorName}
                      </span>
                      {post.isAnonymous ? (
                        <span className="px-gutter-sm py-gutter-xs rounded-full bg-info-container text-on-info-container text-label-sm">
                          Anonymous
                        </span>
                      ) : (
                        <span className="text-label-md text-light-on-surface-variant truncate">
                          {post.authorHandle}
                        </span>
                      )}
                    </div>
                    <span className="text-label-md text-light-on-surface-variant">
                      {localizeTimeLabel(post.timeLabel, language)}
                    </span>
                  </div>
                </div>

                <div
                  className="flex items-center gap-gutter-xs relative shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span
                    className={`px-3 py-1 rounded-full font-label text-label-sm sm:text-label-md whitespace-nowrap ${getCategoryBadgeClass(
                      post.category
                    )}`}
                  >
                    {CATEGORY_LABELS[post.category]?.[language] ?? post.categoryLabel}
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
                    <div className="absolute right-0 top-9 z-20 w-48 bg-light-surface-container-lowest border border-light-outline-variant rounded-sm shadow-md py-1 flex flex-col">
                      {canFollowAuthor && (
                        <button
                          type="button"
                          onClick={() => {
                            onToggleFollow(post.authorId);
                            setOpenMenuPostId(null);
                          }}
                          className="px-gutter-md py-gutter-sm text-left text-label-md text-light-on-surface hover:bg-light-surface-container cursor-pointer"
                        >
                          {isFollowingAuthor ? `${t.following} (${post.authorName})` : `${t.follow} ${post.authorName}`}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onToggleSave(post.id);
                          setOpenMenuPostId(null);
                        }}
                        className="px-gutter-md py-gutter-sm text-left text-label-md text-light-on-surface hover:bg-light-surface-container cursor-pointer"
                      >
                        {post.savedByMe ? t.unsavePost : t.savePost}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleCopyPostLink(post.id);
                          setOpenMenuPostId(null);
                        }}
                        className="px-gutter-md py-gutter-sm text-left text-label-md text-light-on-surface hover:bg-light-surface-container cursor-pointer"
                      >
                        {t.copyLink}
                      </button>
                      {currentUser && post.authorId === currentUser.id && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeletePost(post.id);
                            setOpenMenuPostId(null);
                          }}
                          className="px-gutter-md py-gutter-sm text-left text-label-md text-error hover:bg-error-container cursor-pointer"
                        >
                          {t.deletePost}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </header>

              <div className="flex flex-col gap-gutter-sm">
                <h3 className="font-title text-title-lg text-light-on-surface">{post.title}</h3>
                <p className="text-body-md text-light-on-surface">{post.body}</p>

                {post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-gutter-xs pt-gutter-xs">
                    {post.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setActiveTag(tag)}
                        className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-label-sm text-light-primary hover:underline cursor-pointer"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}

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
                            {formatDigits(pct, language)}%
                          </span>
                        </button>
                      );
                    })}
                    <span className="text-label-md text-light-on-surface-variant tabular-nums">
                      {t.totalVotesPrefix} {formatDigits(post.poll.totalVotes, language)}{' '}
                      {t.totalVotesSuffix}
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
                    <span className="tabular-nums">{formatDigits(post.likes, language)}</span>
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
                      {formatDigits(post.comments.length, language)} {t.commentsWord}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-gutter-md">
                  <button
                    type="button"
                    aria-label={post.savedByMe ? t.unsavePost : t.savePost}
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
                    aria-label={t.copyLink}
                    onClick={() => handleCopyPostLink(post.id)}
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
                    <p className="text-body-md text-light-on-surface-variant">{t.beFirstComment}</p>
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
                                {localizeTimeLabel(c.timeLabel, language)}
                              </span>
                            </div>
                            <p className="text-body-md text-light-on-surface">{c.text}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {!currentUser ? (
                    <button
                      type="button"
                      onClick={onOpenProfile}
                      className="self-start px-gutter-md py-gutter-xs rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-md cursor-pointer"
                    >
                      {t.commentNeedProfile}
                    </button>
                  ) : (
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
                        placeholder={t.commentPlaceholder}
                        className="min-w-0 flex-1 px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 cursor-pointer shrink-0"
                      >
                        {t.sendBtn}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </main>

      {/* Right Sidebar (Trending, Featured Members, Guidelines) */}
      <aside className="hidden lg:flex lg:col-span-3 flex-col gap-gutter-xl sticky top-20">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-on-surface">{t.trendingTagsTitle}</h2>
          {trendingTags.length === 0 ? (
            <p className="text-body-md text-light-on-surface-variant">{t.noTagsYet}</p>
          ) : (
            <div className="flex flex-wrap gap-gutter-sm">
              {trendingTags.map((tag) => {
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
          )}
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-on-surface">{t.activeMembersTitle}</h2>
          {activeMembers.length === 0 ? (
            <div className="flex flex-col gap-gutter-sm">
              <p className="text-body-md text-light-on-surface-variant">{t.noOtherMembersHint}</p>
              <button
                type="button"
                onClick={onOpenProfile}
                className="self-start px-gutter-md py-gutter-xs rounded-sm bg-light-primary-container text-light-on-primary-container font-label text-label-md cursor-pointer"
              >
                {t.addMemberBtn}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-md">
              {activeMembers.map((member) => {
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
                          {member.roleLabel}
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
                      {isFollowing ? t.following : t.follow}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-light-secondary-container border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm text-light-on-secondary-container">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              verified_user
            </span>
            <h2 className="font-title text-title-md">{t.guidelinesTitle}</h2>
          </div>
          <p className="text-body-md text-light-on-secondary-container">{t.guidelinesBody}</p>
        </div>
      </aside>

      {/* Post Composer Modal */}
      {isComposerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="composer-modal-title"
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-gutter-lg"
        >
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-xl w-full p-4 sm:p-gutter-xl flex flex-col gap-gutter-lg shadow-lg max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
              <h2
                id="composer-modal-title"
                className="font-headline text-headline-sm text-light-on-surface"
              >
                {t.composerModalTitle}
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

            {!currentUser && (
              <div className="p-gutter-md rounded-sm bg-warning-container text-on-warning-container flex items-center justify-between gap-gutter-sm">
                <span className="text-label-md">{t.composerNoUserAlert}</span>
                <button
                  type="button"
                  onClick={() => {
                    onCloseComposer();
                    onOpenProfile();
                  }}
                  className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest text-light-on-surface font-label text-label-md shrink-0 cursor-pointer"
                >
                  {t.addAccountBtn}
                </button>
              </div>
            )}

            <div className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  {t.selectCategory}
                </span>
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as Exclude<ForumCategoryId, 'all'>)
                  }
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface"
                >
                  {(
                    Object.keys(CATEGORY_LABELS) as Exclude<ForumCategoryId, 'all'>[]
                  ).map((key) => (
                    <option key={key} value={key}>
                      {CATEGORY_LABELS[key][language]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  {t.titleLabel}
                </span>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={t.titlePlaceholder}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  {t.bodyLabel}
                </span>
                <textarea
                  rows={4}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder={t.bodyPlaceholder}
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  {t.tagsLabel}
                </span>
                <input
                  type="text"
                  value={newTagsInput}
                  onChange={(e) => setNewTagsInput(e.target.value)}
                  placeholder={t.tagsPlaceholder}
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
                  {t.addPhotoToggle}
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
                  {t.addPollToggle}
                </button>
              </div>

              {includePhoto && (
                <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-md text-light-on-surface">
                    {t.choosePhotoLabel}
                  </span>
                  <div className="grid grid-cols-3 gap-gutter-sm">
                    {[
                      { src: IMAGES.chickenCurry, label: language === 'my' ? 'ဟင်းလျာ' : 'Curry' },
                      { src: IMAGES.fatherDaughter, label: language === 'my' ? 'မီးဖိုချောင်' : 'Kitchen' },
                      { src: IMAGES.heroFamily, label: language === 'my' ? 'မိသားစု' : 'Family' },
                    ].map((opt) => (
                      <button
                        key={opt.src}
                        type="button"
                        onClick={() => {
                          setSelectedPhoto(opt.src);
                          setCustomPhotoUrl('');
                        }}
                        className={`rounded-sm overflow-hidden border-2 cursor-pointer ${
                          selectedPhoto === opt.src && !customPhotoUrl.trim()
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
                  <label className="flex flex-col gap-gutter-xs pt-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {t.customImageUrlLabel}
                    </span>
                    <input
                      type="url"
                      value={customPhotoUrl}
                      onChange={(e) => setCustomPhotoUrl(e.target.value)}
                      placeholder="https://example.com/photo.jpg"
                      className="w-full px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-body-md"
                    />
                  </label>
                </div>
              )}

              {includePoll && (
                <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-md text-light-on-surface">
                    {t.pollOptionsLabel}
                  </span>
                  <input
                    type="text"
                    value={pollOpt1}
                    onChange={(e) => setPollOpt1(e.target.value)}
                    placeholder={t.pollOpt1Placeholder}
                    className="w-full px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-body-md"
                  />
                  <input
                    type="text"
                    value={pollOpt2}
                    onChange={(e) => setPollOpt2(e.target.value)}
                    placeholder={t.pollOpt2Placeholder}
                    className="w-full px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-body-md"
                  />
                </div>
              )}

              <label className="flex items-center justify-between p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant cursor-pointer">
                <span className="font-label text-label-md text-light-on-surface">
                  {t.postAnonymouslyToggle}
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
                {t.cancelBtn}
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublish()}
                className="px-gutter-xl py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {publishing ? t.savingBtn : t.publishBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
