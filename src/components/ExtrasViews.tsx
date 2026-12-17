import React from 'react';
import { IMAGES } from '../data/images';
import {
  FINANCE_CATEGORY_LABELS,
  TRANSLATIONS,
  formatDigits,
  formatMmk,
  localizeTimeLabel,
  type Language,
} from '../i18n/translations';
import type { ArticleItem, FinanceEntry, RecipeItem } from '../types';
import { ResilientImage } from './Avatar';

interface RecipesViewProps {
  language: Language;
  recipes: RecipeItem[];
  searchQuery: string;
  onToggleSaveRecipe: (id: string) => void;
  onCreateRecipe: (recipe: Omit<RecipeItem, 'id' | 'saved'>) => void;
  onDeleteRecipe: (id: string) => void;
  onOpenRecipe: (recipe: RecipeItem) => void;
  onAddShoppingTask: (recipeTitle: string) => void;
}

export const RecipesView: React.FC<RecipesViewProps> = ({
  language,
  recipes,
  searchQuery,
  onToggleSaveRecipe,
  onCreateRecipe,
  onDeleteRecipe,
  onOpenRecipe,
  onAddShoppingTask,
}) => {
  const t = TRANSLATIONS[language];

  const [savedOnly, setSavedOnly] = React.useState(false);
  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [categoryLabel, setCategoryLabel] = React.useState(
    language === 'my' ? 'မြန်မာ့ရိုးရာဟင်းလျာ' : 'Traditional Home Dish'
  );
  const [durationMinutes, setDurationMinutes] = React.useState(30);
  const [servings, setServings] = React.useState(4);
  const [estimatedCostMmk, setEstimatedCostMmk] = React.useState(6000);
  const [image, setImage] = React.useState<string>(IMAGES.chickenCurry);
  const [description, setDescription] = React.useState('');
  const [ingredientsText, setIngredientsText] = React.useState('');
  const [stepsText, setStepsText] = React.useState('');
  const [formError, setFormError] = React.useState('');

  const filtered = recipes.filter((r) => {
    if (savedOnly && !r.saved) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.categoryLabel.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setFormError(
        language === 'my'
          ? 'ဟင်းလျာအမည်နှင့် အကြောင်းအရာကို ဖြည့်သွင်းပေးပါ။'
          : 'Please enter a recipe name and description.'
      );
      return;
    }
    const ingredients = ingredientsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const steps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    onCreateRecipe({
      title: title.trim(),
      categoryLabel:
        categoryLabel.trim() ||
        (language === 'my' ? 'မြန်မာ့ရိုးရာဟင်းလျာ' : 'Traditional Home Dish'),
      durationMinutes: Number(durationMinutes) || 30,
      servings: Number(servings) || 4,
      estimatedCostMmk: Number(estimatedCostMmk) || 5000,
      image,
      imageAlt: title.trim(),
      description: description.trim(),
      ingredients,
      steps,
    });
    setTitle('');
    setDescription('');
    setIngredientsText('');
    setStepsText('');
    setFormError('');
    setIsAddOpen(false);
  };

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 md:px-page-margin py-5 sm:py-gutter-xl flex flex-col gap-5 sm:gap-gutter-xl pb-24 md:pb-gutter-2xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            {t.recipesTitle}
          </h1>
          <p className="text-body-md text-light-on-surface-variant">{t.recipesSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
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
              {t.allRecipesTab}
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
              {t.savedRecipesTab}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md">add</span>
            <span>{t.addRecipeBtn}</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-2xl flex flex-col items-center text-center gap-gutter-md">
          <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant">
            skillet
          </span>
          <h2 className="font-title text-title-lg text-light-on-surface">{t.noRecipesTitle}</h2>
          <p className="text-body-md text-light-on-surface-variant">{t.noRecipesDesc}</p>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
          >
            {t.addRecipeBtn}
          </button>
        </div>
      ) : (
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
              <div className="p-4 sm:p-gutter-xl flex flex-col justify-between gap-gutter-md flex-1">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-md text-light-primary">
                      {recipe.categoryLabel}
                    </span>
                    <div className="flex items-center gap-gutter-xs">
                      <button
                        type="button"
                        onClick={() => onToggleSaveRecipe(recipe.id)}
                        aria-label="Save recipe"
                        className={`p-gutter-xs rounded-sm cursor-pointer ${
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
                      <button
                        type="button"
                        onClick={() => onDeleteRecipe(recipe.id)}
                        aria-label={`Delete ${recipe.title}`}
                        className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:text-error hover:bg-error-container cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-title-md">delete</span>
                      </button>
                    </div>
                  </div>
                  <h2 className="font-title text-title-lg text-light-on-surface">{recipe.title}</h2>
                  <p className="text-body-md text-light-on-surface-variant">{recipe.description}</p>
                  <p className="text-label-md text-light-on-surface-variant tabular-nums pt-gutter-xs">
                    {t.durationLabel} {formatDigits(recipe.durationMinutes, language)}{' '}
                    {t.minutesUnit} • {formatDigits(recipe.servings, language)} {t.servingsUnit} •{' '}
                    {formatMmk(recipe.estimatedCostMmk, language)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => onOpenRecipe(recipe)}
                    className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 cursor-pointer"
                  >
                    {t.viewRecipeLink}
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddShoppingTask(recipe.title)}
                    className="px-gutter-md py-gutter-sm rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:opacity-90 cursor-pointer"
                  >
                    {t.addShoppingBtn}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {isAddOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-recipe-title"
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-gutter-lg"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-xl w-full p-4 sm:p-gutter-xl flex flex-col gap-gutter-md shadow-lg max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
              <h2
                id="add-recipe-title"
                className="font-headline text-headline-sm text-light-on-surface"
              >
                {t.addRecipeBtn}
              </h2>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                aria-label="Close"
                className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg">close</span>
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.recipeNameLabel}</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  language === 'my'
                    ? 'ဥပမာ - အိမ်ချက် ကြက်သားအာလူးဟင်း'
                    : 'e.g. Homemade Chicken Curry'
                }
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-gutter-sm">
              <label className="sm:col-span-2 flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">{t.recipeTypeLabel}</span>
                <input
                  type="text"
                  value={categoryLabel}
                  onChange={(e) => setCategoryLabel(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">{t.minutesUnit}</span>
                <input
                  type="number"
                  min={1}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">{t.servingsUnit}</span>
                <input
                  type="number"
                  min={1}
                  value={servings}
                  onChange={(e) => setServings(Number(e.target.value))}
                  className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md tabular-nums"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.estCostInputLabel}</span>
              <input
                type="number"
                min={0}
                value={estimatedCostMmk}
                onChange={(e) => setEstimatedCostMmk(Number(e.target.value))}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md tabular-nums"
              />
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.choosePhotoLabel}</span>
              <div className="grid grid-cols-3 gap-gutter-sm">
                {[
                  { src: IMAGES.chickenCurry, label: language === 'my' ? 'ဟင်းလျာ' : 'Curry' },
                  { src: IMAGES.fatherDaughter, label: language === 'my' ? 'မီးဖိုချောင်' : 'Kitchen' },
                  { src: IMAGES.heroFamily, label: language === 'my' ? 'ထမင်းဝိုင်း' : 'Dining' },
                ].map((opt) => (
                  <button
                    key={opt.src}
                    type="button"
                    onClick={() => setImage(opt.src)}
                    className={`rounded-sm overflow-hidden border-2 cursor-pointer ${
                      image === opt.src ? 'border-light-primary' : 'border-light-outline-variant'
                    }`}
                  >
                    <img src={opt.src} alt={opt.label} className="w-full h-16 object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.summaryLabel}</span>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  language === 'my' ? 'မိသားစုအတွက် ဟင်းလျာအကြောင်း...' : 'Short recipe summary...'
                }
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.ingredientsInputLabel}</span>
              <textarea
                rows={3}
                value={ingredientsText}
                onChange={(e) => setIngredientsText(e.target.value)}
                placeholder={
                  language === 'my'
                    ? 'ကြက်သား — ၅၀ ကျပ်သား\nအာလူး — ၃ လုံး'
                    : 'Chicken — 500g\nPotatoes — 3 medium'
                }
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.stepsInputLabel}</span>
              <textarea
                rows={3}
                value={stepsText}
                onChange={(e) => setStepsText(e.target.value)}
                placeholder={
                  language === 'my'
                    ? 'ကြက်သားကို နနွင်း၊ ဆားဖြင့် နှပ်ထားပါ။'
                    : 'Marinate chicken with turmeric and salt.'
                }
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </label>

            {formError && <p className="text-label-md text-error">{formError}</p>}

            <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="px-gutter-lg py-gutter-sm rounded-sm border border-light-outline-variant font-label text-label-md cursor-pointer"
              >
                {t.cancelBtn}
              </button>
              <button
                type="submit"
                className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
              >
                {t.saveBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};

interface FinanceViewProps {
  language: Language;
  entries: FinanceEntry[];
  onAddEntry: (entry: Omit<FinanceEntry, 'id'>) => void;
  onDeleteEntry: (id: string) => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  language,
  entries,
  onAddEntry,
  onDeleteEntry,
}) => {
  const t = TRANSLATIONS[language];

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
      setError(
        language === 'my'
          ? 'အကြောင်းအရာနှင့် မှန်ကန်သော ငွေပမာဏကို ထည့်သွင်းပါ။'
          : 'Please enter a description and valid positive amount.'
      );
      return;
    }
    onAddEntry({
      title: title.trim(),
      category,
      type,
      amountMmk: numeric,
      dateLabel: language === 'my' ? 'ယနေ့' : 'Today',
    });
    setTitle('');
    setAmount('');
    setError('');
  };

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 md:px-page-margin py-5 sm:py-gutter-xl flex flex-col gap-5 sm:gap-gutter-xl pb-24 md:pb-gutter-2xl">
      <div className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
          {t.financeTitle}
        </h1>
        <p className="text-body-md text-light-on-surface-variant">{t.financeSubtitle}</p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t.monthlyBudget}
          </span>
          <span className="font-headline text-headline-sm text-light-on-surface tabular-nums">
            {formatMmk(totalIncome, language)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t.totalExpenses}
          </span>
          <span className="font-headline text-headline-sm text-light-primary tabular-nums">
            {formatMmk(totalExpenses, language)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            {t.savingsLabel}
          </span>
          <span className="font-headline text-headline-sm text-success tabular-nums">
            {formatMmk(savingsAmount, language)}
          </span>
        </div>
        <div className="bg-light-secondary-container border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-secondary-container">
            {t.remainingBalance}
          </span>
          <span className="font-headline text-headline-sm text-light-on-secondary-container tabular-nums">
            {formatMmk(balance, language)}
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 sm:p-gutter-xl flex flex-col gap-gutter-md"
        >
          <h2 className="font-title text-title-lg text-light-on-surface">{t.addFinanceTitle}</h2>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">{t.descriptionLabel}</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                language === 'my' ? 'ဥပမာ - မနက်စျေးဖိုး' : 'e.g. Morning market groceries'
              }
              className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.entryTypeLabel}</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'expense' | 'income')}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              >
                <option value="expense">{t.expenseOption}</option>
                <option value="income">{t.incomeOption}</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.categoryLabel}</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FinanceEntry['category'])}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              >
                {(Object.keys(FINANCE_CATEGORY_LABELS) as FinanceEntry['category'][]).map((cat) => (
                  <option key={cat} value={cat}>
                    {FINANCE_CATEGORY_LABELS[cat][language]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">{t.amountMmkLabel}</span>
            <input
              type="number"
              min={1}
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
            {t.submitFinanceBtn}
          </button>
        </form>

        <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
          <div className="p-gutter-lg border-b border-light-outline-variant">
            <h2 className="font-title text-title-md text-light-on-surface">
              {t.recentFinanceTitle}
            </h2>
          </div>
          {entries.length === 0 ? (
            <div className="p-gutter-2xl text-center text-body-md text-light-on-surface-variant">
              {t.noFinanceHint}
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="p-4 sm:p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-gutter-md"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-light-on-surface truncate">
                      {entry.title}
                    </span>
                    <span className="text-label-md text-light-on-surface-variant">
                      {FINANCE_CATEGORY_LABELS[entry.category]?.[language] ?? entry.category} ·{' '}
                      {localizeTimeLabel(entry.dateLabel, language)}
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-md shrink-0">
                    <span
                      className={`font-label text-label-lg tabular-nums ${
                        entry.type === 'income' ? 'text-success' : 'text-light-on-surface'
                      }`}
                    >
                      {entry.type === 'income' ? '+' : '-'}{' '}
                      {formatMmk(entry.amountMmk, language)}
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
          )}
        </div>
      </div>
    </main>
  );
};

interface ResourcesViewProps {
  language: Language;
  articles: ArticleItem[];
  searchQuery: string;
  onCreateArticle: (article: Omit<ArticleItem, 'id'>) => void;
  onDeleteArticle: (id: string) => void;
  onOpenArticle: (article: ArticleItem) => void;
}

export const ResourcesView: React.FC<ResourcesViewProps> = ({
  language,
  articles,
  searchQuery,
  onCreateArticle,
  onDeleteArticle,
  onOpenArticle,
}) => {
  const t = TRANSLATIONS[language];

  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [categoryLabel, setCategoryLabel] = React.useState(
    language === 'my' ? 'ဘဝစွမ်းရည် ဆောင်းပါး' : 'Family Living Guide'
  );
  const [readMinutes, setReadMinutes] = React.useState(4);
  const [authorName, setAuthorName] = React.useState('');
  const [image, setImage] = React.useState<string>(IMAGES.fatherDaughter);
  const [summary, setSummary] = React.useState('');
  const [paragraphsText, setParagraphsText] = React.useState('');
  const [formError, setFormError] = React.useState('');

  const filtered = React.useMemo(() => {
    if (!searchQuery.trim()) return articles;
    const q = searchQuery.trim().toLowerCase();
    return articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.categoryLabel.toLowerCase().includes(q) ||
        a.authorName.toLowerCase().includes(q)
    );
  }, [articles, searchQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) {
      setFormError(
        language === 'my'
          ? 'ဆောင်းပါးခေါင်းစဉ်နှင့် အကျဉ်းချုပ်ကို ဖြည့်သွင်းပေးပါ။'
          : 'Please enter an article title and summary.'
      );
      return;
    }
    const paragraphs = paragraphsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    onCreateArticle({
      title: title.trim(),
      categoryLabel:
        categoryLabel.trim() ||
        (language === 'my' ? 'ဘဝစွမ်းရည် ဆောင်းပါး' : 'Family Living Guide'),
      readMinutes: Number(readMinutes) || 4,
      authorName: authorName.trim() || (language === 'my' ? 'အိမ်ရှင်မ' : 'Eain Shin Ma'),
      image,
      imageAlt: title.trim(),
      summary: summary.trim(),
      paragraphs: paragraphs.length > 0 ? paragraphs : [summary.trim()],
    });
    setTitle('');
    setAuthorName('');
    setSummary('');
    setParagraphsText('');
    setFormError('');
    setIsAddOpen(false);
  };

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-4 md:px-page-margin py-5 sm:py-gutter-xl flex flex-col gap-5 sm:gap-gutter-xl pb-24 md:pb-gutter-2xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            {t.resourcesTitle}
          </h1>
          <p className="text-body-md text-light-on-surface-variant">{t.resourcesSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="self-start inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md">post_add</span>
          <span>{t.addArticleBtn}</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-2xl flex flex-col items-center text-center gap-gutter-md">
          <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant">
            menu_book
          </span>
          <h2 className="font-title text-title-lg text-light-on-surface">{t.noArticlesTitle}</h2>
          <p className="text-body-md text-light-on-surface-variant">{t.noArticlesDesc}</p>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
          >
            {t.addArticleBtn}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-xl items-stretch">
          {filtered.map((article) => (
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
              <div className="p-4 sm:p-gutter-xl flex flex-col justify-between gap-gutter-md flex-1">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-md text-light-secondary">
                      {article.categoryLabel}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteArticle(article.id);
                      }}
                      aria-label={`Delete ${article.title}`}
                      className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:text-error hover:bg-error-container cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md">delete</span>
                    </button>
                  </div>
                  <h2 className="font-title text-title-lg text-light-on-surface">{article.title}</h2>
                  <p className="text-body-md text-light-on-surface-variant">{article.summary}</p>
                </div>
                <div className="flex items-center justify-between pt-gutter-md border-t border-light-outline-variant">
                  <span className="text-label-md text-light-on-surface-variant">
                    {t.readTimeLabel} {formatDigits(article.readMinutes, language)} {t.minutesUnit}{' '}
                    · {article.authorName}
                  </span>
                  <span className="font-label text-label-lg text-light-secondary inline-flex items-center gap-gutter-xs">
                    {t.readArticleLink}
                    <span className="material-symbols-outlined text-body-lg">arrow_forward</span>
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {isAddOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-article-title"
          className="fixed inset-0 z-50 bg-light-on-surface/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-gutter-lg"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-xl w-full p-4 sm:p-gutter-xl flex flex-col gap-gutter-md shadow-lg max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
              <h2
                id="add-article-title"
                className="font-headline text-headline-sm text-light-on-surface"
              >
                {t.addArticleBtn}
              </h2>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                aria-label="Close"
                className="p-gutter-xs rounded-sm text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-lg">close</span>
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.articleTitleLabel}</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  language === 'my'
                    ? 'ဥပမာ - သားသမီးများကို အိမ်မှုကိစ္စတွင် ပျော်ရွှင်စွာ ပါဝင်စေနည်း'
                    : 'e.g. Helping kids enjoy daily household teamwork'
                }
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">{t.categoryLabel}</span>
                <input
                  type="text"
                  value={categoryLabel}
                  onChange={(e) => setCategoryLabel(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">{t.authorNameLabel}</span>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder={language === 'my' ? 'အမည်' : 'Author name'}
                  className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md">
                  {t.readTimeLabel} ({t.minutesUnit})
                </span>
                <input
                  type="number"
                  min={1}
                  value={readMinutes}
                  onChange={(e) => setReadMinutes(Number(e.target.value))}
                  className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md tabular-nums"
                />
              </label>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.choosePhotoLabel}</span>
              <div className="grid grid-cols-3 gap-gutter-sm">
                {[
                  { src: IMAGES.fatherDaughter, label: language === 'my' ? 'မိသားစု' : 'Family' },
                  { src: IMAGES.heroFamily, label: language === 'my' ? 'ထမင်းဝိုင်း' : 'Dining' },
                  { src: IMAGES.chickenCurry, label: language === 'my' ? 'ဟင်းလျာ' : 'Cooking' },
                ].map((opt) => (
                  <button
                    key={opt.src}
                    type="button"
                    onClick={() => setImage(opt.src)}
                    className={`rounded-sm overflow-hidden border-2 cursor-pointer ${
                      image === opt.src ? 'border-light-primary' : 'border-light-outline-variant'
                    }`}
                  >
                    <img src={opt.src} alt={opt.label} className="w-full h-16 object-cover" />
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.summaryLabel}</span>
              <textarea
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder={language === 'my' ? 'ဆောင်းပါးအကြောင်း အတိုချုပ်...' : 'Short summary...'}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">{t.paragraphsInputLabel}</span>
              <textarea
                rows={4}
                value={paragraphsText}
                onChange={(e) => setParagraphsText(e.target.value)}
                placeholder={language === 'my' ? 'ဆောင်းပါးအပြည့်အစုံ...' : 'Write full paragraphs...'}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant text-body-md"
              />
            </label>

            {formError && <p className="text-label-md text-error">{formError}</p>}

            <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="px-gutter-lg py-gutter-sm rounded-sm border border-light-outline-variant font-label text-label-md cursor-pointer"
              >
                {t.cancelBtn}
              </button>
              <button
                type="submit"
                className="px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
              >
                {t.saveBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};
