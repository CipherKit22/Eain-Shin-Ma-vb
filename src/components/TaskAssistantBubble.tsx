import React from 'react';
import {
  TASK_CATEGORY_LABELS,
  TRANSLATIONS,
  formatDigits,
  localizeTimeLabel,
  type Language,
} from '../i18n/translations';
import { api } from '../services/api';
import type {
  AppView,
  FamilyMember,
  FinanceBudgetPlan,
  FinanceEntry,
  HouseholdTask,
} from '../types';

interface TaskAssistantBubbleProps {
  language: Language;
  members: FamilyMember[];
  tasks: HouseholdTask[];
  currentUser: FamilyMember | null;
  budgetPlan?: FinanceBudgetPlan;
  financeEntries?: FinanceEntry[];
  onNavigate: (view: AppView) => void;
}

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  highlight?: string;
  actionView?: AppView;
  actionLabel?: string;
}

type QuestionKey = 'who_free' | 'cover_busy' | 'dinner_idea' | 'urgent_tasks';

function formatSlots(member: FamilyMember, language: Language): string {
  if (!member.availableSlots || member.availableSlots.length === 0) {
    return language === 'my' ? 'အချိန်ဇယား မသတ်မှတ်ရသေး' : 'no time slots set';
  }
  return member.availableSlots.map((s) => `${s.from}–${s.to}`).join(', ');
}

function findMentionedMember(text: string, members: FamilyMember[]): FamilyMember | undefined {
  const lower = text.toLowerCase();
  return members.find((m) => lower.includes(m.name.toLowerCase()));
}

function buildDeterministicReply(
  key: QuestionKey | 'custom',
  userText: string,
  language: Language,
  members: FamilyMember[],
  tasks: HouseholdTask[]
): Omit<ChatMessage, 'id' | 'sender'> {
  if (members.length === 0) {
    return {
      text:
        language === 'my'
          ? 'မိသားစုဝင်စာရင်း မရှိသေးပါ။ ပရိုဖိုင်စာမျက်နှာတွင် မိသားစုဝင် အနည်းဆုံး ၁ ဦး ထည့်သွင်းပြီးနောက် အားလပ်သူများကို ချက်ချင်း ရှာပေးနိုင်ပါမည်။'
          : 'No family members have been added yet. Add members on Profile so I can check who is free and suggest fair task assignments.',
      actionView: 'profile',
      actionLabel: TRANSLATIONS[language].navProfile,
    };
  }

  const freeMembers = members.filter((m) => m.availability === 'available');
  const partlyFree = members.filter((m) => m.availability === 'partially');
  const busyMembers = members.filter(
    (m) => m.availability === 'busy' || m.availability === 'rest'
  );
  const openTasks = tasks.filter((t) => t.status !== 'completed');
  const highPriorityOpen = openTasks.filter((t) => t.priority === 'High Priority');

  const sortedByLoad = [...members].sort((a, b) => {
    const score = (m: FamilyMember) =>
      (m.availability === 'available' ? 0 : m.availability === 'partially' ? 1 : 3) * 100 +
      m.weeklyHours;
    return score(a) - score(b);
  });

  const mentionedMember =
    key === 'custom' ? findMentionedMember(userText, members) : undefined;

  if (
    mentionedMember &&
    mentionedMember.availability !== 'busy' &&
    mentionedMember.availability !== 'rest' &&
    key === 'custom'
  ) {
    const openForMember = openTasks.filter((t) => t.assigneeId === mentionedMember.id).length;
    return {
      highlight: `${mentionedMember.name} · ${
        mentionedMember.availability === 'available'
          ? TRANSLATIONS[language].statusAvailable
          : TRANSLATIONS[language].statusPartially
      }`,
      text:
        language === 'my'
          ? `${mentionedMember.name} သည် ယခုအချိန်တွင် ကူညီနိုင်ပါသည်။\n• အားလပ်ချိန်: ${formatSlots(
              mentionedMember,
              language
            )}\n• ယခုအပတ် တာဝန်: ${formatDigits(
              mentionedMember.weeklyHours,
              language
            )} နာရီ (ကျန်တာဝန် ${formatDigits(openForMember, language)} ခု)`
          : `${mentionedMember.name} is currently free to help.\n• Free slots: ${formatSlots(
              mentionedMember,
              language
            )}\n• Current weekly load: ${mentionedMember.weeklyHours} hrs (${openForMember} open task${
              openForMember === 1 ? '' : 's'
            })`,
      actionView: 'household',
      actionLabel: TRANSLATIONS[language].tasksTabBoard,
    };
  }

  if (key === 'who_free') {
    if (freeMembers.length === 0 && partlyFree.length === 0) {
      const lightest = sortedByLoad[0];
      return {
        highlight:
          language === 'my'
            ? `အသင့်တော်ဆုံး: ${lightest.name}`
            : `Lightest load: ${lightest.name}`,
        text:
          language === 'my'
            ? `လောလောဆယ် အားလုံး အလုပ်များနေသည် သို့မဟုတ် အနားယူနေကြပါသည်။ အလုပ်ဝန်အနည်းဆုံးမှာ ${lightest.name} (${formatDigits(
                lightest.weeklyHours,
                language
              )} နာရီ/ပတ်) ဖြစ်ပြီး အားလပ်ချိန် (${formatSlots(
                lightest,
                language
              )}) တွင် ကူညီနိုင်ပါသည်။`
            : `Everyone is currently marked Busy or Resting. ${lightest.name} (${lightest.weeklyHours} hrs/wk) has the lightest weekly load with free slots at ${formatSlots(
                lightest,
                language
              )}.`,
        actionView: 'household',
        actionLabel: TRANSLATIONS[language].tasksTabBoard,
      };
    }

    const candidates = [...freeMembers, ...partlyFree];
    const lines = candidates
      .map(
        (m) =>
          `• ${m.name} — ${
            m.availability === 'available'
              ? language === 'my'
                ? 'အားလပ်နေသည်'
                : 'Available'
              : language === 'my'
              ? 'တစ်ပိုင်းအားလပ်'
              : 'Partly free'
          } · ${formatSlots(m, language)}`
      )
      .join('\n');
    const topPick = sortedByLoad[0];
    return {
      highlight:
        language === 'my'
          ? `ဦးစားပေးအကြံပြု: ${topPick.name}`
          : `Best pick: ${topPick.name}`,
      text:
        language === 'my'
          ? `လက်ရှိ ကူညီနိုင်သော မိသားစုဝင်များ -\n${lines}`
          : `These family members can help right now:\n${lines}`,
      actionView: 'household',
      actionLabel: TRANSLATIONS[language].tasksTabBoard,
    };
  }

  if (
    key === 'cover_busy' ||
    (mentionedMember &&
      (mentionedMember.availability === 'busy' || mentionedMember.availability === 'rest'))
  ) {
    const busyTarget = mentionedMember ?? busyMembers[0];
    const alternates = sortedByLoad.filter(
      (m) => m.id !== busyTarget?.id && m.availability !== 'rest'
    );
    const bestAlt = alternates[0] ?? sortedByLoad[0];

    if (!busyTarget) {
      return {
        highlight: bestAlt.name,
        text:
          language === 'my'
            ? `လောလောဆယ် အလုပ်များနေသူ မရှိပါ။ ${bestAlt.name} သည် အားလပ်နေပြီး (${formatSlots(
                bestAlt,
                language
              )}) တွင် ကူညီပေးနိုင်ပါသည်။`
            : `No one is marked Busy right now. ${bestAlt.name} is free during ${formatSlots(
                bestAlt,
                language
              )}.`,
        actionView: 'household',
        actionLabel: TRANSLATIONS[language].tasksTabBoard,
      };
    }

    const availableAlternates = alternates.filter(
      (m) => m.availability === 'available' || m.availability === 'partially'
    );
    const pick = availableAlternates[0] ?? bestAlt;
    const altSummary =
      availableAlternates.length > 0
        ? availableAlternates
            .slice(0, 2)
            .map((m) => `• ${m.name} · ${formatSlots(m, language)}`)
            .join('\n')
        : `• ${pick.name} · ${formatSlots(pick, language)}`;

    return {
      highlight:
        language === 'my'
          ? `${busyTarget.name} အစား ${pick.name} ကို ရွေးပါ`
          : `Reassign from ${busyTarget.name} → ${pick.name}`,
      text:
        language === 'my'
          ? `${busyTarget.name} သည် "${
              busyTarget.availability === 'rest' ? 'အနားယူနေသည်' : 'အလုပ်များနေသည်'
            }" ဖြစ်နေပါသည်။ အစားထိုးကူညီနိုင်သူများ -\n${altSummary}`
          : `${busyTarget.name} is marked ${
              busyTarget.availability === 'rest' ? 'Rest' : 'Busy'
            }. Best available alternatives:\n${altSummary}`,
      actionView: 'household',
      actionLabel: TRANSLATIONS[language].tasksTabBoard,
    };
  }

  if (key === 'urgent_tasks') {
    if (openTasks.length === 0) {
      return {
        highlight: language === 'my' ? 'တာဝန်အားလုံး ပြီးစီးပြီး' : 'All Clear',
        text:
          language === 'my'
            ? 'လက်ရှိတွင် ကျန်ရှိနေသော အိမ်မှုတာဝန် မရှိပါ။ မိသားစုအားလုံး တာဝန်များ ပြီးစီးထားပါသည်။'
            : 'All household tasks are completed! Nothing urgent is waiting right now.',
        actionView: 'household',
        actionLabel: TRANSLATIONS[language].tasksTabBoard,
      };
    }
    const focusList = (highPriorityOpen.length > 0 ? highPriorityOpen : openTasks)
      .slice(0, 3)
      .map((item) => {
        const assignee = members.find((m) => m.id === item.assigneeId);
        return `• ${item.title} (${TASK_CATEGORY_LABELS[item.category][language]} · ${
          assignee?.name ?? '?'
        } · ${localizeTimeLabel(item.timeLabel, language)})`;
      })
      .join('\n');
    return {
      highlight:
        language === 'my'
          ? `ကျန်တာဝန် ${formatDigits(openTasks.length, language)} ခု`
          : `${openTasks.length} Open Task${openTasks.length === 1 ? '' : 's'}`,
      text:
        language === 'my'
          ? `ဦးစားပေး လုပ်ဆောင်သင့်သော တာဝန်များ -\n${focusList}`
          : `Prioritize these open chores first:\n${focusList}`,
      actionView: 'household',
      actionLabel: TRANSLATIONS[language].tasksTabBoard,
    };
  }

  const lower = userText.toLowerCase();
  if (/slot|time|when|schedule|အချိန်|ဇယား|ဘယ်အချိန်/.test(lower)) {
    return {
      text:
        language === 'my'
          ? `မိသားစုဝင်များ၏ အားလပ်ချိန်ဇယားများ -\n${members
              .map((m) => `• ${m.name}: ${formatSlots(m, language)}`)
              .join('\n')}`
          : `Everyone's available time slots:\n${members
              .map((m) => `• ${m.name}: ${formatSlots(m, language)}`)
              .join('\n')}`,
      actionView: 'household',
      actionLabel: TRANSLATIONS[language].tasksTabBoard,
    };
  }
  if (/cook|dinner|meal|recipe|food|ဟင်း|ချက်|ညစာ|မနက်စာ/.test(lower)) {
    return {
      highlight: language === 'my' ? 'ချက်ပြုတ်အကြံပြုချက်' : 'Meal Idea',
      text:
        language === 'my'
          ? 'ကြက်သားအာလူးချက်၊ ချဉ်ရည်ဟင်းနှင့် ငါးပိရည်တို့စရာ သို့မဟုတ် ပဲနီလေးဟင်းချိုနှင့် ကြက်ဥမွှေကြော်တို့ကို လွယ်ကူစွာ ချက်ပြုတ်နိုင်ပါသည်။'
          : 'A simple, balanced family dinner is chicken potato curry with sour vegetable soup and fresh greens, or stir-fried vegetables with omelet and lentil soup.',
    };
  }
  if (/busy|instead|son|daughter|father|cover|မအား|အလုပ်များ|သား|သမီး|အဖေ/.test(lower)) {
    return buildDeterministicReply('cover_busy', userText, language, members, tasks);
  }
  if (/urgent|first|pending|todo|priority|chore|task|အရေးကြီး|တာဝန်|ကျန်/.test(lower)) {
    return buildDeterministicReply('urgent_tasks', userText, language, members, tasks);
  }
  return buildDeterministicReply('who_free', userText, language, members, tasks);
}

export const TaskAssistantBubble: React.FC<TaskAssistantBubbleProps> = ({
  language,
  members,
  tasks,
  currentUser,
  budgetPlan,
  financeEntries,
  onNavigate,
}) => {
  const t = TRANSLATIONS[language];
  const [isOpen, setIsOpen] = React.useState(false);
  const [isMaximized, setIsMaximized] = React.useState(false);
  const [isThinking, setIsThinking] = React.useState(false);
  const [inputDraft, setInputDraft] = React.useState('');
  const [messages, setMessages] = React.useState<ChatMessage[]>(() => [
    {
      id: 'welcome-msg',
      sender: 'assistant',
      text: TRANSLATIONS[language].assistantWelcome,
    },
  ]);

  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const replyTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  React.useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome-msg'
        ? [{ id: 'welcome-msg', sender: 'assistant', text: TRANSLATIONS[language].assistantWelcome }]
        : prev
    );
  }, [language]);

  React.useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isThinking, isOpen, isMaximized]);

  React.useEffect(() => {
    if (!isOpen || !isMaximized) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMaximized(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isMaximized]);

  const busyExample = members.find(
    (m) => m.id !== currentUser?.id && (m.availability === 'busy' || m.availability === 'rest')
  );

  const quickQuestions: { key: QuestionKey; label: string }[] = [
    {
      key: 'who_free',
      label: language === 'my' ? 'အခု ဘယ်သူအားနေလဲ?' : 'Who is free right now?',
    },
    {
      key: 'cover_busy',
      label: busyExample
        ? language === 'my'
          ? `${busyExample.name} မအားရင် ဘယ်သူ့ကိုခိုင်းမလဲ?`
          : `${busyExample.name} is busy — who covers?`
        : language === 'my'
        ? 'တစ်ယောက်မအားရင် ဘယ်သူအစားထိုးမလဲ?'
        : 'Who can cover if someone is busy?',
    },
    {
      key: 'urgent_tasks',
      label: language === 'my' ? 'အရေးကြီးတာဝန်များ' : 'Urgent tasks first',
    },
    {
      key: 'dinner_idea',
      label: language === 'my' ? 'ဒီနေ့ည ဘာဟင်းချက်မလဲ?' : 'Suggest tonight’s dinner',
    },
  ];

  const buildContextSummary = () => {
    const memberSummary = members
      .map(
        (m) =>
          `${m.name} (${m.roleLabel}, ${m.isRestDay ? 'Rest' : m.availability}, slots: ${formatSlots(
            m,
            'en'
          )})`
      )
      .join('; ');
    const openTasksSummary = tasks
      .filter((item) => item.status !== 'completed')
      .slice(0, 12)
      .map((item) => `${item.title} [${item.status}, ${item.dayOfWeek}]`)
      .join('; ');
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const monthExpenses = (financeEntries ?? [])
      .filter((e) => e.type === 'expense' && (e.entryDate || '').startsWith(monthPrefix))
      .reduce((acc, e) => acc + e.amountMmk, 0);
    return [
      memberSummary ? `Members: ${memberSummary}` : '',
      openTasksSummary ? `Open tasks: ${openTasksSummary}` : '',
      budgetPlan
        ? `Monthly budget target: ${budgetPlan.monthlyBudgetMmk} MMK, month expenses so far: ${monthExpenses} MMK`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const askQuestion = async (key: QuestionKey | 'custom', label: string) => {
    const clean = label.trim();
    if (!clean || isThinking) return;

    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }

    const ts = Date.now();
    const recentHistory = messages
      .filter((m) => m.id !== 'welcome-msg')
      .slice(-8)
      .map((m) => ({ sender: m.sender, text: m.text }));

    setMessages((prev) => [...prev, { id: `u-${ts}`, sender: 'user', text: clean }]);
    setIsThinking(true);

    try {
      const res = await api.chatWithAssistant({
        message: clean,
        language,
        history: recentHistory,
        clientContext: buildContextSummary(),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          highlight: res.source === 'gemini' ? 'Gemini AI' : undefined,
          text: res.reply,
        },
      ]);
    } catch {
      const fallback = buildDeterministicReply(key, clean, language, members, tasks);
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, sender: 'assistant', ...fallback },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleResetChat = () => {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    setIsThinking(false);
    setMessages([
      {
        id: 'welcome-msg',
        sender: 'assistant',
        text: t.assistantWelcome,
      },
    ]);
  };

  return (
    <>
      {isOpen && isMaximized && (
        <div
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]"
          aria-hidden="true"
          onClick={() => setIsMaximized(false)}
        />
      )}
      <div
        className={
          isOpen && isMaximized
            ? 'fixed inset-2 sm:inset-5 md:inset-8 z-50 flex items-center justify-center pointer-events-none'
            : 'fixed bottom-20 md:bottom-6 right-3 sm:right-5 z-40 flex flex-col items-end gap-2.5 max-w-[calc(100vw-1.5rem)]'
        }
      >
        {isOpen && (
          <section
            aria-label={t.assistantTitle}
            className={`bg-white/95 backdrop-blur-md border border-light-outline-variant rounded-2xl shadow-2xl overflow-hidden flex flex-col pointer-events-auto transition-all duration-200 ${
              isMaximized
                ? 'w-full max-w-4xl h-full max-h-[min(88dvh,820px)]'
                : 'w-[calc(100vw-1.5rem)] sm:w-[376px] max-h-[76dvh]'
            }`}
          >
            {/* Sleek Modern Header */}
            <div className="px-4 py-3 bg-gradient-to-r from-[#265C52] to-[#1B463E] text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    auto_awesome
                  </span>
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#3F8A68] border-2 border-[#265C52]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-title-md font-bold truncate leading-tight">
                      {language === 'my' ? 'AMoe AI အကူအညီ' : 'AMoe AI Chatbot'}
                    </h2>
                    <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-[10px] font-label font-semibold shrink-0">
                      Gemini
                    </span>
                  </div>
                  {isThinking && (
                    <p className="text-[11px] text-white/85 truncate leading-tight">
                      {t.assistantThinking}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 1 && (
                  <button
                    type="button"
                    onClick={handleResetChat}
                    aria-label={t.assistantClearChat}
                    title={t.assistantClearChat}
                    className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md">refresh</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsMaximized((prev) => !prev)}
                  aria-pressed={isMaximized}
                  aria-label={
                    isMaximized
                      ? language === 'my'
                        ? 'ပုံမှန်အရွယ်အစားပြန်ထားမယ်'
                        : 'Restore chat window'
                      : language === 'my'
                      ? 'စကားပြောခန်း ချဲ့မယ်'
                      : 'Maximize chat window'
                  }
                  title={
                    isMaximized
                      ? language === 'my'
                        ? 'ပုံမှန်အရွယ်အစား'
                        : 'Restore size'
                      : language === 'my'
                      ? 'ချဲ့ကြည့်မယ်'
                      : 'Maximize'
                  }
                  className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md">
                    {isMaximized ? 'close_fullscreen' : 'open_in_full'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setIsMaximized(false);
                  }}
                  aria-label="Close"
                  className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md">close</span>
                </button>
              </div>
            </div>

            {/* Messages Viewport */}
            <div
              ref={scrollRef}
              className={`flex-1 overflow-y-auto flex flex-col gap-3 bg-light-surface-container-low/50 min-h-[210px] ${
                isMaximized ? 'p-5' : 'p-3.5'
              }`}
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  {msg.sender === 'assistant' && msg.highlight && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-light-primary-container text-light-on-primary-container font-label text-[11px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-light-primary" />
                      {msg.highlight}
                    </span>
                  )}
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-line ${
                      isMaximized ? 'max-w-[78%] text-body-md' : 'max-w-[88%] text-body-sm'
                    } ${
                      msg.sender === 'user'
                        ? 'bg-light-primary text-light-on-primary rounded-br-sm shadow-xs'
                        : 'bg-white border border-light-outline-variant text-light-on-surface rounded-bl-sm shadow-xs'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.sender === 'assistant' && msg.actionView && msg.actionLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        setIsMaximized(false);
                        onNavigate(msg.actionView!);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-light-secondary-container text-light-on-secondary-container font-label text-[11px] font-semibold cursor-pointer hover:opacity-90"
                    >
                      <span>{msg.actionLabel}</span>
                      <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                    </button>
                  )}
                </div>
              ))}

              {/* Animated Thinking Indicator */}
              {isThinking && (
                <div className="flex items-start" role="status" aria-live="polite">
                  <div className="bg-white border border-light-outline-variant rounded-2xl rounded-bl-sm px-3.5 py-2.5 shadow-xs flex items-center gap-2">
                    <div className="flex items-center gap-1" aria-hidden="true">
                      <span
                        className="w-2 h-2 rounded-full bg-light-primary animate-bounce"
                        style={{ animationDelay: '0ms' }}
                      />
                      <span
                        className="w-2 h-2 rounded-full bg-light-primary/80 animate-bounce"
                        style={{ animationDelay: '140ms' }}
                      />
                      <span
                        className="w-2 h-2 rounded-full bg-light-primary/60 animate-bounce"
                        style={{ animationDelay: '280ms' }}
                      />
                    </div>
                    <span className="text-[11px] font-label text-light-on-surface-variant">
                      {t.assistantThinking}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Sleek Suggestion Chips Bar */}
            <div
              className={`border-t border-light-outline-variant bg-white flex flex-wrap gap-1.5 overflow-y-auto ${
                isMaximized ? 'px-4 py-2.5 max-h-36' : 'px-3 py-2 max-h-28'
              }`}
            >
              {quickQuestions.map((q) => (
                <button
                  key={q.key}
                  type="button"
                  disabled={isThinking}
                  onClick={() => void askQuestion(q.key, q.label)}
                  className="px-2.5 py-1 rounded-xl bg-light-surface-container-low hover:bg-light-primary-container/60 border border-light-outline-variant text-[11px] font-label text-light-on-surface transition-colors cursor-pointer disabled:opacity-50"
                >
                  {q.label}
                </button>
              ))}
            </div>

            {/* Clean Input Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!inputDraft.trim() || isThinking) return;
                const draft = inputDraft;
                setInputDraft('');
                void askQuestion('custom', draft);
              }}
              className={`border-t border-light-outline-variant bg-white flex items-center gap-2 ${
                isMaximized ? 'p-3.5' : 'p-2.5'
              }`}
            >
              <input
                type="text"
                value={inputDraft}
                onChange={(e) => setInputDraft(e.target.value)}
                placeholder={t.assistantInputPlaceholder}
                className="min-w-0 flex-1 px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={isThinking || !inputDraft.trim()}
                aria-label={t.sendBtn}
                className="w-9 h-9 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-title-md">send</span>
              </button>
            </form>
          </section>
        )}

        {/* Compact Floating Toggle Button (hidden while maximized) */}
        {!(isOpen && isMaximized) && (
          <button
            type="button"
            onClick={() => {
              setIsOpen((prev) => !prev);
              setIsMaximized(false);
            }}
            aria-expanded={isOpen}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#265C52] hover:bg-[#1B463E] text-white shadow-xl font-label text-label-md font-semibold cursor-pointer transition-transform active:scale-95"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {isOpen ? 'close' : 'auto_awesome'}
            </span>
            <span>{language === 'my' ? 'AI အကူအညီ' : 'AI Chatbot'}</span>
          </button>
        )}
      </div>
    </>
  );
};
