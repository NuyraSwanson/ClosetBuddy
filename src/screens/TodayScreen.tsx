import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion, type PanInfo } from 'motion/react';
import {
  Check,
  ChevronRight,
  SlidersHorizontal,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { ClothingPhotoTile } from '../components/ClothingPhotoTile';
import { OutfitModelViewer } from '../components/ModelViewer';
import { WeatherWidget } from '../components/WeatherWidget';
import { requestOutfitPlan } from '../services/geminiClient';
import { filterAndRankCandidates } from '../services/outfitRules';
import {
  OCCASIONS,
  type ClothingItem,
  type OccasionId,
  type OutfitSuggestion,
  type UserProfile,
  type WeatherForecast,
  type WornLogEntry,
} from '../types/closet';

interface TodayScreenProps {
  items: ClothingItem[];
  profile: UserProfile;
  history: WornLogEntry[];
  weather: WeatherForecast | null;
  weatherLoading: boolean;
  weatherError: string | null;
  onRefreshWeather: (targetIso?: string) => void;
  onSelectLocation: (loc: {
    locationName: string;
    latitude: number;
    longitude: number;
  }) => void;
  onUseGPS: () => void;
  onWearOutfit: (outfit: OutfitSuggestion) => void;
  onFeedbackOutfit: (outfitId: string, feedback: 'up' | 'down') => void;
  onGoToAdd: () => void;
  onOpenModelSetup: () => void;
}

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatTodayDate(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export const TodayScreen: React.FC<TodayScreenProps> = ({
  items,
  profile,
  history,
  weather,
  weatherLoading,
  weatherError,
  onRefreshWeather,
  onSelectLocation,
  onUseGPS,
  onWearOutfit,
  onFeedbackOutfit,
  onGoToAdd,
  onOpenModelSetup,
}) => {
  const [selectedOccasion, setSelectedOccasion] = useState<OccasionId>('casual');
  const [dateTimePreset, setDateTimePreset] = useState<
    'now' | 'tonight' | 'tomorrow' | 'custom'
  >('now');
  const [customDateTime, setCustomDateTime] = useState(() => {
    const d = new Date();
    d.setMinutes(0, 0, 0);
    return d.toISOString().slice(0, 16);
  });

  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [appliedRules, setAppliedRules] = useState<string[]>([]);
  const [deck, setDeck] = useState<OutfitSuggestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [wornBanner, setWornBanner] = useState<OutfitSuggestion | null>(null);
  const [swapSlotItem, setSwapSlotItem] = useState<ClothingItem | null>(null);

  const shouldReduceMotion = useReducedMotion();
  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const cleanItemsCount = useMemo(
    () => items.filter((i) => !i.needsWashing).length,
    [items]
  );

  const getTargetIso = (): string | undefined => {
    const now = new Date();
    if (dateTimePreset === 'now') return undefined;
    if (dateTimePreset === 'tonight') {
      const tonight = new Date(now);
      tonight.setHours(19, 30, 0, 0);
      return tonight.toISOString();
    }
    if (dateTimePreset === 'tomorrow') {
      const tmrw = new Date(now.getTime() + 86_400_000);
      tmrw.setHours(9, 0, 0, 0);
      return tmrw.toISOString();
    }
    return customDateTime ? new Date(customDateTime).toISOString() : undefined;
  };

  const getDateTimeLabel = () => {
    if (dateTimePreset === 'now') return 'Now';
    if (dateTimePreset === 'tonight') return 'Tonight';
    if (dateTimePreset === 'tomorrow') return 'Tomorrow morning';
    return customDateTime ? new Date(customDateTime).toLocaleString() : 'Today';
  };

  const handlePlanOutfits = async () => {
    if (cleanItemsCount === 0) {
      setPlanError('No clean garments available. Add items or update laundry status.');
      return;
    }

    setPlanning(true);
    setPlanError(null);
    setWornBanner(null);

    try {
      const targetIso = getTargetIso();
      if (targetIso) {
        onRefreshWeather(targetIso);
      }

      const ranked = filterAndRankCandidates(
        items,
        selectedOccasion,
        weather,
        profile,
        history
      );
      setAppliedRules(ranked.rulesApplied);

      const generated = await requestOutfitPlan({
        candidates: ranked.items,
        weather,
        occasionId: selectedOccasion,
        dateTimeLabel: getDateTimeLabel(),
        styleProfile: profile,
        recentItemIds: ranked.recentItemIds,
        likedItemIds: ranked.likedItemIds,
        dislikedItemIds: ranked.dislikedItemIds,
      });

      const formatted: OutfitSuggestion[] = generated.map((g, i) => ({
        id: `outfit-${Date.now()}-${i}`,
        name: g.name,
        itemIds: g.itemIds,
        reasoning: g.reasoning,
        weatherNote: g.weatherNote,
        occasion: selectedOccasion,
        createdAt: Date.now(),
      }));

      setDeck(formatted);
      setCurrentIdx(0);
    } catch (err: unknown) {
      setPlanError(
        err instanceof Error ? err.message : 'Unable to plan outfits right now.'
      );
    } finally {
      setPlanning(false);
    }
  };

  const activeOutfit = deck[currentIdx] || null;

  const activeOutfitItems = useMemo(() => {
    if (!activeOutfit) return [];
    return activeOutfit.itemIds
      .map((id) => itemMap.get(id))
      .filter((i): i is ClothingItem => Boolean(i));
  }, [activeOutfit, itemMap]);

  const handleNext = () => {
    if (deck.length === 0) return;
    setCurrentIdx((idx) => (idx + 1) % deck.length);
  };

  const handleAcceptWear = (outfit: OutfitSuggestion) => {
    onWearOutfit(outfit);
    setWornBanner(outfit);
  };

  const handleSwipeEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x < -80) {
      handleNext();
    } else if (info.offset.x > 80 && deck.length > 1) {
      setCurrentIdx((idx) => (idx - 1 + deck.length) % deck.length);
    }
  };

  const handleSwapItem = (oldItemId: string, newItem: ClothingItem) => {
    setDeck((prev) =>
      prev.map((o) =>
        o.id === activeOutfit?.id
          ? {
              ...o,
              itemIds: o.itemIds.map((id) => (id === oldItemId ? newItem.id : id)),
            }
          : o
      )
    );
    setSwapSlotItem(null);
  };

  const handleLocalFeedback = (outfit: OutfitSuggestion, fb: 'up' | 'down') => {
    setDeck((prev) =>
      prev.map((o) => (o.id === outfit.id ? { ...o, feedback: fb } : o))
    );
    onFeedbackOutfit(outfit.id, fb);
  };

  return (
    <div className="space-y-6">
      {/* Editorial Top Header + Weather Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF]">
              {formatTodayDate()}
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight">
              {getGreeting()}, {profile.displayName}
            </h1>
            <p className="text-sm text-[#6B6B6B] dark:text-[#9CA3AF]">
              Plan today’s outfit based on schedule and weather.
            </p>
          </div>

          <WeatherWidget
            weather={weather}
            tempUnit={profile.tempUnit}
            loading={weatherLoading}
            error={weatherError}
            onRefreshLocation={() => onRefreshWeather(getTargetIso())}
            onSelectLocation={onSelectLocation}
            onUseGPS={onUseGPS}
          />

          {/* Subtle Model Onboarding Prompt if not yet personalized */}
          {!profile.model.configured && (
            <div className="editorial-card p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Set up Your Model</p>
                <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF]">
                  Customize skin tone, body type, and proportions for outfit previews.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenModelSetup}
                className="min-h-[38px] px-3.5 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] text-xs font-medium inline-flex items-center gap-1.5 shrink-0 hover:bg-[#F6F5F3] dark:hover:bg-[#232327]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Customize</span>
              </button>
            </div>
          )}

          {/* Occasion & Time Selector */}
          <div className="editorial-card p-5 space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF]">
                  Occasion
                </span>
                <span className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] tabular-nums">
                  {cleanItemsCount} clean items
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {OCCASIONS.map((occ) => {
                  const active = occ.id === selectedOccasion;
                  return (
                    <button
                      key={occ.id}
                      type="button"
                      onClick={() => setSelectedOccasion(occ.id)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F] dark:border-[#4E8C7D]'
                          : 'bg-white dark:bg-[#18181A] border-[#E7E5E1] dark:border-[#2A2A2E] text-[#111111] dark:text-[#F4F4F2] hover:bg-[#F6F5F3] dark:hover:bg-[#232327]'
                      }`}
                    >
                      {occ.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-[#E7E5E1] dark:border-[#2A2A2E]">
              <span className="block text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF]">
                Time
              </span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'now', label: 'Now' },
                    { id: 'tonight', label: 'Tonight' },
                    { id: 'tomorrow', label: 'Tomorrow AM' },
                    { id: 'custom', label: 'Pick date' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDateTimePreset(preset.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                      dateTimePreset === preset.id
                        ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F4F2] dark:text-[#111111] dark:border-[#F4F4F2]'
                        : 'border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B] dark:text-[#9CA3AF]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              {dateTimePreset === 'custom' && (
                <input
                  type="datetime-local"
                  value={customDateTime}
                  onChange={(e) => setCustomDateTime(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-[#F6F5F3] dark:bg-[#0E0E0F] text-sm"
                />
              )}
            </div>

            {items.length === 0 ? (
              <button
                type="button"
                onClick={onGoToAdd}
                className="w-full min-h-[48px] rounded-xl bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] text-sm font-medium hover:opacity-95 transition-opacity"
              >
                Add items to your closet
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePlanOutfits}
                disabled={planning}
                className="w-full min-h-[48px] rounded-xl bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] text-sm font-medium hover:opacity-95 transition-opacity disabled:opacity-60"
              >
                {planning ? 'Curating outfits...' : 'Plan my outfit'}
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Outfit Carousel Results */}
        <div className="lg:col-span-7">
          {planning ? (
            <div className="editorial-card p-6 space-y-4">
              <div className="h-[380px] rounded-2xl animate-editorial-shimmer" />
              <div className="space-y-2">
                <div className="h-6 w-48 rounded-lg animate-editorial-shimmer" />
                <div className="h-4 w-72 rounded-lg animate-editorial-shimmer" />
              </div>
            </div>
          ) : planError ? (
            <div className="editorial-card p-8 text-center space-y-3">
              <h2 className="font-editorial text-xl font-medium">
                Unable to plan outfits
              </h2>
              <p className="text-sm text-[#6B6B6B] dark:text-[#9CA3AF] max-w-sm mx-auto">
                {planError}
              </p>
              <button
                type="button"
                onClick={handlePlanOutfits}
                className="min-h-[42px] px-5 rounded-xl bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] text-sm font-medium"
              >
                Try again
              </button>
            </div>
          ) : wornBanner ? (
            <div className="editorial-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-[#1F3D36] dark:text-[#4E8C7D]">
                    Saved to history
                  </p>
                  <h2 className="font-editorial text-2xl font-medium mt-0.5">
                    {wornBanner.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handlePlanOutfits}
                  className="min-h-[40px] px-4 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] text-xs font-medium"
                >
                  Plan another
                </button>
              </div>
              <OutfitModelViewer
                items={wornBanner.itemIds
                  .map((id) => itemMap.get(id))
                  .filter((i): i is ClothingItem => Boolean(i))}
                model={profile.model}
                compact
                interactiveFit={false}
              />
            </div>
          ) : activeOutfit ? (
            <div className="space-y-3">
              {/* Carousel Header & Dots */}
              <div className="flex items-center justify-between gap-3 px-1">
                <span className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF]">
                  Option {currentIdx + 1} of {deck.length}
                  {appliedRules.length > 0 && ` · ${appliedRules.join(' · ')}`}
                </span>
                <div className="flex items-center gap-1.5">
                  {deck.map((o, i) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setCurrentIdx(i)}
                      aria-label={`View outfit ${i + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        i === currentIdx
                          ? 'w-5 bg-[#1F3D36] dark:bg-[#4E8C7D]'
                          : 'w-2 bg-[#E7E5E1] dark:bg-[#2A2A2E]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Swipeable Outfit Card */}
              <motion.div
                key={activeOutfit.id}
                drag={shouldReduceMotion ? false : 'x'}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.25}
                onDragEnd={handleSwipeEnd}
                style={{ touchAction: 'pan-y' }}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="editorial-card p-5 space-y-5"
              >
                <div>
                  <h2 className="font-editorial text-2xl font-medium">
                    {activeOutfit.name}
                  </h2>
                  <p className="text-sm text-[#111111] dark:text-[#F4F4F2] mt-1 leading-snug">
                    {activeOutfit.reasoning}
                  </p>
                  <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] mt-1">
                    {activeOutfit.weatherNote}
                  </p>
                </div>

                {/* Model + Flat Lay Viewer */}
                <OutfitModelViewer
                  items={activeOutfitItems}
                  model={profile.model}
                  onSwapItem={(item) => setSwapSlotItem(item)}
                  interactiveFit
                />

                {/* Actions: Thumbs, Next, Wear this */}
                <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#E7E5E1] dark:border-[#2A2A2E]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleLocalFeedback(activeOutfit, 'up')}
                      aria-label="Thumbs up"
                      className={`min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center transition-colors ${
                        activeOutfit.feedback === 'up'
                          ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F]'
                          : 'border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B]'
                      }`}
                    >
                      <ThumbsUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLocalFeedback(activeOutfit, 'down')}
                      aria-label="Thumbs down"
                      className={`min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center transition-colors ${
                        activeOutfit.feedback === 'down'
                          ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F4F2] dark:text-[#111111]'
                          : 'border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B]'
                      }`}
                    >
                      <ThumbsDown className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleNext}
                      className="min-h-[44px] px-4 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] text-sm font-medium inline-flex items-center gap-1 hover:bg-[#F6F5F3] dark:hover:bg-[#232327]"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAcceptWear(activeOutfit)}
                      className="min-h-[44px] px-5 rounded-xl bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-95"
                    >
                      <Check className="w-4 h-4" />
                      <span>Wear this</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          ) : (
            /* Clean Editorial Standby Preview */
            <div className="editorial-card p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-xl font-medium">
                    Ready to style
                  </h2>
                  <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] mt-0.5">
                    Select an occasion and tap “Plan my outfit” for three tailored combinations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenModelSetup}
                  className="min-h-[36px] px-3 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] text-xs font-medium shrink-0"
                >
                  Edit model
                </button>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {items.slice(0, 3).map((item) => (
                  <div key={item.id} className="space-y-1.5">
                    <ClothingPhotoTile item={item} />
                    <p className="text-xs font-medium truncate">{item.name}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Swap Item Sheet */}
      {swapSlotItem && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="editorial-card w-full sm:max-w-md rounded-b-none sm:rounded-b-2xl p-6 space-y-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-editorial text-xl font-medium capitalize">
                  Swap {swapSlotItem.category}
                </h3>
                <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF]">
                  Replacing {swapSlotItem.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwapSlotItem(null)}
                aria-label="Close swap picker"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 overflow-y-auto pr-1">
              {items
                .filter(
                  (i) =>
                    i.category === swapSlotItem.category &&
                    i.id !== swapSlotItem.id &&
                    !i.needsWashing
                )
                .map((candidate) => (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => handleSwapItem(swapSlotItem.id, candidate)}
                    className="text-left group space-y-1.5"
                  >
                    <ClothingPhotoTile item={candidate} />
                    <p className="text-xs font-medium truncate">
                      {candidate.name}
                    </p>
                    <p className="text-[11px] text-[#6B6B6B] dark:text-[#9CA3AF] truncate">
                      {candidate.primaryColor} · {candidate.material}
                    </p>
                  </button>
                ))}
              {items.filter(
                (i) =>
                  i.category === swapSlotItem.category &&
                  i.id !== swapSlotItem.id &&
                  !i.needsWashing
              ).length === 0 && (
                <p className="col-span-2 text-center py-6 text-sm text-[#6B6B6B] dark:text-[#9CA3AF]">
                  No other clean {swapSlotItem.category} garments available.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
