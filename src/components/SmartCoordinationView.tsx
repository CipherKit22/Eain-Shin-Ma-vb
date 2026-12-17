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
  AvailabilityStatus,
  ExchangeRequest,
  FamilyMember,
  SmartSuggestion,
  TaskCategory,
} from '../types';
import { Avatar } from './Avatar';

interface SmartCoordinationViewProps {
  language: Language;
  members: FamilyMember[];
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
  available: { my: 'အားလပ်နေသည်', en: 'Available now' },
  partially: { my: 'တစ်ပိုင်းအားလပ်', en: 'Partially free' },
  busy: { my: 'အလုပ်များနေသည်', en: 'Busy right now' },
  rest: { my: 'အနားယူနေသည်', en: 'Taking Rest' },
};

export const SmartCoordinationView: React.FC<SmartCoordinationViewProps> = ({
  language,
  members,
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

  const getAvailabilityBadgeClass = (status: AvailabilityStatus) => {
    switch (status) {
      case 'available':
        return 'bg-success-container text-on-success-container';
      case 'partially':
        return 'bg-warning-container text-on-warning-container';
      case 'busy':
      case 'rest':
        return 'bg-error-container text-on-error-container';
    }
  };

  const maxHours = Math.max(...members.map((m) => m.weeklyHours), 8);
  const memberFallback = language === 'my' ? 'မိသားစုဝင်' : 'Member';

  const handleSuggestionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sugMemberId) {
      setSugError(
        language === 'my'
          ? 'မိသားစုဝင်တစ်ဦးကို အရင်ထည့်သွင်းပေးပါ။'
          : 'Please add a family member first.'
      );
      return;
    }
    if (!sugTitle.trim() || !sugReason.trim()) {
      setSugError(
        language === 'my'
          ? 'တာဝန်အမည်နှင့် အကြံပြုရသည့် အကြောင်းအရင်းကို ဖြည့်သွင်းပေးပါ။'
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
          ? 'တာဝန်လဲလှယ်ရန် အခြားမိသားစုဝင်တစ်ဦးကို ရွေးချယ်ပေးပါ။'
          : 'Please select another family member to swap with.'
      );
      return;
    }
    if (!exTaskTitle.trim() || !exMessage.trim()) {
      setExError(
        language === 'my'
          ? 'လဲလှယ်လိုသည့် တာဝန်နှင့် စာသားကို ဖြည့်သွင်းပေးပါ။'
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
    <main className="max-w-7xl mx-auto px-3 sm:px-4 md:px-page-margin py-5 sm:py-gutter-xl flex flex-col gap-5 sm:gap-gutter-xl pb-24 md:pb-gutter-2xl">
      {/* Breadcrumb back to Household Board */}
      <div className="flex items-center justify-between flex-wrap gap-gutter-md">
        <button
          type="button"
          onClick={() => onNavigate('household')}
          className="inline-flex items-center gap-gutter-xs text-label-lg font-label text-light-primary hover:underline cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>{t.backToHousehold}</span>
        </button>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setIsSuggestionModalOpen(true)}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              lightbulb
            </span>
            <span>{t.newSuggestionBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsExchangeModalOpen(true)}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              swap_horiz
            </span>
            <span>{t.newExchangeBtn}</span>
          </button>
        </div>
      </div>

      {/* Page Title & Quick Availability Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            {t.smartTitle}
          </h1>
          <p className="text-body-md text-light-on-surface-variant">{t.smartSubtitle}</p>
        </div>

        {currentUser ? (
          <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
            <span className="font-label text-label-md text-light-on-surface-variant">
              {t.yourStatusLabel}
            </span>
            {[
              { status: 'available' as const, label: t.statusAvailable, badge: 'Available now' },
              { status: 'busy' as const, label: t.statusBusy, badge: 'Busy right now' },
              { status: 'rest' as const, label: t.statusRest, badge: 'Taking Rest' },
            ].map((opt) => {
              const active = currentUser.availability === opt.status;
              return (
                <button
                  key={opt.status}
                  type="button"
                  onClick={() => onUpdateAvailability(currentUser.id, opt.status, opt.badge)}
                  className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-success-container text-on-success-container border-success'
                      : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant hover:border-light-primary'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenProfile}
            className="self-start px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md shrink-0 cursor-pointer"
          >
            {t.addMemberBtn}
          </button>
        )}
      </div>

      {/* Family Availability Strip */}
      {members.length === 0 ? (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-title text-title-md text-light-on-surface">{t.noMembersTitle}</h2>
            <p className="text-body-md text-light-on-surface-variant">{t.noMembersSmartDesc}</p>
          </div>
          <button
            type="button"
            onClick={onOpenProfile}
            className="self-start sm:self-auto px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md shrink-0 cursor-pointer"
          >
            {t.addMemberBtn}
          </button>
        </section>
      ) : (
        <section
          aria-label="Family availability status"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch"
        >
          {members.map((member) => (
            <div
              key={member.id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex items-center gap-gutter-md"
            >
              <Avatar avatarKey={member.avatarKey} alt={member.name} className="w-11 h-11" />
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <span className="font-title text-title-md text-light-on-surface truncate">
                  {member.name}
                </span>
                <span
                  className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md w-fit ${getAvailabilityBadgeClass(
                    member.availability
                  )}`}
                >
                  {AVAILABILITY_LABELS[member.availability][language] ?? member.availabilityLabel}
                </span>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Main 2-Column Smart Distribution Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left: Suggested Assignments & Task Exchange */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-gutter-md">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {t.suggestionsHeading}
            </h2>
            <span className="px-gutter-md py-gutter-xs rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-md shrink-0">
              {t.consentBadge}
            </span>
          </div>

          {suggestions.length === 0 ? (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md">
              <p className="text-body-md text-light-on-surface-variant">{t.noSuggestionsHint}</p>
              <button
                type="button"
                onClick={() => setIsSuggestionModalOpen(true)}
                className="self-start px-gutter-lg py-gutter-sm rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-md cursor-pointer"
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
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 sm:p-gutter-xl flex flex-col gap-gutter-lg shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-primary">
                        {t.smartRecBadge}
                      </span>
                      <h3 className="font-title text-title-lg text-light-on-surface">
                        {sug.taskTitle}
                      </h3>
                      <p className="text-body-md text-light-on-surface-variant">
                        {t.scheduledTimeLabel} {localizeTimeLabel(sug.timeLabel, language)} •{' '}
                        {t.estDurationLabel} {formatDigits(sug.durationMinutes, language)}{' '}
                        {t.minutesUnit}
                      </p>
                    </div>

                    <div className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-secondary-container text-light-on-secondary-container">
                      <Avatar
                        avatarKey={targetMember?.avatarKey ?? 'thiri'}
                        alt={targetMember?.name ?? memberFallback}
                        className="w-8 h-8"
                      />
                      <span className="text-label-md">
                        {t.recommendedForLabel} {targetMember?.name ?? memberFallback}
                      </span>
                    </div>
                  </div>

                  <div className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant flex items-start gap-gutter-md">
                    <span
                      className="material-symbols-outlined text-title-lg text-light-secondary shrink-0"
                      aria-hidden="true"
                    >
                      lightbulb
                    </span>
                    <p className="text-body-md text-light-on-surface">{sug.reason}</p>
                  </div>

                  {isReassigning && sug.status === 'pending' && (
                    <div className="flex flex-wrap items-center gap-gutter-sm p-gutter-md rounded-sm bg-light-surface-container border border-light-outline-variant">
                      <span className="font-label text-label-md text-light-on-surface">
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
                          className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-md cursor-pointer ${
                            targetMemberId === m.id
                              ? 'bg-light-primary text-light-on-primary'
                              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
                          }`}
                        >
                          {m.name}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
                    {sug.status === 'accepted' ? (
                      <span className="px-gutter-lg py-gutter-sm rounded-sm bg-success-container text-on-success-container font-label text-label-lg inline-flex items-center gap-gutter-xs">
                        <span className="material-symbols-outlined text-title-md">check_circle</span>
                        {t.acceptedBadge}
                      </span>
                    ) : sug.status === 'deferred' ? (
                      <span className="px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container text-light-on-surface-variant font-label text-label-lg">
                        {t.deferredBadge}
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onAcceptSuggestion(sug.id, targetMemberId)}
                          className="px-gutter-lg py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-lg hover:opacity-90 cursor-pointer"
                        >
                          {t.acceptSugBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setReassigningId((prev) => (prev === sug.id ? null : sug.id))
                          }
                          className="px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container cursor-pointer"
                        >
                          {t.reassignBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeferSuggestion(sug.id)}
                          className="px-gutter-md py-gutter-sm rounded-sm text-light-on-surface-variant hover:text-light-on-surface font-label text-label-lg cursor-pointer"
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
          <div className="flex items-center justify-between gap-gutter-md pt-gutter-sm">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              {t.exchangesHeading}
            </h2>
          </div>

          {exchanges.length === 0 ? (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md">
              <p className="text-body-md text-light-on-surface-variant">{t.noExchangesHint}</p>
              <button
                type="button"
                onClick={() => setIsExchangeModalOpen(true)}
                className="self-start px-gutter-lg py-gutter-sm rounded-sm bg-light-primary-container text-light-on-primary-container font-label text-label-md cursor-pointer"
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
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-4 sm:p-gutter-xl flex flex-col gap-gutter-md shadow-sm"
                >
                  <div className="flex items-center justify-between gap-gutter-md flex-wrap">
                    <span
                      className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md ${
                        ex.status === 'approved'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {ex.status === 'approved' ? t.exchangeApprovedBadge : t.exchangePendingBadge}
                    </span>
                    <span className="text-label-md text-light-on-surface-variant">
                      {localizeTimeLabel(ex.timeAgo, language)}
                    </span>
                  </div>

                  <h3 className="font-title text-title-md text-light-on-surface">
                    {language === 'my'
                      ? `${fromMember?.name ?? memberFallback} ${t.exchangeHeadlineFrom} ${
                          toMember?.name ?? memberFallback
                        } ${t.exchangeHeadlineTo} ${ex.taskTitle} ${t.exchangeHeadlineSuffix}`
                      : `${ex.taskTitle} ${t.exchangeHeadlineSuffix}: ${
                          fromMember?.name ?? memberFallback
                        } → ${toMember?.name ?? memberFallback}`}
                  </h3>
                  <p className="text-body-md text-light-on-surface-variant">{ex.message}</p>
                  <p className="text-label-md text-light-primary">
                    {t.scheduledTimeLabel} {localizeTimeLabel(ex.proposedTime, language)}
                  </p>

                  {isAdjusting && (
                    <div className="flex flex-wrap items-center gap-gutter-sm p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                      <input
                        type="text"
                        value={exchangeTimeDraft}
                        onChange={(e) => setExchangeTimeDraft(e.target.value)}
                        className="min-w-0 flex-1 px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-body-md"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!exchangeTimeDraft.trim()) return;
                          onAdjustExchangeTime(ex.id, exchangeTimeDraft.trim());
                          setAdjustingExchangeId(null);
                        }}
                        className="px-gutter-md py-gutter-xs rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-md cursor-pointer"
                      >
                        {t.updateTimeBtn}
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-sm">
                    {ex.status === 'approved' ? (
                      <span className="px-gutter-lg py-gutter-sm rounded-sm bg-success-container text-on-success-container font-label text-label-lg">
                        {t.exchangeAcceptedBtn}
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onApproveExchange(ex.id)}
                          className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer"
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
                          className="px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container cursor-pointer"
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

        {/* Right: Fair Workload Comparison (No ranking/competition) */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-xl">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-lg shadow-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                {t.workloadTitle}
              </h2>
              <p className="text-body-md text-light-on-surface-variant">{t.workloadDesc}</p>
            </div>

            {members.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant">{t.workloadEmpty}</p>
            ) : (
              <div className="flex flex-col gap-gutter-lg">
                {members.map((member, idx) => {
                  const pct = Math.min(100, Math.round((member.weeklyHours / maxHours) * 100));
                  const barColor = BAR_PALETTE[idx % BAR_PALETTE.length];
                  return (
                    <div key={member.id} className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-label-lg text-light-on-surface">
                          {member.name}
                        </span>
                        <span className="text-label-md text-light-on-surface-variant tabular-nums">
                          {formatDigits(member.weeklyHours.toFixed(1), language)} {t.hoursPerWeek}
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-light-surface-container overflow-hidden">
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
              <div className="p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container flex flex-col gap-gutter-sm">
                <div className="flex items-start gap-gutter-sm">
                  <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                    favorite
                  </span>
                  <span className="text-body-md">{t.restDayDesc}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleRestDay(currentUser.id)}
                  className={`self-start px-gutter-md py-gutter-xs rounded-sm font-label text-label-md cursor-pointer ${
                    currentUser.isRestDay
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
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
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-gutter-lg"
        >
          <form
            onSubmit={handleSuggestionSubmit}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-lg w-full p-4 sm:p-gutter-xl flex flex-col gap-gutter-md shadow-lg max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
              <h2
                id="add-suggestion-title"
                className="font-headline text-headline-sm text-light-on-surface"
              >
                {t.addSugModalTitle}
              </h2>
              <button
                type="button"
                onClick={() => setIsSuggestionModalOpen(false)}
                aria-label="Close"
                className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg">close</span>
              </button>
            </div>

            {members.length === 0 ? (
              <div className="flex flex-col gap-gutter-md py-gutter-sm">
                <p className="text-body-md text-light-on-surface-variant">{t.needMemberModalText}</p>
                <button
                  type="button"
                  onClick={() => {
                    setIsSuggestionModalOpen(false);
                    onOpenProfile();
                  }}
                  className="self-start px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                >
                  {t.addMemberBtn}
                </button>
              </div>
            ) : (
              <>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">{t.taskNameLabel}</span>
                  <input
                    type="text"
                    value={sugTitle}
                    onChange={(e) => setSugTitle(e.target.value)}
                    placeholder={t.taskNamePlaceholder}
                    className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md">{t.categoryLabel}</span>
                    <select
                      value={sugCategory}
                      onChange={(e) => setSugCategory(e.target.value as TaskCategory)}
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
                    <span className="font-label text-label-md">{t.assigneeLabel}</span>
                    <select
                      value={sugMemberId}
                      onChange={(e) => setSugMemberId(e.target.value)}
                      className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md">{t.timeLabel}</span>
                    <input
                      type="text"
                      value={sugTime}
                      onChange={(e) => setSugTime(e.target.value)}
                      className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md">{t.durationMinutesLabel}</span>
                    <input
                      type="number"
                      min={5}
                      max={180}
                      value={sugDuration}
                      onChange={(e) => setSugDuration(Number(e.target.value))}
                      className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md tabular-nums"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">{t.reasonLabel}</span>
                  <textarea
                    rows={3}
                    value={sugReason}
                    onChange={(e) => setSugReason(e.target.value)}
                    placeholder={t.reasonPlaceholder}
                    className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  />
                </label>

                {sugError && <p className="text-label-md text-error">{sugError}</p>}

                <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => setIsSuggestionModalOpen(false)}
                    className="px-gutter-lg py-gutter-sm rounded-sm border border-light-outline-variant font-label text-label-md cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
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
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-gutter-lg"
        >
          <form
            onSubmit={handleExchangeSubmit}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-lg w-full p-4 sm:p-gutter-xl flex flex-col gap-gutter-md shadow-lg max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
              <h2
                id="add-exchange-title"
                className="font-headline text-headline-sm text-light-on-surface"
              >
                {t.addExchangeModalTitle}
              </h2>
              <button
                type="button"
                onClick={() => setIsExchangeModalOpen(false)}
                aria-label="Close"
                className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg">close</span>
              </button>
            </div>

            {!currentUser || members.length < 2 ? (
              <div className="flex flex-col gap-gutter-md py-gutter-sm">
                <p className="text-body-md text-light-on-surface-variant">
                  {language === 'my'
                    ? 'တာဝန်လဲလှယ်မှု တောင်းဆိုရန် မိသားစုဝင် အနည်းဆုံး ၂ ဦး ထည့်သွင်းပေးပါ။'
                    : 'Please add at least 2 family members to request a task swap.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsExchangeModalOpen(false);
                    onOpenProfile();
                  }}
                  className="self-start px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                >
                  {t.addMemberBtn}
                </button>
              </div>
            ) : (
              <>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">{t.exchangeTaskLabel}</span>
                  <input
                    type="text"
                    value={exTaskTitle}
                    onChange={(e) => setExTaskTitle(e.target.value)}
                    placeholder={t.taskNamePlaceholder}
                    className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md">{t.exchangeToLabel}</span>
                    <select
                      value={exToMemberId}
                      onChange={(e) => setExToMemberId(e.target.value)}
                      className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                    >
                      {otherMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md">{t.timeLabel}</span>
                    <input
                      type="text"
                      value={exProposedTime}
                      onChange={(e) => setExProposedTime(e.target.value)}
                      className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">{t.exchangeMsgLabel}</span>
                  <textarea
                    rows={3}
                    value={exMessage}
                    onChange={(e) => setExMessage(e.target.value)}
                    placeholder={t.exchangeMsgPlaceholder}
                    className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                  />
                </label>

                {exError && <p className="text-label-md text-error">{exError}</p>}

                <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => setIsExchangeModalOpen(false)}
                    className="px-gutter-lg py-gutter-sm rounded-sm border border-light-outline-variant font-label text-label-md cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                  >
                    {t.sendRequestBtn}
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
