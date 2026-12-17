import React from 'react';
import { AlertsView } from './components/AlertsView';
import { AppHeader } from './components/AppHeader';
import { AuthModal } from './components/AuthModal';
import { CommunityView } from './components/CommunityView';
import { FinanceView } from './components/ExtrasViews';
import { FamilyHistoryView } from './components/FamilyHistoryView';
import { HouseholdView } from './components/HouseholdView';
import { LandingView } from './components/LandingView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { DetailModal, MessagesModal } from './components/ModalsAndDrawers';
import { ProfileView } from './components/ProfileView';
import { SmartCoordinationView } from './components/SmartCoordinationView';
import { CATEGORY_LABELS, TRANSLATIONS, type Language } from './i18n/translations';
import { api } from './services/api';
import type {
  AppView,
  AuthUser,
  AvailabilityStatus,
  AvatarKey,
  DirectMessage,
  ExchangeRequest,
  FamilyHistoryItem,
  FamilyMember,
  FinanceBudgetPlan,
  FinanceEntry,
  ForumCategoryId,
  ForumPost,
  GeneratedMemberCredentials,
  HouseholdTask,
  NotificationItem,
  OccupationRole,
  PublicSummary,
  SmartSuggestion,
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
  'landing',
  'community',
  'household',
  'smart',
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
  const [currentView, setCurrentView] = useUiPreference<AppView>('esm_view', 'landing');

  const t = TRANSLATIONS[language];

  // Auth state (tokens held strictly in memory via api.setAccessToken + HttpOnly cookie)
  const [authUser, setAuthUser] = React.useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = React.useState(true);
  const [publicSummary, setPublicSummary] = React.useState<PublicSummary | null>(null);
  const [authModalOpen, setAuthModalOpen] = React.useState(false);
  const [authModalMode, setAuthModalMode] = React.useState<'login' | 'signup'>('login');
  const [authNotice, setAuthNotice] = React.useState<string | null>(null);

  // Live Supabase state (loaded ONLY when authenticated)
  const [members, setMembers] = React.useState<FamilyMember[]>([]);
  const [posts, setPosts] = React.useState<ForumPost[]>([]);
  const [tasks, setTasks] = React.useState<HouseholdTask[]>([]);
  const [suggestions, setSuggestions] = React.useState<SmartSuggestion[]>([]);
  const [exchanges, setExchanges] = React.useState<ExchangeRequest[]>([]);
  const [history, setHistory] = React.useState<FamilyHistoryItem[]>([]);
  const [financeEntries, setFinanceEntries] = React.useState<FinanceEntry[]>([]);
  const [budgetPlan, setBudgetPlan] = React.useState<FinanceBudgetPlan>(DEFAULT_BUDGET_PLAN);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [messages, setMessages] = React.useState<DirectMessage[]>([]);

  const [generatedCredentials, setGeneratedCredentials] =
    React.useState<GeneratedMemberCredentials | null>(null);

  const [dbStatus, setDbStatus] = React.useState<DbStatus>('idle');
  const [dbError, setDbError] = React.useState<string | null>(null);

  // Transient UI state
  const [searchQuery, setSearchQuery] = React.useState('');
  const [activeCategory, setActiveCategory] = React.useState<ForumCategoryId>('all');
  const [isComposerOpen, setIsComposerOpen] = React.useState(false);
  const [composerPreset, setComposerPreset] = React.useState<
    'default' | 'photo' | 'poll' | 'anonymous'
  >('default');

  const [isMessagesOpen, setIsMessagesOpen] = React.useState(false);
  const [activeInfoTopic, setActiveInfoTopic] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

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
    setSuggestions([]);
    setExchanges([]);
    setHistory([]);
    setFinanceEntries([]);
    setBudgetPlan(DEFAULT_BUDGET_PLAN);
    setNotifications([]);
    setMessages([]);
    setGeneratedCredentials(null);
    setDbStatus('idle');
    setCurrentView('landing');
    setIsMessagesOpen(false);
    setIsComposerOpen(false);
  }, [setCurrentView]);

  const pushNotification = React.useCallback(
    (title: string, body: string, targetView: AppView) => {
      const created: NotificationItem = {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title,
        body,
        timeLabel: language === 'my' ? 'ယခုလေးတင်' : 'Just now',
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
    setMembers(res.data.members);
    setPosts(res.data.posts);
    setTasks(res.data.tasks);
    setSuggestions(res.data.suggestions);
    setExchanges(res.data.exchanges);
    setHistory(res.data.history);
    setFinanceEntries(res.data.financeEntries);
    if (res.data.budgetPlan) {
      setBudgetPlan(res.data.budgetPlan);
    }
    setNotifications(res.data.notifications);
    setMessages(res.data.messages);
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
      const [meRes, summaryRes] = await Promise.all([api.getMe(), api.publicSummary()]);
      if (!active) return;
      setPublicSummary(summaryRes);
      if (meRes.authenticated && meRes.user) {
        api.setAccessToken(meRes.token ?? null);
        setAuthUser(meRes.user);
        await loadDatabase();
      } else {
        api.setAccessToken(null);
        setAuthUser(null);
        setCurrentView('landing');
      }
      if (active) setAuthLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadDatabase, setCurrentView]);

  // Enforce valid & role-permitted view whenever authUser or currentView changes
  React.useEffect(() => {
    if (!authUser) return;
    if (!VALID_VIEWS.has(currentView)) {
      setCurrentView(canAccessFullApp ? 'community' : 'household');
      return;
    }
    if (
      authUser.role === 'member' &&
      (currentView === 'community' || currentView === 'finance')
    ) {
      setCurrentView('household');
    }
  }, [authUser, currentView, canAccessFullApp, setCurrentView]);

  React.useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleOpenAuth = (mode: 'login' | 'signup', notice?: string) => {
    setAuthModalMode(mode);
    setAuthNotice(notice ?? null);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = async (user: AuthUser, token: string) => {
    api.setAccessToken(token);
    setAuthUser(user);
    setAuthModalOpen(false);
    setAuthNotice(null);
    await loadDatabase();
    const isFull = user.role === 'admin' || user.role === 'mother';
    setCurrentView(isFull ? 'community' : 'household');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(
      language === 'my' ? `ကြိုဆိုပါတယ် ${user.name}!` : `Welcome back, ${user.name}!`
    );
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors and clear local session state
    }
    clearSessionData();
    const summary = await api.publicSummary();
    setPublicSummary(summary);
    showToast(language === 'my' ? 'အကောင့်မှ ထွက်ပြီးပါပြီ။' : 'You have logged out.');
  };

  const handleNavigate = (view: AppView) => {
    if (view !== 'landing' && !authUser) {
      handleOpenAuth('login', t.authGateNotice);
      return;
    }
    if (
      authUser?.role === 'member' &&
      (view === 'community' || view === 'finance')
    ) {
      showToast(
        language === 'my'
          ? 'မိသားစုဝင်များသည် အိမ်မှုတာဝန်နှင့် မိသားစုမှတ်တမ်းကိုသာ ကြည့်ရှုနိုင်ပါသည်။'
          : 'Family members can only access Tasks, History, Chat, and Profile.'
      );
      setCurrentView('household');
      return;
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCommunityCategory = (cat: ForumCategoryId) => {
    if (!authUser) {
      handleOpenAuth('login', t.authGateNotice);
      return;
    }
    if (!canAccessFullApp) {
      handleNavigate('household');
      return;
    }
    setActiveCategory(cat);
    handleNavigate('community');
  };

  const handleOpenComposer = (
    preset: 'default' | 'photo' | 'poll' | 'anonymous' = 'default'
  ) => {
    if (!authUser) {
      handleOpenAuth('login', t.authGateNotice);
      return;
    }
    if (!canAccessFullApp) return;
    setComposerPreset(preset);
    if (currentView !== 'community') {
      setCurrentView('community');
    }
    setIsComposerOpen(true);
  };

  // Family Member Management Handlers (Mother & Admin)
  const handleCreateMember = async (payload: {
    name: string;
    roleLabel: string;
    occupationRole: OccupationRole;
    availableSlots: TimeSlot[];
    avatarKey: AvatarKey;
    loginId?: string;
    password?: string;
  }): Promise<boolean> => {
    const id = `member-${Date.now()}`;
    const handleBase = payload.name
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 20);
    const handle = `@${handleBase || `member_${id.slice(-4)}`}`;

    try {
      const res = await api.createMember({
        id,
        name: payload.name,
        roleLabel: payload.roleLabel,
        occupationRole: payload.occupationRole,
        availableSlots: payload.availableSlots,
        handle,
        avatarKey: payload.avatarKey,
        loginId: payload.loginId,
        password: payload.password,
      });

      const newMember: FamilyMember = {
        id,
        householdId: authUser?.householdId,
        authUserId: res.authUserId,
        loginId: res.credentials.loginId,
        systemRole: 'member',
        name: payload.name,
        roleLabel: payload.roleLabel,
        occupationRole: payload.occupationRole,
        availableSlots: payload.availableSlots,
        handle,
        avatarKey: payload.avatarKey,
        availability: 'available',
        availabilityLabel: 'Available now',
        weeklyHours: 0,
        isRestDay: false,
      };
      setMembers((prev) => [...prev, newMember]);
      setGeneratedCredentials(res.credentials);
      refreshHistory();
      showToast(
        language === 'my'
          ? `${payload.name} အတွက် Login ID နှင့် စကားဝှက် ထုတ်ပေးပြီးပါပြီ။`
          : `Added ${payload.name} and generated login credentials.`
      );
      return true;
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : language === 'my'
          ? 'မိသားစုဝင် ထည့်သွင်း၍ မရပါ။'
          : 'Could not add family member.'
      );
      return false;
    }
  };

  const handleResetCredentials = async (memberId: string) => {
    try {
      const res = await api.resetMemberCredentials(memberId);
      setGeneratedCredentials(res.credentials);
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
      await api.deleteMember(memberId);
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
    occupationRole: string,
    availableSlots: TimeSlot[]
  ): Promise<boolean> => {
    const prevMembers = members;
    setMembers((prev) =>
      prev.map((m) =>
        m.id === memberId ? { ...m, occupationRole, availableSlots } : m
      )
    );
    try {
      await api.updateMember(memberId, { occupationRole, availableSlots });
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
    const nextPoll = {
      ...target.poll,
      votedOptionId: optionId,
      totalVotes: prevVoted ? target.poll.totalVotes : target.poll.totalVotes + 1,
      options: updatedOptions,
    };

    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, poll: nextPoll } : p)));
    api.updatePostPoll(postId, nextPoll).catch(() => {
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, poll: target.poll } : p)));
      showToast(
        language === 'my' ? 'မဲပေးမှုကို သိမ်းဆည်း၍ မရပါ။' : 'Could not save poll vote.'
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
    const newComment = {
      id: `c-${Date.now()}`,
      authorId: currentUser.id,
      authorName: currentUser.name,
      avatarKey: currentUser.avatarKey,
      timeLabel: language === 'my' ? 'ယခုလေးတင်' : 'Just now',
      text,
    };
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p))
    );
    api
      .addComment(postId, newComment)
      .then(() => {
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
    const authorId = currentUser?.id ?? 'anon';
    const newPost: ForumPost = {
      id: `post-${Date.now()}`,
      authorId,
      authorName: payload.isAnonymous
        ? language === 'my'
          ? 'အမည်မဖော်လိုသူ'
          : 'Anonymous Member'
        : currentUser?.name ?? (language === 'my' ? 'အိမ်ရှင်မ' : 'Eain Shin Ma'),
      authorHandle: payload.isAnonymous ? 'Anonymous' : currentUser?.handle ?? '@member',
      avatarKey: payload.isAnonymous ? 'anon' : currentUser?.avatarKey ?? 'thiri',
      isAnonymous: payload.isAnonymous,
      timeLabel: language === 'my' ? 'ယခုလေးတင်' : 'Just now',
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
      await api.createPost(newPost);
      setPosts((prev) => [newPost, ...prev]);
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

  const handleDeletePost = (postId: string) => {
    const prevPosts = posts;
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    api
      .deletePost(postId)
      .then(() => {
        showToast(
          language === 'my' ? 'ပို့စ်ကို ဖျက်သိမ်းပြီးပါပြီ။' : 'Discussion deleted.'
        );
      })
      .catch(() => {
        setPosts(prevPosts);
        showToast(
          language === 'my' ? 'ပို့စ်ကို ဖျက်သိမ်း၍ မရပါ။' : 'Could not delete discussion.'
        );
      });
  };

  // Household & Smart Coordination Handlers
  const handleUpdateTaskStatus = (taskId: string, status: TaskStatus) => {
    const prevTasks = tasks;
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? { ...task, status, isOverdue: status === 'completed' ? false : task.isOverdue }
          : task
      )
    );
    api
      .updateTaskStatus(taskId, status)
      .then(() => {
        refreshHistory();
      })
      .catch(() => {
        setTasks(prevTasks);
        showToast(
          language === 'my'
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
    api
      .createTask(created)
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

  const handleDeleteTask = (taskId: string) => {
    const prevTasks = tasks;
    setTasks((prev) => prev.filter((task) => task.id !== taskId));
    api
      .deleteTask(taskId)
      .then(() => {
        refreshHistory();
        showToast(language === 'my' ? 'တာဝန်ကို ဖျက်သိမ်းပြီးပါပြီ။' : 'Task deleted.');
      })
      .catch(() => {
        setTasks(prevTasks);
        showToast(
          language === 'my' ? 'တာဝန်ကို ဖျက်သိမ်း၍ မရပါ။' : 'Could not delete task.'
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
    api
      .updateMember(memberId, {
        availability: status,
        availabilityLabel: label,
        isRestDay: status === 'rest',
      })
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

  const handleCreateSuggestion = (payload: Omit<SmartSuggestion, 'id' | 'status'>) => {
    const created: SmartSuggestion = {
      ...payload,
      id: `sug-${Date.now()}`,
      status: 'pending',
    };
    api
      .createSuggestion(created)
      .then(() => {
        setSuggestions((prev) => [...prev, created]);
        showToast(
          language === 'my'
            ? 'Smart အကြံပြုချက်အသစ် ထည့်သွင်းပြီးပါပြီ။'
            : 'Smart suggestion created.'
        );
      })
      .catch((err) => {
        showToast(
          err instanceof Error
            ? err.message
            : language === 'my'
            ? 'အကြံပြုချက် ဖန်တီး၍ မရပါ။'
            : 'Could not create suggestion.'
        );
      });
  };

  const handleAcceptSuggestion = (suggestionId: string, memberId: string) => {
    const target = suggestions.find((s) => s.id === suggestionId);
    if (!target || target.status === 'accepted') return;

    const addedHours = Number((target.durationMinutes / 60).toFixed(1));
    const targetMember = members.find((m) => m.id === memberId);
    const nextHours = targetMember
      ? Number((targetMember.weeklyHours + addedHours).toFixed(1))
      : undefined;

    setSuggestions((prev) =>
      prev.map((s) =>
        s.id === suggestionId ? { ...s, status: 'accepted', recommendedMemberId: memberId } : s
      )
    );
    if (nextHours !== undefined) {
      setMembers((prev) =>
        prev.map((m) => (m.id === memberId ? { ...m, weeklyHours: nextHours } : m))
      );
    }

    api
      .updateSuggestion(suggestionId, 'accepted', memberId)
      .then(() => {
        if (nextHours !== undefined) {
          return api.updateMember(memberId, { weeklyHours: nextHours });
        }
        return undefined;
      })
      .catch(() => {
        showToast(
          language === 'my'
            ? 'အကြံပြုချက်ကို သိမ်းဆည်း၍ မရပါ။'
            : 'Could not update suggestion.'
        );
      });

    handleCreateTask({
      title: target.taskTitle,
      category: target.category,
      priority: 'Medium',
      status: 'pending',
      timeLabel: target.timeLabel,
      durationMinutes: target.durationMinutes,
      assigneeId: memberId,
      dayOfWeek: 'Mon',
    });
  };

  const handleDeferSuggestion = (suggestionId: string) => {
    setSuggestions((prev) =>
      prev.map((s) => (s.id === suggestionId ? { ...s, status: 'deferred' } : s))
    );
    api.updateSuggestion(suggestionId, 'deferred').catch(() => {
      showToast(
        language === 'my' ? 'အကြံပြုချက်ကို ရွှေ့ဆိုင်း၍ မရပါ။' : 'Could not defer suggestion.'
      );
    });
  };

  const handleCreateExchange = (payload: Omit<ExchangeRequest, 'id' | 'timeAgo' | 'status'>) => {
    const created: ExchangeRequest = {
      ...payload,
      id: `ex-${Date.now()}`,
      timeAgo: language === 'my' ? 'ယခုလေးတင်' : 'Just now',
      status: 'pending',
    };
    const fromMember = members.find((m) => m.id === created.fromMemberId);
    const toMember = members.find((m) => m.id === created.toMemberId);
    api
      .createExchange(created)
      .then(() => {
        setExchanges((prev) => [created, ...prev]);
        refreshHistory();
        showToast(
          language === 'my'
            ? 'တာဝန်လဲလှယ်ရန် တောင်းဆိုမှု ပေးပို့ပြီးပါပြီ။'
            : 'Task swap request sent.'
        );
        pushNotification(
          language === 'my' ? 'တာဝန်လဲလှယ်ရန် တောင်းဆိုမှု' : 'Task Swap Request',
          language === 'my'
            ? `${fromMember?.name ?? 'မိသားစုဝင်'} မှ ${toMember?.name ?? 'မိသားစုဝင်'} ထံ "${created.taskTitle}" လဲလှယ်ရန် တောင်းဆိုထားပါသည်။`
            : `${fromMember?.name ?? 'Member'} requested ${toMember?.name ?? 'Member'} to swap "${created.taskTitle}".`,
          'smart'
        );
      })
      .catch((err) => {
        showToast(
          err instanceof Error
            ? err.message
            : language === 'my'
            ? 'တောင်းဆိုမှု ပေးပို့၍ မရပါ။'
            : 'Could not send swap request.'
        );
      });
  };

  const handleApproveExchange = (exchangeId: string) => {
    const ex = exchanges.find((e) => e.id === exchangeId);
    if (!ex || ex.status === 'approved') return;

    setExchanges((prev) =>
      prev.map((e) => (e.id === exchangeId ? { ...e, status: 'approved' } : e))
    );

    const toMember = members.find((m) => m.id === ex.toMemberId);
    const fromMember = members.find((m) => m.id === ex.fromMemberId);
    const toHours = toMember ? Number((toMember.weeklyHours + 0.5).toFixed(1)) : undefined;
    const fromHours = fromMember
      ? Math.max(0, Number((fromMember.weeklyHours - 0.5).toFixed(1)))
      : undefined;

    setMembers((prev) =>
      prev.map((m) => {
        if (m.id === ex.toMemberId && toHours !== undefined) return { ...m, weeklyHours: toHours };
        if (m.id === ex.fromMemberId && fromHours !== undefined)
          return { ...m, weeklyHours: fromHours };
        return m;
      })
    );

    api
      .updateExchange(exchangeId, { status: 'approved' })
      .then(async () => {
        if (toHours !== undefined) await api.updateMember(ex.toMemberId, { weeklyHours: toHours });
        if (fromHours !== undefined)
          await api.updateMember(ex.fromMemberId, { weeklyHours: fromHours });
        refreshHistory();
        showToast(
          language === 'my'
            ? 'တာဝန်လဲလှယ်မှုကို အတည်ပြုပြီးပါပြီ။'
            : 'Task swap approved.'
        );
      })
      .catch(() => {
        showToast(
          language === 'my'
            ? 'တာဝန်လဲလှယ်မှုကို အတည်ပြု၍ မရပါ။'
            : 'Could not approve task swap.'
        );
      });
  };

  const handleAdjustExchangeTime = (exchangeId: string, newTime: string) => {
    setExchanges((prev) =>
      prev.map((e) => (e.id === exchangeId ? { ...e, proposedTime: newTime } : e))
    );
    api
      .updateExchange(exchangeId, { proposedTime: newTime })
      .then(() =>
        showToast(
          language === 'my'
            ? 'လဲလှယ်မည့်အချိန်ကို ညှိနှိုင်းပြီးပါပြီ။'
            : 'Proposed time updated.'
        )
      )
      .catch(() =>
        showToast(
          language === 'my' ? 'အချိန်ညှိနှိုင်း၍ မရပါ။' : 'Could not update proposed time.'
        )
      );
  };

  const handleToggleRestDay = (memberId: string) => {
    const target = members.find((m) => m.id === memberId);
    if (!target) return;
    const nextRest = !target.isRestDay;
    const nextAvailability: AvailabilityStatus = nextRest ? 'rest' : 'available';
    const nextLabel = nextRest ? 'Rest Day Active' : 'Available now';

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
    api
      .updateMember(memberId, {
        isRestDay: nextRest,
        availability: nextAvailability,
        availabilityLabel: nextLabel,
      })
      .then(() => refreshHistory())
      .catch(() =>
        showToast(
          language === 'my' ? 'Rest Day ပြောင်းလဲ၍ မရပါ။' : 'Could not toggle Rest Day.'
        )
      );
  };

  const showWorkspace = Boolean(authUser) && currentView !== 'landing';

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface font-body">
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
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8">
          <div className="w-12 h-12 rounded-2xl bg-light-primary flex items-center justify-center text-light-on-primary animate-pulse shadow-card">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              cottage
            </span>
          </div>
          <p className="font-label text-label-lg text-light-on-surface-variant">{t.loadingDb}</p>
        </div>
      ) : !showWorkspace ? (
        <LandingView
          isAuthenticated={Boolean(authUser)}
          authUser={authUser}
          publicSummary={publicSummary}
          posts={authUser && canAccessFullApp ? posts : []}
          tasks={authUser ? tasks : []}
          members={authUser ? members : []}
          currentUser={currentUser}
          language={language}
          onChangeLanguage={setLanguage}
          onNavigate={handleNavigate}
          onOpenCommunityCategory={handleOpenCommunityCategory}
          onOpenAuth={(mode) => handleOpenAuth(mode)}
          onOpenInfoModal={(topic) => setActiveInfoTopic(topic)}
        />
      ) : (
        <>
          <AppHeader
            currentView={currentView}
            onNavigate={handleNavigate}
            unreadNotifications={unreadNotifications}
            onOpenMessages={() => setIsMessagesOpen(true)}
            onOpenComposer={() => handleOpenComposer('default')}
            authUser={authUser}
            currentUser={currentUser}
            language={language}
            onChangeLanguage={setLanguage}
          />

          {currentView === 'community' && canAccessFullApp && (
            <CommunityView
              language={language}
              posts={posts}
              currentUser={currentUser}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onToggleLike={handleToggleLike}
              onToggleSave={handleToggleSave}
              onVotePoll={handleVotePoll}
              onAddComment={handleAddComment}
              onDeletePost={handleDeletePost}
              isComposerOpen={isComposerOpen}
              composerPreset={composerPreset}
              onOpenComposer={handleOpenComposer}
              onCloseComposer={() => setIsComposerOpen(false)}
              onCreatePost={handleCreatePost}
              onOpenProfile={() => handleNavigate('profile')}
              onShowToast={showToast}
            />
          )}

          {currentView === 'household' && (
            <HouseholdView
              language={language}
              tasks={tasks}
              members={members}
              currentUser={currentUser}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onNavigate={handleNavigate}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onCreateTask={handleCreateTask}
              onDeleteTask={handleDeleteTask}
              onOpenProfile={() => handleNavigate('profile')}
            />
          )}

          {currentView === 'smart' && (
            <SmartCoordinationView
              language={language}
              members={members}
              tasks={tasks}
              currentUser={currentUser}
              suggestions={suggestions}
              exchanges={exchanges}
              onNavigate={handleNavigate}
              onUpdateAvailability={handleUpdateAvailability}
              onCreateSuggestion={handleCreateSuggestion}
              onAcceptSuggestion={handleAcceptSuggestion}
              onDeferSuggestion={handleDeferSuggestion}
              onCreateExchange={handleCreateExchange}
              onApproveExchange={handleApproveExchange}
              onAdjustExchangeTime={handleAdjustExchangeTime}
              onToggleRestDay={handleToggleRestDay}
              onOpenProfile={() => handleNavigate('profile')}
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
                setBudgetPlan(plan);
                try {
                  await api.saveBudgetPlan(plan);
                  showToast(
                    language === 'my'
                      ? 'လစဉ်ဘတ်ဂျက်နှင့် ဦးစားပေးများ သိမ်းဆည်းပြီးပါပြီ။'
                      : 'Monthly budget plan & priorities saved.'
                  );
                } catch {
                  showToast(
                    language === 'my'
                      ? 'ဘတ်ဂျက်အစီအစဉ် သိမ်းဆည်း၍ မရပါ။'
                      : 'Could not save budget plan.'
                  );
                }
              }}
              onAddEntry={(entry) => {
                const created: FinanceEntry = { ...entry, id: `fin-${Date.now()}` };
                api
                  .createFinanceEntry(created)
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
              onDeleteEntry={(id) => {
                const prev = financeEntries;
                setFinanceEntries((list) => list.filter((e) => e.id !== id));
                api.deleteFinanceEntry(id).catch(() => {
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
                api.markAllNotificationsRead().catch(() => {});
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
              authUser={authUser}
              members={members}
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
              onDismissCredentials={() => setGeneratedCredentials(null)}
              onCreateMember={handleCreateMember}
              onUpdateAvailability={handleUpdateAvailability}
              onUpdateSchedule={handleUpdateSchedule}
              onResetCredentials={handleResetCredentials}
              onDeleteMember={handleDeleteMember}
              onLogout={() => void handleLogout()}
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

      {/* Auth Modal (Log In / Mother Sign Up) */}
      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        language={language}
        noticeMessage={authNotice}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthNotice(null);
        }}
        onAuthSuccess={(user, token) => void handleAuthSuccess(user, token)}
      />

      {/* Authenticated Interactive Modals */}
      {authUser && (
        <>

          <MessagesModal
            open={isMessagesOpen}
            currentUser={currentUser}
            messages={messages}
            language={language}
            onOpenProfile={() => {
              setIsMessagesOpen(false);
              handleNavigate('profile');
            }}
            onSendMessage={(text) => {
              if (!currentUser) return;
              const created: DirectMessage = {
                id: `msg-${Date.now()}`,
                senderId: currentUser.id,
                senderName: currentUser.name,
                avatarKey: currentUser.avatarKey,
                text,
                timeLabel: language === 'my' ? 'ယခုလေးတင်' : 'Just now',
                isMe: true,
              };
              api
                .createMessage({
                  id: created.id,
                  senderId: currentUser.id,
                  senderName: currentUser.name,
                  avatarKey: currentUser.avatarKey,
                  text,
                })
                .then(() => {
                  setMessages((prev) => [...prev, created]);
                })
                .catch(() => {
                  showToast(
                    language === 'my' ? 'စာတိုပေးပို့၍ မရပါ။' : 'Could not send message.'
                  );
                });
            }}
            onClose={() => setIsMessagesOpen(false)}
          />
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
          className="fixed bottom-20 md:bottom-6 right-4 z-50 px-4 py-3 rounded-2xl bg-light-on-surface text-white shadow-xl font-label text-label-md flex items-center gap-2.5"
        >
          <span className="material-symbols-outlined text-title-md text-saffron">
            check_circle
          </span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
