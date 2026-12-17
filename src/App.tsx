import React from 'react';
import { AppHeader } from './components/AppHeader';
import { CommunityView } from './components/CommunityView';
import { FinanceView, RecipesView, ResourcesView } from './components/ExtrasViews';
import { HouseholdView } from './components/HouseholdView';
import { LandingView } from './components/LandingView';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  DetailModal,
  MessagesModal,
  NotificationsModal,
  ProfileModal,
} from './components/ModalsAndDrawers';
import { SmartCoordinationView } from './components/SmartCoordinationView';
import {
  INITIAL_ARTICLES,
  INITIAL_EXCHANGES,
  INITIAL_FAMILY_MEMBERS,
  INITIAL_FINANCE_ENTRIES,
  INITIAL_MESSAGES,
  INITIAL_NOTIFICATIONS,
  INITIAL_POSTS,
  INITIAL_RECIPES,
  INITIAL_SUGGESTIONS,
  INITIAL_TASKS,
} from './data/initialData';
import { api } from './services/api';
import type {
  AppView,
  ArticleItem,
  AvailabilityStatus,
  DirectMessage,
  ExchangeRequest,
  FamilyMember,
  FinanceEntry,
  ForumCategoryId,
  ForumPost,
  HouseholdTask,
  NotificationItem,
  RecipeItem,
  SmartSuggestion,
  TaskStatus,
} from './types';

function usePersistentState<T>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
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

const CATEGORY_LABELS: Record<Exclude<ForumCategoryId, 'all'>, string> = {
  cooking: 'Cooking & Food',
  parenting: 'Parenting & Children',
  household: 'Household Management',
  finance: 'Family Finance',
  wellness: "Women's Wellness",
  business: 'Home Business',
};

export default function App() {
  const [currentView, setCurrentView] = usePersistentState<AppView>('esm_view', 'landing');
  const [currentUserId, setCurrentUserId] = usePersistentState<string>('esm_user_id', 'thiri');

  const [members, setMembers] = usePersistentState<FamilyMember[]>(
    'esm_members',
    INITIAL_FAMILY_MEMBERS
  );
  const [posts, setPosts] = usePersistentState<ForumPost[]>('esm_posts', INITIAL_POSTS);
  const [followedAuthorIds, setFollowedAuthorIds] = usePersistentState<string[]>(
    'esm_followed',
    ['maymay']
  );
  const [tasks, setTasks] = usePersistentState<HouseholdTask[]>('esm_tasks', INITIAL_TASKS);
  const [suggestions, setSuggestions] = usePersistentState<SmartSuggestion[]>(
    'esm_suggestions',
    INITIAL_SUGGESTIONS
  );
  const [exchanges, setExchanges] = usePersistentState<ExchangeRequest[]>(
    'esm_exchanges',
    INITIAL_EXCHANGES
  );
  const [recipes, setRecipes] = usePersistentState<RecipeItem[]>('esm_recipes', INITIAL_RECIPES);
  const [financeEntries, setFinanceEntries] = usePersistentState<FinanceEntry[]>(
    'esm_finance',
    INITIAL_FINANCE_ENTRIES
  );
  const [notifications, setNotifications] = usePersistentState<NotificationItem[]>(
    'esm_notifications',
    INITIAL_NOTIFICATIONS
  );
  const [messages, setMessages] = usePersistentState<DirectMessage[]>(
    'esm_messages',
    INITIAL_MESSAGES
  );

  // Transient UI state
  const [searchQuery, setSearchQuery] = React.useState('');
  const [activeCategory, setActiveCategory] = React.useState<ForumCategoryId>('all');
  const [isComposerOpen, setIsComposerOpen] = React.useState(false);
  const [composerPreset, setComposerPreset] = React.useState<
    'default' | 'photo' | 'poll' | 'anonymous'
  >('default');

  const [isProfileOpen, setIsProfileOpen] = React.useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = React.useState(false);
  const [isMessagesOpen, setIsMessagesOpen] = React.useState(false);
  const [activeRecipe, setActiveRecipe] = React.useState<RecipeItem | null>(null);
  const [activeArticle, setActiveArticle] = React.useState<ArticleItem | null>(null);
  const [activeInfoTopic, setActiveInfoTopic] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const [isBackendConnected, setIsBackendConnected] = React.useState(false);

  const currentUser = members.find((m) => m.id === currentUserId) ?? members[0];
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  const showToast = React.useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  React.useEffect(() => {
    let active = true;
    api.bootstrap().then((res) => {
      if (!active) return;
      if (res.configured && res.schemaReady && res.data) {
        setIsBackendConnected(true);
        setMembers(res.data.members);
        setPosts(res.data.posts);
        setTasks(res.data.tasks);
        setSuggestions(res.data.suggestions);
        setExchanges(res.data.exchanges);
        setRecipes(res.data.recipes);
        setFinanceEntries(res.data.financeEntries);
      }
    });
    return () => {
      active = false;
    };
  }, [setMembers, setPosts, setTasks, setSuggestions, setExchanges, setRecipes, setFinanceEntries]);

  React.useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleNavigate = (view: AppView) => {
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCommunityCategory = (cat: ForumCategoryId) => {
    setActiveCategory(cat);
    handleNavigate('community');
  };

  const handleOpenComposer = (preset: 'default' | 'photo' | 'poll' | 'anonymous' = 'default') => {
    setComposerPreset(preset);
    if (currentView !== 'community') {
      setCurrentView('community');
    }
    setIsComposerOpen(true);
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
    if (isBackendConnected) {
      api.updatePostLike(postId, nextLikes, nextLiked).catch(() => {});
    }
  };

  const handleToggleSave = (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const nextSaved = !target.savedByMe;

    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, savedByMe: nextSaved } : p))
    );
    if (isBackendConnected) {
      api.updatePostSave(postId, nextSaved).catch(() => {});
    }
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

    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, poll: nextPoll } : p))
    );
    if (isBackendConnected) {
      api.updatePostPoll(postId, nextPoll).catch(() => {});
    }
  };

  const handleAddComment = (postId: string, text: string) => {
    const newComment = {
      id: `c-${Date.now()}`,
      authorId: currentUser.id,
      authorName: currentUser.name,
      avatarKey: currentUser.avatarKey,
      timeLabel: 'ယခုလေးတင်',
      text,
    };
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p
      )
    );
    if (isBackendConnected) {
      api.addComment(postId, newComment).catch(() => {});
    }
  };

  const handleCreatePost = (payload: {
    category: Exclude<ForumCategoryId, 'all'>;
    title: string;
    body: string;
    isAnonymous: boolean;
    image?: string;
    pollOptions?: string[];
  }) => {
    const newPost: ForumPost = {
      id: `post-${Date.now()}`,
      authorId: currentUser.id,
      authorName: payload.isAnonymous ? 'အမည်မဖော်လိုသူ မိသားစုဝင်' : currentUser.name,
      authorHandle: payload.isAnonymous ? 'Anonymous' : currentUser.handle,
      avatarKey: payload.isAnonymous ? 'anon' : currentUser.avatarKey,
      isAnonymous: payload.isAnonymous,
      timeLabel: 'ယခုလေးတင်',
      minutesAgo: 0,
      category: payload.category,
      categoryLabel: CATEGORY_LABELS[payload.category],
      title: payload.title,
      body: payload.body,
      image: payload.image,
      imageAlt: payload.title,
      tags: [],
      likes: 1,
      likedByMe: true,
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
    setPosts((prev) => [newPost, ...prev]);
    if (isBackendConnected) {
      api.createPost(newPost).catch(() => {});
    }
  };

  const handleDeletePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    if (isBackendConnected) {
      api.deletePost(postId).catch(() => {});
    }
    showToast('ပို့စ်ကို ဖျက်သိမ်းပြီးပါပြီ။');
  };

  const handleToggleFollow = (authorId: string) => {
    setFollowedAuthorIds((prev) =>
      prev.includes(authorId) ? prev.filter((id) => id !== authorId) : [...prev, authorId]
    );
  };

  // Household & Smart Coordination Handlers
  const handleUpdateTaskStatus = (taskId: string, status: TaskStatus) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, status, isOverdue: status === 'completed' ? false : t.isOverdue } : t
      )
    );
    if (isBackendConnected) {
      api.updateTaskStatus(taskId, status).catch(() => {});
    }
  };

  const handleCreateTask = (task: Omit<HouseholdTask, 'id'>) => {
    const created: HouseholdTask = {
      ...task,
      id: `task-${Date.now()}`,
    };
    setTasks((prev) => [created, ...prev]);
    if (isBackendConnected) {
      api.createTask(created).catch(() => {});
    }
    showToast('တာဝန်အသစ်ကို ထည့်သွင်းပြီးပါပြီ။');
  };

  const handleDeleteTask = (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (isBackendConnected) {
      api.deleteTask(taskId).catch(() => {});
    }
  };

  const handleUpdateAvailability = (
    memberId: string,
    status: AvailabilityStatus,
    label: string
  ) => {
    setMembers((prev) =>
      prev.map((m) =>
        m.id === memberId
          ? { ...m, availability: status, availabilityLabel: label, isRestDay: status === 'rest' }
          : m
      )
    );
    if (isBackendConnected) {
      api
        .updateMember(memberId, {
          availability: status,
          availabilityLabel: label,
          isRestDay: status === 'rest',
        })
        .catch(() => {});
    }
    showToast('သင့်အားလပ်ချိန် အခြေအနေကို ပြောင်းလဲပြီးပါပြီ။');
  };

  const handleAcceptSuggestion = (suggestionId: string, memberId: string) => {
    const target = suggestions.find((s) => s.id === suggestionId);
    if (!target || target.status === 'accepted') return;

    setSuggestions((prev) =>
      prev.map((s) =>
        s.id === suggestionId ? { ...s, status: 'accepted', recommendedMemberId: memberId } : s
      )
    );

    const addedHours = Number((target.durationMinutes / 60).toFixed(1));
    const currentMember = members.find((m) => m.id === memberId);
    const nextHours = currentMember ? Number((currentMember.weeklyHours + addedHours).toFixed(1)) : undefined;

    setMembers((prev) =>
      prev.map((m) =>
        m.id === memberId ? { ...m, weeklyHours: Number((m.weeklyHours + addedHours).toFixed(1)) } : m
      )
    );

    if (isBackendConnected) {
      api.updateSuggestion(suggestionId, 'accepted', memberId).catch(() => {});
      if (nextHours !== undefined) {
        api.updateMember(memberId, { weeklyHours: nextHours }).catch(() => {});
      }
    }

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
    if (isBackendConnected) {
      api.updateSuggestion(suggestionId, 'deferred').catch(() => {});
    }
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
    const fromHours = fromMember ? Math.max(0, Number((fromMember.weeklyHours - 0.5).toFixed(1))) : undefined;

    setMembers((prev) =>
      prev.map((m) => {
        if (m.id === ex.toMemberId) return { ...m, weeklyHours: Number((m.weeklyHours + 0.5).toFixed(1)) };
        if (m.id === ex.fromMemberId)
          return { ...m, weeklyHours: Math.max(0, Number((m.weeklyHours - 0.5).toFixed(1))) };
        return m;
      })
    );

    if (isBackendConnected) {
      api.updateExchange(exchangeId, { status: 'approved' }).catch(() => {});
      if (toHours !== undefined) api.updateMember(ex.toMemberId, { weeklyHours: toHours }).catch(() => {});
      if (fromHours !== undefined) api.updateMember(ex.fromMemberId, { weeklyHours: fromHours }).catch(() => {});
    }
    showToast('တာဝန်လဲလှယ်မှုကို အတည်ပြုပြီးပါပြီ။');
  };

  const handleAdjustExchangeTime = (exchangeId: string, newTime: string) => {
    setExchanges((prev) =>
      prev.map((e) => (e.id === exchangeId ? { ...e, proposedTime: newTime } : e))
    );
    if (isBackendConnected) {
      api.updateExchange(exchangeId, { proposedTime: newTime }).catch(() => {});
    }
    showToast('လဲလှယ်မည့်အချိန်ကို ညှိနှိုင်းပြီးပါပြီ။');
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
    if (isBackendConnected) {
      api
        .updateMember(memberId, {
          isRestDay: nextRest,
          availability: nextAvailability,
          availabilityLabel: nextLabel,
        })
        .catch(() => {});
    }
  };

  const handleAddShoppingTask = (recipeTitle: string) => {
    handleCreateTask({
      title: `${recipeTitle} — ပါဝင်ပစ္စည်းများ ဝယ်ရန်`,
      category: 'Shopping',
      priority: 'Medium',
      status: 'pending',
      timeLabel: 'မနက်ဖြန် မနက်',
      durationMinutes: 30,
      assigneeId: 'koaung',
      dayOfWeek: 'Tue',
    });
  };

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface font-body">
      {currentView === 'landing' ? (
        <LandingView
          posts={posts}
          tasks={tasks}
          members={members}
          recipes={recipes}
          articles={INITIAL_ARTICLES}
          currentUser={currentUser}
          onNavigate={handleNavigate}
          onOpenCommunityCategory={handleOpenCommunityCategory}
          onOpenLogin={() => setIsProfileOpen(true)}
          onOpenRecipe={(r) => setActiveRecipe(r)}
          onOpenArticle={(a) => setActiveArticle(a)}
          onOpenInfoModal={(topic) => setActiveInfoTopic(topic)}
        />
      ) : (
        <>
          <AppHeader
            currentView={currentView}
            onNavigate={handleNavigate}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            unreadNotifications={unreadNotifications}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            onOpenMessages={() => setIsMessagesOpen(true)}
            onOpenProfile={() => setIsProfileOpen(true)}
            onOpenComposer={() => handleOpenComposer('default')}
            currentUser={currentUser}
          />

          {currentView === 'community' && (
            <CommunityView
              posts={posts}
              currentUser={currentUser}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              searchQuery={searchQuery}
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
              onShowToast={showToast}
            />
          )}

          {currentView === 'household' && (
            <HouseholdView
              tasks={tasks}
              members={members}
              searchQuery={searchQuery}
              onNavigate={handleNavigate}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onCreateTask={handleCreateTask}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {currentView === 'smart' && (
            <SmartCoordinationView
              members={members}
              currentUser={currentUser}
              suggestions={suggestions}
              exchanges={exchanges}
              onNavigate={handleNavigate}
              onUpdateAvailability={handleUpdateAvailability}
              onAcceptSuggestion={handleAcceptSuggestion}
              onDeferSuggestion={handleDeferSuggestion}
              onApproveExchange={handleApproveExchange}
              onAdjustExchangeTime={handleAdjustExchangeTime}
              onToggleRestDay={handleToggleRestDay}
            />
          )}

          {currentView === 'recipes' && (
            <RecipesView
              recipes={recipes}
              searchQuery={searchQuery}
              onToggleSaveRecipe={(id) => {
                const target = recipes.find((r) => r.id === id);
                if (!target) return;
                const nextSaved = !target.saved;
                setRecipes((prev) =>
                  prev.map((r) => (r.id === id ? { ...r, saved: nextSaved } : r))
                );
                if (isBackendConnected) {
                  api.updateRecipeSave(id, nextSaved).catch(() => {});
                }
              }}
              onOpenRecipe={(r) => setActiveRecipe(r)}
              onAddShoppingTask={handleAddShoppingTask}
            />
          )}

          {currentView === 'finance' && (
            <FinanceView
              entries={financeEntries}
              onAddEntry={(entry) => {
                const created: FinanceEntry = { ...entry, id: `fin-${Date.now()}` };
                setFinanceEntries((prev) => [created, ...prev]);
                if (isBackendConnected) {
                  api.createFinanceEntry(created).catch(() => {});
                }
              }}
              onDeleteEntry={(id) => {
                setFinanceEntries((prev) => prev.filter((e) => e.id !== id));
                if (isBackendConnected) {
                  api.deleteFinanceEntry(id).catch(() => {});
                }
              }}
            />
          )}

          {currentView === 'resources' && (
            <ResourcesView
              articles={INITIAL_ARTICLES}
              onOpenArticle={(a) => setActiveArticle(a)}
            />
          )}

          <MobileBottomNav
            currentView={currentView}
            onNavigate={handleNavigate}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            onOpenProfile={() => setIsProfileOpen(true)}
            unreadNotifications={unreadNotifications}
          />
        </>
      )}

      {/* Global Interactive Modals */}
      <ProfileModal
        open={isProfileOpen}
        members={members}
        currentUser={currentUser}
        onSelectUser={(id) => {
          setCurrentUserId(id);
          const next = members.find((m) => m.id === id);
          if (next) showToast(`${next.name} အဖြစ် အကောင့်ပြောင်းလဲပြီးပါပြီ။`);
        }}
        onClose={() => setIsProfileOpen(false)}
      />

      <NotificationsModal
        open={isNotificationsOpen}
        notifications={notifications}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onSelectNotification={(targetView, id) => {
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, read: true } : n))
          );
          setIsNotificationsOpen(false);
          handleNavigate(targetView);
        }}
        onClose={() => setIsNotificationsOpen(false)}
      />

      <MessagesModal
        open={isMessagesOpen}
        messages={messages}
        onSendMessage={(text) =>
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}`,
              senderName: currentUser.name,
              avatarKey: currentUser.avatarKey,
              text,
              timeLabel: 'ယခုလေးတင်',
              isMe: true,
            },
          ])
        }
        onClose={() => setIsMessagesOpen(false)}
      />

      <DetailModal
        recipe={activeRecipe}
        article={activeArticle}
        infoTopic={activeInfoTopic}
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
          className="fixed bottom-20 md:bottom-6 right-4 z-50 px-gutter-lg py-gutter-md rounded-md bg-soft-brown text-cream shadow-lg font-label text-label-md flex items-center gap-gutter-sm"
        >
          <span className="material-symbols-outlined text-title-md text-success-container">
            check_circle
          </span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
