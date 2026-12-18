export type AppView =
  | 'admin'
  | 'community'
  | 'market'
  | 'household'
  | 'history'
  | 'finance'
  | 'alerts'
  | 'profile';

export type UserRole = 'admin' | 'mother' | 'member';

export type ForumCategoryId =
  | 'all'
  | 'cooking'
  | 'parenting'
  | 'household'
  | 'finance'
  | 'wellness'
  | 'business';

export type ForumFeedTab = 'home' | 'saved' | 'my-discussions';
export type ForumSortTab = 'popular' | 'latest' | 'unanswered';

export interface TimeSlot {
  id: string;
  from: string; // HH:MM (24h)
  to: string;   // HH:MM (24h)
}

export type OccupationRole =
  | 'student'
  | 'office_worker'
  | 'homemaker'
  | 'self_employed'
  | 'rest'
  | 'other';

export interface AuthUser {
  id: string;
  email: string;
  phone?: string;
  nrc?: string;
  loginId?: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  householdId: string;
  memberId?: string;
  avatarKey: AvatarKey;
  handle?: string;
}

export interface PublicSummary {
  families?: number;
  members: number;
  posts: number;
  tasks: number;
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
  authorIsSeniorMom?: boolean;
  avatarKey: AvatarKey;
  timeLabel: string;
  createdAt?: string;
  text: string;
}

export type PostReportReason = 'violate' | 'harmful' | 'other';

export interface PostReport {
  id: string;
  postId: string;
  reporterId: string;
  reporterName: string;
  reason: PostReportReason;
  details?: string;
  status: 'open' | 'dismissed';
  createdAt?: string;
}

export interface ForumPost {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorIsSeniorMom?: boolean;
  avatarKey: AvatarKey;
  isAnonymous?: boolean;
  timeLabel: string;
  createdAt?: string;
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
  reportedByMe?: boolean;
  reportCount?: number;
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
  householdId?: string;
  authUserId?: string;
  loginId?: string;
  systemRole: UserRole;
  name: string;
  roleLabel: string;
  occupationRole: string;
  availableSlots: TimeSlot[];
  handle: string;
  avatarKey: AvatarKey;
  availability: AvailabilityStatus;
  availabilityLabel: string;
  weeklyHours: number;
  taskPoints?: number;
  isSeniorMom?: boolean;
  isRestDay?: boolean;
}

export type TaskStatus = 'pending' | 'in-progress' | 'completed';
export type TaskCategory = 'Cleaning' | 'Cooking' | 'Laundry' | 'Shopping';
export type TaskPriority = 'High Priority' | 'Medium' | 'Low';

export interface HouseholdTask {
  id: string;
  householdId?: string;
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  timeLabel: string;
  durationMinutes: number;
  assigneeId: string;
  dayOfWeek: string;
  isOverdue?: boolean;
  completedById?: string;
  completedByName?: string;
  completedAt?: string;
}

export type FinancePriority = 'high' | 'medium' | 'low';

export interface FinanceBudgetPlan {
  monthlyBudgetMmk: number;
  priorities: Record<FinanceEntry['category'], FinancePriority>;
}

export interface FinanceEntry {
  id: string;
  householdId?: string;
  title: string;
  category: 'Food' | 'Utilities' | 'Education' | 'Savings' | 'Household';
  type: 'expense' | 'income';
  amountMmk: number;
  entryDate: string; // YYYY-MM-DD
  dateLabel: string;
  note?: string;
  image?: string;
}

export interface FamilyHistoryItem {
  id: string;
  householdId?: string;
  actorId: string;
  actorName: string;
  actionType:
    | 'task_created'
    | 'task_started'
    | 'task_completed'
    | 'task_reopened'
    | 'task_deleted'
    | 'swap_requested'
    | 'swap_approved'
    | 'availability_updated'
    | 'member_added';
  summary: string;
  targetTitle?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  householdId?: string;
  title: string;
  body: string;
  timeLabel: string;
  createdAt?: string;
  read: boolean;
  targetView: AppView;
}

export interface FamilyLocationShare {
  id: string;
  memberId: string;
  memberName: string;
  roleLabel: string;
  avatarKey: AvatarKey;
  lat: number;
  lng: number;
  accuracyMeters?: number;
  note?: string;
  isLive: boolean;
  expiresAt?: string;
  updatedAt: string;
}

export interface GeneratedMemberCredentials {
  memberId: string;
  name: string;
  loginId: string;
  password: string;
  mode?: 'created' | 'reset';
}

export type MarketItemCondition = 'new' | 'like_new' | 'second_hand' | 'other';
export type MarketItemStatus = 'available' | 'reserved' | 'shared';
export type MarketPriceType = 'free' | 'custom' | 'other';
export type MarketCategory = 'clothes' | 'toys' | 'gear' | 'feeding' | 'school' | 'other';
export type MarketPaymentOption = 'meetup' | 'mobile_pay' | 'delivery';

export interface MarketMessage {
  id: string;
  itemId: string;
  senderId: string;
  senderName: string;
  senderRole: 'buyer' | 'seller' | 'admin';
  avatarKey: AvatarKey;
  kind: 'chat' | 'buy_request';
  paymentMethod?: MarketPaymentOption;
  text: string;
  createdAt?: string;
}

export interface MarketItem {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerHandle: string;
  sellerIsSeniorMom?: boolean;
  avatarKey: AvatarKey;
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
  messageCount?: number;
  messages?: MarketMessage[];
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminUserRecord {
  id: string;
  authUserId?: string;
  householdId?: string;
  name: string;
  roleLabel: string;
  systemRole: UserRole;
  occupationRole?: string;
  handle: string;
  loginId?: string;
  email?: string;
  phone?: string;
  nrc?: string;
  avatarKey: AvatarKey;
  availability: AvailabilityStatus;
  availabilityLabel?: string;
  isRestDay?: boolean;
  weeklyHours?: number;
  createdAt?: string;
  lastSignInAt?: string;
}

export interface AdminOverviewData {
  users: AdminUserRecord[];
  posts: ForumPost[];
  marketItems: MarketItem[];
  reports: PostReport[];
  stats: {
    totalUsers: number;
    mothers: number;
    members: number;
    admins: number;
    households: number;
    totalPosts: number;
    totalComments: number;
    totalMarketItems: number;
    openReportsCount: number;
    reportedPostsCount: number;
  };
}
