import React from 'react';
import type { ArticleItem, FinanceEntry, RecipeItem } from '../types';
import { formatMmk, toMyanmarDigits } from '../utils/myanmar';
import { ResilientImage } from './Avatar';

interface RecipesViewProps {
  recipes: RecipeItem[];
  searchQuery: string;
  onToggleSaveRecipe: (id: string) => void;
  onOpenRecipe: (recipe: RecipeItem) => void;
  onAddShoppingTask: (recipeTitle: string) => void;
}

export const RecipesView: React.FC<RecipesViewProps> = ({
  recipes,
  searchQuery,
  onToggleSaveRecipe,
  onOpenRecipe,
  onAddShoppingTask,
}) => {
  const [savedOnly, setSavedOnly] = React.useState(false);

  const filtered = recipes.filter((r) => {
    if (savedOnly && !r.saved) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return r.title.toLowerCase().includes(q) || r.description.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <main className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-gutter-xl flex flex-col gap-gutter-xl pb-24 md:pb-gutter-2xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            မိသားစု ဟင်းချက်နည်းများ (Recipes)
          </h1>
          <p className="text-body-md text-light-on-surface-variant">
            နေ့စဉ်မိသားစုထမင်းဝိုင်းအတွက် အရသာရှိပြီး ကုန်ကျစရိတ်သက်သာသော ဟင်းချက်နည်းများ။
          </p>
        </div>
        <div className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-sm bg-light-surface-container border border-light-outline-variant w-fit">
          <button
            type="button"
            onClick={() => setSavedOnly(false)}
            className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-md cursor-pointer ${
              !savedOnly
                ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                : 'text-light-on-surface-variant'
            }`}
          >
            ဟင်းချက်နည်းအားလုံး
          </button>
          <button
            type="button"
            onClick={() => setSavedOnly(true)}
            className={`px-gutter-md py-gutter-xs rounded-sm font-label text-label-md cursor-pointer ${
              savedOnly
                ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                : 'text-light-on-surface-variant'
            }`}
          >
            သိမ်းထားသော ဟင်းလျာများ
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-xl items-stretch">
        {filtered.map((recipe) => (
          <article
            key={recipe.id}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col"
          >
            <ResilientImage
              src={recipe.image}
              alt={recipe.imageAlt}
              className="w-full h-56 object-cover"
              fallbackIcon="skillet"
            />
            <div className="p-gutter-xl flex flex-col justify-between gap-gutter-md flex-1">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-light-primary">
                    {recipe.categoryLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleSaveRecipe(recipe.id)}
                    aria-label="Save recipe"
                    className={`cursor-pointer ${
                      recipe.saved ? 'text-light-primary' : 'text-light-on-surface-variant'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-title-md ${
                        recipe.saved ? 'material-symbols-filled' : ''
                      }`}
                    >
                      bookmark
                    </span>
                  </button>
                </div>
                <h2 className="font-title text-title-lg text-light-on-surface">{recipe.title}</h2>
                <p className="text-body-md text-light-on-surface-variant">{recipe.description}</p>
                <p className="text-label-md text-light-on-surface-variant tabular-nums pt-gutter-xs">
                  ကြာချိန် {toMyanmarDigits(recipe.durationMinutes)} မိနစ် •{' '}
                  {toMyanmarDigits(recipe.servings)} ဦးစာ • {formatMmk(recipe.estimatedCostMmk)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => onOpenRecipe(recipe)}
                  className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 cursor-pointer"
                >
                  ချက်ပြုတ်နည်းကြည့်ရန်
                </button>
                <button
                  type="button"
                  onClick={() => onAddShoppingTask(recipe.title)}
                  className="px-gutter-md py-gutter-sm rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:opacity-90 cursor-pointer"
                >
                  ဈေးဝယ်စာရင်းသို့ ထည့်မယ်
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
};

interface FinanceViewProps {
  entries: FinanceEntry[];
  onAddEntry: (entry: Omit<FinanceEntry, 'id'>) => void;
  onDeleteEntry: (id: string) => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  entries,
  onAddEntry,
  onDeleteEntry,
}) => {
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState<FinanceEntry['category']>('Food');
  const [type, setType] = React.useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = React.useState('');
  const [error, setError] = React.useState('');

  const totalIncome = entries
    .filter((e) => e.type === 'income')
    .reduce((acc, e) => acc + e.amountMmk, 0);
  const totalExpenses = entries
    .filter((e) => e.type === 'expense')
    .reduce((acc, e) => acc + e.amountMmk, 0);
  const savingsAmount = entries
    .filter((e) => e.category === 'Savings' && e.type === 'expense')
    .reduce((acc, e) => acc + e.amountMmk, 0);
  const balance = totalIncome - totalExpenses;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!title.trim() || !Number.isFinite(numeric) || numeric <= 0) {
      setError('အကြောင်းအရာနှင့် မှန်ကန်သော ငွေပမာဏကို ထည့်သွင်းပါ။');
      return;
    }
    onAddEntry({
      title: title.trim(),
      category,
      type,
      amountMmk: numeric,
      dateLabel: 'ယနေ့',
    });
    setTitle('');
    setAmount('');
    setError('');
  };

  return (
    <main className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-gutter-xl flex flex-col gap-gutter-xl pb-24 md:pb-gutter-2xl">
      <div className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
          မိသားစု ငွေကြေးစီမံမှု (Family Finance)
        </h1>
        <p className="text-body-md text-light-on-surface-variant">
          လစဉ်အိမ်သုံးစရိတ်နှင့် အရေးပေါ်စုဆောင်းငွေများကို ရှင်းလင်းလွယ်ကူစွာ မှတ်တမ်းတင်နိုင်ပါသည်။
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">လစဉ်ဘတ်ဂျက်</span>
          <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
            {formatMmk(totalIncome)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">စုစုပေါင်းအသုံးစရိတ်</span>
          <span className="font-headline text-headline-sm text-light-primary tabular-nums">
            {formatMmk(totalExpenses)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">စုဆောင်းငွေ</span>
          <span className="font-headline text-headline-sm text-success tabular-nums">
            {formatMmk(savingsAmount)}
          </span>
        </div>
        <div className="bg-light-secondary-container border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-secondary-container">
            လက်ကျန်ငွေ
          </span>
          <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
            {formatMmk(balance)}
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md"
        >
          <h2 className="font-title text-title-lg text-light-on-surface">စာရင်းအသစ်ထည့်မယ်</h2>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">အကြောင်းအရာ</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ဥပမာ - မနက်စျေးဖိုး"
              className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </label>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">အမျိုးအစား</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'expense' | 'income')}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              >
                <option value="expense">အသုံးစရိတ်</option>
                <option value="income">ဝင်ငွေ</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">ကဏ္ဍ</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FinanceEntry['category'])}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              >
                <option value="Food">Food</option>
                <option value="Utilities">Utilities</option>
                <option value="Education">Education</option>
                <option value="Household">Household</option>
                <option value="Savings">Savings</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">ငွေပမာဏ (ကျပ်)</span>
            <input
              type="number"
              min={100}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="25000"
              className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md tabular-nums"
            />
          </label>
          {error && <p className="text-label-md text-error">{error}</p>}
          <button
            type="submit"
            className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer"
          >
            စာရင်းသွင်းမယ်
          </button>
        </form>

        <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="p-gutter-lg border-b border-light-outline-variant">
            <h2 className="font-title text-title-md text-light-on-surface">
              မကြာသေးမီ ငွေစာရင်းမှတ်တမ်းများ
            </h2>
          </div>
          <div className="divide-y divide-light-outline-variant">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="p-gutter-lg flex items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-light-on-surface">
                    {entry.title}
                  </span>
                  <span className="text-label-md text-light-on-surface-variant">
                    {entry.category} · {entry.dateLabel}
                  </span>
                </div>
                <div className="flex items-center gap-gutter-md shrink-0">
                  <span
                    className={`font-label text-label-lg tabular-nums ${
                      entry.type === 'income' ? 'text-success' : 'text-light-on-surface'
                    }`}
                  >
                    {entry.type === 'income' ? '+' : '-'} {formatMmk(entry.amountMmk)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label="Remove entry"
                    className="p-gutter-xs text-light-on-surface-variant hover:text-error cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md">delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
};

interface ResourcesViewProps {
  articles: ArticleItem[];
  onOpenArticle: (article: ArticleItem) => void;
}

export const ResourcesView: React.FC<ResourcesViewProps> = ({ articles, onOpenArticle }) => {
  return (
    <main className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin py-gutter-xl flex flex-col gap-gutter-xl pb-24 md:pb-gutter-2xl">
      <div className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
          အိမ်တွင်းဗဟုသုတနှင့် ဆောင်းပါးများ (Resources)
        </h1>
        <p className="text-body-md text-light-on-surface-variant">
          မိသားစုပျော်ရွှင်ရေး၊ သားသမီးပြုစုပျိုးထောင်ရေးနှင့် အိမ်မှုစီမံခန့်ခွဲမှု လမ်းညွှန်များ။
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-xl items-stretch">
        {articles.map((article) => (
          <article
            key={article.id}
            onClick={() => onOpenArticle(article)}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col hover:border-terracotta transition-colors cursor-pointer"
          >
            <ResilientImage
              src={article.image}
              alt={article.imageAlt}
              className="w-full h-56 object-cover"
              fallbackIcon="menu_book"
            />
            <div className="p-gutter-xl flex flex-col justify-between gap-gutter-md flex-1">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-secondary">
                  {article.categoryLabel}
                </span>
                <h2 className="font-title text-title-lg text-light-on-surface">{article.title}</h2>
                <p className="text-body-md text-light-on-surface-variant">{article.summary}</p>
              </div>
              <div className="flex items-center justify-between pt-gutter-md border-t border-light-outline-variant">
                <span className="text-label-md text-light-on-surface-variant">
                  ဖတ်ရှုချိန် {toMyanmarDigits(article.readMinutes)} မိနစ် · {article.authorName}
                </span>
                <span className="font-label text-label-lg text-light-secondary inline-flex items-center gap-gutter-xs">
                  ဆောင်းပါးဖတ်ရန်
                  <span className="material-symbols-outlined text-body-lg">arrow_forward</span>
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
};
