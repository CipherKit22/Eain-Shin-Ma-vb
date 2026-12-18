import type {
  AdminOverviewData,
  AuthUser,
  AvailabilityStatus,
  AvatarKey,
  FamilyHistoryItem,
  FamilyLocationShare,
  FamilyMember,
  FinanceBudgetPlan,
  FinanceEntry,
  ForumPost,
  GeneratedMemberCredentials,
  HouseholdTask,
  MarketItem,
  MarketMessage,
  MarketPaymentOption,
  NotificationItem,
  PostReport,
  PostReportReason,
  PublicSummary,
  TaskStatus,
  TimeSlot,
} from '../types';

export interface BootstrapResponse {
  configured: boolean;
  schemaReady?: boolean;
  unauthorized?: boolean;
  error?: string;
  data?: {
    members: FamilyMember[];
    posts: ForumPost[];
    tasks: HouseholdTask[];
    history: FamilyHistoryItem[];
    financeEntries: FinanceEntry[];
    budgetPlan?: FinanceBudgetPlan;
    notifications: NotificationItem[];
    locations?: FamilyLocationShare[];
    marketItems?: MarketItem[];
  };
}

let inMemoryAccessToken: string | null = null;

async function requestJson<T = unknown>(url: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  const res = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers,
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(payload?.error || `Request failed (${res.status})`);
  }
  return payload as T;
}

export const api = {
  setAccessToken(token: string | null) {
    inMemoryAccessToken = token;
  },

  async publicSummary(): Promise<PublicSummary> {
    try {
      return await requestJson<PublicSummary>('/api/public-summary');
    } catch {
      return { members: 0, posts: 0, tasks: 0 };
    }
  },

  async getMe(): Promise<{ authenticated: boolean; user: AuthUser | null; token?: string }> {
    try {
      return await requestJson<{ authenticated: boolean; user: AuthUser | null; token?: string }>(
        '/api/auth/me'
      );
    } catch {
      return { authenticated: false, user: null };
    }
  },

  signup(payload: {
    identifier: string;
    password: string;
    name: string;
    nrc: string;
    avatarKey: AvatarKey;
  }) {
    return requestJson<{ user: AuthUser; token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { identifier: string; password: string }) {
    return requestJson<{ user: AuthUser; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout() {
    return requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    });
  },

  async bootstrap(): Promise<BootstrapResponse> {
    const attempt = async (): Promise<{ retryable: boolean; result: BootstrapResponse }> => {
      try {
        const headers = new Headers({
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        });
        if (inMemoryAccessToken) {
          headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
        }
        const res = await fetch('/api/bootstrap', {
          credentials: 'same-origin',
          cache: 'no-store',
          headers,
        });
        if (res.status === 401) {
          return {
            retryable: false,
            result: { configured: true, schemaReady: false, unauthorized: true },
          };
        }
        const payload = (await res.json().catch(() => null)) as BootstrapResponse | null;
        if (payload && res.ok) return { retryable: false, result: payload };
        if (payload && res.status < 500) return { retryable: false, result: payload };
        return {
          retryable: true,
          result: payload ?? {
            configured: false,
            schemaReady: false,
            error: 'Unable to reach API server.',
          },
        };
      } catch {
        return {
          retryable: true,
          result: { configured: false, schemaReady: false, error: 'Unable to reach API server.' },
        };
      }
    };

    const first = await attempt();
    if (!first.retryable) return first.result;
    await new Promise((r) => setTimeout(r, 400));
    const second = await attempt();
    return second.result;
  },

  createMember(member: {
    id: string;
    name: string;
    roleLabel?: string;
    occupationRole?: string;
    availableSlots: TimeSlot[];
    handle?: string;
    avatarKey: AvatarKey;
    loginId?: string;
    password?: string;
  }) {
    return requestJson<{
      ok: boolean;
      authUserId: string;
      credentials: GeneratedMemberCredentials;
    }>('/api/members', {
      method: 'POST',
      body: JSON.stringify(member),
    });
  },

  resetMemberCredentials(memberId: string, password?: string) {
    return requestJson<{ ok: boolean; credentials: GeneratedMemberCredentials }>(
      `/api/members/${encodeURIComponent(memberId)}/credentials`,
      {
        method: 'POST',
        body: JSON.stringify({ password }),
      }
    );
  },

  updateMember(
    memberId: string,
    updates: {
      availability?: AvailabilityStatus;
      availabilityLabel?: string;
      weeklyHours?: number;
      isRestDay?: boolean;
      occupationRole?: string;
      availableSlots?: TimeSlot[];
    }
  ) {
    return requestJson(`/api/members/${encodeURIComponent(memberId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  deleteMember(memberId: string) {
    return requestJson(`/api/members/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
    });
  },

  getPosts() {
    return requestJson<{ posts: ForumPost[] }>('/api/posts');
  },

  createPost(post: ForumPost) {
    return requestJson<{ ok: boolean; authorId?: string; createdAt?: string }>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(post),
    });
  },

  updatePost(
    postId: string,
    updates: {
      category: ForumPost['category'];
      title: string;
      body: string;
      isAnonymous: boolean;
      image?: string;
      tags: string[];
    }
  ) {
    return requestJson<{ ok: boolean; categoryLabel?: string }>(
      `/api/posts/${encodeURIComponent(postId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }
    );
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

  votePostPoll(postId: string, optionId: string) {
    return requestJson<{ ok: boolean; poll?: ForumPost['poll'] }>(
      `/api/posts/${encodeURIComponent(postId)}/poll`,
      {
        method: 'PATCH',
        body: JSON.stringify({ optionId }),
      }
    );
  },

  addComment(
    postId: string,
    comment: { id: string; authorId: string; authorName: string; avatarKey: string; text: string }
  ) {
    return requestJson<{ ok: boolean; createdAt?: string }>(
      `/api/posts/${encodeURIComponent(postId)}/comments`,
      {
        method: 'POST',
        body: JSON.stringify(comment),
      }
    );
  },

  deletePost(postId: string) {
    return requestJson(`/api/posts/${encodeURIComponent(postId)}`, {
      method: 'DELETE',
    });
  },

  reportPost(postId: string, payload: { reason: PostReportReason; details?: string }) {
    return requestJson<{ ok: boolean; report: PostReport }>(
      `/api/posts/${encodeURIComponent(postId)}/report`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  dismissPostReports(postId: string) {
    return requestJson<{ ok: boolean }>(
      `/api/admin/posts/${encodeURIComponent(postId)}/dismiss-reports`,
      {
        method: 'POST',
      }
    );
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

  updateTask(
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
  ) {
    return requestJson(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  deleteTask(taskId: string) {
    return requestJson(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    });
  },

  getHistory() {
    return requestJson<{ history: FamilyHistoryItem[] }>('/api/history');
  },

  createFinanceEntry(entry: FinanceEntry) {
    return requestJson('/api/finance', {
      method: 'POST',
      body: JSON.stringify(entry),
    });
  },

  updateFinanceEntry(entryId: string, updates: Omit<FinanceEntry, 'id'>) {
    return requestJson(`/api/finance/${encodeURIComponent(entryId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  deleteFinanceEntry(entryId: string) {
    return requestJson(`/api/finance/${encodeURIComponent(entryId)}`, {
      method: 'DELETE',
    });
  },

  saveBudgetPlan(plan: FinanceBudgetPlan) {
    return requestJson<{ ok: boolean; budgetPlan?: FinanceBudgetPlan }>('/api/finance/budget', {
      method: 'PUT',
      body: JSON.stringify(plan),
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

  getLocations() {
    return requestJson<{ locations: FamilyLocationShare[] }>('/api/locations');
  },

  shareLocation(payload: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    isLive: boolean;
    durationMinutes?: number;
    note?: string;
    triggerAlert?: boolean;
  }) {
    return requestJson<{ ok: boolean; location: FamilyLocationShare }>('/api/locations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  stopLiveLocation() {
    return requestJson<{ ok: boolean; location?: FamilyLocationShare }>('/api/locations/live', {
      method: 'DELETE',
    });
  },

  chatWithAssistant(payload: {
    message: string;
    language: 'my' | 'en';
    history?: { sender: 'user' | 'assistant'; text: string }[];
    clientContext?: string;
  }) {
    return requestJson<{ reply: string; model?: string; source?: string }>('/api/assistant/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAdminOverview() {
    return requestJson<AdminOverviewData>('/api/admin/overview');
  },

  getMarketItems() {
    return requestJson<{ items: MarketItem[] }>('/api/market');
  },

  createMarketItem(item: MarketItem) {
    return requestJson<{ ok: boolean; item: MarketItem }>('/api/market', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  },

  updateMarketItem(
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
  ) {
    return requestJson<{ ok: boolean; item?: MarketItem }>(
      `/api/market/${encodeURIComponent(itemId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }
    );
  },

  deleteMarketItem(itemId: string) {
    return requestJson<{ ok: boolean }>(`/api/market/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    });
  },

  getMarketMessages(itemId: string) {
    return requestJson<{ messages: MarketMessage[] }>(
      `/api/market/${encodeURIComponent(itemId)}/messages`
    );
  },

  sendMarketMessage(
    itemId: string,
    payload: {
      text: string;
      kind?: 'chat' | 'buy_request';
      paymentMethod?: MarketPaymentOption;
    }
  ) {
    return requestJson<{ ok: boolean; message: MarketMessage }>(
      `/api/market/${encodeURIComponent(itemId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
};
