import type { Language } from '../i18n/translations';
import type { FamilyMember, HouseholdTask } from '../types';

export type TaskScheduleType = 'weekly' | 'daily' | 'once' | 'custom';

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type WeekdayCode = (typeof WEEKDAYS)[number];

export const WEEKDAY_FULL_LABELS: Record<WeekdayCode, { my: string; en: string }> = {
  Mon: { my: 'တနင်္လာ', en: 'Monday' },
  Tue: { my: 'အင်္ဂါ', en: 'Tuesday' },
  Wed: { my: 'ဗုဒ္ဓဟူး', en: 'Wednesday' },
  Thu: { my: 'ကြာသပတေး', en: 'Thursday' },
  Fri: { my: 'သောကြာ', en: 'Friday' },
  Sat: { my: 'စနေ', en: 'Saturday' },
  Sun: { my: 'တနင်္ဂနွေ', en: 'Sunday' },
};

export const WEEKDAY_SHORT_LABELS: Record<WeekdayCode, { my: string; en: string }> = {
  Mon: { my: 'တနင်္လာ', en: 'Mon' },
  Tue: { my: 'အင်္ဂါ', en: 'Tue' },
  Wed: { my: 'ဗုဒ္ဓဟူး', en: 'Wed' },
  Thu: { my: 'ကြာသပတေး', en: 'Thu' },
  Fri: { my: 'သောကြာ', en: 'Fri' },
  Sat: { my: 'စနေ', en: 'Sat' },
  Sun: { my: 'တနင်္ဂနွေ', en: 'Sun' },
};

const VALID_WEEKDAY_SET = new Set<string>(WEEKDAYS);
const MYANMAR_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];

export interface ParsedTaskSchedule {
  timePart: string;
  scheduleType: TaskScheduleType;
  scheduleDays: WeekdayCode[];
  customNote: string;
}

export function normalizeWeekday(day: string | undefined): WeekdayCode {
  if (day && VALID_WEEKDAY_SET.has(day)) return day as WeekdayCode;
  return 'Mon';
}

export function encodeTaskTimeAndSchedule(params: {
  timePart: string;
  scheduleType: TaskScheduleType;
  scheduleDays: WeekdayCode[];
  customNote?: string;
}): string {
  const cleanTime = (params.timePart || '18:00').replace(/\|\|/g, ' ').replace(/\|/g, ' ').trim();
  const cleanDays = Array.from(
    new Set(params.scheduleDays.filter((d) => VALID_WEEKDAY_SET.has(d)))
  );
  const safeDays: WeekdayCode[] =
    params.scheduleType === 'daily'
      ? [...WEEKDAYS]
      : cleanDays.length > 0
      ? cleanDays
      : ['Mon'];
  const cleanNote = (params.customNote ?? '')
    .replace(/\|\|/g, ' ')
    .replace(/\|/g, ' ')
    .trim()
    .slice(0, 48);

  if (params.scheduleType === 'daily') {
    return `${cleanTime}||daily`;
  }
  if (params.scheduleType === 'once') {
    return `${cleanTime}||once:${safeDays[0]}`;
  }
  if (params.scheduleType === 'custom') {
    return `${cleanTime}||custom:${safeDays.join(',')}${cleanNote ? `|${cleanNote}` : ''}`;
  }
  return `${cleanTime}||weekly:${safeDays.join(',')}`;
}

export function parseTaskSchedule(
  rawTimeLabel: string | undefined,
  dayOfWeek?: string
): ParsedTaskSchedule {
  const fallbackDay = normalizeWeekday(dayOfWeek);
  const raw = (rawTimeLabel ?? '').trim();
  const sepIdx = raw.indexOf('||');

  if (sepIdx === -1) {
    return {
      timePart: raw || '18:00',
      scheduleType: 'weekly',
      scheduleDays: [fallbackDay],
      customNote: '',
    };
  }

  const timePart = raw.slice(0, sepIdx).trim() || '18:00';
  const meta = raw.slice(sepIdx + 2).trim();

  if (meta === 'daily') {
    return {
      timePart,
      scheduleType: 'daily',
      scheduleDays: [...WEEKDAYS],
      customNote: '',
    };
  }

  const [head, notePart = ''] = meta.split('|');
  const [kind, daysCsv = ''] = head.split(':');
  const parsedDays = daysCsv
    .split(',')
    .map((d) => d.trim())
    .filter((d): d is WeekdayCode => VALID_WEEKDAY_SET.has(d));

  const scheduleDays = parsedDays.length > 0 ? parsedDays : [fallbackDay];

  if (kind === 'once') {
    return {
      timePart,
      scheduleType: 'once',
      scheduleDays: [scheduleDays[0]],
      customNote: notePart.trim(),
    };
  }

  if (kind === 'custom') {
    return {
      timePart,
      scheduleType: 'custom',
      scheduleDays,
      customNote: notePart.trim(),
    };
  }

  return {
    timePart,
    scheduleType: 'weekly',
    scheduleDays,
    customNote: notePart.trim(),
  };
}

export function doesTaskMatchDay(task: HouseholdTask, day: WeekdayCode): boolean {
  const parsed = parseTaskSchedule(task.timeLabel, task.dayOfWeek);
  if (parsed.scheduleType === 'daily') return true;
  return parsed.scheduleDays.includes(day);
}

export function formatTaskScheduleBadge(
  rawTimeLabel: string | undefined,
  dayOfWeek: string | undefined,
  language: Language
): string {
  const parsed = parseTaskSchedule(rawTimeLabel, dayOfWeek);
  if (parsed.scheduleType === 'daily') {
    return language === 'my' ? 'နေ့စဉ် (Daily)' : 'Daily';
  }
  if (parsed.scheduleType === 'once') {
    const dayText = WEEKDAY_SHORT_LABELS[parsed.scheduleDays[0]][language];
    return language === 'my' ? `၁ ရက်သီးသန့် (${dayText})` : `1 Day Only (${dayText})`;
  }
  if (parsed.scheduleType === 'custom') {
    if (parsed.customNote) {
      return parsed.scheduleDays.length === WEEKDAYS.length
        ? parsed.customNote
        : `${parsed.scheduleDays.map((d) => WEEKDAY_SHORT_LABELS[d][language]).join(', ')} · ${parsed.customNote}`;
    }
    return parsed.scheduleDays.map((d) => WEEKDAY_SHORT_LABELS[d][language]).join(', ');
  }

  const dayList = parsed.scheduleDays.map((d) => WEEKDAY_FULL_LABELS[d][language]).join(', ');
  return language === 'my' ? `အပတ်စဉ် ${dayList}တိုင်း` : `Every ${dayList}`;
}

function toAsciiDigits(text: string): string {
  let out = text;
  for (let i = 0; i < MYANMAR_DIGITS.length; i++) {
    out = out.replaceAll(MYANMAR_DIGITS[i], String(i));
  }
  return out;
}

/**
 * Parses a task time string (e.g. "18:00", "6:00 PM", "ညနေ ၆:၀၀") into minutes since midnight.
 */
export function parseTimeToMinutes(raw: string | undefined): number | null {
  if (!raw) return null;
  const clean = toAsciiDigits(raw).trim();
  const match24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const h = Number(match24[1]);
    const m = Number(match24[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return h * 60 + m;
  }

  const matchClock = clean.match(/(\d{1,2}):(\d{2})/);
  if (matchClock) {
    let h = Number(matchClock[1]);
    const m = Number(matchClock[2]);
    const lower = clean.toLowerCase();
    if (
      (lower.includes('pm') ||
        clean.includes('ညနေ') ||
        clean.includes('ည') ||
        clean.includes('မွန်းလွဲ')) &&
      h < 12
    ) {
      h += 12;
    } else if ((lower.includes('am') || clean.includes('မနက်')) && h === 12) {
      h = 0;
    }
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return h * 60 + m;
  }

  if (clean.includes('မနက်') || clean.toLowerCase().includes('morning')) return 8 * 60;
  if (clean.includes('နေ့လယ်') || clean.toLowerCase().includes('afternoon')) return 13 * 60;
  if (clean.includes('ညနေ') || clean.toLowerCase().includes('evening')) return 18 * 60;
  if (clean.includes('ည') || clean.toLowerCase().includes('night')) return 20 * 60;
  return null;
}

export function formatMinutesAs24h(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return '18:00';
  const clamped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export interface MemberRecommendation {
  member: FamilyMember;
  availableAtTime: boolean;
  fitStatus: 'available' | 'partial' | 'busy_or_rest' | 'outside_slot';
  freeHours: number;
  totalSlotHours: number;
  assignedHoursOnSchedule: number;
  activeTaskCount: number;
  matchingSlotLabel: string | null;
}

export function recommendMembersForTask(params: {
  members: FamilyMember[];
  tasks: HouseholdTask[];
  taskTime: string;
  durationMinutes: number;
  scheduleDays: WeekdayCode[];
  editingTaskId?: string | null;
}): MemberRecommendation[] {
  const { members, tasks, taskTime, durationMinutes, scheduleDays, editingTaskId } = params;
  const targetStart = parseTimeToMinutes(taskTime);
  const safeDuration = Math.max(5, Number(durationMinutes) || 20);
  const targetEnd = targetStart !== null ? targetStart + safeDuration : null;
  const targetDaysSet = new Set<WeekdayCode>(scheduleDays.length > 0 ? scheduleDays : ['Mon']);

  const recommendations = members.map((member): MemberRecommendation => {
    const slots = member.availableSlots ?? [];
    let totalSlotMinutes = 0;
    let exactMatch = false;
    let partialMatch = false;
    let matchingSlotLabel: string | null = null;

    for (const slot of slots) {
      const fromMin = parseTimeToMinutes(slot.from);
      const toMin = parseTimeToMinutes(slot.to);
      if (fromMin === null || toMin === null || toMin <= fromMin) continue;
      totalSlotMinutes += toMin - fromMin;

      if (targetStart !== null && targetEnd !== null) {
        if (targetStart >= fromMin && targetEnd <= toMin) {
          exactMatch = true;
          matchingSlotLabel = `${slot.from}–${slot.to}`;
        } else if (targetStart < toMin && targetEnd > fromMin) {
          partialMatch = true;
          if (!matchingSlotLabel) matchingSlotLabel = `${slot.from}–${slot.to}`;
        }
      }
    }

    const activeTasks = tasks.filter(
      (item) =>
        item.assigneeId === member.id &&
        item.status !== 'completed' &&
        item.id !== editingTaskId
    );

    const overlappingTasks = activeTasks.filter((item) => {
      const parsed = parseTaskSchedule(item.timeLabel, item.dayOfWeek);
      if (parsed.scheduleType === 'daily') return true;
      return parsed.scheduleDays.some((d) => targetDaysSet.has(d));
    });

    const assignedMinutesOnSchedule = overlappingTasks.reduce(
      (sum, item) => sum + (Number(item.durationMinutes) || 0),
      0
    );

    const totalSlotHours = Number((totalSlotMinutes / 60).toFixed(1));
    const assignedHoursOnSchedule = Number((assignedMinutesOnSchedule / 60).toFixed(1));

    const isRestingOrBusy =
      Boolean(member.isRestDay) ||
      member.availability === 'rest' ||
      member.availability === 'busy';

    if (isRestingOrBusy) {
      return {
        member,
        availableAtTime: false,
        fitStatus: 'busy_or_rest',
        freeHours: 0,
        totalSlotHours,
        assignedHoursOnSchedule,
        activeTaskCount: activeTasks.length,
        matchingSlotLabel: null,
      };
    }

    const rawFreeHours = Math.max(0, (totalSlotMinutes - assignedMinutesOnSchedule) / 60);
    const freeHours = Number(rawFreeHours.toFixed(1));

    if (slots.length === 0) {
      return {
        member,
        availableAtTime: member.availability === 'available' || member.availability === 'partially',
        fitStatus: member.availability === 'available' ? 'partial' : 'outside_slot',
        freeHours,
        totalSlotHours,
        assignedHoursOnSchedule,
        activeTaskCount: activeTasks.length,
        matchingSlotLabel: null,
      };
    }

    if (targetStart === null) {
      const hasFree = totalSlotMinutes > 0 && freeHours > 0;
      return {
        member,
        availableAtTime: hasFree,
        fitStatus: hasFree ? 'available' : 'outside_slot',
        freeHours,
        totalSlotHours,
        assignedHoursOnSchedule,
        activeTaskCount: activeTasks.length,
        matchingSlotLabel: slots[0] ? `${slots[0].from}–${slots[0].to}` : null,
      };
    }

    if (exactMatch) {
      return {
        member,
        availableAtTime: true,
        fitStatus: 'available',
        freeHours,
        totalSlotHours,
        assignedHoursOnSchedule,
        activeTaskCount: activeTasks.length,
        matchingSlotLabel,
      };
    }

    if (partialMatch) {
      return {
        member,
        availableAtTime: true,
        fitStatus: 'partial',
        freeHours,
        totalSlotHours,
        assignedHoursOnSchedule,
        activeTaskCount: activeTasks.length,
        matchingSlotLabel,
      };
    }

    return {
      member,
      availableAtTime: false,
      fitStatus: 'outside_slot',
      freeHours,
      totalSlotHours,
      assignedHoursOnSchedule,
      activeTaskCount: activeTasks.length,
      matchingSlotLabel: null,
    };
  });

  const rankTier = (rec: MemberRecommendation): number => {
    if (rec.fitStatus === 'available') return 3;
    if (rec.fitStatus === 'partial') return 2;
    if (rec.fitStatus === 'outside_slot') return 1;
    return 0;
  };

  return recommendations.sort((a, b) => {
    const tierDiff = rankTier(b) - rankTier(a);
    if (tierDiff !== 0) return tierDiff;
    if (b.freeHours !== a.freeHours) return b.freeHours - a.freeHours;
    return a.activeTaskCount - b.activeTaskCount;
  });
}
