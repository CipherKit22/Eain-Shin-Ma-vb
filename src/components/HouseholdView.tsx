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
  FamilyMember,
  HouseholdTask,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from '../types';
import { Avatar } from './Avatar';

interface HouseholdViewProps {
  language: Language;
  tasks: HouseholdTask[];
  members: FamilyMember[];
  searchQuery: string;
  onNavigate: (view: AppView) => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onCreateTask: (task: Omit<HouseholdTask, 'id'>) => void;
  onDeleteTask: (taskId: string) => void;
  onOpenProfile: () => void;
}

type TaskViewMode = 'kanban' | 'list' | 'calendar';

const CATEGORIES: ('All' | TaskCategory)[] = [
  'All',
  'Cleaning',
  'Cooking',
  'Laundry',
  'Shopping',
];

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const DAY_LABELS: Record<(typeof DAYS)[number], { my: string; en: string }> = {
  Mon: { my: 'တနင်္လာ (Mon)', en: 'Mon' },
  Tue: { my: 'အင်္ဂါ (Tue)', en: 'Tue' },
  Wed: { my: 'ဗုဒ္ဓဟူး (Wed)', en: 'Wed' },
  Thu: { my: 'ကြာသပတေး (Thu)', en: 'Thu' },
  Fri: { my: 'သောကြာ (Fri)', en: 'Fri' },
  Sat: { my: 'စနေ (Sat)', en: 'Sat' },
  Sun: { my: 'တနင်္ဂနွေ (Sun)', en: 'Sun' },
};

const PRIORITY_LABELS: Record<TaskPriority, { my: string; en: string }> = {
  'High Priority': { my: 'အရေးကြီး', en: 'High Priority' },
  Medium: { my: 'ပုံမှန်', en: 'Medium' },
  Low: { my: 'သာမန်', en: 'Low' },
};

export const HouseholdView: React.FC<HouseholdViewProps> = ({
  language,
  tasks,
  members,
  searchQuery,
  onNavigate,
  onUpdateTaskStatus,
  onCreateTask,
  onDeleteTask,
  onOpenProfile,
}) => {
  const t = TRANSLATIONS[language];

  const [viewMode, setViewMode] = React.useState<TaskViewMode>('kanban');
  const [selectedCategory, setSelectedCategory] = React.useState<'All' | TaskCategory>('All');
  const [isAddModalOpen, setIsAddModalOpen] = React.useState(false);

  // Add task form state
  const [newTitle, setNewTitle] = React.useState('');
  const [newCategory, setNewCategory] = React.useState<TaskCategory>('Cleaning');
  const [newPriority, setNewPriority] = React.useState<TaskPriority>('Medium');
  const [newAssigneeId, setNewAssigneeId] = React.useState(members[0]?.id ?? '');
  const [newTimeLabel, setNewTimeLabel] = React.useState(language === 'my' ? 'ညနေ ၆:၀၀' : '6:00 PM');
  const [newDuration, setNewDuration] = React.useState(20);
  const [newDay, setNewDay] = React.useState('Mon');
  const [formError, setFormError] = React.useState('');

  React.useEffect(() => {
    if (members.length > 0 && !members.some((m) => m.id === newAssigneeId)) {
      setNewAssigneeId(members[0].id);
    } else if (members.length === 0) {
      setNewAssigneeId('');
    }
  }, [members, newAssigneeId]);

  const filteredTasks = React.useMemo(() => {
    return tasks.filter((task) => {
      if (selectedCategory !== 'All' && task.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const assignee = members.find((m) => m.id === task.assigneeId);
        return (
          task.title.toLowerCase().includes(q) ||
          task.category.toLowerCase().includes(q) ||
          TASK_CATEGORY_LABELS[task.category][language].toLowerCase().includes(q) ||
          (assignee?.name.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [tasks, selectedCategory, searchQuery, members, language]);

  const pendingTasks = filteredTasks.filter((task) => task.status === 'pending');
  const inProgressTasks = filteredTasks.filter((task) => task.status === 'in-progress');
  const completedTasks = filteredTasks.filter((task) => task.status === 'completed');

  const totalCount = tasks.length;
  const inProgressCount = tasks.filter((task) => task.status === 'in-progress').length;
  const completedCount = tasks.filter((task) => task.status === 'completed').length;
  const overdueCount = tasks.filter((task) => task.isOverdue && task.status !== 'completed').length;
  const weeklyPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const getMember = (id: string) => members.find((m) => m.id === id);

  const getCategoryChipClass = (cat: TaskCategory) => {
    switch (cat) {
      case 'Cleaning':
      case 'Laundry':
        return 'bg-light-primary-container text-light-on-primary-container';
      case 'Cooking':
        return 'bg-light-secondary-container text-light-on-secondary-container';
      case 'Shopping':
        return 'bg-info-container text-on-info-container';
    }
  };

  const countSuffix = language === 'my' ? ' ခု' : '';
  const memberFallback = language === 'my' ? 'မိသားစုဝင်' : 'Member';

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssigneeId) {
      setFormError(
        language === 'my'
          ? 'တာဝန်ပေးရန် မိသားစုဝင်တစ်ဦးကို အရင်ထည့်သွင်းပေးပါ။'
          : 'Please add a family member before assigning a task.'
      );
      return;
    }
    if (!newTitle.trim()) {
      setFormError(
        language === 'my' ? 'တာဝန်ခေါင်းစဉ်ကို ရေးသားပေးပါ။' : 'Please enter a task name.'
      );
      return;
    }
    onCreateTask({
      title: newTitle.trim(),
      category: newCategory,
      priority: newPriority,
      status: 'pending',
      timeLabel: newTimeLabel.trim() || (language === 'my' ? 'ဒီနေ့' : 'Today'),
      durationMinutes: Number(newDuration) || 20,
      assigneeId: newAssigneeId,
      dayOfWeek: newDay,
    });
    setNewTitle('');
    setFormError('');
    setIsAddModalOpen(false);
  };

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 md:px-page-margin py-5 sm:py-gutter-xl flex flex-col gap-5 sm:gap-gutter-xl pb-24 md:pb-gutter-2xl">
      {/* Page Header & Primary Task Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            {t.householdTitle}
          </h1>
          <p className="text-body-md text-light-on-surface-variant">
            {members.length > 0
              ? language === 'my'
                ? `${members[0].name} ${t.familySuffix} • မိသားစုဝင် ${formatDigits(
                    members.length,
                    language
                  )} ဦး ${t.householdSubtitleWithMembers}`
                : `${members[0].name} ${t.familySuffix} • ${members.length} members ${t.householdSubtitleWithMembers.toLowerCase()}`
              : t.householdSubtitleEmpty}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => onNavigate('smart')}
            className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-lg hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              balance
            </span>
            <span>{t.smartDistBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add_task
            </span>
            <span>{t.addTaskBtn}</span>
          </button>
        </div>
      </div>

      {members.length === 0 && (
        <div className="bg-warning-container text-on-warning-container border border-light-outline-variant rounded-md p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <span className="text-body-md">{t.needMemberForTasks}</span>
          <button
            type="button"
            onClick={onOpenProfile}
            className="self-start sm:self-auto px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface font-label text-label-md shrink-0 cursor-pointer"
          >
            {t.addMemberBtn}
          </button>
        </div>
      )}

      {/* Top Summary KPI Cards */}
      <section aria-label="Household summary" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-gutter-lg items-stretch">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t.kpiTotalTasks}
          </span>
          <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {formatDigits(totalCount, language)}
            {countSuffix}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t.kpiInProgress}
          </span>
          <span className="font-headline text-headline-md text-warning tabular-nums">
            {formatDigits(inProgressCount, language)}
            {countSuffix}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t.kpiCompleted}
          </span>
          <span className="font-headline text-headline-md text-success tabular-nums">
            {formatDigits(completedCount, language)}
            {countSuffix}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t.kpiOverdue}
          </span>
          <span className="font-headline text-headline-md text-error tabular-nums">
            {formatDigits(overdueCount, language)}
            {countSuffix}
          </span>
        </div>
        <div className="col-span-2 sm:col-span-2 lg:col-span-1 bg-light-secondary-container border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-secondary-container">
            {t.kpiWeeklyRate}
          </span>
          <span className="font-headline text-headline-md text-light-on-secondary-container tabular-nums">
            {formatDigits(weeklyPct, language)}%
          </span>
        </div>
      </section>

      {/* View Switcher & Category Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div
          role="tablist"
          aria-label="Task views"
          className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-sm bg-light-surface-container border border-light-outline-variant w-fit max-w-full overflow-x-auto"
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
                className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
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

        <div className="flex flex-wrap items-center gap-gutter-sm">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md transition-colors cursor-pointer ${
                  active
                    ? 'bg-light-primary-container text-light-on-primary-container'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {cat === 'All' ? t.allLabel : TASK_CATEGORY_LABELS[cat][language]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Kanban Board View */}
      {viewMode === 'kanban' && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-xl items-start">
          {/* Column 1: Pending */}
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-light-on-surface">{t.colPending}</h2>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-label-md text-light-on-surface-variant tabular-nums">
                {formatDigits(pendingTasks.length, language)}
              </span>
            </div>

            {pendingTasks.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant py-gutter-md">
                {t.noPendingTasks}
              </p>
            ) : (
              pendingTasks.map((task) => {
                const member = getMember(task.assigneeId);
                return (
                  <article
                    key={task.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 sm:p-gutter-lg flex flex-col gap-gutter-md shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <span
                        className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md ${getCategoryChipClass(
                          task.category
                        )}`}
                      >
                        {TASK_CATEGORY_LABELS[task.category][language]}
                      </span>
                      <div className="flex items-center gap-gutter-xs">
                        <span
                          className={`text-label-md font-label ${
                            task.priority === 'High Priority'
                              ? 'text-error'
                              : 'text-light-on-surface-variant'
                          }`}
                        >
                          {PRIORITY_LABELS[task.priority][language]}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`Delete ${task.title}`}
                          className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:text-error hover:bg-error-container cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface">{task.title}</h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      {localizeTimeLabel(task.timeLabel, language)} •{' '}
                      {formatDigits(task.durationMinutes, language)} {t.minutesUnit}
                    </p>
                    <div className="flex flex-wrap items-center justify-between pt-gutter-sm border-t border-light-outline-variant gap-2">
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <Avatar
                          avatarKey={member?.avatarKey ?? 'thiri'}
                          alt={member?.name ?? memberFallback}
                          className="w-7 h-7"
                        />
                        <span className="text-label-md text-light-on-surface truncate">
                          {member?.name ?? memberFallback}
                        </span>
                      </div>
                      <div className="flex items-center gap-gutter-xs shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateTaskStatus(task.id, 'in-progress')}
                          className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container text-light-on-surface font-label text-label-md hover:bg-light-surface-container-high cursor-pointer"
                        >
                          {t.startBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateTaskStatus(task.id, 'completed')}
                          className="px-gutter-md py-gutter-xs rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-md hover:opacity-90 cursor-pointer"
                        >
                          {t.completeBtn}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Column 2: In Progress */}
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-light-on-surface">{t.colInProgress}</h2>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-warning-container text-on-warning-container text-label-md tabular-nums">
                {formatDigits(inProgressTasks.length, language)}
              </span>
            </div>

            {inProgressTasks.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant py-gutter-md">
                {t.noInProgressTasks}
              </p>
            ) : (
              inProgressTasks.map((task) => {
                const member = getMember(task.assigneeId);
                return (
                  <article
                    key={task.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 sm:p-gutter-lg flex flex-col gap-gutter-md shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <span
                        className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md ${getCategoryChipClass(
                          task.category
                        )}`}
                      >
                        {TASK_CATEGORY_LABELS[task.category][language]}
                      </span>
                      <div className="flex items-center gap-gutter-xs">
                        <span className="text-label-md text-warning font-label">{t.kpiInProgress}</span>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`Delete ${task.title}`}
                          className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:text-error hover:bg-error-container cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface">{task.title}</h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      {localizeTimeLabel(task.timeLabel, language)} •{' '}
                      {formatDigits(task.durationMinutes, language)} {t.minutesUnit}
                    </p>
                    <div className="flex flex-wrap items-center justify-between pt-gutter-sm border-t border-light-outline-variant gap-2">
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <Avatar
                          avatarKey={member?.avatarKey ?? 'thiri'}
                          alt={member?.name ?? memberFallback}
                          className="w-7 h-7"
                        />
                        <span className="text-label-md text-light-on-surface truncate">
                          {member?.name ?? memberFallback}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUpdateTaskStatus(task.id, 'completed')}
                        className="px-gutter-md py-gutter-xs rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-md hover:opacity-90 cursor-pointer shrink-0"
                      >
                        {t.completeBtn}
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Column 3: Completed */}
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-light-on-surface">{t.colCompleted}</h2>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container text-label-md tabular-nums">
                {formatDigits(completedTasks.length, language)}
              </span>
            </div>

            {completedTasks.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant py-gutter-md">
                {t.noCompletedTasks}
              </p>
            ) : (
              completedTasks.map((task) => {
                const member = getMember(task.assigneeId);
                return (
                  <article
                    key={task.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 sm:p-gutter-lg flex flex-col gap-gutter-sm opacity-90"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-md">
                        {t.completedBadge}
                      </span>
                      <div className="flex items-center gap-gutter-xs">
                        <span
                          className="material-symbols-outlined text-success text-title-md"
                          aria-hidden="true"
                        >
                          check_circle
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`Delete ${task.title}`}
                          className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:text-error hover:bg-error-container cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface line-through">
                      {task.title}
                    </h3>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-gutter-xs">
                      <p className="text-body-md text-light-on-surface-variant">
                        {member?.name ?? memberFallback} •{' '}
                        {localizeTimeLabel(task.timeLabel, language)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onUpdateTaskStatus(task.id, 'pending')}
                        className="text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                      >
                        {t.reopenBtn}
                      </button>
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
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="p-gutter-lg border-b border-light-outline-variant flex items-center justify-between">
            <span className="font-title text-title-md text-light-on-surface">{t.listViewTitle}</span>
            <span className="text-label-md text-light-on-surface-variant tabular-nums">
              {t.totalWord} {formatDigits(filteredTasks.length, language)}
              {countSuffix}
            </span>
          </div>
          {filteredTasks.length === 0 ? (
            <div className="p-gutter-2xl text-center text-body-md text-light-on-surface-variant">
              {t.noTasksList}
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {filteredTasks.map((task) => {
                const member = getMember(task.assigneeId);
                return (
                  <div
                    key={task.id}
                    className="p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md hover:bg-light-surface-container-low"
                  >
                    <div className="flex items-center gap-gutter-md min-w-0">
                      <Avatar
                        avatarKey={member?.avatarKey ?? 'thiri'}
                        alt={member?.name ?? memberFallback}
                        className="w-9 h-9"
                      />
                      <div className="flex flex-col min-w-0">
                        <span
                          className={`font-title text-title-md text-light-on-surface ${
                            task.status === 'completed' ? 'line-through opacity-75' : ''
                          }`}
                        >
                          {task.title}
                        </span>
                        <span className="text-body-md text-light-on-surface-variant">
                          {member?.name ?? memberFallback} •{' '}
                          {localizeTimeLabel(task.timeLabel, language)} •{' '}
                          {formatDigits(task.durationMinutes, language)} {t.minutesUnit}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-gutter-sm shrink-0">
                      <select
                        aria-label={`Change status for ${task.title}`}
                        value={task.status}
                        onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as TaskStatus)}
                        className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
                      >
                        <option value="pending">{t.colPending}</option>
                        <option value="in-progress">{t.colInProgress}</option>
                        <option value="completed">{t.colCompleted}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        aria-label={`Delete ${task.title}`}
                        className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:text-error hover:bg-error-container cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          delete
                        </span>
                      </button>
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
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="p-gutter-lg border-b border-light-outline-variant flex items-center justify-between">
            <span className="font-title text-title-md text-light-on-surface">
              {t.weeklyCalendarTitle}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-px bg-light-outline-variant">
            {DAYS.map((day) => {
              const dayTasks = filteredTasks.filter((task) => task.dayOfWeek === day);
              return (
                <div key={day} className="bg-light-surface-container-lowest p-gutter-md flex flex-col gap-gutter-sm min-h-36 sm:min-h-40">
                  <div className="flex items-center justify-between pb-gutter-xs border-b border-light-outline-variant">
                    <span className="font-label text-label-lg text-light-on-surface">
                      {DAY_LABELS[day][language]}
                    </span>
                    <span className="text-label-sm text-light-on-surface-variant tabular-nums">
                      {formatDigits(dayTasks.length, language)}
                    </span>
                  </div>
                  {dayTasks.length === 0 ? (
                    <span className="text-label-md text-light-on-surface-variant">
                      {t.noTasksDay}
                    </span>
                  ) : (
                    dayTasks.map((task) => {
                      const member = getMember(task.assigneeId);
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() =>
                            onUpdateTaskStatus(
                              task.id,
                              task.status === 'completed' ? 'pending' : 'completed'
                            )
                          }
                          className={`text-left p-gutter-sm rounded-sm border flex flex-col gap-gutter-xs cursor-pointer ${
                            task.status === 'completed'
                              ? 'bg-success-container/60 border-success/30'
                              : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-primary'
                          }`}
                        >
                          <span
                            className={`font-label text-label-md text-light-on-surface ${
                              task.status === 'completed' ? 'line-through' : ''
                            }`}
                          >
                            {task.title}
                          </span>
                          <span className="text-label-sm text-light-on-surface-variant">
                            {member?.roleLabel ?? ''} •{' '}
                            {localizeTimeLabel(task.timeLabel, language)}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Add Task Modal */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-task-title"
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-gutter-lg"
        >
          <form
            onSubmit={handleAddTaskSubmit}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-lg w-full p-4 sm:p-gutter-xl flex flex-col gap-gutter-lg shadow-lg max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
              <h2 id="add-task-title" className="font-headline text-headline-sm text-light-on-surface">
                {t.addTaskModalTitle}
              </h2>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Close"
                className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg">close</span>
              </button>
            </div>

            {members.length === 0 ? (
              <div className="flex flex-col gap-gutter-md py-gutter-md">
                <p className="text-body-md text-light-on-surface-variant">
                  {t.needMemberModalText}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    onOpenProfile();
                  }}
                  className="self-start px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                >
                  {t.addMemberBtn}
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">
                      {t.taskNameLabel}
                    </span>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder={t.taskNamePlaceholder}
                      className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.categoryLabel}
                      </span>
                      <select
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value as TaskCategory)}
                        className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                      >
                        {(Object.keys(TASK_CATEGORY_LABELS) as TaskCategory[]).map((cat) => (
                          <option key={cat} value={cat}>
                            {TASK_CATEGORY_LABELS[cat][language]}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.priorityLabel}
                      </span>
                      <select
                        value={newPriority}
                        onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                        className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                      >
                        {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((p) => (
                          <option key={p} value={p}>
                            {PRIORITY_LABELS[p][language]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.assigneeLabel}
                      </span>
                      <select
                        value={newAssigneeId}
                        onChange={(e) => setNewAssigneeId(e.target.value)}
                        className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                      >
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.dayLabel}
                      </span>
                      <select
                        value={newDay}
                        onChange={(e) => setNewDay(e.target.value)}
                        className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                      >
                        {DAYS.map((d) => (
                          <option key={d} value={d}>
                            {DAY_LABELS[d][language]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.timeLabel}
                      </span>
                      <input
                        type="text"
                        value={newTimeLabel}
                        onChange={(e) => setNewTimeLabel(e.target.value)}
                        className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                      />
                    </label>

                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.durationMinutesLabel}
                      </span>
                      <input
                        type="number"
                        min={5}
                        max={180}
                        value={newDuration}
                        onChange={(e) => setNewDuration(Number(e.target.value))}
                        className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md tabular-nums"
                      />
                    </label>
                  </div>

                  {formError && (
                    <p className="text-label-md text-error bg-error-container px-gutter-md py-gutter-sm rounded-sm">
                      {formError}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-gutter-md pt-gutter-md border-t border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-gutter-lg py-gutter-sm rounded-sm border border-light-outline-variant text-light-on-surface font-label text-label-lg cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    className="px-gutter-xl py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer"
                  >
                    {t.saveBtn}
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
