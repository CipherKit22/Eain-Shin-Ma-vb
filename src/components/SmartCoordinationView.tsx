import React from 'react';
import {
  TASK_CATEGORY_LABELS,
  TRANSLATIONS,
  formatDigits,
  formatOccupationRole,
  localizeTimeLabel,
  type Language,
} from '../i18n/translations';
import type {
  AppView,
  AvailabilityStatus,
  ExchangeRequest,
  FamilyMember,
  HouseholdTask,
  SmartSuggestion,
  TaskCategory,
} from '../types';
import { Avatar } from './Avatar';
import { TaskAssistantBubble } from './TaskAssistantBubble';

interface SmartCoordinationViewProps {
  language: Language;
  members: FamilyMember[];
  tasks: HouseholdTask[];
  currentUser: FamilyMember | null;
  suggestions: SmartSuggestion[];
  exchanges: ExchangeRequest[];
  onNavigate: (view: AppView) => void;
  onUpdateAvailability: (memberId: string, status: AvailabilityStatus, label: string) => void;
  onCreateSuggestion: (payload: Omit<SmartSuggestion, 'id' | 'status'>) => void;
  onAcceptSuggestion: (suggestionId: string, memberId: string) => void;
  onDeferSuggestion: (suggestionId: string) => void;
  onCreateExchange: (payload: Omit<ExchangeRequest, 'id' | 'timeAgo' | 'status'>) => void;
  onApproveExchange: (exchangeId: string) => void;
  onAdjustExchangeTime: (exchangeId: string, newTime: string) => void;
  onToggleRestDay: (memberId: string) => void;
  onOpenProfile: () => void;
}

const BAR_PALETTE = ['bg-terracotta', 'bg-light-secondary', 'bg-information', 'bg-success'];

const AVAILABILITY_LABELS: Record<AvailabilityStatus, { my: string; en: string }> = {
  available: { my: 'အားလပ်နေသည်', en: 'Available' },
  partially: { my: 'တစ်ပိုင်းအားလပ်', en: 'Partly free' },
  busy: { my: 'အလုပ်များနေသည်', en: 'Busy' },
  rest: { my: 'အနားယူနေသည်', en: 'Rest' },
};

// Strict Green / Yellow / Red availability indicators
const AVAILABILITY_DOTS: Record<AvailabilityStatus, string> = {
  available: 'bg-status-green',
  partially: 'bg-status-yellow',
  busy: 'bg-status-red',
  rest: 'bg-status-red',
};

const AVAILABILITY_PILLS: Record<AvailabilityStatus, string> = {
  available: 'bg-status-green-bg text-status-green-text border-status-green/40',
  partially: 'bg-status-yellow-bg text-status-yellow-text border-status-yellow/40',
  busy: 'bg-status-red-bg text-status-red-text border-status-red/40',
  rest: 'bg-status-red-bg text-status-red-text border-status-red/40',
};

export const SmartCoordinationView: React.FC<SmartCoordinationViewProps> = ({
  language,
  members,
  tasks,
  currentUser,
  suggestions,
  exchanges,
  onNavigate,
  onUpdateAvailability,
  onCreateSuggestion,
  onAcceptSuggestion,
  onDeferSuggestion,
  onCreateExchange,
  onApproveExchange,
  onAdjustExchangeTime,
  onToggleRestDay,
  onOpenProfile,
}) => {
  const t = TRANSLATIONS[language];

  const [reassigningId, setReassigningId] = React.useState<string | null>(null);
  const [selectedReassignMember, setSelectedReassignMember] = React.useState<Record<string, string>>(
    {}
  );
  const [adjustingExchangeId, setAdjustingExchangeId] = React.useState<string | null>(null);
  const [exchangeTimeDraft, setExchangeTimeDraft] = React.useState('');

  // Create Suggestion modal state
  const [isSuggestionModalOpen, setIsSuggestionModalOpen] = React.useState(false);
  const [sugTitle, setSugTitle] = React.useState('');
  const [sugCategory, setSugCategory] = React.useState<TaskCategory>('Cleaning');
  const [sugTime, setSugTime] = React.useState(language === 'my' ? 'ည ၈:၀၀' : '8:00 PM');
  const [sugDuration, setSugDuration] = React.useState(20);
  const [sugMemberId, setSugMemberId] = React.useState(members[0]?.id ?? '');
  const [sugReason, setSugReason] = React.useState('');
  const [sugError, setSugError] = React.useState('');

  // Create Exchange modal state
  const [isExchangeModalOpen, setIsExchangeModalOpen] = React.useState(false);
  const otherMembers = React.useMemo(
    () => members.filter((m) => m.id !== currentUser?.id),
    [members, currentUser]
  );
  const [exToMemberId, setExToMemberId] = React.useState(otherMembers[0]?.id ?? '');
  const [exTaskTitle, setExTaskTitle] = React.useState('');
  const [exProposedTime, setExProposedTime] = React.useState(
    language === 'my' ? 'ညနေ ၆:၃၀' : '6:30 PM'
  );
  const [exMessage, setExMessage] = React.useState('');
  const [exError, setExError] = React.useState('');

  React.useEffect(() => {
    if (members.length > 0 && !members.some((m) => m.id === sugMemberId)) {
      setSugMemberId(members[0].id);
    }
    if (otherMembers.length > 0 && !otherMembers.some((m) => m.id === exToMemberId)) {
      setExToMemberId(otherMembers[0].id);
    } else if (otherMembers.length === 0) {
      setExToMemberId('');
    }
  }, [members, otherMembers, sugMemberId, exToMemberId]);

  const getMember = (id: string) => members.find((m) => m.id === id);
  const maxHours = Math.max(...members.map((m) => m.weeklyHours), 8);
  const memberFallback = language === 'my' ? 'မိသားစုဝင်' : 'Member';

  const handleSuggestionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sugMemberId) {
      setSugError(
        language === 'my' ? 'မိသားစုဝင်တစ်ဦး အရင်ထည့်ပါ။' : 'Please add a family member first.'
      );
      return;
    }
    if (!sugTitle.trim() || !sugReason.trim()) {
      setSugError(
        language === 'my'
          ? 'တာဝန်အမည်နှင့် အကြောင်းအရင်းကို ဖြည့်သွင်းပါ။'
          : 'Please enter both the task name and reason.'
      );
      return;
    }
    onCreateSuggestion({
      taskTitle: sugTitle.trim(),
      category: sugCategory,
      timeLabel: sugTime.trim() || (language === 'my' ? 'ည ၈:၀၀' : '8:00 PM'),
      durationMinutes: Number(sugDuration) || 20,
      recommendedMemberId: sugMemberId,
      reason: sugReason.trim(),
    });
    setSugTitle('');
    setSugReason('');
    setSugError('');
    setIsSuggestionModalOpen(false);
  };

  const handleExchangeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !exToMemberId) {
      setExError(
        language === 'my'
          ? 'လဲလှယ်ရန် အခြားမိသားစုဝင်တစ်ဦးကို ရွေးချယ်ပါ။'
          : 'Please select another family member to swap with.'
      );
      return;
    }
    if (!exTaskTitle.trim() || !exMessage.trim()) {
      setExError(
        language === 'my'
          ? 'တာဝန်နှင့် စာသားကို ဖြည့်သွင်းပါ။'
          : 'Please fill in both the task and message.'
      );
      return;
    }
    onCreateExchange({
      fromMemberId: currentUser.id,
      toMemberId: exToMemberId,
      taskTitle: exTaskTitle.trim(),
      proposedTime: exProposedTime.trim() || (language === 'my' ? 'ညနေ ၆:၃၀' : '6:30 PM'),
      message: exMessage.trim(),
    });
    setExTaskTitle('');
    setExMessage('');
    setExError('');
    setIsExchangeModalOpen(false);
  };

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 md:px-8 py-6 flex flex-col gap-6 pb-24 md:pb-12">
      {/* Unified Header with Task Board | Fair Share | History Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            {t.smartTitle}
          </h1>
          <p className="text-body-md text-light-on-surface-variant">{t.smartSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex flex-wrap items-center p-1 rounded-xl bg-light-surface-container border border-light-outline-variant max-w-full">
            <button
              type="button"
              onClick={() => onNavigate('household')}
              className="px-3 py-1.5 rounded-lg text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md cursor-pointer"
            >
              {t.tasksTabBoard}
            </button>
            <button
              type="button"
              className="px-3 py-1.5 rounded-lg bg-white text-light-on-surface font-label text-label-md font-semibold shadow-xs"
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
            onClick={() => setIsSuggestionModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              lightbulb
            </span>
            <span>{t.newSuggestionBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExchangeModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-md font-semibold cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              swap_horiz
            </span>
            <span>{t.newExchangeBtn}</span>
          </button>
        </div>
      </div>

      {/* Availability Status Strip with Green / Yellow / Red & Time Slots */}
      {members.length === 0 ? (
        <section className="bg-white border border-light-outline-variant rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-title text-title-md text-light-on-surface">{t.noMembersTitle}</h2>
            <p className="text-body-md text-light-on-surface-variant">{t.noMembersSmartDesc}</p>
          </div>
          <button
            type="button"
            onClick={onOpenProfile}
            className="self-start sm:self-auto px-4 py-2 rounded-xl bg-saffron text-on-saffron font-label text-label-md font-semibold shrink-0 cursor-pointer"
          >
            {t.addMemberBtn}
          </button>
        </section>
      ) : (
        <section
          aria-label="Family availability"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          {members.map((member) => (
            <div
              key={member.id}
              className="bg-white border border-light-outline-variant rounded-2xl p-4 flex flex-col gap-2.5"
            >
              <div className="flex items-center gap-3">
                <Avatar avatarKey={member.avatarKey} alt={member.name} className="w-10 h-10" />
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-title-md text-light-on-surface truncate">
                    {member.name}
                  </span>
                  <span className="text-label-sm text-light-on-surface-variant truncate">
                    {member.roleLabel} · {formatOccupationRole(member.occupationRole, language)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-label-sm font-label font-semibold ${
                    AVAILABILITY_PILLS[member.availability]
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      AVAILABILITY_DOTS[member.availability]
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {AVAILABILITY_LABELS[member.availability][language] ?? member.availabilityLabel}
                  </span>
                </span>
              </div>

              {member.availableSlots && member.availableSlots.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1 border-t border-light-outline-variant">
                  {member.availableSlots.map((slot) => (
                    <span
                      key={slot.id}
                      className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-light-surface-container-low text-light-on-surface-variant"
                    >
                      {slot.from}–{slot.to}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Your Quick Status Bar (Green / Yellow / Red) */}
      {currentUser && (
        <div className="flex flex-wrap items-center gap-2 bg-white border border-light-outline-variant rounded-2xl px-4 py-3">
          <span className="font-label text-label-md text-light-on-surface-variant mr-1">
            {t.yourStatusLabel}
          </span>
          {[
            {
              status: 'available' as const,
              dot: 'bg-status-green',
              activeCls: 'bg-status-green-bg border-status-green text-status-green-text',
              label: t.statusAvailable,
              badge: 'Available now',
            },
            {
              status: 'partially' as const,
              dot: 'bg-status-yellow',
              activeCls: 'bg-status-yellow-bg border-status-yellow text-status-yellow-text',
              label: t.statusPartially,
              badge: 'Partly free',
            },
            {
              status: 'busy' as const,
              dot: 'bg-status-red',
              activeCls: 'bg-status-red-bg border-status-red text-status-red-text',
              label: t.statusBusy,
              badge: 'Busy right now',
            },
            {
              status: 'rest' as const,
              dot: 'bg-status-red',
              activeCls: 'bg-status-red-bg border-status-red text-status-red-text',
              label: t.statusRest,
              badge: 'Taking Rest',
            },
          ].map((opt) => {
            const active = currentUser.availability === opt.status;
            return (
              <button
                key={opt.status}
                type="button"
                onClick={() => onUpdateAvailability(currentUser.id, opt.status, opt.badge)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-label text-label-md border transition-colors cursor-pointer ${
                  active
                    ? `${opt.activeCls} font-semibold`
                    : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${opt.dot}`} aria-hidden="true" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main 2-Column Smart Distribution Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-headline-sm text-light-on-surface">
              {t.suggestionsHeading}
            </h2>
            <span className="text-label-md text-light-on-surface-variant">{t.consentBadge}</span>
          </div>

          {suggestions.length === 0 ? (
            <div className="bg-white border border-light-outline-variant rounded-2xl p-6 flex flex-col gap-3">
              <p className="text-body-md text-light-on-surface-variant">{t.noSuggestionsHint}</p>
              <button
                type="button"
                onClick={() => setIsSuggestionModalOpen(true)}
                className="self-start px-4 py-2 rounded-xl bg-light-secondary-container text-light-on-secondary-container font-label text-label-md cursor-pointer"
              >
                {t.addSuggestionBtn}
              </button>
            </div>
          ) : (
            suggestions.map((sug) => {
              const targetMemberId = selectedReassignMember[sug.id] ?? sug.recommendedMemberId;
              const targetMember = getMember(targetMemberId);
              const isReassigning = reassigningId === sug.id;

              return (
                <article
                  key={sug.id}
                  className="bg-white border border-light-outline-variant rounded-2xl p-5 flex flex-col gap-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <h3 className="font-title text-title-lg text-light-on-surface">
                        {sug.taskTitle}
                      </h3>
                      <p className="text-label-md text-light-on-surface-variant tabular-nums">
                        {TASK_CATEGORY_LABELS[sug.category]?.[language] ?? sug.category} ·{' '}
                        {localizeTimeLabel(sug.timeLabel, language)} ·{' '}
                        {formatDigits(sug.durationMinutes, language)} {t.minutesUnit}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant">
                      <Avatar
                        avatarKey={targetMember?.avatarKey ?? 'thiri'}
                        alt={targetMember?.name ?? memberFallback}
                        className="w-7 h-7"
                      />
                      <span className="text-label-md text-light-on-surface font-medium">
                        {targetMember?.name ?? memberFallback}
                      </span>
                    </div>
                  </div>

                  <p className="text-body-md text-light-on-surface-variant bg-light-surface-container-low rounded-xl px-3.5 py-2.5">
                    {sug.reason}
                  </p>

                  {isReassigning && sug.status === 'pending' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        {t.chooseOtherMember}
                      </span>
                      {members.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedReassignMember((prev) => ({ ...prev, [sug.id]: m.id }));
                            setReassigningId(null);
                          }}
                          className={`px-3 py-1 rounded-xl font-label text-label-sm cursor-pointer border ${
                            targetMemberId === m.id
                              ? 'bg-light-primary text-light-on-primary border-light-primary'
                              : 'bg-white border-light-outline-variant text-light-on-surface'
                          }`}
                        >
                          {m.name}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-light-outline-variant">
                    {sug.status === 'accepted' ? (
                      <span className="inline-flex items-center gap-1.5 text-label-md font-semibold text-success">
                        <span className="material-symbols-outlined text-title-md">check_circle</span>
                        {t.acceptedBadge}
                      </span>
                    ) : sug.status === 'deferred' ? (
                      <span className="text-label-md text-light-on-surface-variant">
                        {t.deferredBadge}
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onAcceptSuggestion(sug.id, targetMemberId)}
                          className="px-4 py-2 rounded-xl bg-light-secondary text-light-on-secondary font-label text-label-md font-semibold hover:opacity-90 cursor-pointer"
                        >
                          {t.acceptSugBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setReassigningId((prev) => (prev === sug.id ? null : sug.id))
                          }
                          className="px-4 py-2 rounded-xl bg-white border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low cursor-pointer"
                        >
                          {t.reassignBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeferSuggestion(sug.id)}
                          className="px-3 py-2 rounded-xl text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md cursor-pointer"
                        >
                          {t.deferBtn}
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })
          )}

          {/* Task Exchange Request Cards */}
          <h2 className="font-display text-headline-sm text-light-on-surface pt-2">
            {t.exchangesHeading}
          </h2>

          {exchanges.length === 0 ? (
            <div className="bg-white border border-light-outline-variant rounded-2xl p-6 flex flex-col gap-3">
              <p className="text-body-md text-light-on-surface-variant">{t.noExchangesHint}</p>
              <button
                type="button"
                onClick={() => setIsExchangeModalOpen(true)}
                className="self-start px-4 py-2 rounded-xl bg-light-primary-container text-light-on-primary-container font-label text-label-md cursor-pointer"
              >
                {t.newExchangeBtn}
              </button>
            </div>
          ) : (
            exchanges.map((ex) => {
              const fromMember = getMember(ex.fromMemberId);
              const toMember = getMember(ex.toMemberId);
              const isAdjusting = adjustingExchangeId === ex.id;

              return (
                <article
                  key={ex.id}
                  className="bg-white border border-light-outline-variant rounded-2xl p-5 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                      className={`text-label-md font-semibold ${
                        ex.status === 'approved' ? 'text-success' : 'text-warning'
                      }`}
                    >
                      {ex.status === 'approved' ? t.exchangeApprovedBadge : t.exchangePendingBadge}
                    </span>
                    <span className="text-label-sm text-light-on-surface-variant">
                      {localizeTimeLabel(ex.timeAgo, language)}
                    </span>
                  </div>

                  <h3 className="font-title text-title-md text-light-on-surface">
                    {language === 'my'
                      ? `${fromMember?.name ?? memberFallback} ${t.exchangeHeadlineFrom} ${
                          toMember?.name ?? memberFallback
                        } ${t.exchangeHeadlineTo} ${ex.taskTitle}`
                      : `${ex.taskTitle}: ${fromMember?.name ?? memberFallback} → ${
                          toMember?.name ?? memberFallback
                        }`}
                  </h3>
                  <p className="text-body-md text-light-on-surface-variant">{ex.message}</p>
                  <p className="text-label-md text-light-primary">
                    {t.scheduledTimeLabel} {localizeTimeLabel(ex.proposedTime, language)}
                  </p>

                  {isAdjusting && (
                    <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant">
                      <input
                        type="text"
                        value={exchangeTimeDraft}
                        onChange={(e) => setExchangeTimeDraft(e.target.value)}
                        className="min-w-0 flex-1 px-3 py-1.5 rounded-xl bg-white border border-light-outline-variant text-body-md"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!exchangeTimeDraft.trim()) return;
                          onAdjustExchangeTime(ex.id, exchangeTimeDraft.trim());
                          setAdjustingExchangeId(null);
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-light-secondary text-light-on-secondary font-label text-label-md cursor-pointer"
                      >
                        {t.updateTimeBtn}
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-light-outline-variant">
                    {ex.status === 'approved' ? (
                      <span className="text-label-md font-semibold text-success">
                        {t.exchangeAcceptedBtn}
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onApproveExchange(ex.id)}
                          className="px-4 py-2 rounded-xl bg-saffron text-on-saffron font-label text-label-md font-semibold hover:bg-saffron-hover cursor-pointer"
                        >
                          {t.acceptExchangeBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isAdjusting) {
                              setAdjustingExchangeId(null);
                            } else {
                              setExchangeTimeDraft(ex.proposedTime);
                              setAdjustingExchangeId(ex.id);
                            }
                          }}
                          className="px-4 py-2 rounded-xl bg-white border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low cursor-pointer"
                        >
                          {t.adjustTimeBtn}
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Right: Fair Workload Comparison */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="bg-white border border-light-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-headline-sm text-light-on-surface">
                {t.workloadTitle}
              </h2>
              <p className="text-body-md text-light-on-surface-variant">{t.workloadDesc}</p>
            </div>

            {members.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant">{t.workloadEmpty}</p>
            ) : (
              <div className="flex flex-col gap-4">
                {members.map((member, idx) => {
                  const pct = Math.min(100, Math.round((member.weeklyHours / maxHours) * 100));
                  const barColor = BAR_PALETTE[idx % BAR_PALETTE.length];
                  return (
                    <div key={member.id} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-label-md font-semibold text-light-on-surface">
                          {member.name}
                        </span>
                        <span className="text-label-md text-light-on-surface-variant tabular-nums">
                          {formatDigits(member.weeklyHours.toFixed(1), language)} {t.hoursPerWeek}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
                        <div
                          className={`h-full ${barColor} rounded-full transition-all duration-300`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {currentUser && (
              <div className="p-4 rounded-xl bg-light-secondary-container/70 text-light-on-secondary-container flex flex-col gap-3">
                <p className="text-body-md">{t.restDayDesc}</p>
                <button
                  type="button"
                  onClick={() => onToggleRestDay(currentUser.id)}
                  className={`self-start px-3.5 py-2 rounded-xl font-label text-label-md font-semibold cursor-pointer ${
                    currentUser.isRestDay
                      ? 'bg-status-red text-white'
                      : 'bg-white border border-light-outline-variant text-light-on-surface'
                  }`}
                >
                  {currentUser.isRestDay ? t.restDayActive : t.restDayToggle}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Create Smart Suggestion Modal */}
      {isSuggestionModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-suggestion-title"
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <form
            onSubmit={handleSuggestionSubmit}
            className="bg-white border border-light-outline-variant rounded-2xl max-w-lg w-full p-5 sm:p-6 flex flex-col gap-4 shadow-lg max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
              <h2
                id="add-suggestion-title"
                className="font-display text-headline-sm text-light-on-surface"
              >
                {t.addSugModalTitle}
              </h2>
              <button
                type="button"
                onClick={() => setIsSuggestionModalOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-xl text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg">close</span>
              </button>
            </div>

            {members.length === 0 ? (
              <div className="flex flex-col gap-3 py-2">
                <p className="text-body-md text-light-on-surface-variant">{t.needMemberModalText}</p>
                <button
                  type="button"
                  onClick={() => {
                    setIsSuggestionModalOpen(false);
                    onOpenProfile();
                  }}
                  className="self-start px-4 py-2 rounded-xl bg-saffron text-on-saffron font-label text-label-md font-semibold cursor-pointer"
                >
                  {t.addMemberBtn}
                </button>
              </div>
            ) : (
              <>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">{t.taskNameLabel}</span>
                  <input
                    type="text"
                    value={sugTitle}
                    onChange={(e) => setSugTitle(e.target.value)}
                    placeholder={t.taskNamePlaceholder}
                    className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">{t.categoryLabel}</span>
                    <select
                      value={sugCategory}
                      onChange={(e) => setSugCategory(e.target.value as TaskCategory)}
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
                    <span className="font-label text-label-md">{t.assigneeLabel}</span>
                    <select
                      value={sugMemberId}
                      onChange={(e) => setSugMemberId(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">{t.timeLabel}</span>
                    <input
                      type="text"
                      value={sugTime}
                      onChange={(e) => setSugTime(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">{t.durationMinutesLabel}</span>
                    <input
                      type="number"
                      min={5}
                      max={180}
                      value={sugDuration}
                      onChange={(e) => setSugDuration(Number(e.target.value))}
                      className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md tabular-nums"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">{t.reasonLabel}</span>
                  <textarea
                    rows={3}
                    value={sugReason}
                    onChange={(e) => setSugReason(e.target.value)}
                    placeholder={t.reasonPlaceholder}
                    className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  />
                </label>

                {sugError && <p className="text-label-md text-error">{sugError}</p>}

                <div className="flex justify-end gap-3 pt-3 border-t border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => setIsSuggestionModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-light-outline-variant font-label text-label-md cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-saffron text-on-saffron font-label text-label-md font-semibold cursor-pointer"
                  >
                    {t.saveSugBtn}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}

      {/* Create Exchange Request Modal */}
      {isExchangeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-exchange-title"
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <form
            onSubmit={handleExchangeSubmit}
            className="bg-white border border-light-outline-variant rounded-2xl max-w-lg w-full p-5 sm:p-6 flex flex-col gap-4 shadow-lg max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
              <h2
                id="add-exchange-title"
                className="font-display text-headline-sm text-light-on-surface"
              >
                {t.addExchangeModalTitle}
              </h2>
              <button
                type="button"
                onClick={() => setIsExchangeModalOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-xl text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg">close</span>
              </button>
            </div>

            {!currentUser || members.length < 2 ? (
              <div className="flex flex-col gap-3 py-2">
                <p className="text-body-md text-light-on-surface-variant">
                  {language === 'my'
                    ? 'တာဝန်လဲလှယ်ရန် မိသားစုဝင် အနည်းဆုံး ၂ ဦး ထည့်ပါ။'
                    : 'Please add at least 2 family members to request a swap.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsExchangeModalOpen(false);
                    onOpenProfile();
                  }}
                  className="self-start px-4 py-2 rounded-xl bg-saffron text-on-saffron font-label text-label-md font-semibold cursor-pointer"
                >
                  {t.addMemberBtn}
                </button>
              </div>
            ) : (
              <>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">{t.exchangeTaskLabel}</span>
                  <input
                    type="text"
                    value={exTaskTitle}
                    onChange={(e) => setExTaskTitle(e.target.value)}
                    placeholder={t.taskNamePlaceholder}
                    className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">{t.exchangeToLabel}</span>
                    <select
                      value={exToMemberId}
                      onChange={(e) => setExToMemberId(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                    >
                      {otherMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">{t.timeLabel}</span>
                    <input
                      type="text"
                      value={exProposedTime}
                      onChange={(e) => setExProposedTime(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">{t.exchangeMsgLabel}</span>
                  <textarea
                    rows={3}
                    value={exMessage}
                    onChange={(e) => setExMessage(e.target.value)}
                    placeholder={t.exchangeMsgPlaceholder}
                    className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  />
                </label>

                {exError && <p className="text-label-md text-error">{exError}</p>}

                <div className="flex justify-end gap-3 pt-3 border-t border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => setIsExchangeModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-light-outline-variant font-label text-label-md cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-saffron text-on-saffron font-label text-label-md font-semibold cursor-pointer"
                  >
                    {t.sendRequestBtn}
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
