import React, { useEffect, useState } from 'react';
import { Check, RefreshCw, X } from 'lucide-react';
import { analyzeClothingImage } from '../services/geminiClient';
import {
  CATEGORY_OPTIONS,
  COLOR_SWATCHES,
  MATERIAL_OPTIONS,
  PATTERN_OPTIONS,
  SEASON_OPTIONS,
  type ClothingCategory,
  type ClothingItem,
  type GeminiAnalyzedTags,
  type Season,
} from '../types/closet';
import type { CapturedQueueEntry } from './AddScreen';

interface ReviewScreenProps {
  entries: CapturedQueueEntry[];
  onSaveItem: (item: ClothingItem) => void;
  onFinishAll: () => void;
}

const SUBCATEGORY_CHIPS: Record<ClothingCategory, string[]> = {
  top: ['t-shirt', 'button-down', 'sweater', 'knit', 'polo', 'blouse'],
  bottom: ['trousers', 'jeans', 'shorts', 'skirt', 'chinos'],
  dress: ['midi dress', 'mini dress', 'maxi dress', 'jumpsuit'],
  outerwear: ['coat', 'trench', 'jacket', 'blazer', 'cardigan'],
  shoes: ['sneakers', 'boots', 'loafers', 'sandals', 'heels', 'flats'],
  accessory: ['cap', 'bag', 'scarf', 'belt', 'sunglasses'],
};

const DEFAULT_TAGS: GeminiAnalyzedTags = {
  category: 'top',
  subcategory: 't-shirt',
  primaryColor: 'Cream',
  secondaryColors: [],
  pattern: 'solid',
  material: 'cotton',
  formality: 2,
  warmth: 2,
  seasons: ['spring', 'fall'],
  waterproof: false,
  name: 'Essential Garment',
};

export const ReviewScreen: React.FC<ReviewScreenProps> = ({
  entries,
  onSaveItem,
  onFinishAll,
}) => {
  const [queue, setQueue] = useState<CapturedQueueEntry[]>(entries);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<GeminiAnalyzedTags>(
    entries[0]?.tags || DEFAULT_TAGS
  );

  const current = queue[index];

  useEffect(() => {
    if (!current) return;
    if (current.tags) {
      setDraft(current.tags);
      return;
    }

    if (current.status === 'analyzing') {
      let active = true;
      analyzeClothingImage(current.imageDataUrl)
        .then((res) => {
          if (!active) return;
          setQueue((prev) =>
            prev.map((q) =>
              q.tempId === current.tempId
                ? { ...q, status: 'ready', tags: res.tags, imageHash: res.imageHash }
                : q
            )
          );
          setDraft(res.tags);
        })
        .catch((err) => {
          if (!active) return;
          setQueue((prev) =>
            prev.map((q) =>
              q.tempId === current.tempId
                ? {
                    ...q,
                    status: 'error',
                    error: err instanceof Error ? err.message : 'Unable to auto-tag.',
                  }
                : q
            )
          );
          setDraft(DEFAULT_TAGS);
        });
      return () => {
        active = false;
      };
    } else {
      setDraft(DEFAULT_TAGS);
    }
  }, [current?.tempId, current?.status]);

  if (!current) return null;

  const toggleSeason = (s: Season) => {
    setDraft((prev) => {
      const exists = prev.seasons.includes(s);
      const next = exists
        ? prev.seasons.filter((x) => x !== s)
        : [...prev.seasons, s];
      return { ...prev, seasons: next.length > 0 ? next : [s] };
    });
  };

  const handleSaveCurrent = () => {
    const newItem: ClothingItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: draft.name || `${draft.primaryColor} ${draft.subcategory}`,
      category: draft.category,
      subcategory: draft.subcategory,
      primaryColor: draft.primaryColor,
      secondaryColors: draft.secondaryColors,
      pattern: draft.pattern,
      material: draft.material,
      formality: draft.formality,
      warmth: draft.warmth,
      seasons: draft.seasons,
      waterproof: draft.waterproof,
      needsWashing: false,
      imageDataUrl: current.imageDataUrl,
      imageHash: current.imageHash,
      createdAt: Date.now(),
      wearCount: 0,
    };

    onSaveItem(newItem);

    if (index + 1 < queue.length) {
      const nextIdx = index + 1;
      setIndex(nextIdx);
      setDraft(queue[nextIdx]?.tags || DEFAULT_TAGS);
    } else {
      onFinishAll();
    }
  };

  const handleRetryVision = () => {
    setQueue((prev) =>
      prev.map((q) =>
        q.tempId === current.tempId
          ? { ...q, status: 'analyzing', error: undefined }
          : q
      )
    );
  };

  const isAnalyzing = current.status === 'analyzing';

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF]">
            Review · Item {index + 1} of {queue.length}
          </p>
          <h1 className="font-editorial text-3xl font-medium">
            Confirm garment details
          </h1>
        </div>
        <button
          type="button"
          onClick={onFinishAll}
          aria-label="Exit review"
          className="min-h-[40px] px-3.5 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] text-xs font-medium inline-flex items-center gap-1"
        >
          <X className="w-4 h-4" />
          <span>Cancel</span>
        </button>
      </div>

      <div className="editorial-card p-5 space-y-5">
        <div className="flex flex-col sm:flex-row items-center gap-5 editorial-surface p-4">
          <div className="relative w-36 aspect-[4/5] shrink-0 rounded-xl bg-white dark:bg-[#0E0E0F] border border-[#E7E5E1] dark:border-[#2A2A2E] overflow-hidden p-2 flex items-center justify-center">
            <img
              src={current.imageDataUrl}
              alt={draft.name || 'Captured garment'}
              className="w-full h-full object-contain rounded-lg"
            />
            {isAnalyzing && (
              <div className="absolute inset-0 animate-editorial-shimmer flex items-center justify-center">
                <span className="px-2.5 py-1 rounded-lg bg-[#111111] text-white text-xs font-medium">
                  Analyzing...
                </span>
              </div>
            )}
          </div>

          <div className="flex-1 w-full space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF]">
                {isAnalyzing
                  ? 'Identifying garment category, fabric, and palette...'
                  : current.status === 'error'
                    ? current.error || 'Auto-tagging unavailable. Select tags below.'
                    : 'Review the detected attributes and adjust if needed.'}
              </p>
              {current.status === 'error' && (
                <button
                  type="button"
                  onClick={handleRetryVision}
                  className="min-h-[34px] px-3 rounded-lg border border-[#E7E5E1] dark:border-[#2A2A2E] text-xs font-medium inline-flex items-center gap-1 shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  Retry
                </button>
              )}
            </div>

            <div>
              <label className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF]">
                Item name
              </label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                className="mt-1 w-full min-h-[42px] px-3.5 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-white dark:bg-[#0E0E0F] text-sm font-medium"
              />
            </div>
          </div>
        </div>

        {/* Category */}
        <div>
          <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-1.5">
            Category
          </p>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_OPTIONS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    category: c.id,
                    subcategory: SUBCATEGORY_CHIPS[c.id][0],
                  }))
                }
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium border ${
                  draft.category === c.id
                    ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F]'
                    : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Type */}
        <div>
          <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-1.5">
            Type
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SUBCATEGORY_CHIPS[draft.category].map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setDraft((d) => ({ ...d, subcategory: sub }))}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border capitalize ${
                  draft.subcategory === sub
                    ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F4F2] dark:text-[#111111]'
                    : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>

        {/* Color */}
        <div>
          <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-1.5">
            Primary color
          </p>
          <div className="flex flex-wrap gap-1.5">
            {COLOR_SWATCHES.map((sw) => (
              <button
                key={sw.name}
                type="button"
                onClick={() => setDraft((d) => ({ ...d, primaryColor: sw.name }))}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 ${
                  draft.primaryColor.toLowerCase() === sw.name.toLowerCase()
                    ? 'border-[#1F3D36] bg-[#1F3D36]/10 dark:border-[#4E8C7D]'
                    : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full border border-[#E7E5E1]"
                  style={{ backgroundColor: sw.hex }}
                />
                <span>{sw.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Pattern & Material */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-1.5">
              Pattern
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PATTERN_OPTIONS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, pattern: p }))}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-medium border capitalize ${
                    draft.pattern === p
                      ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F4F2] dark:text-[#111111]'
                      : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-1.5">
              Material
            </p>
            <div className="flex flex-wrap gap-1.5">
              {MATERIAL_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, material: m }))}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-medium border capitalize ${
                    draft.material === m
                      ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F4F2] dark:text-[#111111]'
                      : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Formality & Warmth */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-1.5">
              Formality ({draft.formality}/5)
            </p>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, formality: n }))}
                  className={`flex-1 min-h-[38px] rounded-xl text-xs font-medium border ${
                    draft.formality === n
                      ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F]'
                      : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-1.5">
              Warmth ({draft.warmth}/5)
            </p>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, warmth: n }))}
                  className={`flex-1 min-h-[38px] rounded-xl text-xs font-medium border ${
                    draft.warmth === n
                      ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F]'
                      : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {SEASON_OPTIONS.map((s) => {
              const active = draft.seasons.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSeason(s.id)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border ${
                    active
                      ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F4F2] dark:text-[#111111]'
                      : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setDraft((d) => ({ ...d, waterproof: !d.waterproof }))}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium border ${
              draft.waterproof
                ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F]'
                : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
            }`}
          >
            {draft.waterproof ? 'Waterproof' : 'Not waterproof'}
          </button>
        </div>

        <button
          type="button"
          onClick={handleSaveCurrent}
          disabled={isAnalyzing}
          className="w-full min-h-[48px] rounded-xl bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-55"
        >
          <Check className="w-4 h-4" />
          <span>
            {index + 1 < queue.length
              ? `Save & next (${queue.length - index - 1} remaining)`
              : 'Save to closet'}
          </span>
        </button>
      </div>
    </div>
  );
};
