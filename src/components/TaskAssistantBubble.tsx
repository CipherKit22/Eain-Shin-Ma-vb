import React from 'react';
import {
  TRANSLATIONS,
  formatDigits,
  formatOccupationRole,
  localizeTimeLabel,
  type Language,
} from '../i18n/translations';
import type { AppView, FamilyMember, HouseholdTask } from '../types';

interface TaskAssistantBubbleProps {
  language: Language;
  members: FamilyMember[];
  tasks: HouseholdTask[];
  currentUser: FamilyMember | null;
  onNavigate: (view: AppView) => void;
}

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  actionView?: AppView;
  actionLabel?: string;
}

type QuestionKey = 'who_free' | 'cover_busy' | 'fair_balance' | 'time_slots' | 'urgent_tasks';

function formatSlots(member: FamilyMember, language: Language): string {
  if (!member.availableSlots || member.availableSlots.length === 0) {
    return language === 'my' ? 'အချိန်ဇယား မသတ်မှတ်ရသေး' : 'no time slots set';
  }
  return member.availableSlots.map((s) => `${s.from}–${s.to}`).join(', ');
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
          : 'No family members have been added yet. Add members on your Profile page so I can check who is free and recommend fair assignments.',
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

  // Check if user mentioned a specific member name in custom text
  const lower = userText.toLowerCase();
  const mentionedMember =
    key === 'custom'
      ? members.find(
          (m) =>
            lower.includes(m.name.toLowerCase()) || lower.includes(m.roleLabel.toLowerCase())
        )
      : undefined;

  if (key === 'who_free') {
    if (freeMembers.length === 0 && partlyFree.length === 0) {
      const lightest = sortedByLoad[0];
      return {
        text:
          language === 'my'
            ? `လောလောဆယ် မိသားစုဝင်အားလုံး အလုပ်များနေသည် သို့မဟုတ် အနားယူနေကြပါသည်။ အလုပ်ဝန်အနည်းဆုံးမှာ ${lightest.name} (${lightest.roleLabel}, ${formatDigits(
                lightest.weeklyHours,
                language
              )} နာရီ/ပတ်) ဖြစ်ပြီး အားလပ်ချိန် (${formatSlots(
                lightest,
                language
              )}) တွင် ကူညီနိုင်ပါသည်။`
            : `Everyone is currently marked Busy or Resting. The member with the lightest weekly load is ${lightest.name} (${lightest.roleLabel}, ${lightest.weeklyHours} hrs/wk), whose free slots are ${formatSlots(
                lightest,
                language
              )}.`,
        actionView: 'smart',
        actionLabel: TRANSLATIONS[language].tasksTabFairShare,
      };
    }

    const freeLines = freeMembers.map(
      (m) =>
        `• ${m.name} (${m.roleLabel}) — ${
          language === 'my' ? 'အားလပ်နေသည်' : 'Available'
        }, ${formatDigits(m.weeklyHours, language)} ${TRANSLATIONS[language].hoursPerWeek} (${formatSlots(
          m,
          language
        )})`
    );
    const partlyLines = partlyFree.map(
      (m) =>
        `• ${m.name} (${m.roleLabel}) — ${
          language === 'my' ? 'တစ်ပိုင်းအားလပ်' : 'Partly free'
        } (${formatSlots(m, language)})`
    );
    const lines = [...freeLines, ...partlyLines].join('\n');
    return {
      text:
        language === 'my'
          ? `လက်ရှိ ကူညီနိုင်သော မိသားစုဝင်များမှာ -\n${lines}`
          : `Right now, these family members can help:\n${lines}`,
      actionView: 'smart',
      actionLabel: TRANSLATIONS[language].tasksTabFairShare,
    };
  }

  if (key === 'cover_busy' || (mentionedMember && (mentionedMember.availability === 'busy' || mentionedMember.availability === 'rest'))) {
    const busyTarget = mentionedMember ?? busyMembers[0];
    const alternates = sortedByLoad.filter(
      (m) => m.id !== busyTarget?.id && m.availability !== 'rest'
    );
    const bestAlt = alternates[0] ?? sortedByLoad[0];

    if (!busyTarget) {
      return {
        text:
          language === 'my'
            ? `လောလောဆယ် အလုပ်များနေသူ မရှိပါ။ ${bestAlt.name} (${bestAlt.roleLabel}) သည် အားလပ်နေပြီး အချိန် (${formatSlots(
                bestAlt,
                language
              )}) တွင် ကူညီပေးနိုင်ပါသည်။`
            : `No one is marked Busy right now. ${bestAlt.name} (${bestAlt.roleLabel}) is the best match and free during ${formatSlots(
                bestAlt,
                language
              )}.`,
        actionView: 'smart',
        actionLabel: TRANSLATIONS[language].tasksTabFairShare,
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
            .map((m) => `${m.name} (${m.roleLabel}, ${formatSlots(m, language)})`)
            .join(', ')
        : `${pick.name} (${pick.roleLabel}, ${formatSlots(pick, language)})`;

    return {
      text:
        language === 'my'
          ? `${busyTarget.name} (${busyTarget.roleLabel}) သည် ယခုအချိန်တွင် "${
              busyTarget.availability === 'rest' ? 'အနားယူနေသည်' : 'အလုပ်များနေသည်'
            }" ဖြစ်နေပါသည်။ ထို့ကြောင့် အစားထိုးကူညီနိုင်သူများမှာ ${altSummary} ဖြစ်ပါသည်။ Smart Fair Share မှတစ်ဆင့် တာဝန်လဲလှယ် သို့မဟုတ် လွှဲပြောင်းပေးနိုင်ပါသည်။`
          : `${busyTarget.name} (${busyTarget.roleLabel}) is currently marked ${
              busyTarget.availability === 'rest' ? 'Rest' : 'Busy'
            }. Instead, ${altSummary} ${
              availableAlternates.length > 1 ? 'are' : 'is'
            } available to cover the chore. You can swap or reassign in Fair Share.`,
      actionView: 'smart',
      actionLabel: TRANSLATIONS[language].tasksTabFairShare,
    };
  }

  if (key === 'fair_balance') {
    const lightest = [...members].sort((a, b) => a.weeklyHours - b.weeklyHours)[0];
    const heaviest = [...members].sort((a, b) => b.weeklyHours - a.weeklyHours)[0];
    if (members.length === 1) {
      return {
        text:
          language === 'my'
            ? `လက်ရှိတွင် ${lightest.name} တစ်ဦးတည်းသာ ရှိသေး၍ အပတ်စဉ် ${formatDigits(
                lightest.weeklyHours,
                language
              )} နာရီ ရှိပါသည်။ မိသားစုဝင်များ ထပ်ထည့်ပါက မျှတစွာ ခွဲဝေပေးနိုင်ပါမည်။`
            : `${lightest.name} is currently at ${lightest.weeklyHours} hrs/wk. Add more family members in Profile to balance chores across everyone.`,
        actionView: 'profile',
        actionLabel: TRANSLATIONS[language].navProfile,
      };
    }
    return {
      text:
        language === 'my'
          ? `ယခုအပတ် တာဝန်အများဆုံးမှာ ${heaviest.name} (${formatDigits(
              heaviest.weeklyHours,
              language
            )} နာရီ) ဖြစ်ပြီး အနည်းဆုံးမှာ ${lightest.name} (${formatDigits(
              lightest.weeklyHours,
              language
            )} နာရီ) ဖြစ်ပါသည်။ နောက်ထပ်တာဝန်အသစ်များကို ${lightest.name} (${formatSlots(
              lightest,
              language
            )}) ထံ ခွဲဝေပေးလျှင် အမျှတဆုံး ဖြစ်ပါမည်။`
          : `${heaviest.name} currently carries the heaviest load (${heaviest.weeklyHours} hrs/wk), while ${lightest.name} has the lightest (${lightest.weeklyHours} hrs/wk). Assigning the next chore to ${lightest.name} during ${formatSlots(
              lightest,
              language
            )} keeps things balanced.`,
      actionView: 'smart',
      actionLabel: TRANSLATIONS[language].tasksTabFairShare,
    };
  }

  if (key === 'time_slots') {
    const slotList = members
      .map(
        (m) =>
          `• ${m.name} (${formatOccupationRole(m.occupationRole, language)}): ${formatSlots(
            m,
            language
          )}`
      )
      .join('\n');
    return {
      text:
        language === 'my'
          ? `မိသားစုဝင်တစ်ဦးချင်းစီ၏ အားလပ်ချိန်ဇယားများ -\n${slotList}`
          : `Here are everyone's available time slots:\n${slotList}`,
      actionView: 'smart',
      actionLabel: TRANSLATIONS[language].tasksTabFairShare,
    };
  }

  if (key === 'urgent_tasks') {
    if (openTasks.length === 0) {
      return {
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
        return `• ${item.title} (${assignee?.name ?? '?'} · ${localizeTimeLabel(
          item.timeLabel,
          language
        )})`;
      })
      .join('\n');
    return {
      text:
        language === 'my'
          ? `လက်ရှိ ကျန်ရှိနေသော တာဝန် ${formatDigits(
              openTasks.length,
              language
            )} ခုအနက် ဦးစားပေးလုပ်ဆောင်သင့်သည်များမှာ -\n${focusList}`
          : `You have ${openTasks.length} open task(s). Focus on these first:\n${focusList}`,
      actionView: 'household',
      actionLabel: TRANSLATIONS[language].tasksTabBoard,
    };
  }

  // Deterministic keyword router for typed questions
  if (/slot|time|when|schedule|အချိန်|ဇယား|ဘယ်အချိန်/.test(lower)) {
    return buildDeterministicReply('time_slots', userText, language, members, tasks);
  }
  if (/busy|instead|son|daughter|father|cover|swap|မအား|အလုပ်များ|သား|သမီး|အဖေ|လဲ/.test(lower)) {
    return buildDeterministicReply('cover_busy', userText, language, members, tasks);
  }
  if (/balance|fair|overload|hour|who works|မျှတ|ဝန်|နာရီ/.test(lower)) {
    return buildDeterministicReply('fair_balance', userText, language, members, tasks);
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
  onNavigate,
}) => {
  const t = TRANSLATIONS[language];
  const [isOpen, setIsOpen] = React.useState(false);
  const [inputDraft, setInputDraft] = React.useState('');
  const [messages, setMessages] = React.useState<ChatMessage[]>(() => [
    {
      id: 'welcome-msg',
      sender: 'assistant',
      text: TRANSLATIONS[language].assistantWelcome,
    },
  ]);

  const scrollRef = React.useRef<HTMLDivElement | null>(null);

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
  }, [messages, isOpen]);

  const busyExample = members.find(
    (m) => m.id !== currentUser?.id && (m.availability === 'busy' || m.availability === 'rest')
  );

  const quickQuestions: { key: QuestionKey; label: string }[] = [
    {
      key: 'who_free',
      label:
        language === 'my'
          ? 'အခု ဘယ်သူအားနေလဲ? (တာဝန်ကူညီနိုင်သူ)'
          : 'Who is free right now to help?',
    },
    {
      key: 'cover_busy',
      label: busyExample
        ? language === 'my'
          ? `${busyExample.name} မအားရင် ဘယ်သူ့ကို အစားထိုးခိုင်းမလဲ?`
          : `${busyExample.name} is busy — who else can cover?`
        : language === 'my'
        ? 'တစ်ယောက်မအားရင် ဘယ်သူအစားထိုးနိုင်လဲ?'
        : 'Someone is busy — who else is free to cover?',
    },
    {
      key: 'fair_balance',
      label:
        language === 'my'
          ? 'ဒီနေ့ တာဝန်တွေကို ဘယ်လိုမျှတအောင် ခွဲမလဲ?'
          : 'How should we balance tasks fairly today?',
    },
    {
      key: 'time_slots',
      label:
        language === 'my'
          ? 'မိသားစုဝင်တွေရဲ့ အားလပ်ချိန် ဘယ်အချိန်တွေလဲ?'
          : "What are everyone's free time slots?",
    },
    {
      key: 'urgent_tasks',
      label:
        language === 'my'
          ? 'ဘယ်အရေးကြီးတာဝန်တွေကို အရင်လုပ်သင့်လဲ?'
          : 'Which urgent or pending tasks come first?',
    },
  ];

  const askQuestion = (key: QuestionKey | 'custom', label: string) => {
    const clean = label.trim();
    if (!clean) return;
    const reply = buildDeterministicReply(key, clean, language, members, tasks);
    const ts = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: `u-${ts}`, sender: 'user', text: clean },
      { id: `a-${ts}`, sender: 'assistant', ...reply },
    ]);
  };

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 z-40 flex flex-col items-end gap-3">
      {isOpen && (
        <section
          aria-label={t.assistantTitle}
          className="w-[calc(100vw-2rem)] sm:w-96 bg-white border border-light-outline-variant rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[75dvh]"
        >
          {/* Bubble Header */}
          <div className="bg-light-primary text-light-on-primary px-4 py-3 flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  support_agent
                </span>
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-title-md font-bold truncate">
                  {t.assistantTitle}
                </h2>
                <p className="text-[11px] text-white/85 truncate">{t.assistantSubtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-title-md">close</span>
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3 bg-light-surface-container-low/60"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-1.5 ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-body-sm whitespace-pre-line ${
                    msg.sender === 'user'
                      ? 'bg-light-primary text-light-on-primary rounded-br-sm'
                      : 'bg-white border border-light-outline-variant text-light-on-surface rounded-bl-sm'
                  }`}
                >
                  {msg.text}
                </div>
                {msg.sender === 'assistant' && msg.actionView && msg.actionLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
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
          </div>

          {/* 5 Prepared Quick Suggestion Questions */}
          <div className="px-3 py-2.5 border-t border-light-outline-variant bg-white flex flex-col gap-1.5 max-h-36 overflow-y-auto">
            {quickQuestions.map((q) => (
              <button
                key={q.key}
                type="button"
                onClick={() => askQuestion(q.key, q.label)}
                className="text-left px-3 py-1.5 rounded-xl bg-light-surface-container-low hover:bg-light-primary-container/50 border border-light-outline-variant text-[12px] font-label text-light-on-surface transition-colors cursor-pointer"
              >
                {q.label}
              </button>
            ))}
          </div>

          {/* Free Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!inputDraft.trim()) return;
              askQuestion('custom', inputDraft);
              setInputDraft('');
            }}
            className="p-2.5 border-t border-light-outline-variant bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={inputDraft}
              onChange={(e) => setInputDraft(e.target.value)}
              placeholder={t.assistantInputPlaceholder}
              className="min-w-0 flex-1 px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:outline-none"
            />
            <button
              type="submit"
              aria-label={t.sendBtn}
              className="w-9 h-9 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron flex items-center justify-center shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md">send</span>
            </button>
          </form>
        </section>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-light-primary hover:opacity-95 text-light-on-primary shadow-xl font-label text-label-md font-semibold cursor-pointer transition-transform active:scale-95"
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          {isOpen ? 'close' : 'chat_bubble'}
        </span>
        <span>{t.assistantBtnLabel}</span>
      </button>
    </div>
  );
};
