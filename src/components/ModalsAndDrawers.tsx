import React from 'react';
import type {
  AppView,
  ArticleItem,
  DirectMessage,
  FamilyMember,
  NotificationItem,
  RecipeItem,
} from '../types';
import { formatMmk, toMyanmarDigits } from '../utils/myanmar';
import { Avatar, ResilientImage } from './Avatar';

interface ProfileModalProps {
  open: boolean;
  members: FamilyMember[];
  currentUser: FamilyMember;
  onSelectUser: (memberId: string) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  members,
  currentUser,
  onSelectUser,
  onClose,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 bg-soft-brown/50 flex items-center justify-center p-gutter-lg"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-md w-full p-gutter-xl flex flex-col gap-gutter-lg shadow-lg">
        <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
          <h2 id="profile-modal-title" className="font-headline text-headline-sm text-light-on-surface">
            မိသားစုအကောင့် ရွေးချယ်ရန်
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

        <p className="text-body-md text-light-on-surface-variant">
          မိသားစုဝင်တစ်ဦးချင်းစီ၏ အမြင်ဖြင့် စမ်းသပ်အသုံးပြုနိုင်ရန် အကောင့်ပြောင်းလဲနိုင်ပါသည်။
        </p>

        <div className="flex flex-col gap-gutter-sm">
          {members.map((m) => {
            const selected = m.id === currentUser.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onSelectUser(m.id);
                  onClose();
                }}
                className={`p-gutter-md rounded-md border flex items-center justify-between gap-gutter-md text-left cursor-pointer transition-colors ${
                  selected
                    ? 'bg-light-primary-container border-light-primary'
                    : 'bg-light-surface-container-low border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                <div className="flex items-center gap-gutter-md">
                  <Avatar avatarKey={m.avatarKey} alt={m.name} className="w-10 h-10" />
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-light-on-surface">{m.name}</span>
                    <span className="text-label-md text-light-on-surface-variant">{m.handle}</span>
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
      </div>
    </div>
  );
};

interface NotificationsModalProps {
  open: boolean;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onSelectNotification: (targetView: AppView, id: string) => void;
  onClose: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  open,
  notifications,
  onMarkAllRead,
  onSelectNotification,
  onClose,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-modal-title"
      className="fixed inset-0 z-50 bg-soft-brown/50 flex items-center justify-center p-gutter-lg"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-lg w-full p-gutter-xl flex flex-col gap-gutter-md shadow-lg">
        <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
          <h2 id="notif-modal-title" className="font-headline text-headline-sm text-light-on-surface">
            အသိပေးချက်များ (Alerts)
          </h2>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-label-md text-light-primary hover:underline cursor-pointer"
            >
              အားလုံးဖတ်ပြီး
            </button>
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
          {notifications.map((n) => (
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
                <span className="text-label-sm text-light-on-surface-variant">{n.timeLabel}</span>
              </div>
              <p className="text-body-md text-light-on-surface-variant">{n.body}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface MessagesModalProps {
  open: boolean;
  messages: DirectMessage[];
  onSendMessage: (text: string) => void;
  onClose: () => void;
}

export const MessagesModal: React.FC<MessagesModalProps> = ({
  open,
  messages,
  onSendMessage,
  onClose,
}) => {
  const [draft, setDraft] = React.useState('');
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="msg-modal-title"
      className="fixed inset-0 z-50 bg-soft-brown/50 flex items-center justify-center p-gutter-lg"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-lg w-full p-gutter-xl flex flex-col gap-gutter-md shadow-lg">
        <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
          <h2 id="msg-modal-title" className="font-headline text-headline-sm text-light-on-surface">
            မိသားစုနှင့် မိတ်ဆွေ စကားဝိုင်း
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
          {messages.map((m) => (
            <div
              key={m.id}
              className={`p-gutter-md rounded-sm border flex items-start gap-gutter-sm ${
                m.isMe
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
                  <span className="text-label-sm text-light-on-surface-variant">{m.timeLabel}</span>
                </div>
                <p className="text-body-md text-light-on-surface">{m.text}</p>
              </div>
            </div>
          ))}
        </div>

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
            placeholder="စာတို ပေးပို့ပါ..."
            className="flex-1 px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
          />
          <button
            type="submit"
            className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
          >
            ပို့မယ်
          </button>
        </form>
      </div>
    </div>
  );
};

interface DetailModalProps {
  recipe: RecipeItem | null;
  article: ArticleItem | null;
  infoTopic: string | null;
  onClose: () => void;
  onAddShoppingTask: (recipeTitle: string) => void;
}

const INFO_COPY: Record<string, { title: string; body: string }> = {
  'About Us': {
    title: 'Eain Shin Ma (အိမ်ရှင်မ) အကြောင်း',
    body: 'Eain Shin Ma သည် မြန်မာမိသားစုများ နေ့စဉ်အိမ်မှုဘဝအတွေ့အကြုံများကို မျှဝေသင်ယူနိုင်ပြီး မိသားစုဝင်အားလုံး တာဝန်များကို မျှတစွာ ခွဲဝေဆောင်ရွက်နိုင်ရန် ဖန်တီးထားသော နွေးထွေးသည့် အသိုင်းအဝိုင်း ပလက်ဖောင်း ဖြစ်ပါသည်။',
  },
  'Community Guidelines': {
    title: 'အသိုင်းအဝိုင်း စည်းမျဉ်းများ',
    body: 'တစ်ဦးကိုတစ်ဦး လေးစားစွာ ဆွေးနွေးပါ။ အပြုသဘောဆောင်သော အကြံဉာဏ်များသာ မျှဝေပါ။ ကိုယ်ရေးကိုယ်တာ အချက်အလက်များကို ကာကွယ်ပါ။',
  },
  'Privacy Policy': {
    title: 'ကိုယ်ရေးအချက်အလက် မူဝါဒ',
    body: 'သင်၏ မိသားစုတာဝန်များနှင့် အမည်မဖော်ဘဲ မေးမြန်းထားသော ဆွေးနွေးမှုများကို လျှို့ဝှက်လုံခြုံစွာ ထိန်းသိမ်းထားပါသည်။',
  },
  'Terms of Service': {
    title: 'အသုံးပြုမှု စည်းကမ်းချက်များ',
    body: 'Eain Shin Ma ကို မိသားစုနှင့် အသိုင်းအဝိုင်းအတွက် ဘေးကင်းပျော်ရွှင်သော နေရာအဖြစ် အတူတကွ ထိန်းသိမ်းကြပါစို့။',
  },
  Contact: {
    title: 'ဆက်သွယ်ရန်',
    body: 'အကြံပြုချက်များနှင့် အကူအညီလိုအပ်ပါက community@eainshinma.mm သို့ ဆက်သွယ်နိုင်ပါသည်။',
  },
};

export const DetailModal: React.FC<DetailModalProps> = ({
  recipe,
  article,
  infoTopic,
  onClose,
  onAddShoppingTask,
}) => {
  if (!recipe && !article && !infoTopic) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-soft-brown/50 flex items-center justify-center p-gutter-lg"
    >
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-2xl w-full p-gutter-xl flex flex-col gap-gutter-lg shadow-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            {recipe?.title ?? article?.title ?? INFO_COPY[infoTopic ?? '']?.title ?? infoTopic}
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
              {recipe.categoryLabel} · ကြာချိန် {toMyanmarDigits(recipe.durationMinutes)} မိနစ် ·{' '}
              {formatMmk(recipe.estimatedCostMmk)}
            </p>
            <p className="text-body-md text-light-on-surface">{recipe.description}</p>
            <div className="flex flex-col gap-gutter-xs">
              <h3 className="font-title text-title-md text-light-on-surface">ပါဝင်ပစ္စည်းများ</h3>
              <ul className="list-disc pl-6 text-body-md text-light-on-surface-variant space-y-1">
                {recipe.ingredients.map((ing, i) => (
                  <li key={i}>{ing}</li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h3 className="font-title text-title-md text-light-on-surface">ချက်ပြုတ်ပုံအဆင့်ဆင့်</h3>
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
                ဈေးဝယ်စာရင်းသို့ ထည့်မယ်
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
              {article.categoryLabel} · ဖတ်ရှုချိန် {toMyanmarDigits(article.readMinutes)} မိနစ် ·{' '}
              {article.authorName}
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
            {INFO_COPY[infoTopic]?.body ?? ''}
          </p>
        )}
      </div>
    </div>
  );
};
