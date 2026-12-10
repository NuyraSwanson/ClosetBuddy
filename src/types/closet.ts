export type ClothingCategory =
  | 'top'
  | 'bottom'
  | 'dress'
  | 'outerwear'
  | 'shoes'
  | 'accessory';

export type Season = 'spring' | 'summer' | 'fall' | 'winter';

export type OccasionId =
  | 'casual'
  | 'work'
  | 'formal'
  | 'date'
  | 'workout'
  | 'travel'
  | 'party';

export type BodyType = 'slim' | 'average' | 'curvy' | 'plus';
export type FrameType = 'masculine' | 'feminine' | 'neutral';
export type HairStyle = 'short' | 'bob' | 'long' | 'curly' | 'buzz' | 'updo';
export type HairColorId =
  | 'black'
  | 'dark-brown'
  | 'chestnut'
  | 'blonde'
  | 'auburn'
  | 'silver';

export interface ModelConfig {
  monkSkinTone: number; // 1 to 10 (Monk Skin Tone scale)
  bodyType: BodyType;
  frame: FrameType;
  heightCm: number; // 150 to 200
  hairStyle: HairStyle;
  hairColor: HairColorId;
  configured: boolean;
}

export interface ClothingItem {
  id: string;
  name: string;
  category: ClothingCategory;
  subcategory: string;
  primaryColor: string;
  secondaryColors: string[];
  pattern: string;
  material: string;
  formality: number; // 1-5
  warmth: number; // 1-5
  seasons: Season[];
  waterproof: boolean;
  needsWashing: boolean;
  /** Uploaded/captured data URL or local studio asset path */
  imageDataUrl?: string;
  /** SHA-256 hash of photo for AI caching */
  imageHash?: string;
  createdAt: number;
  lastWornAt?: number;
  wearCount: number;
}

export interface OutfitSuggestion {
  id: string;
  name: string;
  itemIds: string[];
  reasoning: string;
  weatherNote: string;
  occasion: OccasionId;
  createdAt: number;
  feedback?: 'up' | 'down';
}

export interface WornLogEntry {
  date: string; // YYYY-MM-DD
  outfitId: string;
  outfitName: string;
  occasion: OccasionId;
  itemIds: string[];
  feedback?: 'up' | 'down';
  loggedAt: number;
}

export interface UserProfile {
  id: 'default';
  displayName: string;
  styleVibes: string[];
  enabledCategories: ClothingCategory[];
  preferredSubcategories: string[];
  lovedColors: string[];
  avoidedColors: string[];
  locationName: string;
  latitude?: number;
  longitude?: number;
  tempUnit: 'C' | 'F';
  themePreference: 'system' | 'light' | 'dark';
  model: ModelConfig;
}

export interface WeatherForecast {
  locationName: string;
  tempC: number;
  feelsLikeC: number;
  precipProb: number;
  rainMm: number;
  windKph: number;
  weatherCode: number;
  condition: 'sunny' | 'cloudy' | 'rainy' | 'cold' | 'windy' | 'stormy';
  summary: string;
  fetchedAt: number;
}

export interface GeminiAnalyzedTags {
  category: ClothingCategory;
  subcategory: string;
  primaryColor: string;
  secondaryColors: string[];
  pattern: string;
  material: string;
  formality: number;
  warmth: number;
  seasons: Season[];
  waterproof: boolean;
  name: string;
}

export const MONK_SKIN_TONES: Array<{
  id: number;
  label: string;
  hex: string;
}> = [
  { id: 1, label: 'MST 1', hex: '#F6EDE4' },
  { id: 2, label: 'MST 2', hex: '#F3E7DB' },
  { id: 3, label: 'MST 3', hex: '#F7EAD0' },
  { id: 4, label: 'MST 4', hex: '#EADABA' },
  { id: 5, label: 'MST 5', hex: '#D7BD96' },
  { id: 6, label: 'MST 6', hex: '#A07E56' },
  { id: 7, label: 'MST 7', hex: '#825C43' },
  { id: 8, label: 'MST 8', hex: '#604134' },
  { id: 9, label: 'MST 9', hex: '#3A312A' },
  { id: 10, label: 'MST 10', hex: '#292420' },
];

export const BODY_TYPES: Array<{
  id: BodyType;
  label: string;
  description: string;
}> = [
  { id: 'slim', label: 'Slim', description: 'Narrower frame & drape' },
  { id: 'average', label: 'Average', description: 'Balanced proportions' },
  { id: 'curvy', label: 'Curvy', description: 'Defined waist & hip' },
  { id: 'plus', label: 'Plus size', description: 'Fuller silhouette' },
];

export const FRAME_OPTIONS: Array<{ id: FrameType; label: string }> = [
  { id: 'masculine', label: 'Masculine' },
  { id: 'feminine', label: 'Feminine' },
  { id: 'neutral', label: 'Neutral' },
];

export const HAIR_STYLES: Array<{ id: HairStyle; label: string }> = [
  { id: 'short', label: 'Short crop' },
  { id: 'bob', label: 'Wavy bob' },
  { id: 'long', label: 'Long' },
  { id: 'curly', label: 'Curly' },
  { id: 'updo', label: 'Updo' },
  { id: 'buzz', label: 'Buzz' },
];

export const HAIR_COLORS: Array<{
  id: HairColorId;
  label: string;
  hex: string;
}> = [
  { id: 'black', label: 'Black', hex: '#1B1B1D' },
  { id: 'dark-brown', label: 'Espresso', hex: '#3B2820' },
  { id: 'chestnut', label: 'Chestnut', hex: '#6F4833' },
  { id: 'blonde', label: 'Blonde', hex: '#D9BC82' },
  { id: 'auburn', label: 'Auburn', hex: '#8A3E2A' },
  { id: 'silver', label: 'Silver', hex: '#B8BBC2' },
];

export const OCCASIONS: {
  id: OccasionId;
  label: string;
  minFormality: number;
  maxFormality: number;
}[] = [
  { id: 'casual', label: 'Casual', minFormality: 1, maxFormality: 3 },
  { id: 'work', label: 'Work', minFormality: 2, maxFormality: 4 },
  { id: 'formal', label: 'Formal', minFormality: 4, maxFormality: 5 },
  { id: 'date', label: 'Date night', minFormality: 2, maxFormality: 5 },
  { id: 'workout', label: 'Workout', minFormality: 1, maxFormality: 2 },
  { id: 'travel', label: 'Travel', minFormality: 1, maxFormality: 3 },
  { id: 'party', label: 'Party', minFormality: 2, maxFormality: 5 },
];

export const CATEGORY_OPTIONS: { id: ClothingCategory; label: string }[] = [
  { id: 'top', label: 'Tops' },
  { id: 'bottom', label: 'Bottoms' },
  { id: 'dress', label: 'Dresses' },
  { id: 'outerwear', label: 'Outerwear' },
  { id: 'shoes', label: 'Shoes' },
  { id: 'accessory', label: 'Accessories' },
];

export const COLOR_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Cream', hex: '#F3EFE6' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Black', hex: '#18181A' },
  { name: 'Charcoal', hex: '#44464B' },
  { name: 'Navy', hex: '#23354F' },
  { name: 'Indigo', hex: '#2C3D5E' },
  { name: 'Olive', hex: '#4B553A' },
  { name: 'Sage', hex: '#8FA394' },
  { name: 'Camel', hex: '#B99268' },
  { name: 'Sand', hex: '#D8C7AF' },
  { name: 'Burgundy', hex: '#6D2C3A' },
  { name: 'Terracotta', hex: '#B45B43' },
];

export const PATTERN_OPTIONS = [
  'solid',
  'striped',
  'plaid',
  'herringbone',
  'ribbed',
  'selvedge',
  'floral',
  'check',
];

export const MATERIAL_OPTIONS = [
  'cotton',
  'wool',
  'denim',
  'linen',
  'cashmere',
  'leather',
  'gabardine',
  'nylon',
  'silk',
  'canvas',
];

export const SEASON_OPTIONS: { id: Season; label: string }[] = [
  { id: 'spring', label: 'Spring' },
  { id: 'summer', label: 'Summer' },
  { id: 'fall', label: 'Fall' },
  { id: 'winter', label: 'Winter' },
];
