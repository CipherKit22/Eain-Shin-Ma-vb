import type {
  ArticleItem,
  AvailabilityStatus,
  AvatarKey,
  DirectMessage,
  ExchangeRequest,
  FamilyMember,
  FinanceEntry,
  ForumPost,
  HouseholdTask,
  NotificationItem,
  RecipeItem,
  SmartSuggestion,
  TaskStatus,
} from '../types';

export interface BootstrapResponse {
  configured: boolean;
  schemaReady?: boolean;
  error?: string;
  data?: {
    members: FamilyMember[];
    posts: ForumPost[];
    tasks: HouseholdTask[];
    suggestions: SmartSuggestion[];
    exchanges: ExchangeRequest[];
    recipes: RecipeItem[];
    articles: ArticleItem[];
    financeEntries: FinanceEntry[];
    notifications: NotificationItem[];
    messages: DirectMessage[];
  };
}

async function requestJson(url: string, options?: RequestInit) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(payload?.error || `Request failed (${res.status})`);
  }
  return payload;
}

export const api = {
  async bootstrap(): Promise<BootstrapResponse> {
    try {
      const res = await fetch('/api/bootstrap', {
        headers: { 'Content-Type': 'application/json' },
      });
      const payload = (await res.json().catch(() => null)) as BootstrapResponse | null;
      if (payload) return payload;
      return { configured: false, schemaReady: false, error: 'Unable to reach API server.' };
    } catch {
      return { configured: false, schemaReady: false, error: 'Unable to reach API server.' };
    }
  },

  createMember(member: {
    id: string;
    name: string;
    roleLabel: string;
    handle?: string;
    avatarKey: AvatarKey;
  }) {
    return requestJson('/api/members', {
      method: 'POST',
      body: JSON.stringify(member),
    });
  },

  updateMember(
    memberId: string,
    updates: {
      availability?: AvailabilityStatus;
      availabilityLabel?: string;
      weeklyHours?: number;
      isRestDay?: boolean;
    }
  ) {
    return requestJson(`/api/members/${encodeURIComponent(memberId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  createPost(post: ForumPost) {
    return requestJson('/api/posts', {
      method: 'POST',
      body: JSON.stringify(post),
    });
  },

  updatePostLike(postId: string, likes: number, likedByMe: boolean) {
    return requestJson(`/api/posts/${encodeURIComponent(postId)}/like`, {
      method: 'PATCH',
      body: JSON.stringify({ likes, likedByMe }),
    });
  },

  updatePostSave(postId: string, savedByMe: boolean) {
    return requestJson(`/api/posts/${encodeURIComponent(postId)}/save`, {
      method: 'PATCH',
      body: JSON.stringify({ savedByMe }),
    });
  },

  updatePostPoll(postId: string, poll: ForumPost['poll']) {
    return requestJson(`/api/posts/${encodeURIComponent(postId)}/poll`, {
      method: 'PATCH',
      body: JSON.stringify({ poll }),
    });
  },

  addComment(
    postId: string,
    comment: { id: string; authorId: string; authorName: string; avatarKey: string; text: string }
  ) {
    return requestJson(`/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      body: JSON.stringify(comment),
    });
  },

  deletePost(postId: string) {
    return requestJson(`/api/posts/${encodeURIComponent(postId)}`, {
      method: 'DELETE',
    });
  },

  createTask(task: HouseholdTask) {
    return requestJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(task),
    });
  },

  updateTaskStatus(taskId: string, status: TaskStatus) {
    return requestJson(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  deleteTask(taskId: string) {
    return requestJson(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    });
  },

  createSuggestion(suggestion: Omit<SmartSuggestion, 'status'>) {
    return requestJson('/api/suggestions', {
      method: 'POST',
      body: JSON.stringify(suggestion),
    });
  },

  updateSuggestion(
    suggestionId: string,
    status: 'pending' | 'accepted' | 'deferred',
    recommendedMemberId?: string
  ) {
    return requestJson(`/api/suggestions/${encodeURIComponent(suggestionId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, recommendedMemberId }),
    });
  },

  createExchange(exchange: Omit<ExchangeRequest, 'timeAgo' | 'status'>) {
    return requestJson('/api/exchanges', {
      method: 'POST',
      body: JSON.stringify(exchange),
    });
  },

  updateExchange(
    exchangeId: string,
    updates: { status?: 'pending' | 'approved' | 'adjusted'; proposedTime?: string }
  ) {
    return requestJson(`/api/exchanges/${encodeURIComponent(exchangeId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  createRecipe(recipe: Omit<RecipeItem, 'saved'>) {
    return requestJson('/api/recipes', {
      method: 'POST',
      body: JSON.stringify(recipe),
    });
  },

  updateRecipeSave(recipeId: string, saved: boolean) {
    return requestJson(`/api/recipes/${encodeURIComponent(recipeId)}/save`, {
      method: 'PATCH',
      body: JSON.stringify({ saved }),
    });
  },

  deleteRecipe(recipeId: string) {
    return requestJson(`/api/recipes/${encodeURIComponent(recipeId)}`, {
      method: 'DELETE',
    });
  },

  createArticle(article: ArticleItem) {
    return requestJson('/api/articles', {
      method: 'POST',
      body: JSON.stringify(article),
    });
  },

  deleteArticle(articleId: string) {
    return requestJson(`/api/articles/${encodeURIComponent(articleId)}`, {
      method: 'DELETE',
    });
  },

  createFinanceEntry(entry: FinanceEntry) {
    return requestJson('/api/finance', {
      method: 'POST',
      body: JSON.stringify(entry),
    });
  },

  deleteFinanceEntry(entryId: string) {
    return requestJson(`/api/finance/${encodeURIComponent(entryId)}`, {
      method: 'DELETE',
    });
  },

  createNotification(notification: NotificationItem) {
    return requestJson('/api/notifications', {
      method: 'POST',
      body: JSON.stringify(notification),
    });
  },

  markAllNotificationsRead() {
    return requestJson('/api/notifications/read-all', {
      method: 'PATCH',
    });
  },

  markNotificationRead(notificationId: string) {
    return requestJson(`/api/notifications/${encodeURIComponent(notificationId)}`, {
      method: 'PATCH',
    });
  },

  createMessage(message: {
    id: string;
    senderId: string;
    senderName: string;
    avatarKey: AvatarKey;
    text: string;
  }) {
    return requestJson('/api/messages', {
      method: 'POST',
      body: JSON.stringify(message),
    });
  },
};
