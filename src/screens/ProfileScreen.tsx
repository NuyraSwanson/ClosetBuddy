import React, { useState } from 'react';
import { MapPin, Monitor, Moon, RotateCcw, Search, Sun } from 'lucide-react';
import { ModelCustomizer } from '../components/ModelCustomizer';
import { PWAInstallButton } from '../components/PWAInstallBanner';
import { searchCities, type CitySearchResult } from '../services/weatherService';
import {
  CATEGORY_OPTIONS,
  COLOR_SWATCHES,
  type ClothingCategory,
  type UserProfile,
} from '../types/closet';

interface ProfileScreenProps {
  profile: UserProfile;
  itemCount: number;
  onUpdateProfile: (next: UserProfile) => void;
  onRequestBrowserLocation: () => void;
  onResetDemoCloset: () => void;
}

const STYLE_VIBES = [
  'Minimal',
  'Smart Casual',
  'Relaxed',
  'Tailored',
  'Streetwear',
  'Classic',
  'Monochrome',
  'Sporty',
  'Layered',
];

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  itemCount,
  onUpdateProfile,
  onRequestBrowserLocation,
  onResetDemoCloset,
}) => {
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<CitySearchResult[]>([]);
  const [searchingCity, setSearchingCity] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const toggleArrayItem = <T extends string>(arr: T[], val: T): T[] =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const handleCitySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityQuery.trim()) return;
    setSearchingCity(true);
    try {
      const results = await searchCities(cityQuery);
      setCityResults(results);
    } finally {
      setSearchingCity(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight">
            Me
          </h1>
          <p className="text-sm text-[#6B6B6B] dark:text-[#9CA3AF] mt-1 tabular-nums">
            {itemCount} {itemCount === 1 ? 'item' : 'items'} in your closet
          </p>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton compact />
        </div>
      </div>

      {/* My Model Customization Section */}
      <section className="editorial-card p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-editorial text-2xl font-medium">My Model</h2>
          <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] mt-0.5">
            Customize skin tone, proportions, frame, and hair for outfit previews.
          </p>
        </div>
        <ModelCustomizer
          model={profile.model}
          onChange={(model) => onUpdateProfile({ ...profile, model })}
        />
      </section>

      {/* Style Profile & Weather Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 editorial-card p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-editorial text-xl font-medium">
              Style profile
            </h2>
            {/* Theme Selector */}
            <div
              role="group"
              aria-label="Theme preference"
              className="inline-flex p-1 rounded-xl bg-[#F6F5F3] dark:bg-[#0E0E0F] border border-[#E7E5E1] dark:border-[#2A2A2E]"
            >
              {(
                [
                  { id: 'system', label: 'Auto', Icon: Monitor },
                  { id: 'light', label: 'Light', Icon: Sun },
                  { id: 'dark', label: 'Dark', Icon: Moon },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = profile.themePreference === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      onUpdateProfile({ ...profile, themePreference: id })
                    }
                    className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                      active
                        ? 'bg-white dark:bg-[#18181A] text-[#111111] dark:text-[#F4F4F2] shadow-xs'
                        : 'text-[#6B6B6B] dark:text-[#9CA3AF]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-name-input"
              className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF]"
            >
              Display name
            </label>
            <input
              id="profile-name-input"
              type="text"
              value={profile.displayName}
              onChange={(e) =>
                onUpdateProfile({ ...profile, displayName: e.target.value })
              }
              className="mt-1.5 w-full min-h-[42px] px-3.5 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-[#F6F5F3] dark:bg-[#0E0E0F] text-sm font-medium"
            />
          </div>

          <div>
            <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-2">
              Style direction
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STYLE_VIBES.map((vibe) => {
                const active = profile.styleVibes.includes(vibe);
                return (
                  <button
                    key={vibe}
                    type="button"
                    onClick={() =>
                      onUpdateProfile({
                        ...profile,
                        styleVibes: toggleArrayItem(profile.styleVibes, vibe),
                      })
                    }
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F] dark:border-[#4E8C7D]'
                        : 'border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B] dark:text-[#9CA3AF]'
                    }`}
                  >
                    {vibe}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-0.5">
              Categories in rotation
            </p>
            <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] mb-2">
              Include any garment types you wear.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_OPTIONS.map((cat) => {
                const active = profile.enabledCategories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      const next = toggleArrayItem<ClothingCategory>(
                        profile.enabledCategories,
                        cat.id
                      );
                      if (next.length > 0) {
                        onUpdateProfile({ ...profile, enabledCategories: next });
                      }
                    }}
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F4F4F2] dark:text-[#111111]'
                        : 'border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B] dark:text-[#9CA3AF] opacity-70'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Location, Units & Color Palette */}
        <div className="lg:col-span-6 space-y-6">
          <div className="editorial-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial text-xl font-medium">
                Weather &amp; units
              </h2>
              <div className="inline-flex p-1 rounded-xl bg-[#F6F5F3] dark:bg-[#0E0E0F] border border-[#E7E5E1] dark:border-[#2A2A2E]">
                {(['C', 'F'] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => onUpdateProfile({ ...profile, tempUnit: unit })}
                    className={`min-h-[32px] px-3.5 rounded-lg text-xs font-medium transition-colors ${
                      profile.tempUnit === unit
                        ? 'bg-white dark:bg-[#18181A] text-[#111111] dark:text-[#F4F4F2] shadow-xs'
                        : 'text-[#6B6B6B] dark:text-[#9CA3AF]'
                    }`}
                  >
                    °{unit}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 editorial-surface px-3.5 py-2.5">
              <span className="text-sm font-medium inline-flex items-center gap-2 truncate">
                <MapPin className="w-4 h-4 shrink-0 text-[#1F3D36] dark:text-[#4E8C7D]" />
                <span className="truncate">{profile.locationName}</span>
              </span>
              <button
                type="button"
                onClick={onRequestBrowserLocation}
                className="min-h-[36px] px-3 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-white dark:bg-[#18181A] text-xs font-medium whitespace-nowrap shrink-0"
              >
                Use GPS
              </button>
            </div>

            <form onSubmit={handleCitySearch} className="flex gap-2">
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Search city (e.g. London, Tokyo, Brooklyn)..."
                aria-label="Search city"
                className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-[#F6F5F3] dark:bg-[#0E0E0F] text-sm"
              />
              <button
                type="submit"
                disabled={searchingCity}
                className="min-h-[42px] px-4 rounded-xl bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Search className="w-4 h-4" />
                <span>{searchingCity ? '...' : 'Find'}</span>
              </button>
            </form>

            {cityResults.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {cityResults.map((c, idx) => (
                  <button
                    key={`${c.name}-${idx}`}
                    type="button"
                    onClick={() => {
                      onUpdateProfile({
                        ...profile,
                        locationName: `${c.name}${c.admin1 ? `, ${c.admin1}` : ''}, ${c.country}`,
                        latitude: c.latitude,
                        longitude: c.longitude,
                      });
                      setCityResults([]);
                      setCityQuery('');
                    }}
                    className="min-h-[34px] px-3 rounded-xl text-xs font-medium border border-[#E7E5E1] dark:border-[#2A2A2E] bg-[#F6F5F3] dark:bg-[#0E0E0F] hover:border-[#1F3D36]"
                  >
                    {c.name}, {c.country}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="editorial-card p-5 space-y-4">
            <h2 className="font-editorial text-xl font-medium">
              Color preferences
            </h2>
            <div>
              <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-2">
                Preferred tones
              </p>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.map((sw) => {
                  const active = profile.lovedColors.includes(sw.name);
                  return (
                    <button
                      key={sw.name}
                      type="button"
                      onClick={() =>
                        onUpdateProfile({
                          ...profile,
                          lovedColors: toggleArrayItem(profile.lovedColors, sw.name),
                          avoidedColors: profile.avoidedColors.filter(
                            (c) => c !== sw.name
                          ),
                        })
                      }
                      className={`min-h-[34px] px-2.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 ${
                        active
                          ? 'border-[#1F3D36] bg-[#1F3D36]/10 dark:border-[#4E8C7D]'
                          : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-[#E7E5E1]"
                        style={{ backgroundColor: sw.hex }}
                      />
                      {sw.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] mb-2">
                Avoid
              </p>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.map((sw) => {
                  const active = profile.avoidedColors.includes(sw.name);
                  return (
                    <button
                      key={sw.name}
                      type="button"
                      onClick={() =>
                        onUpdateProfile({
                          ...profile,
                          avoidedColors: toggleArrayItem(
                            profile.avoidedColors,
                            sw.name
                          ),
                          lovedColors: profile.lovedColors.filter(
                            (c) => c !== sw.name
                          ),
                        })
                      }
                      className={`min-h-[34px] px-2.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 ${
                        active
                          ? 'border-[#111111] bg-[#111111] text-white dark:bg-[#F4F4F2] dark:text-[#111111]'
                          : 'border-[#E7E5E1] dark:border-[#2A2A2E]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-[#E7E5E1]"
                        style={{ backgroundColor: sw.hex }}
                      />
                      {sw.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reset Starter Closet */}
      <div className="flex justify-end">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="min-h-[40px] px-3 text-xs font-medium text-[#6B6B6B] dark:text-[#9CA3AF] hover:text-[#111111] dark:hover:text-[#F4F4F2] inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore starter closet</span>
          </button>
        ) : (
          <div className="editorial-card px-4 py-2 flex items-center gap-3">
            <span className="text-xs font-medium">Reset to starter items?</span>
            <button
              type="button"
              onClick={() => {
                setConfirmReset(false);
                onResetDemoCloset();
              }}
              className="min-h-[32px] px-3 rounded-lg bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] text-xs font-medium"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[32px] px-2.5 text-xs font-medium text-[#6B6B6B]"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
