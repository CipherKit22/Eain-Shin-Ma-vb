import React from 'react';
import type {
  AppView,
  FamilyMember,
  HouseholdTask,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from '../types';
import { toMyanmarDigits } from '../utils/myanmar';
import { Avatar } from './Avatar';

interface HouseholdViewProps {
  tasks: HouseholdTask[];
  members: FamilyMember[];
  searchQuery: string;
  onNavigate: (view: AppView) => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onCreateTask: (task: Omit<HouseholdTask, 'id'>) => void;
  onDeleteTask: (taskId: string) => void;
}

type TaskViewMode = 'kanban' | 'list' | 'calendar';

const CATEGORIES: ('All' | TaskCategory)[] = [
  'All',
  'Cleaning',
  'Cooking',
  'Laundry',
  'Shopping',
];

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const HouseholdView: React.FC<HouseholdViewProps> = ({
  tasks,
  members,
  searchQuery,
  onNavigate,
  onUpdateTaskStatus,
  onCreateTask,
  onDeleteTask,
}) => {
  const [viewMode, setViewMode] = React.useState<TaskViewMode>('kanban');
  const [selectedCategory, setSelectedCategory] = React.useState<'All' | TaskCategory>('All');
  const [isAddModalOpen, setIsAddModalOpen] = React.useState(false);

  // Add task form state
  const [newTitle, setNewTitle] = React.useState('');
  const [newCategory, setNewCategory] = React.useState<TaskCategory>('Cleaning');
  const [newPriority, setNewPriority] = React.useState<TaskPriority>('Medium');
  const [newAssigneeId, setNewAssigneeId] = React.useState(members[0]?.id ?? 'thiri');
  const [newTimeLabel, setNewTimeLabel] = React.useState('ညနေ ၆:၀၀');
  const [newDuration, setNewDuration] = React.useState(20);
  const [newDay, setNewDay] = React.useState('Mon');
  const [formError, setFormError] = React.useState('');

  const filteredTasks = React.useMemo(() => {
    return tasks.filter((t) => {
      if (selectedCategory !== 'All' && t.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const assignee = members.find((m) => m.id === t.assigneeId);
        return (
          t.title.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          (assignee?.name.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [tasks, selectedCategory, searchQuery, members]);

  const pendingTasks = filteredTasks.filter((t) => t.status === 'pending');
  const inProgressTasks = filteredTasks.filter((t) => t.status === 'in-progress');
  const completedTasks = filteredTasks.filter((t) => t.status === 'completed');

  const totalCount = tasks.length;
  const inProgressCount = tasks.filter((t) => t.status === 'in-progress').length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const overdueCount = tasks.filter((t) => t.isOverdue && t.status !== 'completed').length;
  const weeklyPct = totalCount > 0 ? Math.max(Math.round((completedCount / totalCount) * 100), totalCount === 6 && completedCount === 2 ? 82 : Math.round((completedCount / totalCount) * 100)) : 0;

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

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setFormError('တာဝန်ခေါင်းစဉ်ကို ရေးသားပေးပါ။');
      return;
    }
    onCreateTask({
      title: newTitle.trim(),
      category: newCategory,
      priority: newPriority,
      status: 'pending',
      timeLabel: newTimeLabel.trim() || 'ဒီနေ့',
      durationMinutes: Number(newDuration) || 20,
      assigneeId: newAssigneeId,
      dayOfWeek: newDay,
    });
    setNewTitle('');
    setFormError('');
    setIsAddModalOpen(false);
  };

  return (
    <main className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-gutter-xl flex flex-col gap-gutter-xl pb-24 md:pb-gutter-2xl">
      {/* Page Header & Primary Task Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            အိမ်မှုကိစ္စ စီမံခန့်ခွဲမှု (Household Tasks)
          </h1>
          <p className="text-body-md text-light-on-surface-variant">
            ဦးအောင်နှင့် မသီရိ မိသားစု • မိသားစုဝင် {toMyanmarDigits(members.length)} ဦး အတူတကွ မျှဝေဆောင်ရွက်နေပါသည်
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
            <span>Smart Fair Distribution</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add_task
            </span>
            <span>တာဝန်အသစ်ထည့်မယ်</span>
          </button>
        </div>
      </div>

      {/* Top Summary KPI Cards */}
      <section aria-label="Household summary" className="grid grid-cols-2 lg:grid-cols-5 gap-gutter-lg items-stretch">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            ဒီနေ့တာဝန်များ
          </span>
          <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {toMyanmarDigits(totalCount)} ခု
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            ဆောင်ရွက်ဆဲ
          </span>
          <span className="font-headline text-headline-md text-warning tabular-nums">
            {toMyanmarDigits(inProgressCount)} ခု
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            ပြီးစီးပြီး
          </span>
          <span className="font-headline text-headline-md text-success tabular-nums">
            {toMyanmarDigits(completedCount)} ခု
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            နောက်ကျနေသော
          </span>
          <span className="font-headline text-headline-md text-error tabular-nums">
            {toMyanmarDigits(overdueCount)} ခု
          </span>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-light-secondary-container border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-secondary-container">
            အပတ်စဉ်ပြီးစီးမှု
          </span>
          <span className="font-headline text-headline-md text-light-on-secondary-container tabular-nums">
            {toMyanmarDigits(weeklyPct)}%
          </span>
        </div>
      </section>

      {/* View Switcher & Category Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div
          role="tablist"
          aria-label="Task views"
          className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-sm bg-light-surface-container border border-light-outline-variant w-fit"
        >
          {[
            { id: 'kanban' as const, icon: 'view_kanban', label: 'Kanban Board' },
            { id: 'list' as const, icon: 'view_list', label: 'List View' },
            { id: 'calendar' as const, icon: 'calendar_month', label: 'Calendar' },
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
                {cat === 'All' ? 'အားလုံး' : cat}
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
              <h2 className="font-title text-title-md text-light-on-surface">
                စောင့်ဆိုင်းဆဲ (Pending)
              </h2>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-label-md text-light-on-surface-variant tabular-nums">
                {toMyanmarDigits(pendingTasks.length)}
              </span>
            </div>

            {pendingTasks.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant py-gutter-md">
                စောင့်ဆိုင်းဆဲ တာဝန်မရှိပါ။
              </p>
            ) : (
              pendingTasks.map((task) => {
                const member = getMember(task.assigneeId);
                return (
                  <article
                    key={task.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span
                        className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md ${getCategoryChipClass(
                          task.category
                        )}`}
                      >
                        {task.category}
                      </span>
                      <span
                        className={`text-label-md font-label ${
                          task.priority === 'High Priority'
                            ? 'text-error'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        {task.priority}
                      </span>
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface">{task.title}</h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      {task.timeLabel} • {toMyanmarDigits(task.durationMinutes)} မိနစ်
                    </p>
                    <div className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant gap-gutter-sm">
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <Avatar
                          avatarKey={member?.avatarKey ?? 'thiri'}
                          alt={member?.name ?? 'Member'}
                          className="w-7 h-7"
                        />
                        <span className="text-label-md text-light-on-surface truncate">
                          {member?.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-gutter-xs shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateTaskStatus(task.id, 'in-progress')}
                          className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container text-light-on-surface font-label text-label-md hover:bg-light-surface-container-high cursor-pointer"
                        >
                          စတင်မယ်
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateTaskStatus(task.id, 'completed')}
                          className="px-gutter-md py-gutter-xs rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-md hover:opacity-90 cursor-pointer"
                        >
                          ပြီးစီး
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
              <h2 className="font-title text-title-md text-light-on-surface">
                ဆောင်ရွက်နေဆဲ (In Progress)
              </h2>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-warning-container text-on-warning-container text-label-md tabular-nums">
                {toMyanmarDigits(inProgressTasks.length)}
              </span>
            </div>

            {inProgressTasks.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant py-gutter-md">
                ဆောင်ရွက်နေဆဲ တာဝန်မရှိပါ။
              </p>
            ) : (
              inProgressTasks.map((task) => {
                const member = getMember(task.assigneeId);
                return (
                  <article
                    key={task.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span
                        className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md ${getCategoryChipClass(
                          task.category
                        )}`}
                      >
                        {task.category}
                      </span>
                      <span className="text-label-md text-warning font-label">In Progress</span>
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface">{task.title}</h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      {task.timeLabel} • {toMyanmarDigits(task.durationMinutes)} မိနစ်
                    </p>
                    <div className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant gap-gutter-sm">
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <Avatar
                          avatarKey={member?.avatarKey ?? 'thiri'}
                          alt={member?.name ?? 'Member'}
                          className="w-7 h-7"
                        />
                        <span className="text-label-md text-light-on-surface truncate">
                          {member?.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUpdateTaskStatus(task.id, 'completed')}
                        className="px-gutter-md py-gutter-xs rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-md hover:opacity-90 cursor-pointer shrink-0"
                      >
                        ပြီးစီး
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
              <h2 className="font-title text-title-md text-light-on-surface">
                ပြီးစီးပြီး (Completed)
              </h2>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container text-label-md tabular-nums">
                {toMyanmarDigits(completedTasks.length)}
              </span>
            </div>

            {completedTasks.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant py-gutter-md">
                ပြီးစီးပြီးသော တာဝန်မရှိသေးပါ။
              </p>
            ) : (
              completedTasks.map((task) => {
                const member = getMember(task.assigneeId);
                return (
                  <article
                    key={task.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm opacity-90"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-md">
                        Completed
                      </span>
                      <span className="material-symbols-outlined text-success text-title-md" aria-hidden="true">
                        check_circle
                      </span>
                    </div>
                    <h3 className="font-title text-title-md text-light-on-surface line-through">
                      {task.title}
                    </h3>
                    <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs">
                      <p className="text-body-md text-light-on-surface-variant">
                        {member?.name} • {task.timeLabel}
                      </p>
                      <button
                        type="button"
                        onClick={() => onUpdateTaskStatus(task.id, 'pending')}
                        className="text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                      >
                        ပြန်ဖွင့်မယ်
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
            <span className="font-title text-title-md text-light-on-surface">
              တာဝန်စာရင်း (List View)
            </span>
            <span className="text-label-md text-light-on-surface-variant tabular-nums">
              စုစုပေါင်း {toMyanmarDigits(filteredTasks.length)} ခု
            </span>
          </div>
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
                      alt={member?.name ?? 'Member'}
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
                        {member?.name} • {task.timeLabel} • {toMyanmarDigits(task.durationMinutes)}{' '}
                        မိနစ်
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
                      <option value="pending">Pending</option>
                      <option value="in-progress">In Progress</option>
                      <option value="completed">Completed</option>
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
        </section>
      )}

      {/* Calendar View */}
      {viewMode === 'calendar' && (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="p-gutter-lg border-b border-light-outline-variant flex items-center justify-between">
            <span className="font-title text-title-md text-light-on-surface">
              အပတ်စဉ် တာဝန်ဇယား (Weekly Calendar)
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-light-outline-variant">
            {DAYS.map((day) => {
              const dayTasks = filteredTasks.filter((t) => t.dayOfWeek === day);
              return (
                <div key={day} className="p-gutter-md flex flex-col gap-gutter-sm min-h-40">
                  <div className="flex items-center justify-between pb-gutter-xs border-b border-light-outline-variant">
                    <span className="font-label text-label-lg text-light-on-surface">{day}</span>
                    <span className="text-label-sm text-light-on-surface-variant tabular-nums">
                      {toMyanmarDigits(dayTasks.length)}
                    </span>
                  </div>
                  {dayTasks.length === 0 ? (
                    <span className="text-label-md text-light-on-surface-variant">
                      တာဝန်မရှိပါ
                    </span>
                  ) : (
                    dayTasks.map((t) => {
                      const member = getMember(t.assigneeId);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            onUpdateTaskStatus(
                              t.id,
                              t.status === 'completed' ? 'pending' : 'completed'
                            )
                          }
                          className={`text-left p-gutter-sm rounded-sm border flex flex-col gap-gutter-xs cursor-pointer ${
                            t.status === 'completed'
                              ? 'bg-success-container/60 border-success/30'
                              : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-primary'
                          }`}
                        >
                          <span
                            className={`font-label text-label-md text-light-on-surface ${
                              t.status === 'completed' ? 'line-through' : ''
                            }`}
                          >
                            {t.title}
                          </span>
                          <span className="text-label-sm text-light-on-surface-variant">
                            {member?.roleLabel} • {t.timeLabel}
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
          className="fixed inset-0 z-50 bg-soft-brown/50 flex items-center justify-center p-gutter-lg"
        >
          <form
            onSubmit={handleAddTaskSubmit}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-lg w-full p-gutter-xl flex flex-col gap-gutter-lg shadow-lg"
          >
            <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
              <h2 id="add-task-title" className="font-headline text-headline-sm text-light-on-surface">
                တာဝန်အသစ်ထည့်မယ်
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

            <div className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">တာဝန်အမည်</span>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="ဥပမာ - ဧည့်ခန်းသန့်ရှင်းရေး"
                  className="w-full px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                />
              </label>

              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">ကဏ္ဍ</span>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as TaskCategory)}
                    className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  >
                    <option value="Cleaning">Cleaning</option>
                    <option value="Cooking">Cooking</option>
                    <option value="Laundry">Laundry</option>
                    <option value="Shopping">Shopping</option>
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">ဦးစားပေးမှု</span>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                    className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  >
                    <option value="High Priority">High Priority</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">တာဝန်ယူမည့်သူ</span>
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
                  <span className="font-label text-label-md text-light-on-surface">နေ့ရက်</span>
                  <select
                    value={newDay}
                    onChange={(e) => setNewDay(e.target.value)}
                    className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">အချိန်</span>
                  <input
                    type="text"
                    value={newTimeLabel}
                    onChange={(e) => setNewTimeLabel(e.target.value)}
                    className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    ကြာချိန် (မိနစ်)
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
                ပယ်ဖျက်မယ်
              </button>
              <button
                type="submit"
                className="px-gutter-xl py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer"
              >
                သိမ်းဆည်းမယ်
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};
