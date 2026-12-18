import { randomInt } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import type {
  AdminUserRecord,
  AuthUser,
  MarketCategory,
  MarketItem,
  MarketItemCondition,
  MarketItemStatus,
  MarketMessage,
  MarketPaymentOption,
  MarketPriceType,
  PostReport,
  PostReportReason,
  TimeSlot,
  UserRole,
} from '../types';
import { SENIOR_MOM_POINT_THRESHOLD } from '../utils/achievements.ts';
import { normalizeMyanmarNrc } from '../utils/nrc.ts';
import { evaluatePasswordStrength } from '../utils/password.ts';

const noStoreFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, cache: 'no-store' });

function createSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !key) return null;

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        headers: { Authorization: `Bearer ${key}` },
        fetch: noStoreFetch,
      },
    });
  } catch {
    return null;
  }
}

/**
 * Isolated disposable auth client for signInWithPassword / signUp so user sessions
 * NEVER contaminate the shared admin Supabase client's in-memory session storage.
 */
function createSupabaseAuthClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = (
    process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  )?.trim();
  if (!url || !key) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: noStoreFetch },
    });
  } catch {
    return null;
  }
}

function createUserScopedSupabase(token: string): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = (
    process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  )?.trim();
  if (!url || !key || !token) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        headers: { Authorization: `Bearer ${token}` },
        fetch: noStoreFetch,
      },
    });
  } catch {
    return null;
  }
}

const MYANMAR_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];

function parseBudgetAmount(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? Math.min(9_000_000_000, Math.round(raw)) : null;
  }
  if (typeof raw === 'string') {
    let normalized = raw.trim();
    for (let i = 0; i < MYANMAR_DIGITS.length; i++) {
      normalized = normalized.replaceAll(MYANMAR_DIGITS[i], String(i));
    }
    normalized = normalized.replace(/[,\s_]/g, '');
    if (!normalized) return null;
    const num = Number(normalized);
    return Number.isFinite(num) && num >= 0 ? Math.min(9_000_000_000, Math.round(num)) : null;
  }
  return null;
}

function sanitizePriorities(raw: unknown): Record<string, 'high' | 'medium' | 'low'> {
  const allowedPrio = new Set(['high', 'medium', 'low']);
  const source =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const defaults: Record<string, 'high' | 'medium' | 'low'> = {
    Food: 'high',
    Utilities: 'high',
    Education: 'high',
    Household: 'medium',
    Savings: 'medium',
  };
  const result: Record<string, 'high' | 'medium' | 'low'> = {};
  for (const cat of ALLOWED_FINANCE_CATEGORIES) {
    const val = source[cat];
    result[cat] =
      typeof val === 'string' && allowedPrio.has(val)
        ? (val as 'high' | 'medium' | 'low')
        : defaults[cat] ?? 'medium';
  }
  return result;
}

function normalizeBudgetPlan(raw: unknown): {
  monthlyBudgetMmk: number;
  priorities: Record<string, 'high' | 'medium' | 'low'>;
  updatedAt?: string;
} | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const amount = parseBudgetAmount(obj.monthlyBudgetMmk ?? obj.monthly_budget_mmk);
  if (amount === null) return undefined;
  return {
    monthlyBudgetMmk: amount,
    priorities: sanitizePriorities(obj.priorities),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

const SESSION_COOKIE_NAME = 'esm_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'adminamoe@gmail.com').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD?.trim() || '';

const PHONE_EMAIL_DOMAIN = 'phone.eainshinma.app';
const MEMBER_EMAIL_DOMAIN = 'family.eainshinma.app';

const ALLOWED_FORUM_CATEGORIES = new Set([
  'cooking',
  'parenting',
  'household',
  'finance',
  'wellness',
  'business',
]);
const ALLOWED_TASK_CATEGORIES = new Set(['Cleaning', 'Cooking', 'Laundry', 'Shopping']);
const ALLOWED_TASK_PRIORITIES = new Set(['High Priority', 'Medium', 'Low']);
const ALLOWED_TASK_STATUSES = new Set(['pending', 'in-progress', 'completed']);
const ALLOWED_AVAILABILITY = new Set(['available', 'partially', 'busy', 'rest']);
const ALLOWED_AVATAR_KEYS = new Set(['thiri', 'maymay', 'koaung', 'maungmaung', 'hinn', 'anon']);
const ALLOWED_DAYS = new Set(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
const ALLOWED_FINANCE_CATEGORIES = new Set([
  'Food',
  'Utilities',
  'Education',
  'Savings',
  'Household',
]);
const ALLOWED_NOTIF_VIEWS = new Set([
  'landing',
  'community',
  'household',
  'history',
  'finance',
  'alerts',
  'profile',
]);

function extractErrorDetails(err: unknown): { code: string; message: string } {
  if (err && typeof err === 'object') {
    const rec = err as { code?: unknown; message?: unknown; details?: unknown };
    const code = typeof rec.code === 'string' ? rec.code : '';
    const message =
      typeof rec.message === 'string' && rec.message.trim()
        ? rec.message.trim()
        : typeof rec.details === 'string'
        ? rec.details.trim()
        : '';
    return { code, message };
  }
  return { code: '', message: '' };
}

function normalizePollForClient(rawPoll: unknown, userId: string) {
  if (!rawPoll || typeof rawPoll !== 'object') return undefined;
  const pollObj = rawPoll as { options?: unknown; votesByUser?: unknown };
  if (!Array.isArray(pollObj.options) || pollObj.options.length === 0) return undefined;

  const votesByUser =
    pollObj.votesByUser &&
    typeof pollObj.votesByUser === 'object' &&
    !Array.isArray(pollObj.votesByUser)
      ? (pollObj.votesByUser as Record<string, string>)
      : {};

  const options = pollObj.options.map((o: unknown, idx: number) => {
    const item = (o && typeof o === 'object' ? o : {}) as {
      id?: unknown;
      label?: unknown;
      votes?: unknown;
    };
    return {
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `opt-${idx + 1}`,
      label: typeof item.label === 'string' ? item.label : String(item.label ?? ''),
      votes: Math.max(0, Math.floor(Number(item.votes) || 0)),
    };
  });

  const totalVotes = options.reduce((sum, o) => sum + o.votes, 0);
  const userPick = votesByUser[userId];
  const votedOptionId =
    typeof userPick === 'string' && options.some((o) => o.id === userPick) ? userPick : undefined;

  return {
    totalVotes,
    votedOptionId,
    options,
  };
}

const CATEGORY_LABELS: Record<string, string> = {
  cooking: 'Cooking & Food',
  parenting: 'Parenting, School & University',
  household: 'Household Management',
  finance: 'Family Finance',
  wellness: "Women's Wellness",
  business: 'Home Business',
};

function sanitizeImageUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !url.trim()) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return trimmed;
  } catch {
    return null;
  }
  return null;
}

function sanitizeFinanceImage(image: unknown): string | null {
  if (typeof image !== 'string' || !image.trim()) return null;
  const trimmed = image.trim();
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 1_600_000 ? trimmed : null;
  }
  return sanitizeImageUrl(trimmed);
}

const NOTIFICATION_LOCATION_PREFIX = 'loc-';

function encodeLocationTimeLabel(isLive: boolean, expiresAtMs?: number): string {
  if (!isLive) return 'PIN';
  const epochSec = Math.floor((expiresAtMs ?? Date.now() + 15 * 60 * 1000) / 1000);
  return `LIVE:${epochSec}`.slice(0, 40);
}

function parseLocationRow(row: any, membersById?: Map<string, any>) {
  if (!row || typeof row.id !== 'string' || !row.id.startsWith(NOTIFICATION_LOCATION_PREFIX)) {
    return null;
  }
  const memberId = row.id.slice(NOTIFICATION_LOCATION_PREFIX.length);
  const body = String(row.body ?? '');
  const mapMatch = body.match(/https:\/\/www\.google\.com\/maps\?q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (!mapMatch) return null;
  const lat = Number(mapMatch[1]);
  const lng = Number(mapMatch[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const accMatch = body.match(/±(\d+)m/);
  const accuracyMeters = accMatch ? Number(accMatch[1]) : undefined;

  const rawFirstLine = body.split('\n')[0]?.trim() || '';
  const cleanedNote = rawFirstLine
    .replace(/\s*\(±\d+m\)\s*$/, '')
    .replace(/^📍\s*/, '')
    .trim();

  const timeLabelRaw = String(row.time_label ?? '').trim();
  let isLive = false;
  let expiresAt: string | undefined;
  if (timeLabelRaw.startsWith('LIVE:')) {
    const epochSec = Number(timeLabelRaw.slice(5));
    if (Number.isFinite(epochSec) && epochSec > 0) {
      const expMs = epochSec * 1000;
      expiresAt = new Date(expMs).toISOString();
      isLive = expMs > Date.now();
    }
  }

  const member = membersById?.get(memberId);
  const fallbackName = String(row.title ?? '')
    .replace(/^(Live Location|Current Location|Last Location)\s*—\s*/i, '')
    .trim();

  return {
    id: row.id,
    memberId,
    memberName: member?.name ?? (fallbackName || 'Family Member'),
    roleLabel: member?.role_label ?? 'Member',
    avatarKey: ALLOWED_AVATAR_KEYS.has(member?.avatar_key) ? member.avatar_key : 'maungmaung',
    lat,
    lng,
    accuracyMeters,
    note: cleanedNote || undefined,
    isLive,
    expiresAt,
    updatedAt: row.created_at ?? new Date().toISOString(),
  };
}

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.trim().length > 0 && id.length <= 100;
}

function isValidEmail(email: unknown): email is string {
  return (
    typeof email === 'string' &&
    email.trim().length >= 5 &&
    email.trim().length <= 160 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
}

function isValidDateString(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

function sanitizeTimeSlots(raw: unknown): TimeSlot[] | null {
  if (!Array.isArray(raw)) return null;
  const slots: TimeSlot[] = [];
  for (let i = 0; i < Math.min(raw.length, 10); i++) {
    const item = raw[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') return null;
    const from = typeof item.from === 'string' ? item.from.trim() : '';
    const to = typeof item.to === 'string' ? item.to.trim() : '';
    if (!/^\d{2}:\d{2}$/.test(from) || !/^\d{2}:\d{2}$/.test(to)) return null;
    if (from >= to) return null;
    slots.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 40) : `slot-${i + 1}`,
      from,
      to,
    });
  }
  return slots;
}

type ParsedAuthIdentifier =
  | { kind: 'email'; authEmail: string; displayEmail: string; phone: ''; loginId: '' }
  | { kind: 'phone'; authEmail: string; displayEmail: ''; phone: string; loginId: '' }
  | { kind: 'loginId'; authEmail: string; displayEmail: ''; phone: ''; loginId: string };

function normalizePhoneNumber(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(cleaned)) return null;

  let digits = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  if (digits.startsWith('09') && digits.length >= 9 && digits.length <= 12) {
    digits = `95${digits.slice(1)}`;
  } else if (digits.startsWith('0') && digits.length >= 8 && digits.length <= 11) {
    digits = `95${digits.slice(1)}`;
  }

  if (digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}

function parseLoginIdentifier(raw: unknown): ParsedAuthIdentifier | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes('@')) {
    if (!isValidEmail(trimmed)) return null;
    const lower = trimmed.toLowerCase();
    return { kind: 'email', authEmail: lower, displayEmail: lower, phone: '', loginId: '' };
  }

  const normalizedPhone = normalizePhoneNumber(trimmed);
  if (normalizedPhone) {
    const digitsOnly = normalizedPhone.slice(1);
    return {
      kind: 'phone',
      authEmail: `ph_${digitsOnly}@${PHONE_EMAIL_DOMAIN}`,
      displayEmail: '',
      phone: normalizedPhone,
      loginId: '',
    };
  }

  // Family member Login ID (e.g. kotokegyi_01)
  if (/^[a-zA-Z0-9._-]{3,40}$/.test(trimmed)) {
    const loginId = trimmed.toLowerCase();
    return {
      kind: 'loginId',
      authEmail: `mem_${loginId}@${MEMBER_EMAIL_DOMAIN}`,
      displayEmail: '',
      phone: '',
      loginId,
    };
  }

  return null;
}

function generateLoginId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 10);
  const suffix = String(randomInt(100, 9999));
  return `${base || 'family'}${suffix}`;
}

function generateMemberPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*!';
  const all = upper + lower + digits + symbols;
  const chars = [
    upper[randomInt(0, upper.length)],
    lower[randomInt(0, lower.length)],
    digits[randomInt(0, digits.length)],
    symbols[randomInt(0, symbols.length)],
  ];
  for (let i = chars.length; i < 10; i++) {
    chars.push(all[randomInt(0, all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim() === 'https';
  }
  return req.secure || req.protocol === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const encoded = encodeURIComponent(token);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encoded}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractAuthToken(req: Request): { token: string | null; viaBearer: boolean } {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, viaBearer: true };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  return { token: cookieToken || null, viaBearer: false };
}

function hasValidCsrf(req: Request): boolean {
  const requestedWith = req.headers['x-requested-with'];
  if (typeof requestedWith === 'string' && requestedWith.toLowerCase() === 'xmlhttprequest') {
    return true;
  }
  const hostHeader = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .toString()
    .split(',')[0]
    .trim();
  const origin = req.headers.origin;
  if (origin && hostHeader) {
    try {
      return new URL(origin).host === hostHeader;
    } catch {
      return false;
    }
  }
  return false;
}

function toAuthUserDto(sbUser: User): AuthUser {
  const meta = (sbUser.user_metadata ?? {}) as Record<string, unknown>;
  const rawEmail = (sbUser.email ?? '').trim();
  const lowerEmail = rawEmail.toLowerCase();
  const isSyntheticPhoneEmail = lowerEmail.endsWith(`@${PHONE_EMAIL_DOMAIN}`);
  const isSyntheticMemberEmail = lowerEmail.endsWith(`@${MEMBER_EMAIL_DOMAIN}`);
  const displayEmail = isSyntheticPhoneEmail || isSyntheticMemberEmail ? '' : rawEmail;

  const rawPhone =
    typeof meta.phone === 'string' && meta.phone.trim()
      ? meta.phone.trim()
      : sbUser.phone?.trim() ?? '';

  const loginId =
    typeof meta.loginId === 'string' && meta.loginId.trim()
      ? meta.loginId.trim()
      : isSyntheticMemberEmail
      ? lowerEmail.replace(/^mem_/, '').replace(`@${MEMBER_EMAIL_DOMAIN}`, '')
      : undefined;

  let role: UserRole;
  if (lowerEmail === ADMIN_EMAIL) {
    role = 'admin';
  } else if (meta.role === 'mother' || meta.role === 'member' || meta.role === 'admin') {
    role = meta.role;
  } else if (isSyntheticMemberEmail) {
    role = 'member';
  } else {
    role = 'mother';
  }

  const rawName = typeof meta.name === 'string' && meta.name.trim() ? meta.name.trim() : null;
  const fallbackName =
    role === 'admin'
      ? 'Admin'
      : displayEmail
      ? displayEmail.split('@')[0]
      : rawPhone || loginId || 'Member';
  const name = (rawName || fallbackName).slice(0, 100);

  const rawRoleLabel =
    role === 'admin'
      ? 'Admin'
      : typeof meta.roleLabel === 'string' && meta.roleLabel.trim()
      ? meta.roleLabel.trim()
      : role === 'mother'
      ? 'Mother'
      : 'Member';

  const avatarKey =
    typeof meta.avatarKey === 'string' && ALLOWED_AVATAR_KEYS.has(meta.avatarKey)
      ? (meta.avatarKey as AuthUser['avatarKey'])
      : 'thiri';

  const handleBase = name.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
  const handle =
    typeof meta.handle === 'string' && meta.handle.trim()
      ? meta.handle.trim().slice(0, 60)
      : `@${handleBase || sbUser.id.slice(0, 6)}`;

  const householdId =
    typeof meta.householdId === 'string' && meta.householdId.trim()
      ? meta.householdId.trim()
      : sbUser.id;

  const memberId =
    typeof meta.memberId === 'string' && meta.memberId.trim()
      ? meta.memberId.trim()
      : undefined;

  const nrc =
    typeof meta.nrc === 'string' && meta.nrc.trim()
      ? meta.nrc.trim()
      : undefined;

  return {
    id: sbUser.id,
    email: displayEmail,
    phone: rawPhone || undefined,
    nrc,
    loginId,
    name,
    role,
    roleLabel: rawRoleLabel.slice(0, 60),
    householdId,
    memberId,
    avatarKey,
    handle,
  };
}

async function ensureAdminAccount(supabase: SupabaseClient) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || !ADMIN_PASSWORD) return;
  try {
    const { data: listData } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
    const existing = listData?.users?.find((u) => u.email?.toLowerCase() === ADMIN_EMAIL);
    const adminMeta = {
      role: 'admin',
      name: 'Admin',
      roleLabel: 'Admin',
      avatarKey: 'thiri',
      handle: '@admin',
    };
    if (!existing) {
      await supabase.auth.admin.createUser({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        email_confirm: true,
        user_metadata: adminMeta,
      });
    } else {
      await supabase.auth.admin.updateUserById(existing.id, {
        password: ADMIN_PASSWORD,
        email_confirm: true,
        user_metadata: { ...(existing.user_metadata ?? {}), ...adminMeta },
      });
    }
  } catch (err) {
    console.warn('Could not sync admin account:', err);
  }
}

async function enrichAuthUserFromDatabase(
  db: SupabaseClient,
  adminClient: SupabaseClient,
  authUser: AuthUser,
  rawMeta: Record<string, unknown>,
  healMetadata: boolean
): Promise<AuthUser> {
  try {
    let memberRow: any = null;

    if (authUser.memberId) {
      const { data } = await db
        .from('family_members')
        .select('id, household_id, system_role, name, role_label, avatar_key, handle, login_id')
        .eq('id', authUser.memberId)
        .limit(1);
      if (Array.isArray(data) && data.length > 0) memberRow = data[0];
    }

    if (!memberRow) {
      const { data } = await db
        .from('family_members')
        .select('id, household_id, system_role, name, role_label, avatar_key, handle, login_id')
        .eq('auth_user_id', authUser.id)
        .limit(1);
      if (Array.isArray(data) && data.length > 0) memberRow = data[0];
    }

    if (!memberRow && authUser.loginId) {
      const { data } = await db
        .from('family_members')
        .select('id, household_id, system_role, name, role_label, avatar_key, handle, login_id')
        .ilike('login_id', authUser.loginId)
        .limit(1);
      if (Array.isArray(data) && data.length > 0) memberRow = data[0];
    }

    if (!memberRow && authUser.role !== 'member') {
      const { data } = await db
        .from('family_members')
        .select('id, household_id, system_role, name, role_label, avatar_key, handle, login_id')
        .eq('id', authUser.id)
        .limit(1);
      if (Array.isArray(data) && data.length > 0) memberRow = data[0];
    }

    if (!memberRow) return authUser;

    const resolvedHouseholdId =
      typeof memberRow.household_id === 'string' && memberRow.household_id.trim()
        ? memberRow.household_id.trim()
        : authUser.householdId;
    const resolvedMemberId =
      typeof memberRow.id === 'string' && memberRow.id.trim() ? memberRow.id.trim() : authUser.memberId;
    const resolvedRole: UserRole =
      authUser.role === 'admin'
        ? 'admin'
        : memberRow.system_role === 'mother' || memberRow.system_role === 'member'
        ? memberRow.system_role
        : authUser.role;

    const enriched: AuthUser = {
      ...authUser,
      householdId: resolvedHouseholdId,
      memberId: resolvedMemberId,
      role: resolvedRole,
      name:
        typeof memberRow.name === 'string' && memberRow.name.trim()
          ? memberRow.name.trim()
          : authUser.name,
      roleLabel:
        typeof memberRow.role_label === 'string' && memberRow.role_label.trim()
          ? memberRow.role_label.trim()
          : authUser.roleLabel,
      avatarKey: ALLOWED_AVATAR_KEYS.has(memberRow.avatar_key)
        ? memberRow.avatar_key
        : authUser.avatarKey,
      handle:
        typeof memberRow.handle === 'string' && memberRow.handle.trim()
          ? memberRow.handle.trim()
          : authUser.handle,
      loginId:
        typeof memberRow.login_id === 'string' && memberRow.login_id.trim()
          ? memberRow.login_id.trim()
          : authUser.loginId,
    };

    if (
      healMetadata &&
      (rawMeta.householdId !== enriched.householdId ||
        rawMeta.memberId !== enriched.memberId ||
        rawMeta.role !== enriched.role)
    ) {
      void adminClient.auth.admin
        .updateUserById(authUser.id, {
          user_metadata: {
            ...rawMeta,
            householdId: enriched.householdId,
            memberId: enriched.memberId,
            role: enriched.role,
          },
        })
        .catch(() => {});
    }

    return enriched;
  } catch {
    return authUser;
  }
}

async function resolveMemberIdForAuthUser(
  supabase: SupabaseClient,
  authUser: AuthUser
): Promise<string> {
  if (authUser.memberId) return authUser.memberId;
  try {
    const { data } = await supabase
      .from('family_members')
      .select('id')
      .eq('household_id', authUser.householdId)
      .or(`auth_user_id.eq.${authUser.id},id.eq.${authUser.id}`)
      .limit(1);
    if (Array.isArray(data) && data.length > 0 && data[0]?.id) {
      return String(data[0].id);
    }
  } catch {
    // Fallback to authUser.id
  }
  return authUser.id;
}

async function ensureFamilyMemberForAuthUser(
  supabase: SupabaseClient,
  authUser: AuthUser
) {
  // Admin does not need to force-insert a household member row unless absent
  if (authUser.role === 'member' && authUser.memberId) {
    try {
      await supabase
        .from('family_members')
        .update({ auth_user_id: authUser.id })
        .eq('id', authUser.memberId);
    } catch {
      // ignore non-critical sync
    }
    return;
  }

  try {
    const { data: existing } = await supabase
      .from('family_members')
      .select('id, household_id, system_role')
      .eq('id', authUser.id)
      .maybeSingle();

    if (!existing) {
      await supabase.from('family_members').insert({
        id: authUser.id,
        household_id: authUser.householdId,
        auth_user_id: authUser.id,
        system_role: authUser.role,
        name: authUser.name,
        role_label: authUser.roleLabel,
        occupation_role: authUser.role === 'mother' ? 'homemaker' : 'other',
        available_slots: [],
        handle: authUser.handle || '@member',
        avatar_key: authUser.avatarKey,
        availability: 'available',
        availability_label: 'Available now',
        weekly_hours: 0,
        is_rest_day: false,
      });
    } else if (!existing.household_id || existing.system_role !== authUser.role) {
      await supabase
        .from('family_members')
        .update({
          household_id: existing.household_id || authUser.householdId,
          auth_user_id: authUser.id,
          system_role: authUser.role,
        })
        .eq('id', authUser.id);
    }
  } catch (err) {
    console.warn('Could not sync family_members profile for auth user:', err);
  }
}

async function recordFamilyHistory(
  supabase: SupabaseClient,
  payload: {
    householdId: string;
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
  }
) {
  try {
    await supabase.from('family_history').insert({
      id: `hist-${Date.now()}-${randomInt(100, 999)}`,
      household_id: payload.householdId,
      actor_id: payload.actorId,
      actor_name: payload.actorName.slice(0, 100),
      action_type: payload.actionType,
      summary: payload.summary.slice(0, 500),
      target_title: payload.targetTitle ? payload.targetTitle.slice(0, 200) : null,
    });
  } catch (err) {
    console.warn('History log skipped:', err);
  }
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  // Prevent browser/CDN caching of live database API responses
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  const supabase = createSupabaseAdmin();
  const hasServiceRoleKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  const getDbForRequest = (res: Response): SupabaseClient => {
    if (!supabase) throw new Error('Database not configured.');
    if (hasServiceRoleKey) return supabase;
    const token = (res.locals.authToken as string | undefined) || '';
    return (token ? createUserScopedSupabase(token) : null) ?? supabase;
  };
  if (supabase) {
    void ensureAdminAccount(supabase);
  }

  app.get('/api/health', async (req, res) => {
    if (!supabase || req.query.checkDb !== '1') {
      return res.json({
        ok: true,
        supabaseConfigured: Boolean(supabase),
        hasServiceRole: hasServiceRoleKey,
      });
    }
    try {
      const { error } = await supabase.from('forum_posts').select('id', { count: 'exact', head: true });
      return res.json({
        ok: !error,
        supabaseConfigured: true,
        hasServiceRole: hasServiceRoleKey,
        dbError: error ? extractErrorDetails(error).message : undefined,
      });
    } catch (err) {
      return res.json({
        ok: false,
        supabaseConfigured: true,
        hasServiceRole: hasServiceRoleKey,
        dbError: extractErrorDetails(err).message || 'Database check failed',
      });
    }
  });

  app.get('/api/public-summary', async (_req, res) => {
    if (!supabase) {
      return res.json({ families: 0, members: 0, posts: 0, tasks: 0 });
    }
    try {
      const [fRes, mRes, pRes, tRes] = await Promise.all([
        supabase
          .from('family_members')
          .select('id', { count: 'exact', head: true })
          .eq('system_role', 'mother'),
        supabase.from('family_members').select('id', { count: 'exact', head: true }),
        supabase.from('forum_posts').select('id', { count: 'exact', head: true }),
        supabase.from('household_tasks').select('id', { count: 'exact', head: true }),
      ]);
      return res.json({
        families: fRes.count ?? 0,
        members: mRes.count ?? 0,
        posts: pRes.count ?? 0,
        tasks: tRes.count ?? 0,
      });
    } catch {
      return res.json({ families: 0, members: 0, posts: 0, tasks: 0 });
    }
  });

  // Mother-Only Sign Up
  app.post('/api/auth/signup', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { identifier, email, phone, password, name, nrc, avatarKey } = req.body ?? {};
    const parsed = parseLoginIdentifier(identifier ?? email ?? phone);
    const cleanNrc = normalizeMyanmarNrc(nrc);

    if (
      !parsed ||
      parsed.kind === 'loginId' ||
      parsed.authEmail === ADMIN_EMAIL ||
      typeof password !== 'string' ||
      password.length > 128 ||
      !evaluatePasswordStrength(password).isValid ||
      typeof name !== 'string' ||
      !name.trim() ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        error:
          'Only Mothers can create an account here with a valid phone or email, and password must be at least 8 characters including letters, 1 number, and 1 symbol.',
      });
    }

    if (!cleanNrc) {
      return res.status(400).json({
        error: 'Please enter a valid NRC number (e.g., 12/YaKaNa(N)123456).',
      });
    }

    const cleanName = name.trim();
    const cleanAvatar = ALLOWED_AVATAR_KEYS.has(avatarKey) ? avatarKey : 'thiri';
    const handleBase = cleanName.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
    const cleanHandle = `@${handleBase || `mother_${Date.now().toString().slice(-4)}`}`;

    try {
      const metadata: Record<string, unknown> = {
        role: 'mother',
        name: cleanName,
        roleLabel: 'Mother',
        avatarKey: cleanAvatar,
        handle: cleanHandle,
        phone: parsed.phone,
        nrc: cleanNrc,
        contactType: parsed.kind,
      };

      const hasServiceRole = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
      if (hasServiceRole) {
        const { data: created, error: createErr } = await supabase.auth.admin.createUser({
          email: parsed.authEmail,
          password,
          email_confirm: true,
          user_metadata: metadata,
        });
        if (createErr) {
          const msg = createErr.message?.toLowerCase().includes('already')
            ? parsed.kind === 'phone'
              ? 'An account with this phone number already exists.'
              : 'An account with this email already exists.'
            : createErr.message || 'Sign up failed.';
          return res
            .status(createErr.message?.toLowerCase().includes('already') ? 409 : 400)
            .json({ error: msg });
        }
        if (!created.user) {
          return res.status(400).json({ error: 'Could not create user account.' });
        }
        await supabase.auth.admin.updateUserById(created.user.id, {
          user_metadata: { ...metadata, householdId: created.user.id },
        });
      } else {
        const authClient = createSupabaseAuthClient();
        if (!authClient) return res.status(503).json({ error: 'Database not configured.' });
        const { data: signUpData, error: signUpErr } = await authClient.auth.signUp({
          email: parsed.authEmail,
          password,
          options: { data: metadata },
        });
        if (signUpErr) {
          const msg = signUpErr.message?.toLowerCase().includes('already')
            ? parsed.kind === 'phone'
              ? 'An account with this phone number already exists.'
              : 'An account with this email already exists.'
            : signUpErr.message || 'Sign up failed.';
          return res
            .status(signUpErr.message?.toLowerCase().includes('already') ? 409 : 400)
            .json({ error: msg });
        }
        if (signUpData.session?.access_token && signUpData.user) {
          const userDto = toAuthUserDto(signUpData.user);
          const scopedClient = createUserScopedSupabase(signUpData.session.access_token) ?? supabase;
          await ensureFamilyMemberForAuthUser(scopedClient, userDto);
          setSessionCookie(req, res, signUpData.session.access_token);
          return res.status(201).json({
            user: userDto,
            token: signUpData.session.access_token,
          });
        }
      }

      const authClientForLogin = createSupabaseAuthClient();
      if (!authClientForLogin) return res.status(503).json({ error: 'Database not configured.' });
      const { data: loginData, error: loginErr } = await authClientForLogin.auth.signInWithPassword({
        email: parsed.authEmail,
        password,
      });
      if (loginErr || !loginData.session || !loginData.user) {
        return res.status(400).json({
          error: loginErr?.message || 'Account created. Please log in.',
        });
      }

      const userDto = toAuthUserDto(loginData.user);
      const scopedClient =
        hasServiceRoleKey
          ? supabase
          : createUserScopedSupabase(loginData.session.access_token) ?? supabase;
      await ensureFamilyMemberForAuthUser(scopedClient, userDto);
      setSessionCookie(req, res, loginData.session.access_token);
      return res.status(201).json({
        user: userDto,
        token: loginData.session.access_token,
      });
    } catch (err) {
      console.error('Signup error:', err);
      return res.status(500).json({ error: 'Unable to create account right now.' });
    }
  });

  // Login (Email, Phone, or Family Member Login ID)
  app.post('/api/auth/login', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { identifier, email, phone, password } = req.body ?? {};
    const parsed = parseLoginIdentifier(identifier ?? email ?? phone);
    if (!parsed || typeof password !== 'string' || !password) {
      return res
        .status(400)
        .json({ error: 'Please enter a valid phone number, email, or family Login ID and password.' });
    }

    try {
      const authClient = createSupabaseAuthClient();
      if (!authClient) return res.status(503).json({ error: 'Database not configured.' });
      let signInResult = await authClient.auth.signInWithPassword({
        email: parsed.authEmail,
        password,
      });

      // If someone logged in with an 8+ digit family Login ID, retry as synthetic member email
      if (
        (signInResult.error || !signInResult.data.session || !signInResult.data.user) &&
        parsed.kind === 'phone' &&
        typeof (identifier ?? email ?? phone) === 'string'
      ) {
        const rawTrimmed = String(identifier ?? email ?? phone).trim();
        if (/^[a-zA-Z0-9._-]{3,40}$/.test(rawTrimmed)) {
          const memberFallback = await authClient.auth.signInWithPassword({
            email: `mem_${rawTrimmed.toLowerCase()}@${MEMBER_EMAIL_DOMAIN}`,
            password,
          });
          if (!memberFallback.error && memberFallback.data.session && memberFallback.data.user) {
            signInResult = memberFallback;
          }
        }
      }

      const { data, error } = signInResult;
      if (error || !data.session || !data.user) {
        return res
          .status(401)
          .json({ error: 'Invalid credentials. Please check your ID/phone/email and password.' });
      }
      const rawDto = toAuthUserDto(data.user);
      const scopedClient =
        hasServiceRoleKey
          ? supabase
          : createUserScopedSupabase(data.session.access_token) ?? supabase;
      await ensureFamilyMemberForAuthUser(scopedClient, rawDto);
      const userDto = await enrichAuthUserFromDatabase(
        scopedClient,
        supabase,
        rawDto,
        (data.user.user_metadata ?? {}) as Record<string, unknown>,
        hasServiceRoleKey
      );
      setSessionCookie(req, res, data.session.access_token);
      return res.json({
        user: userDto,
        token: data.session.access_token,
      });
    } catch (err) {
      console.error('Login error:', err);
      return res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.get('/api/auth/me', async (req, res) => {
    if (!supabase) return res.json({ authenticated: false, user: null });
    const { token } = extractAuthToken(req);
    if (!token) return res.json({ authenticated: false, user: null });
    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) {
        clearSessionCookie(req, res);
        return res.json({ authenticated: false, user: null });
      }
      const rawDto = toAuthUserDto(data.user);
      const scopedClient =
        hasServiceRoleKey ? supabase : createUserScopedSupabase(token) ?? supabase;
      await ensureFamilyMemberForAuthUser(scopedClient, rawDto);
      const userDto = await enrichAuthUserFromDatabase(
        scopedClient,
        supabase,
        rawDto,
        (data.user.user_metadata ?? {}) as Record<string, unknown>,
        hasServiceRoleKey
      );
      return res.json({ authenticated: true, user: userDto, token });
    } catch {
      return res.json({ authenticated: false, user: null });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  // Strict Authentication Gate
  const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
    if (!supabase) {
      return res.status(503).json({ configured: false, error: 'Database not configured.' });
    }
    const { token, viaBearer } = extractAuthToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }
    if (!viaBearer && req.method !== 'GET' && req.method !== 'HEAD' && !hasValidCsrf(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) {
        clearSessionCookie(req, res);
        return res.status(401).json({ error: 'Session expired. Please log in again.' });
      }
      const rawDto = toAuthUserDto(data.user);
      const rawMeta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
      const scopedClient =
        hasServiceRoleKey ? supabase : createUserScopedSupabase(token) ?? supabase;
      const authUser = await enrichAuthUserFromDatabase(
        scopedClient,
        supabase,
        rawDto,
        rawMeta,
        hasServiceRoleKey
      );
      res.locals.authUser = authUser;
      res.locals.authToken = token;
      res.locals.rawUserMetadata = rawMeta;
      return next();
    } catch {
      return res.status(401).json({ error: 'Authentication verification failed.' });
    }
  };

  const requireRoles = (...allowed: UserRole[]) => {
    return (_req: Request, res: Response, next: NextFunction) => {
      const user = res.locals.authUser as AuthUser | undefined;
      if (!user || !allowed.includes(user.role)) {
        return res.status(403).json({
          error: 'Only Mothers and Admin can access this feature.',
        });
      }
      return next();
    };
  };

  app.use(
    [
      '/api/bootstrap',
      '/api/members',
      '/api/posts',
      '/api/market',
      '/api/tasks',
      '/api/history',
      '/api/finance',
      '/api/notifications',
      '/api/locations',
      '/api/assistant',
      '/api/admin',
    ],
    requireAuth
  );

  // Enforce RBAC on restricted modules
  app.use('/api/posts', requireRoles('admin', 'mother'));
  app.use('/api/market', requireRoles('admin', 'mother'));
  app.use('/api/finance', requireRoles('admin', 'mother'));
  app.use('/api/admin', requireRoles('admin'));

  async function loadSeniorMomAuthorIds(fallbackClient: SupabaseClient): Promise<Set<string>> {
    const reader = hasServiceRoleKey && supabase ? supabase : fallbackClient;
    const seniorIds = new Set<string>();
    try {
      const [mRes, tRes] = await Promise.all([
        reader.from('family_members').select('id, household_id, auth_user_id, system_role'),
        reader
          .from('household_tasks')
          .select('assignee_id, completed_by_id')
          .eq('status', 'completed'),
      ]);
      if (mRes.error || tRes.error || !Array.isArray(mRes.data) || !Array.isArray(tRes.data)) {
        return seniorIds;
      }
      const pointsByMember = new Map<string, number>();
      for (const t of tRes.data) {
        const creditId = t.completed_by_id || t.assignee_id;
        if (creditId) {
          pointsByMember.set(creditId, (pointsByMember.get(creditId) ?? 0) + 1);
        }
      }
      const qualifiedHouseholds = new Set<string>();
      for (const m of mRes.data) {
        if (m.system_role === 'member' && m.household_id) {
          const pts = pointsByMember.get(m.id) ?? 0;
          if (pts >= SENIOR_MOM_POINT_THRESHOLD) {
            qualifiedHouseholds.add(m.household_id);
          }
        }
      }
      for (const m of mRes.data) {
        if (m.system_role === 'mother' && m.household_id && qualifiedHouseholds.has(m.household_id)) {
          if (m.id) seniorIds.add(m.id);
          if (m.auth_user_id) seniorIds.add(m.auth_user_id);
        }
      }
    } catch {
      // Non-critical enrichment: return empty set on query error
    }
    return seniorIds;
  }

  function mapPostRowToDto(
    p: any,
    commentsByPost: Map<string, any[]>,
    authUserId: string,
    seniorMomIds?: Set<string>
  ) {
    const createdMs = p.created_at ? new Date(p.created_at).getTime() : Date.now();
    const computedMinutes = Number.isNaN(createdMs)
      ? Number(p.minutes_ago) || 0
      : Math.max(0, Math.floor((Date.now() - createdMs) / 60000));
    const likedByList = Array.isArray(p.liked_by) ? p.liked_by : null;
    const savedByList = Array.isArray(p.saved_by) ? p.saved_by : null;
    const isAnon = Boolean(p.is_anonymous);
    return {
      id: p.id,
      authorId: p.author_id,
      authorName: p.author_name,
      authorHandle: p.author_handle,
      authorIsSeniorMom: !isAnon && Boolean(seniorMomIds?.has(p.author_id)),
      avatarKey: ALLOWED_AVATAR_KEYS.has(p.avatar_key) ? p.avatar_key : 'thiri',
      isAnonymous: isAnon,
      timeLabel: p.time_label || 'ယခုလေးတင်',
      createdAt: p.created_at ?? undefined,
      minutesAgo: computedMinutes,
      category: ALLOWED_FORUM_CATEGORIES.has(p.category) ? p.category : 'household',
      categoryLabel: p.category_label || CATEGORY_LABELS[p.category] || 'Household Management',
      title: p.title,
      body: p.body,
      image: p.image ?? undefined,
      imageAlt: p.image_alt ?? undefined,
      tags: Array.isArray(p.tags) ? p.tags : [],
      likes: likedByList ? likedByList.length : Math.max(0, Number(p.likes) || 0),
      likedByMe: likedByList ? likedByList.includes(authUserId) : Boolean(p.liked_by_me),
      savedByMe: savedByList ? savedByList.includes(authUserId) : Boolean(p.saved_by_me),
      poll: normalizePollForClient(p.poll, authUserId),
      comments: (commentsByPost.get(p.id) ?? []).map((c: any) => ({
        id: c.id,
        authorId: c.author_id,
        authorName: c.author_name,
        authorIsSeniorMom: Boolean(seniorMomIds?.has(c.author_id)),
        avatarKey: ALLOWED_AVATAR_KEYS.has(c.avatar_key) ? c.avatar_key : 'thiri',
        timeLabel: c.time_label || 'ယခုလေးတင်',
        createdAt: c.created_at ?? undefined,
        text: c.text,
      })),
    };
  }

  async function loadForumPostsWithComments(db: SupabaseClient, authUserId: string) {
    const [postsRes, commentsRes, seniorMomIds] = await Promise.all([
      db.from('forum_posts').select('*').order('created_at', { ascending: false }),
      db.from('forum_comments').select('*').order('created_at', { ascending: true }),
      loadSeniorMomAuthorIds(db),
    ]);
    if (postsRes.error) {
      console.error('[forum] forum_posts query error:', postsRes.error);
      throw postsRes.error;
    }
    if (commentsRes.error) {
      console.warn('[forum] forum_comments query error:', commentsRes.error);
    }
    const commentsByPost = new Map<string, any[]>();
    for (const c of commentsRes.data ?? []) {
      const idStr = String(c?.id ?? '');
      const textStr = String(c?.text ?? '');
      if (idStr.startsWith('report-') || textStr.startsWith('__RPT__|')) continue;
      const list = commentsByPost.get(c.post_id) ?? [];
      list.push(c);
      commentsByPost.set(c.post_id, list);
    }
    return (postsRes.data ?? [])
      .filter((p: any) => !String(p.id ?? '').startsWith('market-'))
      .map((p: any) => mapPostRowToDto(p, commentsByPost, authUserId, seniorMomIds));
  }

  const ALLOWED_REPORT_REASONS = new Set<PostReportReason>(['violate', 'harmful', 'other']);

  function isPostReportsTableMissingError(err: unknown): boolean {
    const { code, message } = extractErrorDetails(err);
    return (
      code === '42P01' ||
      code === 'PGRST205' ||
      (/post_reports/i.test(message) &&
        /(does not exist|could not find|schema cache)/i.test(message))
    );
  }

  function mapPostReportRow(row: any): PostReport {
    const reason: PostReportReason = ALLOWED_REPORT_REASONS.has(row.reason) ? row.reason : 'other';
    return {
      id: row.id,
      postId: row.post_id,
      reporterId: row.reporter_id,
      reporterName: row.reporter_name,
      reason,
      details: row.details || undefined,
      status: row.status === 'dismissed' ? 'dismissed' : 'open',
      createdAt: row.created_at ?? undefined,
    };
  }

  function mapFallbackCommentToReport(row: any): PostReport {
    const raw = String(row.text ?? '');
    if (raw.startsWith('__RPT__|')) {
      const parts = raw.split('|');
      const rawReason = parts[1];
      const rawStatus = parts[2];
      const details = parts.slice(3).join('|');
      return {
        id: row.id,
        postId: row.post_id,
        reporterId: row.author_id,
        reporterName: row.author_name,
        reason: ALLOWED_REPORT_REASONS.has(rawReason as PostReportReason)
          ? (rawReason as PostReportReason)
          : 'other',
        details: details || undefined,
        status: rawStatus === 'dismissed' ? 'dismissed' : 'open',
        createdAt: row.created_at ?? undefined,
      };
    }
    return {
      id: row.id,
      postId: row.post_id,
      reporterId: row.author_id,
      reporterName: row.author_name,
      reason: 'other',
      details: raw || undefined,
      status: 'open',
      createdAt: row.created_at ?? undefined,
    };
  }

  async function loadAllPostReports(db: SupabaseClient): Promise<PostReport[]> {
    const { data, error } = await db
      .from('post_reports')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error) {
      return (data ?? []).map(mapPostReportRow);
    }
    if (!isPostReportsTableMissingError(error)) {
      console.warn('[reports] post_reports query warning:', error);
      return [];
    }
    const { data: fbRows, error: fbErr } = await db
      .from('forum_comments')
      .select('*')
      .like('id', 'report-%')
      .order('created_at', { ascending: false });
    if (fbErr) {
      console.warn('[reports] fallback forum_comments query warning:', fbErr);
      return [];
    }
    return (fbRows ?? []).map(mapFallbackCommentToReport);
  }

  const ALLOWED_MARKET_CATEGORIES = new Set<MarketCategory>([
    'clothes',
    'toys',
    'gear',
    'feeding',
    'school',
    'other',
  ]);
  const ALLOWED_MARKET_CONDITIONS = new Set<MarketItemCondition>([
    'new',
    'like_new',
    'second_hand',
    'other',
  ]);
  const ALLOWED_MARKET_STATUSES = new Set<MarketItemStatus>(['available', 'reserved', 'shared']);
  const ALLOWED_MARKET_PRICE_TYPES = new Set<MarketPriceType>(['free', 'custom', 'other']);
  const ALLOWED_MARKET_PAYMENT_OPTIONS = new Set<MarketPaymentOption>([
    'meetup',
    'mobile_pay',
    'delivery',
  ]);

  function sanitizeMarketPhotos(raw: unknown): string[] {
    if (!Array.isArray(raw)) return [];
    const out: string[] = [];
    for (const entry of raw.slice(0, 3)) {
      const safe = sanitizeFinanceImage(entry);
      if (safe) out.push(safe);
    }
    return out;
  }

  function isMarketTableMissingError(err: unknown): boolean {
    const { code, message } = extractErrorDetails(err);
    return (
      code === '42P01' ||
      code === 'PGRST205' ||
      (/market_(items|messages)/i.test(message) &&
        /(does not exist|could not find|schema cache)/i.test(message))
    );
  }

  function mapMarketMessageRow(row: any): MarketMessage {
    const rawRole = row.sender_role;
    const senderRole: MarketMessage['senderRole'] =
      rawRole === 'seller' || rawRole === 'admin' || rawRole === 'buyer' ? rawRole : 'buyer';
    const rawKind = row.kind;
    const kind: MarketMessage['kind'] = rawKind === 'buy_request' ? 'buy_request' : 'chat';
    const paymentMethod = ALLOWED_MARKET_PAYMENT_OPTIONS.has(row.payment_method)
      ? (row.payment_method as MarketPaymentOption)
      : undefined;
    return {
      id: row.id,
      itemId: row.item_id,
      senderId: row.sender_id,
      senderName: row.sender_name,
      senderRole,
      avatarKey: ALLOWED_AVATAR_KEYS.has(row.avatar_key) ? row.avatar_key : 'thiri',
      kind,
      paymentMethod,
      text: row.text,
      createdAt: row.created_at ?? undefined,
    };
  }

  function encodeFallbackMarketComment(
    senderRole: MarketMessage['senderRole'],
    kind: MarketMessage['kind'],
    paymentMethod: string,
    text: string
  ): string {
    return `__MM__|${senderRole}|${kind}|${paymentMethod}|${text}`.slice(0, 1500);
  }

  function mapFallbackCommentToMarketMessage(row: any): MarketMessage {
    const rawText = String(row.text ?? '');
    if (rawText.startsWith('__MM__|')) {
      const parts = rawText.split('|');
      const rawRole = parts[1];
      const rawKind = parts[2];
      const rawPay = parts[3];
      const body = parts.slice(4).join('|');
      return {
        id: row.id,
        itemId: row.post_id,
        senderId: row.author_id,
        senderName: row.author_name,
        senderRole:
          rawRole === 'seller' || rawRole === 'admin' || rawRole === 'buyer' ? rawRole : 'buyer',
        avatarKey: ALLOWED_AVATAR_KEYS.has(row.avatar_key) ? row.avatar_key : 'thiri',
        kind: rawKind === 'buy_request' ? 'buy_request' : 'chat',
        paymentMethod: ALLOWED_MARKET_PAYMENT_OPTIONS.has(rawPay as MarketPaymentOption)
          ? (rawPay as MarketPaymentOption)
          : undefined,
        text: body,
        createdAt: row.created_at ?? undefined,
      };
    }
    return {
      id: row.id,
      itemId: row.post_id,
      senderId: row.author_id,
      senderName: row.author_name,
      senderRole: 'buyer',
      avatarKey: ALLOWED_AVATAR_KEYS.has(row.avatar_key) ? row.avatar_key : 'thiri',
      kind: 'chat',
      text: rawText,
      createdAt: row.created_at ?? undefined,
    };
  }

  function mapMarketRow(row: any): MarketItem {
    const category = ALLOWED_MARKET_CATEGORIES.has(row.category) ? row.category : 'other';
    const condition = ALLOWED_MARKET_CONDITIONS.has(row.condition) ? row.condition : 'second_hand';
    const status = ALLOWED_MARKET_STATUSES.has(row.status) ? row.status : 'available';
    const priceType = ALLOWED_MARKET_PRICE_TYPES.has(row.price_type) ? row.price_type : 'free';
    const priceNum = Number(row.price_mmk);
    return {
      id: row.id,
      sellerId: row.seller_id,
      sellerName: row.seller_name,
      sellerHandle: row.seller_handle || '@mother',
      avatarKey: ALLOWED_AVATAR_KEYS.has(row.avatar_key) ? row.avatar_key : 'thiri',
      title: row.title,
      description: row.description,
      category,
      condition,
      conditionNote: row.condition_note || undefined,
      status,
      priceType,
      priceMmk: priceType === 'custom' && Number.isFinite(priceNum) && priceNum > 0 ? priceNum : undefined,
      priceNote: row.price_note || undefined,
      photos: Array.isArray(row.photos)
        ? row.photos.filter((x: unknown): x is string => typeof x === 'string').slice(0, 3)
        : [],
      contactNote: row.contact_note || undefined,
      locationLabel: row.location_label || undefined,
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
    };
  }

  function mapFallbackPostToMarketItem(row: any): MarketItem {
    const meta = (row.poll && typeof row.poll === 'object' ? row.poll.__market : null) ?? {};
    const category = ALLOWED_MARKET_CATEGORIES.has(meta.category) ? meta.category : 'other';
    const condition = ALLOWED_MARKET_CONDITIONS.has(meta.condition) ? meta.condition : 'second_hand';
    const status = ALLOWED_MARKET_STATUSES.has(meta.status) ? meta.status : 'available';
    const priceType = ALLOWED_MARKET_PRICE_TYPES.has(meta.priceType) ? meta.priceType : 'free';
    const priceNum = Number(meta.priceMmk);
    const photos = Array.isArray(meta.photos)
      ? meta.photos.filter((x: unknown): x is string => typeof x === 'string').slice(0, 3)
      : row.image
      ? [row.image]
      : [];
    return {
      id: row.id,
      sellerId: row.author_id,
      sellerName: row.author_name,
      sellerHandle: row.author_handle || '@mother',
      avatarKey: ALLOWED_AVATAR_KEYS.has(row.avatar_key) ? row.avatar_key : 'thiri',
      title: row.title,
      description: row.body,
      category,
      condition,
      conditionNote: typeof meta.conditionNote === 'string' && meta.conditionNote ? meta.conditionNote : undefined,
      status,
      priceType,
      priceMmk: priceType === 'custom' && Number.isFinite(priceNum) && priceNum > 0 ? priceNum : undefined,
      priceNote: typeof meta.priceNote === 'string' && meta.priceNote ? meta.priceNote : undefined,
      photos,
      contactNote: typeof meta.contactNote === 'string' && meta.contactNote ? meta.contactNote : undefined,
      locationLabel: typeof meta.locationLabel === 'string' && meta.locationLabel ? meta.locationLabel : undefined,
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
    };
  }

  async function loadAllMarketItems(
    db: SupabaseClient,
    fallbackPostRows?: any[],
    seniorMomIds?: Set<string>
  ): Promise<MarketItem[]> {
    const [{ data, error }, msgCountRes, resolvedSeniorIds] = await Promise.all([
      db.from('market_items').select('*').order('created_at', { ascending: false }),
      db.from('market_messages').select('item_id'),
      seniorMomIds ? Promise.resolve(seniorMomIds) : loadSeniorMomAuthorIds(db),
    ]);

    if (!error) {
      const counts = new Map<string, number>();
      if (!msgCountRes.error && Array.isArray(msgCountRes.data)) {
        for (const r of msgCountRes.data) {
          if (r?.item_id) counts.set(r.item_id, (counts.get(r.item_id) ?? 0) + 1);
        }
      } else if (msgCountRes.error && isMarketTableMissingError(msgCountRes.error)) {
        const { data: fbComments } = await db
          .from('forum_comments')
          .select('post_id')
          .like('post_id', 'market-%');
        for (const c of fbComments ?? []) {
          if (c?.post_id) counts.set(c.post_id, (counts.get(c.post_id) ?? 0) + 1);
        }
      }
      return (data ?? []).map((row: any) => ({
        ...mapMarketRow(row),
        sellerIsSeniorMom: resolvedSeniorIds.has(row.seller_id),
        messageCount: counts.get(row.id) ?? 0,
      }));
    }

    if (!isMarketTableMissingError(error)) {
      console.warn('[market] market_items query warning:', error);
    }

    const rawMarketPosts = Array.isArray(fallbackPostRows)
      ? fallbackPostRows.filter((r: any) => String(r.id ?? '').startsWith('market-'))
      : ((
          await db
            .from('forum_posts')
            .select('*')
            .like('id', 'market-%')
            .order('created_at', { ascending: false })
        ).data ?? []);

    const { data: fbComments } = await db
      .from('forum_comments')
      .select('post_id')
      .like('post_id', 'market-%');
    const fbCounts = new Map<string, number>();
    for (const c of fbComments ?? []) {
      if (c?.post_id) fbCounts.set(c.post_id, (fbCounts.get(c.post_id) ?? 0) + 1);
    }

    return rawMarketPosts.map((r: any) => ({
      ...mapFallbackPostToMarketItem(r),
      sellerIsSeniorMom: resolvedSeniorIds.has(r.author_id),
      messageCount: fbCounts.get(r.id) ?? 0,
    }));
  }

  app.get('/api/bootstrap', async (_req, res) => {
    if (!supabase) return res.json({ configured: false, schemaReady: false });
    const authUser = res.locals.authUser as AuthUser;
    const isMotherOrAdmin = authUser.role === 'admin' || authUser.role === 'mother';
    const db = getDbForRequest(res);

    try {
      // Strict multi-family isolation: EVERY user (including admin) only receives their own family's private records.
      const scopeHousehold = (q: any) => q.eq('household_id', authUser.householdId);

      const [
        membersRes,
        postsRes,
        commentsRes,
        tasksRes,
        historyRes,
        financeRes,
        budgetRes,
        notificationsRes,
      ] = await Promise.all([
        scopeHousehold(db.from('family_members').select('*')).order('created_at', { ascending: true }),
        isMotherOrAdmin
          ? db.from('forum_posts').select('*').order('created_at', { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        isMotherOrAdmin
          ? db.from('forum_comments').select('*').order('created_at', { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        scopeHousehold(db.from('household_tasks').select('*')).order('created_at', { ascending: false }),
        scopeHousehold(db.from('family_history').select('*')).order('created_at', { ascending: false }).limit(200),
        isMotherOrAdmin
          ? scopeHousehold(db.from('finance_entries').select('*')).order('entry_date', { ascending: false }).order('created_at', { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        isMotherOrAdmin
          ? db
              .from('finance_budgets')
              .select('*')
              .eq('household_id', authUser.householdId)
              .limit(1)
          : Promise.resolve({ data: [], error: null }),
        scopeHousehold(db.from('notifications').select('*')).order('created_at', { ascending: false }),
      ]);

      const tableErrors: [string, unknown][] = [
        ['family_members', membersRes.error],
        ['forum_posts', postsRes.error],
        ['forum_comments', commentsRes.error],
        ['household_tasks', tasksRes.error],
        ['family_history', historyRes.error],
        ['finance_entries', financeRes.error],
        ['finance_budgets', budgetRes.error],
        ['notifications', notificationsRes.error],
      ].filter(([, err]) => Boolean(err)) as [string, unknown][];

      for (const [tableName, err] of tableErrors) {
        console.error(`[bootstrap] ${tableName} query failed:`, err);
      }

      // Treat schema as unready if core household tables failed
      if (membersRes.error || tasksRes.error) {
        throw membersRes.error || tasksRes.error;
      }
      if (isMotherOrAdmin && postsRes.error) {
        console.error('[bootstrap] forum_posts failed while loading:', postsRes.error);
      }
      if ((membersRes.data ?? []).length === 0) {
        console.warn(
          `[bootstrap] 0 family_members returned for user=${authUser.id} role=${authUser.role} householdId=${authUser.householdId} memberId=${authUser.memberId ?? ''}`
        );
      }

      const commentsByPost = new Map<string, any[]>();
      for (const c of !commentsRes.error ? commentsRes.data ?? [] : []) {
        const idStr = String(c?.id ?? '');
        const textStr = String(c?.text ?? '');
        if (idStr.startsWith('report-') || textStr.startsWith('__RPT__|')) continue;
        const list = commentsByPost.get(c.post_id) ?? [];
        list.push(c);
        commentsByPost.set(c.post_id, list);
      }

      const memberRows = !membersRes.error ? membersRes.data ?? [] : [];
      const membersById = new Map<string, any>();
      for (const m of memberRows) {
        if (m && typeof m.id === 'string') membersById.set(m.id, m);
      }

      const rawNotifications = !notificationsRes.error ? notificationsRes.data ?? [] : [];
      const filteredNotifications = isMotherOrAdmin
        ? rawNotifications
        : rawNotifications.filter(
            (n: any) => n.target_view !== 'community' && n.target_view !== 'finance'
          );

      const locations = rawNotifications
        .map((n: any) => parseLocationRow(n, membersById))
        .filter((item: any): item is NonNullable<typeof item> => Boolean(item))
        .sort((a: any, b: any) => {
          if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        });

      const allRawPostRows = !postsRes.error ? postsRes.data ?? [] : [];
      const postRows = allRawPostRows.filter((p: any) => !String(p.id ?? '').startsWith('market-'));
      const seniorMomIds = isMotherOrAdmin ? await loadSeniorMomAuthorIds(db) : new Set<string>();
      const marketItems = isMotherOrAdmin
        ? await loadAllMarketItems(db, allRawPostRows, seniorMomIds)
        : [];

      const localTaskRows = !tasksRes.error ? tasksRes.data ?? [] : [];
      const localPointsByMember = new Map<string, number>();
      for (const tr of localTaskRows) {
        if (tr.status === 'completed') {
          const creditId = tr.completed_by_id || tr.assignee_id;
          if (creditId) localPointsByMember.set(creditId, (localPointsByMember.get(creditId) ?? 0) + 1);
        }
      }
      const householdHasSeniorMom = memberRows.some(
        (m: any) =>
          m.system_role === 'member' && (localPointsByMember.get(m.id) ?? 0) >= SENIOR_MOM_POINT_THRESHOLD
      );

      return res.json({
        configured: true,
        schemaReady: true,
        data: {
          members: memberRows.map((m: any) => ({
            id: m.id,
            householdId: m.household_id ?? authUser.householdId,
            authUserId: m.auth_user_id ?? undefined,
            loginId: m.login_id ?? undefined,
            systemRole: (m.system_role as UserRole) || 'member',
            name: m.name,
            roleLabel: m.role_label,
            occupationRole: m.occupation_role || 'other',
            availableSlots: Array.isArray(m.available_slots) ? m.available_slots : [],
            handle: m.handle,
            avatarKey: m.avatar_key,
            availability: m.availability,
            availabilityLabel: m.availability_label,
            weeklyHours: Number(m.weekly_hours),
            taskPoints: localPointsByMember.get(m.id) ?? 0,
            isSeniorMom: m.system_role === 'mother' && householdHasSeniorMom,
            isRestDay: Boolean(m.is_rest_day),
          })),
          posts: postRows.map((p: any) => mapPostRowToDto(p, commentsByPost, authUser.id, seniorMomIds)),
          tasks: (!tasksRes.error ? tasksRes.data ?? [] : []).map((t: any) => ({
            id: t.id,
            householdId: t.household_id ?? undefined,
            title: t.title,
            category: t.category,
            priority: t.priority,
            status: t.status,
            timeLabel: t.time_label,
            durationMinutes: t.duration_minutes,
            assigneeId: t.assignee_id,
            dayOfWeek: t.day_of_week,
            isOverdue: Boolean(t.is_overdue),
            completedById: t.completed_by_id ?? undefined,
            completedByName: t.completed_by_name ?? undefined,
            completedAt: t.completed_at ?? undefined,
          })),
          history: (!historyRes.error ? historyRes.data ?? [] : []).map((h: any) => ({
            id: h.id,
            householdId: h.household_id ?? undefined,
            actorId: h.actor_id,
            actorName: h.actor_name,
            actionType: h.action_type,
            summary: h.summary,
            targetTitle: h.target_title ?? undefined,
            createdAt: h.created_at,
          })),
          financeEntries: (!financeRes.error ? financeRes.data ?? [] : []).map((f: any) => ({
            id: f.id,
            householdId: f.household_id ?? undefined,
            title: f.title,
            category: f.category,
            type: f.type,
            amountMmk: f.amount_mmk,
            entryDate: f.entry_date
              ? String(f.entry_date).slice(0, 10)
              : f.created_at
              ? String(f.created_at).slice(0, 10)
              : new Date().toISOString().slice(0, 10),
            dateLabel: f.date_label,
            note: f.note || undefined,
            image: f.image || undefined,
          })),
          budgetPlan: (() => {
            const dbRow =
              !budgetRes.error && Array.isArray(budgetRes.data) && budgetRes.data.length > 0
                ? budgetRes.data[0]
                : null;
            const dbPlan = dbRow
              ? {
                  monthlyBudgetMmk: Number(dbRow.monthly_budget_mmk) || 0,
                  priorities: sanitizePriorities(dbRow.priorities),
                  updatedAt: typeof dbRow.updated_at === 'string' ? dbRow.updated_at : undefined,
                }
              : undefined;
            const metaPlan = normalizeBudgetPlan(
              (res.locals.rawUserMetadata as Record<string, unknown> | undefined)?.budgetPlan
            );
            if (dbPlan && metaPlan) {
              const dbTime = dbPlan.updatedAt ? new Date(dbPlan.updatedAt).getTime() : 0;
              const metaTime = metaPlan.updatedAt ? new Date(metaPlan.updatedAt).getTime() : 0;
              const chosen = !Number.isNaN(metaTime) && metaTime > (Number.isNaN(dbTime) ? 0 : dbTime)
                ? metaPlan
                : dbPlan;
              return { monthlyBudgetMmk: chosen.monthlyBudgetMmk, priorities: chosen.priorities };
            }
            const resolved = dbPlan ?? metaPlan;
            return resolved
              ? { monthlyBudgetMmk: resolved.monthlyBudgetMmk, priorities: resolved.priorities }
              : undefined;
          })(),
          notifications: filteredNotifications.map((n: any) => {
            const locParsed = parseLocationRow(n, membersById);
            return {
              id: n.id,
              householdId: n.household_id ?? undefined,
              title: n.title,
              body: n.body,
              timeLabel: locParsed
                ? locParsed.isLive
                  ? 'Live Location'
                  : 'Current Location'
                : n.time_label,
              createdAt: n.created_at ?? undefined,
              read: Boolean(n.read),
              targetView:
                n.target_view === 'smart'
                  ? 'household'
                  : ALLOWED_NOTIF_VIEWS.has(n.target_view)
                  ? n.target_view
                  : 'household',
            };
          }),
          locations,
          marketItems,
        },
      });
    } catch (err) {
      console.error('Supabase bootstrap error:', err);
      return res.status(500).json({
        configured: true,
        schemaReady: false,
        error: 'Unable to load records from Supabase. Verify that supabase/schema.sql has been executed.',
      });
    }
  });

  // Family Members (Create & Credentials Generation: Mother & Admin only)
  app.post('/api/members', requireRoles('admin', 'mother'), async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const {
      id,
      name,
      roleLabel,
      occupationRole,
      availableSlots,
      handle,
      avatarKey,
      loginId: rawLoginId,
      password: rawPassword,
    } = req.body ?? {};

    const cleanSlots = sanitizeTimeSlots(availableSlots);
    if (
      !isValidId(id) ||
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 100 ||
      !cleanSlots ||
      cleanSlots.length === 0
    ) {
      return res.status(400).json({
        error: 'Please enter name and at least one valid available time slot (From < To).',
      });
    }

    const cleanName = name.trim();
    const cleanRoleLabel =
      typeof roleLabel === 'string' && roleLabel.trim()
        ? roleLabel.trim().slice(0, 60)
        : 'Member';
    const cleanOccupation =
      typeof occupationRole === 'string' && occupationRole.trim()
        ? occupationRole.trim().slice(0, 60)
        : 'other';
    const safeAvatar = ALLOWED_AVATAR_KEYS.has(avatarKey) ? avatarKey : 'koaung';
    const safeHandle =
      typeof handle === 'string' && handle.trim()
        ? handle.trim().slice(0, 60)
        : `@${cleanName.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'family'}`;

    const requestedLoginId =
      typeof rawLoginId === 'string' && rawLoginId.trim() ? rawLoginId.trim().toLowerCase() : '';
    if (requestedLoginId && !/^[a-z0-9._-]{3,40}$/.test(requestedLoginId)) {
      return res.status(400).json({
        error: 'Login ID must be 3–40 characters using letters, numbers, dots, underscores, or hyphens.',
      });
    }

    const requestedPassword = typeof rawPassword === 'string' ? rawPassword.trim() : '';
    if (
      requestedPassword &&
      (requestedPassword.length > 64 || !evaluatePasswordStrength(requestedPassword).isValid)
    ) {
      return res.status(400).json({
        error:
          'Password must be 8–64 characters and include letters, at least 1 number, and at least 1 symbol.',
      });
    }
    const finalPassword = requestedPassword || generateMemberPassword();

    const hasServiceRole = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
    if (!hasServiceRole) {
      return res.status(503).json({
        error: 'SUPABASE_SERVICE_ROLE_KEY is required on the server to generate family member accounts.',
      });
    }

    try {
      let finalLoginId = requestedLoginId;
      if (finalLoginId) {
        const { data: existingLogin } = await supabase
          .from('family_members')
          .select('id')
          .ilike('login_id', finalLoginId)
          .maybeSingle();
        if (existingLogin) {
          return res.status(409).json({
            error: 'This Login ID is already in use. Choose another Login ID or leave blank to auto-generate.',
          });
        }
      } else {
        for (let attempt = 0; attempt < 5; attempt++) {
          const candidate = generateLoginId(cleanName);
          const { data: existingLogin } = await supabase
            .from('family_members')
            .select('id')
            .ilike('login_id', candidate)
            .maybeSingle();
          if (!existingLogin) {
            finalLoginId = candidate;
            break;
          }
        }
        if (!finalLoginId) {
          finalLoginId = `${generateLoginId(cleanName)}${randomInt(10, 99)}`;
        }
      }

      const authEmail = `mem_${finalLoginId}@${MEMBER_EMAIL_DOMAIN}`;
      const { data: createdAuth, error: authErr } = await supabase.auth.admin.createUser({
        email: authEmail,
        password: finalPassword,
        email_confirm: true,
        user_metadata: {
          role: 'member',
          householdId: authUser.householdId,
          memberId: id,
          loginId: finalLoginId,
          name: cleanName,
          roleLabel: cleanRoleLabel,
          occupationRole: cleanOccupation,
          avatarKey: safeAvatar,
          handle: safeHandle,
        },
      });

      if (authErr || !createdAuth.user) {
        const isDuplicate = authErr?.message?.toLowerCase().includes('already');
        return res.status(isDuplicate ? 409 : 400).json({
          error: isDuplicate
            ? 'This Login ID is already in use. Choose another Login ID or leave blank to auto-generate.'
            : authErr?.message || 'Could not generate login credentials for member.',
        });
      }

      const initialAvailability = cleanOccupation === 'rest' ? 'rest' : 'available';
      const initialLabel = cleanOccupation === 'rest' ? 'Taking Rest' : 'Available now';

      const { error: insertErr } = await supabase.from('family_members').insert({
        id,
        household_id: authUser.householdId,
        auth_user_id: createdAuth.user.id,
        login_id: finalLoginId,
        system_role: 'member',
        name: cleanName,
        role_label: cleanRoleLabel,
        occupation_role: cleanOccupation,
        available_slots: cleanSlots,
        handle: safeHandle,
        avatar_key: safeAvatar,
        availability: initialAvailability,
        availability_label: initialLabel,
        weekly_hours: 0,
        is_rest_day: initialAvailability === 'rest',
      });

      if (insertErr) {
        console.error('Insert family_members error:', insertErr);
        await supabase.auth.admin.deleteUser(createdAuth.user.id).catch(() => {});
        const code = insertErr.code || '';
        const msg = insertErr.message || 'Database insert failed.';
        if (code === '23505') {
          return res.status(409).json({
            error: 'This member or Login ID already exists. Please use a different Login ID.',
          });
        }
        if (code === '42703' || code === 'PGRST204') {
          return res.status(500).json({
            error: `Database schema needs updating (${msg}). Please run supabase/schema.sql in Supabase SQL Editor.`,
          });
        }
        if (code === '23514' || code === '22P02' || code === '23502') {
          return res.status(400).json({
            error: `Invalid family member data: ${msg}`,
          });
        }
        return res.status(500).json({
          error: `Failed to create family member: ${msg}`,
        });
      }

      await recordFamilyHistory(supabase, {
        householdId: authUser.householdId,
        actorId: authUser.memberId || authUser.id,
        actorName: authUser.name,
        actionType: 'member_added',
        summary: `${authUser.name} added ${cleanName} (ID: ${finalLoginId})`,
        targetTitle: cleanName,
      });

      return res.status(201).json({
        ok: true,
        authUserId: createdAuth.user.id,
        credentials: {
          memberId: id,
          name: cleanName,
          loginId: finalLoginId,
          password: finalPassword,
        },
      });
    } catch (err) {
      console.error('Create member error:', err);
      const { message: errMsg } = extractErrorDetails(err);
      return res.status(500).json({
        error: errMsg ? `Failed to create family member: ${errMsg}` : 'Failed to create family member.',
      });
    }
  });

  // Generate or Reset Login ID & Password for an existing member (Mother & Admin only)
  app.post('/api/members/:id/credentials', requireRoles('admin', 'mother'), async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid member id.' });

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
      return res.status(503).json({
        error: 'SUPABASE_SERVICE_ROLE_KEY is required on the server to manage member logins.',
      });
    }

    const { password: rawPassword } = req.body ?? {};
    const customPassword = typeof rawPassword === 'string' && rawPassword.trim() ? rawPassword.trim() : '';
    if (
      customPassword &&
      (customPassword.length > 64 || !evaluatePasswordStrength(customPassword).isValid)
    ) {
      return res.status(400).json({
        error:
          'Password must be 8–64 characters and include letters, at least 1 number, and at least 1 symbol.',
      });
    }
    const nextPassword = customPassword || generateMemberPassword();

    try {
      const { data: member, error: fetchErr } = await supabase
        .from('family_members')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (fetchErr || !member) {
        return res.status(404).json({ error: 'Family member not found.' });
      }
      if (authUser.role !== 'admin' && member.household_id !== authUser.householdId) {
        return res.status(403).json({ error: 'Access denied for this family member.' });
      }
      if (member.system_role === 'admin' || member.system_role === 'mother') {
        return res.status(400).json({ error: 'Mother/Admin accounts manage their own login.' });
      }

      const loginId = member.login_id || generateLoginId(member.name);
      const authEmail = `mem_${loginId}@${MEMBER_EMAIL_DOMAIN}`;
      let authUserId = member.auth_user_id as string | null;

      const memberMetadata = {
        role: 'member',
        householdId: member.household_id || authUser.householdId,
        memberId: member.id,
        loginId,
        name: member.name,
        roleLabel: member.role_label,
        occupationRole: member.occupation_role || 'other',
        avatarKey: member.avatar_key,
        handle: member.handle,
      };

      if (authUserId) {
        const { error: updErr } = await supabase.auth.admin.updateUserById(authUserId, {
          password: nextPassword,
          email_confirm: true,
          user_metadata: memberMetadata,
        });
        if (updErr) throw updErr;
      } else {
        const { data: created, error: createErr } = await supabase.auth.admin.createUser({
          email: authEmail,
          password: nextPassword,
          email_confirm: true,
          user_metadata: memberMetadata,
        });
        if (createErr || !created.user) throw createErr || new Error('Failed to create login');
        authUserId = created.user.id;
      }

      await supabase
        .from('family_members')
        .update({ login_id: loginId, auth_user_id: authUserId })
        .eq('id', id);

      return res.json({
        ok: true,
        credentials: {
          memberId: member.id,
          name: member.name,
          loginId,
          password: nextPassword,
        },
      });
    } catch (err) {
      console.error('Reset member credentials error:', err);
      return res.status(500).json({ error: 'Failed to update member credentials.' });
    }
  });

  app.patch('/api/members/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { id } = req.params;
    const { availability, availabilityLabel, weeklyHours, isRestDay, occupationRole, availableSlots } =
      req.body ?? {};
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid member id.' });

    const db = getDbForRequest(res);
    try {
      let { data: existing, error: fetchErr } = await db
        .from('family_members')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!existing && (id === authUser.id || id === authUser.memberId)) {
        const { data: byAuthUser } = await db
          .from('family_members')
          .select('*')
          .eq('auth_user_id', authUser.id)
          .maybeSingle();
        existing = byAuthUser;

        if (!existing && authUser.role === 'mother') {
          await ensureFamilyMemberForAuthUser(db, authUser);
          const { data: createdOwn } = await db
            .from('family_members')
            .select('*')
            .eq('auth_user_id', authUser.id)
            .maybeSingle();
          existing = createdOwn;
        }
      }

      if (fetchErr || !existing) {
        return res.status(404).json({ error: 'Family member not found.' });
      }
      if (authUser.role !== 'admin' && existing.household_id !== authUser.householdId) {
        return res.status(403).json({ error: 'Access denied.' });
      }
      if (
        authUser.role === 'member' &&
        existing.id !== authUser.memberId &&
        existing.auth_user_id !== authUser.id
      ) {
        return res.status(403).json({ error: 'Members can only update their own status and schedule.' });
      }

      const updates: Record<string, unknown> = {};
      if (availability !== undefined) {
        if (!ALLOWED_AVAILABILITY.has(availability)) {
          return res.status(400).json({ error: 'Invalid availability status.' });
        }
        updates.availability = availability;
      }
      if (typeof availabilityLabel === 'string') {
        updates.availability_label = availabilityLabel.slice(0, 80);
      }
      if (typeof weeklyHours === 'number' && Number.isFinite(weeklyHours) && weeklyHours >= 0) {
        updates.weekly_hours = Number(weeklyHours.toFixed(1));
      }
      if (typeof isRestDay === 'boolean') {
        updates.is_rest_day = isRestDay;
      }
      if (typeof occupationRole === 'string' && occupationRole.trim()) {
        updates.occupation_role = occupationRole.trim().slice(0, 60);
      }
      if (availableSlots !== undefined) {
        const cleanSlots = sanitizeTimeSlots(availableSlots);
        if (!cleanSlots) {
          return res.status(400).json({ error: 'Invalid available time slots.' });
        }
        updates.available_slots = cleanSlots;
      }

      const { error } = await db.from('family_members').update(updates).eq('id', existing.id);
      if (error) throw error;

      if (availability !== undefined && availability !== existing.availability) {
        await recordFamilyHistory(db, {
          householdId: existing.household_id || authUser.householdId,
          actorId: existing.id,
          actorName: existing.name,
          actionType: 'availability_updated',
          summary: `${existing.name} updated status to ${availabilityLabel || availability}`,
          targetTitle: existing.name,
        });
      }

      return res.json({ ok: true });
    } catch (err) {
      console.error('Update member error:', err);
      return res.status(500).json({ error: 'Failed to update member.' });
    }
  });

  app.delete('/api/members/:id', requireRoles('admin', 'mother'), async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid member id.' });

    const db = getDbForRequest(res);
    try {
      const { data: existing } = await db
        .from('family_members')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!existing) return res.status(404).json({ error: 'Member not found.' });
      if (authUser.role !== 'admin' && existing.household_id !== authUser.householdId) {
        return res.status(403).json({ error: 'Access denied.' });
      }
      if (existing.system_role === 'mother' || existing.id === authUser.id) {
        return res.status(400).json({ error: 'Cannot delete the primary Mother account.' });
      }

      if (existing.auth_user_id && hasServiceRoleKey) {
        await supabase.auth.admin.deleteUser(existing.auth_user_id).catch(() => {});
      }

      const { error } = await db.from('family_members').delete().eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Delete member error:', err);
      return res.status(500).json({ error: 'Failed to remove member.' });
    }
  });

  // Forum Posts & Comments (Mother & Admin only — enforced via app.use('/api/posts', requireRoles))
  app.get('/api/posts', async (_req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    try {
      const posts = await loadForumPostsWithComments(db, authUser.id);
      return res.json({ posts });
    } catch (err) {
      console.error('Fetch forum posts error:', err);
      const { message } = extractErrorDetails(err);
      return res.status(500).json({
        error: message ? `Failed to load forum posts: ${message}` : 'Failed to load forum posts.',
      });
    }
  });

  app.post('/api/posts', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const { id, authorId, authorName, authorHandle, avatarKey, isAnonymous, category, title, body, image, tags, poll } =
      req.body ?? {};

    if (
      !isValidId(id) ||
      typeof title !== 'string' ||
      !title.trim() ||
      title.length > 200 ||
      typeof body !== 'string' ||
      !body.trim() ||
      body.length > 4000 ||
      !ALLOWED_FORUM_CATEGORIES.has(category)
    ) {
      return res.status(400).json({ error: 'Invalid post payload.' });
    }

    const sanitizedTags = Array.isArray(tags)
      ? tags
          .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
          .map((t) => (t.trim().startsWith('#') ? t.trim() : `#${t.trim()}`).slice(0, 40))
          .slice(0, 8)
      : [];

    let sanitizedPoll: {
      totalVotes: number;
      votesByUser: Record<string, string>;
      options: { id: string; label: string; votes: number }[];
    } | null = null;
    if (poll && typeof poll === 'object' && Array.isArray((poll as { options?: unknown }).options)) {
      const cleanOpts = (poll as { options: unknown[] }).options
        .slice(0, 6)
        .map((o, idx) => {
          const item = (o && typeof o === 'object' ? o : {}) as { id?: unknown; label?: unknown };
          const label = typeof item.label === 'string' ? item.label.trim().slice(0, 120) : '';
          const optId =
            typeof item.id === 'string' && item.id.trim()
              ? item.id.trim().slice(0, 60)
              : `opt-${Date.now()}-${idx}`;
          return label ? { id: optId, label, votes: 0 } : null;
        })
        .filter((x): x is { id: string; label: string; votes: number } => Boolean(x));

      if (cleanOpts.length >= 2) {
        sanitizedPoll = {
          totalVotes: 0,
          votesByUser: {},
          options: cleanOpts,
        };
      }
    }

    try {
      const resolvedMemberId = await resolveMemberIdForAuthUser(db, authUser);
      const effectiveAuthorId =
        isValidId(authorId) && authorId !== 'anon' ? authorId : resolvedMemberId;
      const safeImage = sanitizeImageUrl(image);
      const insertPayload = {
        id,
        author_id: effectiveAuthorId,
        author_name:
          typeof authorName === 'string' && authorName.trim()
            ? authorName.trim().slice(0, 100)
            : authUser.name.slice(0, 100),
        author_handle:
          typeof authorHandle === 'string' && authorHandle.trim()
            ? authorHandle.trim().slice(0, 100)
            : (authUser.handle || '@mother').slice(0, 100),
        avatar_key: ALLOWED_AVATAR_KEYS.has(avatarKey) ? avatarKey : authUser.avatarKey,
        is_anonymous: Boolean(isAnonymous),
        time_label: 'ယခုလေးတင်',
        minutes_ago: 0,
        category,
        category_label: CATEGORY_LABELS[category],
        title: title.trim(),
        body: body.trim(),
        image: safeImage,
        image_alt: safeImage ? title.trim() : null,
        tags: sanitizedTags,
        likes: 0,
        liked_by_me: false,
        saved_by_me: false,
        poll: sanitizedPoll,
      };

      const { data: insertedRow, error } = await db
        .from('forum_posts')
        .insert(insertPayload)
        .select('created_at')
        .limit(1);
      if (error) {
        const { error: plainInsertErr } = await db.from('forum_posts').insert(insertPayload);
        if (plainInsertErr) throw plainInsertErr;
        return res.status(201).json({
          ok: true,
          authorId: effectiveAuthorId,
          createdAt: new Date().toISOString(),
        });
      }
      const createdAt =
        Array.isArray(insertedRow) && insertedRow[0]?.created_at
          ? insertedRow[0].created_at
          : new Date().toISOString();
      return res.status(201).json({
        ok: true,
        authorId: effectiveAuthorId,
        createdAt,
      });
    } catch (err) {
      console.error('Create post error:', err);
      const { message } = extractErrorDetails(err);
      return res.status(500).json({
        error: message ? `Failed to save post: ${message}` : 'Failed to save post.',
      });
    }
  });

  app.patch('/api/posts/:id/like', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const { id } = req.params;
    const { likes, likedByMe } = req.body ?? {};
    if (!isValidId(id) || typeof likes !== 'number' || typeof likedByMe !== 'boolean') {
      return res.status(400).json({ error: 'Invalid like payload.' });
    }
    try {
      const { data: existing } = await db
        .from('forum_posts')
        .select('id, likes, liked_by')
        .eq('id', id)
        .maybeSingle();

      if (existing && Array.isArray(existing.liked_by)) {
        const nextSet = new Set<string>(existing.liked_by as string[]);
        if (likedByMe) nextSet.add(authUser.id);
        else nextSet.delete(authUser.id);
        const nextList = [...nextSet];
        const { error } = await db
          .from('forum_posts')
          .update({ likes: nextList.length, liked_by: nextList })
          .eq('id', id);
        if (!error) return res.json({ ok: true });
      }

      const { error } = await db
        .from('forum_posts')
        .update({ likes: Math.max(0, Math.floor(likes)), liked_by_me: likedByMe })
        .eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Like post error:', err);
      return res.status(500).json({ error: 'Failed to update reaction.' });
    }
  });

  app.patch('/api/posts/:id/save', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const { id } = req.params;
    const { savedByMe } = req.body ?? {};
    if (!isValidId(id) || typeof savedByMe !== 'boolean') {
      return res.status(400).json({ error: 'Invalid save payload.' });
    }
    try {
      const { data: existing } = await db
        .from('forum_posts')
        .select('id, saved_by')
        .eq('id', id)
        .maybeSingle();

      if (existing && Array.isArray(existing.saved_by)) {
        const nextSet = new Set<string>(existing.saved_by as string[]);
        if (savedByMe) nextSet.add(authUser.id);
        else nextSet.delete(authUser.id);
        const { error } = await db
          .from('forum_posts')
          .update({ saved_by: [...nextSet] })
          .eq('id', id);
        if (!error) return res.json({ ok: true });
      }

      const { error } = await db
        .from('forum_posts')
        .update({ saved_by_me: savedByMe })
        .eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Save post error:', err);
      return res.status(500).json({ error: 'Failed to update saved state.' });
    }
  });

  app.patch('/api/posts/:id/poll', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const { id } = req.params;
    const { optionId, poll: fallbackPoll } = req.body ?? {};
    const targetOptionId =
      typeof optionId === 'string' && optionId.trim()
        ? optionId.trim()
        : typeof fallbackPoll?.votedOptionId === 'string'
        ? fallbackPoll.votedOptionId.trim()
        : '';

    if (!isValidId(id) || !targetOptionId) {
      return res.status(400).json({ error: 'Invalid poll option.' });
    }

    try {
      const { data: existing, error: fetchErr } = await db
        .from('forum_posts')
        .select('id, poll')
        .eq('id', id)
        .maybeSingle();

      if (fetchErr) throw fetchErr;
      if (!existing || !existing.poll || !Array.isArray(existing.poll.options)) {
        return res.status(404).json({ error: 'Poll not found on this post.' });
      }

      const rawPoll = existing.poll as {
        options: { id?: unknown; label?: unknown; votes?: unknown }[];
        votesByUser?: Record<string, string>;
      };
      const votesByUser: Record<string, string> =
        rawPoll.votesByUser && typeof rawPoll.votesByUser === 'object' && !Array.isArray(rawPoll.votesByUser)
          ? { ...rawPoll.votesByUser }
          : {};

      const options = rawPoll.options.map((o, idx) => ({
        id: typeof o?.id === 'string' && o.id.trim() ? o.id.trim() : `opt-${idx + 1}`,
        label: typeof o?.label === 'string' ? o.label : String(o?.label ?? ''),
        votes: Math.max(0, Math.floor(Number(o?.votes) || 0)),
      }));

      if (!options.some((o) => o.id === targetOptionId)) {
        return res.status(400).json({ error: 'Selected poll option does not exist.' });
      }

      const prevOptionId = votesByUser[authUser.id];
      if (prevOptionId === targetOptionId) {
        return res.json({
          ok: true,
          poll: normalizePollForClient({ options, votesByUser }, authUser.id),
        });
      }

      const updatedOptions = options.map((o) => {
        if (o.id === targetOptionId) return { ...o, votes: o.votes + 1 };
        if (prevOptionId && o.id === prevOptionId) return { ...o, votes: Math.max(0, o.votes - 1) };
        return o;
      });
      votesByUser[authUser.id] = targetOptionId;
      const totalVotes = updatedOptions.reduce((sum, o) => sum + o.votes, 0);

      const storedPoll = {
        options: updatedOptions,
        totalVotes,
        votesByUser,
      };

      const { error: updateErr } = await db
        .from('forum_posts')
        .update({ poll: storedPoll })
        .eq('id', id);
      if (updateErr) throw updateErr;

      return res.json({
        ok: true,
        poll: normalizePollForClient(storedPoll, authUser.id),
      });
    } catch (err) {
      console.error('Vote poll error:', err);
      const { message } = extractErrorDetails(err);
      return res.status(500).json({ error: message ? `Failed to record vote: ${message}` : 'Failed to record vote.' });
    }
  });

  app.post('/api/posts/:id/comments', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const { id: postId } = req.params;
    const { id, authorId, authorName, avatarKey, text } = req.body ?? {};
    if (
      !isValidId(postId) ||
      !isValidId(id) ||
      typeof text !== 'string' ||
      !text.trim() ||
      text.length > 1500
    ) {
      return res.status(400).json({ error: 'Invalid comment payload.' });
    }
    try {
      const effectiveAuthorId =
        isValidId(authorId) && authorId !== 'anon'
          ? authorId
          : await resolveMemberIdForAuthUser(db, authUser);
      const commentPayload = {
        id,
        post_id: postId,
        author_id: effectiveAuthorId,
        author_name:
          typeof authorName === 'string' && authorName.trim()
            ? authorName.trim().slice(0, 100)
            : authUser.name.slice(0, 100),
        avatar_key: ALLOWED_AVATAR_KEYS.has(avatarKey) ? avatarKey : authUser.avatarKey,
        time_label: 'ယခုလေးတင်',
        text: text.trim(),
      };
      const { data: insertedComment, error } = await db
        .from('forum_comments')
        .insert(commentPayload)
        .select('created_at')
        .limit(1);
      if (error) {
        const { error: plainErr } = await db.from('forum_comments').insert(commentPayload);
        if (plainErr) throw plainErr;
        return res.status(201).json({
          ok: true,
          createdAt: new Date().toISOString(),
        });
      }
      return res.status(201).json({
        ok: true,
        createdAt:
          Array.isArray(insertedComment) && insertedComment[0]?.created_at
            ? insertedComment[0].created_at
            : new Date().toISOString(),
      });
    } catch (err) {
      console.error('Create comment error:', err);
      return res.status(500).json({ error: 'Failed to add comment.' });
    }
  });

  app.patch('/api/posts/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const { id } = req.params;
    const { category, title, body, image, tags, isAnonymous } = req.body ?? {};
    if (
      !isValidId(id) ||
      typeof title !== 'string' ||
      !title.trim() ||
      title.length > 200 ||
      typeof body !== 'string' ||
      !body.trim() ||
      body.length > 4000 ||
      !ALLOWED_FORUM_CATEGORIES.has(category)
    ) {
      return res.status(400).json({ error: 'Invalid post update payload.' });
    }

    try {
      const { data: existing } = await db
        .from('forum_posts')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!existing) return res.status(404).json({ error: 'Post not found.' });

      const callerMemberId = await resolveMemberIdForAuthUser(db, authUser);
      if (
        authUser.role !== 'admin' &&
        existing.author_id !== authUser.id &&
        existing.author_id !== authUser.memberId &&
        existing.author_id !== callerMemberId
      ) {
        return res.status(403).json({ error: 'You can only edit your own posts.' });
      }

      const sanitizedTags = Array.isArray(tags)
        ? tags
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .map((t) => (t.trim().startsWith('#') ? t.trim() : `#${t.trim()}`).slice(0, 40))
            .slice(0, 8)
        : [];

      const safeImage = image ? sanitizeImageUrl(image) : null;
      const updateFields: Record<string, unknown> = {
        category,
        category_label: CATEGORY_LABELS[category],
        title: title.trim(),
        body: body.trim(),
        tags: sanitizedTags,
        image: safeImage,
        image_alt: safeImage ? title.trim() : null,
      };

      if (typeof isAnonymous === 'boolean') {
        updateFields.is_anonymous = isAnonymous;
        if (isAnonymous) {
          updateFields.author_name = 'အမည်မဖော်လိုသူ';
          updateFields.author_handle = 'Anonymous';
          updateFields.avatar_key = 'anon';
        } else {
          updateFields.author_name = authUser.name.slice(0, 100);
          updateFields.author_handle = (authUser.handle || '@member').slice(0, 100);
          updateFields.avatar_key = ALLOWED_AVATAR_KEYS.has(authUser.avatarKey)
            ? authUser.avatarKey
            : 'thiri';
        }
      }

      const { error } = await db.from('forum_posts').update(updateFields).eq('id', id);
      if (error) throw error;

      return res.json({
        ok: true,
        categoryLabel: CATEGORY_LABELS[category],
      });
    } catch (err) {
      console.error('Update post error:', err);
      const { message } = extractErrorDetails(err);
      return res.status(500).json({
        error: message ? `Failed to update post: ${message}` : 'Failed to update post.',
      });
    }
  });

  app.delete('/api/posts/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid post id.' });
    try {
      const { data: existing } = await db
        .from('forum_posts')
        .select('id, author_id')
        .eq('id', id)
        .maybeSingle();

      if (!existing) return res.status(404).json({ error: 'Post not found.' });
      const callerMemberId = await resolveMemberIdForAuthUser(db, authUser);
      if (
        authUser.role !== 'admin' &&
        existing.author_id !== authUser.id &&
        existing.author_id !== authUser.memberId &&
        existing.author_id !== callerMemberId
      ) {
        return res.status(403).json({ error: 'You can only delete your own posts.' });
      }

      const deleteClient = authUser.role === 'admin' && hasServiceRoleKey ? supabase : db;
      const { error } = await deleteClient.from('forum_posts').delete().eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Delete post error:', err);
      return res.status(500).json({ error: 'Failed to delete post.' });
    }
  });

  // User Report Forum Post (Violate / Harmful / Other)
  app.post('/api/posts/:id/report', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const { id: postId } = req.params;
    const { reason, details = '' } = req.body ?? {};

    if (!isValidId(postId) || !ALLOWED_REPORT_REASONS.has(reason)) {
      return res.status(400).json({ error: 'Please select a valid report reason (violate, harmful, or other).' });
    }
    const cleanDetails = typeof details === 'string' ? details.trim().slice(0, 500) : '';

    try {
      const { data: postRow, error: postErr } = await db
        .from('forum_posts')
        .select('id, title')
        .eq('id', postId)
        .maybeSingle();
      if (postErr) throw postErr;
      if (!postRow) return res.status(404).json({ error: 'Post not found.' });

      const reporterId = await resolveMemberIdForAuthUser(db, authUser);
      const reporterName = authUser.name.slice(0, 100);
      const reportId = `report-${Date.now()}-${randomInt(100, 999)}`;

      const { data: existingReport, error: checkErr } = await db
        .from('post_reports')
        .select('*')
        .eq('post_id', postId)
        .eq('reporter_id', reporterId)
        .eq('status', 'open')
        .maybeSingle();

      if (!checkErr) {
        if (existingReport) {
          const { data: updated, error: updErr } = await db
            .from('post_reports')
            .update({ reason, details: cleanDetails })
            .eq('id', existingReport.id)
            .select('*')
            .limit(1);
          if (updErr) throw updErr;
          const dto =
            Array.isArray(updated) && updated[0]
              ? mapPostReportRow(updated[0])
              : mapPostReportRow({ ...existingReport, reason, details: cleanDetails });
          return res.json({ ok: true, report: dto });
        }

        const insertPayload = {
          id: reportId,
          post_id: postId,
          reporter_id: reporterId,
          reporter_name: reporterName,
          reason,
          details: cleanDetails,
          status: 'open',
        };
        const { data: inserted, error: insErr } = await db
          .from('post_reports')
          .insert(insertPayload)
          .select('*')
          .limit(1);
        if (insErr) throw insErr;
        const dto =
          Array.isArray(inserted) && inserted[0]
            ? mapPostReportRow(inserted[0])
            : mapPostReportRow({ ...insertPayload, created_at: new Date().toISOString() });
        return res.status(201).json({ ok: true, report: dto });
      }

      if (!isPostReportsTableMissingError(checkErr)) {
        throw checkErr;
      }

      // Fallback storage in forum_comments if post_reports table has not been migrated yet
      const encodedText = `__RPT__|${reason}|open|${cleanDetails}`.slice(0, 1500);
      const fbRow = {
        id: reportId,
        post_id: postId,
        author_id: reporterId,
        author_name: reporterName,
        avatar_key: authUser.avatarKey,
        time_label: 'ယခုလေးတင်',
        text: encodedText,
      };
      const { data: fbCreated, error: fbErr } = await db
        .from('forum_comments')
        .insert(fbRow)
        .select('*')
        .limit(1);
      if (fbErr) throw fbErr;
      const dto =
        Array.isArray(fbCreated) && fbCreated[0]
          ? mapFallbackCommentToReport(fbCreated[0])
          : mapFallbackCommentToReport({ ...fbRow, created_at: new Date().toISOString() });
      return res.status(201).json({ ok: true, report: dto });
    } catch (err) {
      console.error('Report post error:', err);
      return res.status(500).json({ error: 'Failed to submit report.' });
    }
  });

  // Household Tasks (Create: Mother & Admin; Update own tasks: All Family Roles)
  app.post('/api/tasks', requireRoles('admin', 'mother'), async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { id, title, category, priority, status, timeLabel, durationMinutes, assigneeId, dayOfWeek } =
      req.body ?? {};
    if (
      !isValidId(id) ||
      typeof title !== 'string' ||
      !title.trim() ||
      title.length > 200 ||
      !ALLOWED_TASK_CATEGORIES.has(category) ||
      !ALLOWED_TASK_PRIORITIES.has(priority) ||
      !ALLOWED_TASK_STATUSES.has(status) ||
      !isValidId(assigneeId)
    ) {
      return res.status(400).json({ error: 'Invalid task payload.' });
    }
    const db = getDbForRequest(res);
    try {
      const { data: assigneeRow } = await db
        .from('family_members')
        .select('name, household_id')
        .eq('id', assigneeId)
        .maybeSingle();

      if (!assigneeRow || assigneeRow.household_id !== authUser.householdId) {
        return res.status(403).json({ error: 'Tasks can only be assigned to members of your own family.' });
      }
      if (authUser.role === 'member') {
        const callerMemberId = await resolveMemberIdForAuthUser(db, authUser);
        if (assigneeId !== callerMemberId) {
          return res.status(403).json({ error: 'Family members can only add tasks assigned to themselves.' });
        }
      }

      const { error } = await db.from('household_tasks').insert({
        id,
        household_id: authUser.householdId,
        title: title.trim(),
        category,
        priority,
        status,
        time_label: typeof timeLabel === 'string' ? timeLabel.slice(0, 160) : 'ဒီနေ့',
        duration_minutes: Math.max(5, Math.min(300, Number(durationMinutes) || 20)),
        assignee_id: assigneeId,
        day_of_week: ALLOWED_DAYS.has(dayOfWeek) ? dayOfWeek : 'Mon',
        is_overdue: false,
      });
      if (error) throw error;

      await recordFamilyHistory(db, {
        householdId: authUser.householdId,
        actorId: authUser.memberId || authUser.id,
        actorName: authUser.name,
        actionType: 'task_created',
        summary: `${authUser.name} assigned "${title.trim()}" to ${assigneeRow.name || 'family member'}`,
        targetTitle: title.trim(),
      });

      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create task error:', err);
      return res.status(500).json({ error: 'Failed to create task.' });
    }
  });

  app.patch('/api/tasks/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { id } = req.params;
    const {
      status,
      title,
      category,
      priority,
      timeLabel,
      durationMinutes,
      assigneeId,
      dayOfWeek,
    } = req.body ?? {};
    if (!isValidId(id)) {
      return res.status(400).json({ error: 'Invalid task id.' });
    }

    const hasDetailEdits =
      title !== undefined ||
      category !== undefined ||
      priority !== undefined ||
      timeLabel !== undefined ||
      durationMinutes !== undefined ||
      assigneeId !== undefined ||
      dayOfWeek !== undefined;

    if (!hasDetailEdits && !ALLOWED_TASK_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Invalid task update payload.' });
    }
    if (status !== undefined && !ALLOWED_TASK_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Invalid task status.' });
    }
    if (
      hasDetailEdits &&
      authUser.role !== 'mother' &&
      authUser.role !== 'admin'
    ) {
      return res
        .status(403)
        .json({ error: 'Only Mother can edit task details, schedule, or assignee.' });
    }

    const db = getDbForRequest(res);
    try {
      const { data: existing } = await db
        .from('household_tasks')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!existing) return res.status(404).json({ error: 'Task not found.' });
      if (existing.household_id !== authUser.householdId) {
        return res.status(403).json({ error: 'Access denied.' });
      }

      if (status !== undefined && status !== existing.status) {
        const callerMemberId = await resolveMemberIdForAuthUser(db, authUser);
        if (existing.assignee_id !== callerMemberId) {
          return res.status(403).json({ error: 'You can only update tasks assigned to you.' });
        }
      }

      const updateFields: Record<string, unknown> = {};
      let nextAssigneeName: string | null = null;

      if (title !== undefined) {
        if (typeof title !== 'string' || !title.trim() || title.trim().length > 200) {
          return res.status(400).json({ error: 'Invalid task title.' });
        }
        updateFields.title = title.trim();
      }
      if (category !== undefined) {
        if (!ALLOWED_TASK_CATEGORIES.has(category)) {
          return res.status(400).json({ error: 'Invalid task category.' });
        }
        updateFields.category = category;
      }
      if (priority !== undefined) {
        if (!ALLOWED_TASK_PRIORITIES.has(priority)) {
          return res.status(400).json({ error: 'Invalid task priority.' });
        }
        updateFields.priority = priority;
      }
      if (timeLabel !== undefined) {
        updateFields.time_label =
          typeof timeLabel === 'string' && timeLabel.trim()
            ? timeLabel.trim().slice(0, 160)
            : existing.time_label;
      }
      if (durationMinutes !== undefined) {
        updateFields.duration_minutes = Math.max(
          5,
          Math.min(300, Number(durationMinutes) || existing.duration_minutes || 20)
        );
      }
      if (dayOfWeek !== undefined) {
        if (!ALLOWED_DAYS.has(dayOfWeek)) {
          return res.status(400).json({ error: 'Invalid schedule day.' });
        }
        updateFields.day_of_week = dayOfWeek;
      }
      if (assigneeId !== undefined && assigneeId !== existing.assignee_id) {
        const { data: assigneeRow } = await db
          .from('family_members')
          .select('name, household_id')
          .eq('id', assigneeId)
          .maybeSingle();

        if (!assigneeRow || assigneeRow.household_id !== authUser.householdId) {
          return res
            .status(403)
            .json({ error: 'Tasks can only be assigned to members of your own family.' });
        }
        updateFields.assignee_id = assigneeId;
        nextAssigneeName = assigneeRow.name || 'family member';
      }

      if (status !== undefined && status !== existing.status) {
        updateFields.status = status;
        if (status === 'completed') {
          updateFields.is_overdue = false;
          updateFields.completed_by_id = authUser.memberId || authUser.id;
          updateFields.completed_by_name = authUser.name;
          updateFields.completed_at = new Date().toISOString();
        } else if (status === 'pending') {
          updateFields.completed_by_id = null;
          updateFields.completed_by_name = null;
          updateFields.completed_at = null;
        }
      }

      if (Object.keys(updateFields).length > 0) {
        const { error } = await db.from('household_tasks').update(updateFields).eq('id', id);
        if (error) throw error;
      }

      const finalTitle = String(updateFields.title ?? existing.title);

      if (status !== undefined && status !== existing.status) {
        const actionType =
          status === 'completed'
            ? 'task_completed'
            : status === 'in-progress'
            ? 'task_started'
            : 'task_reopened';
        const verb =
          status === 'completed' ? 'completed' : status === 'in-progress' ? 'started' : 'reopened';

        await recordFamilyHistory(db, {
          householdId: existing.household_id || authUser.householdId,
          actorId: authUser.memberId || authUser.id,
          actorName: authUser.name,
          actionType,
          summary: `${authUser.name} ${verb} "${finalTitle}"`,
          targetTitle: finalTitle,
        });
      }

      if (hasDetailEdits) {
        const historySummary = nextAssigneeName
          ? `${authUser.name} updated & reassigned "${finalTitle}" to ${nextAssigneeName}`
          : `${authUser.name} updated schedule/details for "${finalTitle}"`;
        await recordFamilyHistory(db, {
          householdId: existing.household_id || authUser.householdId,
          actorId: authUser.memberId || authUser.id,
          actorName: authUser.name,
          actionType: 'task_created',
          summary: historySummary,
          targetTitle: finalTitle,
        });
      }

      return res.json({ ok: true });
    } catch (err) {
      console.error('Update task error:', err);
      return res.status(500).json({ error: 'Failed to update task.' });
    }
  });

  app.delete('/api/tasks/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid task id.' });
    const db = getDbForRequest(res);
    try {
      const { data: existing } = await db
        .from('household_tasks')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!existing) return res.status(404).json({ error: 'Task not found.' });
      if (existing.household_id !== authUser.householdId) {
        return res.status(403).json({ error: 'Access denied.' });
      }
      if (authUser.role === 'member') {
        const callerMemberId = await resolveMemberIdForAuthUser(db, authUser);
        if (existing.assignee_id !== callerMemberId) {
          return res.status(403).json({ error: 'Family members can only delete tasks assigned to them.' });
        }
      }

      const { error } = await db.from('household_tasks').delete().eq('id', id);
      if (error) throw error;

      await recordFamilyHistory(db, {
        householdId: existing.household_id || authUser.householdId,
        actorId: authUser.memberId || authUser.id,
        actorName: authUser.name,
        actionType: 'task_deleted',
        summary: `${authUser.name} removed task "${existing.title}"`,
        targetTitle: existing.title,
      });

      return res.json({ ok: true });
    } catch (err) {
      console.error('Delete task error:', err);
      return res.status(500).json({ error: 'Failed to delete task.' });
    }
  });

  // Family History Feed (Strictly scoped to caller's household)
  app.get('/api/history', async (_req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    try {
      const { data, error } = await db
        .from('family_history')
        .select('*')
        .eq('household_id', authUser.householdId)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return res.json({
        history: (data ?? []).map((h: any) => ({
          id: h.id,
          householdId: h.household_id ?? undefined,
          actorId: h.actor_id,
          actorName: h.actor_name,
          actionType: h.action_type,
          summary: h.summary,
          targetTitle: h.target_title ?? undefined,
          createdAt: h.created_at,
        })),
      });
    } catch (err) {
      console.error('History fetch error:', err);
      return res.status(500).json({ error: 'Failed to load family history.' });
    }
  });

  // Finance (Mother & Admin only — enforced via app.use('/api/finance', requireRoles))
  app.post('/api/finance', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { id, title, category, type, amountMmk, entryDate, dateLabel, note, image } = req.body ?? {};
    if (
      !isValidId(id) ||
      typeof title !== 'string' ||
      !title.trim() ||
      title.length > 200 ||
      !ALLOWED_FINANCE_CATEGORIES.has(category) ||
      (type !== 'expense' && type !== 'income') ||
      typeof amountMmk !== 'number' ||
      !Number.isFinite(amountMmk) ||
      amountMmk <= 0
    ) {
      return res.status(400).json({ error: 'Invalid finance entry payload.' });
    }

    const cleanDate = isValidDateString(entryDate)
      ? entryDate.trim()
      : new Date().toISOString().slice(0, 10);
    const cleanNote = typeof note === 'string' ? note.trim().slice(0, 1000) : '';
    const safeImage = image ? sanitizeFinanceImage(image) : null;
    if (image && !safeImage) {
      return res.status(400).json({
        error: 'Image must be a PNG/JPEG/WEBP file under 1.5MB or an https:// URL.',
      });
    }

    const db = getDbForRequest(res);
    try {
      const { error } = await db.from('finance_entries').insert({
        id,
        household_id: authUser.householdId,
        title: title.trim(),
        category,
        type,
        amount_mmk: Math.round(amountMmk),
        entry_date: cleanDate,
        date_label: typeof dateLabel === 'string' ? dateLabel.slice(0, 40) : cleanDate,
        note: cleanNote,
        image: safeImage,
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create finance entry error:', err);
      return res.status(500).json({ error: 'Failed to save finance entry.' });
    }
  });

  app.patch('/api/finance/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid entry id.' });

    const { title, category, type, amountMmk, entryDate, dateLabel, note, image } = req.body ?? {};
    if (
      typeof title !== 'string' ||
      !title.trim() ||
      title.length > 200 ||
      !ALLOWED_FINANCE_CATEGORIES.has(category) ||
      (type !== 'expense' && type !== 'income') ||
      typeof amountMmk !== 'number' ||
      !Number.isFinite(amountMmk) ||
      amountMmk <= 0
    ) {
      return res.status(400).json({ error: 'Invalid finance entry payload.' });
    }

    const cleanDate = isValidDateString(entryDate)
      ? entryDate.trim()
      : new Date().toISOString().slice(0, 10);
    const cleanNote = typeof note === 'string' ? note.trim().slice(0, 1000) : '';

    let safeImage: string | null = null;
    if (typeof image === 'string' && image.trim()) {
      safeImage = sanitizeFinanceImage(image);
      if (!safeImage) {
        return res.status(400).json({
          error: 'Image must be a PNG/JPEG/WEBP file under 1.5MB or an https:// URL.',
        });
      }
    }

    const db = getDbForRequest(res);
    try {
      const { data: existing } = await db
        .from('finance_entries')
        .select('id, household_id')
        .eq('id', id)
        .maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Entry not found.' });
      if (authUser.role !== 'admin' && existing.household_id && existing.household_id !== authUser.householdId) {
        return res.status(403).json({ error: 'Access denied.' });
      }

      const { error } = await db
        .from('finance_entries')
        .update({
          title: title.trim(),
          category,
          type,
          amount_mmk: Math.round(amountMmk),
          entry_date: cleanDate,
          date_label: typeof dateLabel === 'string' ? dateLabel.slice(0, 40) : cleanDate,
          note: cleanNote,
          image: safeImage,
        })
        .eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Update finance entry error:', err);
      return res.status(500).json({ error: 'Failed to update finance entry.' });
    }
  });

  app.delete('/api/finance/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid entry id.' });
    const db = getDbForRequest(res);
    try {
      const { data: existing } = await db
        .from('finance_entries')
        .select('id, household_id')
        .eq('id', id)
        .maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Entry not found.' });
      if (authUser.role !== 'admin' && existing.household_id && existing.household_id !== authUser.householdId) {
        return res.status(403).json({ error: 'Access denied.' });
      }
      const { error } = await db.from('finance_entries').delete().eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Delete finance entry error:', err);
      return res.status(500).json({ error: 'Failed to delete entry.' });
    }
  });

  const handleSaveBudgetPlan = async (req: Request, res: Response) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const authToken = (res.locals.authToken as string | undefined) || '';
    const rawUserMetadata = (res.locals.rawUserMetadata as Record<string, unknown> | undefined) ?? {};
    const { monthlyBudgetMmk, priorities } = req.body ?? {};
    const cleanBudget = parseBudgetAmount(monthlyBudgetMmk);
    if (cleanBudget === null) {
      return res.status(400).json({ error: 'Please enter a valid monthly budget amount.' });
    }
    const cleanPriorities = sanitizePriorities(priorities);
    const nowIso = new Date().toISOString();
    const cleanPlan = {
      monthlyBudgetMmk: cleanBudget,
      priorities: cleanPriorities,
    };

    const persistToTable = async (client: SupabaseClient): Promise<{ ok: boolean; err?: unknown }> => {
      try {
        const { data: existingRows, error: fetchErr } = await client
          .from('finance_budgets')
          .select('household_id')
          .eq('household_id', authUser.householdId)
          .limit(1);
        if (fetchErr) return { ok: false, err: fetchErr };

        if (Array.isArray(existingRows) && existingRows.length > 0) {
          const { error: updateErr } = await client
            .from('finance_budgets')
            .update({
              monthly_budget_mmk: cleanBudget,
              priorities: cleanPriorities,
            })
            .eq('household_id', authUser.householdId);
          if (updateErr) return { ok: false, err: updateErr };
        } else {
          const { error: insertErr } = await client.from('finance_budgets').insert({
            household_id: authUser.householdId,
            monthly_budget_mmk: cleanBudget,
            priorities: cleanPriorities,
          });
          if (insertErr) return { ok: false, err: insertErr };
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, err };
      }
    };

    let dbResult = await persistToTable(supabase);
    const userClient = authToken ? createUserScopedSupabase(authToken) : null;
    if (!dbResult.ok && userClient) {
      const retryResult = await persistToTable(userClient);
      if (retryResult.ok) dbResult = retryResult;
    }

    // Persist to Supabase Auth user_metadata as both sync & fallback so missing table/RLS never breaks budget saving
    let metadataSaved = false;
    const metadataBudget = { ...cleanPlan, updatedAt: nowIso };
    try {
      if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
        const { error: adminMetaErr } = await supabase.auth.admin.updateUserById(authUser.id, {
          user_metadata: { ...rawUserMetadata, budgetPlan: metadataBudget },
        });
        metadataSaved = !adminMetaErr;
      } else if (userClient) {
        const { error: userMetaErr } = await userClient.auth.updateUser({
          data: { budgetPlan: metadataBudget },
        });
        metadataSaved = !userMetaErr;
      }
    } catch {
      metadataSaved = false;
    }

    if (dbResult.ok || metadataSaved) {
      return res.json({
        ok: true,
        budgetPlan: cleanPlan,
        storage: dbResult.ok ? 'table' : 'metadata',
      });
    }

    console.error('Save budget plan error:', dbResult.err);
    const { message } = extractErrorDetails(dbResult.err);
    return res.status(500).json({
      error: message
        ? `Failed to save monthly budget plan: ${message}`
        : 'Failed to save monthly budget plan.',
    });
  };

  app.put('/api/finance/budget', handleSaveBudgetPlan);
  app.post('/api/finance/budget', handleSaveBudgetPlan);

  // Notifications
  app.post('/api/notifications', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { id, title, body, targetView, timeLabel } = req.body ?? {};
    if (
      !isValidId(id) ||
      typeof title !== 'string' ||
      !title.trim() ||
      typeof body !== 'string' ||
      !body.trim() ||
      !ALLOWED_NOTIF_VIEWS.has(targetView)
    ) {
      return res.status(400).json({ error: 'Invalid notification payload.' });
    }
    const db = getDbForRequest(res);
    try {
      const { error } = await db.from('notifications').insert({
        id,
        household_id: authUser.householdId,
        title: title.trim().slice(0, 200),
        body: body.trim().slice(0, 1000),
        time_label: typeof timeLabel === 'string' ? timeLabel.slice(0, 40) : 'ယခုလေးတင်',
        read: false,
        target_view: targetView,
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create notification error:', err);
      return res.status(500).json({ error: 'Failed to create notification.' });
    }
  });

  app.patch('/api/notifications/read-all', async (_req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    try {
      const { error } = await db
        .from('notifications')
        .update({ read: true })
        .eq('household_id', authUser.householdId)
        .neq('read', true);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Mark all notifications error:', err);
      return res.status(500).json({ error: 'Failed to update notifications.' });
    }
  });

  app.patch('/api/notifications/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid notification id.' });
    const db = getDbForRequest(res);
    try {
      const { error } = await db
        .from('notifications')
        .update({ read: true })
        .eq('id', id)
        .eq('household_id', authUser.householdId);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Update notification error:', err);
      return res.status(500).json({ error: 'Failed to update notification.' });
    }
  });

  // Family Location Sharing (Current Pin & Live Location for Children / Family Members)
  app.get('/api/locations', async (_req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    try {
      const [membersRes, notifRes] = await Promise.all([
        db
          .from('family_members')
          .select('id, name, role_label, avatar_key')
          .eq('household_id', authUser.householdId),
        db
          .from('notifications')
          .select('*')
          .eq('household_id', authUser.householdId)
          .like('id', `${NOTIFICATION_LOCATION_PREFIX}%`)
          .order('created_at', { ascending: false }),
      ]);
      if (notifRes.error) throw notifRes.error;

      const membersById = new Map<string, any>();
      for (const m of !membersRes.error ? membersRes.data ?? [] : []) {
        if (m && typeof m.id === 'string') membersById.set(m.id, m);
      }

      const locations = (notifRes.data ?? [])
        .map((row: any) => parseLocationRow(row, membersById))
        .filter((item: any): item is NonNullable<typeof item> => Boolean(item))
        .sort((a: any, b: any) => {
          if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        });

      return res.json({ locations });
    } catch (err) {
      console.error('Fetch locations error:', err);
      return res.status(500).json({ error: 'Failed to load family locations.' });
    }
  });

  app.post('/api/locations', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const { lat, lng, accuracyMeters, isLive, durationMinutes, note, triggerAlert } = req.body ?? {};
    const numericLat = Number(lat);
    const numericLng = Number(lng);
    if (
      !Number.isFinite(numericLat) ||
      !Number.isFinite(numericLng) ||
      numericLat < -90 ||
      numericLat > 90 ||
      numericLng < -180 ||
      numericLng > 180
    ) {
      return res.status(400).json({ error: 'Valid GPS coordinates are required.' });
    }

    const db = getDbForRequest(res);
    try {
      const callerMemberId = (await resolveMemberIdForAuthUser(db, authUser)) || authUser.id;
      const { data: memberRow } = await db
        .from('family_members')
        .select('id, name, role_label, avatar_key')
        .eq('id', callerMemberId)
        .maybeSingle();

      const senderName = memberRow?.name ?? authUser.name;
      const locId = `${NOTIFICATION_LOCATION_PREFIX}${callerMemberId}`.slice(0, 96);
      const liveFlag = Boolean(isLive);
      const durationMin = liveFlag ? Math.max(5, Math.min(240, Number(durationMinutes) || 15)) : 0;
      const expiresAtMs = liveFlag ? Date.now() + durationMin * 60 * 1000 : undefined;
      const cleanAcc =
        typeof accuracyMeters === 'number' && Number.isFinite(accuracyMeters) && accuracyMeters >= 0
          ? Math.round(accuracyMeters)
          : undefined;
      const cleanNote = typeof note === 'string' ? note.trim().slice(0, 200) : '';

      const title = liveFlag
        ? `Live Location — ${senderName}`
        : `Current Location — ${senderName}`;
      const mapUrl = `https://www.google.com/maps?q=${numericLat.toFixed(6)},${numericLng.toFixed(6)}`;
      const accSuffix = cleanAcc !== undefined ? ` (±${cleanAcc}m)` : '';
      const firstLine = cleanNote
        ? `📍 ${cleanNote}${accSuffix}`
        : `📍 ${liveFlag ? 'Sharing live location' : 'Current location shared'}${accSuffix}`;
      const body = `${firstLine}\n${mapUrl}`.slice(0, 1000);
      const timeLabel = encodeLocationTimeLabel(liveFlag, expiresAtMs);
      const nowIso = new Date().toISOString();

      const { data: existingRow } = await db
        .from('notifications')
        .select('id, read')
        .eq('id', locId)
        .maybeSingle();

      if (existingRow) {
        const { error: updErr } = await db
          .from('notifications')
          .update({
            title: title.slice(0, 200),
            body,
            time_label: timeLabel,
            read: triggerAlert === false ? Boolean(existingRow.read) : false,
            target_view: 'household',
            created_at: nowIso,
          })
          .eq('id', locId);
        if (updErr) throw updErr;
      } else {
        const { error: insErr } = await db.from('notifications').insert({
          id: locId,
          household_id: authUser.householdId,
          title: title.slice(0, 200),
          body,
          time_label: timeLabel,
          read: false,
          target_view: 'household',
          created_at: nowIso,
        });
        if (insErr) throw insErr;
      }

      if (triggerAlert !== false) {
        await recordFamilyHistory(db, {
          householdId: authUser.householdId,
          actorId: callerMemberId,
          actorName: senderName,
          actionType: 'availability_updated',
          summary: liveFlag
            ? `${senderName} started sharing live location (${durationMin} min)${cleanNote ? `: ${cleanNote}` : ''}`
            : `${senderName} sent current location to parents${cleanNote ? `: ${cleanNote}` : ''}`,
          targetTitle: senderName,
        });
      }

      const membersById = new Map<string, any>();
      if (memberRow) membersById.set(callerMemberId, memberRow);

      const location = parseLocationRow(
        {
          id: locId,
          title,
          body,
          time_label: timeLabel,
          created_at: nowIso,
        },
        membersById
      );

      return res.status(201).json({ ok: true, location });
    } catch (err) {
      console.error('Share location error:', err);
      return res.status(500).json({ error: 'Failed to share location.' });
    }
  });

  app.delete('/api/locations/live', async (_req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    try {
      const callerMemberId = (await resolveMemberIdForAuthUser(db, authUser)) || authUser.id;
      const locId = `${NOTIFICATION_LOCATION_PREFIX}${callerMemberId}`.slice(0, 96);
      const { data: existingRow } = await db
        .from('notifications')
        .select('*')
        .eq('id', locId)
        .eq('household_id', authUser.householdId)
        .maybeSingle();

      if (!existingRow) {
        return res.json({ ok: true });
      }

      const stoppedTitle = String(existingRow.title || '').replace(
        /^Live Location/i,
        'Last Location'
      );
      const nowIso = new Date().toISOString();
      const { error } = await db
        .from('notifications')
        .update({
          title: stoppedTitle.slice(0, 200),
          time_label: 'STOPPED',
          created_at: nowIso,
        })
        .eq('id', locId);
      if (error) throw error;

      const location = parseLocationRow({
        ...existingRow,
        title: stoppedTitle,
        time_label: 'STOPPED',
        created_at: nowIso,
      });

      return res.json({ ok: true, location });
    } catch (err) {
      console.error('Stop live location error:', err);
      return res.status(500).json({ error: 'Failed to stop live location.' });
    }
  });

  // Gemini AI Chatbot Endpoint (Server-side GEMINI_API_KEY only)
  app.post('/api/assistant/chat', async (req, res) => {
    const authUser = res.locals.authUser as AuthUser;
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        fallback: true,
      });
    }

    const { message, language, history, clientContext } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message text is required.' });
    }

    const lang = language === 'en' ? 'en' : 'my';
    const userMessage = message.trim().slice(0, 1200);

    let liveMembersText = '';
    let liveTasksText = '';

    if (supabase) {
      try {
        const db = getDbForRequest(res);
        const [mRes, tRes] = await Promise.all([
          db
            .from('family_members')
            .select('name, role_label, availability, availability_label, is_rest_day, available_slots, weekly_hours')
            .eq('household_id', authUser.householdId),
          db
            .from('household_tasks')
            .select('title, category, priority, status, time_label, duration_minutes, day_of_week, assignee_id')
            .eq('household_id', authUser.householdId)
            .limit(40),
        ]);
        if (!mRes.error && Array.isArray(mRes.data) && mRes.data.length > 0) {
          liveMembersText = mRes.data
            .map((m: any) => {
              const slots = Array.isArray(m.available_slots)
                ? m.available_slots.map((s: any) => `${s.from}-${s.to}`).join(', ')
                : 'none';
              return `- ${m.name} (${m.role_label}): status=${
                m.is_rest_day ? 'Rest Day' : m.availability
              }, freeSlots=[${slots}], weeklyHours=${m.weekly_hours ?? 0}`;
            })
            .join('\n');
        }
        if (!tRes.error && Array.isArray(tRes.data) && tRes.data.length > 0) {
          liveTasksText = tRes.data
            .slice(0, 25)
            .map(
              (t: any) =>
                `- "${t.title}" (${t.category}, ${t.priority}, status=${t.status}, day=${t.day_of_week}, time=${t.time_label}, ${t.duration_minutes}m)`
            )
            .join('\n');
        }
      } catch {
        // Non-fatal: continue with clientContext if DB fetch fails
      }
    }

    const fallbackSummary =
      typeof clientContext === 'string' ? clientContext.trim().slice(0, 2000) : '';

    const systemInstruction = [
      `You are AMoe AI, a warm, helpful family & household assistant for the "AMoe-အမိုး" Myanmar family app.`,
      `User signed in: ${authUser.name} (role: ${authUser.role}).`,
      `Reply in ${
        lang === 'my'
          ? 'natural, polite Myanmar (Burmese) language. Keep formatting clean and easy to read on mobile.'
          : 'clear, friendly English. Keep responses concise and well-structured.'
      }`,
      `You help with household task planning, checking who is free to help, Myanmar cooking ideas, parenting tips, and monthly family budget planning.`,
      `Use the live family context below when answering household questions, and avoid making up family members or tasks that are not listed.`,
      liveMembersText ? `Family Members:\n${liveMembersText}` : '',
      liveTasksText ? `Household Tasks:\n${liveTasksText}` : '',
      fallbackSummary ? `Additional Context:\n${fallbackSummary}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const safeHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .filter(
            (item: any) =>
              item &&
              (item.sender === 'user' || item.sender === 'assistant') &&
              typeof item.text === 'string' &&
              item.text.trim()
          )
          .map((item: any) => ({
            role: item.sender === 'user' ? 'user' : 'model',
            parts: [{ text: item.text.trim().slice(0, 1200) }],
          }))
      : [];

    const contents = [
      ...safeHistory,
      { role: 'user', parts: [{ text: userMessage }] },
    ];

    const candidateModels = Array.from(
      new Set(
        [
          process.env.GEMINI_MODEL?.trim(),
          'gemini-3.5-flash-lite',
          'gemini-3.8-flash',
        ].filter((m): m is string => Boolean(m))
      )
    );

    const ai = new GoogleGenAI({ apiKey });
    let lastError: unknown = null;

    for (const modelName of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents,
          config: {
            systemInstruction,
            temperature: 0.65,
            maxOutputTokens: 700,
          },
        });
        const replyText = response.text?.trim();
        if (replyText) {
          return res.json({
            reply: replyText,
            model: modelName,
            source: 'gemini',
          });
        }
      } catch (err) {
        lastError = err;
      }
    }

    console.error('Gemini assistant error:', lastError);
    return res.status(502).json({
      error: 'Gemini assistant is temporarily unavailable.',
      fallback: true,
    });
  });

  // Admin Dashboard: All Users & All Forum Posts
  app.get('/api/admin/overview', async (_req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = hasServiceRoleKey ? supabase : getDbForRequest(res);

    try {
      const [membersRes, posts, marketItems, reports, authListRes] = await Promise.all([
        db.from('family_members').select('*').order('created_at', { ascending: false }),
        loadForumPostsWithComments(db, authUser.id),
        loadAllMarketItems(db),
        loadAllPostReports(db),
        hasServiceRoleKey
          ? supabase.auth.admin.listUsers({ page: 1, perPage: 1000 })
          : Promise.resolve({ data: { users: [] as User[] }, error: null }),
      ]);

      if (membersRes.error) {
        throw membersRes.error;
      }

      const authUsersById = new Map<string, User>();
      for (const au of authListRes.data?.users ?? []) {
        if (au?.id) authUsersById.set(au.id, au);
      }

      const seenAuthIds = new Set<string>();
      const users: AdminUserRecord[] = [];

      for (const m of membersRes.data ?? []) {
        const authMatch = m.auth_user_id ? authUsersById.get(m.auth_user_id) : undefined;
        if (m.auth_user_id) seenAuthIds.add(m.auth_user_id);

        const rawEmail = authMatch?.email?.trim() ?? '';
        const isSynthetic =
          rawEmail.endsWith(`@${PHONE_EMAIL_DOMAIN}`) ||
          rawEmail.endsWith(`@${MEMBER_EMAIL_DOMAIN}`);
        const meta = (authMatch?.user_metadata ?? {}) as Record<string, unknown>;
        const phone =
          typeof meta.phone === 'string' && meta.phone.trim()
            ? meta.phone.trim()
            : authMatch?.phone ?? undefined;
        const nrc =
          typeof meta.nrc === 'string' && meta.nrc.trim() ? meta.nrc.trim() : undefined;

        users.push({
          id: m.id,
          authUserId: m.auth_user_id ?? undefined,
          householdId: m.household_id ?? undefined,
          name: m.name,
          roleLabel: m.role_label || 'Member',
          systemRole:
            m.system_role === 'admin' || m.system_role === 'mother' || m.system_role === 'member'
              ? m.system_role
              : 'member',
          occupationRole: m.occupation_role ?? 'other',
          handle: m.handle || '@member',
          loginId:
            m.login_id ??
            (typeof meta.loginId === 'string' && meta.loginId.trim() ? meta.loginId.trim() : undefined),
          email: isSynthetic ? undefined : rawEmail || undefined,
          phone,
          nrc,
          avatarKey: ALLOWED_AVATAR_KEYS.has(m.avatar_key) ? m.avatar_key : 'thiri',
          availability: ALLOWED_AVAILABILITY.has(m.availability) ? m.availability : 'available',
          availabilityLabel: m.availability_label ?? 'Available now',
          isRestDay: Boolean(m.is_rest_day),
          weeklyHours: Number(m.weekly_hours) || 0,
          createdAt: m.created_at ?? authMatch?.created_at,
          lastSignInAt: authMatch?.last_sign_in_at ?? undefined,
        });
      }

      // Include Auth accounts (e.g. Admin or newly signed-up accounts) that do not have a family_members row yet
      for (const au of authListRes.data?.users ?? []) {
        if (!au?.id || seenAuthIds.has(au.id)) continue;
        const dto = toAuthUserDto(au);
        users.push({
          id: au.id,
          authUserId: au.id,
          householdId: dto.householdId,
          name: dto.name,
          roleLabel: dto.roleLabel,
          systemRole: dto.role,
          handle: dto.handle || '@user',
          loginId: dto.loginId,
          email: dto.email || undefined,
          phone: dto.phone,
          nrc: dto.nrc,
          avatarKey: dto.avatarKey,
          availability: 'available',
          availabilityLabel: 'Active',
          createdAt: au.created_at,
          lastSignInAt: au.last_sign_in_at ?? undefined,
        });
      }

      const distinctHouseholds = new Set(
        users.map((u) => u.householdId).filter((h): h is string => Boolean(h))
      );
      const totalComments = posts.reduce(
        (sum: number, p: any) => sum + (Array.isArray(p.comments) ? p.comments.length : 0),
        0
      );

      const openReports = reports.filter((r) => r.status === 'open');
      const reportedPostIds = new Set(openReports.map((r) => r.postId));

      return res.json({
        users,
        posts,
        marketItems,
        reports,
        stats: {
          totalUsers: users.length,
          mothers: users.filter((u) => u.systemRole === 'mother').length,
          members: users.filter((u) => u.systemRole === 'member').length,
          admins: users.filter((u) => u.systemRole === 'admin').length,
          households: distinctHouseholds.size,
          totalPosts: posts.length,
          totalComments,
          totalMarketItems: marketItems.length,
          openReportsCount: openReports.length,
          reportedPostsCount: reportedPostIds.size,
        },
      });
    } catch (err) {
      console.error('Admin overview error:', err);
      return res.status(500).json({ error: 'Failed to load admin overview.' });
    }
  });

  app.post('/api/admin/posts/:id/dismiss-reports', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const db = hasServiceRoleKey ? supabase : getDbForRequest(res);
    const { id: postId } = req.params;
    if (!isValidId(postId)) return res.status(400).json({ error: 'Invalid post id.' });

    try {
      const { error } = await db
        .from('post_reports')
        .update({ status: 'dismissed' })
        .eq('post_id', postId)
        .eq('status', 'open');

      if (!error) {
        return res.json({ ok: true });
      }
      if (!isPostReportsTableMissingError(error)) {
        throw error;
      }

      const { data: fbRows, error: fbFetchErr } = await db
        .from('forum_comments')
        .select('*')
        .eq('post_id', postId)
        .like('id', 'report-%');
      if (fbFetchErr) throw fbFetchErr;

      for (const row of fbRows ?? []) {
        const parsed = mapFallbackCommentToReport(row);
        if (parsed.status === 'open') {
          const nextText = `__RPT__|${parsed.reason}|dismissed|${parsed.details ?? ''}`.slice(0, 1500);
          await db.from('forum_comments').update({ text: nextText }).eq('id', row.id);
        }
      }
      return res.json({ ok: true });
    } catch (err) {
      console.error('Dismiss reports error:', err);
      return res.status(500).json({ error: 'Failed to dismiss reports.' });
    }
  });

  // Mom Kids Share Market Endpoints (Mother & Admin)
  app.get('/api/market', async (_req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const db = getDbForRequest(res);
    try {
      const items = await loadAllMarketItems(db);
      return res.json({ items });
    } catch (err) {
      console.error('Load market items error:', err);
      return res.status(500).json({ error: 'Failed to load market items.' });
    }
  });

  app.post('/api/market', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const {
      id,
      title,
      description,
      category = 'other',
      condition = 'second_hand',
      conditionNote = '',
      status = 'available',
      priceType = 'free',
      priceMmk,
      priceNote = '',
      photos,
      contactNote = '',
      locationLabel = '',
    } = req.body ?? {};

    if (
      !isValidId(id) ||
      typeof title !== 'string' ||
      !title.trim() ||
      title.trim().length > 180 ||
      typeof description !== 'string' ||
      !description.trim() ||
      description.trim().length > 3000 ||
      !ALLOWED_MARKET_CATEGORIES.has(category) ||
      !ALLOWED_MARKET_CONDITIONS.has(condition) ||
      !ALLOWED_MARKET_STATUSES.has(status) ||
      !ALLOWED_MARKET_PRICE_TYPES.has(priceType)
    ) {
      return res.status(400).json({ error: 'Invalid market item payload.' });
    }

    const parsedPrice = priceType === 'custom' ? parseBudgetAmount(priceMmk) : 0;
    if (priceType === 'custom' && (!parsedPrice || parsedPrice <= 0)) {
      return res.status(400).json({ error: 'Please enter a valid custom price in MMK.' });
    }

    const cleanPhotos = sanitizeMarketPhotos(photos);
    if (Array.isArray(photos) && photos.length > 3) {
      return res.status(400).json({ error: 'Maximum 3 photos are allowed per item.' });
    }

    const resolvedSellerId = await resolveMemberIdForAuthUser(db, authUser);
    const cleanId = id.startsWith('market-') ? id.slice(0, 100) : `market-${id}`.slice(0, 100);
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    const cleanCondNote = typeof conditionNote === 'string' ? conditionNote.trim().slice(0, 120) : '';
    const cleanPriceNote = typeof priceNote === 'string' ? priceNote.trim().slice(0, 160) : '';
    const cleanContact = typeof contactNote === 'string' ? contactNote.trim().slice(0, 120) : '';
    const cleanLoc = typeof locationLabel === 'string' ? locationLabel.trim().slice(0, 120) : '';

    try {
      const insertRow = {
        id: cleanId,
        seller_id: resolvedSellerId,
        seller_name: authUser.name.slice(0, 100),
        seller_handle: (authUser.handle || '@mother').slice(0, 100),
        avatar_key: authUser.avatarKey,
        title: cleanTitle,
        description: cleanDesc,
        category,
        condition,
        condition_note: cleanCondNote,
        status,
        price_type: priceType,
        price_mmk: parsedPrice ?? 0,
        price_note: cleanPriceNote,
        photos: cleanPhotos,
        contact_note: cleanContact,
        location_label: cleanLoc,
      };

      const { data: createdRow, error } = await db
        .from('market_items')
        .insert(insertRow)
        .select('*')
        .limit(1);

      if (!error) {
        const dto = Array.isArray(createdRow) && createdRow[0]
          ? mapMarketRow(createdRow[0])
          : mapMarketRow({ ...insertRow, created_at: new Date().toISOString() });
        return res.status(201).json({ ok: true, item: dto });
      }

      if (!isMarketTableMissingError(error)) {
        throw error;
      }

      // Seamless fallback to forum_posts if market_items table hasn't been created in Supabase yet
      const fallbackPostRow = {
        id: cleanId,
        author_id: resolvedSellerId,
        author_name: authUser.name.slice(0, 100),
        author_handle: (authUser.handle || '@mother').slice(0, 100),
        avatar_key: authUser.avatarKey,
        is_anonymous: false,
        time_label: 'ယခုလေးတင်',
        minutes_ago: 0,
        category: 'parenting',
        category_label: 'Markets',
        title: cleanTitle,
        body: cleanDesc,
        image: cleanPhotos[0] ?? null,
        image_alt: cleanTitle,
        tags: [],
        likes: 0,
        liked_by_me: false,
        saved_by_me: false,
        poll: {
          __market: {
            category,
            condition,
            conditionNote: cleanCondNote,
            status,
            priceType,
            priceMmk: parsedPrice ?? 0,
            priceNote: cleanPriceNote,
            photos: cleanPhotos,
            contactNote: cleanContact,
            locationLabel: cleanLoc,
          },
        },
      };
      const { data: fallbackCreated, error: fallbackErr } = await db
        .from('forum_posts')
        .insert(fallbackPostRow)
        .select('*')
        .limit(1);
      if (fallbackErr) throw fallbackErr;

      const dto = Array.isArray(fallbackCreated) && fallbackCreated[0]
        ? mapFallbackPostToMarketItem(fallbackCreated[0])
        : mapFallbackPostToMarketItem({ ...fallbackPostRow, created_at: new Date().toISOString() });
      return res.status(201).json({ ok: true, item: dto });
    } catch (err) {
      console.error('Create market item error:', err);
      const { message } = extractErrorDetails(err);
      return res.status(500).json({
        error: message ? `Failed to post market item: ${message}` : 'Failed to post market item.',
      });
    }
  });

  app.patch('/api/market/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid item id.' });

    try {
      const callerMemberId = await resolveMemberIdForAuthUser(db, authUser);
      const { data: existingRow, error: fetchErr } = await db
        .from('market_items')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      const useFallback = Boolean(fetchErr && isMarketTableMissingError(fetchErr));
      if (fetchErr && !useFallback) throw fetchErr;

      let existingItem: MarketItem | null = existingRow ? mapMarketRow(existingRow) : null;
      if (!existingItem && useFallback) {
        const { data: fallbackRow, error: fbErr } = await db
          .from('forum_posts')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (fbErr) throw fbErr;
        if (fallbackRow) existingItem = mapFallbackPostToMarketItem(fallbackRow);
      }

      if (!existingItem) {
        return res.status(404).json({ error: 'Market item not found.' });
      }
      if (
        authUser.role !== 'admin' &&
        existingItem.sellerId !== authUser.id &&
        existingItem.sellerId !== authUser.memberId &&
        existingItem.sellerId !== callerMemberId
      ) {
        return res.status(403).json({ error: 'You can only update your own items.' });
      }

      const body = req.body ?? {};
      const nextTitle =
        typeof body.title === 'string' && body.title.trim()
          ? body.title.trim().slice(0, 180)
          : existingItem.title;
      const nextDesc =
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim().slice(0, 3000)
          : existingItem.description;
      const nextCategory = ALLOWED_MARKET_CATEGORIES.has(body.category)
        ? body.category
        : existingItem.category;
      const nextCondition = ALLOWED_MARKET_CONDITIONS.has(body.condition)
        ? body.condition
        : existingItem.condition;
      const nextCondNote =
        typeof body.conditionNote === 'string'
          ? body.conditionNote.trim().slice(0, 120)
          : existingItem.conditionNote ?? '';
      const nextStatus = ALLOWED_MARKET_STATUSES.has(body.status)
        ? body.status
        : existingItem.status;
      const nextPriceType = ALLOWED_MARKET_PRICE_TYPES.has(body.priceType)
        ? body.priceType
        : existingItem.priceType;
      const nextPriceMmk =
        nextPriceType === 'custom'
          ? body.priceMmk !== undefined
            ? parseBudgetAmount(body.priceMmk) ?? existingItem.priceMmk ?? 0
            : existingItem.priceMmk ?? 0
          : 0;
      if (nextPriceType === 'custom' && (!nextPriceMmk || nextPriceMmk <= 0)) {
        return res.status(400).json({ error: 'Please enter a valid custom price in MMK.' });
      }
      const nextPriceNote =
        typeof body.priceNote === 'string'
          ? body.priceNote.trim().slice(0, 160)
          : existingItem.priceNote ?? '';
      const nextPhotos =
        body.photos !== undefined ? sanitizeMarketPhotos(body.photos) : existingItem.photos;
      const nextContact =
        typeof body.contactNote === 'string'
          ? body.contactNote.trim().slice(0, 120)
          : existingItem.contactNote ?? '';
      const nextLoc =
        typeof body.locationLabel === 'string'
          ? body.locationLabel.trim().slice(0, 120)
          : existingItem.locationLabel ?? '';

      if (!useFallback) {
        const { data: updated, error: updateErr } = await db
          .from('market_items')
          .update({
            title: nextTitle,
            description: nextDesc,
            category: nextCategory,
            condition: nextCondition,
            condition_note: nextCondNote,
            status: nextStatus,
            price_type: nextPriceType,
            price_mmk: nextPriceMmk,
            price_note: nextPriceNote,
            photos: nextPhotos,
            contact_note: nextContact,
            location_label: nextLoc,
          })
          .eq('id', id)
          .select('*')
          .limit(1);
        if (updateErr) throw updateErr;
        const dto = Array.isArray(updated) && updated[0] ? mapMarketRow(updated[0]) : undefined;
        return res.json({ ok: true, item: dto });
      }

      const { data: updatedFb, error: fbUpdErr } = await db
        .from('forum_posts')
        .update({
          title: nextTitle,
          body: nextDesc,
          image: nextPhotos[0] ?? null,
          image_alt: nextTitle,
          poll: {
            __market: {
              category: nextCategory,
              condition: nextCondition,
              conditionNote: nextCondNote,
              status: nextStatus,
              priceType: nextPriceType,
              priceMmk: nextPriceMmk,
              priceNote: nextPriceNote,
              photos: nextPhotos,
              contactNote: nextContact,
              locationLabel: nextLoc,
            },
          },
        })
        .eq('id', id)
        .select('*')
        .limit(1);
      if (fbUpdErr) throw fbUpdErr;
      const dto =
        Array.isArray(updatedFb) && updatedFb[0]
          ? mapFallbackPostToMarketItem(updatedFb[0])
          : undefined;
      return res.json({ ok: true, item: dto });
    } catch (err) {
      console.error('Update market item error:', err);
      return res.status(500).json({ error: 'Failed to update market item.' });
    }
  });

  app.delete('/api/market/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid item id.' });

    try {
      const callerMemberId = await resolveMemberIdForAuthUser(db, authUser);
      const { data: existingRow, error: fetchErr } = await db
        .from('market_items')
        .select('id, seller_id')
        .eq('id', id)
        .maybeSingle();

      const useFallback = Boolean(fetchErr && isMarketTableMissingError(fetchErr));
      if (fetchErr && !useFallback) throw fetchErr;

      if (!useFallback) {
        if (!existingRow) return res.status(404).json({ error: 'Market item not found.' });
        if (
          authUser.role !== 'admin' &&
          existingRow.seller_id !== authUser.id &&
          existingRow.seller_id !== authUser.memberId &&
          existingRow.seller_id !== callerMemberId
        ) {
          return res.status(403).json({ error: 'You can only delete your own items.' });
        }
        const delClient = authUser.role === 'admin' && hasServiceRoleKey ? supabase : db;
        const { error: delErr } = await delClient.from('market_items').delete().eq('id', id);
        if (delErr) throw delErr;
        return res.json({ ok: true });
      }

      const { data: fbRow, error: fbFetchErr } = await db
        .from('forum_posts')
        .select('id, author_id')
        .eq('id', id)
        .maybeSingle();
      if (fbFetchErr) throw fbFetchErr;
      if (!fbRow) return res.status(404).json({ error: 'Market item not found.' });
      if (
        authUser.role !== 'admin' &&
        fbRow.author_id !== authUser.id &&
        fbRow.author_id !== authUser.memberId &&
        fbRow.author_id !== callerMemberId
      ) {
        return res.status(403).json({ error: 'You can only delete your own items.' });
      }
      const delClient = authUser.role === 'admin' && hasServiceRoleKey ? supabase : db;
      const { error: fbDelErr } = await delClient.from('forum_posts').delete().eq('id', id);
      if (fbDelErr) throw fbDelErr;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Delete market item error:', err);
      return res.status(500).json({ error: 'Failed to delete market item.' });
    }
  });

  // Market Buyer <-> Seller Chat & Quick Buy Requests
  app.get('/api/market/:id/messages', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const db = getDbForRequest(res);
    const { id: itemId } = req.params;
    if (!isValidId(itemId)) return res.status(400).json({ error: 'Invalid item id.' });

    try {
      const { data, error } = await db
        .from('market_messages')
        .select('*')
        .eq('item_id', itemId)
        .order('created_at', { ascending: true });

      if (!error) {
        return res.json({ messages: (data ?? []).map(mapMarketMessageRow) });
      }
      if (!isMarketTableMissingError(error)) {
        throw error;
      }

      const { data: fbRows, error: fbErr } = await db
        .from('forum_comments')
        .select('*')
        .eq('post_id', itemId)
        .order('created_at', { ascending: true });
      if (fbErr) throw fbErr;
      return res.json({ messages: (fbRows ?? []).map(mapFallbackCommentToMarketMessage) });
    } catch (err) {
      console.error('Load market messages error:', err);
      return res.status(500).json({ error: 'Failed to load chat messages.' });
    }
  });

  app.post('/api/market/:id/messages', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const authUser = res.locals.authUser as AuthUser;
    const db = getDbForRequest(res);
    const { id: itemId } = req.params;
    const { text, kind = 'chat', paymentMethod } = req.body ?? {};

    if (
      !isValidId(itemId) ||
      typeof text !== 'string' ||
      !text.trim() ||
      text.trim().length > 1300 ||
      (kind !== 'chat' && kind !== 'buy_request')
    ) {
      return res.status(400).json({ error: 'Invalid chat message.' });
    }

    const safePay: MarketPaymentOption | '' =
      typeof paymentMethod === 'string' && ALLOWED_MARKET_PAYMENT_OPTIONS.has(paymentMethod as MarketPaymentOption)
        ? (paymentMethod as MarketPaymentOption)
        : '';

    try {
      const callerMemberId = await resolveMemberIdForAuthUser(db, authUser);
      let sellerId = '';

      const { data: itemRow, error: itemErr } = await db
        .from('market_items')
        .select('id, seller_id')
        .eq('id', itemId)
        .maybeSingle();

      if (!itemErr && itemRow) {
        sellerId = itemRow.seller_id;
      } else if (itemErr && !isMarketTableMissingError(itemErr)) {
        throw itemErr;
      } else {
        const { data: fbItem } = await db
          .from('forum_posts')
          .select('id, author_id')
          .eq('id', itemId)
          .maybeSingle();
        if (!fbItem) {
          return res.status(404).json({ error: 'Market item not found.' });
        }
        sellerId = fbItem.author_id;
      }

      if (!sellerId) {
        return res.status(404).json({ error: 'Market item not found.' });
      }

      const isSeller =
        sellerId === authUser.id ||
        sellerId === authUser.memberId ||
        sellerId === callerMemberId;
      const senderRole: MarketMessage['senderRole'] = isSeller
        ? 'seller'
        : authUser.role === 'admin'
        ? 'admin'
        : 'buyer';

      const msgId = `mmsg-${Date.now()}-${randomInt(100, 999)}`;
      const cleanText = text.trim();
      const insertRow = {
        id: msgId,
        item_id: itemId,
        sender_id: callerMemberId,
        sender_name: authUser.name.slice(0, 100),
        sender_role: senderRole,
        avatar_key: authUser.avatarKey,
        kind,
        payment_method: safePay,
        text: cleanText,
      };

      const { data: insertedMsg, error: insErr } = await db
        .from('market_messages')
        .insert(insertRow)
        .select('*')
        .limit(1);

      if (!insErr) {
        const dto =
          Array.isArray(insertedMsg) && insertedMsg[0]
            ? mapMarketMessageRow(insertedMsg[0])
            : mapMarketMessageRow({ ...insertRow, created_at: new Date().toISOString() });
        return res.status(201).json({ ok: true, message: dto });
      }

      if (!isMarketTableMissingError(insErr)) {
        throw insErr;
      }

      const fbCommentRow = {
        id: msgId,
        post_id: itemId,
        author_id: callerMemberId,
        author_name: authUser.name.slice(0, 100),
        avatar_key: authUser.avatarKey,
        time_label: 'ယခုလေးတင်',
        text: encodeFallbackMarketComment(senderRole, kind, safePay, cleanText),
      };
      const { data: fbCreated, error: fbInsErr } = await db
        .from('forum_comments')
        .insert(fbCommentRow)
        .select('*')
        .limit(1);
      if (fbInsErr) throw fbInsErr;

      const dto =
        Array.isArray(fbCreated) && fbCreated[0]
          ? mapFallbackCommentToMarketMessage(fbCreated[0])
          : mapFallbackCommentToMarketMessage({
              ...fbCommentRow,
              created_at: new Date().toISOString(),
            });
      return res.status(201).json({ ok: true, message: dto });
    } catch (err) {
      console.error('Send market message error:', err);
      return res.status(500).json({ error: 'Failed to send message.' });
    }
  });

  return app;
}
