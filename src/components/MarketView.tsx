import React from 'react';
import { formatDigits, formatMmk, formatRelativeTime, type Language } from '../i18n/translations';
import type {
  AuthUser,
  FamilyMember,
  MarketCategory,
  MarketItem,
  MarketItemCondition,
  MarketItemStatus,
  MarketPriceType,
} from '../types';
import { compressImageToDataUrl } from '../utils/image';
import { Avatar } from './Avatar';

interface MarketViewProps {
  language: Language;
  items: MarketItem[];
  authUser: AuthUser | null;
  currentUser: FamilyMember | null;
  onCreateItem: (payload: {
    title: string;
    description: string;
    category: MarketCategory;
    condition: MarketItemCondition;
    conditionNote?: string;
    status: MarketItemStatus;
    priceType: MarketPriceType;
    priceMmk?: number;
    priceNote?: string;
    photos: string[];
    contactNote?: string;
    locationLabel?: string;
  }) => Promise<boolean>;
  onUpdateItem: (
    itemId: string,
    updates: Partial<
      Pick<
        MarketItem,
        | 'title'
        | 'description'
        | 'category'
        | 'condition'
        | 'conditionNote'
        | 'status'
        | 'priceType'
        | 'priceMmk'
        | 'priceNote'
        | 'photos'
        | 'contactNote'
        | 'locationLabel'
      >
    >
  ) => Promise<boolean>;
  onDeleteItem: (itemId: string) => Promise<boolean | void> | void;
  onShowToast?: (message: string) => void;
}

const MAX_PHOTOS = 3;

export const MarketView: React.FC<MarketViewProps> = ({
  language,
  items,
  authUser,
  currentUser,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
  onShowToast,
}) => {
  const isMy = language === 'my';

  const [feedScope, setFeedScope] = React.useState<'all' | 'free' | 'mine'>('all');
  const [statusFilter, setStatusFilter] = React.useState<'all' | MarketItemStatus>('all');
  const [conditionFilter, setConditionFilter] = React.useState<'all' | MarketItemCondition>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | MarketCategory>('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  // Modal state (create or edit)
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<MarketItem | null>(null);
  const [detailItem, setDetailItem] = React.useState<MarketItem | null>(null);
  const [detailPhotoIdx, setDetailPhotoIdx] = React.useState(0);
  const [cardPhotoIndexMap, setCardPhotoIndexMap] = React.useState<Record<string, number>>({});
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);

  // Form fields
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [category, setCategory] = React.useState<MarketCategory>('clothes');
  const [condition, setCondition] = React.useState<MarketItemCondition>('second_hand');
  const [conditionNote, setConditionNote] = React.useState('');
  const [status, setStatus] = React.useState<MarketItemStatus>('available');
  const [priceType, setPriceType] = React.useState<MarketPriceType>('free');
  const [priceMmkInput, setPriceMmkInput] = React.useState('');
  const [priceNote, setPriceNote] = React.useState('');
  const [photos, setPhotos] = React.useState<string[]>([]);
  const [contactNote, setContactNote] = React.useState('');
  const [locationLabel, setLocationLabel] = React.useState('');
  const [photoUploading, setPhotoUploading] = React.useState(false);
  const [formError, setFormError] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const categoryLabels: Record<MarketCategory, string> = {
    clothes: isMy ? 'အဝတ်အစားနှင့် ဖိနပ်' : 'Clothes & Shoes',
    toys: isMy ? 'ကစားစရာနှင့် စာအုပ်' : 'Toys & Books',
    gear: isMy ? 'တွန်းလှည်းနှင့် အသုံးအဆောင်' : 'Stroller & Gear',
    feeding: isMy ? 'နို့ဗူးနှင့် ကျွေးမွေးရေး' : 'Feeding & Care',
    school: isMy ? 'ကျောင်းသုံးပစ္စည်း' : 'School Supplies',
    other: isMy ? 'အခြားပစ္စည်းများ' : 'Other',
  };

  const conditionLabels: Record<MarketItemCondition, string> = {
    new: isMy ? 'အသစ် (New)' : 'New',
    like_new: isMy ? 'အသစ်နီးပါး' : 'Like New',
    second_hand: isMy ? 'တစ်ပတ်ရစ်' : 'Second Hand',
    other: isMy ? 'အခြား' : 'Other',
  };

  const statusLabels: Record<MarketItemStatus, string> = {
    available: isMy ? 'ရရှိနိုင်သေး' : 'Available',
    reserved: isMy ? 'ကြိုတင်မှာပြီး' : 'Reserved',
    shared: isMy ? 'ပေးပြီး / ကုန်ပြီ' : 'Shared',
  };

  const priceTypeLabels: Record<MarketPriceType, string> = {
    free: isMy ? 'အခမဲ့ (Free)' : 'Free',
    custom: isMy ? 'သတ်မှတ်ဈေး' : 'Custom Price',
    other: isMy ? 'အခြား' : 'Other',
  };

  const isOwnItem = React.useCallback(
    (item: MarketItem) => {
      if (authUser?.role === 'admin') return true;
      const candidateIds = new Set(
        [currentUser?.id, authUser?.id, authUser?.memberId].filter(
          (id): id is string => Boolean(id)
        )
      );
      return candidateIds.has(item.sellerId);
    },
    [authUser?.id, authUser?.memberId, authUser?.role, currentUser?.id]
  );

  const openCreateModal = () => {
    setEditingItem(null);
    setTitle('');
    setDescription('');
    setCategory('clothes');
    setCondition('second_hand');
    setConditionNote('');
    setStatus('available');
    setPriceType('free');
    setPriceMmkInput('');
    setPriceNote('');
    setPhotos([]);
    setContactNote('');
    setLocationLabel('');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: MarketItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description);
    setCategory(item.category);
    setCondition(item.condition);
    setConditionNote(item.conditionNote ?? '');
    setStatus(item.status);
    setPriceType(item.priceType);
    setPriceMmkInput(item.priceMmk ? String(item.priceMmk) : '');
    setPriceNote(item.priceNote ?? '');
    setPhotos(item.photos.slice(0, MAX_PHOTOS));
    setContactNote(item.contactNote ?? '');
    setLocationLabel(item.locationLabel ?? '');
    setFormError('');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setFormError('');
  };

  const handlePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = MAX_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setFormError(
        isMy
          ? `ဓာတ်ပုံ အများဆုံး ${formatDigits(MAX_PHOTOS, 'my')} ပုံသာ တင်နိုင်ပါသည်။`
          : `Maximum ${MAX_PHOTOS} photos are allowed per item.`
      );
      e.target.value = '';
      return;
    }

    const selectedFiles = Array.from(fileList).slice(0, remainingSlots);
    if (fileList.length > remainingSlots && onShowToast) {
      onShowToast(
        isMy
          ? `ဓာတ်ပုံ အများဆုံး ${formatDigits(MAX_PHOTOS, 'my')} ပုံသာ တင်နိုင်ပါသဖြင့် ပထမ ${formatDigits(remainingSlots, 'my')} ပုံကိုသာ ထည့်သွင်းထားပါသည်။`
          : `Up to ${MAX_PHOTOS} photos allowed — added ${remainingSlots} photo(s).`
      );
    }

    setPhotoUploading(true);
    setFormError('');
    try {
      const compressedList: string[] = [];
      for (const f of selectedFiles) {
        if (!f.type.startsWith('image/')) continue;
        const dataUrl = await compressImageToDataUrl(f, 960, 0.78);
        compressedList.push(dataUrl);
      }
      if (compressedList.length > 0) {
        setPhotos((prev) => [...prev, ...compressedList].slice(0, MAX_PHOTOS));
      }
    } catch {
      setFormError(
        isMy ? 'ဓာတ်ပုံ ဖတ်ယူ၍ မရပါ။ ထပ်စမ်းကြည့်ပါ။' : 'Could not process image file.'
      );
    } finally {
      setPhotoUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    if (!cleanTitle) {
      setFormError(isMy ? 'ပစ္စည်းအမည် ထည့်သွင်းပါ။' : 'Please enter an item title.');
      return;
    }
    if (!cleanDesc) {
      setFormError(isMy ? 'ပစ္စည်းအကြောင်းအရာ ထည့်သွင်းပါ။' : 'Please add a description.');
      return;
    }

    let parsedPriceMmk: number | undefined;
    if (priceType === 'custom') {
      const rawNum = Number(priceMmkInput.replace(/[,\s]/g, ''));
      if (!Number.isFinite(rawNum) || rawNum <= 0) {
        setFormError(
          isMy ? 'မှန်ကန်သော ဈေးနှုန်း (ကျပ်) ထည့်သွင်းပါ။' : 'Please enter a valid price in MMK.'
        );
        return;
      }
      parsedPriceMmk = Math.round(rawNum);
    }

    if (priceType === 'other' && !priceNote.trim()) {
      setFormError(
        isMy
          ? 'အခြားဈေးနှုန်း/လဲလှယ်မည့်အချက်ကို ရေးသားပေးပါ။'
          : 'Please describe the price or exchange terms.'
      );
      return;
    }

    setFormError('');
    setSubmitting(true);
    const payload = {
      title: cleanTitle,
      description: cleanDesc,
      category,
      condition,
      conditionNote: conditionNote.trim() || undefined,
      status,
      priceType,
      priceMmk: parsedPriceMmk,
      priceNote: priceNote.trim() || undefined,
      photos: photos.slice(0, MAX_PHOTOS),
      contactNote: contactNote.trim() || undefined,
      locationLabel: locationLabel.trim() || undefined,
    };

    const ok = editingItem
      ? await onUpdateItem(editingItem.id, payload)
      : await onCreateItem(payload);
    setSubmitting(false);
    if (ok) {
      closeModal();
    }
  };

  const filteredItems = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (feedScope === 'free' && item.priceType !== 'free') return false;
      if (feedScope === 'mine' && !isOwnItem(item)) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (conditionFilter !== 'all' && item.condition !== conditionFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.sellerName.toLowerCase().includes(q) ||
        (item.locationLabel ?? '').toLowerCase().includes(q) ||
        (item.conditionNote ?? '').toLowerCase().includes(q) ||
        (item.priceNote ?? '').toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, conditionFilter, feedScope, isOwnItem, items, searchQuery, statusFilter]);

  const formatPriceBadge = (item: MarketItem) => {
    if (item.priceType === 'free') {
      return isMy ? 'အခမဲ့ (Free)' : 'FREE';
    }
    if (item.priceType === 'custom' && item.priceMmk) {
      return formatMmk(item.priceMmk, language);
    }
    return item.priceNote?.trim() || (isMy ? 'ညှိနှိုင်း / လဲလှယ်' : 'Other / Swap');
  };

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 pb-24 md:pb-10 flex flex-col gap-5">
      {/* Header Card */}
      <section className="rounded-2xl bg-white border border-light-outline-variant p-4 sm:p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#D96B83] to-[#265C52] text-white flex items-center justify-center shrink-0 shadow-sm">
            <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
              storefront
            </span>
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-headline-sm sm:text-headline-md text-light-on-surface font-bold">
              {isMy ? 'မိခင်များ ကလေးပစ္စည်း မျှဝေဈေး' : "Moms' Kids Share Market"}
            </h1>
            <p className="text-body-sm text-light-on-surface-variant mt-0.5">
              {isMy
                ? 'သင့်ကလေးအတွက် မလိုအပ်တော့သော သို့မဟုတ် ပိုလျှံနေသော ပစ္စည်းများကို တခြားမိခင်များထံ အခမဲ့ သို့မဟုတ် သင့်တင့်သောဈေးဖြင့် မျှဝေနိုင်ပါသည်။'
                : 'Share outgrown or extra baby & kids items with fellow mothers — free, custom price, or swap.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#265C52] hover:bg-[#1B463E] text-white font-label text-label-md font-semibold cursor-pointer shrink-0 shadow-xs"
        >
          <span className="material-symbols-outlined text-title-md">add_shopping_cart</span>
          <span>{isMy ? 'ပစ္စည်းတင်မယ်' : 'Share Child Item'}</span>
        </button>
      </section>

      {/* Filter & Search Bar */}
      <section className="rounded-2xl bg-white border border-light-outline-variant p-3.5 sm:p-4 shadow-card flex flex-col gap-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Feed Scope */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: isMy ? 'အားလုံး' : 'All Items', count: items.length },
                {
                  id: 'free',
                  label: isMy ? 'အခမဲ့ပစ္စည်းများ' : 'Free Items',
                  count: items.filter((i) => i.priceType === 'free').length,
                },
                {
                  id: 'mine',
                  label: isMy ? 'ကျွန်မတင်ထားသော' : 'My Listings',
                  count: items.filter((i) => isOwnItem(i)).length,
                },
              ] as const
            ).map((tab) => {
              const active = feedScope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFeedScope(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-label-md font-label font-semibold cursor-pointer border transition-colors ${
                    active
                      ? 'bg-[#265C52] text-white border-[#265C52]'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-light-on-surface-variant'
                    }`}
                  >
                    {formatDigits(tab.count, language)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search */}
          <div className="relative w-full md:w-72 shrink-0">
            <span className="material-symbols-outlined text-title-md text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isMy ? 'ပစ္စည်း၊ အခြေအနေ၊ မြို့နယ် ရှာမယ်...' : 'Search items, condition, area...'
              }
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Condition, Status & Category filters */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-light-outline-variant">
          <select
            aria-label={isMy ? 'အခြေအနေ စစ်ထုတ်မယ်' : 'Filter by condition'}
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value as 'all' | MarketItemCondition)}
            className="px-3 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-label-md font-label text-light-on-surface cursor-pointer"
          >
            <option value="all">{isMy ? 'အခြေအနေ: အားလုံး' : 'Condition: All'}</option>
            {(['new', 'like_new', 'second_hand', 'other'] as MarketItemCondition[]).map((c) => (
              <option key={c} value={c}>
                {conditionLabels[c]}
              </option>
            ))}
          </select>

          <select
            aria-label={isMy ? 'ရရှိနိုင်မှု စစ်ထုတ်မယ်' : 'Filter by status'}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | MarketItemStatus)}
            className="px-3 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-label-md font-label text-light-on-surface cursor-pointer"
          >
            <option value="all">{isMy ? 'Status: အားလုံး' : 'Status: All'}</option>
            {(['available', 'reserved', 'shared'] as MarketItemStatus[]).map((s) => (
              <option key={s} value={s}>
                {statusLabels[s]}
              </option>
            ))}
          </select>

          <select
            aria-label={isMy ? 'အမျိုးအစား စစ်ထုတ်မယ်' : 'Filter by category'}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | MarketCategory)}
            className="px-3 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-label-md font-label text-light-on-surface cursor-pointer"
          >
            <option value="all">{isMy ? 'အမျိုးအစား: အားလုံး' : 'Category: All'}</option>
            {(Object.keys(categoryLabels) as MarketCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {categoryLabels[cat]}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Listings Grid */}
      {filteredItems.length === 0 ? (
        <section className="rounded-2xl bg-white border border-light-outline-variant p-10 text-center shadow-card flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-light-surface-container flex items-center justify-center text-[#265C52]">
            <span className="material-symbols-outlined text-headline-md">child_care</span>
          </div>
          <h2 className="font-display text-title-lg font-bold text-light-on-surface">
            {isMy ? 'မျှဝေထားသော ကလေးပစ္စည်း မရှိသေးပါ' : 'No shared items yet'}
          </h2>
          <p className="text-body-sm text-light-on-surface-variant max-w-md">
            {isMy
              ? 'သင့်အိမ်တွင် ပိုလျှံနေသော ကလေးအဝတ်အစား၊ ကစားစရာ သို့မဟုတ် အသုံးအဆောင်များကို ပထမဆုံး စတင်မျှဝေလိုက်ပါ။'
              : 'Be the first mother to share outgrown clothes, toys, books, or baby gear with the community.'}
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#265C52] hover:bg-[#1B463E] text-white font-label text-label-md font-semibold cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">add</span>
            <span>{isMy ? 'ပစ္စည်းတင်မယ်' : 'Share Item'}</span>
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const owner = isOwnItem(item);
            const photosList = item.photos ?? [];
            const activePhotoIdx = Math.min(
              cardPhotoIndexMap[item.id] ?? 0,
              Math.max(0, photosList.length - 1)
            );
            const currentPhoto = photosList[activePhotoIdx];
            const isConfirming = confirmDeleteId === item.id;

            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white border border-light-outline-variant shadow-card overflow-hidden flex flex-col"
              >
                {/* Photo Box */}
                <div className="relative aspect-[4/3] bg-light-surface-container-low overflow-hidden group">
                  {currentPhoto ? (
                    <img
                      src={currentPhoto}
                      alt={item.title}
                      onClick={() => {
                        setDetailItem(item);
                        setDetailPhotoIdx(activePhotoIdx);
                      }}
                      className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setDetailItem(item);
                        setDetailPhotoIdx(0);
                      }}
                      className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-light-on-surface-variant cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-display-sm opacity-60">
                        child_care
                      </span>
                      <span className="text-[11px] font-label">
                        {isMy ? 'ဓာတ်ပုံ မပါဝင်ပါ' : 'No photo'}
                      </span>
                    </button>
                  )}

                  {/* Price Pill Top Left */}
                  <span
                    className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-[11px] font-label font-bold shadow-sm ${
                      item.priceType === 'free'
                        ? 'bg-[#3F8A68] text-white'
                        : item.priceType === 'custom'
                        ? 'bg-[#265C52] text-white'
                        : 'bg-[#F9DDE4] text-[#7A3045] border border-[#D96B83]/40'
                    }`}
                  >
                    {formatPriceBadge(item)}
                  </span>

                  {/* Status Pill Top Right */}
                  <span
                    className={`absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-[11px] font-label font-bold shadow-sm ${
                      item.status === 'available'
                        ? 'bg-white/95 text-[#1B463E]'
                        : item.status === 'reserved'
                        ? 'bg-[#FCF0D8] text-[#6E4A10]'
                        : 'bg-[#EAEFE2] text-[#62706A]'
                    }`}
                  >
                    {statusLabels[item.status]}
                  </span>

                  {/* Multi-Photo Selector Dots */}
                  {photosList.length > 1 && (
                    <div className="absolute bottom-2 inset-x-0 flex items-center justify-center gap-1.5 px-2">
                      {photosList.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setCardPhotoIndexMap((prev) => ({ ...prev, [item.id]: idx }))
                          }
                          aria-label={`Photo ${idx + 1}`}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            idx === activePhotoIdx
                              ? 'w-5 bg-white shadow-sm'
                              : 'w-2 bg-white/60 hover:bg-white/90'
                          }`}
                        />
                      ))}
                      <span className="ml-1 px-1.5 py-0.5 rounded-md bg-black/55 text-white text-[10px] font-label tabular-nums">
                        {formatDigits(activePhotoIdx + 1, language)}/
                        {formatDigits(photosList.length, language)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="p-4 flex-1 flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-tag-bg text-tag-text text-[11px] font-label font-semibold">
                      {conditionLabels[item.condition]}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant text-[11px] font-label font-medium">
                      {categoryLabels[item.category]}
                    </span>
                  </div>

                  <div>
                    <h2
                      onClick={() => {
                        setDetailItem(item);
                        setDetailPhotoIdx(activePhotoIdx);
                      }}
                      className="font-display text-title-md font-bold text-light-on-surface hover:text-[#265C52] cursor-pointer line-clamp-1"
                    >
                      {item.title}
                    </h2>
                    {item.conditionNote && (
                      <p className="text-[11px] font-label text-[#7A3045] mt-0.5">
                        {item.conditionNote}
                      </p>
                    )}
                    <p className="text-body-sm text-light-on-surface-variant mt-1 line-clamp-3 whitespace-pre-line">
                      {item.description}
                    </p>
                  </div>

                  {(item.locationLabel || item.contactNote) && (
                    <div className="flex flex-col gap-1 pt-1 text-[11px] text-light-on-surface-variant">
                      {item.locationLabel && (
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px] text-[#3F8A68]">
                            location_on
                          </span>
                          {item.locationLabel}
                        </span>
                      )}
                      {item.contactNote && (
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px] text-[#265C52]">
                            call
                          </span>
                          {item.contactNote}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Seller & Controls */}
                  <div className="mt-auto pt-3 border-t border-light-outline-variant flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar
                          avatarKey={item.avatarKey}
                          alt={item.sellerName}
                          className="w-7 h-7 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[12px] font-label font-semibold text-light-on-surface truncate">
                            {item.sellerName}
                          </div>
                          <div className="text-[10px] text-light-on-surface-variant">
                            {formatRelativeTime(item.createdAt, 'ယခုလေးတင်', language)}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setDetailItem(item);
                          setDetailPhotoIdx(activePhotoIdx);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant text-[11px] font-label font-semibold text-light-on-surface cursor-pointer shrink-0"
                      >
                        {isMy ? 'အသေးစိတ်' : 'Details'}
                      </button>
                    </div>

                    {owner && (
                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                        <select
                          aria-label={isMy ? 'Status ပြောင်းမယ်' : 'Change item status'}
                          value={item.status}
                          onChange={(e) =>
                            void onUpdateItem(item.id, {
                              status: e.target.value as MarketItemStatus,
                            })
                          }
                          className="px-2 py-1 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-[11px] font-label font-semibold text-light-on-surface cursor-pointer"
                        >
                          <option value="available">{statusLabels.available}</option>
                          <option value="reserved">{statusLabels.reserved}</option>
                          <option value="shared">{statusLabels.shared}</option>
                        </select>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant text-[11px] font-label font-semibold text-light-on-surface cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]">edit</span>
                            <span>{isMy ? 'ပြင်မယ်' : 'Edit'}</span>
                          </button>

                          {isConfirming ? (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void onDeleteItem(item.id);
                              }}
                              className="px-2 py-1 rounded-lg bg-error text-white text-[11px] font-label font-semibold cursor-pointer"
                            >
                              {isMy ? 'ဖျက်မည်' : 'Confirm'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              aria-label={isMy ? 'ဖျက်မယ်' : 'Delete item'}
                              className="p-1 rounded-lg bg-error/10 text-error border border-error/25 hover:bg-error hover:text-white cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[14px]">delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Create / Edit Item Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="market-modal-title"
          className="fixed inset-0 z-50 bg-light-on-surface/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-slide"
        >
          <form
            onSubmit={handleSubmitForm}
            className="bg-white border border-light-outline-variant rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl flex flex-col gap-4 max-h-[92dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3">
              <h2
                id="market-modal-title"
                className="font-display text-headline-sm text-light-on-surface font-bold"
              >
                {editingItem
                  ? isMy
                    ? 'ပစ္စည်းအချက်အလက် ပြင်ဆင်မယ်'
                    : 'Edit Shared Item'
                  : isMy
                  ? 'ကလေးပစ္စည်း အသစ်မျှဝေမယ်'
                  : 'Share a Child Item'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close"
                className="p-1.5 rounded-xl hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Photos Uploader (Max 3) */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md font-semibold text-light-on-surface">
                  {isMy
                    ? `ဓာတ်ပုံများ (အများဆုံး ${formatDigits(MAX_PHOTOS, 'my')} ပုံ)`
                    : `Photos (Max ${MAX_PHOTOS})`}
                </span>
                <span className="text-[11px] font-label text-light-on-surface-variant tabular-nums">
                  {formatDigits(photos.length, language)} / {formatDigits(MAX_PHOTOS, language)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {photos.map((photoSrc, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl border border-light-outline-variant overflow-hidden bg-light-surface-container-low"
                  >
                    <img
                      src={photoSrc}
                      alt={`Upload ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPhotos((prev) => prev.filter((_, pIdx) => pIdx !== idx))
                      }
                      aria-label="Remove photo"
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-error cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]">close</span>
                    </button>
                  </div>
                ))}

                {photos.length < MAX_PHOTOS && (
                  <button
                    type="button"
                    disabled={photoUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="aspect-square rounded-xl border-2 border-dashed border-light-outline hover:border-[#265C52] bg-light-surface-container-low/70 flex flex-col items-center justify-center gap-1 text-light-on-surface-variant hover:text-[#265C52] cursor-pointer disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-headline-sm">
                      add_photo_alternate
                    </span>
                    <span className="text-[11px] font-label font-semibold text-center px-1">
                      {photoUploading
                        ? isMy
                          ? 'တင်နေသည်...'
                          : 'Loading...'
                        : isMy
                        ? 'ဓာတ်ပုံထည့်မယ်'
                        : 'Add Photo'}
                    </span>
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => void handlePhotoFiles(e)}
              />
            </div>

            {/* Title & Category */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  {isMy ? 'ပစ္စည်းအမည် *' : 'Item Name *'}
                </span>
                <input
                  type="text"
                  required
                  maxLength={180}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    isMy
                      ? 'ဥပမာ - ၂ နှစ်အရွယ် ကလေးတွန်းလှည်း / အင်္ကျီများ'
                      : 'e.g., Baby stroller or 2T kids outfits'
                  }
                  className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md focus:border-light-primary focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  {isMy ? 'အမျိုးအစား' : 'Category'}
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MarketCategory)}
                  className="px-3 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:bg-white focus:outline-none"
                >
                  {(Object.keys(categoryLabels) as MarketCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {categoryLabels[cat]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Condition */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                {isMy ? 'ပစ္စည်းအခြေအနေ (Condition)' : 'Item Condition'}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['new', 'like_new', 'second_hand', 'other'] as MarketItemCondition[]).map(
                  (c) => {
                    const active = condition === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCondition(c)}
                        className={`px-3 py-2 rounded-xl text-label-md font-label font-semibold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-active-nav-pill border-[#D96B83]/50'
                            : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface'
                        }`}
                      >
                        {conditionLabels[c]}
                      </button>
                    );
                  }
                )}
              </div>
              {condition === 'other' && (
                <input
                  type="text"
                  maxLength={120}
                  value={conditionNote}
                  onChange={(e) => setConditionNote(e.target.value)}
                  placeholder={
                    isMy
                      ? 'အခြေအနေအသေးစိတ် (ဥပမာ - တစ်ခါသာသုံးပြီး / ဘူးမပါ)'
                      : 'Describe condition (e.g., opened box, minor scratch)'
                  }
                  className="mt-1 px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:bg-white focus:outline-none"
                />
              )}
            </div>

            {/* Price (Free, Custom, Other) */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                {isMy ? 'ဈေးနှုန်း (Price)' : 'Price'}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['free', 'custom', 'other'] as MarketPriceType[]).map((pt) => {
                  const active = priceType === pt;
                  return (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setPriceType(pt)}
                      className={`px-3 py-2 rounded-xl text-label-md font-label font-semibold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#265C52] text-white border-[#265C52]'
                          : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface'
                      }`}
                    >
                      {priceTypeLabels[pt]}
                    </button>
                  );
                })}
              </div>

              {priceType === 'custom' && (
                <input
                  type="number"
                  min={1}
                  required
                  value={priceMmkInput}
                  onChange={(e) => setPriceMmkInput(e.target.value)}
                  placeholder={isMy ? 'ဈေးနှုန်း (ကျပ်) ဥပမာ - 15000' : 'Amount in MMK (e.g., 15000)'}
                  className="mt-1 px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md focus:border-light-primary focus:bg-white focus:outline-none"
                />
              )}

              {priceType === 'other' && (
                <input
                  type="text"
                  maxLength={160}
                  required
                  value={priceNote}
                  onChange={(e) => setPriceNote(e.target.value)}
                  placeholder={
                    isMy
                      ? 'ဥပမာ - ကလေးစာအုပ်နှင့် လဲလှယ်မည် / ဈေးညှိနှိုင်းနိုင်'
                      : 'e.g., Swap for diapers, or negotiable'
                  }
                  className="mt-1 px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:bg-white focus:outline-none"
                />
              )}
            </div>

            {/* Status */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                {isMy ? 'ရရှိနိုင်မှု အခြေအနေ (Status)' : 'Listing Status'}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['available', 'reserved', 'shared'] as MarketItemStatus[]).map((st) => {
                  const active = status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(st)}
                      className={`px-3 py-2 rounded-xl text-label-md font-label font-semibold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#265C52] text-white border-[#265C52]'
                          : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface'
                      }`}
                    >
                      {statusLabels[st]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Description */}
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                {isMy ? 'အကြောင်းအရာ ဖော်ပြချက် *' : 'Description *'}
              </span>
              <textarea
                rows={3}
                required
                maxLength={3000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isMy
                    ? 'ကလေးအသက်အရွယ်၊ အရွယ်အစား၊ အသုံးပြုခဲ့ပုံနှင့် လာယူနိုင်မည့်နေရာတို့ကို ရေးသားပေးပါ...'
                    : 'Share child age/size fit, condition notes, and how mothers can pick it up...'
                }
                className="px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-md focus:border-light-primary focus:bg-white focus:outline-none"
              />
            </label>

            {/* Optional Location & Contact */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {isMy ? 'မြို့နယ် / နေရာ (Optional)' : 'Pickup Area (Optional)'}
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder={isMy ? 'ဥပမာ - စမ်းချောင်း / မန္တလေး' : 'e.g., Sanchaung, Yangon'}
                  className="px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {isMy ? 'ဆက်သွယ်ရန် (Optional)' : 'Contact Note (Optional)'}
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={contactNote}
                  onChange={(e) => setContactNote(e.target.value)}
                  placeholder={isMy ? 'ဥပမာ - Viber / ဖုန်း 09...' : 'e.g., Viber or message me'}
                  className="px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-body-sm focus:border-light-primary focus:bg-white focus:outline-none"
                />
              </label>
            </div>

            {formError && (
              <div className="px-3 py-2 rounded-xl bg-error/10 border border-error/25 text-error text-label-md">
                {formError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 rounded-xl bg-light-surface-container border border-light-outline-variant text-label-md font-label font-semibold text-light-on-surface cursor-pointer"
              >
                {isMy ? 'မလုပ်တော့ပါ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting || photoUploading}
                className="px-5 py-2 rounded-xl bg-[#265C52] hover:bg-[#1B463E] text-white text-label-md font-label font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? isMy
                    ? 'သိမ်းဆည်းနေသည်...'
                    : 'Saving...'
                  : editingItem
                  ? isMy
                    ? 'ပြင်ဆင်သိမ်းဆည်းမယ်'
                    : 'Save Changes'
                  : isMy
                  ? 'ဈေးတွင်တင်မယ်'
                  : 'Publish Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Detail & Photo Gallery Modal */}
      {detailItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={detailItem.title}
          className="fixed inset-0 z-50 bg-light-on-surface/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-slide"
          onClick={() => setDetailItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-light-outline-variant rounded-2xl max-w-xl w-full p-4 sm:p-6 shadow-2xl flex flex-col gap-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-label font-bold ${
                      detailItem.priceType === 'free'
                        ? 'bg-[#3F8A68] text-white'
                        : detailItem.priceType === 'custom'
                        ? 'bg-[#265C52] text-white'
                        : 'bg-tag-bg text-tag-text'
                    }`}
                  >
                    {formatPriceBadge(detailItem)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-[11px] font-label font-semibold">
                    {statusLabels[detailItem.status]}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-tag-bg text-tag-text text-[11px] font-label font-semibold">
                    {conditionLabels[detailItem.condition]}
                  </span>
                </div>
                <h2 className="font-display text-headline-sm font-bold text-light-on-surface">
                  {detailItem.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                aria-label="Close"
                className="p-1.5 rounded-xl hover:bg-light-surface-container cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {detailItem.photos.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low">
                  <img
                    src={detailItem.photos[Math.min(detailPhotoIdx, detailItem.photos.length - 1)]}
                    alt={detailItem.title}
                    className="w-full h-full object-contain bg-black/5"
                  />
                </div>
                {detailItem.photos.length > 1 && (
                  <div className="grid grid-cols-3 gap-2">
                    {detailItem.photos.map((pSrc, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setDetailPhotoIdx(idx)}
                        className={`aspect-[4/3] rounded-xl overflow-hidden border-2 cursor-pointer ${
                          idx === detailPhotoIdx
                            ? 'border-[#265C52]'
                            : 'border-light-outline-variant opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={pSrc}
                          alt={`${detailItem.title} ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {detailItem.conditionNote && (
              <p className="text-label-md text-[#7A3045] font-semibold">
                {isMy ? 'အခြေအနေ မှတ်ချက်: ' : 'Condition note: '}
                {detailItem.conditionNote}
              </p>
            )}

            <p className="text-body-md text-light-on-surface whitespace-pre-line leading-relaxed">
              {detailItem.description}
            </p>

            {(detailItem.locationLabel || detailItem.contactNote) && (
              <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-3 flex flex-col gap-1.5 text-body-sm">
                {detailItem.locationLabel && (
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-title-md text-[#3F8A68]">
                      location_on
                    </span>
                    <span>{detailItem.locationLabel}</span>
                  </div>
                )}
                {detailItem.contactNote && (
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-title-md text-[#265C52]">
                      call
                    </span>
                    <span>{detailItem.contactNote}</span>
                  </div>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-light-outline-variant flex items-center gap-2.5">
              <Avatar
                avatarKey={detailItem.avatarKey}
                alt={detailItem.sellerName}
                className="w-9 h-9"
              />
              <div>
                <div className="font-label text-label-md font-bold text-light-on-surface">
                  {detailItem.sellerName}
                </div>
                <div className="text-[11px] text-light-on-surface-variant">
                  {detailItem.sellerHandle} •{' '}
                  {formatRelativeTime(detailItem.createdAt, 'ယခုလေးတင်', language)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
