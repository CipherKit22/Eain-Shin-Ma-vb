export type AppView =
  | 'landing'
  | 'community'
  | 'household'
  | 'smart'
  | 'recipes'
  | 'finance'
  | 'resources'
  | 'profile';

export type ForumCategoryId =
  | 'all'
  | 'cooking'
  | 'parenting'
  | 'household'
  | 'finance'
  | 'wellness'
  | 'business';

export type ForumFeedTab = 'home' | 'my-feed' | 'following' | 'saved' | 'my-discussions';
export type ForumSortTab = 'popular' | 'latest' | 'unanswered';

export interface AuthUser {
  id: string;
  email: string;
  phone?: string;
  name: string;
  roleLabel: string;
  avatarKey: AvatarKey;
  handle?: string;
}

export interface PublicSummary {
  members: number;
  posts: number;
  tasks: number;
  recipes: number;
  articles: number;
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface ForumComment {
  id: string;
  authorId: string;
  authorName: string;
  avatarKey: AvatarKey;
  timeLabel: string;
  text: string;
}

export interface ForumPost {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  avatarKey: AvatarKey;
  isAnonymous?: boolean;
  timeLabel: string;
  minutesAgo: number;
  category: Exclude<ForumCategoryId, 'all'>;
  categoryLabel: string;
  title: string;
  body: string;
  image?: string;
  imageAlt?: string;
  tags: string[];
  likes: number;
  likedByMe?: boolean;
  savedByMe?: boolean;
  comments: ForumComment[];
  poll?: {
    totalVotes: number;
    votedOptionId?: string;
    options: PollOption[];
  };
}

export type AvatarKey = 'thiri' | 'maymay' | 'koaung' | 'maungmaung' | 'hinn' | 'anon';

export type AvailabilityStatus = 'available' | 'partially' | 'busy' | 'rest';

export interface FamilyMember {
  id: string;
  name: string;
  roleLabel: string;
  handle: string;
  avatarKey: AvatarKey;
  availability: AvailabilityStatus;
  availabilityLabel: string;
  weeklyHours: number;
  isRestDay?: boolean;
}

export type TaskStatus = 'pending' | 'in-progress' | 'completed';
export type TaskCategory = 'Cleaning' | 'Cooking' | 'Laundry' | 'Shopping';
export type TaskPriority = 'High Priority' | 'Medium' | 'Low';

export interface HouseholdTask {
  id: string;
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  timeLabel: string;
  durationMinutes: number;
  assigneeId: string;
  dayOfWeek: string;
  isOverdue?: boolean;
}

export interface SmartSuggestion {
  id: string;
  taskTitle: string;
  category: TaskCategory;
  timeLabel: string;
  durationMinutes: number;
  recommendedMemberId: string;
  reason: string;
  status: 'pending' | 'accepted' | 'deferred';
}

export interface ExchangeRequest {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  taskTitle: string;
  timeAgo: string;
  message: string;
  proposedTime: string;
  status: 'pending' | 'approved' | 'adjusted';
}

export interface RecipeItem {
  id: string;
  title: string;
  categoryLabel: string;
  durationMinutes: number;
  estimatedCostMmk: number;
  servings: number;
  image: string;
  imageAlt: string;
  description: string;
  ingredients: string[];
  steps: string[];
  saved?: boolean;
}

export interface ArticleItem {
  id: string;
  title: string;
  categoryLabel: string;
  readMinutes: number;
  authorName: string;
  image: string;
  imageAlt: string;
  summary: string;
  paragraphs: string[];
}

export interface FinanceEntry {
  id: string;
  title: string;
  category: 'Food' | 'Utilities' | 'Education' | 'Savings' | 'Household';
  type: 'expense' | 'income';
  amountMmk: number;
  dateLabel: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timeLabel: string;
  read: boolean;
  targetView: AppView;
}

export interface DirectMessage {
  id: string;
  senderId?: string;
  senderName: string;
  avatarKey: AvatarKey;
  text: string;
  timeLabel: string;
  isMe?: boolean;
}
