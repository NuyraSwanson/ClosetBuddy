import React, { useState } from 'react';
import {
  Cloud,
  CloudRain,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import {
  formatTemp,
  getEditorialWeatherNote,
  searchCities,
  type CitySearchResult,
} from '../services/weatherService';
import type { WeatherForecast } from '../types/closet';

interface WeatherWidgetProps {
  weather: WeatherForecast | null;
  tempUnit: 'C' | 'F';
  loading: boolean;
  error: string | null;
  onRefreshLocation: () => void;
  onSelectLocation: (loc: {
    locationName: string;
    latitude: number;
    longitude: number;
  }) => void;
  onUseGPS: () => void;
}

const QUICK_CITIES: Array<{
  locationName: string;
  latitude: number;
  longitude: number;
}> = [
  { locationName: 'London, UK', latitude: 51.5072, longitude: -0.1276 },
  { locationName: 'New York, US', latitude: 40.7128, longitude: -74.006 },
  { locationName: 'Tokyo, Japan', latitude: 35.6762, longitude: 139.6503 },
  { locationName: 'Paris, France', latitude: 48.8566, longitude: 2.3522 },
  { locationName: 'Toronto, Canada', latitude: 43.6532, longitude: -79.3832 },
  { locationName: 'Sydney, Australia', latitude: -33.8688, longitude: 151.2093 },
];

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({
  weather,
  tempUnit,
  loading,
  error,
  onRefreshLocation,
  onSelectLocation,
  onUseGPS,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CitySearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const note = getEditorialWeatherNote(weather, tempUnit);

  const WeatherGlyph = () => {
    if (!weather) return <Cloud className="w-5 h-5 text-[#6B6B6B]" />;
    if (weather.condition === 'sunny') {
      return <Sun className="w-5 h-5 text-[#111111] dark:text-[#F4F4F2]" />;
    }
    if (weather.condition === 'rainy' || weather.condition === 'stormy') {
      return <CloudRain className="w-5 h-5 text-[#1F3D36] dark:text-[#4E8C7D]" />;
    }
    if (weather.condition === 'windy') {
      return <Wind className="w-5 h-5 text-[#6B6B6B]" />;
    }
    return <Cloud className="w-5 h-5 text-[#6B6B6B]" />;
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      const found = await searchCities(query);
      setResults(found);
      if (found.length === 0) {
        setSearchError('No matching cities found.');
      }
    } catch {
      setSearchError('City lookup failed. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  const handlePickCity = (loc: {
    locationName: string;
    latitude: number;
    longitude: number;
  }) => {
    onSelectLocation(loc);
    setPickerOpen(false);
    setQuery('');
    setResults([]);
    setSearchError(null);
  };

  return (
    <>
      <div className="editorial-surface p-4 flex items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#0E0E0F] border border-[#E7E5E1] dark:border-[#2A2A2E] flex items-center justify-center shrink-0 mt-0.5">
            <WeatherGlyph />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="font-semibold tabular-nums text-[#111111] dark:text-[#F4F4F2]">
                {loading
                  ? 'Updating...'
                  : weather
                    ? formatTemp(weather.tempC, tempUnit)
                    : '--°'}
              </span>
              {weather && (
                <span className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] tabular-nums">
                  {weather.precipProb}% rain · {weather.windKph} km/h wind
                </span>
              )}
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="text-xs font-medium text-[#1F3D36] dark:text-[#4E8C7D] hover:underline inline-flex items-center gap-1"
              >
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {weather?.locationName || 'Select location'}
                </span>
              </button>
            </div>
            <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] leading-relaxed">
              {error ? error : note}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefreshLocation}
          aria-label="Refresh weather forecast"
          className="min-h-[40px] min-w-[40px] rounded-xl bg-white dark:bg-[#0E0E0F] border border-[#E7E5E1] dark:border-[#2A2A2E] flex items-center justify-center text-[#6B6B6B] hover:text-[#111111] dark:hover:text-[#F4F4F2] transition-colors shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {pickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="editorial-card w-full sm:max-w-md rounded-b-none sm:rounded-b-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-xl font-medium">
                  Weather Location
                </h2>
                <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF] mt-0.5">
                  Hourly forecasts inform outfit layering and outerwear.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close location picker"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onUseGPS();
                setPickerOpen(false);
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#1F3D36] dark:bg-[#4E8C7D] text-white dark:text-[#0E0E0F] text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <LocateFixed className="w-4 h-4" />
              <span>Use current GPS location</span>
            </button>

            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B6B6B]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search city..."
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] bg-[#F6F5F3] dark:bg-[#0E0E0F] text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="min-h-[44px] px-4 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] text-sm font-medium"
              >
                {searching ? '...' : 'Search'}
              </button>
            </form>

            {searchError && (
              <p className="text-xs text-[#6B6B6B] dark:text-[#9CA3AF]">
                {searchError}
              </p>
            )}

            {results.length > 0 && (
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {results.map((c, idx) => {
                  const label = `${c.name}${c.admin1 ? `, ${c.admin1}` : ''}, ${c.country}`;
                  return (
                    <button
                      key={`${c.name}-${c.latitude}-${idx}`}
                      type="button"
                      onClick={() =>
                        handlePickCity({
                          locationName: label,
                          latitude: c.latitude,
                          longitude: c.longitude,
                        })
                      }
                      className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#E7E5E1] dark:border-[#2A2A2E] text-left text-sm flex items-center justify-between hover:bg-[#F6F5F3] dark:hover:bg-[#0E0E0F]"
                    >
                      <span className="truncate">{label}</span>
                      <span className="text-xs font-medium text-[#1F3D36] dark:text-[#4E8C7D] shrink-0">
                        Select
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {QUICK_CITIES.map((city) => (
                <button
                  key={city.locationName}
                  type="button"
                  onClick={() => handlePickCity(city)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors ${
                    weather?.locationName === city.locationName
                      ? 'bg-[#1F3D36] text-white border-[#1F3D36] dark:bg-[#4E8C7D] dark:text-[#0E0E0F] dark:border-[#4E8C7D]'
                      : 'border-[#E7E5E1] dark:border-[#2A2A2E] text-[#6B6B6B] dark:text-[#9CA3AF]'
                  }`}
                >
                  {city.locationName}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
