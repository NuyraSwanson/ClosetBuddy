import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Shirt,
  UserRound,
} from 'lucide-react';
import type {
  BodyType,
  ClothingCategory,
  ClothingItem,
  FrameType,
  ModelConfig,
} from '../types/closet';

/* -------------------------------------------------------------------------- */
/*  Photo-based model code (preserved per instructions; currently inactive)   */
/* -------------------------------------------------------------------------- */

export type ToneGroup = 'light' | 'medium' | 'deep';

export function getToneGroup(monkSkinTone: number): ToneGroup {
  if (monkSkinTone <= 3) return 'light';
  if (monkSkinTone <= 7) return 'medium';
  return 'deep';
}

export function getModelPhotoKey(
  model: Pick<ModelConfig, 'bodyType' | 'frame' | 'monkSkinTone'>
): string {
  return `${model.bodyType}-${model.frame}-${getToneGroup(model.monkSkinTone)}`;
}

const BUILTIN_MODEL_PHOTOS: Record<string, string> = {
  'average-feminine-medium': '/assets/aistudio/flux-art-1796895793333_e37bd54d.jpg',
};

const UPLOADED_PHOTOS_STORAGE_KEY = 'closetbuddy_model_photos_v1';
const MODEL_PHOTOS_EVENT = 'closetbuddy:model-photos-updated';
const staticProbeCache = new Map<string, string | null>();

export function loadUploadedModelPhotos(): Record<string, string> {
  try {
    const raw = localStorage.getItem(UPLOADED_PHOTOS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveUploadedModelPhoto(key: string, dataUrl: string): void {
  try {
    const current = loadUploadedModelPhotos();
    current[key] = dataUrl;
    localStorage.setItem(UPLOADED_PHOTOS_STORAGE_KEY, JSON.stringify(current));
    window.dispatchEvent(new Event(MODEL_PHOTOS_EVENT));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function removeUploadedModelPhoto(key: string): void {
  try {
    const current = loadUploadedModelPhotos();
    delete current[key];
    localStorage.setItem(UPLOADED_PHOTOS_STORAGE_KEY, JSON.stringify(current));
    window.dispatchEvent(new Event(MODEL_PHOTOS_EVENT));
  } catch {
    // Ignore storage errors
  }
}

async function probeStaticModelUrl(key: string): Promise<string | null> {
  if (staticProbeCache.has(key)) {
    return staticProbeCache.get(key) ?? null;
  }

  const candidates = [`/models/${key}.jpg`, `/${key}.jpg`];
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.startsWith('image/')) {
        staticProbeCache.set(key, url);
        return url;
      }
    } catch {
      // Ignore network errors during probe
    }
  }

  staticProbeCache.set(key, null);
  return null;
}

const BODY_ORDER: BodyType[] = ['slim', 'average', 'curvy', 'plus'];
const TONE_ORDER: ToneGroup[] = ['light', 'medium', 'deep'];

function scoreCandidateKey(
  candidateKey: string,
  targetBody: BodyType,
  targetFrame: FrameType,
  targetTone: ToneGroup
): number {
  const [cBody, cFrame, cTone] = candidateKey.split('-') as [
    BodyType,
    FrameType,
    ToneGroup,
  ];
  let score = 0;

  if (cTone === targetTone) {
    score += 40;
  } else if (
    Math.abs(TONE_ORDER.indexOf(cTone) - TONE_ORDER.indexOf(targetTone)) === 1
  ) {
    score += 12;
  }

  if (cFrame === targetFrame) {
    score += 30;
  } else if (cFrame === 'neutral' || targetFrame === 'neutral') {
    score += 10;
  }

  if (cBody === targetBody) {
    score += 20;
  } else if (
    Math.abs(BODY_ORDER.indexOf(cBody) - BODY_ORDER.indexOf(targetBody)) === 1
  ) {
    score += 8;
  }

  return score;
}

export function useResolvedModelPhoto(model: ModelConfig): {
  src: string | null;
  exactKey: string;
  matchedKey: string | null;
  isClosestMatch: boolean;
  hasCustomUpload: boolean;
} {
  const toneGroup = getToneGroup(model.monkSkinTone);
  const exactKey = `${model.bodyType}-${model.frame}-${toneGroup}`;
  const [uploadedMap, setUploadedMap] = useState<Record<string, string>>(() =>
    loadUploadedModelPhotos()
  );
  const [staticExactUrl, setStaticExactUrl] = useState<string | null>(() =>
    staticProbeCache.get(exactKey) ?? null
  );

  useEffect(() => {
    const syncUploads = () => setUploadedMap(loadUploadedModelPhotos());
    window.addEventListener(MODEL_PHOTOS_EVENT, syncUploads);
    window.addEventListener('storage', syncUploads);
    return () => {
      window.removeEventListener(MODEL_PHOTOS_EVENT, syncUploads);
      window.removeEventListener('storage', syncUploads);
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (uploadedMap[exactKey] || BUILTIN_MODEL_PHOTOS[exactKey]) {
      setStaticExactUrl(null);
      return;
    }
    probeStaticModelUrl(exactKey).then((found) => {
      if (active) setStaticExactUrl(found);
    });
    return () => {
      active = false;
    };
  }, [exactKey, uploadedMap]);

  return useMemo(() => {
    const allAvailable: Record<string, string> = {
      ...BUILTIN_MODEL_PHOTOS,
      ...uploadedMap,
    };
    if (staticExactUrl) {
      allAvailable[exactKey] = staticExactUrl;
    }

    if (allAvailable[exactKey]) {
      return {
        src: allAvailable[exactKey],
        exactKey,
        matchedKey: exactKey,
        isClosestMatch: false,
        hasCustomUpload: Boolean(uploadedMap[exactKey]),
      };
    }

    const keys = Object.keys(allAvailable);
    if (keys.length === 0) {
      return {
        src: null,
        exactKey,
        matchedKey: null,
        isClosestMatch: false,
        hasCustomUpload: false,
      };
    }

    let bestKey = keys[0];
    let bestScore = -1;
    for (const k of keys) {
      const s = scoreCandidateKey(k, model.bodyType, model.frame, toneGroup);
      if (s > bestScore) {
        bestScore = s;
        bestKey = k;
      }
    }

    return {
      src: allAvailable[bestKey],
      exactKey,
      matchedKey: bestKey,
      isClosestMatch: true,
      hasCustomUpload: false,
    };
  }, [exactKey, model.bodyType, model.frame, toneGroup, uploadedMap, staticExactUrl]);
}

export const ModelPhotoFrame: React.FC<{
  model: ModelConfig;
  className?: string;
  showClosestNote?: boolean;
}> = ({ model, className = '', showClosestNote = true }) => {
  const { src, exactKey, isClosestMatch } = useResolvedModelPhoto(model);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="relative w-full aspect-[3/4] rounded-2xl overflow-hidden bg-[#F6F5F3] dark:bg-[#18181A] border border-[#E7E5E1] dark:border-[#2A2A2E] shadow-[0_12px_32px_rgba(17,17,17,0.10)] flex items-center justify-center">
        {src && !imgFailed ? (
          <img
            src={src}
            alt={`Model preview (${exactKey})`}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top select-none"
            draggable={false}
          />
        ) : (
          <div className="p-6 text-center space-y-2 text-[#6B6B6B] dark:text-[#9CA3AF]">
            <UserRound className="w-9 h-9 mx-auto stroke-[1.5]" />
            <p className="text-sm font-medium text-[#111111] dark:text-[#F4F4F2]">
              Model photo unavailable
            </p>
            <p className="text-xs leading-relaxed">
              Upload <span className="font-medium">{exactKey}.jpg</span> to preview your figure.
            </p>
          </div>
        )}
      </div>
      {showClosestNote && isClosestMatch && src && !imgFailed && (
        <p className="mt-2 text-xs text-[#6B6B6B] dark:text-[#9CA3AF] text-center">
          Preview photo is the closest match.
        </p>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  SVG Fashion Mannequin Model (active implementation)                       */
/* -------------------------------------------------------------------------- */

export type MannequinBodyType =
  | 'slim'
  | 'athletic'
  | 'average'
  | 'curvy'
  | 'plus'
  | 'extra-plus';

export const MANNEQUIN_BODY_TYPES: Array<{
  id: MannequinBodyType;
  label: string;
  description: string;
}> = [
  { id: 'slim', label: 'Slim', description: 'Narrower frame & drape' },
  { id: 'athletic', label: 'Athletic', description: 'Broad shoulders & toned' },
  { id: 'average', label: 'Average', description: 'Balanced proportions' },
  { id: 'curvy', label: 'Curvy', description: 'Defined waist & fuller hip' },
  { id: 'plus', label: 'Plus size', description: 'Soft curve & fuller drape' },
  { id: 'extra-plus', label: 'Extra plus size', description: 'Generous fuller figure' },
];

// Official Monk Skin Tone Scale (1-10)
export const OFFICIAL_MONK_HEX: Record<number, string> = {
  1: '#f6ede4',
  2: '#f3e7db',
  3: '#f7ead0',
  4: '#eadaba',
  5: '#d7bd96',
  6: '#a07e56',
  7: '#825c43',
  8: '#604134',
  9: '#3a312a',
  10: '#292420',
};

const OFFICIAL_HAIR_HEX: Record<string, string> = {
  black: '#1b1b1d',
  'dark-brown': '#3b2820',
  chestnut: '#6f4833',
  blonde: '#d9bc82',
  auburn: '#8a3e2a',
  silver: '#b8bbc2',
};

function darkenHexByPercent(hex: string, fraction: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const mult = 1 - fraction;
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 0xff) * mult)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 0xff) * mult)));
  const b = Math.min(255, Math.max(0, Math.round((num & 0xff) * mult)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

const BASE_FIGURE_HEIGHT = 345; // In 300x400 viewBox: head top 26 to soles 371

interface MannequinMetrics {
  bodyType: MannequinBodyType;
  shoulderRatio: number;
  waistRatio: number;
  hipRatio: number;
  sh: number;
  ch: number;
  wa: number;
  belly: number;
  hi: number;
  neckW: number;
  armW: number;
  wristW: number;
  thighOuter: number;
  kneeHalf: number;
  calfOuter: number;
  ankleHalf: number;
  footCenter: number;
  crotchHalfGap: number;
  chestContour: number;
  heightScale: number;
  muscularity: number;
}

function normalizeBodyType(bt: string): MannequinBodyType {
  if (
    bt === 'slim' ||
    bt === 'athletic' ||
    bt === 'average' ||
    bt === 'curvy' ||
    bt === 'plus' ||
    bt === 'extra-plus'
  ) {
    return bt;
  }
  return 'average';
}

export function computeMannequinMetrics(
  rawBodyType: string,
  frame: FrameType,
  heightCm: number
): MannequinMetrics {
  const bodyType = normalizeBodyType(rawBodyType);

  // Widths as exact percentages of total figure height (H = 345)
  const presets: Record<
    MannequinBodyType,
    {
      shoulderPct: number;
      waistPct: number;
      hipPct: number;
      bellyFactor: number;
      neckPct: number;
      armPct: number;
      wristPct: number;
      thighFactor: number;
      kneePct: number;
      calfPct: number;
      anklePct: number;
      muscularity: number;
      crotchGap: number;
    }
  > = {
    slim: {
      shoulderPct: 0.21,
      waistPct: 0.14,
      hipPct: 0.19,
      bellyFactor: 0.55,
      neckPct: 0.056,
      armPct: 0.032,
      wristPct: 0.020,
      thighFactor: 0.72,
      kneePct: 0.038,
      calfPct: 0.044,
      anklePct: 0.024,
      muscularity: 0.1,
      crotchGap: 3.2,
    },
    athletic: {
      shoulderPct: 0.24,
      waistPct: 0.16,
      hipPct: 0.20,
      bellyFactor: 0.50,
      neckPct: 0.068,
      armPct: 0.045,
      wristPct: 0.024,
      thighFactor: 0.88,
      kneePct: 0.045,
      calfPct: 0.055,
      anklePct: 0.027,
      muscularity: 1.0,
      crotchGap: 2.6,
    },
    average: {
      shoulderPct: 0.22,
      waistPct: 0.18,
      hipPct: 0.22,
      bellyFactor: 0.65,
      neckPct: 0.062,
      armPct: 0.038,
      wristPct: 0.022,
      thighFactor: 0.80,
      kneePct: 0.043,
      calfPct: 0.050,
      anklePct: 0.026,
      muscularity: 0.2,
      crotchGap: 2.4,
    },
    curvy: {
      shoulderPct: 0.22,
      waistPct: 0.15,
      hipPct: 0.26,
      bellyFactor: 0.76,
      neckPct: 0.060,
      armPct: 0.039,
      wristPct: 0.022,
      thighFactor: 0.96,
      kneePct: 0.046,
      calfPct: 0.056,
      anklePct: 0.026,
      muscularity: 0.15,
      crotchGap: 1.8,
    },
    plus: {
      shoulderPct: 0.24,
      waistPct: 0.24,
      hipPct: 0.28,
      bellyFactor: 1.05,
      neckPct: 0.076,
      armPct: 0.054,
      wristPct: 0.027,
      thighFactor: 1.05,
      kneePct: 0.055,
      calfPct: 0.065,
      anklePct: 0.031,
      muscularity: 0.1,
      crotchGap: 0.8,
    },
    'extra-plus': {
      shoulderPct: 0.26,
      waistPct: 0.29,
      hipPct: 0.32,
      bellyFactor: 1.12,
      neckPct: 0.088,
      armPct: 0.064,
      wristPct: 0.030,
      thighFactor: 1.14,
      kneePct: 0.064,
      calfPct: 0.074,
      anklePct: 0.035,
      muscularity: 0.05,
      crotchGap: 0.4,
    },
  };

  const p = presets[bodyType];

  // Frame adjustments: Masculine = shoulders +10%, hips -8%, flatter chest;
  // Feminine = default; Neutral = halfway between.
  const shoulderMult =
    frame === 'masculine' ? 1.1 : frame === 'neutral' ? 1.05 : 1.0;
  const hipMult =
    frame === 'masculine' ? 0.92 : frame === 'neutral' ? 0.96 : 1.0;
  const chestContour =
    frame === 'masculine' ? 0.12 : frame === 'neutral' ? 0.56 : 1.0;
  const waistFrameDelta =
    frame === 'masculine' ? 0.008 : frame === 'neutral' ? 0.004 : 0;

  const shoulderRatio = p.shoulderPct * shoulderMult;
  const waistRatio = p.waistPct + waistFrameDelta;
  const hipRatio = p.hipPct * hipMult;

  const H = BASE_FIGURE_HEIGHT;
  const sh = (shoulderRatio * H) / 2;
  const wa = (waistRatio * H) / 2;
  const hi = (hipRatio * H) / 2;

  const ch =
    bodyType === 'plus' || bodyType === 'extra-plus'
      ? sh * 0.85 + wa * 0.15
      : sh * 0.80 + wa * 0.20;

  // Soft belly curve between waist & hip for Plus & Extra Plus
  const belly =
    p.bellyFactor > 1
      ? Math.max(hi * 0.98, wa * p.bellyFactor)
      : wa * (1 - p.bellyFactor) + hi * p.bellyFactor;

  const neckW = (p.neckPct * H) / 2 + (frame === 'masculine' ? 1.5 : 0);
  const armW = p.armPct * H;
  const wristW = p.wristPct * H;
  const kneeHalf = (p.kneePct * H) / 2;
  const calfOuter = (p.calfPct * H) / 2;
  const ankleHalf = (p.anklePct * H) / 2;
  const thighOuter = hi * (0.94 + (p.thighFactor - 0.8) * 0.18);

  // Feet shoulder-width apart (center of each ankle/foot)
  const footCenter = Math.max(15, sh * 0.44);
  const heightScale = 0.88 + ((heightCm - 150) / 50) * 0.14;

  return {
    bodyType,
    shoulderRatio,
    waistRatio,
    hipRatio,
    sh,
    ch,
    wa,
    belly,
    hi,
    neckW,
    armW,
    wristW,
    thighOuter,
    kneeHalf,
    calfOuter,
    ankleHalf,
    footCenter,
    crotchHalfGap: p.crotchGap,
    chestContour,
    heightScale,
    muscularity: p.muscularity,
  };
}

function buildSingleBodyPath(m: MannequinMetrics, cx: number): string {
  const {
    sh,
    ch,
    wa,
    belly,
    hi,
    neckW,
    armW,
    wristW,
    thighOuter,
    kneeHalf,
    calfOuter,
    ankleHalf,
    footCenter,
    crotchHalfGap,
    muscularity,
  } = m;

  // Arm coordinates: slightly away from body, guaranteed clear of widest belly/hip
  const torsoClearance = Math.max(ch, wa, belly, hi);
  const innerElbowX = Math.max(ch + 4, torsoClearance * 0.94) + 3.5;
  const innerWristX = torsoClearance + 8.5;
  const outerShoulderX = Math.max(sh, innerElbowX - 2) + armW * 0.24;
  const outerElbowX = innerElbowX + armW * (0.82 + muscularity * 0.14);
  const outerWristX = innerWristX + wristW;
  const handTipX = innerWristX + wristW * 0.45;

  // Leg coordinates
  const ankleInX = footCenter - ankleHalf;
  const ankleOutX = footCenter + ankleHalf;
  const kneeInX = Math.max(crotchHalfGap + 2.5, footCenter - kneeHalf * 0.9);
  const kneeOutX = footCenter + kneeHalf * 1.1;
  const calfInX = Math.max(crotchHalfGap + 1.5, footCenter - calfOuter * 0.85);
  const calfOutX = footCenter + calfOuter * 1.15;
  const footInX = ankleInX - 2.2;
  const footOutX = ankleOutX + 5.2;

  return [
    // Start top-left of neck
    `M ${cx - neckW} 66`,
    // Left neck -> trapezius -> left shoulder cap
    `C ${cx - neckW} 78, ${cx - neckW - 5} 85, ${cx - sh} 94`,
    // Left outer upper arm (deltoid swell) -> elbow
    `C ${cx - outerShoulderX - 2} 99, ${cx - outerElbowX - armW * 0.18} 122, ${cx - outerElbowX} 150`,
    // Left outer forearm -> wrist
    `C ${cx - outerElbowX + 0.5} 169, ${cx - outerWristX - 1} 183, ${cx - outerWristX} 195`,
    // Left sculpted mannequin hand (outer -> tip -> inner)
    `C ${cx - outerWristX - 1.5} 204, ${cx - handTipX - 2.5} 213, ${cx - handTipX} 215`,
    `C ${cx - handTipX + 2.5} 215, ${cx - innerWristX + 1.5} 204, ${cx - innerWristX} 195`,
    // Left inner forearm -> inner elbow
    `C ${cx - innerWristX + 0.5} 182, ${cx - innerElbowX - 0.5} 167, ${cx - innerElbowX} 150`,
    // Left inner upper arm -> armpit
    `C ${cx - innerElbowX + 1} 135, ${cx - ch - 2.5} 125, ${cx - ch} 118`,
    // Left side torso: armpit -> waist -> soft belly -> hip
    `C ${cx - ch - 0.5} 131, ${cx - wa} 142, ${cx - wa} 155`,
    `C ${cx - wa} 163, ${cx - belly} 168, ${cx - belly} 174`,
    `C ${cx - belly} 182, ${cx - hi} 186, ${cx - hi} 194`,
    // Left outer thigh -> knee -> calf -> ankle
    `C ${cx - Math.max(hi, thighOuter) - 1} 218, ${cx - thighOuter} 248, ${cx - kneeOutX} 284`,
    `C ${cx - calfOutX} 305, ${cx - calfOutX} 325, ${cx - ankleOutX} 357`,
    // Left foot outer -> sole -> inner ankle
    `C ${cx - footOutX} 363, ${cx - footOutX - 1} 369, ${cx - footOutX + 2} 371`,
    `C ${cx - footCenter - 1} 372, ${cx - footInX - 1} 372, ${cx - footInX} 369`,
    `C ${cx - footInX} 365, ${cx - ankleInX - 1} 361, ${cx - ankleInX} 357`,
    // Left inner calf -> inner knee -> inner thigh -> pelvis/crotch
    `C ${cx - calfInX} 330, ${cx - calfInX} 308, ${cx - kneeInX} 284`,
    `C ${cx - kneeInX + 1} 254, ${cx - crotchHalfGap - 2} 226, ${cx - crotchHalfGap} 208`,
    `Q ${cx} 211 ${cx + crotchHalfGap} 208`,
    // Right inner thigh -> inner knee -> inner calf -> inner ankle
    `C ${cx + crotchHalfGap + 2} 226, ${cx + kneeInX - 1} 254, ${cx + kneeInX} 284`,
    `C ${cx + calfInX} 308, ${cx + calfInX} 330, ${cx + ankleInX} 357`,
    // Right foot inner -> sole -> outer ankle
    `C ${cx + ankleInX + 1} 361, ${cx + footInX} 365, ${cx + footInX} 369`,
    `C ${cx + footInX + 1} 372, ${cx + footCenter + 1} 372, ${cx + footOutX - 2} 371`,
    `C ${cx + footOutX + 1} 369, ${cx + footOutX} 363, ${cx + ankleOutX} 357`,
    // Right outer calf -> knee -> thigh -> hip
    `C ${cx + calfOutX} 325, ${cx + calfOutX} 305, ${cx + kneeOutX} 284`,
    `C ${cx + thighOuter} 248, ${cx + Math.max(hi, thighOuter) + 1} 218, ${cx + hi} 194`,
    // Right side torso: hip -> belly -> waist -> armpit
    `C ${cx + hi} 186, ${cx + belly} 182, ${cx + belly} 174`,
    `C ${cx + belly} 168, ${cx + wa} 163, ${cx + wa} 155`,
    `C ${cx + wa} 142, ${cx + ch + 0.5} 131, ${cx + ch} 118`,
    // Right armpit -> inner upper arm -> inner elbow -> inner forearm -> hand
    `C ${cx + ch + 2.5} 125, ${cx + innerElbowX - 1} 135, ${cx + innerElbowX} 150`,
    `C ${cx + innerElbowX + 0.5} 167, ${cx + innerWristX - 0.5} 182, ${cx + innerWristX} 195`,
    `C ${cx + innerWristX - 1.5} 204, ${cx + handTipX - 2.5} 215, ${cx + handTipX} 215`,
    `C ${cx + handTipX + 2.5} 213, ${cx + outerWristX + 1.5} 204, ${cx + outerWristX} 195`,
    // Right outer forearm -> elbow -> upper arm -> shoulder -> neck
    `C ${cx + outerWristX + 1} 183, ${cx + outerElbowX - 0.5} 169, ${cx + outerElbowX} 150`,
    `C ${cx + outerElbowX + armW * 0.18} 122, ${cx + outerShoulderX + 2} 99, ${cx + sh} 94`,
    `C ${cx + neckW + 5} 85, ${cx + neckW} 78, ${cx + neckW} 66`,
    'Z',
  ].join(' ');
}

export const MannequinSvg: React.FC<{
  model: ModelConfig;
  className?: string;
  silhouetteOnly?: boolean;
}> = ({ model, className = '', silhouetteOnly = false }) => {
  const uid = useId().replace(/:/g, '');
  const skinGradId = `skin-grad-${uid}`;
  const headGradId = `head-grad-${uid}`;
  const bodyClipId = `body-clip-${uid}`;

  const skinHex = OFFICIAL_MONK_HEX[model.monkSkinTone] || OFFICIAL_MONK_HEX[4];
  const skinSideHex = useMemo(() => darkenHexByPercent(skinHex, 0.08), [skinHex]);
  const hairHex = OFFICIAL_HAIR_HEX[model.hairColor] || OFFICIAL_HAIR_HEX['dark-brown'];

  const m = useMemo(
    () => computeMannequinMetrics(model.bodyType, model.frame, model.heightCm),
    [model.bodyType, model.frame, model.heightCm]
  );

  const cx = 150;
  const bodyPath = useMemo(() => buildSingleBodyPath(m, cx), [m]);
  const headPath = `M ${cx - 14.5} 45 C ${cx - 14.5} 28, ${cx + 14.5} 28, ${cx + 14.5} 45 C ${cx + 14.5} 58, ${cx + 9.5} 69, ${cx} 71 C ${cx - 9.5} 69, ${cx - 14.5} 58, ${cx - 14.5} 45 Z`;

  if (silhouetteOnly) {
    return (
      <svg
        viewBox="60 20 180 362"
        className={`select-none ${className}`}
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path d={bodyPath} />
        <path d={headPath} />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 300 400"
      className={`select-none ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Fashion mannequin figure"
    >
      <defs>
        {/* Official Monk fill with ~8% darker gradient on one side */}
        <linearGradient id={skinGradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={skinHex} />
          <stop offset="55%" stopColor={skinHex} />
          <stop offset="100%" stopColor={skinSideHex} />
        </linearGradient>
        <linearGradient id={headGradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={skinHex} />
          <stop offset="52%" stopColor={skinHex} />
          <stop offset="100%" stopColor={skinSideHex} />
        </linearGradient>
        <clipPath id={bodyClipId}>
          <path d={bodyPath} />
        </clipPath>
      </defs>

      {/* Soft ground shadow under the feet */}
      <ellipse
        cx={cx}
        cy="377"
        rx={Math.max(46, m.sh * 1.15)}
        ry="7"
        fill="#111111"
        fillOpacity="0.09"
      />

      {/* Scale figure height only anchored at soles (y = 371); widths stay proportional */}
      <g
        transform={`translate(${cx}, 371) scale(${m.heightScale}, ${m.heightScale}) translate(-${cx}, -371)`}
      >
        {/* Back hair silhouette (simple, clean, no strands) */}
        {model.hairStyle === 'long' && (
          <path
            d={`M ${cx - 17} 36 C ${cx - 26} 50, ${cx - 26} 88, ${cx - 22} 116 L ${cx + 22} 116 C ${cx + 26} 88, ${cx + 26} 50, ${cx + 17} 36 Z`}
            fill={hairHex}
          />
        )}
        {model.hairStyle === 'bob' && (
          <path
            d={`M ${cx - 17} 36 C ${cx - 24} 48, ${cx - 22} 72, ${cx - 16} 78 L ${cx + 16} 78 C ${cx + 22} 72, ${cx + 24} 48, ${cx + 17} 36 Z`}
            fill={hairHex}
          />
        )}
        {model.hairStyle === 'curly' && (
          <path
            d={`M ${cx - 19} 34 C ${cx - 27} 38, ${cx - 28} 54, ${cx - 23} 64 C ${cx - 20} 71, ${cx - 12} 73, ${cx - 8} 70 L ${cx + 8} 70 C ${cx + 12} 73, ${cx + 20} 71, ${cx + 23} 64 C ${cx + 28} 54, ${cx + 27} 38, ${cx + 19} 34 C ${cx + 13} 21, ${cx - 13} 21, ${cx - 19} 34 Z`}
            fill={hairHex}
          />
        )}
        {model.hairStyle === 'updo' && (
          <ellipse cx={cx} cy="21" rx="10" ry="8.5" fill={hairHex} />
        )}

        {/* Single-path smooth body (neck, shoulders, arms, hands, torso, legs, feet) */}
        <path d={bodyPath} fill={`url(#${skinGradId})`} />

        {/* Soft shading layer for depth (clipped to body; never changes skin fill) */}
        <g clipPath={`url(#${bodyClipId})`} pointerEvents="none">
          {/* Chin / upper neck shadow */}
          <ellipse
            cx={cx}
            cy="72"
            rx={m.neckW * 1.05}
            ry="6"
            fill="#000000"
            fillOpacity="0.065"
          />

          {/* Subtle collarbone shading */}
          <path
            d={`M ${cx - m.sh * 0.56} 96 Q ${cx - 8} 102 ${cx - 2} 99 M ${cx + m.sh * 0.56} 96 Q ${cx + 8} 102 ${cx + 2} 99`}
            stroke="#000000"
            strokeOpacity="0.06"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Chest depth contour: flatter on masculine, soft curve on feminine */}
          {m.chestContour > 0.35 ? (
            <path
              d={`M ${cx - m.ch * 0.68} 126 Q ${cx - m.ch * 0.34} 134 ${cx - 3} 127 M ${cx + 3} 127 Q ${cx + m.ch * 0.34} 134 ${cx + m.ch * 0.68} 126`}
              stroke="#000000"
              strokeOpacity={0.055 * m.chestContour}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          ) : (
            <path
              d={`M ${cx - m.ch * 0.64} 124 L ${cx - 4} 125 M ${cx + 4} 125 L ${cx + m.ch * 0.64} 124`}
              stroke="#000000"
              strokeOpacity="0.05"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          )}

          {/* Soft right-side torso & inner-leg depth */}
          <path
            d={`M ${cx + m.ch * 0.35} 110 C ${cx + m.wa * 0.55} 145, ${cx + m.belly * 0.62} 174, ${cx + m.hi * 0.55} 200 L ${cx + m.hi + 8} 200 L ${cx + m.ch + 8} 110 Z`}
            fill="#000000"
            fillOpacity="0.035"
          />

          {/* Subtle knee contour */}
          <path
            d={`M ${cx - m.footCenter - 4} 283 Q ${cx - m.footCenter} 286 ${cx - m.footCenter + 4} 283 M ${cx + m.footCenter - 4} 283 Q ${cx + m.footCenter} 286 ${cx + m.footCenter + 4} 283`}
            stroke="#000000"
            strokeOpacity="0.05"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>

        {/* Smooth faceless mannequin head (no eyes, nose, or mouth) */}
        <path d={headPath} fill={`url(#${headGradId})`} />

        {/* Clean hair crown silhouette (no strands) */}
        {model.hairStyle === 'buzz' ? (
          <path
            d={`M ${cx - 14.5} 41 C ${cx - 14.5} 26, ${cx + 14.5} 26, ${cx + 14.5} 41 C ${cx + 10} 35, ${cx - 10} 35, ${cx - 14.5} 41 Z`}
            fill={hairHex}
          />
        ) : model.hairStyle === 'short' ? (
          <path
            d={`M ${cx - 15.2} 43 C ${cx - 16} 24, ${cx + 16} 24, ${cx + 15.2} 43 C ${cx + 11.5} 35, ${cx + 4} 33.5, ${cx - 11.5} 36 Z`}
            fill={hairHex}
          />
        ) : model.hairStyle === 'updo' ? (
          <path
            d={`M ${cx - 14.8} 42 C ${cx - 14.8} 25.5, ${cx + 14.8} 25.5, ${cx + 14.8} 42 C ${cx + 10.5} 35, ${cx - 10.5} 35, ${cx - 14.8} 42 Z`}
            fill={hairHex}
          />
        ) : (
          <path
            d={`M ${cx - 15.5} 46 C ${cx - 16.5} 24.5, ${cx + 16.5} 24.5, ${cx + 15.5} 46 C ${cx + 13} 37, ${cx + 4.5} 34, ${cx} 36.5 C ${cx - 4.5} 34, ${cx - 13} 37, ${cx - 15.5} 46 Z`}
            fill={hairHex}
          />
        )}
      </g>
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/*  Outfit Display & Interactive Garment Try-On                               */
/* -------------------------------------------------------------------------- */

interface ItemFitAdjustment {
  dxPct: number;
  dyPct: number;
  scale: number;
}

const ITEM_FIT_STORAGE_KEY = 'closetbuddy_item_fit_v2';

function computeCategoryAnchor(
  category: ClothingCategory,
  m: MannequinMetrics
): { xPct: number; yPct: number; baseW: number; baseH: number; z: number } {
  const s = m.heightScale;
  // Convert mannequin SVG body ratios (relative to 300x400 frame) into container %
  const shoulderPct = ((m.sh * 2 * s) / 300) * 100;
  const waistPct = ((m.wa * 2 * s) / 300) * 100;
  const hipPct = ((m.hi * 2 * s) / 300) * 100;
  const bellyPct = ((m.belly * 2 * s) / 300) * 100;
  const stancePct = ((m.footCenter * 2 * s) / 300) * 100;

  // Vertical anchor helper: maps SVG y (with feet anchored at 371) -> % of 400
  const mapY = (svgY: number) => ((371 - (371 - svgY) * s) / 400) * 100;

  switch (category) {
    case 'top': {
      const span = Math.max(shoulderPct * 1.48, waistPct * 1.38, bellyPct * 1.32);
      return {
        xPct: 50,
        yPct: mapY(134),
        baseW: clamp(span, 32, 62),
        baseH: 25 * s,
        z: 20,
      };
    }
    case 'bottom': {
      const span = Math.max(hipPct * 1.5, waistPct * 1.42, 34);
      return {
        xPct: 50,
        yPct: mapY(254),
        baseW: clamp(span, 32, 62),
        baseH: 45 * s,
        z: 15,
      };
    }
    case 'dress': {
      const span = Math.max(shoulderPct * 1.45, hipPct * 1.48);
      return {
        xPct: 50,
        yPct: mapY(198),
        baseW: clamp(span, 34, 64),
        baseH: 52 * s,
        z: 20,
      };
    }
    case 'outerwear': {
      const span = Math.max(shoulderPct * 1.65, waistPct * 1.5, bellyPct * 1.42);
      return {
        xPct: 50,
        yPct: mapY(144),
        baseW: clamp(span, 36, 68),
        baseH: 34 * s,
        z: 30,
      };
    }
    case 'shoes': {
      return {
        xPct: 50,
        yPct: mapY(358),
        baseW: clamp(stancePct * 1.25, 22, 38),
        baseH: 13 * s,
        z: 25,
      };
    }
    case 'accessory': {
      return {
        xPct: Math.max(16, 50 - shoulderPct * 0.85),
        yPct: mapY(96),
        baseW: 21,
        baseH: 17 * s,
        z: 35,
      };
    }
  }
}

function loadSavedFits(): Record<string, ItemFitAdjustment> {
  try {
    const raw = localStorage.getItem(ITEM_FIT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveFitMap(map: Record<string, ItemFitAdjustment>): void {
  try {
    localStorage.setItem(ITEM_FIT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

interface OutfitModelViewerProps {
  items: ClothingItem[];
  model: ModelConfig;
  onSwapItem?: (item: ClothingItem) => void;
  compact?: boolean;
  interactiveFit?: boolean;
}

export const OutfitModelViewer: React.FC<OutfitModelViewerProps> = ({
  items,
  model,
  onSwapItem,
  compact = false,
  interactiveFit = !compact,
}) => {
  const [viewMode, setViewMode] = useState<'model' | 'flatlay'>('model');
  const [brokenItemIds, setBrokenItemIds] = useState<Set<string>>(() => new Set());
  const [fitMap, setFitMap] = useState<Record<string, ItemFitAdjustment>>(() =>
    loadSavedFits()
  );
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<{
    itemId: string;
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    startFit: ItemFitAdjustment;
    stageWidth: number;
    stageHeight: number;
  } | null>(null);

  const metrics = useMemo(
    () => computeMannequinMetrics(model.bodyType, model.frame, model.heightCm),
    [model.bodyType, model.frame, model.heightCm]
  );

  const layeredItems = useMemo(() => {
    const order: Record<ClothingCategory, number> = {
      bottom: 1,
      dress: 2,
      top: 3,
      shoes: 4,
      outerwear: 5,
      accessory: 6,
    };
    return [...items].sort((a, b) => order[a.category] - order[b.category]);
  }, [items]);

  const missingPhotoItems = useMemo(
    () => items.filter((i) => !i.imageDataUrl || brokenItemIds.has(i.id)),
    [items, brokenItemIds]
  );

  const getItemAdjustment = (item: ClothingItem): ItemFitAdjustment => {
    const saved = fitMap[item.id];
    if (!saved) return { dxPct: 0, dyPct: 0, scale: 1 };
    return {
      dxPct: clamp(saved.dxPct, -35, 35),
      dyPct: clamp(saved.dyPct, -40, 40),
      scale: clamp(saved.scale, 0.5, 1.85),
    };
  };

  const updateItemAdjustment = (item: ClothingItem, nextFit: ItemFitAdjustment) => {
    const clamped: ItemFitAdjustment = {
      dxPct: clamp(nextFit.dxPct, -35, 35),
      dyPct: clamp(nextFit.dyPct, -40, 40),
      scale: clamp(nextFit.scale, 0.5, 1.85),
    };
    setFitMap((prev) => {
      const updated = { ...prev, [item.id]: clamped };
      saveFitMap(updated);
      return updated;
    });
  };

  const resetItemFit = (itemId: string) => {
    setFitMap((prev) => {
      const updated = { ...prev };
      delete updated[itemId];
      saveFitMap(updated);
      return updated;
    });
  };

  const handleLayerPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    item: ClothingItem,
    mode: 'move' | 'resize'
  ) => {
    if (!interactiveFit) return;
    e.stopPropagation();
    setSelectedItemId(item.id);

    const stageEl = stageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    const startFit = getItemAdjustment(item);

    dragSessionRef.current = {
      itemId: item.id,
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startFit,
      stageWidth: Math.max(1, rect.width),
      stageHeight: Math.max(1, rect.height),
    };

    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLayerPointerMove = (
    e: React.PointerEvent<HTMLDivElement>,
    item: ClothingItem
  ) => {
    const session = dragSessionRef.current;
    if (!session || session.itemId !== item.id) return;
    e.stopPropagation();

    const dx = e.clientX - session.startClientX;
    const dy = e.clientY - session.startClientY;

    if (session.mode === 'move') {
      const dxPct = (dx / session.stageWidth) * 100;
      const dyPct = (dy / session.stageHeight) * 100;
      updateItemAdjustment(item, {
        ...session.startFit,
        dxPct: session.startFit.dxPct + dxPct,
        dyPct: session.startFit.dyPct + dyPct,
      });
    } else {
      const avgDelta = (dx + dy) / Math.max(120, session.stageWidth * 0.45);
      updateItemAdjustment(item, {
        ...session.startFit,
        scale: session.startFit.scale + avgDelta,
      });
    }
  };

  const handleLayerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragSessionRef.current) {
      e.stopPropagation();
      dragSessionRef.current = null;
    }
  };

  const markItemBroken = (id: string) => {
    setBrokenItemIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const selectedItem = items.find((i) => i.id === selectedItemId) || null;

  return (
    <div className="space-y-4">
      {/* "Flat lay | On model" Toggle Above the Model Area */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Outfit display mode"
          className="inline-flex p-1 rounded-xl bg-[#F6F5F3] dark:bg-[#0E0E0F] border border-[#E7E5E1] dark:border-[#2A2A2E]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'flatlay'}
            onClick={() => setViewMode('flatlay')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'flatlay'
                ? 'bg-white dark:bg-[#18181A] text-[#111111] dark:text-[#F4F4F2] shadow-xs'
                : 'text-[#6B6B6B] dark:text-[#9CA3AF]'
            }`}
          >
            Flat lay
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'model'}
            onClick={() => setViewMode('model')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'model'
                ? 'bg-white dark:bg-[#18181A] text-[#111111] dark:text-[#F4F4F2] shadow-xs'
                : 'text-[#6B6B6B] dark:text-[#9CA3AF]'
            }`}
          >
            On model
          </button>
        </div>

        {viewMode === 'model' && interactiveFit && (
          <span className="text-[11px] text-[#6B6B6B] dark:text-[#9CA3AF]">
            Tap a piece to drag or resize
          </span>
        )}
      </div>

      {/* Main Stage */}
      {viewMode === 'flatlay' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[#F6F5F3] dark:bg-[#0E0E0F] border border-[#E7E5E1] dark:border-[#2A2A2E] rounded-2xl p-4">
          {items.map((item) => {
            const hasPhoto = Boolean(item.imageDataUrl) && !brokenItemIds.has(item.id);
            return (
              <div key={item.id} className="flex flex-col">
                <div className="aspect-[4/5] rounded-xl bg-white dark:bg-[#18181A] border border-[#E7E5E1] dark:border-[#2A2A2E] p-2.5 flex items-center justify-center">
                  {hasPhoto ? (
                    <img
                      src={item.imageDataUrl}
                      alt={item.name}
                      onError={() => markItemBroken(item.id)}
                      className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(17,17,17,0.08)]"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-center text-[#6B6B6B] dark:text-[#9CA3AF] px-2">
                      <Shirt className="w-6 h-6 stroke-[1.5]" />
                      <span className="text-[11px]">No photo yet</span>
                    </div>
                  )}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span className="text-xs font-medium truncate">{item.name}</span>
                  {onSwapItem && (
                    <button
                      type="button"
                      onClick={() => onSwapItem(item)}
                      className="text-[11px] font-medium text-[#1F3D36] dark:text-[#4E8C7D] hover:underline shrink-0"
                    >
                      Swap
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Large Centered 3:4 Mannequin Frame (#F6F5F3) + Scaled Layered Cutouts */}
          <div className="flex flex-col items-center">
            <div
              ref={stageRef}
              onClick={() => setSelectedItemId(null)}
              className={`relative w-full aspect-[3/4] rounded-2xl overflow-hidden bg-[#F6F5F3] border border-[#E7E5E1] dark:border-[#2A2A2E] shadow-[0_8px_24px_rgba(17,17,17,0.06)] flex items-center justify-center ${
                compact ? 'max-w-[270px]' : 'max-w-[350px]'
              }`}
            >
              <MannequinSvg model={model} className="w-full h-full" />

              {/* Layered Outfit Cutouts scaled to body widths */}
              {layeredItems.map((item) => {
                if (!item.imageDataUrl || brokenItemIds.has(item.id)) {
                  return null;
                }
                const anchor = computeCategoryAnchor(item.category, metrics);
                const adj = getItemAdjustment(item);
                const xPct = clamp(anchor.xPct + adj.dxPct, 8, 92);
                const yPct = clamp(anchor.yPct + adj.dyPct, 8, 95);
                const isSelected = interactiveFit && selectedItemId === item.id;

                return (
                  <div
                    key={item.id}
                    role={interactiveFit ? 'button' : undefined}
                    tabIndex={interactiveFit ? 0 : undefined}
                    aria-label={
                      interactiveFit
                        ? `Adjust ${item.name} position and size`
                        : item.name
                    }
                    onPointerDown={(e) => handleLayerPointerDown(e, item, 'move')}
                    onPointerMove={(e) => handleLayerPointerMove(e, item)}
                    onPointerUp={handleLayerPointerUp}
                    onPointerCancel={handleLayerPointerUp}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (interactiveFit) setSelectedItemId(item.id);
                    }}
                    style={{
                      left: `${xPct}%`,
                      top: `${yPct}%`,
                      width: `${anchor.baseW * adj.scale}%`,
                      height: `${anchor.baseH * adj.scale}%`,
                      zIndex: isSelected ? 50 : anchor.z,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`absolute flex items-center justify-center ${
                      interactiveFit
                        ? 'touch-none select-none cursor-grab active:cursor-grabbing'
                        : 'pointer-events-none'
                    } ${
                      isSelected
                        ? 'ring-1.5 ring-[#1F3D36] rounded-lg bg-white/15'
                        : ''
                    }`}
                  >
                    <img
                      src={item.imageDataUrl}
                      alt={item.name}
                      onError={() => markItemBroken(item.id)}
                      className="w-full h-full object-contain mix-blend-multiply drop-shadow-[0_6px_12px_rgba(17,17,17,0.14)] pointer-events-none"
                      draggable={false}
                    />

                    {/* Corner Resize Handle */}
                    {isSelected && (
                      <div
                        role="slider"
                        aria-label={`Resize ${item.name}`}
                        aria-valuemin={50}
                        aria-valuemax={185}
                        aria-valuenow={Math.round(adj.scale * 100)}
                        onPointerDown={(e) =>
                          handleLayerPointerDown(e, item, 'resize')
                        }
                        onPointerMove={(e) => handleLayerPointerMove(e, item)}
                        onPointerUp={handleLayerPointerUp}
                        onPointerCancel={handleLayerPointerUp}
                        className="absolute -bottom-2.5 -right-2.5 w-6 h-6 rounded-full bg-[#1F3D36] text-white shadow-sm flex items-center justify-center cursor-nwse-resize touch-none"
                      >
                        <Maximize2 className="w-3 h-3" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Selected Piece Fine-Tuning Controls */}
            {interactiveFit && selectedItem && (
              <div className="mt-2.5 inline-flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-[#F6F5F3] dark:bg-[#0E0E0F] border border-[#E7E5E1] dark:border-[#2A2A2E] text-xs">
                <span className="font-medium max-w-[140px] truncate">
                  {selectedItem.name}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Shrink ${selectedItem.name}`}
                    onClick={() => {
                      const f = getItemAdjustment(selectedItem);
                      updateItemAdjustment(selectedItem, {
                        ...f,
                        scale: f.scale - 0.1,
                      });
                    }}
                    className="w-7 h-7 rounded-lg border border-[#E7E5E1] dark:border-[#2A2A2E] bg-white dark:bg-[#18181A] flex items-center justify-center"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center tabular-nums text-[11px] text-[#6B6B6B] dark:text-[#9CA3AF]">
                    {Math.round(getItemAdjustment(selectedItem).scale * 100)}%
                  </span>
                  <button
                    type="button"
                    aria-label={`Enlarge ${selectedItem.name}`}
                    onClick={() => {
                      const f = getItemAdjustment(selectedItem);
                      updateItemAdjustment(selectedItem, {
                        ...f,
                        scale: f.scale + 0.1,
                      });
                    }}
                    className="w-7 h-7 rounded-lg border border-[#E7E5E1] dark:border-[#2A2A2E] bg-white dark:bg-[#18181A] flex items-center justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => resetItemFit(selectedItem.id)}
                  className="h-7 px-2 rounded-lg text-[11px] font-medium text-[#1F3D36] dark:text-[#4E8C7D] hover:underline inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            )}

            {/* Calm missing item photo notice */}
            {missingPhotoItems.length > 0 && (
              <p className="mt-2 text-xs text-[#6B6B6B] dark:text-[#9CA3AF] text-center max-w-sm">
                Missing photo for {missingPhotoItems.map((i) => i.name).join(', ')}. Add a photo in Closet to layer it here.
              </p>
            )}

            {/* Required preview footnote */}
            <p className="mt-2 text-[11px] text-[#6B6B6B] dark:text-[#9CA3AF] text-center">
              Preview only. Fit and details may vary.
            </p>
          </div>
        </div>
      )}

      {/* Small Item Photo Cards with Swap Button */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {items.map((item) => {
          const hasPhoto = Boolean(item.imageDataUrl) && !brokenItemIds.has(item.id);
          return (
            <div
              key={item.id}
              className="rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-white dark:bg-[#18181A] p-2 flex items-center gap-2.5"
            >
              <div className="w-11 h-12 rounded-lg bg-[#F6F5F3] dark:bg-[#0E0E0F] p-1 shrink-0 flex items-center justify-center overflow-hidden">
                {hasPhoto ? (
                  <img
                    src={item.imageDataUrl}
                    alt={item.name}
                    onError={() => markItemBroken(item.id)}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Shirt className="w-4 h-4 text-[#6B6B6B] dark:text-[#9CA3AF] stroke-[1.5]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium truncate">{item.name}</p>
                <p className="text-[11px] text-[#6B6B6B] dark:text-[#9CA3AF] capitalize truncate">
                  {hasPhoto ? item.category : `${item.category} · No photo`}
                </p>
                {onSwapItem && (
                  <button
                    type="button"
                    onClick={() => onSwapItem(item)}
                    className="mt-0.5 text-[11px] font-medium text-[#1F3D36] dark:text-[#4E8C7D] hover:underline inline-flex items-center gap-1"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    <span>Swap</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
