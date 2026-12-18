import React from 'react';
import {
  TASK_CATEGORY_LABELS,
  TRANSLATIONS,
  formatDigits,
  localizeTimeLabel,
  type Language,
} from '../i18n/translations';
import type {
  AppView,
  AuthUser,
  FamilyLocationShare,
  FamilyMember,
  HouseholdTask,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from '../types';
import {
  SENIOR_MOM_POINT_THRESHOLD,
  computeHouseholdAchievements,
  getChildPointTier,
} from '../utils/achievements';
import {
  WEEKDAYS,
  WEEKDAY_FULL_LABELS,
  WEEKDAY_SHORT_LABELS,
  doesTaskMatchDay,
  encodeTaskTimeAndSchedule,
  formatMinutesAs24h,
  formatTaskScheduleBadge,
  parseTaskSchedule,
  parseTimeToMinutes,
  recommendMembersForTask,
  type TaskScheduleType,
  type WeekdayCode,
} from '../utils/taskSchedule';
import { Avatar } from './Avatar';
import { LocationShareCard } from './LocationShareCard';

interface HouseholdViewProps {
  language: Language;
  tasks: HouseholdTask[];
  members: FamilyMember[];
  currentUser: FamilyMember | null;
  authUser: AuthUser | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (view: AppView) => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onUpdateTask: (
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
  ) => void;
  onCreateTask: (task: Omit<HouseholdTask, 'id'>) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleRestDay: (memberId: string, desiredRest?: boolean) => void;
  onOpenProfile: () => void;
  locations: FamilyLocationShare[];
  onShareLocation: (payload: {
    lat: number;
    lng: number;
    accuracyMeters?: number;
    isLive: boolean;
    durationMinutes?: number;
    note?: string;
    triggerAlert?: boolean;
  }) => Promise<void>;
  onStopLiveLocation: () => Promise<void>;
  onRefreshLocations: () => void;
}

type TaskViewMode = 'kanban' | 'list' | 'calendar';

const CATEGORIES: ('All' | TaskCategory)[] = [
  'All',
  'Cleaning',
  'Cooking',
  'Laundry',
  'Shopping',
];

const PRIORITY_LABELS: Record<TaskPriority, { my: string; en: string }> = {
  'High Priority': { my: 'အရေးကြီး', en: 'High' },
  Medium: { my: 'ပုံမှန်', en: 'Medium' },
  Low: { my: 'သာမန်', en: 'Low' },
};

export const HouseholdView: React.FC<HouseholdViewProps> = ({
  language,
  tasks,
  members,
  currentUser,
  authUser,
  searchQuery,
  onSearchChange,
  onNavigate,
  onUpdateTaskStatus,
  onUpdateTask,
  onCreateTask,
  onDeleteTask,
  onToggleRestDay,
  onOpenProfile,
  locations,
  onShareLocation,
  onStopLiveLocation,
  onRefreshLocations,
}) => {
  const t = TRANSLATIONS[language];

  const [viewMode, setViewMode] = React.useState<TaskViewMode>('kanban');
  const [taskScope, setTaskScope] = React.useState<'all' | 'mine'>('all');
  const [selectedCategory, setSelectedCategory] = React.useState<'All' | TaskCategory>('All');
  const [isTaskModalOpen, setIsTaskModalOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<HouseholdTask | null>(null);

  const effectiveRole = authUser?.role ?? currentUser?.systemRole ?? 'member';
  const canManageAllMembers = effectiveRole === 'mother' || effectiveRole === 'admin';
  const isMemberOnly = !canManageAllMembers;

  const achievements = React.useMemo(
    () => computeHouseholdAchievements(members, tasks),
    [members, tasks]
  );
  const childLeaderboard = React.useMemo(
    () =>
      members
        .filter((m) => m.systemRole === 'member')
        .map((m) => ({
          member: m,
          points: achievements.pointsByMemberId[m.id] ?? 0,
        }))
        .sort((a, b) => b.points - a.points),
    [achievements.pointsByMemberId, members]
  );

  // Task Modal Form State
  const [newTitle, setNewTitle] = React.useState('');
  const [newCategory, setNewCategory] = React.useState<TaskCategory>('Cleaning');
  const [newPriority, setNewPriority] = React.useState<TaskPriority>('Medium');
  const [newAssigneeId, setNewAssigneeId] = React.useState(
    currentUser?.id ?? members[0]?.id ?? ''
  );
  const [scheduleType, setScheduleType] = React.useState<TaskScheduleType>('weekly');
  const [scheduleDays, setScheduleDays] = React.useState<WeekdayCode[]>(['Mon']);
  const [customScheduleNote, setCustomScheduleNote] = React.useState('');
  const [newTime, setNewTime] = React.useState('18:00');
  const [newDuration, setNewDuration] = React.useState(20);
  const [formError, setFormError] = React.useState('');

  React.useEffect(() => {
    if (!canManageAllMembers && currentUser?.id) {
      setNewAssigneeId(currentUser.id);
      return;
    }
    if (members.length > 0 && !members.some((m) => m.id === newAssigneeId)) {
      setNewAssigneeId(members[0].id);
    } else if (members.length === 0) {
      setNewAssigneeId('');
    }
  }, [members, newAssigneeId, canManageAllMembers, currentUser]);

  const activeMemberId = currentUser?.id ?? authUser?.memberId ?? authUser?.id ?? '';

  const isMyTask = React.useCallback(
    (task: HouseholdTask) => Boolean(activeMemberId && task.assigneeId === activeMemberId),
    [activeMemberId]
  );

  const canDeleteTask = React.useCallback(
    (task: HouseholdTask) => canManageAllMembers || isMyTask(task),
    [canManageAllMembers, isMyTask]
  );

  const recommendations = React.useMemo(
    () =>
      recommendMembersForTask({
        members,
        tasks,
        taskTime: newTime,
        durationMinutes: newDuration,
        scheduleDays: scheduleType === 'daily' ? [...WEEKDAYS] : scheduleDays,
        editingTaskId: editingTask?.id ?? null,
      }),
    [members, tasks, newTime, newDuration, scheduleType, scheduleDays, editingTask]
  );

  const openAddTaskModal = () => {
    setEditingTask(null);
    setNewTitle('');
    setNewCategory('Cleaning');
    setNewPriority('Medium');
    setScheduleType('weekly');
    setScheduleDays(['Mon']);
    setCustomScheduleNote('');
    setNewTime('18:00');
    setNewDuration(20);
    setFormError('');
    const initialRecs = recommendMembersForTask({
      members,
      tasks,
      taskTime: '18:00',
      durationMinutes: 20,
      scheduleDays: ['Mon'],
    });
    setNewAssigneeId(initialRecs[0]?.member.id ?? members[0]?.id ?? '');
    setIsTaskModalOpen(true);
  };

  const openEditTaskModal = (task: HouseholdTask) => {
    const parsed = parseTaskSchedule(task.timeLabel, task.dayOfWeek);
    setEditingTask(task);
    setNewTitle(task.title);
    setNewCategory(task.category);
    setNewPriority(task.priority);
    setNewAssigneeId(task.assigneeId);
    setScheduleType(parsed.scheduleType);
    setScheduleDays(parsed.scheduleDays);
    setCustomScheduleNote(parsed.customNote);
    setNewTime(formatMinutesAs24h(parseTimeToMinutes(parsed.timePart)));
    setNewDuration(task.durationMinutes || 20);
    setFormError('');
    setIsTaskModalOpen(true);
  };

  const filteredTasks = React.useMemo(() => {
    return tasks.filter((task) => {
      if (taskScope === 'mine' && !isMyTask(task)) return false;
      if (selectedCategory !== 'All' && task.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const assignee = members.find((m) => m.id === task.assigneeId);
        return (
          task.title.toLowerCase().includes(q) ||
          task.category.toLowerCase().includes(q) ||
          TASK_CATEGORY_LABELS[task.category][language].toLowerCase().includes(q) ||
          formatTaskScheduleBadge(task.timeLabel, task.dayOfWeek, language)
            .toLowerCase()
            .includes(q) ||
          (assignee?.name.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [tasks, taskScope, isMyTask, selectedCategory, searchQuery, members, language]);

  const pendingTasks = filteredTasks.filter((task) => task.status === 'pending');
  const inProgressTasks = filteredTasks.filter((task) => task.status === 'in-progress');
  const completedTasks = filteredTasks.filter((task) => task.status === 'completed');

  const totalCount = tasks.length;
  const inProgressCount = tasks.filter((task) => task.status === 'in-progress').length;
  const completedCount = tasks.filter((task) => task.status === 'completed').length;
  const weeklyPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const getMember = (id: string) => members.find((m) => m.id === id);
  const memberFallback = language === 'my' ? 'မိသားစုဝင်' : 'Member';

  const [restTargetId, setRestTargetId] = React.useState<string>(
    currentUser?.id ?? members[0]?.id ?? ''
  );

  React.useEffect(() => {
    if (currentUser?.id && (!restTargetId || !members.some((m) => m.id === restTargetId))) {
      setRestTargetId(currentUser.id);
    } else if (!restTargetId && members[0]?.id) {
      setRestTargetId(members[0].id);
    }
  }, [currentUser, members, restTargetId]);

  const fallbackRestMember = authUser
    ? {
        id: authUser.memberId || authUser.id,
        name: authUser.name,
        avatarKey: authUser.avatarKey,
        isRestDay: false,
      }
    : null;

  const restTargetMember = canManageAllMembers
    ? getMember(restTargetId) ?? currentUser ?? members[0] ?? fallbackRestMember
    : currentUser ?? fallbackRestMember;

  const handleToggleCustomDay = (day: WeekdayCode) => {
    setScheduleDays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      return [...prev, day];
    });
  };

  const handleTaskModalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetAssigneeId = canManageAllMembers ? newAssigneeId : currentUser?.id ?? '';
    if (!targetAssigneeId) {
      setFormError(
        language === 'my'
          ? 'တာဝန်ပေးရန် မိသားစုဝင်တစ်ဦး ရွေးချယ်ပါ။'
          : 'Please select a family member before saving the task.'
      );
      return;
    }
    if (!newTitle.trim()) {
      setFormError(
        language === 'my' ? 'တာဝန်အမည်ကို ရေးသားပေးပါ။' : 'Please enter a task name.'
      );
      return;
    }

    const effectiveDays: WeekdayCode[] =
      scheduleType === 'daily'
        ? [...WEEKDAYS]
        : scheduleDays.length > 0
        ? scheduleDays
        : ['Mon'];

    const encodedTime = encodeTaskTimeAndSchedule({
      timePart: newTime || '18:00',
      scheduleType,
      scheduleDays: effectiveDays,
      customNote: scheduleType === 'custom' ? customScheduleNote : '',
    });

    const primaryDay = effectiveDays[0] ?? 'Mon';

    if (editingTask) {
      onUpdateTask(editingTask.id, {
        title: newTitle.trim(),
        category: newCategory,
        priority: newPriority,
        timeLabel: encodedTime,
        durationMinutes: Math.max(5, Math.min(300, Number(newDuration) || 20)),
        assigneeId: targetAssigneeId,
        dayOfWeek: primaryDay,
      });
    } else {
      onCreateTask({
        title: newTitle.trim(),
        category: newCategory,
        priority: newPriority,
        status: 'pending',
        timeLabel: encodedTime,
        durationMinutes: Math.max(5, Math.min(300, Number(newDuration) || 20)),
        assigneeId: targetAssigneeId,
        dayOfWeek: primaryDay,
      });
    }

    setNewTitle('');
    setFormError('');
    setEditingTask(null);
    setIsTaskModalOpen(false);
  };

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 md:px-8 py-6 flex flex-col gap-6 pb-24 md:pb-12">
      {/* Header + Tasks / Family History Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            {t.householdTitle}
          </h1>
          {members.length > 0 && (
            <p className="text-body-md text-light-on-surface-variant">
              {language === 'my'
                ? `${members[0].name} ${t.familySuffix} · မိသားစုဝင် ${formatDigits(
                    members.length,
                    language
                  )} ဦး`
                : `${members[0].name} ${t.familySuffix} · ${members.length} members`}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-light-surface-container border border-light-outline-variant max-w-full">
            <button
              type="button"
              className="px-3 py-1.5 rounded-lg bg-active-nav-pill font-label text-label-md font-semibold shadow-xs"
            >
              {t.tasksTabBoard}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="px-3 py-1.5 rounded-lg text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md cursor-pointer"
            >
              {t.tasksTabHistory}
            </button>
          </div>

          {!isMemberOnly && (
            <button
              type="button"
              onClick={openAddTaskModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-md font-semibold transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add_task
              </span>
              <span>{t.addTaskBtn}</span>
            </button>
          )}
        </div>
      </div>

      {!isMemberOnly && members.length === 0 && (
        <div className="bg-warning-container text-on-warning-container border border-light-outline-variant rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-body-md">{t.needMemberForTasks}</span>
          <button
            type="button"
            onClick={onOpenProfile}
            className="self-start sm:self-auto px-4 py-2 rounded-xl bg-white text-light-on-surface font-label text-label-md shrink-0 cursor-pointer"
          >
            {t.addMemberBtn}
          </button>
        </div>
      )}

      {/* 4 Clean KPI Metrics */}
      <section
        aria-label="Household summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        <div className="bg-white border border-light-outline-variant rounded-2xl p-4 shadow-card flex flex-col gap-1">
          <span className="text-label-md text-light-on-surface-variant">{t.kpiTotalTasks}</span>
          <span className="font-display text-headline-md text-light-on-surface tabular-nums">
            {formatDigits(totalCount, language)}
          </span>
        </div>
        <div className="bg-white border border-light-outline-variant rounded-2xl p-4 shadow-card flex flex-col gap-1">
          <span className="text-label-md text-light-on-surface-variant">{t.kpiInProgress}</span>
          <span className="font-display text-headline-md text-[#B77D24] tabular-nums">
            {formatDigits(inProgressCount, language)}
          </span>
        </div>
        <div className="bg-white border border-light-outline-variant rounded-2xl p-4 shadow-card flex flex-col gap-1">
          <span className="text-label-md text-light-on-surface-variant">{t.kpiCompleted}</span>
          <span className="font-display text-headline-md text-[#3F8A68] tabular-nums">
            {formatDigits(completedCount, language)}
          </span>
        </div>
        <div className="bg-gradient-to-br from-[#FAD7DF]/55 to-[#F5E5D3]/85 border border-light-outline-variant rounded-2xl p-4 shadow-card flex flex-col gap-1">
          <span className="text-label-md text-[#6A2B3E]">{t.kpiWeeklyRate}</span>
          <span className="font-display text-headline-md text-[#1E2A26] tabular-nums">
            {formatDigits(weeklyPct, language)}%
          </span>
        </div>
      </section>

      {/* Task Points & Mother Senior Mom Achievement Card */}
      {childLeaderboard.length > 0 && (
        <section
          aria-label="Family task points and achievements"
          className="rounded-2xl bg-white border border-light-outline-variant p-4 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0 lg:max-w-md">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
                achievements.hasSeniorMomBadge
                  ? 'bg-gradient-to-br from-[#265C52] via-[#3F8A68] to-[#E8B86B] text-white'
                  : 'bg-[#FCF0D8] text-[#6E4A10]'
              }`}
            >
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                workspace_premium
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-title-md font-bold text-light-on-surface">
                  {achievements.hasSeniorMomBadge
                    ? language === 'my'
                      ? 'Senior Mom ဂုဏ်ထူးဆောင်တံဆိပ် ရရှိပြီးပါပြီ'
                      : 'Senior Mom Badge Unlocked!'
                    : language === 'my'
                    ? 'Senior Mom တံဆိပ် ရရှိရန် တာဝန်အမှတ်စုစည်းမှု'
                    : 'Earn the Senior Mom Forum Badge'}
                </h2>
                {achievements.hasSeniorMomBadge && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#265C52] to-[#3F8A68] text-white text-[10px] font-label font-bold">
                    <span className="material-symbols-outlined text-[12px]">verified</span>
                    Senior Mom
                  </span>
                )}
              </div>
              <p className="text-[12px] text-light-on-surface-variant mt-0.5">
                {achievements.hasSeniorMomBadge
                  ? language === 'my'
                    ? 'သင့်ကလေးများ တာဝန်အမှတ် ၅ မှတ်ပြည့်မြောက်ပြီဖြစ်၍ ဖိုရမ်တွင် ယုံကြည်စိတ်ချရသော Senior Mom အဖြစ် ပြသနေပါပြီ။'
                    : 'Your child reached 5+ Task Points — other mothers see your trusted Senior Mom badge in the Forum.'
                  : language === 'my'
                  ? `ကလေးတစ်ဦး တာဝန် ၁ ခုပြီးတိုင်း +၁ မှတ်ရရှိပြီး ${formatDigits(SENIOR_MOM_POINT_THRESHOLD, 'my')} မှတ်ပြည့်လျှင် အမေက Senior Mom တံဆိပ် ရရှိပါမည်။`
                  : `Kids earn +1 Task Point per completed task. Reach ${SENIOR_MOM_POINT_THRESHOLD} pts to unlock Mother's Senior Mom trust badge!`}
              </p>

              {!achievements.hasSeniorMomBadge && (
                <div className="mt-2 flex items-center gap-2">
                  <div className="flex-1 h-2 rounded-full bg-light-surface-container overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#265C52] to-[#D96B83] transition-all duration-300"
                      style={{ width: `${achievements.progressPercent}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-label font-bold text-[#265C52] tabular-nums shrink-0">
                    {formatDigits(achievements.highestChildPoints, language)} /{' '}
                    {formatDigits(SENIOR_MOM_POINT_THRESHOLD, language)}{' '}
                    {language === 'my' ? 'မှတ်' : 'pts'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {childLeaderboard.map(({ member, points }) => {
              const tier = getChildPointTier(points, language);
              return (
                <div
                  key={member.id}
                  className="px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex items-center gap-2.5"
                >
                  <Avatar avatarKey={member.avatarKey} alt={member.name} className="w-7 h-7" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-label text-label-md font-semibold text-light-on-surface truncate">
                        {member.name}
                      </span>
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#FCF0D8] text-[#6E4A10] text-[10px] font-label font-bold tabular-nums">
                        <span className="material-symbols-outlined text-[12px]">star</span>
                        {formatDigits(points, language)} {language === 'my' ? 'မှတ်' : 'pt'}
                      </span>
                    </div>
                    {tier && (
                      <span
                        className={`inline-flex items-center gap-0.5 mt-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-label font-semibold ${tier.tone}`}
                      >
                        <span className="material-symbols-outlined text-[11px]">{tier.icon}</span>
                        {tier.label}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Toolbar: View Mode + Search + Category Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Task views"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-light-surface-container border border-light-outline-variant"
          >
            {[
              { id: 'kanban' as const, icon: 'view_kanban', label: t.viewKanban },
              { id: 'list' as const, icon: 'view_list', label: t.viewList },
              { id: 'calendar' as const, icon: 'calendar_month', label: t.viewCalendar },
            ].map((tab) => {
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-active-nav-pill font-semibold shadow-xs'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Task ownership filter"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-light-surface-container border border-light-outline-variant"
          >
            {[
              { id: 'all' as const, label: t.allFamilyTasks },
              { id: 'mine' as const, label: t.myTasksOnly },
            ].map((scope) => {
              const active = taskScope === scope.id;
              return (
                <button
                  key={scope.id}
                  type="button"
                  onClick={() => setTaskScope(scope.id)}
                  className={`px-3 py-1.5 rounded-lg font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-active-nav-pill font-semibold shadow-xs'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {scope.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl font-label text-label-md transition-colors cursor-pointer border ${
                    active
                      ? 'tag-pill border-[#D96B83]/40 font-semibold'
                      : 'bg-white border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {cat === 'All' ? t.allLabel : TASK_CATEGORY_LABELS[cat][language]}
                </button>
              );
            })}
          </div>
        </div>

        <label className="relative block w-full lg:w-64 shrink-0">
          <span
            className="material-symbols-outlined text-title-md text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F2F5EC] border border-light-outline-variant text-body-md text-light-on-surface focus:bg-white focus:border-light-primary focus:outline-none"
          />
        </label>
      </div>

      {/* Kanban Board View */}
      {viewMode === 'kanban' && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
          {/* Pending Column */}
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-title text-title-md text-light-on-surface">{t.colPending}</h2>
              <span className="text-label-md text-light-on-surface-variant tabular-nums">
                {formatDigits(pendingTasks.length, language)}
              </span>
            </div>

            {pendingTasks.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant py-4 px-1">
                {t.noPendingTasks}
              </p>
            ) : (
              pendingTasks.map((task) => {
                const member = getMember(task.assigneeId);
                const mine = isMyTask(task);
                const allowDelete = canDeleteTask(task);
                const schedBadge = formatTaskScheduleBadge(task.timeLabel, task.dayOfWeek, language);
                return (
                  <article
                    key={task.id}
                    className={`bg-white border rounded-2xl p-4 shadow-card flex flex-col gap-3 ${
                      mine ? 'border-[#265C52]/40' : 'border-light-outline-variant'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-label-sm text-light-on-surface-variant">
                        {TASK_CATEGORY_LABELS[task.category][language]} ·{' '}
                        <span
                          className={
                            task.priority === 'High Priority' ? 'text-error font-semibold' : ''
                          }
                        >
                          {PRIORITY_LABELS[task.priority][language]}
                        </span>
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {mine && (
                          <span className="px-2 py-0.5 rounded-full tag-pill text-[11px] font-label font-semibold">
                            {t.yourTaskBadge}
                          </span>
                        )}
                        {canManageAllMembers && (
                          <button
                            type="button"
                            onClick={() => openEditTaskModal(task)}
                            aria-label={`Edit ${task.title}`}
                            title={language === 'my' ? 'ပြင်ဆင် / ပြန်ခွဲမယ်' : 'Edit & Reassign'}
                            className="p-1 rounded-lg text-light-on-surface-variant hover:text-[#265C52] cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                              edit
                            </span>
                          </button>
                        )}
                        {allowDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            aria-label={`Delete ${task.title}`}
                            className="p-1 rounded-lg text-light-on-surface-variant hover:text-error cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface">{task.title}</h3>
                    <div className="flex flex-wrap items-center gap-1.5 text-label-sm text-light-on-surface-variant tabular-nums">
                      <span className="px-2 py-0.5 rounded-lg bg-[#F2F5EC] border border-[#E4E8DA] text-[#1E2A26] font-label">
                        {schedBadge}
                      </span>
                      <span>
                        {localizeTimeLabel(task.timeLabel, language)} ·{' '}
                        {formatDigits(task.durationMinutes, language)} {t.minutesUnit}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between pt-2.5 border-t border-light-outline-variant gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar
                          avatarKey={member?.avatarKey ?? 'thiri'}
                          alt={member?.name ?? memberFallback}
                          className="w-7 h-7"
                        />
                        <span className="text-label-md text-light-on-surface truncate">
                          {member?.name ?? memberFallback}
                        </span>
                      </div>
                      {mine ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateTaskStatus(task.id, 'in-progress')}
                            className="px-2.5 py-1 rounded-lg bg-light-surface-container text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-high cursor-pointer"
                          >
                            {t.startBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateTaskStatus(task.id, 'completed')}
                            className="px-2.5 py-1 rounded-lg bg-[#265C52] hover:bg-[#1B463E] text-white font-label text-label-sm cursor-pointer"
                          >
                            {t.completeBtn}
                          </button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F2F5EC] text-[#62706A] font-label text-[11px]">
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            visibility
                          </span>
                          <span>{t.viewOnlyBadge}</span>
                        </span>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* In Progress Column */}
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-title text-title-md text-light-on-surface">{t.colInProgress}</h2>
              <span className="text-label-md text-warning font-semibold tabular-nums">
                {formatDigits(inProgressTasks.length, language)}
              </span>
            </div>

            {inProgressTasks.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant py-4 px-1">
                {t.noInProgressTasks}
              </p>
            ) : (
              inProgressTasks.map((task) => {
                const member = getMember(task.assigneeId);
                const mine = isMyTask(task);
                const allowDelete = canDeleteTask(task);
                const schedBadge = formatTaskScheduleBadge(task.timeLabel, task.dayOfWeek, language);
                return (
                  <article
                    key={task.id}
                    className={`bg-white border rounded-2xl p-4 shadow-card flex flex-col gap-3 ${
                      mine ? 'border-[#265C52]/40' : 'border-light-outline-variant'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-label-sm text-light-on-surface-variant">
                        {TASK_CATEGORY_LABELS[task.category][language]} ·{' '}
                        <span className="text-warning font-semibold">{t.kpiInProgress}</span>
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {mine && (
                          <span className="px-2 py-0.5 rounded-full tag-pill text-[11px] font-label font-semibold">
                            {t.yourTaskBadge}
                          </span>
                        )}
                        {canManageAllMembers && (
                          <button
                            type="button"
                            onClick={() => openEditTaskModal(task)}
                            aria-label={`Edit ${task.title}`}
                            title={language === 'my' ? 'ပြင်ဆင် / ပြန်ခွဲမယ်' : 'Edit & Reassign'}
                            className="p-1 rounded-lg text-light-on-surface-variant hover:text-[#265C52] cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                              edit
                            </span>
                          </button>
                        )}
                        {allowDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            aria-label={`Delete ${task.title}`}
                            className="p-1 rounded-lg text-light-on-surface-variant hover:text-error cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface">{task.title}</h3>
                    <div className="flex flex-wrap items-center gap-1.5 text-label-sm text-light-on-surface-variant tabular-nums">
                      <span className="px-2 py-0.5 rounded-lg bg-[#F2F5EC] border border-[#E4E8DA] text-[#1E2A26] font-label">
                        {schedBadge}
                      </span>
                      <span>
                        {localizeTimeLabel(task.timeLabel, language)} ·{' '}
                        {formatDigits(task.durationMinutes, language)} {t.minutesUnit}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between pt-2.5 border-t border-light-outline-variant gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar
                          avatarKey={member?.avatarKey ?? 'thiri'}
                          alt={member?.name ?? memberFallback}
                          className="w-7 h-7"
                        />
                        <span className="text-label-md text-light-on-surface truncate">
                          {member?.name ?? memberFallback}
                        </span>
                      </div>
                      {mine ? (
                        <button
                          type="button"
                          onClick={() => onUpdateTaskStatus(task.id, 'completed')}
                          className="px-3 py-1 rounded-lg bg-[#265C52] hover:bg-[#1B463E] text-white font-label text-label-sm cursor-pointer shrink-0"
                        >
                          {t.completeBtn}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F2F5EC] text-[#62706A] font-label text-[11px]">
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            visibility
                          </span>
                          <span>{t.viewOnlyBadge}</span>
                        </span>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Completed Column */}
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-title text-title-md text-light-on-surface">{t.colCompleted}</h2>
              <span className="text-label-md text-success font-semibold tabular-nums">
                {formatDigits(completedTasks.length, language)}
              </span>
            </div>

            {completedTasks.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant py-4 px-1">
                {t.noCompletedTasks}
              </p>
            ) : (
              completedTasks.map((task) => {
                const member = getMember(task.assigneeId);
                const mine = isMyTask(task);
                const allowDelete = canDeleteTask(task);
                const schedBadge = formatTaskScheduleBadge(task.timeLabel, task.dayOfWeek, language);
                return (
                  <article
                    key={task.id}
                    className={`bg-white border rounded-2xl p-4 shadow-card flex flex-col gap-2.5 opacity-90 ${
                      mine ? 'border-[#3F8A68]/40' : 'border-light-outline-variant'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-label-sm text-success font-semibold">
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          check_circle
                        </span>
                        {t.completedBadge}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {mine && (
                          <span className="px-2 py-0.5 rounded-full tag-pill text-[11px] font-label font-semibold">
                            {t.yourTaskBadge}
                          </span>
                        )}
                        {canManageAllMembers && (
                          <button
                            type="button"
                            onClick={() => openEditTaskModal(task)}
                            aria-label={`Edit ${task.title}`}
                            title={language === 'my' ? 'ပြင်ဆင် / ပြန်ခွဲမယ်' : 'Edit & Reassign'}
                            className="p-1 rounded-lg text-light-on-surface-variant hover:text-[#265C52] cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                              edit
                            </span>
                          </button>
                        )}
                        {allowDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            aria-label={`Delete ${task.title}`}
                            className="p-1 rounded-lg text-light-on-surface-variant hover:text-error cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface line-through">
                      {task.title}
                    </h3>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="text-label-md text-light-on-surface-variant">
                        {member?.name ?? memberFallback} · {schedBadge} ·{' '}
                        {localizeTimeLabel(task.timeLabel, language)}
                      </p>
                      {mine ? (
                        <button
                          type="button"
                          onClick={() => onUpdateTaskStatus(task.id, 'pending')}
                          className="text-label-sm text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                        >
                          {t.reopenBtn}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#62706A] font-label">
                          {t.viewOnlyBadge}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <section className="bg-white border border-light-outline-variant rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-light-outline-variant flex items-center justify-between">
            <span className="font-title text-title-md text-light-on-surface">{t.listViewTitle}</span>
            <span className="text-label-md text-light-on-surface-variant tabular-nums">
              {t.totalWord} {formatDigits(filteredTasks.length, language)}
            </span>
          </div>
          {filteredTasks.length === 0 ? (
            <div className="p-10 text-center text-body-md text-light-on-surface-variant">
              {t.noTasksList}
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {filteredTasks.map((task) => {
                const member = getMember(task.assigneeId);
                const mine = isMyTask(task);
                const allowDelete = canDeleteTask(task);
                const schedBadge = formatTaskScheduleBadge(task.timeLabel, task.dayOfWeek, language);
                const statusLabel =
                  task.status === 'completed'
                    ? t.colCompleted
                    : task.status === 'in-progress'
                    ? t.colInProgress
                    : t.colPending;
                return (
                  <div
                    key={task.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-light-surface-container-low"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        avatarKey={member?.avatarKey ?? 'thiri'}
                        alt={member?.name ?? memberFallback}
                        className="w-9 h-9"
                      />
                      <div className="flex flex-col min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-title text-title-md text-light-on-surface ${
                              task.status === 'completed' ? 'line-through opacity-75' : ''
                            }`}
                          >
                            {task.title}
                          </span>
                          {mine && (
                            <span className="px-2 py-0.5 rounded-full tag-pill text-[11px] font-label font-semibold">
                              {t.yourTaskBadge}
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-lg bg-[#F2F5EC] border border-[#E4E8DA] text-[11px] font-label text-[#1E2A26]">
                            {schedBadge}
                          </span>
                        </div>
                        <span className="text-label-md text-light-on-surface-variant">
                          {member?.name ?? memberFallback} ·{' '}
                          {localizeTimeLabel(task.timeLabel, language)} ·{' '}
                          {formatDigits(task.durationMinutes, language)} {t.minutesUnit}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {mine ? (
                        <select
                          aria-label={`Change status for ${task.title}`}
                          value={task.status}
                          onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as TaskStatus)}
                          className="px-3 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
                        >
                          <option value="pending">{t.colPending}</option>
                          <option value="in-progress">{t.colInProgress}</option>
                          <option value="completed">{t.colCompleted}</option>
                        </select>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F2F5EC] border border-light-outline-variant font-label text-label-sm text-[#62706A]">
                          <span>{statusLabel}</span>
                          <span>·</span>
                          <span>{t.viewOnlyBadge}</span>
                        </span>
                      )}
                      {canManageAllMembers && (
                        <button
                          type="button"
                          onClick={() => openEditTaskModal(task)}
                          aria-label={`Edit ${task.title}`}
                          className="p-1.5 rounded-xl text-light-on-surface-variant hover:text-[#265C52] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            edit
                          </span>
                        </button>
                      )}
                      {allowDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`Delete ${task.title}`}
                          className="p-1.5 rounded-xl text-light-on-surface-variant hover:text-error cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Calendar View */}
      {viewMode === 'calendar' && (
        <section className="bg-white border border-light-outline-variant rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-light-outline-variant">
            <span className="font-title text-title-md text-light-on-surface">
              {t.weeklyCalendarTitle}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-px bg-light-outline-variant">
            {WEEKDAYS.map((day) => {
              const dayTasks = filteredTasks.filter((task) => doesTaskMatchDay(task, day));
              return (
                <div
                  key={day}
                  className="bg-white p-3.5 flex flex-col gap-2.5 min-h-36 sm:min-h-40"
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-light-outline-variant">
                    <span className="font-label text-label-md font-semibold text-light-on-surface">
                      {WEEKDAY_SHORT_LABELS[day][language]}
                    </span>
                    <span className="text-label-sm text-light-on-surface-variant tabular-nums">
                      {formatDigits(dayTasks.length, language)}
                    </span>
                  </div>
                  {dayTasks.length === 0 ? (
                    <span className="text-label-sm text-light-on-surface-variant">
                      {t.noTasksDay}
                    </span>
                  ) : (
                    dayTasks.map((task) => {
                      const member = getMember(task.assigneeId);
                      const mine = isMyTask(task);
                      const cardClass = `text-left p-2.5 rounded-xl border flex flex-col gap-1 ${
                        task.status === 'completed'
                          ? 'bg-success-container/50 border-success/30'
                          : mine
                          ? 'bg-light-surface-container-low border-[#265C52]/35 hover:border-light-primary'
                          : 'bg-[#F7F6EF]/70 border-light-outline-variant'
                      }`;
                      return (
                        <div key={`${day}-${task.id}`} className={cardClass}>
                          <div className="flex items-start justify-between gap-1">
                            {mine ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateTaskStatus(
                                    task.id,
                                    task.status === 'completed' ? 'pending' : 'completed'
                                  )
                                }
                                className={`text-left font-label text-label-sm font-semibold text-light-on-surface cursor-pointer ${
                                  task.status === 'completed' ? 'line-through' : ''
                                }`}
                              >
                                {task.title}
                              </button>
                            ) : (
                              <span
                                className={`font-label text-label-sm font-semibold text-light-on-surface ${
                                  task.status === 'completed' ? 'line-through' : ''
                                }`}
                              >
                                {task.title}
                              </span>
                            )}
                            <div className="flex items-center gap-0.5 shrink-0">
                              {canManageAllMembers && (
                                <button
                                  type="button"
                                  onClick={() => openEditTaskModal(task)}
                                  aria-label={`Edit ${task.title}`}
                                  className="p-0.5 rounded text-[#62706A] hover:text-[#265C52] cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                    edit
                                  </span>
                                </button>
                              )}
                              {!mine && (
                                <span
                                  className="material-symbols-outlined text-[13px] text-[#62706A]"
                                  title={t.viewOnlyBadge}
                                  aria-hidden="true"
                                >
                                  visibility
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="text-label-sm text-light-on-surface-variant">
                            {member?.name ?? ''} · {localizeTimeLabel(task.timeLabel, language)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Family Location & Rest Day Today */}
      <section
        aria-label={language === 'my' ? 'တည်နေရာ မျှဝေခြင်းနှင့် အနားယူရက်' : 'Location & Rest Day'}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        <div className="lg:col-span-7">
          <LocationShareCard
            language={language}
            authUser={authUser}
            currentUser={currentUser}
            members={members}
            locations={locations}
            onShareLocation={onShareLocation}
            onStopLiveLocation={onStopLiveLocation}
            onRefreshLocations={onRefreshLocations}
          />
        </div>

        <div className="lg:col-span-5 w-full bg-white border border-light-outline-variant rounded-2xl p-5 shadow-card flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  self_improvement
                </span>
              </div>
              <h2 className="font-display text-title-lg text-light-on-surface">
                {language === 'my' ? 'ယနေ့ အနားယူရက်' : 'Rest Day Today'}
              </h2>
            </div>

            <p className="text-body-md text-light-on-surface-variant">{t.restDayDesc}</p>

            {canManageAllMembers && members.length > 1 && (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {t.assigneeLabel}
                </span>
                <select
                  value={restTargetMember?.id ?? ''}
                  onChange={(e) => setRestTargetId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.isRestDay ? `(${t.statusRest})` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {restTargetMember && (
            <div className="flex flex-col gap-2.5 pt-2 border-t border-light-outline-variant">
              <div className="flex items-center justify-between gap-2 text-label-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar
                    avatarKey={restTargetMember.avatarKey}
                    alt={restTargetMember.name}
                    className="w-7 h-7"
                  />
                  <span className="font-label font-semibold text-light-on-surface truncate">
                    {restTargetMember.name}
                  </span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-lg font-label font-semibold ${
                    restTargetMember.isRestDay
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-status-green-bg text-status-green-text'
                  }`}
                >
                  {restTargetMember.isRestDay ? t.statusRest : t.statusAvailable}
                </span>
              </div>

              <div
                role="group"
                aria-label={language === 'my' ? 'အနားယူရက် အဖွင့်အပိတ်' : 'Rest Day On/Off'}
                className="grid grid-cols-2 gap-2"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (restTargetMember.isRestDay) {
                      onToggleRestDay(restTargetMember.id, false);
                    }
                  }}
                  aria-pressed={!restTargetMember.isRestDay}
                  className={`py-2.5 px-3 rounded-xl font-label text-label-md font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    !restTargetMember.isRestDay
                      ? 'bg-[#3F8A68] text-white border-[#3F8A68]'
                      : 'bg-[#F2F5EC] text-[#62706A] border-[#E4E8DA] hover:text-[#1E2A26]'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    bedtime_off
                  </span>
                  <span>{language === 'my' ? 'ပိတ် (OFF)' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!restTargetMember.isRestDay) {
                      onToggleRestDay(restTargetMember.id, true);
                    }
                  }}
                  aria-pressed={Boolean(restTargetMember.isRestDay)}
                  className={`py-2.5 px-3 rounded-xl font-label text-label-md font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    restTargetMember.isRestDay
                      ? 'bg-[#D96B83] text-white border-[#D96B83]'
                      : 'bg-[#F2F5EC] text-[#62706A] border-[#E4E8DA] hover:text-[#1E2A26]'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    hotel
                  </span>
                  <span>{language === 'my' ? 'ဖွင့် (ON)' : 'ON'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Add / Edit Task Modal (Mother & Admin only) */}
      {!isMemberOnly && isTaskModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <form
            onSubmit={handleTaskModalSubmit}
            className="bg-white border border-light-outline-variant rounded-2xl max-w-xl w-full p-5 sm:p-6 flex flex-col gap-4 shadow-lg max-h-[92dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
              <h2 id="task-modal-title" className="font-display text-headline-sm text-light-on-surface">
                {editingTask
                  ? language === 'my'
                    ? 'တာဝန်နှင့် အချိန်ဇယား ပြင်ဆင်မယ်'
                    : 'Edit Task, Schedule & Assignee'
                  : t.addTaskModalTitle}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsTaskModalOpen(false);
                  setEditingTask(null);
                }}
                aria-label="Close"
                className="p-1.5 rounded-xl text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg">close</span>
              </button>
            </div>

            {members.length === 0 ? (
              <div className="flex flex-col gap-3 py-2">
                <p className="text-body-md text-light-on-surface-variant">
                  {t.needMemberModalText}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsTaskModalOpen(false);
                    onOpenProfile();
                  }}
                  className="self-start px-4 py-2 rounded-xl bg-saffron text-on-saffron font-label text-label-md font-semibold cursor-pointer"
                >
                  {t.addMemberBtn}
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-4">
                  {/* Task Name */}
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-light-on-surface">
                      {t.taskNameLabel}
                    </span>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder={t.taskNamePlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                    />
                  </label>

                  {/* Category + Priority */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.categoryLabel}
                      </span>
                      <select
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value as TaskCategory)}
                        className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                      >
                        {(Object.keys(TASK_CATEGORY_LABELS) as TaskCategory[]).map((cat) => (
                          <option key={cat} value={cat}>
                            {TASK_CATEGORY_LABELS[cat][language]}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.priorityLabel}
                      </span>
                      <select
                        value={newPriority}
                        onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                        className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                      >
                        {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((p) => (
                          <option key={p} value={p}>
                            {PRIORITY_LABELS[p][language]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Schedule Frequency Selector */}
                  <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-[#F2F5EC] border border-[#E4E8DA]">
                    <span className="font-label text-label-md font-semibold text-light-on-surface">
                      {language === 'my' ? 'တာဝန်အချိန်ဇယား ပုံစံ' : 'Schedule Repeat'}
                    </span>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(
                        [
                          {
                            id: 'weekly' as const,
                            label:
                              language === 'my' ? 'အပတ်စဉ် (ဥပမာ တနင်္လာတိုင်း)' : 'Every Weekday',
                          },
                          {
                            id: 'daily' as const,
                            label: language === 'my' ? 'နေ့စဉ် (Daily)' : 'Daily',
                          },
                          {
                            id: 'once' as const,
                            label: language === 'my' ? '၁ ရက်သီးသန့်' : '1 Day Only',
                          },
                          {
                            id: 'custom' as const,
                            label: language === 'my' ? 'အခြား / ရက်စိတ်ကြိုက်' : 'Other / Custom',
                          },
                        ] as const
                      ).map((opt) => {
                        const active = scheduleType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setScheduleType(opt.id);
                              if (opt.id === 'daily') {
                                setScheduleDays([...WEEKDAYS]);
                              } else if (opt.id === 'once' || opt.id === 'weekly') {
                                setScheduleDays((prev) => [prev[0] ?? 'Mon']);
                              }
                            }}
                            className={`px-2.5 py-2 rounded-xl font-label text-label-sm font-semibold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#265C52] text-white border-[#265C52]'
                                : 'bg-white text-light-on-surface-variant border-[#E4E8DA] hover:text-light-on-surface'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {scheduleType === 'weekly' && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {WEEKDAYS.map((day) => {
                          const active = scheduleDays[0] === day;
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => setScheduleDays([day])}
                              className={`px-2.5 py-1 rounded-lg font-label text-label-sm border cursor-pointer ${
                                active
                                  ? 'bg-active-nav-pill border-[#D96B83]/45 font-semibold'
                                  : 'bg-white border-[#E4E8DA] text-light-on-surface-variant'
                              }`}
                            >
                              {language === 'my'
                                ? `${WEEKDAY_FULL_LABELS[day].my}တိုင်း`
                                : `Every ${WEEKDAY_FULL_LABELS[day].en}`}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {scheduleType === 'once' && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {WEEKDAYS.map((day) => {
                          const active = scheduleDays[0] === day;
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => setScheduleDays([day])}
                              className={`px-2.5 py-1 rounded-lg font-label text-label-sm border cursor-pointer ${
                                active
                                  ? 'bg-active-nav-pill border-[#D96B83]/45 font-semibold'
                                  : 'bg-white border-[#E4E8DA] text-light-on-surface-variant'
                              }`}
                            >
                              {WEEKDAY_SHORT_LABELS[day][language]}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {scheduleType === 'custom' && (
                      <div className="flex flex-col gap-2 pt-1">
                        <div className="flex flex-wrap gap-1.5">
                          {WEEKDAYS.map((day) => {
                            const active = scheduleDays.includes(day);
                            return (
                              <button
                                key={day}
                                type="button"
                                onClick={() => handleToggleCustomDay(day)}
                                className={`px-2.5 py-1 rounded-lg font-label text-label-sm border cursor-pointer ${
                                  active
                                    ? 'bg-active-nav-pill border-[#D96B83]/45 font-semibold'
                                    : 'bg-white border-[#E4E8DA] text-light-on-surface-variant'
                                }`}
                              >
                                {WEEKDAY_SHORT_LABELS[day][language]}
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="text"
                          value={customScheduleNote}
                          onChange={(e) => setCustomScheduleNote(e.target.value)}
                          placeholder={
                            language === 'my'
                              ? 'ဥပမာ - ၂ ရက်ခြားတစ်ခါ / စနေ၊ တနင်္ဂနွေ'
                              : 'e.g. Every 2 days / Weekends only'
                          }
                          className="px-3 py-2 rounded-xl bg-white border border-light-outline-variant text-body-md"
                        />
                      </div>
                    )}
                  </div>

                  {/* Time & Duration */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.timeLabel}
                      </span>
                      <input
                        type="time"
                        value={newTime}
                        onChange={(e) => setNewTime(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md font-mono"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.durationMinutesLabel}
                      </span>
                      <input
                        type="number"
                        min={5}
                        max={300}
                        value={newDuration}
                        onChange={(e) => setNewDuration(Number(e.target.value))}
                        className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md tabular-nums"
                      />
                    </label>
                  </div>

                  {/* Assign To + Recommended Members Sorted Most -> Least Free Time */}
                  <div className="flex flex-col gap-2.5 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-label text-label-md font-semibold text-light-on-surface">
                        {t.assigneeLabel}
                      </span>
                      <span className="text-label-sm text-[#265C52] font-label font-semibold">
                        {language === 'my'
                          ? 'အားလပ်ချိန် အများဆုံးမှ အနည်းဆုံးသို့ အကြံပြုစာရင်း'
                          : 'Recommended (Most → Least free hours)'}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      {recommendations.map((rec) => {
                        const isSelected = newAssigneeId === rec.member.id;
                        const statusText =
                          rec.fitStatus === 'available'
                            ? language === 'my'
                              ? `အချိန်ကိုက် အားလပ် (${rec.matchingSlotLabel ?? newTime})`
                              : `Available (${rec.matchingSlotLabel ?? newTime})`
                            : rec.fitStatus === 'partial'
                            ? language === 'my'
                              ? `တစ်စိတ်တစ်ပိုင်း အားလပ် (${rec.matchingSlotLabel ?? ''})`
                              : `Partially free (${rec.matchingSlotLabel ?? ''})`
                            : rec.fitStatus === 'busy_or_rest'
                            ? language === 'my'
                              ? 'အနားယူရက် / မအား'
                              : 'Rest Day / Busy'
                            : language === 'my'
                            ? 'ရွေးထားချိန်နှင့် မကိုက်ညီပါ'
                            : 'Outside free slots';

                        const badgeStyle =
                          rec.fitStatus === 'available'
                            ? 'bg-status-green-bg text-status-green-text'
                            : rec.fitStatus === 'partial'
                            ? 'bg-status-yellow-bg text-status-yellow-text'
                            : rec.fitStatus === 'busy_or_rest'
                            ? 'bg-status-red-bg text-status-red-text'
                            : 'bg-light-surface-container text-light-on-surface-variant';

                        return (
                          <button
                            key={rec.member.id}
                            type="button"
                            onClick={() => setNewAssigneeId(rec.member.id)}
                            className={`text-left rounded-2xl border p-3 flex items-center justify-between gap-3 transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#F2F5EC] border-[#265C52] ring-2 ring-[#265C52]/25'
                                : 'bg-white border-light-outline-variant hover:border-[#265C52]/40'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Avatar
                                avatarKey={rec.member.avatarKey}
                                alt={rec.member.name}
                                className="w-9 h-9"
                              />
                              <div className="flex flex-col min-w-0 gap-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-title text-title-md text-light-on-surface truncate">
                                    {rec.member.name}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-lg text-[11px] font-label font-semibold ${badgeStyle}`}
                                  >
                                    {statusText}
                                  </span>
                                </div>
                                <span className="text-[11px] text-light-on-surface-variant truncate">
                                  {rec.member.availableSlots && rec.member.availableSlots.length > 0
                                    ? rec.member.availableSlots
                                        .map((s) => `${s.from}–${s.to}`)
                                        .join(', ')
                                    : language === 'my'
                                    ? 'အားလပ်ချိန် မသတ်မှတ်ရသေး'
                                    : 'No slots configured'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <div className="text-right">
                                <div className="font-display text-label-lg font-bold text-[#265C52] tabular-nums">
                                  {formatDigits(rec.freeHours, language)}{' '}
                                  {language === 'my' ? 'နာရီ အားလပ်' : 'hrs free'}
                                </div>
                                <div className="text-[11px] text-light-on-surface-variant tabular-nums">
                                  {formatDigits(rec.activeTaskCount, language)}{' '}
                                  {language === 'my' ? 'တာဝန်' : 'tasks'}
                                </div>
                              </div>
                              <span
                                className={`material-symbols-outlined text-title-lg ${
                                  isSelected ? 'text-[#265C52]' : 'text-light-outline'
                                }`}
                                aria-hidden="true"
                              >
                                {isSelected ? 'check_circle' : 'radio_button_unchecked'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {formError && (
                    <p className="text-label-md text-error bg-error-container px-3.5 py-2 rounded-xl">
                      {formError}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => {
                      setIsTaskModalOpen(false);
                      setEditingTask(null);
                    }}
                    className="px-4 py-2 rounded-xl border border-light-outline-variant text-light-on-surface font-label text-label-md cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-md font-semibold cursor-pointer"
                  >
                    {editingTask
                      ? language === 'my'
                        ? 'ပြင်ဆင်သိမ်းဆည်းမယ်'
                        : 'Save Changes'
                      : t.saveBtn}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}

    </main>
  );
};
