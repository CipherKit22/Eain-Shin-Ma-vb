import React from 'react';
import {
  CATEGORY_LABELS,
  formatDigits,
  formatMmk,
  formatRelativeTime,
  type Language,
} from '../i18n/translations';
import { api } from '../services/api';
import type {
  AdminOverviewData,
  AdminUserRecord,
  ForumCategoryId,
  ForumPost,
  MarketItem,
  PostReport,
  PostReportReason,
} from '../types';
import { Avatar } from './Avatar';

interface AdminViewProps {
  language: Language;
  onDeletePost: (postId: string) => Promise<boolean | void> | void;
  onDeleteMarketItem?: (itemId: string) => Promise<boolean | void> | void;
  onShowToast?: (message: string) => void;
}

type AdminTab = 'moderation' | 'market' | 'users';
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
  onDeleteMarketItem,
  onShowToast,
}) => {
  const isMy = language === 'my';
  const [activeTab, setActiveTab] = React.useState<AdminTab>('moderation');
  const [categoryFilter, setCategoryFilter] = React.useState<ForumCategoryId>('all');
  const [onlyReported, setOnlyReported] = React.useState(false);
  const [roleFilter, setRoleFilter] = React.useState<UserRoleFilter>('all');
  const [postSearch, setPostSearch] = React.useState('');
  const [marketSearch, setMarketSearch] = React.useState('');
  const [userSearch, setUserSearch] = React.useState('');

  const [overview, setOverview] = React.useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [dismissingPostId, setDismissingPostId] = React.useState<string | null>(null);
  const [confirmDeleteMarketId, setConfirmDeleteMarketId] = React.useState<string | null>(null);
  const [deletingMarketId, setDeletingMarketId] = React.useState<string | null>(null);

  const loadOverview = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getAdminOverview();
      setOverview(data);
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
  }, [isMy]);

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
        const nextReports = prev.reports.filter((r) => r.postId !== post.id);
        const openReports = nextReports.filter((r) => r.status === 'open');
        const totalComments = nextPosts.reduce(
          (sum, p) => sum + (p.comments?.length ?? 0),
          0
        );
        return {
          ...prev,
          posts: nextPosts,
          reports: nextReports,
          stats: {
            ...prev.stats,
            totalPosts: nextPosts.length,
            totalComments,
            openReportsCount: openReports.length,
            reportedPostsCount: new Set(openReports.map((r) => r.postId)).size,
          },
        };
      });
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDismissReports = async (postId: string) => {
    setDismissingPostId(postId);
    try {
      await api.dismissPostReports(postId);
      setOverview((prev) => {
        if (!prev) return prev;
        const nextReports = prev.reports.map((r) =>
          r.postId === postId && r.status === 'open' ? { ...r, status: 'dismissed' as const } : r
        );
        const openReports = nextReports.filter((r) => r.status === 'open');
        return {
          ...prev,
          reports: nextReports,
          stats: {
            ...prev.stats,
            openReportsCount: openReports.length,
            reportedPostsCount: new Set(openReports.map((r) => r.postId)).size,
          },
        };
      });
      onShowToast?.(
        isMy ? 'တိုင်ကြားချက်များကို ပိတ်သိမ်းပြီးပါပြီ။' : 'Post reports dismissed.'
      );
    } catch {
      onShowToast?.(
        isMy ? 'တိုင်ကြားချက် ပိတ်သိမ်း၍ မရပါ။' : 'Could not dismiss reports.'
      );
    } finally {
      setDismissingPostId(null);
    }
  };

  const handleConfirmDeleteMarket = async (item: MarketItem) => {
    setDeletingMarketId(item.id);
    try {
      let ok: boolean | void = true;
      if (onDeleteMarketItem) {
        ok = await onDeleteMarketItem(item.id);
      } else {
        await api.deleteMarketItem(item.id);
      }
      if (ok === false) return;
      setOverview((prev) => {
        if (!prev) return prev;
        const nextItems = prev.marketItems.filter((m) => m.id !== item.id);
        return {
          ...prev,
          marketItems: nextItems,
          stats: {
            ...prev.stats,
            totalMarketItems: nextItems.length,
          },
        };
      });
      setConfirmDeleteMarketId(null);
    } finally {
      setDeletingMarketId(null);
    }
  };

  const posts = overview?.posts ?? [];
  const marketItems = overview?.marketItems ?? [];
  const reports = overview?.reports ?? [];
  const users = overview?.users ?? [];

  const openReportsByPostId = React.useMemo(() => {
    const map = new Map<string, PostReport[]>();
    for (const r of reports) {
      if (r.status !== 'open') continue;
      const list = map.get(r.postId) ?? [];
      list.push(r);
      map.set(r.postId, list);
    }
    return map;
  }, [reports]);

  const reasonLabels: Record<PostReportReason, string> = {
    violate: isMy ? 'စည်းကမ်းချိုးဖောက်မှု' : 'Rule Violation',
    harmful: isMy ? 'အန္တရာယ်ရှိ / ထိခိုက်စေမှု' : 'Harmful Content',
    other: isMy ? 'အခြားအကြောင်းအရာ' : 'Other',
  };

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

  const filteredPosts = React.useMemo(() => {
    const q = postSearch.trim().toLowerCase();
    return posts
      .filter((p) => {
        if (onlyReported && (openReportsByPostId.get(p.id)?.length ?? 0) === 0) return false;
        if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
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
        const ra = openReportsByPostId.get(a.id)?.length ?? 0;
        const rb = openReportsByPostId.get(b.id)?.length ?? 0;
        if (rb !== ra) return rb - ra;
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      });
  }, [categoryFilter, onlyReported, openReportsByPostId, postSearch, posts]);

  const filteredMarketItems = React.useMemo(() => {
    const q = marketSearch.trim().toLowerCase();
    if (!q) return marketItems;
    return marketItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.sellerName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.locationLabel ?? '').toLowerCase().includes(q)
    );
  }, [marketItems, marketSearch]);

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
        (u.nrc ?? '').toLowerCase().includes(q) ||
        (u.householdId ?? '').toLowerCase().includes(q) ||
        householdMother.toLowerCase().includes(q)
      );
    });
  }, [householdOwnerById, roleFilter, userSearch, users]);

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
  const categoryChips: { id: ForumCategoryId; label: string; count: number }[] = [
    { id: 'all', label: isMy ? 'အားလုံး' : 'All', count: posts.length },
    ...(Object.keys(CATEGORY_LABELS) as Exclude<ForumCategoryId, 'all'>[]).map((id) => ({
      id,
      label: CATEGORY_LABELS[id][language],
      count: posts.filter((p) => p.category === id).length,
    })),
  ];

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
            <h1 className="font-display text-headline-sm sm:text-headline-md text-light-on-surface font-bold">
              {isMy ? 'Admin စီမံခန့်ခွဲမှု ဒက်ရှ်ဘုတ်' : 'Admin Dashboard'}
            </h1>
            <p className="text-body-sm text-light-on-surface-variant mt-0.5">
              {isMy
                ? 'Forum ပို့စ်များကို စစ်ဆေး၍ တရားမဝင်/ရိုင်းစိုင်းသောပို့စ်များကို ဖျက်ပစ်နိုင်ပြီး အသုံးပြုသူအားလုံးကို ကြည့်ရှုနိုင်ပါသည်။'
                : 'Manage forum posts, remove illegal or rude content, and view all registered users across households.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadOverview()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant text-label-md font-label font-semibold text-light-on-surface cursor-pointer disabled:opacity-60 shrink-0 self-start sm:self-center"
        >
          <span className="material-symbols-outlined text-title-md">refresh</span>
          <span>{isMy ? 'ပြန်ဖတ်မယ်' : 'Refresh'}</span>
        </button>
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
            setCategoryFilter('all');
            setOnlyReported((stats?.reportedPostsCount ?? openReportsByPostId.size) > 0);
          }}
          className={`text-left rounded-2xl border p-4 shadow-card cursor-pointer ${
            (stats?.reportedPostsCount ?? openReportsByPostId.size) > 0
              ? 'bg-error/10 border-error/45'
              : 'bg-white border-light-outline-variant hover:border-[#265C52]/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-label-md font-label text-light-on-surface-variant">
              {isMy ? 'Forum ပို့စ် & တိုင်ကြားချက်' : 'Forum Posts & Reports'}
            </span>
            <span className="material-symbols-outlined text-[#3F8A68]">
              {(stats?.reportedPostsCount ?? openReportsByPostId.size) > 0 ? 'flag' : 'forum'}
            </span>
          </div>
          <div className="font-display text-headline-sm font-bold text-light-on-surface tabular-nums mt-1">
            {formatDigits(stats?.totalPosts ?? posts.length, language)}
          </div>
          <p
            className={`text-[11px] mt-1 font-semibold ${
              (stats?.reportedPostsCount ?? openReportsByPostId.size) > 0
                ? 'text-error'
                : 'text-light-on-surface-variant font-normal'
            }`}
          >
            {(stats?.reportedPostsCount ?? openReportsByPostId.size) > 0
              ? isMy
                ? `တိုင်ကြားခံပို့စ် ${formatDigits(stats?.reportedPostsCount ?? openReportsByPostId.size, 'my')} ခု`
                : `${stats?.reportedPostsCount ?? openReportsByPostId.size} reported post(s)`
              : isMy
              ? 'တိုင်ကြားချက် မရှိပါ'
              : 'No open reports'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('market')}
          className="text-left rounded-2xl bg-white border border-light-outline-variant p-4 shadow-card hover:border-[#265C52]/40 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-label-md font-label text-light-on-surface-variant">
              {isMy ? 'ဈေးပို့စ်များ' : 'Market Posts'}
            </span>
            <span className="material-symbols-outlined text-[#D96B83]">storefront</span>
          </div>
          <div className="font-display text-headline-sm font-bold text-light-on-surface tabular-nums mt-1">
            {formatDigits(stats?.totalMarketItems ?? marketItems.length, language)}
          </div>
          <p className="text-[11px] text-light-on-surface-variant mt-1">
            {isMy ? 'မျှဝေဈေး ပို့စ်များ စီမံရန်' : 'Manage & delete listings'}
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
            <span>{isMy ? 'Forum ပို့စ် စီမံခန့်ခွဲမှု' : 'Manage Forum Posts'}</span>
            {openReportsByPostId.size > 0 ? (
              <span className="px-1.5 py-0.5 rounded-full bg-error text-white text-[10px] font-bold tabular-nums">
                {formatDigits(openReportsByPostId.size, language)}
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded-full bg-light-surface-container text-light-on-surface text-[10px] font-bold tabular-nums">
                {formatDigits(posts.length, language)}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'market'}
            onClick={() => setActiveTab('market')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-label text-label-md font-semibold cursor-pointer transition-colors ${
              activeTab === 'market'
                ? 'bg-active-nav-pill'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-title-md">storefront</span>
            <span>{isMy ? 'ဈေးပို့စ် စီမံခန့်ခွဲမှု' : 'Manage Markets'}</span>
            <span className="px-1.5 py-0.5 rounded-full bg-light-surface-container text-light-on-surface text-[10px] font-bold tabular-nums">
              {formatDigits(marketItems.length, language)}
            </span>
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

      {/* TAB 1: MANAGE FORUM POSTS */}
      {activeTab === 'moderation' && (
        <section className="flex flex-col gap-4">
          <div className="rounded-2xl bg-white border border-light-outline-variant p-3.5 sm:p-4 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOnlyReported((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-label-md font-label font-semibold cursor-pointer border transition-colors ${
                  onlyReported
                    ? 'bg-error text-white border-error'
                    : openReportsByPostId.size > 0
                    ? 'bg-error/10 text-error border-error/35 hover:bg-error/15'
                    : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">flag</span>
                <span>{isMy ? 'တိုင်ကြားခံပို့စ်များ' : 'Reported'}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                    onlyReported ? 'bg-white/25 text-white' : 'bg-white text-error'
                  }`}
                >
                  {formatDigits(openReportsByPostId.size, language)}
                </span>
              </button>
              {categoryChips.map((chip) => {
                const active = categoryFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setCategoryFilter(chip.id)}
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

            <div className="relative w-full lg:w-72 shrink-0">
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
                const postReports = openReportsByPostId.get(post.id) ?? [];
                const isConfirming = confirmDeleteId === post.id;
                const isDeleting = deletingId === post.id;
                const isDismissing = dismissingPostId === post.id;

                return (
                  <article
                    key={post.id}
                    className={`rounded-2xl bg-white border p-4 sm:p-5 shadow-card flex flex-col gap-3 ${
                      postReports.length > 0
                        ? 'border-error/55 ring-1 ring-error/20'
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
                      {postReports.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error/15 border border-error/30 text-error text-[11px] font-label font-bold shrink-0">
                          <span className="material-symbols-outlined text-[14px]">flag</span>
                          <span>
                            {formatDigits(postReports.length, language)}{' '}
                            {isMy ? 'ခု တိုင်ကြားထား' : 'Report(s)'}
                          </span>
                        </span>
                      )}
                    </div>

                    {postReports.length > 0 && (
                      <div className="rounded-xl bg-error/10 border border-error/25 p-3 flex flex-col gap-2">
                        <div className="text-label-sm font-label font-bold text-error flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[16px]">report</span>
                          <span>
                            {isMy ? 'အသုံးပြုသူများ၏ တိုင်ကြားချက်များ' : 'User Reports'}
                          </span>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          {postReports.map((rep) => (
                            <div
                              key={rep.id}
                              className="text-[12px] bg-white/85 rounded-lg px-2.5 py-1.5 border border-error/20 flex flex-wrap items-center gap-2"
                            >
                              <span className="px-2 py-0.5 rounded-full bg-error text-white text-[10px] font-label font-bold">
                                {reasonLabels[rep.reason]}
                              </span>
                              <span className="font-semibold text-light-on-surface">
                                {rep.reporterName}
                              </span>
                              {rep.details && (
                                <span className="text-light-on-surface-variant">
                                  — {rep.details}
                                </span>
                              )}
                            </div>
                          ))}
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
                      <div>
                        {postReports.length > 0 && (
                          <button
                            type="button"
                            disabled={isDismissing}
                            onClick={() => void handleDismissReports(post.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant text-label-md font-label font-semibold text-light-on-surface cursor-pointer disabled:opacity-60"
                          >
                            <span className="material-symbols-outlined text-[16px]">check_circle</span>
                            <span>
                              {isDismissing
                                ? isMy
                                  ? 'ပိတ်သိမ်းနေသည်...'
                                  : 'Dismissing...'
                                : isMy
                                ? 'တိုင်ကြားချက် ပိတ်သိမ်းမယ်'
                                : 'Dismiss Reports'}
                            </span>
                          </button>
                        )}
                      </div>
                      {isConfirming ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-label-sm font-semibold text-error">
                            {isMy
                              ? 'တရားမဝင်/ရိုင်းစိုင်းသောပို့စ်ဖြစ်၍ ဖျက်မှာ သေချာပါသလား?'
                              : 'Delete this post?'}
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
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-error/10 text-error border border-error/25 hover:bg-error hover:text-white text-label-md font-label font-semibold cursor-pointer transition-colors"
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

      {/* TAB 2: MANAGE MARKET POSTS */}
      {activeTab === 'market' && (
        <section className="flex flex-col gap-4">
          <div className="rounded-2xl bg-white border border-light-outline-variant p-3.5 sm:p-4 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[#D96B83]">storefront</span>
              <span className="font-label text-label-lg font-bold text-light-on-surface">
                {isMy
                  ? `မိခင်များ မျှဝေဈေး ပို့စ်များ (${formatDigits(filteredMarketItems.length, 'my')})`
                  : `All Market Listings (${filteredMarketItems.length})`}
              </span>
            </div>

            <div className="relative w-full sm:w-72 shrink-0">
              <span className="material-symbols-outlined text-title-md text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="search"
                value={marketSearch}
                onChange={(e) => setMarketSearch(e.target.value)}
                placeholder={
                  isMy ? 'ပစ္စည်းအမည်၊ ရောင်းသူ၊ မြို့နယ် ရှာမယ်...' : 'Search item, seller, area...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {loading && marketItems.length === 0 ? (
            <div className="rounded-2xl bg-white border border-light-outline-variant p-10 text-center text-light-on-surface-variant">
              {isMy ? 'ဈေးပို့စ်များ ဖတ်ယူနေပါသည်...' : 'Loading market listings...'}
            </div>
          ) : filteredMarketItems.length === 0 ? (
            <div className="rounded-2xl bg-white border border-light-outline-variant p-10 text-center text-light-on-surface-variant">
              {isMy ? 'ဈေးပို့စ် မတွေ့ပါ။' : 'No market listings found.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMarketItems.map((item) => {
                const isConfirming = confirmDeleteMarketId === item.id;
                const isDeleting = deletingMarketId === item.id;
                const priceDisplay =
                  item.priceType === 'free'
                    ? isMy
                      ? 'အခမဲ့ (Free)'
                      : 'FREE'
                    : item.priceType === 'custom' && item.priceMmk
                    ? formatMmk(item.priceMmk, language)
                    : item.priceNote || (isMy ? 'အခြား' : 'Other');

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl bg-white border border-light-outline-variant p-4 shadow-card flex flex-col gap-3"
                  >
                    <div className="flex gap-3">
                      {item.photos[0] ? (
                        <img
                          src={item.photos[0]}
                          alt={item.title}
                          className="w-20 h-20 rounded-xl object-cover border border-light-outline-variant shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant shrink-0">
                          <span className="material-symbols-outlined">inventory_2</span>
                        </div>
                      )}

                      <div className="min-w-0 flex-1 flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-[#265C52] text-white text-[10px] font-label font-bold">
                            {priceDisplay}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-tag-bg text-tag-text text-[10px] font-label font-semibold">
                            {item.condition}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-[10px] font-label font-semibold">
                            {item.status}
                          </span>
                        </div>
                        <h3 className="font-display text-title-md font-bold text-light-on-surface truncate">
                          {item.title}
                        </h3>
                        <p className="text-[11px] text-light-on-surface-variant">
                          {item.sellerName} ({item.sellerHandle}) •{' '}
                          {formatRelativeTime(item.createdAt, 'ယခုလေးတင်', language)}
                        </p>
                      </div>
                    </div>

                    <p className="text-body-sm text-light-on-surface-variant line-clamp-2 whitespace-pre-line">
                      {item.description}
                    </p>

                    <div className="pt-2.5 border-t border-light-outline-variant flex items-center justify-between gap-2">
                      <span className="text-[11px] font-label text-light-on-surface-variant">
                        {formatDigits(item.photos.length, language)}{' '}
                        {isMy ? 'ပုံ' : 'photo(s)'}
                        {item.locationLabel ? ` • ${item.locationLabel}` : ''}
                      </span>

                      {isConfirming ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleConfirmDeleteMarket(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-error text-white text-label-sm font-label font-semibold cursor-pointer disabled:opacity-60"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              delete_forever
                            </span>
                            <span>
                              {isDeleting
                                ? isMy
                                  ? 'ဖျက်နေသည်...'
                                  : 'Deleting...'
                                : isMy
                                ? 'ဖျက်မည်'
                                : 'Confirm'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteMarketId(null)}
                            className="px-2.5 py-1.5 rounded-xl bg-light-surface-container text-label-sm font-label cursor-pointer"
                          >
                            {isMy ? 'မလုပ်တော့ပါ' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMarketId(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-error/10 text-error border border-error/25 hover:bg-error hover:text-white text-label-sm font-label font-semibold cursor-pointer transition-colors"
                        >
                          <span className="material-symbols-outlined text-[15px]">delete</span>
                          <span>{isMy ? 'ဈေးပို့စ်ဖျက်မယ်' : 'Delete Listing'}</span>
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

      {/* TAB 3: ALL USERS DIRECTORY */}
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
                            <div>{contactDisplay}</div>
                            {u.nrc && (
                              <div className="text-[11px] text-light-on-surface-variant">
                                NRC: {u.nrc}
                              </div>
                            )}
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
                          {u.nrc && (
                            <span className="font-mono text-[11px] text-light-on-surface-variant block">
                              NRC: {u.nrc}
                            </span>
                          )}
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
