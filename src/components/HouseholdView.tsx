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
import { TaskAssistantBubble } from './TaskAssistantBubble';

interface HouseholdViewProps {
  language: Language;
  tasks: HouseholdTask[];
  members: FamilyMember[];
  currentUser: FamilyMember | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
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
  Mon: { my: 'တနင်္လာ', en: 'Mon' },
  Tue: { my: 'အင်္ဂါ', en: 'Tue' },
  Wed: { my: 'ဗုဒ္ဓဟူး', en: 'Wed' },
  Thu: { my: 'ကြာသပတေး', en: 'Thu' },
  Fri: { my: 'သောကြာ', en: 'Fri' },
  Sat: { my: 'စနေ', en: 'Sat' },
  Sun: { my: 'တနင်္ဂနွေ', en: 'Sun' },
};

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
  searchQuery,
  onSearchChange,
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
  const weeklyPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const getMember = (id: string) => members.find((m) => m.id === id);
  const memberFallback = language === 'my' ? 'မိသားစုဝင်' : 'Member';

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssigneeId) {
      setFormError(
        language === 'my'
          ? 'တာဝန်ပေးရန် မိသားစုဝင်တစ်ဦး အရင်ထည့်ပါ။'
          : 'Please add a family member before assigning a task.'
      );
      return;
    }
    if (!newTitle.trim()) {
      setFormError(
        language === 'my' ? 'တာဝန်အမည်ကို ရေးသားပေးပါ။' : 'Please enter a task name.'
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
    <main className="max-w-7xl mx-auto px-3 sm:px-4 md:px-8 py-6 flex flex-col gap-6 pb-24 md:pb-12">
      {/* Header + Unified Task Board | Fair Share Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            {t.householdTitle}
          </h1>
          <p className="text-body-md text-light-on-surface-variant">
            {members.length > 0
              ? language === 'my'
                ? `${members[0].name} ${t.familySuffix} · မိသားစုဝင် ${formatDigits(
                    members.length,
                    language
                  )} ဦး`
                : `${members[0].name} ${t.familySuffix} · ${members.length} members`
              : t.householdSubtitleEmpty}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-light-surface-container border border-light-outline-variant max-w-full">
            <button
              type="button"
              className="px-3 py-1.5 rounded-lg bg-white text-light-on-surface font-label text-label-md font-semibold shadow-xs"
            >
              {t.tasksTabBoard}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('smart')}
              className="px-3 py-1.5 rounded-lg text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md cursor-pointer"
            >
              {t.tasksTabFairShare}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="px-3 py-1.5 rounded-lg text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md cursor-pointer"
            >
              {t.tasksTabHistory}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-md font-semibold transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add_task
            </span>
            <span>{t.addTaskBtn}</span>
          </button>
        </div>
      </div>

      {members.length === 0 && (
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
        <div className="bg-white border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-1">
          <span className="text-label-md text-light-on-surface-variant">{t.kpiTotalTasks}</span>
          <span className="font-display text-headline-md text-light-on-surface tabular-nums">
            {formatDigits(totalCount, language)}
          </span>
        </div>
        <div className="bg-white border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-1">
          <span className="text-label-md text-light-on-surface-variant">{t.kpiInProgress}</span>
          <span className="font-display text-headline-md text-warning tabular-nums">
            {formatDigits(inProgressCount, language)}
          </span>
        </div>
        <div className="bg-white border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-1">
          <span className="text-label-md text-light-on-surface-variant">{t.kpiCompleted}</span>
          <span className="font-display text-headline-md text-success tabular-nums">
            {formatDigits(completedCount, language)}
          </span>
        </div>
        <div className="bg-light-secondary-container/70 border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-1">
          <span className="text-label-md text-light-on-secondary-container">
            {t.kpiWeeklyRate}
          </span>
          <span className="font-display text-headline-md text-light-on-secondary-container tabular-nums">
            {formatDigits(weeklyPct, language)}%
          </span>
        </div>
      </section>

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
                      ? 'bg-white text-light-on-surface font-semibold shadow-xs'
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
                      ? 'bg-light-primary-container border-light-primary text-light-on-primary-container font-semibold'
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
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-light-outline-variant text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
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
                return (
                  <article
                    key={task.id}
                    className="bg-white border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-label-sm text-light-on-surface-variant">
                        {TASK_CATEGORY_LABELS[task.category][language]} ·{' '}
                        <span
                          className={
                            task.priority === 'High Priority'
                              ? 'text-error font-semibold'
                              : ''
                          }
                        >
                          {PRIORITY_LABELS[task.priority][language]}
                        </span>
                      </span>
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
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface">{task.title}</h3>
                    <p className="text-label-md text-light-on-surface-variant tabular-nums">
                      {localizeTimeLabel(task.timeLabel, language)} ·{' '}
                      {formatDigits(task.durationMinutes, language)} {t.minutesUnit}
                    </p>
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
                          className="px-2.5 py-1 rounded-lg bg-light-secondary text-light-on-secondary font-label text-label-sm hover:opacity-90 cursor-pointer"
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
                return (
                  <article
                    key={task.id}
                    className="bg-white border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-label-sm text-light-on-surface-variant">
                        {TASK_CATEGORY_LABELS[task.category][language]} ·{' '}
                        <span className="text-warning font-semibold">{t.kpiInProgress}</span>
                      </span>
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
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface">{task.title}</h3>
                    <p className="text-label-md text-light-on-surface-variant tabular-nums">
                      {localizeTimeLabel(task.timeLabel, language)} ·{' '}
                      {formatDigits(task.durationMinutes, language)} {t.minutesUnit}
                    </p>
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
                      <button
                        type="button"
                        onClick={() => onUpdateTaskStatus(task.id, 'completed')}
                        className="px-3 py-1 rounded-lg bg-light-secondary text-light-on-secondary font-label text-label-sm hover:opacity-90 cursor-pointer shrink-0"
                      >
                        {t.completeBtn}
                      </button>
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
                return (
                  <article
                    key={task.id}
                    className="bg-white border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-2.5 opacity-90"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-label-sm text-success font-semibold">
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          check_circle
                        </span>
                        {t.completedBadge}
                      </span>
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
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface line-through">
                      {task.title}
                    </h3>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <p className="text-label-md text-light-on-surface-variant">
                        {member?.name ?? memberFallback} ·{' '}
                        {localizeTimeLabel(task.timeLabel, language)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onUpdateTaskStatus(task.id, 'pending')}
                        className="text-label-sm text-light-on-surface-variant hover:text-light-primary cursor-pointer"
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
                        <span
                          className={`font-title text-title-md text-light-on-surface ${
                            task.status === 'completed' ? 'line-through opacity-75' : ''
                          }`}
                        >
                          {task.title}
                        </span>
                        <span className="text-label-md text-light-on-surface-variant">
                          {member?.name ?? memberFallback} ·{' '}
                          {localizeTimeLabel(task.timeLabel, language)} ·{' '}
                          {formatDigits(task.durationMinutes, language)} {t.minutesUnit}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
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
            {DAYS.map((day) => {
              const dayTasks = filteredTasks.filter((task) => task.dayOfWeek === day);
              return (
                <div
                  key={day}
                  className="bg-white p-3.5 flex flex-col gap-2.5 min-h-36 sm:min-h-40"
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-light-outline-variant">
                    <span className="font-label text-label-md font-semibold text-light-on-surface">
                      {DAY_LABELS[day][language]}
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
                          className={`text-left p-2.5 rounded-xl border flex flex-col gap-1 cursor-pointer ${
                            task.status === 'completed'
                              ? 'bg-success-container/50 border-success/30'
                              : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-primary'
                          }`}
                        >
                          <span
                            className={`font-label text-label-sm font-semibold text-light-on-surface ${
                              task.status === 'completed' ? 'line-through' : ''
                            }`}
                          >
                            {task.title}
                          </span>
                          <span className="text-label-sm text-light-on-surface-variant">
                            {member?.name ?? ''} · {localizeTimeLabel(task.timeLabel, language)}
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
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <form
            onSubmit={handleAddTaskSubmit}
            className="bg-white border border-light-outline-variant rounded-2xl max-w-lg w-full p-5 sm:p-6 flex flex-col gap-4 shadow-lg max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
              <h2 id="add-task-title" className="font-display text-headline-sm text-light-on-surface">
                {t.addTaskModalTitle}
              </h2>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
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
                    setIsAddModalOpen(false);
                    onOpenProfile();
                  }}
                  className="self-start px-4 py-2 rounded-xl bg-saffron text-on-saffron font-label text-label-md font-semibold cursor-pointer"
                >
                  {t.addMemberBtn}
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-3.5">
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.assigneeLabel}
                      </span>
                      <select
                        value={newAssigneeId}
                        onChange={(e) => setNewAssigneeId(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                      >
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.dayLabel}
                      </span>
                      <select
                        value={newDay}
                        onChange={(e) => setNewDay(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                      >
                        {DAYS.map((d) => (
                          <option key={d} value={d}>
                            {DAY_LABELS[d][language]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.timeLabel}
                      </span>
                      <input
                        type="text"
                        value={newTimeLabel}
                        onChange={(e) => setNewTimeLabel(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-light-on-surface">
                        {t.durationMinutesLabel}
                      </span>
                      <input
                        type="number"
                        min={5}
                        max={180}
                        value={newDuration}
                        onChange={(e) => setNewDuration(Number(e.target.value))}
                        className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md tabular-nums"
                      />
                    </label>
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
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-light-outline-variant text-light-on-surface font-label text-label-md cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-md font-semibold cursor-pointer"
                  >
                    {t.saveBtn}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}
      <TaskAssistantBubble
        language={language}
        members={members}
        tasks={tasks}
        currentUser={currentUser}
        onNavigate={onNavigate}
      />
    </main>
  );
};
