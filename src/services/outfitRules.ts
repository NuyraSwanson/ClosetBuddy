import {
  OCCASIONS,
  type ClothingItem,
  type OccasionId,
  type UserProfile,
  type WeatherForecast,
  type WornLogEntry,
} from '../types/closet';

export interface CandidateScoreInfo {
  items: ClothingItem[];
  recentItemIds: string[];
  likedItemIds: string[];
  dislikedItemIds: string[];
  rulesApplied: string[];
}

export function filterAndRankCandidates(
  allItems: ClothingItem[],
  occasionId: OccasionId,
  weather: WeatherForecast | null,
  profile: UserProfile,
  history: WornLogEntry[]
): CandidateScoreInfo {
  const rulesApplied: string[] = [];
  const occ = OCCASIONS.find((o) => o.id === occasionId) || OCCASIONS[0];

  let pool = allItems.filter(
    (item) =>
      !item.needsWashing &&
      profile.enabledCategories.includes(item.category)
  );

  if (pool.length === 0) {
    pool = allItems.filter((item) => !item.needsWashing);
  }

  const recentItemIds = Array.from(
    new Set(history.slice(0, 3).flatMap((h) => h.itemIds))
  );
  const likedItemIds = Array.from(
    new Set(
      history.filter((h) => h.feedback === 'up').flatMap((h) => h.itemIds)
    )
  );
  const dislikedItemIds = Array.from(
    new Set(
      history.filter((h) => h.feedback === 'down').flatMap((h) => h.itemIds)
    )
  );

  const isRainy =
    weather &&
    (weather.condition === 'rainy' ||
      weather.condition === 'stormy' ||
      weather.precipProb >= 45 ||
      weather.rainMm >= 0.3);
  const isCold = weather && weather.tempC < 12;
  const isHot = weather && weather.tempC > 26;

  if (isRainy) {
    rulesApplied.push('Waterproof layer included');
  }
  if (isCold) {
    rulesApplied.push('Warm outerwear prioritized');
  }
  if (isHot) {
    rulesApplied.push('Breathable pieces prioritized');
  }

  const nonAvoided = pool.filter(
    (item) => !profile.avoidedColors.includes(item.primaryColor)
  );
  if (nonAvoided.length >= 4) {
    pool = nonAvoided;
  }

  const scored = pool.map((item) => {
    let score = 0;

    if (item.formality >= occ.minFormality && item.formality <= occ.maxFormality) {
      score += 5;
    } else {
      const dist = Math.min(
        Math.abs(item.formality - occ.minFormality),
        Math.abs(item.formality - occ.maxFormality)
      );
      score -= dist * 2;
    }

    if (isRainy) {
      if (item.waterproof) score += 8;
      if (item.category === 'outerwear' && item.waterproof) score += 6;
    }
    if (isCold) {
      if (item.warmth >= 3) score += 5;
      if (item.category === 'outerwear') score += 6;
      if (item.warmth === 1 && item.category !== 'top' && item.category !== 'accessory') {
        score -= 4;
      }
    }
    if (isHot) {
      if (item.warmth <= 2) score += 6;
      if (item.category === 'outerwear' && !isRainy) score -= 8;
      if (item.warmth >= 4) score -= 6;
    }

    if (profile.lovedColors.includes(item.primaryColor)) {
      score += 2;
    }

    if (recentItemIds.includes(item.id)) score -= 4;
    if (likedItemIds.includes(item.id)) score += 3;
    if (dislikedItemIds.includes(item.id)) score -= 3;

    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const selected = new Map<string, ClothingItem>();
  const categories = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory'] as const;

  for (const cat of categories) {
    const catItems = scored.filter((s) => s.item.category === cat).slice(0, 6);
    for (const entry of catItems) {
      selected.set(entry.item.id, entry.item);
    }
  }

  const finalList = Array.from(selected.values()).filter((item) => {
    if (isHot && !isRainy && item.category === 'outerwear' && item.warmth >= 3) {
      return false;
    }
    return true;
  });

  rulesApplied.push(`${occ.label} dress code`);

  return {
    items: finalList.length > 0 ? finalList : pool.slice(0, 18),
    recentItemIds,
    likedItemIds,
    dislikedItemIds,
    rulesApplied,
  };
}
