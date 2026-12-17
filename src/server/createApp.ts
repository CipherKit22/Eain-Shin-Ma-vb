import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';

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
    });
  } catch {
    return null;
  }
}

const SESSION_COOKIE_NAME = 'esm_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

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

const CATEGORY_LABELS: Record<string, string> = {
  cooking: 'Cooking & Food',
  parenting: 'Parenting & Children',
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

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.trim().length > 0 && id.length <= 100;
}

const PHONE_EMAIL_DOMAIN = 'phone.eainshinma.app';

function isValidEmail(email: unknown): email is string {
  return (
    typeof email === 'string' &&
    email.trim().length >= 5 &&
    email.trim().length <= 160 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
}

type ParsedAuthIdentifier =
  | { kind: 'email'; authEmail: string; displayEmail: string; phone: '' }
  | { kind: 'phone'; authEmail: string; displayEmail: ''; phone: string };

function normalizePhoneNumber(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(cleaned)) return null;

  let digits = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  // Normalize local Myanmar numbers (e.g. 09xxxxxxxxx -> 959xxxxxxxxx)
  if (digits.startsWith('09') && digits.length >= 9 && digits.length <= 12) {
    digits = `95${digits.slice(1)}`;
  } else if (digits.startsWith('0') && digits.length >= 8 && digits.length <= 11) {
    digits = `95${digits.slice(1)}`;
  }

  if (digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}

function parseAuthIdentifier(raw: unknown): ParsedAuthIdentifier | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes('@')) {
    if (!isValidEmail(trimmed)) return null;
    const lower = trimmed.toLowerCase();
    return { kind: 'email', authEmail: lower, displayEmail: lower, phone: '' };
  }

  const normalizedPhone = normalizePhoneNumber(trimmed);
  if (!normalizedPhone) return null;
  const digitsOnly = normalizedPhone.slice(1);
  return {
    kind: 'phone',
    authEmail: `ph_${digitsOnly}@${PHONE_EMAIL_DOMAIN}`,
    displayEmail: '',
    phone: normalizedPhone,
  };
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
  const hostHeader = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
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

function toAuthUserDto(sbUser: User) {
  const meta = (sbUser.user_metadata ?? {}) as Record<string, unknown>;
  const rawPhone =
    typeof meta.phone === 'string' && meta.phone.trim()
      ? meta.phone.trim()
      : sbUser.phone?.trim() ?? '';
  const rawEmail = sbUser.email ?? '';
  const isSyntheticPhoneEmail = rawEmail.endsWith(`@${PHONE_EMAIL_DOMAIN}`);
  const displayEmail = isSyntheticPhoneEmail ? '' : rawEmail;

  const rawName = typeof meta.name === 'string' && meta.name.trim() ? meta.name.trim() : null;
  const fallbackName = displayEmail
    ? displayEmail.split('@')[0]
    : rawPhone || 'Member';
  const name = (rawName || fallbackName).slice(0, 100);
  const rawRole =
    typeof meta.roleLabel === 'string' && meta.roleLabel.trim() ? meta.roleLabel.trim() : 'Member';
  const avatarKey =
    typeof meta.avatarKey === 'string' && ALLOWED_AVATAR_KEYS.has(meta.avatarKey)
      ? meta.avatarKey
      : 'thiri';
  const handleBase = name.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
  const handle =
    typeof meta.handle === 'string' && meta.handle.trim()
      ? meta.handle.trim().slice(0, 60)
      : `@${handleBase || sbUser.id.slice(0, 6)}`;

  return {
    id: sbUser.id,
    email: displayEmail,
    phone: rawPhone || undefined,
    name,
    roleLabel: rawRole.slice(0, 60),
    avatarKey,
    handle,
  };
}

async function ensureFamilyMemberForAuthUser(
  supabase: SupabaseClient,
  authUser: ReturnType<typeof toAuthUserDto>
) {
  try {
    const { data: existing } = await supabase
      .from('family_members')
      .select('id')
      .eq('id', authUser.id)
      .maybeSingle();

    if (!existing) {
      await supabase.from('family_members').insert({
        id: authUser.id,
        name: authUser.name,
        role_label: authUser.roleLabel,
        handle: authUser.handle,
        avatar_key: authUser.avatarKey,
        availability: 'available',
        availability_label: 'Available now',
        weekly_hours: 0,
        is_rest_day: false,
      });
    }
  } catch (err) {
    console.warn('Could not sync family_members profile for auth user:', err);
  }
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  const supabase = createSupabaseAdmin();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, supabaseConfigured: Boolean(supabase) });
  });

  // Public aggregate counts only (zero private rows exposed before login)
  app.get('/api/public-summary', async (_req, res) => {
    if (!supabase) {
      return res.json({ members: 0, posts: 0, tasks: 0, recipes: 0, articles: 0 });
    }
    try {
      const [mRes, pRes, tRes, rRes, aRes] = await Promise.all([
        supabase.from('family_members').select('id', { count: 'exact', head: true }),
        supabase.from('forum_posts').select('id', { count: 'exact', head: true }),
        supabase.from('household_tasks').select('id', { count: 'exact', head: true }),
        supabase.from('recipes').select('id', { count: 'exact', head: true }),
        supabase.from('articles').select('id', { count: 'exact', head: true }),
      ]);
      return res.json({
        members: mRes.count ?? 0,
        posts: pRes.count ?? 0,
        tasks: tRes.count ?? 0,
        recipes: rRes.count ?? 0,
        articles: aRes.count ?? 0,
      });
    } catch {
      return res.json({ members: 0, posts: 0, tasks: 0, recipes: 0, articles: 0 });
    }
  });

  // Authentication Routes (Supabase Auth — Email or Phone)
  app.post('/api/auth/signup', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { identifier, email, phone, password, name, roleLabel, avatarKey } = req.body ?? {};
    const parsed = parseAuthIdentifier(identifier ?? email ?? phone);

    if (
      !parsed ||
      typeof password !== 'string' ||
      password.length < 6 ||
      password.length > 128 ||
      typeof name !== 'string' ||
      !name.trim() ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        error:
          'Please provide a valid name, phone number or email address, and password (at least 6 characters).',
      });
    }

    const cleanName = name.trim();
    const cleanRole =
      typeof roleLabel === 'string' && roleLabel.trim() ? roleLabel.trim().slice(0, 60) : 'Mother';
    const cleanAvatar = ALLOWED_AVATAR_KEYS.has(avatarKey) ? avatarKey : 'thiri';
    const handleBase = cleanName.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
    const cleanHandle = `@${handleBase || `member_${Date.now().toString().slice(-4)}`}`;

    try {
      const metadata = {
        name: cleanName,
        roleLabel: cleanRole,
        avatarKey: cleanAvatar,
        handle: cleanHandle,
        phone: parsed.phone,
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
          const status = createErr.message?.toLowerCase().includes('already') ? 409 : 400;
          return res.status(status).json({ error: msg });
        }
        if (!created.user) {
          return res.status(400).json({ error: 'Could not create user account.' });
        }
      } else {
        const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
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
          const status = signUpErr.message?.toLowerCase().includes('already') ? 409 : 400;
          return res.status(status).json({ error: msg });
        }
        if (signUpData.session?.access_token && signUpData.user) {
          const userDto = toAuthUserDto(signUpData.user);
          await ensureFamilyMemberForAuthUser(supabase, userDto);
          setSessionCookie(req, res, signUpData.session.access_token);
          return res.status(201).json({
            user: userDto,
            token: signUpData.session.access_token,
          });
        }
      }

      const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
        email: parsed.authEmail,
        password,
      });
      if (loginErr || !loginData.session || !loginData.user) {
        return res.status(400).json({
          error:
            loginErr?.message ||
            'Account created. Please verify your email or log in.',
        });
      }

      const userDto = toAuthUserDto(loginData.user);
      await ensureFamilyMemberForAuthUser(supabase, userDto);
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

  app.post('/api/auth/login', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { identifier, email, phone, password } = req.body ?? {};
    const parsed = parseAuthIdentifier(identifier ?? email ?? phone);
    if (!parsed || typeof password !== 'string' || !password) {
      return res
        .status(400)
        .json({ error: 'Please enter a valid email or phone number and password.' });
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: parsed.authEmail,
        password,
      });
      if (error || !data.session || !data.user) {
        return res
          .status(401)
          .json({ error: error?.message || 'Invalid phone/email or password.' });
      }
      const userDto = toAuthUserDto(data.user);
      await ensureFamilyMemberForAuthUser(supabase, userDto);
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
    if (!supabase) {
      return res.json({ authenticated: false, user: null });
    }
    const { token } = extractAuthToken(req);
    if (!token) {
      return res.json({ authenticated: false, user: null });
    }
    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) {
        clearSessionCookie(req, res);
        return res.json({ authenticated: false, user: null });
      }
      const userDto = toAuthUserDto(data.user);
      await ensureFamilyMemberForAuthUser(supabase, userDto);
      return res.json({ authenticated: true, user: userDto, token });
    } catch {
      return res.json({ authenticated: false, user: null });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  // Strict Authentication Gate for all application data and actions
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
      res.locals.authUser = toAuthUserDto(data.user);
      return next();
    } catch {
      return res.status(401).json({ error: 'Authentication verification failed.' });
    }
  };

  app.use(
    [
      '/api/bootstrap',
      '/api/members',
      '/api/posts',
      '/api/tasks',
      '/api/suggestions',
      '/api/exchanges',
      '/api/recipes',
      '/api/articles',
      '/api/finance',
      '/api/notifications',
      '/api/messages',
    ],
    requireAuth
  );

  app.get('/api/bootstrap', async (_req, res) => {
    if (!supabase) {
      return res.json({ configured: false, schemaReady: false });
    }

    try {
      const [
        membersRes,
        postsRes,
        commentsRes,
        tasksRes,
        suggestionsRes,
        exchangesRes,
        recipesRes,
        articlesRes,
        financeRes,
        notificationsRes,
        messagesRes,
      ] = await Promise.all([
        supabase.from('family_members').select('*').order('created_at', { ascending: true }),
        supabase.from('forum_posts').select('*').order('created_at', { ascending: false }),
        supabase.from('forum_comments').select('*').order('created_at', { ascending: true }),
        supabase.from('household_tasks').select('*').order('created_at', { ascending: false }),
        supabase.from('smart_suggestions').select('*').order('created_at', { ascending: true }),
        supabase.from('exchange_requests').select('*').order('created_at', { ascending: false }),
        supabase.from('recipes').select('*').order('created_at', { ascending: false }),
        supabase.from('articles').select('*').order('created_at', { ascending: false }),
        supabase.from('finance_entries').select('*').order('created_at', { ascending: false }),
        supabase.from('notifications').select('*').order('created_at', { ascending: false }),
        supabase.from('direct_messages').select('*').order('created_at', { ascending: true }),
      ]);

      const anyError =
        membersRes.error ||
        postsRes.error ||
        commentsRes.error ||
        tasksRes.error ||
        suggestionsRes.error ||
        exchangesRes.error ||
        recipesRes.error ||
        articlesRes.error ||
        financeRes.error ||
        notificationsRes.error ||
        messagesRes.error;

      if (anyError) throw anyError;

      const commentsByPost = new Map<string, typeof commentsRes.data>();
      for (const c of commentsRes.data ?? []) {
        const list = commentsByPost.get(c.post_id) ?? [];
        list.push(c);
        commentsByPost.set(c.post_id, list);
      }

      return res.json({
        configured: true,
        schemaReady: true,
        data: {
          members: (membersRes.data ?? []).map((m) => ({
            id: m.id,
            name: m.name,
            roleLabel: m.role_label,
            handle: m.handle,
            avatarKey: m.avatar_key,
            availability: m.availability,
            availabilityLabel: m.availability_label,
            weeklyHours: Number(m.weekly_hours),
            isRestDay: Boolean(m.is_rest_day),
          })),
          posts: (postsRes.data ?? []).map((p) => {
            const createdMs = p.created_at ? new Date(p.created_at).getTime() : Date.now();
            const computedMinutes = Math.max(0, Math.floor((Date.now() - createdMs) / 60000));
            return {
              id: p.id,
              authorId: p.author_id,
              authorName: p.author_name,
              authorHandle: p.author_handle,
              avatarKey: p.avatar_key,
              isAnonymous: Boolean(p.is_anonymous),
              timeLabel: p.time_label,
              minutesAgo: computedMinutes || p.minutes_ago,
              category: p.category,
              categoryLabel: p.category_label,
              title: p.title,
              body: p.body,
              image: p.image ?? undefined,
              imageAlt: p.image_alt ?? undefined,
              tags: p.tags ?? [],
              likes: p.likes,
              likedByMe: Boolean(p.liked_by_me),
              savedByMe: Boolean(p.saved_by_me),
              poll: p.poll ?? undefined,
              comments: (commentsByPost.get(p.id) ?? []).map((c) => ({
                id: c.id,
                authorId: c.author_id,
                authorName: c.author_name,
                avatarKey: c.avatar_key,
                timeLabel: c.time_label,
                text: c.text,
              })),
            };
          }),
          tasks: (tasksRes.data ?? []).map((t) => ({
            id: t.id,
            title: t.title,
            category: t.category,
            priority: t.priority,
            status: t.status,
            timeLabel: t.time_label,
            durationMinutes: t.duration_minutes,
            assigneeId: t.assignee_id,
            dayOfWeek: t.day_of_week,
            isOverdue: Boolean(t.is_overdue),
          })),
          suggestions: (suggestionsRes.data ?? []).map((s) => ({
            id: s.id,
            taskTitle: s.task_title,
            category: s.category,
            timeLabel: s.time_label,
            durationMinutes: s.duration_minutes,
            recommendedMemberId: s.recommended_member_id,
            reason: s.reason,
            status: s.status,
          })),
          exchanges: (exchangesRes.data ?? []).map((e) => ({
            id: e.id,
            fromMemberId: e.from_member_id,
            toMemberId: e.to_member_id,
            taskTitle: e.task_title,
            timeAgo: e.time_ago,
            message: e.message,
            proposedTime: e.proposed_time,
            status: e.status,
          })),
          recipes: (recipesRes.data ?? []).map((r) => ({
            id: r.id,
            title: r.title,
            categoryLabel: r.category_label,
            durationMinutes: r.duration_minutes,
            estimatedCostMmk: r.estimated_cost_mmk,
            servings: r.servings,
            image: r.image,
            imageAlt: r.image_alt,
            description: r.description,
            ingredients: r.ingredients ?? [],
            steps: r.steps ?? [],
            saved: Boolean(r.saved),
          })),
          articles: (articlesRes.data ?? []).map((a) => ({
            id: a.id,
            title: a.title,
            categoryLabel: a.category_label,
            readMinutes: a.read_minutes,
            authorName: a.author_name,
            image: a.image,
            imageAlt: a.image_alt,
            summary: a.summary,
            paragraphs: a.paragraphs ?? [],
          })),
          financeEntries: (financeRes.data ?? []).map((f) => ({
            id: f.id,
            title: f.title,
            category: f.category,
            type: f.type,
            amountMmk: f.amount_mmk,
            dateLabel: f.date_label,
          })),
          notifications: (notificationsRes.data ?? []).map((n) => ({
            id: n.id,
            title: n.title,
            body: n.body,
            timeLabel: n.time_label,
            read: Boolean(n.read),
            targetView: n.target_view,
          })),
          messages: (messagesRes.data ?? []).map((m) => ({
            id: m.id,
            senderId: m.sender_id,
            senderName: m.sender_name,
            avatarKey: m.avatar_key,
            text: m.text,
            timeLabel: m.time_label,
          })),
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

  // Family Members
  app.post('/api/members', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id, name, roleLabel, handle, avatarKey } = req.body ?? {};
    if (
      !isValidId(id) ||
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 100 ||
      typeof roleLabel !== 'string' ||
      !roleLabel.trim() ||
      roleLabel.length > 60
    ) {
      return res.status(400).json({ error: 'Invalid family member payload.' });
    }
    const safeAvatar = ALLOWED_AVATAR_KEYS.has(avatarKey) ? avatarKey : 'thiri';
    const safeHandle =
      typeof handle === 'string' && handle.trim()
        ? handle.trim().slice(0, 60)
        : `@${name.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') || 'family'}`;

    try {
      const { error } = await supabase.from('family_members').insert({
        id,
        name: name.trim(),
        role_label: roleLabel.trim(),
        handle: safeHandle,
        avatar_key: safeAvatar,
        availability: 'available',
        availability_label: 'Available now',
        weekly_hours: 0,
        is_rest_day: false,
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create member error:', err);
      return res.status(500).json({ error: 'Failed to create family member.' });
    }
  });

  app.patch('/api/members/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    const { availability, availabilityLabel, weeklyHours, isRestDay } = req.body ?? {};
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid member id.' });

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

    try {
      const { error } = await supabase.from('family_members').update(updates).eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Update member error:', err);
      return res.status(500).json({ error: 'Failed to update member.' });
    }
  });

  // Forum Posts & Comments
  app.post('/api/posts', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id, authorId, authorName, authorHandle, avatarKey, isAnonymous, category, title, body, image, tags, poll } =
      req.body ?? {};

    if (
      !isValidId(id) ||
      !isValidId(authorId) ||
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

    try {
      const safeImage = sanitizeImageUrl(image);
      const { error } = await supabase.from('forum_posts').insert({
        id,
        author_id: authorId,
        author_name: typeof authorName === 'string' ? authorName.slice(0, 100) : 'Member',
        author_handle: typeof authorHandle === 'string' ? authorHandle.slice(0, 100) : '@member',
        avatar_key: ALLOWED_AVATAR_KEYS.has(avatarKey) ? avatarKey : 'thiri',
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
        poll: poll ?? null,
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create post error:', err);
      return res.status(500).json({ error: 'Failed to save post.' });
    }
  });

  app.patch('/api/posts/:id/like', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    const { likes, likedByMe } = req.body ?? {};
    if (!isValidId(id) || typeof likes !== 'number' || typeof likedByMe !== 'boolean') {
      return res.status(400).json({ error: 'Invalid like payload.' });
    }
    try {
      const { error } = await supabase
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
    const { id } = req.params;
    const { savedByMe } = req.body ?? {};
    if (!isValidId(id) || typeof savedByMe !== 'boolean') {
      return res.status(400).json({ error: 'Invalid save payload.' });
    }
    try {
      const { error } = await supabase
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
    const { id } = req.params;
    const { poll } = req.body ?? {};
    if (!isValidId(id) || !poll || !Array.isArray(poll.options)) {
      return res.status(400).json({ error: 'Invalid poll payload.' });
    }
    try {
      const { error } = await supabase.from('forum_posts').update({ poll }).eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Vote poll error:', err);
      return res.status(500).json({ error: 'Failed to record vote.' });
    }
  });

  app.post('/api/posts/:id/comments', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id: postId } = req.params;
    const { id, authorId, authorName, avatarKey, text } = req.body ?? {};
    if (
      !isValidId(postId) ||
      !isValidId(id) ||
      !isValidId(authorId) ||
      typeof text !== 'string' ||
      !text.trim() ||
      text.length > 1500
    ) {
      return res.status(400).json({ error: 'Invalid comment payload.' });
    }
    try {
      const { error } = await supabase.from('forum_comments').insert({
        id,
        post_id: postId,
        author_id: authorId,
        author_name: typeof authorName === 'string' ? authorName.slice(0, 100) : 'Member',
        avatar_key: ALLOWED_AVATAR_KEYS.has(avatarKey) ? avatarKey : 'thiri',
        time_label: 'ယခုလေးတင်',
        text: text.trim(),
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create comment error:', err);
      return res.status(500).json({ error: 'Failed to add comment.' });
    }
  });

  app.delete('/api/posts/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid post id.' });
    try {
      const { error } = await supabase.from('forum_posts').delete().eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Delete post error:', err);
      return res.status(500).json({ error: 'Failed to delete post.' });
    }
  });

  // Household Tasks
  app.post('/api/tasks', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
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
    try {
      const { error } = await supabase.from('household_tasks').insert({
        id,
        title: title.trim(),
        category,
        priority,
        status,
        time_label: typeof timeLabel === 'string' ? timeLabel.slice(0, 60) : 'ဒီနေ့',
        duration_minutes: Math.max(5, Math.min(300, Number(durationMinutes) || 20)),
        assignee_id: assigneeId,
        day_of_week: ALLOWED_DAYS.has(dayOfWeek) ? dayOfWeek : 'Mon',
        is_overdue: false,
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create task error:', err);
      return res.status(500).json({ error: 'Failed to create task.' });
    }
  });

  app.patch('/api/tasks/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    const { status } = req.body ?? {};
    if (!isValidId(id) || !ALLOWED_TASK_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Invalid task status.' });
    }
    try {
      const updateFields: Record<string, unknown> = { status };
      if (status === 'completed') updateFields.is_overdue = false;
      const { error } = await supabase.from('household_tasks').update(updateFields).eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Update task error:', err);
      return res.status(500).json({ error: 'Failed to update task.' });
    }
  });

  app.delete('/api/tasks/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid task id.' });
    try {
      const { error } = await supabase.from('household_tasks').delete().eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Delete task error:', err);
      return res.status(500).json({ error: 'Failed to delete task.' });
    }
  });

  // Smart Suggestions & Exchanges
  app.post('/api/suggestions', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id, taskTitle, category, timeLabel, durationMinutes, recommendedMemberId, reason } =
      req.body ?? {};
    if (
      !isValidId(id) ||
      typeof taskTitle !== 'string' ||
      !taskTitle.trim() ||
      !ALLOWED_TASK_CATEGORIES.has(category) ||
      !isValidId(recommendedMemberId) ||
      typeof reason !== 'string' ||
      !reason.trim()
    ) {
      return res.status(400).json({ error: 'Invalid suggestion payload.' });
    }
    try {
      const { error } = await supabase.from('smart_suggestions').insert({
        id,
        task_title: taskTitle.trim().slice(0, 200),
        category,
        time_label: typeof timeLabel === 'string' ? timeLabel.slice(0, 60) : 'ည ၈:၀၀',
        duration_minutes: Math.max(5, Math.min(300, Number(durationMinutes) || 20)),
        recommended_member_id: recommendedMemberId,
        reason: reason.trim().slice(0, 1000),
        status: 'pending',
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create suggestion error:', err);
      return res.status(500).json({ error: 'Failed to create suggestion.' });
    }
  });

  app.patch('/api/suggestions/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    const { status, recommendedMemberId } = req.body ?? {};
    if (!isValidId(id) || !['pending', 'accepted', 'deferred'].includes(status)) {
      return res.status(400).json({ error: 'Invalid suggestion payload.' });
    }
    try {
      const updates: Record<string, unknown> = { status };
      if (isValidId(recommendedMemberId)) {
        updates.recommended_member_id = recommendedMemberId;
      }
      const { error } = await supabase.from('smart_suggestions').update(updates).eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Update suggestion error:', err);
      return res.status(500).json({ error: 'Failed to update suggestion.' });
    }
  });

  app.post('/api/exchanges', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id, fromMemberId, toMemberId, taskTitle, message, proposedTime } = req.body ?? {};
    if (
      !isValidId(id) ||
      !isValidId(fromMemberId) ||
      !isValidId(toMemberId) ||
      typeof taskTitle !== 'string' ||
      !taskTitle.trim() ||
      typeof message !== 'string' ||
      !message.trim()
    ) {
      return res.status(400).json({ error: 'Invalid exchange request payload.' });
    }
    try {
      const { error } = await supabase.from('exchange_requests').insert({
        id,
        from_member_id: fromMemberId,
        to_member_id: toMemberId,
        task_title: taskTitle.trim().slice(0, 200),
        time_ago: 'ယခုလေးတင်',
        message: message.trim().slice(0, 1000),
        proposed_time: typeof proposedTime === 'string' ? proposedTime.slice(0, 60) : 'ညနေ ၆:၃၀',
        status: 'pending',
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create exchange error:', err);
      return res.status(500).json({ error: 'Failed to create exchange request.' });
    }
  });

  app.patch('/api/exchanges/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    const { status, proposedTime } = req.body ?? {};
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid exchange id.' });
    try {
      const updates: Record<string, unknown> = {};
      if (status && ['pending', 'approved', 'adjusted'].includes(status)) {
        updates.status = status;
      }
      if (typeof proposedTime === 'string' && proposedTime.trim()) {
        updates.proposed_time = proposedTime.trim().slice(0, 60);
      }
      const { error } = await supabase.from('exchange_requests').update(updates).eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Update exchange error:', err);
      return res.status(500).json({ error: 'Failed to update exchange request.' });
    }
  });

  // Recipes
  app.post('/api/recipes', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const {
      id,
      title,
      categoryLabel,
      durationMinutes,
      estimatedCostMmk,
      servings,
      image,
      description,
      ingredients,
      steps,
    } = req.body ?? {};
    if (
      !isValidId(id) ||
      typeof title !== 'string' ||
      !title.trim() ||
      typeof description !== 'string' ||
      !description.trim()
    ) {
      return res.status(400).json({ error: 'Invalid recipe payload.' });
    }
    const safeImage = sanitizeImageUrl(image) ?? '/src/assets/images/myanmar_chicken_curry_1797486186155.jpg';
    try {
      const { error } = await supabase.from('recipes').insert({
        id,
        title: title.trim().slice(0, 200),
        category_label:
          typeof categoryLabel === 'string' && categoryLabel.trim()
            ? categoryLabel.trim().slice(0, 100)
            : 'မြန်မာ့ရိုးရာဟင်းလျာ',
        duration_minutes: Math.max(1, Math.min(600, Number(durationMinutes) || 30)),
        estimated_cost_mmk: Math.max(0, Math.round(Number(estimatedCostMmk) || 5000)),
        servings: Math.max(1, Math.min(50, Number(servings) || 4)),
        image: safeImage,
        image_alt: title.trim().slice(0, 200),
        description: description.trim().slice(0, 1000),
        ingredients: Array.isArray(ingredients) ? ingredients.map(String).slice(0, 40) : [],
        steps: Array.isArray(steps) ? steps.map(String).slice(0, 40) : [],
        saved: false,
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create recipe error:', err);
      return res.status(500).json({ error: 'Failed to create recipe.' });
    }
  });

  app.patch('/api/recipes/:id/save', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    const { saved } = req.body ?? {};
    if (!isValidId(id) || typeof saved !== 'boolean') {
      return res.status(400).json({ error: 'Invalid recipe payload.' });
    }
    try {
      const { error } = await supabase.from('recipes').update({ saved }).eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Update recipe error:', err);
      return res.status(500).json({ error: 'Failed to update recipe.' });
    }
  });

  app.delete('/api/recipes/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid recipe id.' });
    try {
      const { error } = await supabase.from('recipes').delete().eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Delete recipe error:', err);
      return res.status(500).json({ error: 'Failed to delete recipe.' });
    }
  });

  // Articles
  app.post('/api/articles', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id, title, categoryLabel, readMinutes, authorName, image, summary, paragraphs } =
      req.body ?? {};
    if (
      !isValidId(id) ||
      typeof title !== 'string' ||
      !title.trim() ||
      typeof summary !== 'string' ||
      !summary.trim()
    ) {
      return res.status(400).json({ error: 'Invalid article payload.' });
    }
    const safeImage = sanitizeImageUrl(image) ?? '/src/assets/images/father_daughter_cooking_1797486186809.jpg';
    try {
      const { error } = await supabase.from('articles').insert({
        id,
        title: title.trim().slice(0, 200),
        category_label:
          typeof categoryLabel === 'string' && categoryLabel.trim()
            ? categoryLabel.trim().slice(0, 100)
            : 'ဘဝစွမ်းရည် ဆောင်းပါး',
        read_minutes: Math.max(1, Math.min(120, Number(readMinutes) || 4)),
        author_name:
          typeof authorName === 'string' && authorName.trim()
            ? authorName.trim().slice(0, 100)
            : 'အိမ်ရှင်မ',
        image: safeImage,
        image_alt: title.trim().slice(0, 200),
        summary: summary.trim().slice(0, 1000),
        paragraphs: Array.isArray(paragraphs) ? paragraphs.map(String).slice(0, 30) : [],
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create article error:', err);
      return res.status(500).json({ error: 'Failed to create article.' });
    }
  });

  app.delete('/api/articles/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid article id.' });
    try {
      const { error } = await supabase.from('articles').delete().eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Delete article error:', err);
      return res.status(500).json({ error: 'Failed to delete article.' });
    }
  });

  // Finance
  app.post('/api/finance', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id, title, category, type, amountMmk, dateLabel } = req.body ?? {};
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
    try {
      const { error } = await supabase.from('finance_entries').insert({
        id,
        title: title.trim(),
        category,
        type,
        amount_mmk: Math.round(amountMmk),
        date_label: typeof dateLabel === 'string' ? dateLabel.slice(0, 40) : 'ယနေ့',
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create finance entry error:', err);
      return res.status(500).json({ error: 'Failed to save finance entry.' });
    }
  });

  app.delete('/api/finance/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid entry id.' });
    try {
      const { error } = await supabase.from('finance_entries').delete().eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Delete finance entry error:', err);
      return res.status(500).json({ error: 'Failed to delete entry.' });
    }
  });

  // Notifications & Messages
  app.post('/api/notifications', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id, title, body, targetView, timeLabel } = req.body ?? {};
    const ALLOWED_VIEWS = new Set([
      'landing',
      'community',
      'household',
      'smart',
      'recipes',
      'finance',
      'resources',
      'profile',
    ]);
    if (
      !isValidId(id) ||
      typeof title !== 'string' ||
      !title.trim() ||
      typeof body !== 'string' ||
      !body.trim() ||
      !ALLOWED_VIEWS.has(targetView)
    ) {
      return res.status(400).json({ error: 'Invalid notification payload.' });
    }
    try {
      const { error } = await supabase.from('notifications').insert({
        id,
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
    try {
      const { error } = await supabase.from('notifications').update({ read: true }).neq('read', true);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Mark all notifications error:', err);
      return res.status(500).json({ error: 'Failed to update notifications.' });
    }
  });

  app.patch('/api/notifications/:id', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: 'Invalid notification id.' });
    try {
      const { error } = await supabase.from('notifications').update({ read: true }).eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    } catch (err) {
      console.error('Update notification error:', err);
      return res.status(500).json({ error: 'Failed to update notification.' });
    }
  });

  app.post('/api/messages', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id, senderId, senderName, avatarKey, text } = req.body ?? {};
    if (
      !isValidId(id) ||
      !isValidId(senderId) ||
      typeof senderName !== 'string' ||
      !senderName.trim() ||
      typeof text !== 'string' ||
      !text.trim() ||
      text.length > 2000
    ) {
      return res.status(400).json({ error: 'Invalid message payload.' });
    }
    try {
      const { error } = await supabase.from('direct_messages').insert({
        id,
        sender_id: senderId,
        sender_name: senderName.trim().slice(0, 100),
        avatar_key: ALLOWED_AVATAR_KEYS.has(avatarKey) ? avatarKey : 'thiri',
        text: text.trim(),
        time_label: 'ယခုလေးတင်',
      });
      if (error) throw error;
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Create message error:', err);
      return res.status(500).json({ error: 'Failed to send message.' });
    }
  });

  return app;
}
