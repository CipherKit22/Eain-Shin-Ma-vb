import React from 'react';
import { IMAGES } from '../data/images';
import {
  CATEGORY_LABELS,
  TRANSLATIONS,
  formatDigits,
  formatRelativeTime,
  type Language,
} from '../i18n/translations';
import type {
  AuthUser,
  FamilyMember,
  ForumCategoryId,
  ForumFeedTab,
  ForumPost,
  ForumSortTab,
  PostReportReason,
} from '../types';
import { Avatar, ResilientImage } from './Avatar';

interface CommunityViewProps {
  language: Language;
  posts: ForumPost[];
  authUser: AuthUser | null;
  currentUser: FamilyMember | null;
  activeCategory: ForumCategoryId;
  onCategoryChange: (cat: ForumCategoryId) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onUpdatePost: (
    postId: string,
    payload: {
      category: Exclude<ForumCategoryId, 'all'>;
      title: string;
      body: string;
      isAnonymous: boolean;
      image?: string;
      tags: string[];
    }
  ) => Promise<boolean> | boolean;
  onDeletePost: (postId: string) => void;
  onReportPost?: (
    postId: string,
    payload: { reason: PostReportReason; details?: string }
  ) => Promise<boolean> | boolean;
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
}[] = [
  { id: 'all', icon: 'apps', iconClass: 'text-[#265C52]' },
  { id: 'cooking', icon: 'skillet', iconClass: 'text-[#D96B83]' },
  { id: 'parenting', icon: 'school', iconClass: 'text-[#6A2B3E]' },
  { id: 'household', icon: 'home_work', iconClass: 'text-[#265C52]' },
  { id: 'finance', icon: 'savings', iconClass: 'text-[#E8B86B]' },
  { id: 'wellness', icon: 'spa', iconClass: 'text-[#3F8A68]' },
  { id: 'business', icon: 'storefront', iconClass: 'text-[#265C52]' },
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
  authUser,
  currentUser,
  activeCategory,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  onToggleLike,
  onToggleSave,
  onVotePoll,
  onAddComment,
  onUpdatePost,
  onDeletePost,
  onReportPost,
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
  const [onlySeniorMoms, setOnlySeniorMoms] = React.useState(false);
  const [activeTag, setActiveTag] = React.useState<string | null>(null);
  const [expandedComments, setExpandedComments] = React.useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = React.useState<Record<string, string>>({});
  const [openMenuPostId, setOpenMenuPostId] = React.useState<string | null>(null);
  const [shareModalPost, setShareModalPost] = React.useState<ForumPost | null>(null);
  const [reportModalPost, setReportModalPost] = React.useState<ForumPost | null>(null);
  const [reportReason, setReportReason] = React.useState<PostReportReason>('violate');
  const [reportDetails, setReportDetails] = React.useState('');
  const [reportError, setReportError] = React.useState('');
  const [reportSubmitting, setReportSubmitting] = React.useState(false);

  // Composer / Edit modal state
  const [editingPost, setEditingPost] = React.useState<ForumPost | null>(null);
  const [newCategory, setNewCategory] = React.useState<Exclude<ForumCategoryId, 'all'>>('cooking');
  const [newTitle, setNewTitle] = React.useState('');
  const [newBody, setNewBody] = React.useState('');
  const [newTagsInput, setNewTagsInput] = React.useState('');
  const [isAnonymous, setIsAnonymous] = React.useState(false);
  const [includePhoto, setIncludePhoto] = React.useState(false);
  const [selectedPhoto, setSelectedPhoto] = React.useState<string>(IMAGES.chickenCurry);
  const [customPhotoUrl, setCustomPhotoUrl] = React.useState('');
  const [includePoll, setIncludePoll] = React.useState(false);
  const [pollOptions, setPollOptions] = React.useState<string[]>(['', '']);
  const [formError, setFormError] = React.useState('');
  const [publishing, setPublishing] = React.useState(false);

  React.useEffect(() => {
    if (isComposerOpen && !editingPost) {
      setFormError('');
      setNewCategory('cooking');
      setNewTitle('');
      setNewBody('');
      setNewTagsInput('');
      setIsAnonymous(composerPreset === 'anonymous');
      setIncludePhoto(composerPreset === 'photo');
      setSelectedPhoto(IMAGES.chickenCurry);
      setCustomPhotoUrl('');
      setIncludePoll(composerPreset === 'poll');
      if (composerPreset === 'poll') {
        setPollOptions((prev) => (prev.length >= 2 ? prev : ['', '']));
      }
    }
  }, [isComposerOpen, composerPreset, editingPost]);

  const openEditPostModal = (post: ForumPost) => {
    const presetImgs: string[] = [IMAGES.chickenCurry, IMAGES.fatherDaughter, IMAGES.heroFamily];
    setEditingPost(post);
    setNewCategory(post.category);
    setNewTitle(post.title);
    setNewBody(post.body);
    setNewTagsInput((post.tags ?? []).join(' '));
    setIsAnonymous(Boolean(post.isAnonymous));
    setIncludePhoto(Boolean(post.image));
    if (post.image && presetImgs.includes(post.image)) {
      setSelectedPhoto(post.image);
      setCustomPhotoUrl('');
    } else if (post.image) {
      setSelectedPhoto(IMAGES.chickenCurry);
      setCustomPhotoUrl(post.image);
    } else {
      setSelectedPhoto(IMAGES.chickenCurry);
      setCustomPhotoUrl('');
    }
    setIncludePoll(false);
    setFormError('');
  };

  const closePostModal = () => {
    if (editingPost) {
      setEditingPost(null);
      setFormError('');
    } else {
      onCloseComposer();
    }
  };

  const canModifyPost = React.useCallback(
    (post: ForumPost) => {
      if (authUser?.role === 'admin') return true;
      return Boolean(
        post.authorId &&
          (post.authorId === currentUser?.id ||
            post.authorId === authUser?.id ||
            post.authorId === authUser?.memberId)
      );
    },
    [authUser, currentUser]
  );

  React.useEffect(() => {
    if (!shareModalPost) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShareModalPost(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [shareModalPost]);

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

  const feedTabs: { id: ForumFeedTab; label: string }[] = [
    { id: 'home', label: t.feedHome },
    { id: 'saved', label: t.feedSaved },
    { id: 'my-discussions', label: t.feedMyDiscussions },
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

  const filteredPosts = React.useMemo(() => {
    let list = [...posts];

    if (feedTab === 'saved') {
      list = list.filter((p) => p.savedByMe);
    } else if (feedTab === 'my-discussions') {
      list = currentUser ? list.filter((p) => p.authorId === currentUser.id) : [];
    }

    if (activeCategory !== 'all') {
      list = list.filter((p) => p.category === activeCategory);
    }

    if (onlySeniorMoms) {
      list = list.filter((p) => Boolean(p.authorIsSeniorMom));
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
          p.authorHandle.toLowerCase().includes(q) ||
          p.categoryLabel.toLowerCase().includes(q) ||
          p.tags.some((tag) => tag.toLowerCase().includes(q)) ||
          p.comments.some((c) => c.text.toLowerCase().includes(q))
      );
    }

    if (sortTab === 'popular') {
      list.sort((a, b) => b.likes - a.likes);
    } else if (sortTab === 'latest') {
      list.sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : NaN;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : NaN;
        if (!Number.isNaN(ta) && !Number.isNaN(tb)) return tb - ta;
        return a.minutesAgo - b.minutesAgo;
      });
    } else if (sortTab === 'unanswered') {
      list = list.filter((p) => p.comments.length === 0);
    }

    return list;
  }, [posts, feedTab, activeCategory, onlySeniorMoms, activeTag, searchQuery, sortTab, currentUser]);

  const getShareDetails = (post: ForumPost) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#${post.id}`;
    const snippet = post.body.length > 110 ? `${post.body.slice(0, 107)}...` : post.body;
    const shareText = `${post.title}\n${snippet}`;
    return { shareUrl, shareText };
  };

  const handleCopyPostLink = (post: ForumPost) => {
    const { shareUrl } = getShareDetails(post);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setShareModalPost(null);
    onShowToast(
      language === 'my' ? 'လင့်ခ်ကို ကူးယူပြီးပါပြီ။' : 'Discussion link copied.'
    );
  };

  const handleShareViaChannel = async (
    channel: 'viber' | 'facebook' | 'messenger' | 'telegram' | 'whatsapp' | 'other',
    post: ForumPost
  ) => {
    const { shareUrl, shareText } = getShareDetails(post);
    const fullText = `${shareText}\n${shareUrl}`;

    const copyFallback = () => {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(fullText).catch(() => {});
      }
    };

    if (channel === 'viber') {
      copyFallback();
      window.location.href = `viber://forward?text=${encodeURIComponent(fullText)}`;
      setShareModalPost(null);
      return;
    }

    if (channel === 'facebook') {
      const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
        shareUrl
      )}&quote=${encodeURIComponent(shareText)}`;
      window.open(fbUrl, '_blank', 'noopener,noreferrer');
      setShareModalPost(null);
      return;
    }

    if (channel === 'messenger') {
      copyFallback();
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isMobile) {
        window.location.href = `fb-messenger://share/?link=${encodeURIComponent(shareUrl)}`;
      } else {
        window.open('https://www.messenger.com/', '_blank', 'noopener,noreferrer');
        onShowToast(
          language === 'my'
            ? 'ပို့စ်အကြောင်းအရာ ကူးယူပြီးပါပြီ — Messenger တွင် Paste ချ၍ မျှဝေနိုင်ပါသည်။'
            : 'Copied post link — paste in Messenger to send.'
        );
      }
      setShareModalPost(null);
      return;
    }

    if (channel === 'telegram') {
      const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(
        shareUrl
      )}&text=${encodeURIComponent(shareText)}`;
      window.open(tgUrl, '_blank', 'noopener,noreferrer');
      setShareModalPost(null);
      return;
    }

    if (channel === 'whatsapp') {
      const waUrl = `https://wa.me/?text=${encodeURIComponent(fullText)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      setShareModalPost(null);
      return;
    }

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: post.title,
          text: shareText,
          url: shareUrl,
        });
        setShareModalPost(null);
        return;
      } catch {
        // User cancelled or Web Share unavailable; fall through cleanly
      }
    }

    copyFallback();
    window.location.href = `mailto:?subject=${encodeURIComponent(
      post.title
    )}&body=${encodeURIComponent(fullText)}`;
    setShareModalPost(null);
  };

  const handlePublish = async () => {
    if (!currentUser && !isAnonymous) {
      setFormError(
        language === 'my'
          ? 'ပရိုဖိုင်တစ်ခု ရွေးချယ်ပါ သို့မဟုတ် အမည်မဖော်ဘဲ တင်ပါ။'
          : 'Select a profile or enable "Post anonymously".'
      );
      return;
    }

    if (!newTitle.trim() || !newBody.trim()) {
      setFormError(
        language === 'my'
          ? 'ခေါင်းစဉ်နှင့် အကြောင်းအရာကို ဖြည့်စွက်ပေးပါ။'
          : 'Please enter both a title and details.'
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
              : 'Image URL must start with https://'
          );
          return;
        }
        finalPhoto = trimmedUrl;
      } else {
        finalPhoto = selectedPhoto;
      }
    }

    const rawPollOpts = includePoll
      ? pollOptions.map((o) => o.trim()).filter(Boolean)
      : undefined;
    const validPollOpts = rawPollOpts
      ? rawPollOpts.filter((opt, idx, arr) => arr.findIndex((x) => x.toLowerCase() === opt.toLowerCase()) === idx)
      : undefined;

    if (includePoll && (!validPollOpts || validPollOpts.length < 2)) {
      setFormError(
        language === 'my'
          ? 'မဲခွဲမေးခွန်းအတွက် မတူညီသော ရွေးချယ်စရာ အနည်းဆုံး ၂ ခု ထည့်ပါ။'
          : 'Please provide at least 2 distinct poll options.'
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
    const ok = editingPost
      ? await onUpdatePost(editingPost.id, {
          category: newCategory,
          title: newTitle.trim(),
          body: newBody.trim(),
          isAnonymous,
          image: finalPhoto,
          tags: parsedTags,
        })
      : await onCreatePost({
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
      setPollOptions(['', '']);
      if (editingPost) {
        setEditingPost(null);
      } else {
        onCloseComposer();
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pb-24 md:pb-12">
      {/* Main Feed */}
      <main className="lg:col-span-8 flex flex-col gap-5">
        {/* Prominent Forum Search Bar */}
        <div className="bg-white border border-light-outline-variant rounded-2xl p-3 sm:p-3.5 shadow-card flex flex-col gap-2">
          <div className="relative flex items-center">
            <span
              className="material-symbols-outlined text-title-md text-light-on-surface-variant absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.forumSearchPlaceholder}
              aria-label={t.forumSearchPlaceholder}
              className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:bg-white focus:outline-none"
            />
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={t.clearSearchBtn}
                className="absolute right-2.5 p-1 rounded-lg text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md">close</span>
              </button>
            )}
          </div>
          {searchQuery.trim() && (
            <div className="flex items-center justify-between gap-2 px-1 text-label-sm">
              <span className="text-light-on-surface-variant tabular-nums">
                {formatDigits(filteredPosts.length, language)} {t.forumSearchCountSuffix}
              </span>
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="font-label font-semibold text-light-primary hover:underline cursor-pointer"
              >
                {t.clearSearchBtn}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-light-surface-container border border-light-outline-variant overflow-x-auto max-w-full">
            {feedTabs.map((tab) => {
              const active = feedTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFeedTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-active-nav-pill font-semibold shadow-xs'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setOnlySeniorMoms((prev) => !prev)}
            title={
              language === 'my'
                ? 'ကလေးများ တာဝန်အမှတ် ၅+ ရရှိထားသော ယုံကြည်စိတ်ချရသည့် Senior Mom များ၏ ပို့စ်များကိုသာ ကြည့်မယ်'
                : 'Filter posts by trusted Senior Moms (child earned 5+ Task Points)'
            }
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-label text-label-md font-semibold border cursor-pointer transition-colors self-start sm:self-auto ${
              onlySeniorMoms
                ? 'bg-gradient-to-r from-[#265C52] to-[#3F8A68] text-white border-[#265C52]'
                : 'bg-white border-light-outline-variant text-light-on-surface hover:border-[#3F8A68]/50'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              workspace_premium
            </span>
            <span>{language === 'my' ? 'Senior Mom များ' : 'Senior Moms'}</span>
          </button>
        </div>

        {/* Mobile Category Strip */}
        <div className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1">
              {CATEGORIES_META.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onCategoryChange(cat.id)}
                  className={`px-3 py-1.5 rounded-xl font-label text-label-md whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                    activeCategory === cat.id
                      ? 'bg-active-topic-row border-[#D96B83]/40 font-semibold'
                      : 'bg-white text-light-on-surface-variant border-light-outline-variant'
                  }`}
                >
                  {getCategoryLabel(cat.id)}
                </button>
              ))}
            </div>

            {/* Mother's Forum School, University & Child Advice Focus Banner */}
            <div className="rounded-2xl bg-gradient-to-r from-[#F9DDE4]/70 via-[#FFF9F2] to-[#E6F3EC]/80 border border-light-outline-variant p-4 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/90 border border-[#D96B83]/30 text-[#6A2B3E] flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    school
                  </span>
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-title-md font-bold text-light-on-surface">
                    {language === 'my'
                      ? 'မိခင်များ ကျောင်း/တက္ကသိုလ် ရှာဖွေရေးနှင့် သားသမီး အကြံပြုဖိုရမ်'
                      : "Moms' Forum for School, University & Child Advice"}
                  </h2>
                  <p className="text-body-sm text-light-on-surface-variant mt-0.5">
                    {language === 'my'
                      ? 'ကလေးအတွက် ကျောင်း၊ တက္ကသိုလ်၊ သင်တန်းရွေးချယ်မှုနှင့် သားသမီးပြုစုပျိုးထောင်ရေး အတွေ့အကြုံများကို မိခင်များအချင်းချင်း အကြံတောင်း/မျှဝေပါ။'
                      : 'Ask and share suggestions between mothers on finding schools or universities, study guidance, and child care.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onCategoryChange('parenting')}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-light-surface-container-low border border-light-outline-variant text-label-md font-label font-semibold text-light-on-surface cursor-pointer"
                >
                  {language === 'my' ? 'ကျောင်း/သားသမီး ကဏ္ဍ' : 'School & Child Posts'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenComposer('default');
                    window.setTimeout(() => {
                      setNewCategory('parenting');
                      setNewTagsInput(
                        language === 'my'
                          ? 'ကျောင်းရှာဖွေရေး တက္ကသိုလ် သားသမီးအကြံဉာဏ်'
                          : 'SchoolFinding UniversityAdvice ChildAdvice'
                      );
                    }, 0);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#265C52] hover:bg-[#1B463E] text-white text-label-md font-label font-semibold cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">edit_note</span>
                  <span>{language === 'my' ? 'မေးမြန်း/အကြံပေးမယ်' : 'Ask / Suggest'}</span>
                </button>
              </div>
            </div>

            {/* Quick Post Composer Card */}
            <div className="bg-white border border-light-outline-variant rounded-2xl p-4 sm:p-5 shadow-card flex flex-col gap-3.5">
              <div className="flex items-center gap-3">
                <Avatar
                  avatarKey={currentUser?.avatarKey ?? 'thiri'}
                  alt={currentUser?.name ?? 'Mother'}
                  className="w-10 h-10"
                />
                <button
                  type="button"
                  onClick={() => onOpenComposer('default')}
                  className="flex-1 text-left px-4 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface-variant hover:bg-light-surface-container transition-colors cursor-pointer"
                >
                  {t.composerTriggerPlaceholder}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => onOpenComposer('photo')}
                  className="inline-flex items-center gap-1.5 text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md text-[#D96B83]" aria-hidden="true">
                    image
                  </span>
                  <span>{t.photoBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenComposer('poll')}
                  className="inline-flex items-center gap-1.5 text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md text-[#265C52]" aria-hidden="true">
                    poll
                  </span>
                  <span>{t.pollBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenComposer('anonymous')}
                  className="inline-flex items-center gap-1.5 text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md text-[#E8B86B]" aria-hidden="true">
                    visibility_off
                  </span>
                  <span>{t.anonBtn}</span>
                </button>
              </div>
            </div>

            {/* Active Tag Banner */}
            {activeTag && (
              <div className="flex items-center justify-between px-4 py-2.5 rounded-xl tag-pill">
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

            {/* Sort Tabs */}
            <div
              role="tablist"
              aria-label="Sort discussions"
              className="flex items-center gap-6 border-b border-light-outline-variant px-1"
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
                    className={`pb-2.5 border-b-2 font-label text-label-lg whitespace-nowrap transition-colors cursor-pointer ${
                      selected
                        ? 'border-light-primary text-light-primary font-semibold'
                        : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Empty State */}
            {filteredPosts.length === 0 && (
              <div className="bg-white border border-light-outline-variant rounded-2xl p-10 shadow-card flex flex-col items-center text-center gap-3">
                <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant">
                  forum
                </span>
                <h3 className="font-title text-title-lg text-light-on-surface">{t.emptyPostsTitle}</h3>
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFeedTab('home');
                      setSortTab('popular');
                      onCategoryChange('all');
                      setActiveTag(null);
                      onSearchChange('');
                    }}
                    className="px-4 py-2 rounded-xl border border-light-outline-variant text-light-on-surface font-label text-label-md cursor-pointer"
                  >
                    {t.resetFiltersBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenComposer('default')}
                    className="px-4 py-2 rounded-xl bg-[#265C52] hover:bg-[#1B463E] text-white font-label text-label-md font-semibold cursor-pointer"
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

          return (
            <article
              key={post.id}
              className="bg-white border border-light-outline-variant rounded-2xl p-4 sm:p-5 shadow-card flex flex-col gap-3.5"
            >
              <header className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Avatar
                    avatarKey={post.isAnonymous ? 'anon' : post.avatarKey}
                    alt={post.authorName}
                    className="w-10 h-10"
                  />
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-label text-label-lg text-light-on-surface font-semibold truncate">
                        {post.authorName}
                      </span>
                      {!post.isAnonymous && post.authorIsSeniorMom && (
                        <span
                          title={
                            language === 'my'
                              ? 'ကလေးများ တာဝန်အမှတ် ၅+ ရရှိထားသော စံပြ Senior Mom'
                              : 'Verified Senior Mom — child earned 5+ Task Points'
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#265C52] to-[#3F8A68] text-white text-[10px] font-label font-bold shrink-0"
                        >
                          <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                            workspace_premium
                          </span>
                          <span>{language === 'my' ? 'Senior Mom' : 'Senior Mom'}</span>
                        </span>
                      )}
                      {!post.isAnonymous && (
                        <span className="text-label-md text-light-on-surface-variant truncate">
                          {post.authorHandle}
                        </span>
                      )}
                    </div>
                    <span className="text-label-sm text-light-on-surface-variant">
                      {CATEGORY_LABELS[post.category]?.[language] ?? post.categoryLabel} ·{' '}
                      {formatRelativeTime(post.createdAt, post.timeLabel, language, post.minutesAgo)}
                      {post.isAnonymous ? ` · ${t.anonBtn}` : ''}
                    </span>
                  </div>
                </div>

                <div className="relative shrink-0 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  {post.reportedByMe && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FCF0D8] text-[#6E4A10] text-[10px] font-label font-semibold">
                      <span className="material-symbols-outlined text-[12px]">flag</span>
                      {language === 'my' ? 'တိုင်ကြားပြီး' : 'Reported'}
                    </span>
                  )}
                  {canModifyPost(post) && (
                    <button
                      type="button"
                      aria-label={language === 'my' ? 'ပို့စ်ပြင်ဆင်မယ်' : 'Edit post'}
                      title={language === 'my' ? 'ပို့စ်ပြင်ဆင်မယ်' : 'Edit post'}
                      onClick={() => openEditPostModal(post)}
                      className="p-1.5 rounded-xl text-light-on-surface-variant hover:text-[#265C52] hover:bg-light-surface-container cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        edit
                      </span>
                    </button>
                  )}
                  {!canModifyPost(post) && onReportPost && (
                    <button
                      type="button"
                      aria-label={language === 'my' ? 'ပို့စ်ကို တိုင်ကြားမယ်' : 'Report post'}
                      title={language === 'my' ? 'ပို့စ်ကို တိုင်ကြားမယ်' : 'Report post'}
                      onClick={() => {
                        setReportModalPost(post);
                        setReportReason('violate');
                        setReportDetails('');
                        setReportError('');
                      }}
                      className="p-1.5 rounded-xl text-light-on-surface-variant hover:text-error hover:bg-error/10 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        flag
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="More options"
                    onClick={() =>
                      setOpenMenuPostId((prev) => (prev === post.id ? null : post.id))
                    }
                    className="p-1.5 rounded-xl text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      more_horiz
                    </span>
                  </button>
                  {openMenuPostId === post.id && (
                    <div className="absolute right-0 top-9 z-20 w-48 bg-white border border-light-outline-variant rounded-xl shadow-md py-1 flex flex-col">
                      <button
                        type="button"
                        onClick={() => {
                          onToggleSave(post.id);
                          setOpenMenuPostId(null);
                        }}
                        className="px-3.5 py-2 text-left text-label-md text-light-on-surface hover:bg-light-surface-container cursor-pointer"
                      >
                        {post.savedByMe ? t.unsavePost : t.savePost}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShareModalPost(post);
                          setOpenMenuPostId(null);
                        }}
                        className="px-3.5 py-2 text-left text-label-md text-light-on-surface hover:bg-light-surface-container cursor-pointer"
                      >
                        {language === 'my' ? 'ပို့စ်မျှဝေမယ်' : 'Share post'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleCopyPostLink(post);
                          setOpenMenuPostId(null);
                        }}
                        className="px-3.5 py-2 text-left text-label-md text-light-on-surface hover:bg-light-surface-container cursor-pointer"
                      >
                        {t.copyLink}
                      </button>
                      {onReportPost && (
                        <button
                          type="button"
                          onClick={() => {
                            setReportModalPost(post);
                            setReportReason('violate');
                            setReportDetails('');
                            setReportError('');
                            setOpenMenuPostId(null);
                          }}
                          className="px-3.5 py-2 text-left text-label-md text-[#B77D24] font-semibold hover:bg-[#FCF0D8]/60 cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            flag
                          </span>
                          <span>{language === 'my' ? 'ပို့စ်တိုင်ကြားမယ်' : 'Report post'}</span>
                        </button>
                      )}
                      {canModifyPost(post) && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              openEditPostModal(post);
                              setOpenMenuPostId(null);
                            }}
                            className="px-3.5 py-2 text-left text-label-md text-[#265C52] font-semibold hover:bg-light-surface-container cursor-pointer"
                          >
                            {language === 'my' ? 'ပို့စ်ပြင်ဆင်မယ်' : 'Edit post'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeletePost(post.id);
                              setOpenMenuPostId(null);
                            }}
                            className="px-3.5 py-2 text-left text-label-md text-error hover:bg-error/10 cursor-pointer"
                          >
                            {t.deletePost}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </header>

              <div className="flex flex-col gap-2.5">
                <h3 className="font-display text-title-lg text-light-on-surface leading-snug">
                  {post.title}
                </h3>
                <p className="text-body-md text-light-on-surface-variant leading-relaxed">
                  {post.body}
                </p>

                {post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {post.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setActiveTag(tag)}
                        className="px-2.5 py-0.5 rounded-full tag-pill text-label-sm font-label font-semibold hover:opacity-85 transition-opacity cursor-pointer"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}

                {post.image && (
                  <div className="rounded-xl overflow-hidden border border-light-outline-variant mt-1">
                    <ResilientImage
                      src={post.image}
                      alt={post.imageAlt ?? post.title}
                      className="w-full h-56 object-cover"
                      fallbackIcon="skillet"
                    />
                  </div>
                )}

                {post.poll && post.poll.options.length > 0 && (
                  <div className="flex flex-col gap-2 pt-1">
                    {post.poll.options.map((opt) => {
                      const totalVotes = Math.max(
                        post.poll?.totalVotes ?? 0,
                        post.poll?.options.reduce((sum, item) => sum + (Number(item.votes) || 0), 0) ?? 0
                      );
                      const votes = Number(opt.votes) || 0;
                      const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
                      const isVoted = post.poll?.votedOptionId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onVotePoll(post.id, opt.id)}
                          aria-pressed={isVoted}
                          className={`relative overflow-hidden text-left px-4 py-2.5 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            isVoted
                              ? 'border-light-primary bg-light-primary-container/50'
                              : 'border-light-outline-variant bg-light-surface-container-low hover:border-light-primary'
                          }`}
                        >
                          <div
                            className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                              isVoted ? 'bg-light-primary/18' : 'bg-light-primary/10'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                          <span className="relative z-10 inline-flex items-center gap-2 font-label text-label-md text-light-on-surface">
                            {isVoted && (
                              <span
                                className="material-symbols-outlined text-[16px] text-light-primary shrink-0"
                                aria-hidden="true"
                              >
                                check_circle
                              </span>
                            )}
                            <span>{opt.label}</span>
                          </span>
                          <span
                            className={`relative z-10 font-label text-label-md tabular-nums shrink-0 ${
                              isVoted ? 'text-light-primary font-semibold' : 'text-light-on-surface-variant'
                            }`}
                          >
                            {formatDigits(votes, language)} · {formatDigits(pct, language)}%
                          </span>
                        </button>
                      );
                    })}
                    <span className="text-label-sm text-light-on-surface-variant tabular-nums">
                      {t.totalVotesPrefix}{' '}
                      {formatDigits(
                        Math.max(
                          post.poll.totalVotes,
                          post.poll.options.reduce((sum, item) => sum + (Number(item.votes) || 0), 0)
                        ),
                        language
                      )}{' '}
                      {t.totalVotesSuffix}
                    </span>
                  </div>
                )}
              </div>

              <footer className="flex items-center justify-between pt-3 border-t border-light-outline-variant">
                <div className="flex items-center gap-5">
                  <button
                    type="button"
                    onClick={() => onToggleLike(post.id)}
                    className={`inline-flex items-center gap-1.5 text-label-md transition-colors cursor-pointer ${
                      post.likedByMe
                        ? 'text-[#D96B83] font-semibold'
                        : 'text-light-on-surface-variant hover:text-[#D96B83]'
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
                    className="inline-flex items-center gap-1.5 text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      chat_bubble
                    </span>
                    <span className="tabular-nums">
                      {formatDigits(post.comments.length, language)} {t.commentsWord}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-3">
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
                    aria-label={language === 'my' ? 'ပို့စ်မျှဝေမယ်' : 'Share post'}
                    onClick={() => setShareModalPost(post)}
                    className="text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      share
                    </span>
                  </button>
                </div>
              </footer>

              {commentsOpen && (
                <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-3">
                  {post.comments.length === 0 ? (
                    <p className="text-body-md text-light-on-surface-variant">{t.beFirstComment}</p>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {post.comments.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex items-start gap-2.5"
                        >
                          <Avatar avatarKey={c.avatarKey} alt={c.authorName} className="w-8 h-8" />
                          <div className="flex flex-col gap-0.5 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-label text-label-md text-light-on-surface font-semibold">
                                  {c.authorName}
                                </span>
                                {c.authorIsSeniorMom && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-gradient-to-r from-[#265C52] to-[#3F8A68] text-white text-[9px] font-label font-bold">
                                    <span className="material-symbols-outlined text-[11px]" aria-hidden="true">
                                      workspace_premium
                                    </span>
                                    <span>Senior Mom</span>
                                  </span>
                                )}
                              </div>
                              <span className="text-label-sm text-light-on-surface-variant">
                                {formatRelativeTime(c.createdAt, c.timeLabel, language)}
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
                      className="self-start px-3.5 py-2 rounded-xl bg-light-secondary-container text-light-on-secondary-container font-label text-label-md cursor-pointer"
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
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={commentDraft}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        placeholder={t.commentPlaceholder}
                        className="min-w-0 flex-1 px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 cursor-pointer shrink-0"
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

      {/* Clean Right Sidebar (Categories, Trending Topics) */}
      <aside className="hidden lg:flex lg:col-span-4 flex-col gap-5 sticky top-20">
        <section className="bg-white border border-light-outline-variant rounded-2xl p-5 shadow-card flex flex-col gap-3">
          <h2 className="font-display text-title-md text-light-on-surface">{t.categoriesHeading}</h2>
          <div className="flex flex-col gap-1">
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
                  className={`flex items-center justify-between px-3 py-2 rounded-xl font-label text-label-md text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-active-topic-row font-semibold'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <span className={`material-symbols-outlined text-title-md ${cat.iconClass}`} aria-hidden="true">
                      {cat.icon}
                    </span>
                    <span>{getCategoryLabel(cat.id)}</span>
                  </span>
                  <span className="text-label-sm tabular-nums opacity-80">
                    {formatDigits(catCount, language)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {trendingTags.length > 0 && (
          <section className="bg-white border border-light-outline-variant rounded-2xl p-5 shadow-card flex flex-col gap-3">
            <h2 className="font-display text-title-md text-light-on-surface">{t.trendingTagsTitle}</h2>
            <div className="flex flex-wrap gap-2">
              {trendingTags.map((tag) => {
                const selected = activeTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTag((prev) => (prev === tag ? null : tag))}
                    className={`px-3 py-1 rounded-full font-label text-label-md font-semibold transition-colors cursor-pointer border ${
                      selected
                        ? 'bg-[#265C52] text-white border-[#265C52]'
                        : 'tag-pill border-transparent hover:border-[#D96B83]/40'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </section>
        )}

      </aside>

      {/* Post Composer & Edit Modal */}
      {(isComposerOpen || Boolean(editingPost)) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="composer-modal-title"
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <div className="bg-white border border-light-outline-variant rounded-2xl max-w-xl w-full p-5 sm:p-6 flex flex-col gap-5 shadow-lg max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
              <h2
                id="composer-modal-title"
                className="font-display text-headline-sm text-light-on-surface"
              >
                {editingPost
                  ? language === 'my'
                    ? 'ပို့စ်ပြင်ဆင်မယ်'
                    : 'Edit Post'
                  : t.composerModalTitle}
              </h2>
              <button
                type="button"
                onClick={closePostModal}
                aria-label="Close"
                className="p-1.5 rounded-xl text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {!currentUser && (
              <div className="p-3.5 rounded-xl bg-warning-container text-on-warning-container flex items-center justify-between gap-2">
                <span className="text-label-md">{t.composerNoUserAlert}</span>
                <button
                  type="button"
                  onClick={() => {
                    onCloseComposer();
                    onOpenProfile();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white text-light-on-surface font-label text-label-md shrink-0 cursor-pointer"
                >
                  {t.addAccountBtn}
                </button>
              </div>
            )}

            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  {t.selectCategory}
                </span>
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as Exclude<ForumCategoryId, 'all'>)
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface"
                >
                  {(Object.keys(CATEGORY_LABELS) as Exclude<ForumCategoryId, 'all'>[]).map((key) => (
                    <option key={key} value={key}>
                      {CATEGORY_LABELS[key][language]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  {t.titleLabel}
                </span>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={t.titlePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  {t.bodyLabel}
                </span>
                <textarea
                  rows={4}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder={t.bodyPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  {t.tagsLabel}
                </span>
                <input
                  type="text"
                  value={newTagsInput}
                  onChange={(e) => setNewTagsInput(e.target.value)}
                  placeholder={t.tagsPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(language === 'my'
                    ? ['ကျောင်းရှာဖွေရေး', 'တက္ကသိုလ်', 'သားသမီးပညာရေး', 'ကလေးစောင့်ရှောက်မှု']
                    : ['SchoolFinding', 'UniversityAdvice', 'ChildCare', 'StudyTips']
                  ).map((suggestedTag) => (
                    <button
                      key={suggestedTag}
                      type="button"
                      onClick={() =>
                        setNewTagsInput((prev) =>
                          prev.includes(suggestedTag)
                            ? prev
                            : prev.trim()
                            ? `${prev.trim()} ${suggestedTag}`
                            : suggestedTag
                        )
                      }
                      className="px-2 py-0.5 rounded-full bg-tag-bg text-tag-text text-[11px] font-label font-semibold cursor-pointer hover:opacity-85"
                    >
                      +{suggestedTag}
                    </button>
                  ))}
                </div>
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setIncludePhoto((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-label text-label-md cursor-pointer ${
                    includePhoto
                      ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md">image</span>
                  {t.addPhotoToggle}
                </button>
                {!editingPost && (
                  <button
                    type="button"
                    onClick={() => setIncludePoll((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-label text-label-md cursor-pointer ${
                      includePoll
                        ? 'bg-light-primary-container text-light-on-primary-container border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
                    }`}
                  >
                    <span className="material-symbols-outlined text-title-md">poll</span>
                    {t.addPollToggle}
                  </button>
                )}
              </div>

              {includePhoto && (
                <div className="p-3.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    {t.choosePhotoLabel}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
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
                        className={`rounded-xl overflow-hidden border-2 cursor-pointer ${
                          selectedPhoto === opt.src && !customPhotoUrl.trim()
                            ? 'border-light-primary'
                            : 'border-light-outline-variant'
                        }`}
                      >
                        <img src={opt.src} alt={opt.label} className="w-full h-16 object-cover" />
                      </button>
                    ))}
                  </div>
                  <label className="flex flex-col gap-1 pt-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {t.customImageUrlLabel}
                    </span>
                    <input
                      type="url"
                      value={customPhotoUrl}
                      onChange={(e) => setCustomPhotoUrl(e.target.value)}
                      placeholder="https://example.com/photo.jpg"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-light-outline-variant text-body-md"
                    />
                  </label>
                </div>
              )}

              {includePoll && (
                <div className="p-3.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface">
                      {t.pollOptionsLabel}
                    </span>
                    {pollOptions.length < 4 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions((prev) => [...prev, ''])}
                        className="text-label-sm font-label font-semibold text-light-primary hover:underline cursor-pointer"
                      >
                        + {language === 'my' ? 'ရွေးချယ်စရာ ထပ်ထည့်' : 'Add option'}
                      </button>
                    )}
                  </div>
                  {pollOptions.map((optVal, idx) => (
                    <div key={`poll-opt-${idx}`} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={optVal}
                        onChange={(e) =>
                          setPollOptions((prev) =>
                            prev.map((item, i) => (i === idx ? e.target.value : item))
                          )
                        }
                        placeholder={
                          idx === 0
                            ? t.pollOpt1Placeholder
                            : idx === 1
                            ? t.pollOpt2Placeholder
                            : language === 'my'
                            ? `ရွေးချယ်စရာ ${formatDigits(idx + 1, language)}`
                            : `Option ${idx + 1}`
                        }
                        className="min-w-0 flex-1 px-3 py-2 rounded-xl bg-white border border-light-outline-variant text-body-md"
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove poll option"
                          className="p-1.5 rounded-lg text-light-on-surface-variant hover:text-error cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-title-md">close</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <label className="flex items-center justify-between p-3.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant cursor-pointer">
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
                <p className="text-label-md text-error bg-error-container px-3.5 py-2.5 rounded-xl">
                  {formError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={closePostModal}
                className="px-4 py-2 rounded-xl border border-light-outline-variant text-light-on-surface font-label text-label-md cursor-pointer"
              >
                {t.cancelBtn}
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublish()}
                className="px-5 py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-md font-semibold disabled:opacity-60 cursor-pointer"
              >
                {publishing
                  ? t.savingBtn
                  : editingPost
                  ? language === 'my'
                    ? 'ပြင်ဆင်သိမ်းဆည်းမယ်'
                    : 'Save Changes'
                  : t.publishBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Post Channels Sheet (Viber, Facebook, Messenger, Telegram, WhatsApp, Others) */}
      {shareModalPost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-post-title"
          onClick={() => setShareModalPost(null)}
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-light-outline-variant rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 flex flex-col gap-4 shadow-xl animate-fade-slide"
          >
            <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
              <div className="min-w-0">
                <h2
                  id="share-post-title"
                  className="font-display text-headline-sm text-light-on-surface"
                >
                  {language === 'my' ? 'ပို့စ်ကို မျှဝေမယ်' : 'Share Post'}
                </h2>
                <p className="text-label-sm text-light-on-surface-variant truncate">
                  {shareModalPost.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareModalPost(null)}
                aria-label="Close"
                className="p-1.5 rounded-xl text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-title-lg">close</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {/* Viber */}
              <button
                type="button"
                onClick={() => void handleShareViaChannel('viber', shareModalPost)}
                className="flex flex-col items-center gap-2 p-3 rounded-2xl border border-light-outline-variant bg-[#F7F6EF]/60 hover:bg-[#F3EEFC] hover:border-[#7360F2]/40 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#7360F2] text-white flex items-center justify-center shadow-xs">
                  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
                    <path d="M12.2 2C6.8 2 2.5 5.8 2.5 10.9c0 2.6 1.1 5 3.1 6.7V21l3.2-1.8c1.1.3 2.2.5 3.4.5 5.4 0 9.8-3.8 9.8-8.8C22 5.8 17.6 2 12.2 2zm3.7 12.5c-.4.6-1.4 1.1-2 1-.6-.1-2.5-.9-4.1-2.4-1.6-1.5-2.5-3.4-2.6-4-.1-.6.4-1.6 1-2 .3-.2.7-.2.9 0l1.1 1.4c.2.3.2.7 0 .9l-.5.6c-.2.2-.2.5 0 .8.4.7 1 1.4 1.7 1.8.3.2.6.2.8 0l.6-.5c.3-.2.7-.2.9 0l1.3 1.2c.2.2.2.7-.1 1.2z" />
                  </svg>
                </div>
                <span className="font-label text-label-sm font-semibold text-light-on-surface">
                  Viber
                </span>
              </button>

              {/* Facebook */}
              <button
                type="button"
                onClick={() => void handleShareViaChannel('facebook', shareModalPost)}
                className="flex flex-col items-center gap-2 p-3 rounded-2xl border border-light-outline-variant bg-[#F7F6EF]/60 hover:bg-[#EAF3FF] hover:border-[#1877F2]/40 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#1877F2] text-white flex items-center justify-center shadow-xs">
                  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
                    <path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.2-1.5 1.5-1.5h1.6V4.3c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.6v3h2.6V21h3.3z" />
                  </svg>
                </div>
                <span className="font-label text-label-sm font-semibold text-light-on-surface">
                  Facebook
                </span>
              </button>

              {/* Messenger */}
              <button
                type="button"
                onClick={() => void handleShareViaChannel('messenger', shareModalPost)}
                className="flex flex-col items-center gap-2 p-3 rounded-2xl border border-light-outline-variant bg-[#F7F6EF]/60 hover:bg-[#EEF2FF] hover:border-[#0084FF]/40 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#0084FF] via-[#A033FF] to-[#FF5280] text-white flex items-center justify-center shadow-xs">
                  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
                    <path d="M12 2C6.48 2 2 6.14 2 11.25c0 2.91 1.45 5.51 3.72 7.21V22l3.4-1.87c.9.25 1.87.39 2.88.39 5.52 0 10-4.14 10-9.25S17.52 2 12 2zm1.03 12.44l-2.55-2.72-4.97 2.72 5.47-5.8 2.61 2.72 4.91-2.72-5.47 5.8z" />
                  </svg>
                </div>
                <span className="font-label text-label-sm font-semibold text-light-on-surface">
                  Messenger
                </span>
              </button>

              {/* Telegram */}
              <button
                type="button"
                onClick={() => void handleShareViaChannel('telegram', shareModalPost)}
                className="flex flex-col items-center gap-2 p-3 rounded-2xl border border-light-outline-variant bg-[#F7F6EF]/60 hover:bg-[#EAF6FD] hover:border-[#229ED9]/40 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#229ED9] text-white flex items-center justify-center shadow-xs">
                  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
                    <path d="M20.665 3.717l-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.785l3.019-14.228c.309-1.239-.473-1.8-1.282-1.433z" />
                  </svg>
                </div>
                <span className="font-label text-label-sm font-semibold text-light-on-surface">
                  Telegram
                </span>
              </button>

              {/* WhatsApp */}
              <button
                type="button"
                onClick={() => void handleShareViaChannel('whatsapp', shareModalPost)}
                className="flex flex-col items-center gap-2 p-3 rounded-2xl border border-light-outline-variant bg-[#F7F6EF]/60 hover:bg-[#E8F8EE] hover:border-[#25D366]/40 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#25D366] text-white flex items-center justify-center shadow-xs">
                  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current" aria-hidden="true">
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.77 14.08c-.24.67-1.38 1.28-1.91 1.36-.49.07-1.12.1-1.8-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.37-.14-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.02-2.42.27-.29.59-.36.79-.36h.57c.18 0 .42-.07.66.5.24.59.83 2.02.9 2.17.07.14.12.31.02.5-.1.2-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.12.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.14.27.1 1.7.8 1.99.95.29.14.48.21.55.33.07.12.07.68-.17 1.35z" />
                  </svg>
                </div>
                <span className="font-label text-label-sm font-semibold text-light-on-surface">
                  WhatsApp
                </span>
              </button>

              {/* Others / More Apps */}
              <button
                type="button"
                onClick={() => void handleShareViaChannel('other', shareModalPost)}
                className="flex flex-col items-center gap-2 p-3 rounded-2xl border border-light-outline-variant bg-[#F7F6EF]/60 hover:bg-[#F2F5EC] hover:border-[#265C52]/40 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#265C52] text-white flex items-center justify-center shadow-xs">
                  <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                    more_horiz
                  </span>
                </div>
                <span className="font-label text-label-sm font-semibold text-light-on-surface">
                  {language === 'my' ? 'အခြား' : 'Others'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleCopyPostLink(shareModalPost)}
              className="w-full py-2.5 px-4 rounded-xl bg-[#F2F5EC] hover:bg-[#EAEFE2] border border-[#E4E8DA] text-[#1E2A26] font-label text-label-md font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                content_copy
              </span>
              <span>{t.copyLink}</span>
            </button>
          </div>
        </div>
      )}

      {/* Report Forum Post Modal */}
      {reportModalPost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-post-title"
          onClick={() => setReportModalPost(null)}
          className="fixed inset-0 z-50 bg-light-on-surface/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!onReportPost) return;
              if (reportReason === 'other' && !reportDetails.trim()) {
                setReportError(
                  language === 'my'
                    ? 'အခြားတိုင်ကြားလိုသည့် အကြောင်းအရာကို ရေးသားပေးပါ။'
                    : 'Please describe the issue for your report.'
                );
                return;
              }
              setReportError('');
              setReportSubmitting(true);
              const ok = await onReportPost(reportModalPost.id, {
                reason: reportReason,
                details: reportDetails.trim() || undefined,
              });
              setReportSubmitting(false);
              if (ok) {
                setReportModalPost(null);
              }
            }}
            className="bg-white border border-light-outline-variant rounded-2xl max-w-md w-full p-5 sm:p-6 flex flex-col gap-4 shadow-2xl animate-fade-slide max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-light-outline-variant">
              <div className="min-w-0">
                <h2
                  id="report-post-title"
                  className="font-display text-headline-sm text-light-on-surface font-bold flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-error">flag</span>
                  <span>{language === 'my' ? 'ပို့စ်ကို တိုင်ကြားမယ်' : 'Report Forum Post'}</span>
                </h2>
                <p className="text-label-sm text-light-on-surface-variant truncate mt-0.5">
                  {reportModalPost.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportModalPost(null)}
                aria-label="Close"
                className="p-1.5 rounded-xl text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-title-lg">close</span>
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md font-semibold text-light-on-surface">
                {language === 'my' ? 'တိုင်ကြားရသည့် အကြောင်းရင်း ရွေးချယ်ပါ' : 'Select reason'}
              </span>
              {(
                [
                  {
                    id: 'violate' as const,
                    icon: 'gavel',
                    label: language === 'my' ? 'စည်းကမ်းချိုးဖောက်မှု' : 'Violates Guidelines',
                    desc:
                      language === 'my'
                        ? 'မသင့်လျော်သော စကားလုံး၊ ရိုင်းစိုင်းမှု သို့မဟုတ် ဖိုရမ်စည်းကမ်းချိုးဖောက်ခြင်း'
                        : 'Rude language, harassment, spam, or community rule violation',
                  },
                  {
                    id: 'harmful' as const,
                    icon: 'dangerous',
                    label: language === 'my' ? 'အန္တရာယ်ရှိ / ထိခိုက်စေမှု' : 'Harmful or Dangerous',
                    desc:
                      language === 'my'
                        ? 'တရားမဝင်လုပ်ရပ်၊ လိမ်လည်မှု၊ ခြိမ်းခြောက်မှု သို့မဟုတ် အန္တရာယ်ရှိအကြံပြုချက်'
                        : 'Illegal activity, scam, unsafe advice, or threats',
                  },
                  {
                    id: 'other' as const,
                    icon: 'help',
                    label: language === 'my' ? 'အခြားအကြောင်းအရာ' : 'Other',
                    desc:
                      language === 'my'
                        ? 'Admin မှ စစ်ဆေးပေးစေလိုသည့် တခြားအကြောင်းအရာ'
                        : 'Any other issue that needs Admin review',
                  },
                ] as const
              ).map((opt) => {
                const selected = reportReason === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setReportReason(opt.id)}
                    className={`w-full text-left p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#FFF5F7] border-error/50 ring-1 ring-error/25'
                        : 'bg-light-surface-container-low/70 border-light-outline-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-title-md mt-0.5 ${
                        selected ? 'text-error' : 'text-light-on-surface-variant'
                      }`}
                    >
                      {opt.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="font-label text-label-md font-bold text-light-on-surface">
                        {opt.label}
                      </div>
                      <div className="text-[11px] text-light-on-surface-variant">{opt.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {language === 'my'
                  ? reportReason === 'other'
                    ? 'အသေးစိတ် ရှင်းပြချက် *'
                    : 'အသေးစိတ် မှတ်ချက် (Optional)'
                  : reportReason === 'other'
                  ? 'Please describe the issue *'
                  : 'Additional details (Optional)'}
              </span>
              <textarea
                rows={3}
                maxLength={500}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder={
                  language === 'my'
                    ? 'Admin သိရှိစေလိုသော အချက်အလက်များ ထည့်သွင်းနိုင်ပါသည်...'
                    : 'Explain why this post is violating or harmful...'
                }
                className="px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:bg-white focus:outline-none"
              />
            </label>

            {reportError && (
              <p className="text-label-md text-error" role="alert">
                {reportError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setReportModalPost(null)}
                className="px-4 py-2 rounded-xl bg-light-surface-container border border-light-outline-variant text-label-md font-label font-semibold text-light-on-surface cursor-pointer"
              >
                {language === 'my' ? 'မလုပ်တော့ပါ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={reportSubmitting}
                className="px-4 py-2 rounded-xl bg-error hover:opacity-90 text-white text-label-md font-label font-semibold cursor-pointer disabled:opacity-60"
              >
                {reportSubmitting
                  ? language === 'my'
                    ? 'ပေးပို့နေသည်...'
                    : 'Sending...'
                  : language === 'my'
                  ? 'တိုင်ကြားချက် ပေးပို့မယ်'
                  : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
