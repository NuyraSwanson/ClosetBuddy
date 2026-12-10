import 'dotenv/config';
import express from 'express';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const IMAGE_GEN_MODEL = 'gemini-3.1-flash-lite-image';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    raw.includes('429') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('high demand') ||
    raw.includes('ECONNRESET') ||
    raw.includes('ETIMEDOUT')
  );
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Service temporarily unavailable.';
  try {
    const parsed = JSON.parse(raw);
    const inner = parsed?.error || parsed;
    const code = Number(inner?.code) || 500;
    const msg = String(inner?.message || raw);
    if (code === 503 || inner?.status === 'UNAVAILABLE') {
      return {
        status: 503,
        message: 'The styling service is experiencing high demand. Please retry in a moment.',
      };
    }
    if (code === 429 || inner?.status === 'RESOURCE_EXHAUSTED') {
      const isFreeTierZeroQuota =
        msg.includes('limit: 0') || msg.includes('free_tier');
      return {
        status: 429,
        message: isFreeTierZeroQuota
          ? 'Studio lookbook generation requires a billing-enabled Gemini API key in Settings > Secrets. Displaying Instant Preview.'
          : 'Rate limit reached. Please wait a moment and try again.',
      };
    }
    return { status: code >= 400 && code < 600 ? code : 500, message: msg };
  } catch {
    if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
      return {
        status: 503,
        message: 'The styling service is experiencing high demand. Please retry in a moment.',
      };
    }
    if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
      return {
        status: 429,
        message: raw.includes('limit: 0')
          ? 'Studio lookbook generation requires a billing-enabled Gemini API key in Settings > Secrets. Displaying Instant Preview.'
          : 'Rate limit reached. Please wait a moment and try again.',
      };
    }
    return { status: 500, message: raw };
  }
}

async function generateWithRetry(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>
): Promise<GenerateContentResponse> {
  const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; delayMs: number }> = [
    { model: PRIMARY_MODEL, thinkingLevel: ThinkingLevel.LOW, delayMs: 600 },
    { model: PRIMARY_MODEL, thinkingLevel: ThinkingLevel.LOW, delayMs: 1400 },
    { model: FALLBACK_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 0 },
  ];

  let lastErr: unknown;
  for (let i = 0; i < attempts.length; i++) {
    const { model, thinkingLevel, delayMs } = attempts[i];
    try {
      return await ai.models.generateContent({
        ...params,
        model,
        config: {
          ...params.config,
          thinkingConfig: { thinkingLevel },
        },
      });
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err) || i === attempts.length - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, delayMs + Math.random() * 250));
    }
  }
  throw lastErr;
}

async function resolveImagePart(imageUrlOrDataUrl?: string) {
  if (!imageUrlOrDataUrl) return null;
  if (imageUrlOrDataUrl.startsWith('data:image/')) {
    const match = imageUrlOrDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) return null;
    return {
      inlineData: {
        mimeType: match[1],
        data: match[2],
      },
    };
  }
  if (imageUrlOrDataUrl.startsWith('/src/assets/')) {
    const safeRelative = imageUrlOrDataUrl.replace(/^\/+/, '');
    const fullPath = path.resolve(__dirname, safeRelative);
    if (!fullPath.startsWith(path.resolve(__dirname, 'src', 'assets'))) {
      return null;
    }
    try {
      const buf = await fs.readFile(fullPath);
      const ext = path.extname(fullPath).toLowerCase();
      const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
      return {
        inlineData: {
          mimeType,
          data: buf.toString('base64'),
        },
      };
    } catch {
      return null;
    }
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Analyze a clothing photo and return structured tags
  app.post('/api/analyze-item', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'An image is required for analysis.' });
        return;
      }

      const cleanedBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;
      const resolvedMime =
        typeof mimeType === 'string' && mimeType.startsWith('image/')
          ? mimeType
          : 'image/jpeg';

      const ai = getGeminiClient();

      const response = await generateWithRetry(ai, {
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: resolvedMime,
                data: cleanedBase64,
              },
            },
            {
              text: [
                'Examine this single garment, pair of shoes, or accessory.',
                'Identify its wardrobe category, subcategory, colors, pattern, material, formality (1-5), warmth (1-5), suitable seasons, and whether it appears waterproof.',
                'Provide a concise, editorial item name (2-4 words, e.g. "Heavyweight Cotton Tee" or "Pleated Wool Trousers").',
                'Keep category strictly one of: top, bottom, dress, outerwear, shoes, accessory.',
                'Keep seasons strictly from: spring, summer, fall, winter.',
                'Use clean color names such as Cream, White, Black, Charcoal, Navy, Indigo, Olive, Sage, Camel, Sand, Burgundy, Terracotta.',
              ].join(' '),
            },
          ],
        },
        config: {
          systemInstruction:
            'You are a precise, gender-neutral fashion archivist and computer-vision tagger. Return clean, objective garment metadata.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                enum: ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory'],
              },
              subcategory: { type: Type.STRING },
              primaryColor: { type: Type.STRING },
              secondaryColors: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              pattern: { type: Type.STRING },
              material: { type: Type.STRING },
              formality: { type: Type.INTEGER },
              warmth: { type: Type.INTEGER },
              seasons: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING,
                  enum: ['spring', 'summer', 'fall', 'winter'],
                },
              },
              waterproof: { type: Type.BOOLEAN },
              name: { type: Type.STRING },
            },
            required: [
              'category',
              'subcategory',
              'primaryColor',
              'secondaryColors',
              'pattern',
              'material',
              'formality',
              'warmth',
              'seasons',
              'waterproof',
              'name',
            ],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response from vision service.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      parsed.formality = Math.min(5, Math.max(1, Math.round(Number(parsed.formality) || 2)));
      parsed.warmth = Math.min(5, Math.max(1, Math.round(Number(parsed.warmth) || 2)));
      if (!Array.isArray(parsed.secondaryColors)) parsed.secondaryColors = [];
      if (!Array.isArray(parsed.seasons) || parsed.seasons.length === 0) {
        parsed.seasons = ['spring', 'fall'];
      }

      res.json({ tags: parsed });
    } catch (err: unknown) {
      const { status, message } = formatGeminiError(err);
      console.warn(`Warning in /api/analyze-item (${status}):`, message);
      res.status(status).json({ error: message });
    }
  });

  // Generate 3 curated outfits from pre-filtered closet candidates
  app.post('/api/plan-outfits', async (req, res) => {
    try {
      const {
        candidates,
        weather,
        occasion,
        dateTimeLabel,
        styleProfile,
        recentItemIds = [],
        likedItemIds = [],
        dislikedItemIds = [],
      } = req.body as {
        candidates?: Array<Record<string, unknown>>;
        weather?: Record<string, unknown> | null;
        occasion?: { id: string; label: string };
        dateTimeLabel?: string;
        styleProfile?: Record<string, unknown>;
        recentItemIds?: string[];
        likedItemIds?: string[];
        dislikedItemIds?: string[];
      };

      if (!Array.isArray(candidates) || candidates.length === 0) {
        res.status(400).json({ error: 'No eligible garments were provided.' });
        return;
      }

      const ai = getGeminiClient();

      const prompt = JSON.stringify({
        task: 'Curate 3 distinct, cohesive outfits from the candidate wardrobe items.',
        occasion,
        dateTimeLabel,
        weather: weather || { note: 'No live weather available; assume temperate indoor/outdoor conditions.' },
        styleProfile: {
          styleVibes: styleProfile?.styleVibes || [],
          lovedColors: styleProfile?.lovedColors || [],
          avoidedColors: styleProfile?.avoidedColors || [],
        },
        feedbackHints: {
          penalizeRecentlyWornIds: recentItemIds,
          boostLikedIds: likedItemIds,
          avoidDislikedIds: dislikedItemIds,
        },
        candidates,
      });

      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction: [
            'You are a refined, gender-inclusive editorial wardrobe stylist.',
            'Compose exactly 3 distinct outfit suggestions using ONLY item ids present in `candidates`.',
            'Each outfit MUST include either (one `top` AND one `bottom`) OR (one `dress`), PLUS one `shoes` item if shoes exist in candidates.',
            'Optionally include 1 `outerwear` layer (especially when cold < 12C or rainy) and optionally 1 `accessory`.',
            'Never repeat the exact same core pairing across the 3 outfits.',
            'Give each outfit a calm, editorial title (2-4 words, e.g. "Tailored Olive & Wool", "Weekend Monochrome", "Rain-Ready Neutrals").',
            'Keep `reasoning` to one concise sentence explaining color/proportion balance, and `weatherNote` to one calm practical sentence (no emojis, no exclamation hype).',
          ].join(' '),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                itemIds: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                reasoning: { type: Type.STRING },
                weatherNote: { type: Type.STRING },
              },
              required: ['name', 'itemIds', 'reasoning', 'weatherNote'],
            },
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response from outfit planner.' });
        return;
      }

      const outfits = JSON.parse(rawText);
      const validIds = new Set(candidates.map((c) => String(c.id)));
      const cleanedOutfits = (Array.isArray(outfits) ? outfits : [])
        .slice(0, 3)
        .map((o: Record<string, unknown>) => ({
          name: String(o.name || 'Curated Look'),
          itemIds: Array.isArray(o.itemIds)
            ? o.itemIds.map(String).filter((id) => validIds.has(id))
            : [],
          reasoning: String(o.reasoning || 'Balanced proportions and complementary tones.'),
          weatherNote: String(o.weatherNote || 'Suited to the current forecast.'),
        }))
        .filter((o) => o.itemIds.length > 0);

      if (cleanedOutfits.length === 0) {
        res.status(502).json({ error: 'Unable to assemble valid outfits from candidates.' });
        return;
      }

      res.json({ outfits: cleanedOutfits });
    } catch (err: unknown) {
      const { status, message } = formatGeminiError(err);
      console.warn(`Warning in /api/plan-outfits (${status}):`, message);
      res.status(status).json({ error: message });
    }
  });

  // Mode (b): "See it on me" — generate studio lookbook preview wearing the exact outfit
  app.post('/api/generate-outfit-model', async (req, res) => {
    try {
      const { model, items } = req.body as {
        model?: {
          monkSkinTone: number;
          bodyType: string;
          frame: string;
          heightCm: number;
          hairStyle: string;
          hairColor: string;
        };
        items?: Array<{
          id: string;
          name: string;
          category: string;
          primaryColor: string;
          pattern: string;
          material: string;
          imageDataUrl?: string;
        }>;
      };

      if (!model || !Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'Model configuration and outfit items are required.' });
        return;
      }

      const ai = getGeminiClient();

      const itemParts: Array<Record<string, unknown>> = [];
      for (const item of items) {
        const imgPart = await resolveImagePart(item.imageDataUrl);
        if (imgPart) {
          itemParts.push(imgPart);
        }
      }

      const garmentList = items
        .map(
          (i) =>
            `- ${i.category}: ${i.name} (${i.primaryColor}, ${i.pattern}, ${i.material})`
        )
        .join('\n');

      const promptText = [
        'Generate a clean editorial fashion studio lookbook image of an illustrated/generated fashion figure wearing this exact outfit.',
        'Instructions: full-body, standing, front-facing, plain studio background (#F6F5F3 warm off-white), accurate garment colors and patterns, no text or logos added, respectful and natural proportions for the selected body type.',
        'Keep a consistent calm neutral studio face and relaxed standing posture.',
        `Model attributes: Monk Skin Tone level ${model.monkSkinTone}/10, ${model.bodyType} body type, ${model.frame} frame, height ${model.heightCm} cm, ${model.hairColor} ${model.hairStyle} hair.`,
        `Garments worn together:\n${garmentList}`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: IMAGE_GEN_MODEL,
        contents: {
          parts: [...itemParts, { text: promptText }],
        },
        config: {
          imageConfig: {
            aspectRatio: '3:4',
          },
        },
      });

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          res.json({
            imageDataUrl: `data:${mime};base64,${part.inlineData.data}`,
          });
          return;
        }
      }

      res.status(200).json({
        imageDataUrl: null,
        fallback: true,
        notice: 'Studio image was not returned; displaying Instant Preview.',
      });
    } catch (err: unknown) {
      const { status, message } = formatGeminiError(err);
      console.info(`Fallback in /api/generate-outfit-model (${status}):`, message);
      res.status(200).json({
        imageDataUrl: null,
        fallback: true,
        notice: message,
      });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Closet Buddy server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
