import React from 'react';
import { AdminView } from './components/AdminView';
import { AlertsView } from './components/AlertsView';
import { AppHeader } from './components/AppHeader';
import { AuthScreen } from './components/AuthModal';
import { CommunityView } from './components/CommunityView';
import { FinanceView } from './components/ExtrasViews';
import { FamilyHistoryView } from './components/FamilyHistoryView';
import { HouseholdView } from './components/HouseholdView';
import { LandingView } from './components/LandingView';
import { MarketView } from './components/MarketView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { DetailModal } from './components/ModalsAndDrawers';
import { ProfileView } from './components/ProfileView';
import { TaskAssistantBubble } from './components/TaskAssistantBubble';
import type { AppTheme } from './components/ThemeToggle';
import { CATEGORY_LABELS, TRANSLATIONS, type Language } from './i18n/translations';
import { APP_LOGO } from './data/images';
import { api } from './services/api';
import {
  SENIOR_MOM_POINT_THRESHOLD,
  computeHouseholdAchievements,
} from './utils/achievements';
import type {
  AppView,
  AuthUser,
  AvailabilityStatus,
  AvatarKey,
  FamilyHistoryItem,
  FamilyLocationShare,
  FamilyMember,
  FinanceBudgetPlan,
  FinanceEntry,
  ForumCategoryId,
  ForumPost,
  GeneratedMemberCredentials,
  HouseholdTask,
  MarketCategory,
  MarketItem,
  MarketItemCondition,
  MarketItemStatus,
  MarketPriceType,
  NotificationItem,
  OccupationRole,
  PostReportReason,
  TaskStatus,
  TimeSlot,
} from './types';

function useUiPreference<T>(
  key: string,
  initialValue: T
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = React.useState<T>(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved) return JSON.parse(saved) as T;
    } catch {
      // Ignore storage errors and use initialValue
    }
    return initialValue;
  });

  React.useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [key, state]);

  return [state, setState];
}

const VALID_VIEWS = new Set<AppView>([
  'admin',
  'community',
  'market',
  'household',
  'history',
  'finance',
  'alerts',
  'profile',
]);

const DEFAULT_BUDGET_PLAN: FinanceBudgetPlan = {
  monthlyBudgetMmk: 600000,
  priorities: {
    Food: 'high',
    Utilities: 'high',
    Education: 'high',
    Household: 'medium',
    Savings: 'medium',
  },
};

type DbStatus = 'idle' | 'loading' | 'ready' | 'not-configured' | 'schema-error';

export default function App() {
  const [language, setLanguage] = useUiPreference<Language>('esm_lang', 'my');
  const [theme, setTheme] = useUiPreference<AppTheme>('esm_theme', 'light');
  const [currentView, setCurrentView] = useUiPreference<AppView>('esm_view', 'community');

  React.useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const t = TRANSLATIONS[language];

  // Auth state (tokens held strictly in memory via api.setAccessToken + HttpOnly cookie)
  const [authUser, setAuthUser] = React.useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = React.useState(true);
  const [unauthScreen, setUnauthScreen] = React.useState<'landing' | 'auth'>('landing');
  const [authInitialMode, setAuthInitialMode] = React.useState<'login' | 'signup'>('login');

  // Live Supabase state (loaded ONLY when authenticated)
  const [members, setMembers] = React.useState<FamilyMember[]>([]);
  const [posts, setPosts] = React.useState<ForumPost[]>([]);
  const [tasks, setTasks] = React.useState<HouseholdTask[]>([]);
  const [history, setHistory] = React.useState<FamilyHistoryItem[]>([]);
  const [financeEntries, setFinanceEntries] = React.useState<FinanceEntry[]>([]);
  const [budgetPlan, setBudgetPlan] = React.useState<FinanceBudgetPlan>(DEFAULT_BUDGET_PLAN);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [locations, setLocations] = React.useState<FamilyLocationShare[]>([]);
  const [marketItems, setMarketItems] = React.useState<MarketItem[]>([]);

  const [generatedCredentials, setGeneratedCredentials] =
    React.useState<GeneratedMemberCredentials | null>(null);
  const [sessionCredentials, setSessionCredentials] = React.useState<
    Record<string, GeneratedMemberCredentials>
  >({});

  const [dbStatus, setDbStatus] = React.useState<DbStatus>('idle');
  const [dbError, setDbError] = React.useState<string | null>(null);

  // Global action & navigation loader animation counter
  const [activeActions, setActiveActions] = React.useState(0);
  const [navLoading, setNavLoading] = React.useState(false);
  const navTimerRef = React.useRef<number | null>(null);

  // Transient UI state
  const [searchQuery, setSearchQuery] = React.useState('');
  const [activeCategory, setActiveCategory] = React.useState<ForumCategoryId>('all');
  const [isComposerOpen, setIsComposerOpen] = React.useState(false);
  const [composerPreset, setComposerPreset] = React.useState<
    'default' | 'photo' | 'poll' | 'anonymous'
  >('default');

  const [activeInfoTopic, setActiveInfoTopic] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const isActionBusy = activeActions > 0 || navLoading;

  const canAccessFullApp = authUser?.role === 'admin' || authUser?.role === 'mother';

  // Strictly lock currentUser to the signed-in account's own member record (no switching)
  const currentUser = React.useMemo(() => {
    if (!authUser) return null;
    return (
      (authUser.memberId ? members.find((m) => m.id === authUser.memberId) : undefined) ??
      members.find((m) => m.id === authUser.id) ??
      members.find((m) => m.authUserId === authUser.id) ??
      null
    );
  }, [authUser, members]);

  const unreadNotifications = notifications.filter((n) => !n.read).length;

  const showToast = React.useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const withActionLoader = React.useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    setActiveActions((c) => c + 1);
    try {
      return await fn();
    } finally {
      setActiveActions((c) => Math.max(0, c - 1));
    }
  }, []);

  React.useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  const lastPostsRefreshRef = React.useRef<number>(0);
  const lastWorkspaceSyncRef = React.useRef<number>(0);

  const refreshPosts = React.useCallback((force = false) => {
    if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'mother')) return;
    const now = Date.now();
    if (!force && now - lastPostsRefreshRef.current < 5000) return;
    lastPostsRefreshRef.current = now;
    api
      .getPosts()
      .then((res) => {
        if (Array.isArray(res.posts)) {
          setPosts(res.posts);
        }
      })
      .catch(() => {});
  }, [authUser]);

  const refreshHistory = React.useCallback(() => {
    api
      .getHistory()
      .then((res) => {
        if (Array.isArray(res.history)) {
          setHistory(res.history);
        }
      })
      .catch(() => {});
  }, []);

  const clearSessionData = React.useCallback(() => {
    api.setAccessToken(null);
    setAuthUser(null);
    setMembers([]);
    setPosts([]);
    setTasks([]);
    setHistory([]);
    setFinanceEntries([]);
    setBudgetPlan(DEFAULT_BUDGET_PLAN);
    setNotifications([]);
    setLocations([]);
    setMarketItems([]);
    setGeneratedCredentials(null);
    setSessionCredentials({});
    setDbStatus('idle');
    setCurrentView('community');
    setUnauthScreen('landing');
    setIsComposerOpen(false);
  }, [setCurrentView]);

  const syncWorkspaceInBackground = React.useCallback(
    (force = false) => {
      if (!authUser) return;
      const now = Date.now();
      if (!force && now - lastWorkspaceSyncRef.current < 6000) return;
      lastWorkspaceSyncRef.current = now;
      api
        .bootstrap()
        .then((res) => {
          if (res.unauthorized) {
            clearSessionData();
            return;
          }
          if (!res.configured || !res.schemaReady || !res.data) return;
          setDbStatus('ready');
          setDbError(null);
          setMembers(res.data.members);
          setPosts(res.data.posts);
          setTasks(res.data.tasks);
          setHistory(res.data.history);
          setFinanceEntries(res.data.financeEntries);
          if (res.data.budgetPlan) {
            setBudgetPlan(res.data.budgetPlan);
          }
          setNotifications(res.data.notifications);
          if (Array.isArray(res.data.locations)) {
            setLocations(res.data.locations);
          }
          if (Array.isArray(res.data.marketItems)) {
            setMarketItems(res.data.marketItems);
          }
        })
        .catch(() => {});
    },
    [authUser, clearSessionData]
  );

  const pushNotification = React.useCallback(
    (title: string, body: string, targetView: AppView) => {
      const created: NotificationItem = {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title,
        body,
        timeLabel: language === 'my' ? 'ယခုလေးတင်' : 'Just now',
        createdAt: new Date().toISOString(),
        read: false,
        targetView,
      };
      setNotifications((prev) => [created, ...prev]);
      api.createNotification(created).catch(() => {});
    },
    [language]
  );

  const loadDatabase = React.useCallback(async () => {
    setDbStatus('loading');
    setDbError(null);
    const res = await api.bootstrap();
    if (res.unauthorized) {
      clearSessionData();
      return;
    }
    if (!res.configured) {
      setDbStatus('not-configured');
      setDbError(res.error ?? null);
      return;
    }
    if (!res.schemaReady || !res.data) {
      setDbStatus('schema-error');
      setDbError(res.error ?? null);
      return;
    }
    setDbStatus('ready');
    lastWorkspaceSyncRef.current = Date.now();
    setMembers(res.data.members);
    setPosts(res.data.posts);
    setTasks(res.data.tasks);
    setHistory(res.data.history);
    setFinanceEntries(res.data.financeEntries);
    if (res.data.budgetPlan) {
      setBudgetPlan(res.data.budgetPlan);
    }
    setNotifications(res.data.notifications);
    setLocations(res.data.locations ?? []);
    setMarketItems(res.data.marketItems ?? []);
  }, [clearSessionData]);

  React.useEffect(() => {
    try {
      window.localStorage.removeItem('esm_user_id');
    } catch {
      // Ignore storage errors
    }
    let active = true;
    (async () => {
      setAuthLoading(true);
      const meRes = await api.getMe();
      if (!active) return;
      if (meRes.authenticated && meRes.user) {
        api.setAccessToken(meRes.token ?? null);
        setAuthUser(meRes.user);
        await loadDatabase();
      } else {
        api.setAccessToken(null);
        setAuthUser(null);
      }
      if (active) setAuthLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadDatabase]);

  // Enforce valid & role-permitted view whenever authUser or currentView changes
  React.useEffect(() => {
    if (!authUser) return;
    if (!VALID_VIEWS.has(currentView)) {
      setCurrentView(authUser.role === 'admin' ? 'admin' : canAccessFullApp ? 'community' : 'household');
      return;
    }
    if (authUser.role !== 'admin' && currentView === 'admin') {
      setCurrentView(canAccessFullApp ? 'community' : 'household');
      return;
    }
    if (
      authUser.role === 'member' &&
      (currentView === 'community' || currentView === 'market' || currentView === 'finance')
    ) {
      setCurrentView('household');
    }
  }, [authUser, currentView, canAccessFullApp, setCurrentView]);

  React.useEffect(() => {
    if (!authUser) return;
    const handleFocus = () => {
      syncWorkspaceInBackground(false);
      if (canAccessFullApp && currentView === 'community') {
        refreshPosts(false);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncWorkspaceInBackground(false);
        if (canAccessFullApp && currentView === 'community') {
          refreshPosts(false);
        }
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [authUser, canAccessFullApp, currentView, refreshPosts, syncWorkspaceInBackground]);

  const refreshLocations = React.useCallback(() => {
    if (!authUser) return;
    api
      .getLocations()
      .then((res) => {
        if (Array.isArray(res.locations)) {
          setLocations(res.locations);
        }
      })
      .catch(() => {});
  }, [authUser]);

  // Periodically poll live locations while signed in on Household or Alerts views
  React.useEffect(() => {
    if (!authUser || (currentView !== 'household' && currentView !== 'alerts')) return;
    const timer = window.setInterval(() => {
      refreshLocations();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [authUser, currentView, refreshLocations]);

  const handleShareLocation = React.useCallback(
    async (payload: {
      lat: number;
      lng: number;
      accuracyMeters?: number;
      isLive: boolean;
      durationMinutes?: number;
      note?: string;
      triggerAlert?: boolean;
    }) => {
      try {
        const res = await api.shareLocation(payload);
        if (res.location) {
          setLocations((prev) => {
            const withoutSame = prev.filter((item) => item.memberId !== res.location.memberId);
            return [res.location, ...withoutSame];
          });
        }
        if (payload.triggerAlert !== false) {
          refreshHistory();
          showToast(
            payload.isLive
              ? language === 'my'
                ? 'မိဘများထံ Live Location စတင်မျှဝေပြီးပါပြီ။'
                : 'Live location sharing started.'
              : language === 'my'
              ? 'မိဘများထံ လက်ရှိတည်နေရာ ပေးပို့ပြီးပါပြီ။'
              : 'Current location sent to parents.'
          );
        }
      } catch (err) {
        if (payload.triggerAlert !== false) {
          showToast(
            err instanceof Error && err.message
              ? err.message
              : language === 'my'
              ? 'တည်နေရာ ပေးပို့၍ မရပါ။'
              : 'Could not share location.'
          );
        }
      }
    },
    [language, refreshHistory, showToast]
  );

  const handleStopLiveLocation = React.useCallback(async () => {
    try {
      const res = await api.stopLiveLocation();
      if (res.location) {
        setLocations((prev) =>
          prev.map((item) => (item.memberId === res.location?.memberId ? res.location : item))
        );
      } else {
        refreshLocations();
      }
      showToast(
        language === 'my' ? 'Live Location မျှဝေခြင်း ရပ်တန့်ပြီးပါပြီ။' : 'Live location sharing stopped.'
      );
    } catch {
      // Ignore transient stop error
    }
  }, [language, refreshLocations, showToast]);

  React.useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleAuthSuccess = async (user: AuthUser, token: string) => {
    api.setAccessToken(token);
    setAuthUser(user);
    await loadDatabase();
    const isFull = user.role === 'admin' || user.role === 'mother';
    setCurrentView(user.role === 'admin' ? 'admin' : isFull ? 'community' : 'household');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(
      language === 'my' ? `ကြိုဆိုပါတယ် ${user.name}!` : `Welcome back, ${user.name}!`
    );
  };

  const handleLogout = async () => {
    await withActionLoader(async () => {
      try {
        await api.logout();
      } catch {
        // Ignore network errors and clear local session state
      }
      clearSessionData();
      showToast(language === 'my' ? 'အကောင့်မှ ထွက်ပြီးပါပြီ။' : 'You have logged out.');
    });
  };

  const handleNavigate = (view: AppView) => {
    if (!authUser) return;
    if (authUser.role !== 'admin' && view === 'admin') {
      showToast(
        language === 'my'
          ? 'Admin ဒက်ရှ်ဘုတ်ကို Admin အကောင့်ဖြင့်သာ ဝင်ရောက်နိုင်ပါသည်။'
          : 'Only Admin can access the Admin Dashboard.'
      );
      return;
    }
    if (
      authUser.role === 'member' &&
      (view === 'community' || view === 'market' || view === 'finance')
    ) {
      showToast(
        language === 'my'
          ? 'မိသားစုဝင်များသည် အိမ်မှုတာဝန်နှင့် မိသားစုမှတ်တမ်းကိုသာ ကြည့်ရှုနိုင်ပါသည်။'
          : 'Family members can only access Tasks, History, Alerts, and Profile.'
      );
      setCurrentView('household');
      return;
    }
    if (view !== currentView) {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
      setNavLoading(true);
      navTimerRef.current = window.setTimeout(() => {
        setNavLoading(false);
        navTimerRef.current = null;
      }, 240);
    }
    setCurrentView(view);
    if (view === 'community') {
      refreshPosts(true);
    } else {
      syncWorkspaceInBackground(false);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenComposer = (
    preset: 'default' | 'photo' | 'poll' | 'anonymous' = 'default'
  ) => {
    if (!authUser || !canAccessFullApp) return;
    setComposerPreset(preset);
    if (currentView !== 'community') {
      setCurrentView('community');
    }
    setIsComposerOpen(true);
  };

  // Family Member Management Handlers (Mother & Admin)
  const handleCreateMember = async (payload: {
    name: string;
    roleLabel?: string;
    occupationRole?: OccupationRole;
    availableSlots: TimeSlot[];
    avatarKey: AvatarKey;
    loginId?: string;
    password?: string;
  }): Promise<string | null> => {
    const id = `member-${Date.now()}`;
    const handleBase = payload.name
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 20);
    const handle = `@${handleBase || `member_${id.slice(-4)}`}`;
    const cleanRoleLabel = payload.roleLabel ?? 'Member';
    const cleanOccupationRole = payload.occupationRole ?? 'other';

    try {
      const res = await withActionLoader(() =>
        api.createMember({
          id,
          name: payload.name,
          roleLabel: cleanRoleLabel,
          occupationRole: cleanOccupationRole,
          availableSlots: payload.availableSlots,
          handle,
          avatarKey: payload.avatarKey,
          loginId: payload.loginId,
          password: payload.password,
        })
      );

      const newMember: FamilyMember = {
        id,
        householdId: authUser?.householdId,
        authUserId: res.authUserId,
        loginId: res.credentials.loginId,
        systemRole: 'member',
        name: payload.name,
        roleLabel: cleanRoleLabel,
        occupationRole: cleanOccupationRole,
        availableSlots: payload.availableSlots,
        handle,
        avatarKey: payload.avatarKey,
        availability: 'available',
        availabilityLabel: 'Available now',
        weeklyHours: 0,
        isRestDay: false,
      };
      setMembers((prev) => [...prev, newMember]);
      setGeneratedCredentials({ ...res.credentials, mode: 'created' });
      setSessionCredentials((prev) => ({
        ...prev,
        [res.credentials.memberId]: { ...res.credentials, mode: 'created' },
      }));
      refreshHistory();
      showToast(
        language === 'my'
          ? `${payload.name} အတွက် Login ID နှင့် စကားဝှက် ထုတ်ပေးပြီးပါပြီ။`
          : `Added ${payload.name} and generated login credentials.`
      );
      return null;
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : language === 'my'
          ? 'မိသားစုဝင် ထည့်သွင်း၍ မရပါ။'
          : 'Could not add family member.';
      showToast(errMsg);
      return errMsg;
    }
  };

  const handleResetCredentials = async (memberId: string) => {
    try {
      const res = await withActionLoader(() => api.resetMemberCredentials(memberId));
      setGeneratedCredentials({ ...res.credentials, mode: 'reset' });
      setSessionCredentials((prev) => ({
        ...prev,
        [res.credentials.memberId]: { ...res.credentials, mode: 'reset' },
      }));
      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberId ? { ...m, loginId: res.credentials.loginId } : m
        )
      );
      showToast(
        language === 'my'
          ? `${res.credentials.name} အတွက် Login အချက်အလက်အသစ် ထုတ်ပေးပြီးပါပြီ။`
          : `Generated fresh login for ${res.credentials.name}.`
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : language === 'my'
          ? 'Login ID ထုတ်၍ မရပါ။'
          : 'Could not reset member credentials.'
      );
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    const prevMembers = members;
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
    try {
      await withActionLoader(() => api.deleteMember(memberId));
      setSessionCredentials((prev) => {
        const next = { ...prev };
        delete next[memberId];
        return next;
      });
      showToast(
        language === 'my' ? 'မိသားစုဝင်ကို ဖယ်ရှားပြီးပါပြီ။' : 'Family member removed.'
      );
    } catch (err) {
      setMembers(prevMembers);
      showToast(
        err instanceof Error
          ? err.message
          : language === 'my'
          ? 'ဖယ်ရှား၍ မရပါ။'
          : 'Could not remove family member.'
      );
    }
  };

  const handleUpdateSchedule = async (
    memberId: string,
    availableSlots: TimeSlot[]
  ): Promise<boolean> => {
    const prevMembers = members;
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, availableSlots } : m))
    );
    try {
      await withActionLoader(() => api.updateMember(memberId, { availableSlots }));
      showToast(
        language === 'my'
          ? 'အားလပ်ချိန်ဇယားကို သိမ်းဆည်းပြီးပါပြီ။'
          : 'Schedule updated.'
      );
      return true;
    } catch {
      setMembers(prevMembers);
      showToast(
        language === 'my' ? 'အချိန်ဇယား ပြင်ဆင်၍ မရပါ။' : 'Could not update schedule.'
      );
      return false;
    }
  };

  // Forum Handlers
  const handleToggleLike = (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const nextLiked = !target.likedByMe;
    const nextLikes = nextLiked ? target.likes + 1 : Math.max(0, target.likes - 1);

    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, likedByMe: nextLiked, likes: nextLikes } : p))
    );
    api.updatePostLike(postId, nextLikes, nextLiked).catch(() => {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, likedByMe: target.likedByMe, likes: target.likes } : p
        )
      );
      showToast(
        language === 'my' ? 'Database တွင် မှတ်တမ်းတင်၍ မရပါ။' : 'Failed to update like.'
      );
    });
  };

  const handleToggleSave = (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const nextSaved = !target.savedByMe;

    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, savedByMe: nextSaved } : p))
    );
    api.updatePostSave(postId, nextSaved).catch(() => {
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, savedByMe: target.savedByMe } : p))
      );
      showToast(
        language === 'my' ? 'Database တွင် သိမ်းဆည်း၍ မရပါ။' : 'Failed to update bookmark.'
      );
    });
  };

  const handleVotePoll = (postId: string, optionId: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target || !target.poll) return;
    const prevVoted = target.poll.votedOptionId;
    if (prevVoted === optionId) return;

    const updatedOptions = target.poll.options.map((o) => {
      if (o.id === optionId) return { ...o, votes: o.votes + 1 };
      if (o.id === prevVoted) return { ...o, votes: Math.max(0, o.votes - 1) };
      return o;
    });
    const totalVotes = updatedOptions.reduce((sum, o) => sum + o.votes, 0);
    const nextPoll = {
      ...target.poll,
      votedOptionId: optionId,
      totalVotes,
      options: updatedOptions,
    };

    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, poll: nextPoll } : p)));
    api
      .votePostPoll(postId, optionId)
      .then((res) => {
        if (res.poll) {
          setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, poll: res.poll } : p)));
        }
      })
      .catch((err) => {
        setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, poll: target.poll } : p)));
        showToast(
          err instanceof Error
            ? err.message
            : language === 'my'
            ? 'မဲပေးမှုကို သိမ်းဆည်း၍ မရပါ။'
            : 'Could not save poll vote.'
        );
      });
  };

  const handleAddComment = (postId: string, text: string) => {
    if (!currentUser) {
      showToast(
        language === 'my'
          ? 'မှတ်ချက်ပေးရန် ပရိုဖိုင်တစ်ခု ရွေးချယ်ပါ။'
          : 'Select a profile to comment.'
      );
      setCurrentView('profile');
      return;
    }
    const targetPost = posts.find((p) => p.id === postId);
    const nowIso = new Date().toISOString();
    const householdAch = computeHouseholdAchievements(members, tasks);
    const newComment = {
      id: `c-${Date.now()}`,
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorIsSeniorMom:
        currentUser.systemRole === 'mother' && householdAch.hasSeniorMomBadge,
      avatarKey: currentUser.avatarKey,
      timeLabel: language === 'my' ? 'ယခုလေးတင်' : 'Just now',
      createdAt: nowIso,
      text,
    };
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p))
    );
    api
      .addComment(postId, newComment)
      .then((res) => {
        if (res.createdAt) {
          setPosts((prev) =>
            prev.map((p) =>
              p.id === postId
                ? {
                    ...p,
                    comments: p.comments.map((c) =>
                      c.id === newComment.id ? { ...c, createdAt: res.createdAt } : c
                    ),
                  }
                : p
            )
          );
        }
        if (targetPost) {
          pushNotification(
            language === 'my' ? 'မှတ်ချက်အသစ်' : 'New Comment',
            language === 'my'
              ? `${currentUser.name} မှ "${targetPost.title}" တွင် မှတ်ချက်ပေးခဲ့ပါသည်။`
              : `${currentUser.name} commented on "${targetPost.title}".`,
            'community'
          );
        }
      })
      .catch(() => {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? { ...p, comments: p.comments.filter((c) => c.id !== newComment.id) }
              : p
          )
        );
        showToast(
          language === 'my'
            ? 'မှတ်ချက်ကို Database တွင် သိမ်းဆည်း၍ မရပါ။'
            : 'Could not save comment.'
        );
      });
  };

  const handleCreatePost = async (payload: {
    category: Exclude<ForumCategoryId, 'all'>;
    title: string;
    body: string;
    isAnonymous: boolean;
    image?: string;
    tags?: string[];
    pollOptions?: string[];
  }): Promise<boolean> => {
    const authorId = currentUser?.id ?? authUser?.memberId ?? authUser?.id ?? 'anon';
    const householdAch = computeHouseholdAchievements(members, tasks);
    const nowIso = new Date().toISOString();
    const newPost: ForumPost = {
      id: `post-${Date.now()}`,
      authorId,
      authorName: payload.isAnonymous
        ? language === 'my'
          ? 'အမည်မဖော်လိုသူ'
          : 'Anonymous Member'
        : currentUser?.name ?? authUser?.name ?? 'AMoe-အမိုး',
      authorHandle: payload.isAnonymous
        ? 'Anonymous'
        : currentUser?.handle ?? authUser?.handle ?? '@member',
      authorIsSeniorMom:
        !payload.isAnonymous &&
        (authUser?.role === 'mother' || currentUser?.systemRole === 'mother') &&
        householdAch.hasSeniorMomBadge,
      avatarKey: payload.isAnonymous
        ? 'anon'
        : currentUser?.avatarKey ?? authUser?.avatarKey ?? 'thiri',
      isAnonymous: payload.isAnonymous,
      timeLabel: language === 'my' ? 'ယခုလေးတင်' : 'Just now',
      createdAt: nowIso,
      minutesAgo: 0,
      category: payload.category,
      categoryLabel: CATEGORY_LABELS[payload.category][language],
      title: payload.title,
      body: payload.body,
      image: payload.image,
      imageAlt: payload.title,
      tags: payload.tags ?? [],
      likes: 0,
      likedByMe: false,
      savedByMe: false,
      comments: [],
      poll:
        payload.pollOptions && payload.pollOptions.length >= 2
          ? {
              totalVotes: 0,
              options: payload.pollOptions.map((label, idx) => ({
                id: `opt-${Date.now()}-${idx}`,
                label,
                votes: 0,
              })),
            }
          : undefined,
    };

    try {
      const createdRes = await withActionLoader(() => api.createPost(newPost));
      const finalPost: ForumPost = {
        ...newPost,
        authorId: createdRes.authorId ?? newPost.authorId,
        createdAt: createdRes.createdAt ?? newPost.createdAt,
      };
      setPosts((prev) => [finalPost, ...prev.filter((p) => p.id !== finalPost.id)]);
      lastPostsRefreshRef.current = Date.now();
      showToast(
        language === 'my'
          ? 'ဆွေးနွေးမှုအသစ်ကို အောင်မြင်စွာ တင်ပြီးပါပြီ။'
          : 'New discussion published.'
      );
      return true;
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : language === 'my'
          ? 'ပို့စ်တင်၍ မရပါ။'
          : 'Could not publish discussion.'
      );
      return false;
    }
  };

  const handleUpdatePost = async (
    postId: string,
    payload: {
      category: Exclude<ForumCategoryId, 'all'>;
      title: string;
      body: string;
      isAnonymous: boolean;
      image?: string;
      tags: string[];
    }
  ): Promise<boolean> => {
    const prevPosts = posts;
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          category: payload.category,
          categoryLabel: CATEGORY_LABELS[payload.category][language],
          title: payload.title,
          body: payload.body,
          isAnonymous: payload.isAnonymous,
          authorName: payload.isAnonymous
            ? language === 'my'
              ? 'အမည်မဖော်လိုသူ'
              : 'Anonymous Member'
            : currentUser?.name ?? authUser?.name ?? p.authorName,
          authorHandle: payload.isAnonymous
            ? 'Anonymous'
            : currentUser?.handle ?? authUser?.handle ?? p.authorHandle,
          avatarKey: payload.isAnonymous
            ? 'anon'
            : currentUser?.avatarKey ?? authUser?.avatarKey ?? p.avatarKey,
          image: payload.image,
          imageAlt: payload.image ? payload.title : undefined,
          tags: payload.tags,
        };
      })
    );
    try {
      await withActionLoader(() => api.updatePost(postId, payload));
      lastPostsRefreshRef.current = Date.now();
      showToast(
        language === 'my'
          ? 'ဆွေးနွေးမှုကို ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ။'
          : 'Discussion updated.'
      );
      return true;
    } catch (err) {
      setPosts(prevPosts);
      showToast(
        err instanceof Error
          ? err.message
          : language === 'my'
          ? 'ပို့စ်ကို ပြင်ဆင်၍ မရပါ။'
          : 'Could not update discussion.'
      );
      return false;
    }
  };

  const handleDeletePost = async (postId: string): Promise<boolean> => {
    const prevPosts = posts;
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    try {
      await withActionLoader(() => api.deletePost(postId));
      lastPostsRefreshRef.current = Date.now();
      showToast(
        language === 'my' ? 'ပို့စ်ကို ဖျက်သိမ်းပြီးပါပြီ။' : 'Discussion deleted.'
      );
      return true;
    } catch {
      setPosts(prevPosts);
      showToast(
        language === 'my' ? 'ပို့စ်ကို ဖျက်သိမ်း၍ မရပါ။' : 'Could not delete discussion.'
      );
      return false;
    }
  };

  const handleReportPost = async (
    postId: string,
    payload: { reason: PostReportReason; details?: string }
  ): Promise<boolean> => {
    try {
      await withActionLoader(() => api.reportPost(postId, payload));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, reportedByMe: true, reportCount: (p.reportCount ?? 0) + 1 }
            : p
        )
      );
      showToast(
        language === 'my'
          ? 'တိုင်ကြားချက်ကို Admin ထံ ပေးပို့ပြီးပါပြီ။'
          : 'Report submitted for Admin review.'
      );
      return true;
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : language === 'my'
          ? 'တိုင်ကြား၍ မရပါ။'
          : 'Could not submit report.'
      );
      return false;
    }
  };

  // Kids Share Market Handlers
  const handleCreateMarketItem = async (payload: {
    title: string;
    description: string;
    category: MarketCategory;
    condition: MarketItemCondition;
    conditionNote?: string;
    status: MarketItemStatus;
    priceType: MarketPriceType;
    priceMmk?: number;
    priceNote?: string;
    photos: string[];
    contactNote?: string;
    locationLabel?: string;
  }): Promise<boolean> => {
    const sellerId = currentUser?.id ?? authUser?.memberId ?? authUser?.id ?? 'mother';
    const householdAch = computeHouseholdAchievements(members, tasks);
    const newItem: MarketItem = {
      id: `market-${Date.now()}`,
      sellerId,
      sellerName: currentUser?.name ?? authUser?.name ?? 'Mother',
      sellerHandle: currentUser?.handle ?? authUser?.handle ?? '@mother',
      sellerIsSeniorMom:
        (authUser?.role === 'mother' || currentUser?.systemRole === 'mother') &&
        householdAch.hasSeniorMomBadge,
      avatarKey: currentUser?.avatarKey ?? authUser?.avatarKey ?? 'thiri',
      title: payload.title,
      description: payload.description,
      category: payload.category,
      condition: payload.condition,
      conditionNote: payload.conditionNote,
      status: payload.status,
      priceType: payload.priceType,
      priceMmk: payload.priceMmk,
      priceNote: payload.priceNote,
      photos: payload.photos.slice(0, 3),
      contactNote: payload.contactNote,
      locationLabel: payload.locationLabel,
      createdAt: new Date().toISOString(),
    };
    try {
      const res = await withActionLoader(() => api.createMarketItem(newItem));
      setMarketItems((prev) => [res.item ?? newItem, ...prev.filter((i) => i.id !== newItem.id)]);
      showToast(
        language === 'my'
          ? 'ပစ္စည်းကို မျှဝေဈေးတွင် တင်ပြီးပါပြီ။'
          : 'Item published to market.'
      );
      return true;
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : language === 'my'
          ? 'ပစ္စည်းတင်၍ မရပါ။'
          : 'Could not publish item.'
      );
      return false;
    }
  };

  const handleUpdateMarketItem = async (
    itemId: string,
    updates: Partial<
      Pick<
        MarketItem,
        | 'title'
        | 'description'
        | 'category'
        | 'condition'
        | 'conditionNote'
        | 'status'
        | 'priceType'
        | 'priceMmk'
        | 'priceNote'
        | 'photos'
        | 'contactNote'
        | 'locationLabel'
      >
    >
  ): Promise<boolean> => {
    const prevItems = marketItems;
    setMarketItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, ...updates } : item))
    );
    try {
      const res = await withActionLoader(() => api.updateMarketItem(itemId, updates));
      if (res.item) {
        setMarketItems((prev) =>
          prev.map((item) => (item.id === itemId ? res.item! : item))
        );
      }
      showToast(
        language === 'my' ? 'ပစ္စည်းအချက်အလက်ကို သိမ်းဆည်းပြီးပါပြီ။' : 'Item updated.'
      );
      return true;
    } catch (err) {
      setMarketItems(prevItems);
      showToast(
        err instanceof Error
          ? err.message
          : language === 'my'
          ? 'ပြင်ဆင်၍ မရပါ။'
          : 'Could not update item.'
      );
      return false;
    }
  };

  const handleDeleteMarketItem = async (itemId: string): Promise<boolean> => {
    const prevItems = marketItems;
    setMarketItems((prev) => prev.filter((item) => item.id !== itemId));
    try {
      await withActionLoader(() => api.deleteMarketItem(itemId));
      showToast(
        language === 'my' ? 'ပစ္စည်းကို ဖျက်သိမ်းပြီးပါပြီ။' : 'Market item deleted.'
      );
      return true;
    } catch {
      setMarketItems(prevItems);
      showToast(
        language === 'my' ? 'ဖျက်သိမ်း၍ မရပါ။' : 'Could not delete market item.'
      );
      return false;
    }
  };

  // Household & Smart Coordination Handlers
  const handleUpdateTaskStatus = (taskId: string, status: TaskStatus) => {
    const prevTasks = tasks;
    const prevAch = computeHouseholdAchievements(members, prevTasks);
    const targetTask = prevTasks.find((t) => t.id === taskId);
    const nextTasks = prevTasks.map((task) =>
      task.id === taskId
        ? {
            ...task,
            status,
            isOverdue: status === 'completed' ? false : task.isOverdue,
            completedById:
              status === 'completed'
                ? currentUser?.id ?? task.assigneeId
                : undefined,
          }
        : task
    );
    const nextAch = computeHouseholdAchievements(members, nextTasks);

    setTasks(nextTasks);
    withActionLoader(() => api.updateTaskStatus(taskId, status))
      .then(() => {
        refreshHistory();
        if (targetTask && targetTask.status !== 'completed' && status === 'completed') {
          const creditId = currentUser?.id ?? targetTask.assigneeId;
          const creditMember = members.find((m) => m.id === creditId);
          const pts = nextAch.pointsByMemberId[creditId] ?? 1;
          if (!prevAch.hasSeniorMomBadge && nextAch.hasSeniorMomBadge) {
            showToast(
              language === 'my'
                ? `ဂုဏ်ယူပါတယ်! တာဝန်အမှတ် ${SENIOR_MOM_POINT_THRESHOLD} မှတ်ပြည့်ပြီး Senior Mom တံဆိပ် ရရှိပါပြီ!`
                : `Achievement Unlocked! Mother earned the Senior Mom Forum Badge (${pts} pts)!`
            );
          } else if (creditMember?.systemRole === 'member') {
            showToast(
              language === 'my'
                ? `${creditMember.name} +၁ Task Point ရရှိပါပြီ (စုစုပေါင်း ${pts} မှတ်)`
                : `+1 Task Point for ${creditMember.name} (Total: ${pts} pts)!`
            );
          }
        }
      })
      .catch((err) => {
        setTasks(prevTasks);
        showToast(
          err instanceof Error && err.message
            ? err.message
            : language === 'my'
            ? 'တာဝန်အခြေအနေ ပြောင်းလဲ၍ မရပါ။'
            : 'Could not update task status.'
        );
      });
  };

  const handleCreateTask = (task: Omit<HouseholdTask, 'id'>) => {
    const created: HouseholdTask = {
      ...task,
      id: `task-${Date.now()}`,
    };
    const assignee = members.find((m) => m.id === created.assigneeId);
    withActionLoader(() => api.createTask(created))
      .then(() => {
        setTasks((prev) => [created, ...prev]);
        refreshHistory();
        showToast(
          language === 'my' ? 'တာဝန်အသစ်ကို ထည့်သွင်းပြီးပါပြီ။' : 'New task added.'
        );
        pushNotification(
          language === 'my' ? 'အိမ်မှုတာဝန်အသစ်' : 'New Household Task',
          language === 'my'
            ? `${assignee?.name ?? 'မိသားစုဝင်'} အတွက် "${created.title}" တာဝန် ထည့်သွင်းပြီးပါပြီ။`
            : `Assigned "${created.title}" to ${assignee?.name ?? 'Member'}.`,
          'household'
        );
      })
      .catch((err) => {
        showToast(
          err instanceof Error
            ? err.message
            : language === 'my'
            ? 'တာဝန်အသစ် ထည့်သွင်း၍ မရပါ။'
            : 'Could not add task.'
        );
      });
  };

  const handleUpdateTask = (
    taskId: string,
    updates: Partial<
      Pick<
        HouseholdTask,
        | 'title'
        | 'category'
        | 'priority'
        | 'status'
        | 'timeLabel'
        | 'durationMinutes'
        | 'assigneeId'
        | 'dayOfWeek'
      >
    >
  ) => {
    const prevTasks = tasks;
    const existing = tasks.find((tItem) => tItem.id === taskId);
    setTasks((prev) =>
      prev.map((task) => (task.id === taskId ? { ...task, ...updates } : task))
    );
    const nextAssignee = updates.assigneeId
      ? members.find((m) => m.id === updates.assigneeId)
      : undefined;
    withActionLoader(() => api.updateTask(taskId, updates))
      .then(() => {
        refreshHistory();
        showToast(
          language === 'my' ? 'တာဝန်ကို ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ။' : 'Task updated.'
        );
        if (existing && updates.assigneeId && updates.assigneeId !== existing.assigneeId) {
          pushNotification(
            language === 'my' ? 'တာဝန်ပြောင်းလဲပေးအပ်ခြင်း' : 'Task Reassigned',
            language === 'my'
              ? `"${updates.title ?? existing.title}" တာဝန်ကို ${nextAssignee?.name ?? 'မိသားစုဝင်'} ထံ ပြောင်းလဲပေးအပ်ပြီးပါပြီ။`
              : `Reassigned "${updates.title ?? existing.title}" to ${nextAssignee?.name ?? 'Member'}.`,
            'household'
          );
        }
      })
      .catch((err) => {
        setTasks(prevTasks);
        showToast(
          err instanceof Error && err.message
            ? err.message
            : language === 'my'
            ? 'တာဝန်ကို ပြင်ဆင်၍ မရပါ။'
            : 'Could not update task.'
        );
      });
  };

  const handleDeleteTask = (taskId: string) => {
    const prevTasks = tasks;
    setTasks((prev) => prev.filter((task) => task.id !== taskId));
    withActionLoader(() => api.deleteTask(taskId))
      .then(() => {
        refreshHistory();
        showToast(language === 'my' ? 'တာဝန်ကို ဖျက်သိမ်းပြီးပါပြီ။' : 'Task deleted.');
      })
      .catch((err) => {
        setTasks(prevTasks);
        showToast(
          err instanceof Error && err.message
            ? err.message
            : language === 'my'
            ? 'တာဝန်ကို ဖျက်သိမ်း၍ မရပါ။'
            : 'Could not delete task.'
        );
      });
  };

  const handleUpdateAvailability = (
    memberId: string,
    status: AvailabilityStatus,
    label: string
  ) => {
    const prevMembers = members;
    setMembers((prev) =>
      prev.map((m) =>
        m.id === memberId
          ? { ...m, availability: status, availabilityLabel: label, isRestDay: status === 'rest' }
          : m
      )
    );
    withActionLoader(() =>
      api.updateMember(memberId, {
        availability: status,
        availabilityLabel: label,
        isRestDay: status === 'rest',
      })
    )
      .then(() => {
        refreshHistory();
        showToast(
          language === 'my'
            ? 'သင့်အားလပ်ချိန် အခြေအနေကို ပြောင်းလဲပြီးပါပြီ။'
            : 'Availability status updated.'
        );
      })
      .catch(() => {
        setMembers(prevMembers);
        showToast(
          language === 'my'
            ? 'အားလပ်ချိန် ပြောင်းလဲ၍ မရပါ။'
            : 'Could not update availability.'
        );
      });
  };

  const handleToggleRestDay = (memberId: string, desiredRest?: boolean) => {
    const target = members.find((m) => m.id === memberId);
    const nextRest =
      typeof desiredRest === 'boolean' ? desiredRest : !(target?.isRestDay ?? false);
    const nextAvailability: AvailabilityStatus = nextRest ? 'rest' : 'available';
    const nextLabel = nextRest ? 'Rest Day Active' : 'Available now';

    if (target) {
      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberId
            ? {
                ...m,
                isRestDay: nextRest,
                availability: nextAvailability,
                availabilityLabel: nextLabel,
              }
            : m
        )
      );
    }
    api
      .updateMember(memberId, {
        isRestDay: nextRest,
        availability: nextAvailability,
        availabilityLabel: nextLabel,
      })
      .then(() => {
        refreshHistory();
        showToast(
          nextRest
            ? language === 'my'
              ? 'ယနေ့ အနားယူရက် ဖွင့်ပြီးပါပြီ။'
              : 'Rest Day turned ON.'
            : language === 'my'
            ? 'ယနေ့ အနားယူရက် ပိတ်ပြီးပါပြီ။'
            : 'Rest Day turned OFF.'
        );
      })
      .catch(() =>
        showToast(
          language === 'my' ? 'Rest Day ပြောင်းလဲ၍ မရပါ။' : 'Could not toggle Rest Day.'
        )
      );
  };

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface font-body overflow-x-clip">
      {/* Whole-App Sleek Botanical Action & Navigation Loader */}
      {isActionBusy && !authLoading && dbStatus !== 'loading' && (
        <>
          <div
            aria-hidden="true"
            className="fixed top-0 inset-x-0 z-50 h-[3px] bg-light-primary/15 overflow-hidden pointer-events-none"
          >
            <div className="h-full bg-gradient-to-r from-[#265C52] via-[#D96B83] to-[#E8B86B] animate-loader-bar rounded-full shadow-[0_0_10px_rgba(217,107,131,0.55)]" />
          </div>
          {activeActions > 0 && (
            <div
              role="status"
              aria-live="polite"
              aria-label={t.actionLoadingText}
              className="fixed top-[72px] left-1/2 -translate-x-1/2 z-50 pointer-events-none px-3.5 py-2 rounded-full bg-white/92 backdrop-blur-md border border-light-outline-variant shadow-lg flex items-center gap-2 animate-fade-slide"
            >
              <span
                aria-hidden="true"
                className="w-4 h-4 rounded-full border-2 border-[#265C52]/25 border-t-[#265C52] border-r-[#D96B83] animate-loader-ring"
              />
              <div className="flex items-center gap-1" aria-hidden="true">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#265C52] animate-loader-wave"
                  style={{ animationDelay: '0ms' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#D96B83] animate-loader-wave"
                  style={{ animationDelay: '130ms' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#E8B86B] animate-loader-wave"
                  style={{ animationDelay: '260ms' }}
                />
              </div>
            </div>
          )}
        </>
      )}

      {authUser && (dbStatus === 'not-configured' || dbStatus === 'schema-error') && (
        <div
          role="alert"
          className="bg-warning-container text-on-warning-container border-b border-light-outline-variant px-4 py-2.5"
        >
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-label-md">
              {dbStatus === 'not-configured' ? t.dbNotConfigured : dbError ?? t.dbSchemaError}
            </span>
            <button
              type="button"
              onClick={() => void loadDatabase()}
              className="self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-white text-light-on-surface font-label text-label-md shrink-0 cursor-pointer"
            >
              {t.retryBtn}
            </button>
          </div>
        </div>
      )}

      {authLoading || (authUser && dbStatus === 'loading') ? (
        <div className="min-h-screen flex flex-col items-center justify-center gap-5 p-8 relative">
          <div
            aria-hidden="true"
            className="fixed top-0 inset-x-0 z-50 h-1 bg-light-primary/20 overflow-hidden pointer-events-none"
          >
            <div className="h-full bg-saffron animate-loader-bar rounded-full" />
          </div>
          <div className="relative w-16 h-16 flex items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border-[3px] border-[#E4E8DA] border-t-[#265C52] border-r-[#D96B83] animate-loader-ring"
            />
            <div className="w-11 h-11 rounded-2xl bg-white border border-[#E4E8DA] p-1 flex items-center justify-center shadow-card overflow-hidden">
              <img src={APP_LOGO} alt={t.brandName} className="w-full h-full object-contain" />
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <span className="font-display text-title-md text-light-on-surface font-bold">
              {t.brandName}
            </span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span
                className="w-2 h-2 rounded-full bg-[#265C52] animate-loader-wave"
                style={{ animationDelay: '0ms' }}
              />
              <span
                className="w-2 h-2 rounded-full bg-[#D96B83] animate-loader-wave"
                style={{ animationDelay: '150ms' }}
              />
              <span
                className="w-2 h-2 rounded-full bg-[#E8B86B] animate-loader-wave"
                style={{ animationDelay: '300ms' }}
              />
            </div>
            <p className="font-label text-label-md text-light-on-surface-variant">{t.loadingDb}</p>
          </div>
        </div>
      ) : !authUser ? (
        unauthScreen === 'landing' ? (
          <LandingView
            language={language}
            onChangeLanguage={setLanguage}
            theme={theme}
            onChangeTheme={setTheme}
            onOpenAuth={(mode) => {
              setAuthInitialMode(mode);
              setUnauthScreen('auth');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : (
          <AuthScreen
            language={language}
            onChangeLanguage={setLanguage}
            theme={theme}
            onChangeTheme={setTheme}
            initialMode={authInitialMode}
            onBackToLanding={() => {
              setUnauthScreen('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onAuthSuccess={(user, token) => void handleAuthSuccess(user, token)}
          />
        )
      ) : (
        <>
          <AppHeader
            currentView={currentView}
            onNavigate={handleNavigate}
            unreadNotifications={unreadNotifications}
            onOpenComposer={() => handleOpenComposer('default')}
            authUser={authUser}
            currentUser={currentUser}
            language={language}
            onChangeLanguage={setLanguage}
            theme={theme}
            onChangeTheme={setTheme}
          />

          <div key={currentView} className="animate-view-enter">
          {currentView === 'admin' && authUser.role === 'admin' && (
            <AdminView
              language={language}
              onDeletePost={handleDeletePost}
              onDeleteMarketItem={handleDeleteMarketItem}
              onShowToast={showToast}
            />
          )}

          {currentView === 'community' && canAccessFullApp && (
            <CommunityView
              language={language}
              posts={posts}
              authUser={authUser}
              currentUser={currentUser}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onToggleLike={handleToggleLike}
              onToggleSave={handleToggleSave}
              onVotePoll={handleVotePoll}
              onAddComment={handleAddComment}
              onUpdatePost={handleUpdatePost}
              onDeletePost={handleDeletePost}
              onReportPost={handleReportPost}
              isComposerOpen={isComposerOpen}
              composerPreset={composerPreset}
              onOpenComposer={handleOpenComposer}
              onCloseComposer={() => setIsComposerOpen(false)}
              onCreatePost={handleCreatePost}
              onOpenProfile={() => handleNavigate('profile')}
              onShowToast={showToast}
            />
          )}

          {currentView === 'market' && canAccessFullApp && (
            <MarketView
              language={language}
              items={marketItems}
              authUser={authUser}
              currentUser={currentUser}
              onCreateItem={handleCreateMarketItem}
              onUpdateItem={handleUpdateMarketItem}
              onDeleteItem={handleDeleteMarketItem}
              onShowToast={showToast}
            />
          )}

          {currentView === 'household' && (
            <HouseholdView
              language={language}
              tasks={tasks}
              members={members}
              currentUser={currentUser}
              authUser={authUser}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onNavigate={handleNavigate}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onUpdateTask={handleUpdateTask}
              onCreateTask={handleCreateTask}
              onDeleteTask={handleDeleteTask}
              onToggleRestDay={handleToggleRestDay}
              onOpenProfile={() => handleNavigate('profile')}
              locations={locations}
              onShareLocation={handleShareLocation}
              onStopLiveLocation={handleStopLiveLocation}
              onRefreshLocations={refreshLocations}
            />
          )}

          {currentView === 'history' && (
            <FamilyHistoryView
              language={language}
              history={history}
              members={members}
              onNavigate={handleNavigate}
            />
          )}

          {currentView === 'finance' && canAccessFullApp && (
            <FinanceView
              language={language}
              entries={financeEntries}
              budgetPlan={budgetPlan}
              onSaveBudgetPlan={async (plan) => {
                try {
                  const res = await withActionLoader(() => api.saveBudgetPlan(plan));
                  setBudgetPlan(res?.budgetPlan ?? plan);
                  showToast(
                    language === 'my'
                      ? 'လစဉ်ဘတ်ဂျက်နှင့် ဦးစားပေးများ သိမ်းဆည်းပြီးပါပြီ။'
                      : 'Monthly budget plan & priorities saved.'
                  );
                  return null;
                } catch (err) {
                  const errMsg =
                    err instanceof Error && err.message
                      ? err.message
                      : language === 'my'
                      ? 'ဘတ်ဂျက်အစီအစဉ် သိမ်းဆည်း၍ မရပါ။'
                      : 'Could not save budget plan.';
                  showToast(errMsg);
                  return errMsg;
                }
              }}
              onAddEntry={(entry) => {
                const created: FinanceEntry = { ...entry, id: `fin-${Date.now()}` };
                withActionLoader(() => api.createFinanceEntry(created))
                  .then(() => {
                    setFinanceEntries((prev) => [created, ...prev]);
                    showToast(
                      language === 'my'
                        ? 'ငွေစာရင်းမှတ်တမ်း ထည့်သွင်းပြီးပါပြီ။'
                        : 'Finance entry saved.'
                    );
                  })
                  .catch((err) => {
                    showToast(
                      err instanceof Error
                        ? err.message
                        : language === 'my'
                        ? 'ငွေစာရင်း သိမ်းဆည်း၍ မရပါ။'
                        : 'Could not save finance entry.'
                    );
                  });
              }}
              onUpdateEntry={async (id, updates) => {
                const prev = financeEntries;
                setFinanceEntries((list) =>
                  list.map((item) => (item.id === id ? { ...updates, id } : item))
                );
                try {
                  await withActionLoader(() => api.updateFinanceEntry(id, updates));
                  showToast(
                    language === 'my'
                      ? 'ငွေစာရင်း ပြင်ဆင်မှု သိမ်းဆည်းပြီးပါပြီ။'
                      : 'Finance entry updated.'
                  );
                  return true;
                } catch (err) {
                  setFinanceEntries(prev);
                  showToast(
                    err instanceof Error
                      ? err.message
                      : language === 'my'
                      ? 'ငွေစာရင်း ပြင်ဆင်၍ မရပါ။'
                      : 'Could not update finance entry.'
                  );
                  return false;
                }
              }}
              onDeleteEntry={(id) => {
                const prev = financeEntries;
                setFinanceEntries((list) => list.filter((e) => e.id !== id));
                withActionLoader(() => api.deleteFinanceEntry(id)).catch(() => {
                  setFinanceEntries(prev);
                  showToast(
                    language === 'my'
                      ? 'ငွေစာရင်း ဖျက်သိမ်း၍ မရပါ။'
                      : 'Could not delete finance entry.'
                  );
                });
              }}
            />
          )}

          {currentView === 'alerts' && (
            <AlertsView
              language={language}
              notifications={notifications}
              userRole={authUser?.role ?? 'member'}
              onMarkAllRead={() => {
                setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                withActionLoader(() => api.markAllNotificationsRead()).catch(() => {});
              }}
              onSelectNotification={(targetView, id) => {
                setNotifications((prev) =>
                  prev.map((n) => (n.id === id ? { ...n, read: true } : n))
                );
                api.markNotificationRead(id).catch(() => {});
                handleNavigate(targetView);
              }}
              onNavigate={handleNavigate}
            />
          )}

          {currentView === 'profile' && (
            <ProfileView
              language={language}
              onChangeLanguage={setLanguage}
              theme={theme}
              onChangeTheme={setTheme}
              authUser={authUser}
              members={members}
              tasks={tasks}
              currentUser={currentUser}
              myTasksCount={
                currentUser
                  ? tasks.filter(
                      (item) => item.assigneeId === currentUser.id && item.status !== 'completed'
                    ).length
                  : 0
              }
              savedPostsCount={canAccessFullApp ? posts.filter((p) => p.savedByMe).length : 0}
              generatedCredentials={generatedCredentials}
              sessionCredentials={sessionCredentials}
              onDismissCredentials={() => setGeneratedCredentials(null)}
              onCreateMember={handleCreateMember}
              onUpdateAvailability={handleUpdateAvailability}
              onUpdateSchedule={handleUpdateSchedule}
              onResetCredentials={handleResetCredentials}
              onDeleteMember={handleDeleteMember}
              onLogout={() => void handleLogout()}
            />
          )}
          </div>

          {authUser && canAccessFullApp && (
            <TaskAssistantBubble
              language={language}
              members={members}
              tasks={tasks}
              currentUser={currentUser}
              budgetPlan={budgetPlan}
              financeEntries={financeEntries}
              onNavigate={handleNavigate}
            />
          )}

          {authUser && (
            <MobileBottomNav
              currentView={currentView}
              userRole={authUser.role}
              onNavigate={handleNavigate}
              unreadNotifications={unreadNotifications}
              language={language}
            />
          )}
        </>
      )}

      <DetailModal
        infoTopic={activeInfoTopic}
        language={language}
        onClose={() => {
          setActiveInfoTopic(null);
        }}
      />

      {/* Non-blocking Toast Banner */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 z-50 px-4 py-3 rounded-2xl bg-[#1E2A26] text-white shadow-xl font-label text-label-md flex items-center gap-2.5 max-w-[calc(100vw-2rem)]"
        >
          <span className="material-symbols-outlined text-title-md text-[#3F8A68] shrink-0">
            check_circle
          </span>
          <span className="break-words">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
