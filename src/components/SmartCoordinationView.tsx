import React from 'react';
import type {
  AppView,
  AvailabilityStatus,
  ExchangeRequest,
  FamilyMember,
  SmartSuggestion,
} from '../types';
import { toMyanmarDigits } from '../utils/myanmar';
import { Avatar } from './Avatar';

interface SmartCoordinationViewProps {
  members: FamilyMember[];
  currentUser: FamilyMember;
  suggestions: SmartSuggestion[];
  exchanges: ExchangeRequest[];
  onNavigate: (view: AppView) => void;
  onUpdateAvailability: (memberId: string, status: AvailabilityStatus, label: string) => void;
  onAcceptSuggestion: (suggestionId: string, memberId: string) => void;
  onDeferSuggestion: (suggestionId: string) => void;
  onApproveExchange: (exchangeId: string) => void;
  onAdjustExchangeTime: (exchangeId: string, newTime: string) => void;
  onToggleRestDay: (memberId: string) => void;
}

const MEMBER_BAR_COLORS: Record<string, string> = {
  thiri: 'bg-terracotta',
  koaung: 'bg-light-secondary',
  maungmaung: 'bg-information',
  hinn: 'bg-success',
};

export const SmartCoordinationView: React.FC<SmartCoordinationViewProps> = ({
  members,
  currentUser,
  suggestions,
  exchanges,
  onNavigate,
  onUpdateAvailability,
  onAcceptSuggestion,
  onDeferSuggestion,
  onApproveExchange,
  onAdjustExchangeTime,
  onToggleRestDay,
}) => {
  const [reassigningId, setReassigningId] = React.useState<string | null>(null);
  const [selectedReassignMember, setSelectedReassignMember] = React.useState<Record<string, string>>(
    {}
  );
  const [adjustingExchangeId, setAdjustingExchangeId] = React.useState<string | null>(null);
  const [exchangeTimeDraft, setExchangeTimeDraft] = React.useState('ညနေ ၇:၀၀');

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

  const maxHours = Math.max(...members.map((m) => m.weeklyHours), 9.5);

  return (
    <main className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-gutter-xl flex flex-col gap-gutter-xl pb-24 md:pb-gutter-2xl">
      {/* Breadcrumb back to Household Board */}
      <div className="flex items-center gap-gutter-sm">
        <button
          type="button"
          onClick={() => onNavigate('household')}
          className="inline-flex items-center gap-gutter-xs text-label-lg font-label text-light-primary hover:underline cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Household Board သို့ ပြန်သွားမယ်</span>
        </button>
      </div>

      {/* Page Title & Quick Availability Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            မျှတသော တာဝန်ခွဲဝေမှုနှင့် အားလပ်ချိန် (Smart Coordination)
          </h1>
          <p className="text-body-md text-light-on-surface-variant">
            မိသားစုဝင်များ၏ အားလပ်ချိန်နှင့် အလုပ်ဝန်ပေါ်မူတည်၍ သင့်တော်သော တာဝန်များကို အကြံပြုပေးပါသည်။ မိသားစုဝင်များ သဘောတူမှသာ တာဝန်အတည်ပြုပါသည်။
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <span className="font-label text-label-md text-light-on-surface-variant">
            သင့်အခြေအနေ:
          </span>
          {[
            { status: 'available' as const, label: 'I am available', badge: 'Available now' },
            { status: 'busy' as const, label: 'I am busy', badge: 'Busy right now' },
            { status: 'rest' as const, label: 'I need some rest', badge: 'Taking Rest' },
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
      </div>

      {/* Family Availability Strip */}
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
                {member.availabilityLabel}
              </span>
            </div>
          </div>
        ))}
      </section>

      {/* Main 2-Column Smart Distribution Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left: Suggested Assignments & Task Exchange */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-xl">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              အကြံပြုထားသော တာဝန်ခွဲဝေမှုများ
            </h2>
            <span className="px-gutter-md py-gutter-xs rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-md shrink-0">
              သဘောတူညီမှု လိုအပ်သည်
            </span>
          </div>

          {suggestions.map((sug) => {
            const targetMemberId = selectedReassignMember[sug.id] ?? sug.recommendedMemberId;
            const targetMember = getMember(targetMemberId);
            const isReassigning = reassigningId === sug.id;

            return (
              <article
                key={sug.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-primary">
                      Smart Recommendation
                    </span>
                    <h3 className="font-title text-title-lg text-light-on-surface">
                      {sug.taskTitle}
                    </h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      သတ်မှတ်ချိန်: {sug.timeLabel} • ခန့်မှန်းကြာချိန်:{' '}
                      {toMyanmarDigits(sug.durationMinutes)} မိနစ်
                    </p>
                  </div>

                  <div className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-secondary-container text-light-on-secondary-container">
                    <Avatar
                      avatarKey={targetMember?.avatarKey ?? 'maungmaung'}
                      alt={targetMember?.name ?? 'Member'}
                      className="w-8 h-8"
                    />
                    <span className="text-label-md">အကြံပြုသူ: {targetMember?.name}</span>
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
                      အခြားမိသားစုဝင် ရွေးချယ်ရန်:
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
                      တာဝန်အတည်ပြုပြီး
                    </span>
                  ) : sug.status === 'deferred' ? (
                    <span className="px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container text-light-on-surface-variant font-label text-label-lg">
                      နောက်အချိန်သို့ ရွှေ့ဆိုင်းထားသည်
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onAcceptSuggestion(sug.id, targetMemberId)}
                        className="px-gutter-lg py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-lg hover:opacity-90 cursor-pointer"
                      >
                        အကြံပြုချက် လက်ခံမယ်
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setReassigningId((prev) => (prev === sug.id ? null : sug.id))
                        }
                        className="px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container cursor-pointer"
                      >
                        အခြားသူရွေးမယ်
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeferSuggestion(sug.id)}
                        className="px-gutter-md py-gutter-sm rounded-sm text-light-on-surface-variant hover:text-light-on-surface font-label text-label-lg cursor-pointer"
                      >
                        ရွှေ့ဆိုင်းမယ်
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}

          {/* Task Exchange Request Card */}
          {exchanges.map((ex) => {
            const fromMember = getMember(ex.fromMemberId);
            const toMember = getMember(ex.toMemberId);
            const isAdjusting = adjustingExchangeId === ex.id;

            return (
              <article
                key={ex.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-md shadow-sm"
              >
                <div className="flex items-center justify-between gap-gutter-md flex-wrap">
                  <span
                    className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md ${
                      ex.status === 'approved'
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {ex.status === 'approved'
                      ? 'လဲလှယ်မှု အတည်ပြုပြီး (Approved)'
                      : 'တာဝန်လဲလှယ်ရန် တောင်းဆိုမှု (Pending Approval)'}
                  </span>
                  <span className="text-label-md text-light-on-surface-variant">{ex.timeAgo}</span>
                </div>

                <h3 className="font-title text-title-md text-light-on-surface">
                  {fromMember?.name} မှ {toMember?.name} ထံ {ex.taskTitle} လဲလှယ်ရန် တောင်းဆိုထားပါသည်
                </h3>
                <p className="text-body-md text-light-on-surface-variant">{ex.message}</p>
                <p className="text-label-md text-light-primary">
                  သတ်မှတ်ချိန်: {ex.proposedTime}
                </p>

                {isAdjusting && (
                  <div className="flex flex-wrap items-center gap-gutter-sm p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant">
                    <input
                      type="text"
                      value={exchangeTimeDraft}
                      onChange={(e) => setExchangeTimeDraft(e.target.value)}
                      className="px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-body-md"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onAdjustExchangeTime(ex.id, exchangeTimeDraft);
                        setAdjustingExchangeId(null);
                      }}
                      className="px-gutter-md py-gutter-xs rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-md cursor-pointer"
                    >
                      အချိန်ပြင်ဆင်မယ်
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-sm">
                  {ex.status === 'approved' ? (
                    <span className="px-gutter-lg py-gutter-sm rounded-sm bg-success-container text-on-success-container font-label text-label-lg">
                      လဲလှယ်မှု လက်ခံပြီး
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onApproveExchange(ex.id)}
                        className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer"
                      >
                        လက်ခံမယ် (Accept)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAdjustingExchangeId((prev) => (prev === ex.id ? null : ex.id))
                        }
                        className="px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container cursor-pointer"
                      >
                        အခြားအချိန်ညှိမယ်
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Right: Fair Workload Comparison (No ranking/competition) */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-xl">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-lg shadow-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                မိသားစု အလုပ်ဝန် မျှတမှု နှိုင်းယှဉ်ချက်
              </h2>
              <p className="text-body-md text-light-on-surface-variant">
                ယှဉ်ပြိုင်ရန်မဟုတ်ဘဲ တစ်ဦးတည်းအပေါ် ဝန်ပိမနေစေရန် ကြည့်ရှုခြင်းဖြစ်ပါသည်။
              </p>
            </div>

            <div className="flex flex-col gap-gutter-lg">
              {members.map((member) => {
                const pct = Math.min(100, Math.round((member.weeklyHours / maxHours) * 100));
                const barColor = MEMBER_BAR_COLORS[member.id] ?? 'bg-terracotta';
                return (
                  <div key={member.id} className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-lg text-light-on-surface">
                        {member.name}
                      </span>
                      <span className="text-label-md text-light-on-surface-variant tabular-nums">
                        {toMyanmarDigits(member.weeklyHours.toFixed(1))} နာရီ / အပတ်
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

            <div className="p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container flex flex-col gap-gutter-sm">
              <div className="flex items-start gap-gutter-sm">
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  favorite
                </span>
                <span className="text-body-md">
                  အနားယူရန် လိုအပ်ပါက "Rest Day" သတ်မှတ်ပြီး အရေးပေါ်တာဝန်များကို မိသားစုထံ အလွယ်တကူ လွှဲပြောင်းနိုင်ပါသည်။
                </span>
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
                {currentUser.isRestDay
                  ? 'Rest Day ဖွင့်ထားသည် (ပြန်ပိတ်ရန်)'
                  : 'ယနေ့ Rest Day သတ်မှတ်မယ်'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
