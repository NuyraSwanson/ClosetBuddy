import type { WeatherForecast } from '../types/closet';

function interpretWeatherCode(
  code: number,
  tempC: number,
  precipProb: number,
  rainMm: number,
  windKph: number
): { condition: WeatherForecast['condition']; summary: string } {
  if (code >= 95) {
    return { condition: 'stormy', summary: 'Thunderstorms expected' };
  }
  if (
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82) ||
    rainMm >= 0.4 ||
    precipProb >= 55
  ) {
    return { condition: 'rainy', summary: 'Light rain expected' };
  }
  if (code >= 71 && code <= 77) {
    return { condition: 'cold', summary: 'Snow and cold air' };
  }
  if (tempC < 10) {
    return { condition: 'cold', summary: 'Cool temperatures' };
  }
  if (windKph >= 28) {
    return { condition: 'windy', summary: 'Windy conditions' };
  }
  if (code === 0 || code === 1) {
    return { condition: 'sunny', summary: tempC >= 24 ? 'Warm and clear' : 'Clear skies' };
  }
  return { condition: 'cloudy', summary: 'Partly cloudy' };
}

export async function fetchOpenMeteoForecast(
  latitude: number,
  longitude: number,
  locationName: string,
  targetDateTime?: string
): Promise<WeatherForecast> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set(
    'current',
    'temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m'
  );
  url.searchParams.set(
    'hourly',
    'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m'
  );
  url.searchParams.set('forecast_days', '3');
  url.searchParams.set('timezone', 'auto');

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error('Could not reach Open-Meteo weather service.');
  }

  const data = await res.json();

  let tempC = Number(data.current?.temperature_2m ?? 18);
  let feelsLikeC = Number(data.current?.apparent_temperature ?? tempC);
  let rainMm = Number(data.current?.precipitation ?? 0);
  let windKph = Number(data.current?.wind_speed_10m ?? 8);
  let weatherCode = Number(data.current?.weather_code ?? 1);
  let precipProb = 0;

  const hourlyTimes: string[] = data.hourly?.time || [];
  if (hourlyTimes.length > 0) {
    let idx = 0;
    if (targetDateTime) {
      const targetMs = new Date(targetDateTime).getTime();
      let bestDiff = Infinity;
      hourlyTimes.forEach((iso, i) => {
        const diff = Math.abs(new Date(iso).getTime() - targetMs);
        if (diff < bestDiff) {
          bestDiff = diff;
          idx = i;
        }
      });
    } else {
      const nowIsoPrefix = new Date().toISOString().slice(0, 13);
      const found = hourlyTimes.findIndex((t) => t.startsWith(nowIsoPrefix));
      idx = found >= 0 ? found : 0;
    }

    tempC = Number(data.hourly?.temperature_2m?.[idx] ?? tempC);
    feelsLikeC = Number(data.hourly?.apparent_temperature?.[idx] ?? tempC);
    precipProb = Number(data.hourly?.precipitation_probability?.[idx] ?? 0);
    rainMm = Number(data.hourly?.precipitation?.[idx] ?? rainMm);
    weatherCode = Number(data.hourly?.weather_code?.[idx] ?? weatherCode);
    windKph = Number(data.hourly?.wind_speed_10m?.[idx] ?? windKph);
  }

  const { condition, summary } = interpretWeatherCode(
    weatherCode,
    tempC,
    precipProb,
    rainMm,
    windKph
  );

  return {
    locationName,
    tempC: Math.round(tempC),
    feelsLikeC: Math.round(feelsLikeC),
    precipProb: Math.round(precipProb),
    rainMm: Number(rainMm.toFixed(1)),
    windKph: Math.round(windKph),
    weatherCode,
    condition,
    summary,
    fetchedAt: Date.now(),
  };
}

export interface CitySearchResult {
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export async function searchCities(query: string): Promise<CitySearchResult[]> {
  if (!query.trim()) return [];
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', query.trim());
  url.searchParams.set('count', '5');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const res = await fetch(url.toString());
  if (!res.ok) return [];
  const data = await res.json();
  return (data.results || []).map((r: Record<string, unknown>) => ({
    name: String(r.name),
    country: String(r.country || ''),
    admin1: r.admin1 ? String(r.admin1) : undefined,
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
  }));
}

export function formatTemp(tempC: number, unit: 'C' | 'F'): string {
  if (unit === 'F') {
    return `${Math.round((tempC * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}

export function getEditorialWeatherNote(
  weather: WeatherForecast | null,
  unit: 'C' | 'F'
): string {
  if (!weather) {
    return 'Select a city or enable location to tailor outfits to local conditions.';
  }
  if (weather.condition === 'rainy' || weather.condition === 'stormy') {
    return `${weather.summary} (${weather.precipProb}% chance). A waterproof layer is recommended.`;
  }
  if (weather.tempC < 12) {
    return `${formatTemp(weather.tempC, unit)} and crisp. A jacket or coat is recommended.`;
  }
  if (weather.tempC > 26) {
    return `${formatTemp(weather.tempC, unit)} and warm. Light, breathable fabrics are prioritized.`;
  }
  if (weather.condition === 'windy') {
    return `Breezy at ${weather.windKph} km/h. Structured outerwear works well.`;
  }
  return `${weather.summary} at ${formatTemp(weather.tempC, unit)}.`;
}
