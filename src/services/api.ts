import type {
  AvailabilityStatus,
  ExchangeRequest,
  FamilyMember,
  FinanceEntry,
  ForumPost,
  HouseholdTask,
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
    financeEntries: FinanceEntry[];
  };
}

async function requestJson(url: string, options?: RequestInit) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  async bootstrap(): Promise<BootstrapResponse> {
    try {
      return await requestJson('/api/bootstrap');
    } catch {
      return { configured: false };
    }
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

  updateExchange(
    exchangeId: string,
    updates: { status?: 'pending' | 'approved' | 'adjusted'; proposedTime?: string }
  ) {
    return requestJson(`/api/exchanges/${encodeURIComponent(exchangeId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  updateRecipeSave(recipeId: string, saved: boolean) {
    return requestJson(`/api/recipes/${encodeURIComponent(recipeId)}/save`, {
      method: 'PATCH',
      body: JSON.stringify({ saved }),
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
};
