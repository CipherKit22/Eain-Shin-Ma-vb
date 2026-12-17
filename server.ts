import 'dotenv/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  INITIAL_EXCHANGES,
  INITIAL_FAMILY_MEMBERS,
  INITIAL_FINANCE_ENTRIES,
  INITIAL_POSTS,
  INITIAL_RECIPES,
  INITIAL_SUGGESTIONS,
  INITIAL_TASKS,
} from './src/data/initialData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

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

const supabase = createSupabaseAdmin();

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

async function seedDatabaseIfEmpty(client: SupabaseClient) {
  const { count, error } = await client
    .from('family_members')
    .select('id', { count: 'exact', head: true });

  if (error) throw error;
  if ((count ?? 0) > 0) return;

  await client.from('family_members').insert(
    INITIAL_FAMILY_MEMBERS.map((m) => ({
      id: m.id,
      name: m.name,
      role_label: m.roleLabel,
      handle: m.handle,
      avatar_key: m.avatarKey,
      availability: m.availability,
      availability_label: m.availabilityLabel,
      weekly_hours: m.weeklyHours,
      is_rest_day: Boolean(m.isRestDay),
    }))
  );

  await client.from('forum_posts').insert(
    INITIAL_POSTS.map((p) => ({
      id: p.id,
      author_id: p.authorId,
      author_name: p.authorName,
      author_handle: p.authorHandle,
      avatar_key: p.avatarKey,
      is_anonymous: Boolean(p.isAnonymous),
      time_label: p.timeLabel,
      minutes_ago: p.minutesAgo,
      category: p.category,
      category_label: p.categoryLabel,
      title: p.title,
      body: p.body,
      image: p.image ?? null,
      image_alt: p.imageAlt ?? null,
      tags: p.tags,
      likes: p.likes,
      liked_by_me: Boolean(p.likedByMe),
      saved_by_me: Boolean(p.savedByMe),
      poll: p.poll ?? null,
    }))
  );

  const initialComments = INITIAL_POSTS.flatMap((p) =>
    p.comments.map((c) => ({
      id: c.id,
      post_id: p.id,
      author_id: c.authorId,
      author_name: c.authorName,
      avatar_key: c.avatarKey,
      time_label: c.timeLabel,
      text: c.text,
    }))
  );
  if (initialComments.length > 0) {
    await client.from('forum_comments').insert(initialComments);
  }

  await client.from('household_tasks').insert(
    INITIAL_TASKS.map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      priority: t.priority,
      status: t.status,
      time_label: t.timeLabel,
      duration_minutes: t.durationMinutes,
      assignee_id: t.assigneeId,
      day_of_week: t.dayOfWeek,
      is_overdue: Boolean(t.isOverdue),
    }))
  );

  await client.from('smart_suggestions').insert(
    INITIAL_SUGGESTIONS.map((s) => ({
      id: s.id,
      task_title: s.taskTitle,
      category: s.category,
      time_label: s.timeLabel,
      duration_minutes: s.durationMinutes,
      recommended_member_id: s.recommendedMemberId,
      reason: s.reason,
      status: s.status,
    }))
  );

  await client.from('exchange_requests').insert(
    INITIAL_EXCHANGES.map((e) => ({
      id: e.id,
      from_member_id: e.fromMemberId,
      to_member_id: e.toMemberId,
      task_title: e.taskTitle,
      time_ago: e.timeAgo,
      message: e.message,
      proposed_time: e.proposedTime,
      status: e.status,
    }))
  );

  await client.from('recipes').insert(
    INITIAL_RECIPES.map((r) => ({
      id: r.id,
      title: r.title,
      category_label: r.categoryLabel,
      duration_minutes: r.durationMinutes,
      estimated_cost_mmk: r.estimatedCostMmk,
      servings: r.servings,
      image: r.image,
      image_alt: r.imageAlt,
      description: r.description,
      ingredients: r.ingredients,
      steps: r.steps,
      saved: Boolean(r.saved),
    }))
  );

  await client.from('finance_entries').insert(
    INITIAL_FINANCE_ENTRIES.map((f) => ({
      id: f.id,
      title: f.title,
      category: f.category,
      type: f.type,
      amount_mmk: f.amountMmk,
      date_label: f.dateLabel,
    }))
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, supabaseConfigured: Boolean(supabase) });
  });

  app.get('/api/bootstrap', async (_req, res) => {
    if (!supabase) {
      return res.json({ configured: false });
    }

    try {
      await seedDatabaseIfEmpty(supabase);

      const [
        membersRes,
        postsRes,
        commentsRes,
        tasksRes,
        suggestionsRes,
        exchangesRes,
        recipesRes,
        financeRes,
      ] = await Promise.all([
        supabase.from('family_members').select('*').order('created_at', { ascending: true }),
        supabase.from('forum_posts').select('*').order('created_at', { ascending: false }),
        supabase.from('forum_comments').select('*').order('created_at', { ascending: true }),
        supabase.from('household_tasks').select('*').order('created_at', { ascending: false }),
        supabase.from('smart_suggestions').select('*').order('created_at', { ascending: true }),
        supabase.from('exchange_requests').select('*').order('created_at', { ascending: true }),
        supabase.from('recipes').select('*').order('created_at', { ascending: true }),
        supabase.from('finance_entries').select('*').order('created_at', { ascending: false }),
      ]);

      const anyError =
        membersRes.error ||
        postsRes.error ||
        commentsRes.error ||
        tasksRes.error ||
        suggestionsRes.error ||
        exchangesRes.error ||
        recipesRes.error ||
        financeRes.error;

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
          posts: (postsRes.data ?? []).map((p) => ({
            id: p.id,
            authorId: p.author_id,
            authorName: p.author_name,
            authorHandle: p.author_handle,
            avatarKey: p.avatar_key,
            isAnonymous: Boolean(p.is_anonymous),
            timeLabel: p.time_label,
            minutesAgo: p.minutes_ago,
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
          })),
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
          financeEntries: (financeRes.data ?? []).map((f) => ({
            id: f.id,
            title: f.title,
            category: f.category,
            type: f.type,
            amountMmk: f.amount_mmk,
            dateLabel: f.date_label,
          })),
        },
      });
    } catch (err) {
      console.error('Supabase bootstrap error:', err);
      return res.status(500).json({
        configured: true,
        schemaReady: false,
        error: 'Unable to load records from Supabase.',
      });
    }
  });

  // Forum endpoints
  app.post('/api/posts', async (req, res) => {
    if (!supabase) return res.status(503).json({ error: 'Database not configured.' });
    const { id, authorId, authorName, authorHandle, avatarKey, isAnonymous, category, title, body, image, poll } =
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

    try {
      const safeImage = sanitizeImageUrl(image);
      const { error } = await supabase.from('forum_posts').insert({
        id,
        author_id: authorId,
        author_name: typeof authorName === 'string' ? authorName.slice(0, 100) : 'Member',
        author_handle: typeof authorHandle === 'string' ? authorHandle.slice(0, 100) : '@member',
        avatar_key: typeof avatarKey === 'string' ? avatarKey.slice(0, 30) : 'thiri',
        is_anonymous: Boolean(isAnonymous),
        time_label: 'ယခုလေးတင်',
        minutes_ago: 0,
        category,
        category_label: CATEGORY_LABELS[category],
        title: title.trim(),
        body: body.trim(),
        image: safeImage,
        image_alt: safeImage ? title.trim() : null,
        tags: [],
        likes: 1,
        liked_by_me: true,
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
        avatar_key: typeof avatarKey === 'string' ? avatarKey.slice(0, 30) : 'thiri',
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

  // Household task endpoints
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
        day_of_week: typeof dayOfWeek === 'string' ? dayOfWeek.slice(0, 12) : 'Mon',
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

  // Member availability & workload endpoints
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

  // Smart suggestions & exchanges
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

  // Recipes & Finance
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

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
