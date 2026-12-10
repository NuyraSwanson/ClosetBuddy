import {
  getCachedModelRender,
  getCachedTagsByHash,
  setCachedModelRender,
  setCachedTagsByHash,
} from '../db/closetDb';
import type {
  ClothingItem,
  GeminiAnalyzedTags,
  ModelConfig,
  OccasionId,
  UserProfile,
  WeatherForecast,
} from '../types/closet';
import { OCCASIONS } from '../types/closet';

export async function hashImageDataUrl(dataUrl: string): Promise<string> {
  const bytes = new TextEncoder().encode(dataUrl);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function compressImageDataUrl(
  sourceDataUrl: string,
  maxDim = 900,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(sourceDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(sourceDataUrl);
    img.src = sourceDataUrl;
  });
}

export async function analyzeClothingImage(dataUrl: string): Promise<{
  tags: GeminiAnalyzedTags;
  imageHash: string;
  fromCache: boolean;
}> {
  const imageHash = await hashImageDataUrl(dataUrl);
  const cached = await getCachedTagsByHash(imageHash);
  if (cached) {
    return { tags: cached, imageHash, fromCache: true };
  }

  const mimeMatch = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
  const mimeType = mimeMatch?.[1] || 'image/jpeg';

  const res = await fetch('/api/analyze-item', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: dataUrl,
      mimeType,
    }),
  });

  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.error || 'Could not tag photo right now.');
  }

  const tags = payload.tags as GeminiAnalyzedTags;
  await setCachedTagsByHash(imageHash, tags);

  return { tags, imageHash, fromCache: false };
}

export async function requestOutfitPlan(params: {
  candidates: ClothingItem[];
  weather: WeatherForecast | null;
  occasionId: OccasionId;
  dateTimeLabel: string;
  styleProfile: UserProfile;
  recentItemIds: string[];
  likedItemIds: string[];
  dislikedItemIds: string[];
}): Promise<
  Array<{
    name: string;
    itemIds: string[];
    reasoning: string;
    weatherNote: string;
  }>
> {
  const occ = OCCASIONS.find((o) => o.id === params.occasionId) || OCCASIONS[0];

  const compactCandidates = params.candidates.map((c) => ({
    id: c.id,
    name: c.name,
    category: c.category,
    subcategory: c.subcategory,
    primaryColor: c.primaryColor,
    secondaryColors: c.secondaryColors,
    pattern: c.pattern,
    material: c.material,
    formality: c.formality,
    warmth: c.warmth,
    seasons: c.seasons,
    waterproof: c.waterproof,
    wearCount: c.wearCount,
  }));

  const res = await fetch('/api/plan-outfits', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      candidates: compactCandidates,
      weather: params.weather,
      occasion: { id: occ.id, label: occ.label },
      dateTimeLabel: params.dateTimeLabel,
      styleProfile: params.styleProfile,
      recentItemIds: params.recentItemIds,
      likedItemIds: params.likedItemIds,
      dislikedItemIds: params.dislikedItemIds,
    }),
  });

  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.error || 'Unable to generate outfits right now.');
  }

  return payload.outfits;
}

export function buildModelRenderCacheKey(
  itemIds: string[],
  model: ModelConfig
): string {
  const sortedIds = [...itemIds].sort().join(',');
  return `${sortedIds}::${model.monkSkinTone}-${model.bodyType}-${model.frame}-${model.heightCm}-${model.hairStyle}-${model.hairColor}`;
}

export async function requestOutfitModelRender(params: {
  items: ClothingItem[];
  model: ModelConfig;
}): Promise<{ imageDataUrl: string | null; fromCache: boolean; notice?: string }> {
  const cacheKey = buildModelRenderCacheKey(
    params.items.map((i) => i.id),
    params.model
  );
  const cached = await getCachedModelRender(cacheKey);
  if (cached) {
    return { imageDataUrl: cached, fromCache: true };
  }

  const res = await fetch('/api/generate-outfit-model', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: params.model,
      items: params.items.map((i) => ({
        id: i.id,
        name: i.name,
        category: i.category,
        primaryColor: i.primaryColor,
        pattern: i.pattern,
        material: i.material,
        imageDataUrl: i.imageDataUrl,
      })),
    }),
  });

  const payload = await res.json();
  if (payload?.fallback || !res.ok || !payload?.imageDataUrl) {
    return {
      imageDataUrl: null,
      fromCache: false,
      notice:
        payload?.notice ||
        payload?.error ||
        'Studio AI preview unavailable; displaying Instant Preview.',
    };
  }

  await setCachedModelRender(cacheKey, payload.imageDataUrl);
  return { imageDataUrl: payload.imageDataUrl, fromCache: false };
}
