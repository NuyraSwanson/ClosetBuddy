import { DEFAULT_MODEL, DEFAULT_PROFILE, SEED_CLOSET_ITEMS } from '../data/seedCloset';
import type {
  ClothingItem,
  GeminiAnalyzedTags,
  OutfitSuggestion,
  UserProfile,
  WornLogEntry,
} from '../types/closet';

const DB_NAME = 'closet-buddy-db';
const DB_VERSION = 2;

const STORES = {
  ITEMS: 'items',
  OUTFITS: 'outfits',
  HISTORY: 'history',
  PROFILE: 'profile',
  TAG_CACHE: 'tagCache',
  MODEL_CACHE: 'modelCache',
  META: 'meta',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.ITEMS)) {
        db.createObjectStore(STORES.ITEMS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.OUTFITS)) {
        db.createObjectStore(STORES.OUTFITS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.HISTORY)) {
        db.createObjectStore(STORES.HISTORY, { keyPath: 'date' });
      }
      if (!db.objectStoreNames.contains(STORES.PROFILE)) {
        db.createObjectStore(STORES.PROFILE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.TAG_CACHE)) {
        db.createObjectStore(STORES.TAG_CACHE, { keyPath: 'hash' });
      }
      if (!db.objectStoreNames.contains(STORES.MODEL_CACHE)) {
        db.createObjectStore(STORES.MODEL_CACHE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

function txRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function initializeClosetStorage(): Promise<{
  items: ClothingItem[];
  profile: UserProfile;
  history: WornLogEntry[];
  outfits: OutfitSuggestion[];
}> {
  const db = await openDb();

  const metaTx = db.transaction(STORES.META, 'readonly');
  const seededV2 = await txRequest<{ key: string; value: boolean } | undefined>(
    metaTx.objectStore(STORES.META).get('seeded_v2')
  );

  if (!seededV2) {
    // Check if user already had items from v1
    const existingRead = db.transaction([STORES.ITEMS, STORES.PROFILE], 'readonly');
    const existingItems = await txRequest<ClothingItem[]>(
      existingRead.objectStore(STORES.ITEMS).getAll()
    );
    const existingProfile = await txRequest<Record<string, unknown> | undefined>(
      existingRead.objectStore(STORES.PROFILE).get('default')
    );

    const writeTx = db.transaction(
      [STORES.ITEMS, STORES.PROFILE, STORES.HISTORY, STORES.META],
      'readwrite'
    );
    const itemsStore = writeTx.objectStore(STORES.ITEMS);

    // Keep user-uploaded real photos, replace legacy SVG placeholder items with studio product photography
    for (const old of existingItems || []) {
      if (old.id.startsWith('seed-') && !old.imageDataUrl) {
        itemsStore.delete(old.id);
      }
    }
    for (const item of SEED_CLOSET_ITEMS) {
      itemsStore.put(item);
    }

    const migratedProfile: UserProfile = {
      ...DEFAULT_PROFILE,
      ...(existingProfile
        ? {
            displayName: String(existingProfile.displayName || DEFAULT_PROFILE.displayName),
            locationName: String(existingProfile.locationName || DEFAULT_PROFILE.locationName),
            latitude:
              typeof existingProfile.latitude === 'number'
                ? existingProfile.latitude
                : DEFAULT_PROFILE.latitude,
            longitude:
              typeof existingProfile.longitude === 'number'
                ? existingProfile.longitude
                : DEFAULT_PROFILE.longitude,
            tempUnit: existingProfile.tempUnit === 'F' ? 'F' : 'C',
            themePreference:
              existingProfile.themePreference === 'dark' ||
              existingProfile.themePreference === 'light'
                ? existingProfile.themePreference
                : 'system',
            model: (existingProfile.model as UserProfile['model']) || DEFAULT_MODEL,
          }
        : {}),
    };
    writeTx.objectStore(STORES.PROFILE).put(migratedProfile);

    // Seed two clean history entries if history is empty
    const today = new Date();
    const yesterday = new Date(today.getTime() - 86_400_000);
    const twoDaysAgo = new Date(today.getTime() - 2 * 86_400_000);
    const fmt = (d: Date) => d.toISOString().slice(0, 10);

    const historyStore = writeTx.objectStore(STORES.HISTORY);
    historyStore.put({
      date: fmt(twoDaysAgo),
      outfitId: 'seed-hist-1',
      outfitName: 'Minimal Monochrome',
      occasion: 'casual',
      itemIds: ['seed-cream-tee', 'seed-indigo-jeans', 'seed-white-sneakers'],
      feedback: 'up',
      loggedAt: twoDaysAgo.getTime(),
    } satisfies WornLogEntry);
    historyStore.put({
      date: fmt(yesterday),
      outfitId: 'seed-hist-2',
      outfitName: 'Structured Olive & Wool',
      occasion: 'work',
      itemIds: [
        'seed-olive-overshirt',
        'seed-charcoal-trousers',
        'seed-camel-trench',
        'seed-white-sneakers',
      ],
      feedback: 'up',
      loggedAt: yesterday.getTime(),
    } satisfies WornLogEntry);

    writeTx.objectStore(STORES.META).put({ key: 'seeded_v2', value: true });

    await new Promise<void>((res, rej) => {
      writeTx.oncomplete = () => res();
      writeTx.onerror = () => rej(writeTx.error);
    });
  }

  const readTx = db.transaction(
    [STORES.ITEMS, STORES.PROFILE, STORES.HISTORY, STORES.OUTFITS],
    'readonly'
  );
  const [items, rawProfile, history, outfits] = await Promise.all([
    txRequest<ClothingItem[]>(readTx.objectStore(STORES.ITEMS).getAll()),
    txRequest<UserProfile | undefined>(readTx.objectStore(STORES.PROFILE).get('default')),
    txRequest<WornLogEntry[]>(readTx.objectStore(STORES.HISTORY).getAll()),
    txRequest<OutfitSuggestion[]>(readTx.objectStore(STORES.OUTFITS).getAll()),
  ]);

  const profile: UserProfile = {
    ...DEFAULT_PROFILE,
    ...(rawProfile || {}),
    model: {
      ...DEFAULT_MODEL,
      ...(rawProfile?.model || {}),
    },
  };

  return {
    items: (items || []).sort((a, b) => b.createdAt - a.createdAt),
    profile,
    history: (history || []).sort((a, b) => b.date.localeCompare(a.date)),
    outfits: (outfits || []).sort((a, b) => b.createdAt - a.createdAt),
  };
}

export async function saveClothingItem(item: ClothingItem): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.ITEMS, 'readwrite');
  await txRequest(tx.objectStore(STORES.ITEMS).put(item));
}

export async function deleteClothingItem(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.ITEMS, 'readwrite');
  await txRequest(tx.objectStore(STORES.ITEMS).delete(id));
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.PROFILE, 'readwrite');
  await txRequest(tx.objectStore(STORES.PROFILE).put(profile));
}

export async function saveOutfit(outfit: OutfitSuggestion): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.OUTFITS, 'readwrite');
  await txRequest(tx.objectStore(STORES.OUTFITS).put(outfit));
}

export async function logWornOutfit(entry: WornLogEntry): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.HISTORY, 'readwrite');
  await txRequest(tx.objectStore(STORES.HISTORY).put(entry));
}

export async function getCachedTagsByHash(
  hash: string
): Promise<GeminiAnalyzedTags | null> {
  const db = await openDb();
  const tx = db.transaction(STORES.TAG_CACHE, 'readonly');
  const found = await txRequest<{ hash: string; tags: GeminiAnalyzedTags } | undefined>(
    tx.objectStore(STORES.TAG_CACHE).get(hash)
  );
  return found?.tags ?? null;
}

export async function setCachedTagsByHash(
  hash: string,
  tags: GeminiAnalyzedTags
): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.TAG_CACHE, 'readwrite');
  await txRequest(tx.objectStore(STORES.TAG_CACHE).put({ hash, tags }));
}

export async function getCachedModelRender(key: string): Promise<string | null> {
  const db = await openDb();
  const tx = db.transaction(STORES.MODEL_CACHE, 'readonly');
  const found = await txRequest<{ key: string; imageDataUrl: string } | undefined>(
    tx.objectStore(STORES.MODEL_CACHE).get(key)
  );
  return found?.imageDataUrl ?? null;
}

export async function setCachedModelRender(
  key: string,
  imageDataUrl: string
): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.MODEL_CACHE, 'readwrite');
  await txRequest(tx.objectStore(STORES.MODEL_CACHE).put({ key, imageDataUrl }));
}

export async function resetClosetToStarter(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(
    [STORES.ITEMS, STORES.OUTFITS, STORES.HISTORY, STORES.MODEL_CACHE, STORES.META],
    'readwrite'
  );
  tx.objectStore(STORES.ITEMS).clear();
  tx.objectStore(STORES.OUTFITS).clear();
  tx.objectStore(STORES.HISTORY).clear();
  tx.objectStore(STORES.MODEL_CACHE).clear();
  tx.objectStore(STORES.META).delete('seeded_v2');
  await new Promise<void>((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
