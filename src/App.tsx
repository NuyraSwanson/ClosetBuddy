import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Moon, Plus, Shirt, Sparkles, Sun, User, X } from 'lucide-react';
import { ModelCustomizer } from './components/ModelCustomizer';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallBanner';
import { DEFAULT_PROFILE } from './data/seedCloset';
import {
  deleteClothingItem,
  initializeClosetStorage,
  logWornOutfit,
  resetClosetToStarter,
  saveClothingItem,
  saveOutfit,
  saveProfile,
} from './db/closetDb';
import { AddScreen, type CapturedQueueEntry } from './screens/AddScreen';
import { ClosetScreen } from './screens/ClosetScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { TodayScreen } from './screens/TodayScreen';
import { fetchOpenMeteoForecast } from './services/weatherService';
import type {
  ClothingItem,
  OutfitSuggestion,
  UserProfile,
  WeatherForecast,
  WornLogEntry,
} from './types/closet';

type TabId = 'today' | 'closet' | 'history' | 'me';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [showAddCamera, setShowAddCamera] = useState(false);
  const [showModelModal, setShowModelModal] = useState(false);
  const [reviewQueue, setReviewQueue] = useState<CapturedQueueEntry[] | null>(
    null
  );

  const [loadingDb, setLoadingDb] = useState(true);
  const [items, setItems] = useState<ClothingItem[]>([]);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [history, setHistory] = useState<WornLogEntry[]>([]);
  const [outfits, setOutfits] = useState<OutfitSuggestion[]>([]);
  const [isDarkResolved, setIsDarkResolved] = useState(false);

  const [weather, setWeather] = useState<WeatherForecast | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  // Sync themePreference ('system' | 'light' | 'dark') with <html> .dark class
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const dark =
        profile.themePreference === 'dark' ||
        (profile.themePreference === 'system' && mq.matches);
      setIsDarkResolved(dark);
      if (dark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', dark ? '#0E0E0F' : '#FFFFFF');
      }
    };

    applyTheme();
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [profile.themePreference]);

  const refreshWeather = useCallback(
    async (
      lat?: number,
      lon?: number,
      locName?: string,
      targetIso?: string
    ) => {
      const useLat = lat ?? profile.latitude ?? 51.5072;
      const useLon = lon ?? profile.longitude ?? -0.1276;
      const useName = locName ?? profile.locationName ?? 'London, UK';

      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const forecast = await fetchOpenMeteoForecast(
          useLat,
          useLon,
          useName,
          targetIso
        );
        setWeather(forecast);
      } catch {
        setWeatherError('Forecast temporarily unavailable.');
      } finally {
        setWeatherLoading(false);
      }
    },
    [profile.latitude, profile.longitude, profile.locationName]
  );

  // Initialize IndexedDB & fetch initial weather
  useEffect(() => {
    let mounted = true;
    initializeClosetStorage()
      .then((data) => {
        if (!mounted) return;
        setItems(data.items);
        setProfile(data.profile);
        setHistory(data.history);
        setOutfits(data.outfits);
        setLoadingDb(false);
        refreshWeather(
          data.profile.latitude,
          data.profile.longitude,
          data.profile.locationName
        );
      })
      .catch((err) => {
        console.error('Failed to init IndexedDB:', err);
        setLoadingDb(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleRequestBrowserLocation = () => {
    if (!navigator.geolocation) {
      setWeatherError('Geolocation is unavailable; select a city instead.');
      return;
    }
    setWeatherLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextProfile: UserProfile = {
          ...profile,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          locationName: 'Current Location',
        };
        setProfile(nextProfile);
        await saveProfile(nextProfile);
        await refreshWeather(
          pos.coords.latitude,
          pos.coords.longitude,
          'Current Location'
        );
      },
      () => {
        setWeatherLoading(false);
        setWeatherError('Location access declined. Using your saved city.');
      },
      { timeout: 8000 }
    );
  };

  const handleUpdateProfile = async (next: UserProfile) => {
    const locationChanged =
      next.latitude !== profile.latitude ||
      next.longitude !== profile.longitude;
    setProfile(next);
    await saveProfile(next);
    if (locationChanged) {
      refreshWeather(next.latitude, next.longitude, next.locationName);
    }
  };

  const handleSaveNewItem = async (item: ClothingItem) => {
    setItems((prev) => [item, ...prev]);
    await saveClothingItem(item);
  };

  const handleUpdateItem = async (item: ClothingItem) => {
    setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
    await saveClothingItem(item);
  };

  const handleDeleteItem = async (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    await deleteClothingItem(id);
  };

  const handleWearOutfit = async (outfit: OutfitSuggestion) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const entry: WornLogEntry = {
      date: todayStr,
      outfitId: outfit.id,
      outfitName: outfit.name,
      occasion: outfit.occasion,
      itemIds: outfit.itemIds,
      feedback: outfit.feedback,
      loggedAt: Date.now(),
    };

    await saveOutfit(outfit);
    await logWornOutfit(entry);

    setOutfits((prev) => [outfit, ...prev.filter((o) => o.id !== outfit.id)]);
    setHistory((prev) => [
      entry,
      ...prev.filter((h) => h.date !== entry.date),
    ]);

    const updatedItems = items.map((item) =>
      outfit.itemIds.includes(item.id)
        ? { ...item, wearCount: item.wearCount + 1, lastWornAt: Date.now() }
        : item
    );
    setItems(updatedItems);
    for (const item of updatedItems) {
      if (outfit.itemIds.includes(item.id)) {
        await saveClothingItem(item);
      }
    }
  };

  const handleFeedbackOutfit = async (
    outfitId: string,
    feedback: 'up' | 'down'
  ) => {
    const existing = outfits.find((o) => o.id === outfitId);
    if (existing) {
      const updated = { ...existing, feedback };
      await saveOutfit(updated);
      setOutfits((prev) =>
        prev.map((o) => (o.id === outfitId ? updated : o))
      );
    }
    const matchingHistory = history.find((h) => h.outfitId === outfitId);
    if (matchingHistory) {
      const updatedLog = { ...matchingHistory, feedback };
      await logWornOutfit(updatedLog);
      setHistory((prev) =>
        prev.map((h) => (h.date === updatedLog.date ? updatedLog : h))
      );
    }
  };

  const handleUpdateHistoryFeedback = async (
    date: string,
    feedback: 'up' | 'down'
  ) => {
    const target = history.find((h) => h.date === date);
    if (!target) return;
    const updated = { ...target, feedback };
    await logWornOutfit(updated);
    setHistory((prev) => prev.map((h) => (h.date === date ? updated : h)));
  };

  const handleResetDemoCloset = async () => {
    await resetClosetToStarter();
    const fresh = await initializeClosetStorage();
    setItems(fresh.items);
    setProfile(fresh.profile);
    setHistory(fresh.history);
    setOutfits(fresh.outfits);
    setActiveTab('closet');
  };

  if (loadingDb) {
    return (
      <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#0E0E0F] text-[#111111] dark:text-[#F4F4F2] flex flex-col items-center justify-center gap-3 p-6">
        <div className="w-8 h-8 rounded-full border-2 border-[#E7E5E1] dark:border-[#2A2A2E] border-t-[#1F3D36] dark:border-t-[#4E8C7D] animate-spin" />
        <p className="font-editorial text-xl font-medium">Closet Buddy</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111] dark:bg-[#0E0E0F] dark:text-[#F4F4F2] pb-24">
      <OfflineIndicator />

      {/* Clean Minimal Top Header */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[#FFFFFF]/90 dark:bg-[#0E0E0F]/90 border-b border-[#E7E5E1] dark:border-[#2A2A2E]">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setReviewQueue(null);
              setActiveTab('today');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="font-editorial text-xl font-medium tracking-tight">
              Closet Buddy
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline text-xs text-[#6B6B6B] dark:text-[#9CA3AF] tabular-nums mr-1">
              {items.length} {items.length === 1 ? 'item' : 'items'} in your closet
            </span>
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() =>
                handleUpdateProfile({
                  ...profile,
                  themePreference: isDarkResolved ? 'light' : 'dark',
                })
              }
              aria-label="Toggle light or dark mode"
              className="min-h-[36px] min-w-[36px] rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-white dark:bg-[#18181A] flex items-center justify-center hover:bg-[#F6F5F3] dark:hover:bg-[#232327] transition-colors"
            >
              {isDarkResolved ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 pt-6">
        {reviewQueue ? (
          <ReviewScreen
            entries={reviewQueue}
            onSaveItem={handleSaveNewItem}
            onFinishAll={() => {
              setReviewQueue(null);
              setActiveTab('closet');
            }}
          />
        ) : activeTab === 'today' ? (
          <TodayScreen
            items={items}
            profile={profile}
            history={history}
            weather={weather}
            weatherLoading={weatherLoading}
            weatherError={weatherError}
            onRefreshWeather={(iso) =>
              refreshWeather(
                profile.latitude,
                profile.longitude,
                profile.locationName,
                iso
              )
            }
            onSelectLocation={(loc) =>
              handleUpdateProfile({
                ...profile,
                locationName: loc.locationName,
                latitude: loc.latitude,
                longitude: loc.longitude,
              })
            }
            onUseGPS={handleRequestBrowserLocation}
            onWearOutfit={handleWearOutfit}
            onFeedbackOutfit={handleFeedbackOutfit}
            onGoToAdd={() => setShowAddCamera(true)}
            onOpenModelSetup={() => setShowModelModal(true)}
          />
        ) : activeTab === 'closet' ? (
          <ClosetScreen
            items={items}
            onUpdateItem={handleUpdateItem}
            onDeleteItem={handleDeleteItem}
            onGoToAdd={() => setShowAddCamera(true)}
          />
        ) : activeTab === 'history' ? (
          <HistoryScreen
            items={items}
            history={history}
            profile={profile}
            onUpdateHistoryFeedback={handleUpdateHistoryFeedback}
          />
        ) : (
          <ProfileScreen
            profile={profile}
            itemCount={items.length}
            onUpdateProfile={handleUpdateProfile}
            onRequestBrowserLocation={handleRequestBrowserLocation}
            onResetDemoCloset={handleResetDemoCloset}
          />
        )}
      </main>

      {/* Full-Screen Camera Add Modal */}
      {showAddCamera && (
        <AddScreen
          onCancel={() => setShowAddCamera(false)}
          onFinishBatch={(entries) => {
            setShowAddCamera(false);
            if (entries.length > 0) {
              setReviewQueue(entries);
            }
          }}
        />
      )}

      {/* Your Model Setup / Quick Edit Modal */}
      {showModelModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <div className="editorial-card w-full sm:max-w-3xl rounded-b-none sm:rounded-b-2xl p-6 space-y-5 my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-editorial text-2xl font-medium">
                  Your Model
                </h2>
                <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] mt-0.5">
                  Personalize your figure for Instant Previews and Studio renders.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModelModal(false)}
                aria-label="Close model setup"
                className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ModelCustomizer
              model={profile.model}
              onChange={(model) => handleUpdateProfile({ ...profile, model })}
              showSaveButton
              onSaveComplete={() => setShowModelModal(false)}
            />
          </div>
        </div>
      )}

      {/* Editorial Bottom Tab Bar */}
      {!showAddCamera && !reviewQueue && (
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 inset-x-0 z-40 bg-[#FFFFFF]/95 dark:bg-[#0E0E0F]/95 backdrop-blur-md border-t border-[#E7E5E1] dark:border-[#2A2A2E]"
        >
          <div className="max-w-lg mx-auto px-2 h-16 grid grid-cols-5 items-center">
            <button
              type="button"
              onClick={() => setActiveTab('today')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                activeTab === 'today'
                  ? 'text-[#1F3D36] dark:text-[#4E8C7D]'
                  : 'text-[#6B6B6B] dark:text-[#9CA3AF]'
              }`}
            >
              <Sparkles className="w-5 h-5 stroke-[1.75]" />
              <span className="text-[11px] font-medium leading-none">
                Today
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('closet')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                activeTab === 'closet'
                  ? 'text-[#1F3D36] dark:text-[#4E8C7D]'
                  : 'text-[#6B6B6B] dark:text-[#9CA3AF]'
              }`}
            >
              <Shirt className="w-5 h-5 stroke-[1.75]" />
              <span className="text-[11px] font-medium leading-none">
                Closet
              </span>
            </button>

            {/* Clean Accent Add Circle */}
            <div className="flex flex-col items-center justify-center">
              <button
                type="button"
                onClick={() => setShowAddCamera(true)}
                aria-label="Add garment"
                className="w-11 h-11 rounded-full bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] flex items-center justify-center hover:opacity-90 transition-opacity"
              >
                <Plus className="w-5 h-5 stroke-[2]" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                activeTab === 'history'
                  ? 'text-[#1F3D36] dark:text-[#4E8C7D]'
                  : 'text-[#6B6B6B] dark:text-[#9CA3AF]'
              }`}
            >
              <Calendar className="w-5 h-5 stroke-[1.75]" />
              <span className="text-[11px] font-medium leading-none">
                History
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('me')}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                activeTab === 'me'
                  ? 'text-[#1F3D36] dark:text-[#4E8C7D]'
                  : 'text-[#6B6B6B] dark:text-[#9CA3AF]'
              }`}
            >
              <User className="w-5 h-5 stroke-[1.75]" />
              <span className="text-[11px] font-medium leading-none">
                Me
              </span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
