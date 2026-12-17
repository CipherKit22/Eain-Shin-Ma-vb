import React from 'react';
import { formatDigits, formatRelativeTime, type Language } from '../i18n/translations';
import { api } from '../services/api';
import type {
  AdminOverviewData,
  AdminUserRecord,
  ForumPost,
  PostModerationResult,
} from '../types';
import { Avatar } from './Avatar';

interface AdminViewProps {
  language: Language;
  onDeletePost: (postId: string) => Promise<boolean | void> | void;
  onShowToast?: (message: string) => void;
}

type AdminTab = 'moderation' | 'users';
type PostFilter = 'all' | 'flagged' | 'illegal' | 'rude' | 'safe';
type UserRoleFilter = 'all' | 'mother' | 'member' | 'admin';

function formatShortDate(iso: string | undefined, language: Language): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const formatted = d.toLocaleDateString(language === 'my' ? 'en-GB' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  return formatDigits(formatted, language);
}

export const AdminView: React.FC<AdminViewProps> = ({
  language,
  onDeletePost,
  onShowToast,
}) => {
  const isMy = language === 'my';
  const [activeTab, setActiveTab] = React.useState<AdminTab>('moderation');
  const [postFilter, setPostFilter] = React.useState<PostFilter>('all');
  const [roleFilter, setRoleFilter] = React.useState<UserRoleFilter>('all');
  const [postSearch, setPostSearch] = React.useState('');
  const [userSearch, setUserSearch] = React.useState('');

  const [overview, setOverview] = React.useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [moderationByPost, setModerationByPost] = React.useState<
    Record<string, PostModerationResult>
  >({});
  const [scanningPosts, setScanningPosts] = React.useState(false);
  const [scanningPostId, setScanningPostId] = React.useState<string | null>(null);
  const [usedGemini, setUsedGemini] = React.useState<boolean | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const scannedIdsRef = React.useRef<Set<string>>(new Set());

  const runAiScan = React.useCallback(
    async (postIds?: string[], announce = false) => {
      if (postIds && postIds.length === 1) {
        setScanningPostId(postIds[0]);
      } else {
        setScanningPosts(true);
      }
      try {
        const res = await api.moderatePosts({
          postIds,
          useAi: true,
          language,
        });
        setUsedGemini(res.usedGemini);
        setModerationByPost((prev) => ({ ...prev, ...res.results }));
        for (const id of Object.keys(res.results)) {
          scannedIdsRef.current.add(id);
        }
        if (announce && onShowToast) {
          const flagged = Object.values(res.results).filter(
            (r) => r.status === 'illegal' || r.status === 'rude'
          ).length;
          onShowToast(
            isMy
              ? `AI စစ်ဆေးမှုပြီးစီးပါပြီ (${formatDigits(res.scannedCount, 'my')} ပို့စ်၊ သတိပေးချက် ${formatDigits(flagged, 'my')} ခု)`
              : `AI scan finished (${res.scannedCount} posts checked, ${flagged} flagged).`
          );
        }
      } catch (err) {
        if (announce && onShowToast) {
          onShowToast(
            err instanceof Error
              ? err.message
              : isMy
              ? 'AI စစ်ဆေးမှု မအောင်မြင်ပါ။'
              : 'AI moderation scan failed.'
          );
        }
      } finally {
        setScanningPosts(false);
        setScanningPostId(null);
      }
    },
    [isMy, language, onShowToast]
  );

  const loadOverview = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getAdminOverview();
      setOverview(data);

      const unscannedIds = data.posts
        .map((p) => p.id)
        .filter((id) => !scannedIdsRef.current.has(id));
      if (unscannedIds.length > 0) {
        void runAiScan(unscannedIds, false);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : isMy
          ? 'Admin အချက်အလက်များ ဖတ်ယူ၍ မရပါ။'
          : 'Failed to load Admin overview.'
      );
    } finally {
      setLoading(false);
    }
  }, [isMy, runAiScan]);

  React.useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleConfirmDelete = async (post: ForumPost) => {
    setDeletingId(post.id);
    try {
      const deleted = await onDeletePost(post.id);
      if (deleted === false) return;
      setOverview((prev) => {
        if (!prev) return prev;
        const nextPosts = prev.posts.filter((p) => p.id !== post.id);
        const totalComments = nextPosts.reduce(
          (sum, p) => sum + (p.comments?.length ?? 0),
          0
        );
        return {
          ...prev,
          posts: nextPosts,
          stats: {
            ...prev.stats,
            totalPosts: nextPosts.length,
            totalComments,
          },
        };
      });
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const posts = overview?.posts ?? [];
  const users = overview?.users ?? [];

  // Map each householdId -> Mother's name for quick family identification in Users directory
  const householdOwnerById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const u of users) {
      if (u.householdId && u.systemRole === 'mother') {
        map.set(u.householdId, u.name);
      }
    }
    return map;
  }, [users]);

  const flaggedCounts = React.useMemo(() => {
    let illegal = 0;
    let rude = 0;
    let safe = 0;
    for (const p of posts) {
      const m = moderationByPost[p.id];
      if (!m) continue;
      if (m.status === 'illegal') illegal += 1;
      else if (m.status === 'rude') rude += 1;
      else safe += 1;
    }
    return {
      illegal,
      rude,
      flagged: illegal + rude,
      safe,
    };
  }, [moderationByPost, posts]);

  const filteredPosts = React.useMemo(() => {
    const q = postSearch.trim().toLowerCase();
    const severityOrder: Record<string, number> = {
      illegal: 0,
      rude: 1,
      unscanned: 2,
      safe: 3,
    };

    return posts
      .filter((p) => {
        const mod = moderationByPost[p.id];
        const status = mod?.status ?? 'unscanned';
        if (postFilter === 'flagged' && status !== 'illegal' && status !== 'rude') return false;
        if (postFilter === 'illegal' && status !== 'illegal') return false;
        if (postFilter === 'rude' && status !== 'rude') return false;
        if (postFilter === 'safe' && status !== 'safe') return false;

        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.body.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          p.authorHandle.toLowerCase().includes(q) ||
          p.categoryLabel.toLowerCase().includes(q) ||
          p.tags.some((tag) => tag.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const sa = moderationByPost[a.id]?.status ?? 'unscanned';
        const sb = moderationByPost[b.id]?.status ?? 'unscanned';
        const diff = (severityOrder[sa] ?? 2) - (severityOrder[sb] ?? 2);
        if (diff !== 0) return diff;
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      });
  }, [moderationByPost, postFilter, postSearch, posts]);

  const filteredUsers = React.useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.systemRole !== roleFilter) return false;
      if (!q) return true;
      const householdMother = u.householdId ? householdOwnerById.get(u.householdId) ?? '' : '';
      return (
        u.name.toLowerCase().includes(q) ||
        u.roleLabel.toLowerCase().includes(q) ||
        u.handle.toLowerCase().includes(q) ||
        (u.loginId ?? '').toLowerCase().includes(q) ||
        (u.email ?? '').toLowerCase().includes(q) ||
        (u.phone ?? '').toLowerCase().includes(q) ||
        (u.householdId ?? '').toLowerCase().includes(q) ||
        householdMother.toLowerCase().includes(q)
      );
    });
  }, [householdOwnerById, roleFilter, userSearch, users]);

  const renderModerationBadge = (postId: string) => {
    const isScanningThis = scanningPostId === postId || (scanningPosts && !moderationByPost[postId]);
    if (isScanningThis) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface-variant text-[11px] font-label font-semibold">
          <span className="w-3 h-3 rounded-full border-2 border-[#265C52] border-t-transparent animate-loader-ring" />
          {isMy ? 'AI စစ်ဆေးနေသည်...' : 'AI scanning...'}
        </span>
      );
    }

    const mod = moderationByPost[postId];
    if (!mod) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface-variant text-[11px] font-label font-semibold">
          <span className="material-symbols-outlined text-[14px]">schedule</span>
          {isMy ? 'မစစ်ဆေးရသေး' : 'Pending scan'}
        </span>
      );
    }

    if (mod.status === 'illegal') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error/15 border border-error/30 text-error text-[11px] font-label font-bold">
          <span className="material-symbols-outlined text-[14px]">gavel</span>
          <span>
            {isMy ? 'တရားမဝင် / အန္တရာယ်' : 'Illegal / Harmful'} (
            {formatDigits(mod.confidence, language)}%)
          </span>
        </span>
      );
    }

    if (mod.status === 'rude') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-status-yellow-bg border border-status-yellow/40 text-status-yellow-text text-[11px] font-label font-bold">
          <span className="material-symbols-outlined text-[14px]">report</span>
          <span>
            {isMy ? 'ရိုင်းစိုင်း / မသင့်လျော်' : 'Rude / Abusive'} (
            {formatDigits(mod.confidence, language)}%)
          </span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-status-green-bg border border-status-green/30 text-status-green-text text-[11px] font-label font-semibold">
        <span className="material-symbols-outlined text-[14px]">verified_user</span>
        <span>
          {isMy ? 'ဘေးကင်းသည်' : 'Safe'} ({formatDigits(mod.confidence, language)}%)
        </span>
      </span>
    );
  };

  const renderRoleBadge = (user: AdminUserRecord) => {
    if (user.systemRole === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#265C52] text-white text-[11px] font-label font-semibold">
          <span className="material-symbols-outlined text-[13px]">shield_person</span>
          Admin
        </span>
      );
    }
    if (user.systemRole === 'mother') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F9DDE4] text-[#7A3045] text-[11px] font-label font-semibold">
          <span className="material-symbols-outlined text-[13px]">favorite</span>
          {isMy ? 'မိခင်' : 'Mother'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F3EC] text-[#1B463E] text-[11px] font-label font-semibold">
        <span className="material-symbols-outlined text-[13px]">group</span>
        {user.roleLabel || (isMy ? 'မိသားစုဝင်' : 'Member')}
      </span>
    );
  };

  const stats = overview?.stats;

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 pb-24 md:pb-10 flex flex-col gap-5">
      {/* Admin Hero Header */}
      <section className="rounded-2xl bg-white border border-light-outline-variant p-4 sm:p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#265C52] to-[#1B463E] text-white flex items-center justify-center shrink-0 shadow-sm">
            <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
              admin_panel_settings
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-headline-sm sm:text-headline-md text-light-on-surface font-bold">
                {isMy ? 'Admin စီမံခန့်ခွဲမှု ဒက်ရှ်ဘုတ်' : 'Admin Moderation Dashboard'}
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container text-[11px] font-label font-semibold">
                <span className="material-symbols-outlined text-[13px]">auto_awesome</span>
                {usedGemini === false
                  ? isMy
                    ? 'Safety Rules Active'
                    : 'Safety Rules Active'
                  : isMy
                  ? 'Gemini AI အလိုအလျောက်စစ်ဆေးမှု'
                  : 'Gemini AI Auto-Detection'}
              </span>
            </div>
            <p className="text-body-sm text-light-on-surface-variant mt-0.5">
              {isMy
                ? 'Forum ပို့စ်များကို AI ဖြင့် အလိုအလျောက်စစ်ဆေး၍ တရားမဝင်/ရိုင်းစိုင်းသောပို့စ်များကို ဖျက်ပစ်နိုင်ပြီး အသုံးပြုသူအားလုံးကို ကြည့်ရှုနိုင်ပါသည်။'
                : 'Auto-detect illegal or rude forum posts with AI, delete policy violations, and view all registered users across households.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant text-label-md font-label font-semibold text-light-on-surface cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-title-md">refresh</span>
            <span>{isMy ? 'ပြန်ဖတ်မယ်' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            disabled={scanningPosts || posts.length === 0}
            onClick={() => void runAiScan(undefined, true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#265C52] hover:bg-[#1B463E] text-white text-label-md font-label font-semibold cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-title-md">auto_awesome</span>
            <span>
              {scanningPosts
                ? isMy
                  ? 'AI စစ်ဆေးနေသည်...'
                  : 'Scanning...'
                : isMy
                ? 'AI ဖြင့် အားလုံးစစ်မယ်'
                : 'AI Scan All Posts'}
            </span>
          </button>
        </div>
      </section>

      {loadError && (
        <div
          role="alert"
          className="rounded-2xl bg-error/10 border border-error/30 px-4 py-3 text-error text-label-md flex items-center justify-between gap-3"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="px-3 py-1 rounded-lg bg-error text-white text-label-sm font-semibold cursor-pointer"
          >
            {isMy ? 'ထပ်စမ်းမယ်' : 'Retry'}
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className="text-left rounded-2xl bg-white border border-light-outline-variant p-4 shadow-card hover:border-[#265C52]/40 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-label-md font-label text-light-on-surface-variant">
              {isMy ? 'အသုံးပြုသူ စုစုပေါင်း' : 'Total Users'}
            </span>
            <span className="material-symbols-outlined text-[#265C52]">group</span>
          </div>
          <div className="font-display text-headline-sm font-bold text-light-on-surface tabular-nums mt-1">
            {formatDigits(stats?.totalUsers ?? users.length, language)}
          </div>
          <p className="text-[11px] text-light-on-surface-variant mt-1">
            {isMy
              ? `မိခင် ${formatDigits(stats?.mothers ?? 0, 'my')} • မိသားစုဝင် ${formatDigits(stats?.members ?? 0, 'my')}`
              : `${stats?.mothers ?? 0} Mothers • ${stats?.members ?? 0} Members`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('moderation');
            setPostFilter('all');
          }}
          className="text-left rounded-2xl bg-white border border-light-outline-variant p-4 shadow-card hover:border-[#265C52]/40 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-label-md font-label text-light-on-surface-variant">
              {isMy ? 'Forum ပို့စ်များ' : 'Forum Posts'}
            </span>
            <span className="material-symbols-outlined text-[#3F8A68]">forum</span>
          </div>
          <div className="font-display text-headline-sm font-bold text-light-on-surface tabular-nums mt-1">
            {formatDigits(stats?.totalPosts ?? posts.length, language)}
          </div>
          <p className="text-[11px] text-light-on-surface-variant mt-1">
            {isMy
              ? `မှတ်ချက် ${formatDigits(stats?.totalComments ?? 0, 'my')} ခု`
              : `${stats?.totalComments ?? 0} total comments`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('moderation');
            setPostFilter('flagged');
          }}
          className={`text-left rounded-2xl border p-4 shadow-card cursor-pointer ${
            flaggedCounts.flagged > 0
              ? 'bg-error/10 border-error/45'
              : 'bg-white border-light-outline-variant'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-label-md font-label text-light-on-surface-variant">
              {isMy ? 'AI တွေ့ရှိသည့် ပြဿနာပို့စ်' : 'AI Flagged Posts'}
            </span>
            <span className="material-symbols-outlined text-[#D96B83]">shield_with_heart</span>
          </div>
          <div
            className={`font-display text-headline-sm font-bold tabular-nums mt-1 ${
              flaggedCounts.flagged > 0 ? 'text-error' : 'text-light-on-surface'
            }`}
          >
            {formatDigits(flaggedCounts.flagged, language)}
          </div>
          <p className="text-[11px] text-light-on-surface-variant mt-1">
            {isMy
              ? `တရားမဝင် ${formatDigits(flaggedCounts.illegal, 'my')} • ရိုင်းစိုင်း ${formatDigits(flaggedCounts.rude, 'my')}`
              : `${flaggedCounts.illegal} Illegal • ${flaggedCounts.rude} Rude`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className="text-left rounded-2xl bg-white border border-light-outline-variant p-4 shadow-card hover:border-[#265C52]/40 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-label-md font-label text-light-on-surface-variant">
              {isMy ? 'မိသားစု အိမ်ထောင်စုများ' : 'Households'}
            </span>
            <span className="material-symbols-outlined text-[#B77D24]">home</span>
          </div>
          <div className="font-display text-headline-sm font-bold text-light-on-surface tabular-nums mt-1">
            {formatDigits(stats?.households ?? 0, language)}
          </div>
          <p className="text-[11px] text-light-on-surface-variant mt-1">
            {isMy ? 'သီးခြားမိသားစုအကောင့်များ' : 'Distinct family spaces'}
          </p>
        </button>
      </section>

      {/* Main Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Admin sections"
          className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white border border-light-outline-variant shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'moderation'}
            onClick={() => setActiveTab('moderation')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-label text-label-md font-semibold cursor-pointer transition-colors ${
              activeTab === 'moderation'
                ? 'bg-active-nav-pill'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-title-md">policy</span>
            <span>{isMy ? 'Forum ပို့စ် စီမံခန့်ခွဲမှု' : 'Forum Moderation'}</span>
            {flaggedCounts.flagged > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-error text-white text-[10px] font-bold tabular-nums">
                {formatDigits(flaggedCounts.flagged, language)}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'users'}
            onClick={() => setActiveTab('users')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-label text-label-md font-semibold cursor-pointer transition-colors ${
              activeTab === 'users'
                ? 'bg-active-nav-pill'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-title-md">manage_accounts</span>
            <span>{isMy ? 'အသုံးပြုသူများ အားလုံး' : 'All Users'}</span>
            <span className="px-1.5 py-0.5 rounded-full bg-light-surface-container text-light-on-surface text-[10px] font-bold tabular-nums">
              {formatDigits(users.length, language)}
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: FORUM MODERATION */}
      {activeTab === 'moderation' && (
        <section className="flex flex-col gap-4">
          <div className="rounded-2xl bg-white border border-light-outline-variant p-3.5 sm:p-4 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: isMy ? 'အားလုံး' : 'All', count: posts.length },
                  {
                    id: 'flagged',
                    label: isMy ? 'AI သတိပေး' : 'AI Flagged',
                    count: flaggedCounts.flagged,
                  },
                  { id: 'illegal', label: isMy ? 'တရားမဝင်' : 'Illegal', count: flaggedCounts.illegal },
                  { id: 'rude', label: isMy ? 'ရိုင်းစိုင်း' : 'Rude', count: flaggedCounts.rude },
                  { id: 'safe', label: isMy ? 'ဘေးကင်း' : 'Safe', count: flaggedCounts.safe },
                ] as const
              ).map((chip) => {
                const active = postFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setPostFilter(chip.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-label-md font-label font-semibold cursor-pointer border transition-colors ${
                      active
                        ? 'bg-[#265C52] text-white border-[#265C52]'
                        : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-white text-light-on-surface-variant'
                      }`}
                    >
                      {formatDigits(chip.count, language)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <span className="material-symbols-outlined text-title-md text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="search"
                value={postSearch}
                onChange={(e) => setPostSearch(e.target.value)}
                placeholder={
                  isMy ? 'ပို့စ်ခေါင်းစဉ်၊ အကြောင်းအရာ၊ ရေးသူ...' : 'Search posts, authors, tags...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {loading && posts.length === 0 ? (
            <div className="rounded-2xl bg-white border border-light-outline-variant p-10 text-center text-light-on-surface-variant">
              {isMy ? 'ပို့စ်များကို ဖတ်ယူနေပါသည်...' : 'Loading forum posts...'}
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="rounded-2xl bg-white border border-light-outline-variant p-10 text-center text-light-on-surface-variant">
              {isMy
                ? 'ရွေးချယ်ထားသော စစ်ထုတ်မှုအတွက် ပို့စ်မတွေ့ပါ။'
                : 'No forum posts match the current filter.'}
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              {filteredPosts.map((post) => {
                const mod = moderationByPost[post.id];
                const isViolation = mod?.status === 'illegal' || mod?.status === 'rude';
                const isConfirming = confirmDeleteId === post.id;
                const isDeleting = deletingId === post.id;

                return (
                  <article
                    key={post.id}
                    className={`rounded-2xl bg-white border p-4 sm:p-5 shadow-card flex flex-col gap-3 ${
                      mod?.status === 'illegal'
                        ? 'border-error/60 ring-1 ring-error/20'
                        : mod?.status === 'rude'
                        ? 'border-[#B77D24]/60 ring-1 ring-[#B77D24]/20'
                        : 'border-light-outline-variant'
                    }`}
                  >
                    {/* Header Row */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          avatarKey={post.avatarKey}
                          alt={post.authorName}
                          className="w-10 h-10 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-label text-label-lg font-bold text-light-on-surface">
                              {post.authorName}
                            </span>
                            <span className="text-label-sm text-light-on-surface-variant">
                              {post.authorHandle}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-tag-bg text-tag-text text-[11px] font-label font-semibold">
                              {post.categoryLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-light-on-surface-variant">
                            {formatRelativeTime(
                              post.createdAt,
                              post.timeLabel,
                              language,
                              post.minutesAgo
                            )}{' '}
                            • {formatDigits(post.comments.length, language)}{' '}
                            {isMy ? 'မှတ်ချက်' : 'comments'} •{' '}
                            {formatDigits(post.likes, language)} {isMy ? 'နှစ်သက်မှု' : 'likes'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {renderModerationBadge(post.id)}
                      </div>
                    </div>

                    {/* AI Detection Explanation Box */}
                    {mod && (
                      <div
                        className={`rounded-xl px-3.5 py-2.5 text-label-md flex items-start gap-2 ${
                          mod.status === 'illegal'
                            ? 'bg-error/10 border border-error/25 text-error'
                            : mod.status === 'rude'
                            ? 'bg-status-yellow-bg border border-status-yellow/35 text-status-yellow-text'
                            : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant'
                        }`}
                      >
                        <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5">
                          {isViolation ? 'warning' : 'auto_awesome'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="font-semibold">
                            {mod.source === 'gemini' ? 'Gemini AI: ' : isMy ? 'Safety Check: ' : 'Safety Check: '}
                          </span>
                          <span>{mod.reason}</span>
                        </div>
                      </div>
                    )}

                    {/* Post Body */}
                    <div className="flex flex-col gap-1.5">
                      <h2 className="font-display text-title-lg font-bold text-light-on-surface">
                        {post.title}
                      </h2>
                      <p className="text-body-md text-light-on-surface whitespace-pre-line leading-relaxed">
                        {post.body}
                      </p>
                      {post.image && (
                        <img
                          src={post.image}
                          alt={post.imageAlt || post.title}
                          className="mt-2 max-h-60 w-auto rounded-xl border border-light-outline-variant object-cover"
                        />
                      )}
                      {post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {post.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded-full bg-light-surface-container text-[11px] font-label text-light-on-surface-variant"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Moderation Action Bar */}
                    <div className="pt-2.5 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={scanningPostId === post.id || scanningPosts}
                        onClick={() => void runAiScan([post.id], true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant text-label-md font-label font-semibold text-light-on-surface cursor-pointer disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
                        <span>{isMy ? 'AI ဖြင့် ပြန်စစ်မယ်' : 'Re-scan with AI'}</span>
                      </button>

                      {isConfirming ? (
                        <div className="flex items-center gap-2">
                          <span className="text-label-sm font-semibold text-error">
                            {isMy ? 'ဤပို့စ်ကို ဖျက်မှာ သေချာပါသလား?' : 'Delete this post?'}
                          </span>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleConfirmDelete(post)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-error hover:opacity-90 text-white text-label-md font-label font-semibold cursor-pointer disabled:opacity-60"
                          >
                            <span className="material-symbols-outlined text-[16px]">delete_forever</span>
                            <span>
                              {isDeleting
                                ? isMy
                                  ? 'ဖျက်နေသည်...'
                                  : 'Deleting...'
                                : isMy
                                ? 'ဖျက်မည်'
                                : 'Confirm Delete'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-1.5 rounded-xl bg-light-surface-container border border-light-outline-variant text-label-md font-label text-light-on-surface cursor-pointer"
                          >
                            {isMy ? 'မလုပ်တော့ပါ' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(post.id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-label-md font-label font-semibold cursor-pointer border transition-colors ${
                            isViolation
                              ? 'bg-error text-white border-error hover:opacity-90'
                              : 'bg-error/10 text-error border-error/25 hover:bg-error hover:text-white'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                          <span>{isMy ? 'ပို့စ်ဖျက်မယ်' : 'Delete Post'}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: ALL USERS DIRECTORY */}
      {activeTab === 'users' && (
        <section className="flex flex-col gap-4">
          <div className="rounded-2xl bg-white border border-light-outline-variant p-3.5 sm:p-4 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: isMy ? 'အားလုံး' : 'All Users', count: users.length },
                  {
                    id: 'mother',
                    label: isMy ? 'မိခင်များ' : 'Mothers',
                    count: users.filter((u) => u.systemRole === 'mother').length,
                  },
                  {
                    id: 'member',
                    label: isMy ? 'မိသားစုဝင်များ' : 'Family Members',
                    count: users.filter((u) => u.systemRole === 'member').length,
                  },
                  {
                    id: 'admin',
                    label: 'Admin',
                    count: users.filter((u) => u.systemRole === 'admin').length,
                  },
                ] as const
              ).map((chip) => {
                const active = roleFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setRoleFilter(chip.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-label-md font-label font-semibold cursor-pointer border transition-colors ${
                      active
                        ? 'bg-[#265C52] text-white border-[#265C52]'
                        : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-white text-light-on-surface-variant'
                      }`}
                    >
                      {formatDigits(chip.count, language)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <span className="material-symbols-outlined text-title-md text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={
                  isMy ? 'အမည်၊ ဖုန်း၊ Login ID၊ မိသားစု ရှာမယ်...' : 'Search name, phone, Login ID...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {loading && users.length === 0 ? (
            <div className="rounded-2xl bg-white border border-light-outline-variant p-10 text-center text-light-on-surface-variant">
              {isMy ? 'အသုံးပြုသူစာရင်း ဖတ်ယူနေပါသည်...' : 'Loading users...'}
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="rounded-2xl bg-white border border-light-outline-variant p-10 text-center text-light-on-surface-variant">
              {isMy ? 'ကိုက်ညီသော အသုံးပြုသူ မတွေ့ပါ။' : 'No users match your search.'}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-light-outline-variant shadow-card overflow-hidden">
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low/80 border-b border-light-outline-variant text-[11px] font-label uppercase tracking-wide text-light-on-surface-variant">
                      <th className="py-3 px-4">{isMy ? 'အသုံးပြုသူ' : 'User'}</th>
                      <th className="py-3 px-4">{isMy ? 'အခန်းကဏ္ဍ' : 'Role'}</th>
                      <th className="py-3 px-4">{isMy ? 'ဆက်သွယ်ရန် / Login ID' : 'Contact / Login ID'}</th>
                      <th className="py-3 px-4">{isMy ? 'မိသားစု' : 'Household'}</th>
                      <th className="py-3 px-4">{isMy ? 'အခြေအနေ' : 'Status'}</th>
                      <th className="py-3 px-4">{isMy ? 'စာရင်းသွင်းရက်' : 'Joined'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant text-body-sm">
                    {filteredUsers.map((u) => {
                      const householdOwner = u.householdId
                        ? householdOwnerById.get(u.householdId)
                        : undefined;
                      const contactDisplay =
                        u.phone || u.email || (u.loginId ? `ID: ${u.loginId}` : '—');
                      return (
                        <tr key={u.id} className="hover:bg-light-surface-container-low/40">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <Avatar avatarKey={u.avatarKey} alt={u.name} className="w-9 h-9 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-label font-bold text-light-on-surface truncate">
                                  {u.name}
                                </div>
                                <div className="text-[11px] text-light-on-surface-variant truncate">
                                  {u.handle}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">{renderRoleBadge(u)}</td>
                          <td className="py-3 px-4 font-mono text-[12px] text-light-on-surface">
                            {contactDisplay}
                          </td>
                          <td className="py-3 px-4 text-label-md text-light-on-surface">
                            {u.systemRole === 'admin' ? (
                              <span className="text-light-on-surface-variant">—</span>
                            ) : householdOwner ? (
                              <span>
                                {isMy ? `${householdOwner} မိသားစု` : `${householdOwner}'s family`}
                              </span>
                            ) : (
                              <span className="font-mono text-[11px] text-light-on-surface-variant">
                                {u.householdId ? `${u.householdId.slice(0, 10)}…` : '—'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-label font-semibold ${
                                u.isRestDay || u.availability === 'rest'
                                  ? 'bg-status-yellow-bg text-status-yellow-text'
                                  : u.availability === 'busy'
                                  ? 'bg-status-red-bg text-status-red-text'
                                  : 'bg-status-green-bg text-status-green-text'
                              }`}
                            >
                              {u.isRestDay || u.availability === 'rest'
                                ? isMy
                                  ? 'အနားယူရက်'
                                  : 'Rest Day'
                                : u.availabilityLabel || u.availability}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[12px] text-light-on-surface-variant">
                            <div>{formatShortDate(u.createdAt, language)}</div>
                            {u.lastSignInAt && (
                              <div className="text-[10px]">
                                {isMy ? 'နောက်ဆုံးဝင်: ' : 'Last: '}
                                {formatShortDate(u.lastSignInAt, language)}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-light-outline-variant">
                {filteredUsers.map((u) => {
                  const householdOwner = u.householdId
                    ? householdOwnerById.get(u.householdId)
                    : undefined;
                  const contactDisplay =
                    u.phone || u.email || (u.loginId ? `ID: ${u.loginId}` : '—');
                  return (
                    <div key={u.id} className="p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar avatarKey={u.avatarKey} alt={u.name} className="w-9 h-9 shrink-0" />
                          <div className="min-w-0">
                            <div className="font-label font-bold text-light-on-surface truncate">
                              {u.name}
                            </div>
                            <div className="text-[11px] text-light-on-surface-variant truncate">
                              {u.handle}
                            </div>
                          </div>
                        </div>
                        {renderRoleBadge(u)}
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[12px] pt-1">
                        <div>
                          <span className="text-light-on-surface-variant block text-[10px]">
                            {isMy ? 'ဆက်သွယ်ရန်' : 'Contact'}
                          </span>
                          <span className="font-mono text-light-on-surface break-all">
                            {contactDisplay}
                          </span>
                        </div>
                        <div>
                          <span className="text-light-on-surface-variant block text-[10px]">
                            {isMy ? 'မိသားစု' : 'Household'}
                          </span>
                          <span className="text-light-on-surface">
                            {u.systemRole === 'admin'
                              ? 'Admin'
                              : householdOwner
                              ? isMy
                                ? `${householdOwner} မိသားစု`
                                : `${householdOwner}'s family`
                              : u.householdId
                              ? `${u.householdId.slice(0, 10)}…`
                              : '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
};
