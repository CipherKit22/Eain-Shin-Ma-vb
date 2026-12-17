import React from 'react';
import { AppHeader } from './components/AppHeader';
import { AuthModal } from './components/AuthModal';
import { CommunityView } from './components/CommunityView';
import { FinanceView, RecipesView, ResourcesView } from './components/ExtrasViews';
import { HouseholdView } from './components/HouseholdView';
import { LandingView } from './components/LandingView';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  DetailModal,
  MessagesModal,
  NotificationsModal,
} from './components/ModalsAndDrawers';
import { ProfileView } from './components/ProfileView';
import { SmartCoordinationView } from './components/SmartCoordinationView';
import { CATEGORY_LABELS, TRANSLATIONS, type Language } from './i18n/translations';
import { api } from './services/api';
import type {
  AppView,
  ArticleItem,
  AuthUser,
  AvailabilityStatus,
  AvatarKey,
  DirectMessage,
  ExchangeRequest,
  FamilyMember,
  FinanceEntry,
  ForumCategoryId,
  ForumPost,
  HouseholdTask,
  NotificationItem,
  PublicSummary,
  RecipeItem,
  SmartSuggestion,
  TaskStatus,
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

type DbStatus = 'idle' | 'loading' | 'ready' | 'not-configured' | 'schema-error';

export default function App() {
  const [language, setLanguage] = useUiPreference<Language>('esm_lang', 'my');
  const [currentView, setCurrentView] = useUiPreference<AppView>('esm_view', 'landing');
  const [currentUserId, setCurrentUserId] = useUiPreference<string>('esm_user_id', '');
  const [followedAuthorIds, setFollowedAuthorIds] = useUiPreference<string[]>('esm_followed', []);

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
  const [recipes, setRecipes] = React.useState<RecipeItem[]>([]);
  const [articles, setArticles] = React.useState<ArticleItem[]>([]);
  const [financeEntries, setFinanceEntries] = React.useState<FinanceEntry[]>([]);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [messages, setMessages] = React.useState<DirectMessage[]>([]);

  const [dbStatus, setDbStatus] = React.useState<DbStatus>('idle');
  const [dbError, setDbError] = React.useState<string | null>(null);

  // Transient UI state
  const [searchQuery, setSearchQuery] = React.useState('');
  const [activeCategory, setActiveCategory] = React.useState<ForumCategoryId>('all');
  const [isComposerOpen, setIsComposerOpen] = React.useState(false);
  const [composerPreset, setComposerPreset] = React.useState<
    'default' | 'photo' | 'poll' | 'anonymous'
  >('default');

  const [isNotificationsOpen, setIsNotificationsOpen] = React.useState(false);
  const [isMessagesOpen, setIsMessagesOpen] = React.useState(false);
  const [activeRecipe, setActiveRecipe] = React.useState<RecipeItem | null>(null);
  const [activeArticle, setActiveArticle] = React.useState<ArticleItem | null>(null);
  const [activeInfoTopic, setActiveInfoTopic] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const currentUser = React.useMemo(() => {
    if (!authUser) return null;
    return (
      members.find((m) => m.id === currentUserId) ??
      members.find((m) => m.id === authUser.id) ??
      members[0] ??
      null
    );
  }, [authUser, members, currentUserId]);

  const unreadNotifications = notifications.filter((n) => !n.read).length;

  const showToast = React.useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const clearSessionData = React.useCallback(() => {
    api.setAccessToken(null);
    setAuthUser(null);
    setMembers([]);
    setPosts([]);
    setTasks([]);
    setSuggestions([]);
    setExchanges([]);
    setRecipes([]);
    setArticles([]);
    setFinanceEntries([]);
    setNotifications([]);
    setMessages([]);
    setDbStatus('idle');
    setCurrentView('landing');
    setIsNotificationsOpen(false);
    setIsMessagesOpen(false);
    setIsComposerOpen(false);
    setActiveRecipe(null);
    setActiveArticle(null);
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
    setRecipes(res.data.recipes);
    setArticles(res.data.articles);
    setFinanceEntries(res.data.financeEntries);
    setNotifications(res.data.notifications);
    setMessages(res.data.messages);
  }, [clearSessionData]);

  React.useEffect(() => {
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
    setCurrentUserId(user.id);
    setAuthModalOpen(false);
    setAuthNotice(null);
    await loadDatabase();
    setCurrentView('community');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(
      language === 'my'
        ? `ကြိုဆိုပါတယ် ${user.name}!`
        : `Welcome back, ${user.name}!`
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
    showToast(
      language === 'my' ? 'အကောင့်မှ ထွက်ပြီးပါပြီ။' : 'You have logged out.'
    );
  };

  const handleNavigate = (view: AppView) => {
    if (view !== 'landing' && !authUser) {
      handleOpenAuth('login', t.authGateNotice);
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
    setComposerPreset(preset);
    if (currentView !== 'community') {
      setCurrentView('community');
    }
    setIsComposerOpen(true);
  };

  // Family Member Handler
  const handleCreateMember = async (payload: {
    name: string;
    roleLabel: string;
    avatarKey: AvatarKey;
  }): Promise<boolean> => {
    const id = `member-${Date.now()}`;
    const handleBase = payload.name
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 20);
    const handle = `@${handleBase || `member_${id.slice(-4)}`}`;

    const newMember: FamilyMember = {
      id,
      name: payload.name,
      roleLabel: payload.roleLabel,
      handle,
      avatarKey: payload.avatarKey,
      availability: 'available',
      availabilityLabel: 'Available now',
      weeklyHours: 0,
      isRestDay: false,
    };

    try {
      await api.createMember({
        id,
        name: payload.name,
        roleLabel: payload.roleLabel,
        handle,
        avatarKey: payload.avatarKey,
      });
      setMembers((prev) => [...prev, newMember]);
      setCurrentUserId(id);
      showToast(
        language === 'my'
          ? `${payload.name} ကို မိသားစုဝင်အဖြစ် ထည့်သွင်းပြီးပါပြီ။`
          : `${payload.name} added to your family profiles.`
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
          ? 'မှတ်ချက်ပေးရန် မိသားစုအကောင့်တစ်ခု ရွေးချယ်ပါ။'
          : 'Select a family profile to comment.'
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
          ? 'အမည်မဖော်လိုသူ မိသားစုဝင်'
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

  const handleToggleFollow = (authorId: string) => {
    setFollowedAuthorIds((prev) =>
      prev.includes(authorId) ? prev.filter((id) => id !== authorId) : [...prev, authorId]
    );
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
    api.updateTaskStatus(taskId, status).catch(() => {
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
      .catch(() =>
        showToast(
          language === 'my' ? 'Rest Day ပြောင်းလဲ၍ မရပါ။' : 'Could not toggle Rest Day.'
        )
      );
  };

  const handleCreateRecipe = (payload: Omit<RecipeItem, 'id' | 'saved'>) => {
    const created: RecipeItem = {
      ...payload,
      id: `rec-${Date.now()}`,
      saved: false,
    };
    api
      .createRecipe(created)
      .then(() => {
        setRecipes((prev) => [created, ...prev]);
        showToast(
          language === 'my' ? 'ဟင်းချက်နည်းအသစ်ကို သိမ်းဆည်းပြီးပါပြီ။' : 'Recipe saved.'
        );
      })
      .catch((err) => {
        showToast(
          err instanceof Error
            ? err.message
            : language === 'my'
            ? 'ဟင်းချက်နည်း သိမ်းဆည်း၍ မရပါ။'
            : 'Could not save recipe.'
        );
      });
  };

  const handleDeleteRecipe = (recipeId: string) => {
    const prevRecipes = recipes;
    setRecipes((prev) => prev.filter((r) => r.id !== recipeId));
    if (activeRecipe?.id === recipeId) setActiveRecipe(null);
    api
      .deleteRecipe(recipeId)
      .then(() => {
        showToast(
          language === 'my' ? 'ဟင်းချက်နည်းကို ဖျက်သိမ်းပြီးပါပြီ။' : 'Recipe deleted.'
        );
      })
      .catch(() => {
        setRecipes(prevRecipes);
        showToast(
          language === 'my' ? 'ဟင်းချက်နည်း ဖျက်သိမ်း၍ မရပါ။' : 'Could not delete recipe.'
        );
      });
  };

  const handleCreateArticle = (payload: Omit<ArticleItem, 'id'>) => {
    const created: ArticleItem = {
      ...payload,
      id: `art-${Date.now()}`,
    };
    api
      .createArticle(created)
      .then(() => {
        setArticles((prev) => [created, ...prev]);
        showToast(
          language === 'my' ? 'ဆောင်းပါးအသစ်ကို သိမ်းဆည်းပြီးပါပြီ။' : 'Article saved.'
        );
      })
      .catch((err) => {
        showToast(
          err instanceof Error
            ? err.message
            : language === 'my'
            ? 'ဆောင်းပါး သိမ်းဆည်း၍ မရပါ။'
            : 'Could not save article.'
        );
      });
  };

  const handleDeleteArticle = (articleId: string) => {
    const prevArticles = articles;
    setArticles((prev) => prev.filter((a) => a.id !== articleId));
    if (activeArticle?.id === articleId) setActiveArticle(null);
    api
      .deleteArticle(articleId)
      .then(() => {
        showToast(language === 'my' ? 'ဆောင်းပါးကို ဖျက်သိမ်းပြီးပါပြီ။' : 'Article deleted.');
      })
      .catch(() => {
        setArticles(prevArticles);
        showToast(
          language === 'my' ? 'ဆောင်းပါး ဖျက်သိမ်း၍ မရပါ။' : 'Could not delete article.'
        );
      });
  };

  const handleAddShoppingTask = (recipeTitle: string) => {
    const targetMember = currentUser ?? members[0];
    if (!targetMember) {
      showToast(
        language === 'my'
          ? 'ဈေးဝယ်စာရင်းထည့်ရန် မိသားစုဝင်တစ်ဦးကို အရင်ထည့်သွင်းပေးပါ။'
          : 'Add a family member first to create a shopping task.'
      );
      setCurrentView('profile');
      return;
    }
    handleCreateTask({
      title:
        language === 'my'
          ? `${recipeTitle} — ပါဝင်ပစ္စည်းများ ဝယ်ရန်`
          : `Buy ingredients for ${recipeTitle}`,
      category: 'Shopping',
      priority: 'Medium',
      status: 'pending',
      timeLabel: language === 'my' ? 'မနက်ဖြန် မနက်' : 'Tomorrow morning',
      durationMinutes: 30,
      assigneeId: targetMember.id,
      dayOfWeek: 'Tue',
    });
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
          posts={authUser ? posts : []}
          tasks={authUser ? tasks : []}
          members={authUser ? members : []}
          recipes={authUser ? recipes : []}
          articles={authUser ? articles : []}
          currentUser={currentUser}
          language={language}
          onChangeLanguage={setLanguage}
          onNavigate={handleNavigate}
          onOpenCommunityCategory={handleOpenCommunityCategory}
          onOpenAuth={(mode) => handleOpenAuth(mode)}
          onOpenRecipe={(r) => setActiveRecipe(r)}
          onOpenArticle={(a) => setActiveArticle(a)}
          onOpenInfoModal={(topic) => setActiveInfoTopic(topic)}
        />
      ) : (
        <>
          <AppHeader
            currentView={currentView}
            onNavigate={handleNavigate}
            unreadNotifications={unreadNotifications}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            onOpenMessages={() => setIsMessagesOpen(true)}
            onOpenComposer={() => handleOpenComposer('default')}
            authUser={authUser}
            currentUser={currentUser}
            language={language}
            onChangeLanguage={setLanguage}
          />

          {currentView === 'community' && (
            <CommunityView
              language={language}
              posts={posts}
              members={members}
              currentUser={currentUser}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              followedAuthorIds={followedAuthorIds}
              onToggleFollow={handleToggleFollow}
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

          {currentView === 'recipes' && (
            <RecipesView
              language={language}
              recipes={recipes}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onCreateRecipe={handleCreateRecipe}
              onDeleteRecipe={handleDeleteRecipe}
              onToggleSaveRecipe={(id) => {
                const target = recipes.find((r) => r.id === id);
                if (!target) return;
                const nextSaved = !target.saved;
                setRecipes((prev) =>
                  prev.map((r) => (r.id === id ? { ...r, saved: nextSaved } : r))
                );
                api.updateRecipeSave(id, nextSaved).catch(() => {
                  setRecipes((prev) =>
                    prev.map((r) => (r.id === id ? { ...r, saved: target.saved } : r))
                  );
                  showToast(
                    language === 'my'
                      ? 'ဟင်းချက်နည်း သိမ်းဆည်း၍ မရပါ။'
                      : 'Could not save recipe.'
                  );
                });
              }}
              onOpenRecipe={(r) => setActiveRecipe(r)}
              onAddShoppingTask={handleAddShoppingTask}
            />
          )}

          {currentView === 'finance' && (
            <FinanceView
              language={language}
              entries={financeEntries}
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

          {currentView === 'resources' && (
            <ResourcesView
              language={language}
              articles={articles}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onCreateArticle={handleCreateArticle}
              onDeleteArticle={handleDeleteArticle}
              onOpenArticle={(a) => setActiveArticle(a)}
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
              savedPostsCount={posts.filter((p) => p.savedByMe).length}
              onSelectUser={(id) => {
                setCurrentUserId(id);
                const next = members.find((m) => m.id === id);
                if (next) {
                  showToast(
                    language === 'my'
                      ? `${next.name} အဖြစ် အကောင့်ပြောင်းလဲပြီးပါပြီ။`
                      : `Switched profile to ${next.name}.`
                  );
                }
              }}
              onCreateMember={handleCreateMember}
              onUpdateAvailability={handleUpdateAvailability}
              onLogout={() => void handleLogout()}
            />
          )}

          <MobileBottomNav
            currentView={currentView}
            onNavigate={handleNavigate}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            unreadNotifications={unreadNotifications}
            language={language}
          />
        </>
      )}

      {/* Auth Modal (Log In / Sign Up) */}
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
          <NotificationsModal
            open={isNotificationsOpen}
            notifications={notifications}
            language={language}
            onMarkAllRead={() => {
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
              api.markAllNotificationsRead().catch(() => {});
            }}
            onSelectNotification={(targetView, id) => {
              setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, read: true } : n))
              );
              api.markNotificationRead(id).catch(() => {});
              setIsNotificationsOpen(false);
              handleNavigate(targetView);
            }}
            onClose={() => setIsNotificationsOpen(false)}
          />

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
        recipe={authUser ? activeRecipe : null}
        article={authUser ? activeArticle : null}
        infoTopic={activeInfoTopic}
        language={language}
        onClose={() => {
          setActiveRecipe(null);
          setActiveArticle(null);
          setActiveInfoTopic(null);
        }}
        onAddShoppingTask={handleAddShoppingTask}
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

