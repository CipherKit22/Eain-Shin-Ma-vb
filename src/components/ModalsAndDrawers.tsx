import React from 'react';
import {
  TRANSLATIONS,
  formatDigits,
  formatMmk,
  localizeTimeLabel,
  type Language,
} from '../i18n/translations';
import type {
  AppView,
  ArticleItem,
  AvatarKey,
  DirectMessage,
  FamilyMember,
  NotificationItem,
  RecipeItem,
} from '../types';
import { Avatar, ResilientImage } from './Avatar';

interface ProfileModalProps {
  open: boolean;
  members: FamilyMember[];
  currentUser: FamilyMember | null;
  authUser?: { email: string; name: string } | null;
  language: Language;
  onSelectUser: (memberId: string) => void;
  onCreateMember: (payload: { name: string; roleLabel: string; avatarKey: AvatarKey }) => Promise<boolean> | boolean;
  onLogout?: () => void;
  onClose: () => void;
}

const AVATAR_OPTIONS: { key: Exclude<AvatarKey, 'anon'>; label: { my: string; en: string } }[] = [
  { key: 'thiri', label: { my: 'မေမေ', en: 'Mother' } },
  { key: 'koaung', label: { my: 'ဖေဖေ', en: 'Father' } },
  { key: 'maungmaung', label: { my: 'သား', en: 'Son' } },
  { key: 'hinn', label: { my: 'သမီး', en: 'Daughter' } },
  { key: 'maymay', label: { my: 'အခြား', en: 'Other' } },
];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  members,
  currentUser,
  authUser,
  language,
  onSelectUser,
  onCreateMember,
  onLogout,
  onClose,
}) => {
  const t = TRANSLATIONS[language];
  const [name, setName] = React.useState('');
  const [roleLabel, setRoleLabel] = React.useState(language === 'my' ? 'မေမေ' : 'Mother');
  const [avatarKey, setAvatarKey] = React.useState<AvatarKey>('thiri');
  const [error, setError] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !roleLabel.trim()) {
      setError(
        language === 'my'
          ? 'အမည်နှင့် မိသားစုအခန်းကဏ္ဍကို ဖြည့်သွင်းပေးပါ။'
          : 'Please enter both name and family role.'
      );
      return;
    }
    setError('');
    setSubmitting(true);
    const ok = await onCreateMember({
      name: name.trim(),
      roleLabel: roleLabel.trim(),
      avatarKey,
    });
    setSubmitting(false);
    if (ok) {
      setName('');
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white border border-light-outline-variant rounded-2xl max-w-md w-full p-4 sm:p-6 flex flex-col gap-4 sm:gap-5 shadow-xl max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
          <h2 id="profile-modal-title" className="font-display text-headline-sm text-light-on-surface">
            {t.profileModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-xl text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg">close</span>
          </button>
        </div>

        {authUser && (
          <div className="p-3.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-3">
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-md text-light-on-surface font-semibold truncate">
                {authUser.name}
              </span>
              <span className="text-label-sm text-light-on-surface-variant truncate">
                {authUser.email}
              </span>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-light-outline-variant text-error hover:bg-error/10 font-label text-label-sm font-semibold cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  logout
                </span>
                <span>{t.authLogoutBtn}</span>
              </button>
            )}
          </div>
        )}

        <p className="text-body-md text-light-on-surface-variant">{t.profileModalDesc}</p>

        {members.length === 0 ? (
          <div className="p-4 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface-variant">
            {t.noMembersProfileHint}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {members.map((m) => {
              const selected = currentUser?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onSelectUser(m.id);
                    onClose();
                  }}
                  className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                    selected
                      ? 'bg-light-primary-container border-light-primary'
                      : 'bg-light-surface-container-low border-light-outline-variant hover:bg-light-surface-container'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Avatar avatarKey={m.avatarKey} alt={m.name} className="w-10 h-10" />
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-light-on-surface">{m.name}</span>
                      <span className="text-label-md text-light-on-surface-variant">
                        {m.roleLabel} · {m.handle}
                      </span>
                    </div>
                  </div>
                  {selected && (
                    <span className="material-symbols-outlined text-light-primary text-title-lg">
                      check_circle
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="pt-4 border-t border-light-outline-variant flex flex-col gap-3.5"
        >
          <h3 className="font-title text-title-md text-light-on-surface">
            {t.addNewMemberHeading}
          </h3>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              {t.memberNameLabel}
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={language === 'my' ? 'ဥပမာ - မေမေ (သီရိ)' : 'e.g. Thiri'}
              className="px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              {t.memberRoleLabel}
            </span>
            <input
              type="text"
              value={roleLabel}
              onChange={(e) => setRoleLabel(e.target.value)}
              placeholder={language === 'my' ? 'မေမေ / ဖေဖေ / သား' : 'Mother / Father / Son'}
              className="px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              {t.memberAvatarLabel}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {AVATAR_OPTIONS.map((opt) => {
                const active = avatarKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setAvatarKey(opt.key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-label-sm cursor-pointer transition-all ${
                      active
                        ? 'bg-light-primary-container border-light-primary text-light-on-primary-container font-semibold'
                        : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container'
                    }`}
                  >
                    <Avatar avatarKey={opt.key} alt={name.trim() || opt.label[language]} className="w-5 h-5" />
                    <span>{opt.label[language]}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {error && <p className="text-label-md text-error">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-saffron hover:bg-saffron-hover text-on-saffron font-label text-label-lg font-semibold disabled:opacity-60 cursor-pointer"
          >
            {submitting ? t.savingBtn : t.addMemberBtn}
          </button>
        </form>
      </div>
    </div>
  );
};

interface NotificationsModalProps {
  open: boolean;
  notifications: NotificationItem[];
  language: Language;
  onMarkAllRead: () => void;
  onSelectNotification: (targetView: AppView, id: string) => void;
  onClose: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  open,
  notifications,
  language,
  onMarkAllRead,
  onSelectNotification,
  onClose,
}) => {
  const t = TRANSLATIONS[language];
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-modal-title"
      className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white border border-light-outline-variant rounded-2xl max-w-lg w-full p-4 sm:p-6 flex flex-col gap-4 shadow-xl max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
          <h2 id="notif-modal-title" className="font-display text-headline-sm text-light-on-surface">
            {t.notificationsTitle}
          </h2>
          <div className="flex items-center gap-gutter-sm">
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-label-md text-light-primary hover:underline cursor-pointer"
              >
                {t.markAllRead}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-lg">close</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-sm max-h-96 overflow-y-auto">
          {notifications.length === 0 ? (
            <p className="text-body-md text-light-on-surface-variant py-gutter-lg text-center">
              {t.noNotificationsHint}
            </p>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNotification(n.targetView, n.id)}
                className={`text-left p-gutter-md rounded-sm border flex flex-col gap-gutter-xs cursor-pointer ${
                  n.read
                    ? 'bg-light-surface-container-low border-light-outline-variant'
                    : 'bg-light-primary-container/50 border-light-primary/40'
                }`}
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-lg text-light-on-surface">{n.title}</span>
                  <span className="text-label-sm text-light-on-surface-variant">
                    {localizeTimeLabel(n.timeLabel, language)}
                  </span>
                </div>
                <p className="text-body-md text-light-on-surface-variant">{n.body}</p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface MessagesModalProps {
  open: boolean;
  currentUser: FamilyMember | null;
  messages: DirectMessage[];
  language: Language;
  onSendMessage: (text: string) => void;
  onOpenProfile: () => void;
  onClose: () => void;
}

export const MessagesModal: React.FC<MessagesModalProps> = ({
  open,
  currentUser,
  messages,
  language,
  onSendMessage,
  onOpenProfile,
  onClose,
}) => {
  const t = TRANSLATIONS[language];
  const [draft, setDraft] = React.useState('');
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="msg-modal-title"
      className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white border border-light-outline-variant rounded-2xl max-w-lg w-full p-4 sm:p-6 flex flex-col gap-4 shadow-xl max-h-[90dvh]">
        <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
          <h2 id="msg-modal-title" className="font-display text-headline-sm text-light-on-surface">
            {t.messagesTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg">close</span>
          </button>
        </div>

        <div className="flex flex-col gap-gutter-sm max-h-80 overflow-y-auto">
          {messages.length === 0 ? (
            <p className="text-body-md text-light-on-surface-variant py-gutter-lg text-center">
              {t.noMessagesHint}
            </p>
          ) : (
            messages.map((m) => {
              const mine = m.isMe || (currentUser && m.senderId === currentUser.id);
              return (
                <div
                  key={m.id}
                  className={`p-gutter-md rounded-sm border flex items-start gap-gutter-sm ${
                    mine
                      ? 'bg-light-primary-container/60 border-light-primary/30'
                      : 'bg-light-surface-container-low border-light-outline-variant'
                  }`}
                >
                  <Avatar avatarKey={m.avatarKey} alt={m.senderName} className="w-8 h-8" />
                  <div className="flex flex-col gap-gutter-xs flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-md text-light-on-surface">
                        {m.senderName}
                      </span>
                      <span className="text-label-sm text-light-on-surface-variant">
                        {localizeTimeLabel(m.timeLabel, language)}
                      </span>
                    </div>
                    <p className="text-body-md text-light-on-surface">{m.text}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {!currentUser ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenProfile();
            }}
            className="px-gutter-lg py-gutter-sm rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-md cursor-pointer"
          >
            {t.messagesNeedProfile}
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              onSendMessage(draft.trim());
              setDraft('');
            }}
            className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t.messagePlaceholder}
              className="min-w-0 flex-1 px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
            <button
              type="submit"
              className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md shrink-0 cursor-pointer"
            >
              {t.sendMsgBtn}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

interface DetailModalProps {
  recipe: RecipeItem | null;
  article: ArticleItem | null;
  infoTopic: string | null;
  language: Language;
  onClose: () => void;
  onAddShoppingTask: (recipeTitle: string) => void;
}

const INFO_COPY: Record<string, { title: { my: string; en: string }; body: { my: string; en: string } }> = {
  'About Us': {
    title: { my: 'Eain Shin Ma (အိမ်ရှင်မ) အကြောင်း', en: 'About Eain Shin Ma' },
    body: {
      my: 'Eain Shin Ma သည် မြန်မာမိသားစုများ နေ့စဉ်အိမ်မှုဘဝအတွေ့အကြုံများကို မျှဝေသင်ယူနိုင်ပြီး မိသားစုဝင်အားလုံး တာဝန်များကို မျှတစွာ ခွဲဝေဆောင်ရွက်နိုင်ရန် ဖန်တီးထားသော နွေးထွေးသည့် အသိုင်းအဝိုင်း ပလက်ဖောင်း ဖြစ်ပါသည်။',
      en: 'Eain Shin Ma is a warm community platform built to help Myanmar families share everyday home wisdom and coordinate household responsibilities fairly together.',
    },
  },
  'Community Guidelines': {
    title: { my: 'အသိုင်းအဝိုင်း စည်းမျဉ်းများ', en: 'Community Guidelines' },
    body: {
      my: 'တစ်ဦးကိုတစ်ဦး လေးစားစွာ ဆွေးနွေးပါ။ အပြုသဘောဆောင်သော အကြံဉာဏ်များသာ မျှဝေပါ။ ကိုယ်ရေးကိုယ်တာ အချက်အလက်များကို ကာကွယ်ပါ။',
      en: 'Treat every member with respect, share constructive support, and protect everyone’s personal privacy.',
    },
  },
  'Privacy Policy': {
    title: { my: 'ကိုယ်ရေးအချက်အလက် မူဝါဒ', en: 'Privacy Policy' },
    body: {
      my: 'သင်၏ မိသားစုတာဝန်များနှင့် အမည်မဖော်ဘဲ မေးမြန်းထားသော ဆွေးနွေးမှုများကို လျှို့ဝှက်လုံခြုံစွာ ထိန်းသိမ်းထားပါသည်။',
      en: 'Your household records and anonymous forum posts are stored securely in your private Supabase database.',
    },
  },
  'Terms of Service': {
    title: { my: 'အသုံးပြုမှု စည်းကမ်းချက်များ', en: 'Terms of Service' },
    body: {
      my: 'Eain Shin Ma ကို မိသားစုနှင့် အသိုင်းအဝိုင်းအတွက် ဘေးကင်းပျော်ရွှင်သော နေရာအဖြစ် အတူတကွ ထိန်းသိမ်းကြပါစို့။',
      en: 'Let us keep Eain Shin Ma a safe, welcoming, and supportive place for families and communities.',
    },
  },
  Contact: {
    title: { my: 'ဆက်သွယ်ရန်', en: 'Contact Us' },
    body: {
      my: 'အကြံပြုချက်များနှင့် အကူအညီလိုအပ်ပါက community@eainshinma.mm သို့ ဆက်သွယ်နိုင်ပါသည်။',
      en: 'Reach out anytime at community@eainshinma.mm for feedback or community support.',
    },
  },
};

export const DetailModal: React.FC<DetailModalProps> = ({
  recipe,
  article,
  infoTopic,
  language,
  onClose,
  onAddShoppingTask,
}) => {
  const t = TRANSLATIONS[language];
  if (!recipe && !article && !infoTopic) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white border border-light-outline-variant rounded-2xl max-w-2xl w-full p-4 sm:p-6 flex flex-col gap-4 sm:gap-5 shadow-xl max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
          <h2 className="font-display text-headline-sm text-light-on-surface">
            {recipe?.title ??
              article?.title ??
              INFO_COPY[infoTopic ?? '']?.title[language] ??
              infoTopic}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-lg">close</span>
          </button>
        </div>

        {recipe && (
          <div className="flex flex-col gap-gutter-md">
            <ResilientImage
              src={recipe.image}
              alt={recipe.imageAlt}
              className="w-full h-56 object-cover rounded-sm"
              fallbackIcon="skillet"
            />
            <p className="text-label-md text-light-primary tabular-nums">
              {recipe.categoryLabel} · {t.durationLabel}{' '}
              {formatDigits(recipe.durationMinutes, language)} {t.minutesUnit} ·{' '}
              {formatMmk(recipe.estimatedCostMmk, language)}
            </p>
            <p className="text-body-md text-light-on-surface">{recipe.description}</p>
            <div className="flex flex-col gap-gutter-xs">
              <h3 className="font-title text-title-md text-light-on-surface">
                {t.ingredientsHeading}
              </h3>
              <ul className="list-disc pl-6 text-body-md text-light-on-surface-variant space-y-1">
                {recipe.ingredients.map((ing, i) => (
                  <li key={i}>{ing}</li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h3 className="font-title text-title-md text-light-on-surface">{t.stepsHeading}</h3>
              <ol className="list-decimal pl-6 text-body-md text-light-on-surface-variant space-y-1">
                {recipe.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
            <div className="flex justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => {
                  onAddShoppingTask(recipe.title);
                  onClose();
                }}
                className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
              >
                {t.addShoppingBtn}
              </button>
            </div>
          </div>
        )}

        {article && (
          <div className="flex flex-col gap-gutter-md">
            <ResilientImage
              src={article.image}
              alt={article.imageAlt}
              className="w-full h-56 object-cover rounded-sm"
              fallbackIcon="menu_book"
            />
            <p className="text-label-md text-light-secondary">
              {article.categoryLabel} · {t.readTimeLabel}{' '}
              {formatDigits(article.readMinutes, language)} {t.minutesUnit} · {article.authorName}
            </p>
            <div className="flex flex-col gap-gutter-md">
              {article.paragraphs.map((p, i) => (
                <p key={i} className="text-body-lg text-light-on-surface">
                  {p}
                </p>
              ))}
            </div>
          </div>
        )}

        {infoTopic && (
          <p className="text-body-lg text-light-on-surface">
            {INFO_COPY[infoTopic]?.body[language] ?? ''}
          </p>
        )}
      </div>
    </div>
  );
};
