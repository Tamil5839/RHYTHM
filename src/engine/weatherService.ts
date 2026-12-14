import type {
  ComputedPhase,
  LocationConfig,
  SolarTimes,
  WeatherData,
} from '../types/rhythm';
import { formatClockTime, modDay } from './timeMath';

const WEATHER_CACHE_KEY = 'rhythm_weather_cache_v1';
const WEATHER_STALE_MS = 20 * 60 * 1000; // 20 minutes

/**
 * Pure astronomical NOAA sunrise/sunset calculation for any latitude/longitude.
 * Guarantees accurate local solar arcs and living sky lighting even 100% offline.
 */
export function computeSolarTimes(
  latitude: number,
  longitude: number,
  date: Date = new Date(),
): SolarTimes {
  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diff / 86_400_000);

  const degToRad = (d: number) => (d * Math.PI) / 180;
  const radToDeg = (r: number) => (r * 180) / Math.PI;

  // Fractional year in radians
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);

  // Equation of time (minutes)
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  // Solar declination angle (radians)
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const latRad = degToRad(latitude);
  const zenith = degToRad(90.833);

  const cosHa =
    Math.cos(zenith) / (Math.cos(latRad) * Math.cos(decl)) -
    Math.tan(latRad) * Math.tan(decl);

  // Handle polar edge cases gracefully
  const clampedCosHa = Math.max(-0.99, Math.min(0.99, cosHa));
  const haDeg = radToDeg(Math.acos(clampedCosHa));

  // Local UTC offset in minutes (getTimezoneOffset is inverted: IST +5:30 -> -330)
  // If viewing Bengaluru from a different browser TZ, estimate solar timezone from longitude if needed,
  // otherwise use browser local offset when near user's timezone.
  const browserTzOffsetMin = -date.getTimezoneOffset();
  const approxLonOffsetMin = Math.round(longitude / 15) * 60;
  const tzOffsetMin =
    Math.abs(browserTzOffsetMin - approxLonOffsetMin) <= 150
      ? browserTzOffsetMin
      : latitude >= 6 && latitude <= 38 && longitude >= 68 && longitude <= 98
        ? 330 // India Standard Time (+5:30)
        : approxLonOffsetMin;

  const solarNoonMin = modDay(720 - 4 * longitude - eqTime + tzOffsetMin);
  const sunriseMin = modDay(solarNoonMin - 4 * haDeg);
  const sunsetMin = modDay(solarNoonMin + 4 * haDeg);
  const daylightMin = Math.round(8 * haDeg);

  return {
    sunriseMin: Math.round(sunriseMin),
    sunsetMin: Math.round(sunsetMin),
    daylightMin,
    solarNoonMin: Math.round(solarNoonMin),
  };
}

/** Map WMO Weather interpretation code to human label & icon key */
export function interpretWmoCode(
  code: number,
  isDay: boolean,
): { label: string; iconKey: WeatherData['iconKey'] } {
  if (code === 0) {
    return {
      label: isDay ? 'Clear sky' : 'Clear night',
      iconKey: isDay ? 'clear-day' : 'clear-night',
    };
  }
  if (code === 1) {
    return {
      label: isDay ? 'Mostly clear' : 'Mostly clear',
      iconKey: isDay ? 'partly-cloudy-day' : 'partly-cloudy-night',
    };
  }
  if (code === 2) {
    return {
      label: 'Partly cloudy',
      iconKey: isDay ? 'partly-cloudy-day' : 'partly-cloudy-night',
    };
  }
  if (code === 3) {
    return { label: 'Overcast', iconKey: 'cloudy' };
  }
  if (code === 45 || code === 48) {
    return { label: 'Misty', iconKey: 'fog' };
  }
  if (code >= 51 && code <= 57) {
    return { label: 'Light drizzle', iconKey: 'drizzle' };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: code >= 65 || code === 82 ? 'Heavy rain' : 'Rain', iconKey: 'rain' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: 'Snow', iconKey: 'snow' };
  }
  if (code >= 95) {
    return { label: 'Thunderstorm', iconKey: 'storm' };
  }
  return {
    label: isDay ? 'Fair' : 'Calm',
    iconKey: isDay ? 'partly-cloudy-day' : 'partly-cloudy-night',
  };
}

function parseIsoLocalMinutes(isoString: string | undefined, fallbackMin: number): number {
  if (!isoString) return fallbackMin;
  const timePart = isoString.split('T')[1];
  if (!timePart) return fallbackMin;
  const [hStr, mStr] = timePart.split(':');
  const h = Number.parseInt(hStr ?? '', 10);
  const m = Number.parseInt(mStr ?? '', 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return fallbackMin;
  return modDay(h * 60 + m);
}

interface CachedWeatherRecord {
  key: string;
  data: WeatherData;
}

function locationCacheKey(loc: LocationConfig): string {
  return `${loc.latitude.toFixed(2)},${loc.longitude.toFixed(2)}`;
}

export function loadCachedWeather(loc: LocationConfig): WeatherData | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedWeatherRecord;
    if (parsed.key !== locationCacheKey(loc)) return null;
    return { ...parsed.data, isCached: true };
  } catch {
    return null;
  }
}

export function saveCachedWeather(loc: LocationConfig, data: WeatherData): void {
  try {
    const record: CachedWeatherRecord = {
      key: locationCacheKey(loc),
      data: { ...data, isCached: false },
    };
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(record));
  } catch {
    // Ignore quota errors in private browsing
  }
}

export function isWeatherCacheFresh(data: WeatherData | null): boolean {
  if (!data) return false;
  return Date.now() - data.fetchedAt < WEATHER_STALE_MS;
}

function parseAmPmTimeToMin(value: string | undefined, fallbackMin: number): number {
  if (!value) return fallbackMin;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return fallbackMin;
  let hours = Number.parseInt(match[1], 10);
  const mins = Number.parseInt(match[2], 10);
  const meridiem = match[3].toUpperCase();
  if (meridiem === 'PM' && hours !== 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return modDay(hours * 60 + mins);
}

function interpretWttrCode(
  code: number,
  desc: string,
  isDay: boolean,
): { label: string; iconKey: WeatherData['iconKey'] } {
  const lower = desc.toLowerCase();
  if (lower.includes('thunder')) return { label: 'Thunderstorm', iconKey: 'storm' };
  if (lower.includes('snow') || lower.includes('sleet') || lower.includes('blizzard')) {
    return { label: 'Snow', iconKey: 'snow' };
  }
  if (lower.includes('drizzle')) return { label: 'Light drizzle', iconKey: 'drizzle' };
  if (lower.includes('rain') || lower.includes('shower')) {
    return { label: lower.includes('heavy') ? 'Heavy rain' : 'Rain', iconKey: 'rain' };
  }
  if (lower.includes('fog') || lower.includes('mist') || lower.includes('haze')) {
    return { label: 'Misty', iconKey: 'fog' };
  }
  if (code === 113 || lower.includes('sunny') || lower.includes('clear')) {
    return {
      label: isDay ? 'Clear sky' : 'Clear night',
      iconKey: isDay ? 'clear-day' : 'clear-night',
    };
  }
  if (code === 116 || lower.includes('partly')) {
    return {
      label: 'Partly cloudy',
      iconKey: isDay ? 'partly-cloudy-day' : 'partly-cloudy-night',
    };
  }
  if (code === 119 || code === 122 || lower.includes('cloud') || lower.includes('overcast')) {
    return { label: 'Overcast', iconKey: 'cloudy' };
  }
  return {
    label: desc || (isDay ? 'Fair' : 'Calm'),
    iconKey: isDay ? 'partly-cloudy-day' : 'partly-cloudy-night',
  };
}

async function fetchWttrFallback(
  location: LocationConfig,
  signal?: AbortSignal,
): Promise<WeatherData> {
  const coord = `${location.latitude.toFixed(3)},${location.longitude.toFixed(3)}`;
  const res = await fetch(`https://wttr.in/${encodeURIComponent(coord)}?format=j1`, {
    signal,
  });
  if (!res.ok) {
    throw new Error(`Fallback weather failed (${res.status})`);
  }

  const json = await res.json();
  const current = json.current_condition?.[0] ?? {};
  const today = json.weather?.[0] ?? {};
  const astro = today.astronomy?.[0] ?? {};
  const fallbackSolar = computeSolarTimes(location.latitude, location.longitude);

  const sunriseMin = parseAmPmTimeToMin(astro.sunrise, fallbackSolar.sunriseMin);
  const sunsetMin = parseAmPmTimeToMin(astro.sunset, fallbackSolar.sunsetMin);
  const daylightMin = Math.max(60, sunsetMin - sunriseMin);

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const isDay = nowMin >= sunriseMin && nowMin <= sunsetMin;

  const desc = current.weatherDesc?.[0]?.value ?? '';
  const code = Number.parseInt(current.weatherCode ?? '113', 10);
  const { label, iconKey } = interpretWttrCode(code, desc, isDay);

  const tempC = Number.parseFloat(current.temp_C ?? '24');
  const feelsC = Number.parseFloat(current.FeelsLikeC ?? String(tempC));
  const uv = Number.parseFloat(current.uvIndex ?? '0');

  // Compute max rain chance from hourly slots if available
  const hourly = Array.isArray(today.hourly) ? today.hourly : [];
  const rainProb = hourly.reduce((maxVal: number, slot: { chanceofrain?: string }) => {
    const p = Number.parseInt(slot.chanceofrain ?? '0', 10);
    return Number.isNaN(p) ? maxVal : Math.max(maxVal, p);
  }, 0);

  return {
    temperatureC: Math.round(Number.isNaN(tempC) ? 24 : tempC),
    apparentTemperatureC: Math.round(Number.isNaN(feelsC) ? 24 : feelsC),
    humidity: Number.parseInt(current.humidity ?? '55', 10) || 55,
    weatherCode: Number.isNaN(code) ? 0 : code,
    conditionLabel: label,
    iconKey,
    cloudCover: Number.parseInt(current.cloudcover ?? '20', 10) || 0,
    windSpeedKmh: Number.parseInt(current.windspeedKmph ?? '8', 10) || 0,
    uvIndex: Number.isNaN(uv) ? 0 : uv,
    uvMax: Number.parseFloat(today.uvIndex ?? String(uv)) || uv,
    tempMinC: Number.parseInt(today.mintempC ?? String(Math.round(tempC - 4)), 10),
    tempMaxC: Number.parseInt(today.maxtempC ?? String(Math.round(tempC + 4)), 10),
    precipitationProb: rainProb,
    isDay,
    sunriseMin,
    sunsetMin,
    daylightMin,
    fetchedAt: Date.now(),
    locationName: location.name,
    isCached: false,
  };
}

/**
 * Fetch live weather + exact sunrise/sunset from Open-Meteo (zero API key required),
 * automatically falling back to wttr.in JSON if rate-limited.
 */
export async function fetchLiveWeather(
  location: LocationConfig,
  signal?: AbortSignal,
): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: location.latitude.toFixed(4),
    longitude: location.longitude.toFixed(4),
    current:
      'temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,cloud_cover,wind_speed_10m',
    hourly: 'uv_index,precipitation_probability',
    daily: 'sunrise,sunset,daylight_duration,uv_index_max,temperature_2m_max,temperature_2m_min',
    timezone: 'auto',
    forecast_days: '1',
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const json = await response.json();
    const current = json.current ?? {};
    const daily = json.daily ?? {};
    const hourly = json.hourly ?? {};

    const fallbackSolar = computeSolarTimes(location.latitude, location.longitude);
    const sunriseMin = parseIsoLocalMinutes(daily.sunrise?.[0], fallbackSolar.sunriseMin);
    const sunsetMin = parseIsoLocalMinutes(daily.sunset?.[0], fallbackSolar.sunsetMin);
    const daylightMin =
      typeof daily.daylight_duration?.[0] === 'number'
        ? Math.round(daily.daylight_duration[0] / 60)
        : fallbackSolar.daylightMin;

    // Match current local hour index for UV & precipitation probability
    const currentHour = (() => {
      const iso: string | undefined = current.time;
      const hourStr = iso?.split('T')[1]?.split(':')[0];
      const parsed = Number.parseInt(hourStr ?? '', 10);
      return Number.isNaN(parsed) ? new Date().getHours() : Math.min(23, Math.max(0, parsed));
    })();

    const uvIndex =
      typeof hourly.uv_index?.[currentHour] === 'number'
        ? Math.round(hourly.uv_index[currentHour] * 10) / 10
        : 0;
    const precipitationProb =
      typeof hourly.precipitation_probability?.[currentHour] === 'number'
        ? Math.round(hourly.precipitation_probability[currentHour])
        : 0;

    const isDay = Boolean(current.is_day);
    const weatherCode = typeof current.weather_code === 'number' ? current.weather_code : 0;
    const { label, iconKey } = interpretWmoCode(weatherCode, isDay);

    const data: WeatherData = {
      temperatureC: Math.round(current.temperature_2m ?? 24),
      apparentTemperatureC: Math.round(current.apparent_temperature ?? current.temperature_2m ?? 24),
      humidity: Math.round(current.relative_humidity_2m ?? 55),
      weatherCode,
      conditionLabel: label,
      iconKey,
      cloudCover: Math.round(current.cloud_cover ?? 20),
      windSpeedKmh: Math.round(current.wind_speed_10m ?? 8),
      uvIndex,
      uvMax: Math.round((daily.uv_index_max?.[0] ?? uvIndex) * 10) / 10,
      tempMinC: Math.round(daily.temperature_2m_min?.[0] ?? current.temperature_2m ?? 18),
      tempMaxC: Math.round(daily.temperature_2m_max?.[0] ?? current.temperature_2m ?? 29),
      precipitationProb,
      isDay,
      sunriseMin,
      sunsetMin,
      daylightMin,
      fetchedAt: Date.now(),
      locationName: location.name,
      isCached: false,
    };

    saveCachedWeather(location, data);
    return data;
  } catch (primaryErr) {
    if (signal?.aborted) throw primaryErr;
    const fallbackData = await fetchWttrFallback(location, signal);
    saveCachedWeather(location, fallbackData);
    return fallbackData;
  }
}

export interface CitySearchResult {
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

/** Search cities worldwide via Open-Meteo Geocoding API (no API key required) */
export async function searchCities(
  query: string,
  signal?: AbortSignal,
): Promise<CitySearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    name: trimmed,
    count: '6',
    language: 'en',
    format: 'json',
  });

  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`,
    { signal },
  );
  if (!res.ok) return [];

  const json = await res.json();
  const results = Array.isArray(json.results) ? json.results : [];
  return results.map(
    (item: {
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
      timezone?: string;
    }) => ({
      name: item.name,
      region: [item.admin1, item.country].filter(Boolean).join(', '),
      latitude: item.latitude,
      longitude: item.longitude,
      timezone: item.timezone,
    }),
  );
}

/** Reverse-resolve a friendly city name from GPS coordinates using Open-Meteo / BigDataCloud or fallback */
export async function reverseGeocodeLabel(
  latitude: number,
  longitude: number,
): Promise<{ name: string; region?: string }> {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude.toFixed(4)}&longitude=${longitude.toFixed(4)}&localityLanguage=en`,
    );
    if (res.ok) {
      const data = await res.json();
      const city = data.city || data.locality || data.principalSubdivision;
      const region = [data.principalSubdivision, data.countryName]
        .filter((x) => x && x !== city)
        .join(', ');
      if (city) {
        return { name: city, region: region || undefined };
      }
    }
  } catch {
    // Graceful coordinate fallback
  }
  return {
    name: 'Current Location',
    region: `${latitude.toFixed(2)}°N, ${longitude.toFixed(2)}°E`,
  };
}

/**
 * Generate a calm, biologically relevant environmental cue tying live weather + solar state
 * to the user's current rhythm phase.
 */
export function getCircadianWeatherCue(
  phase: ComputedPhase,
  weather: WeatherData | null,
  solarTimes: SolarTimes,
  nowMin: number,
  use24Hour: boolean,
): string {
  const isRaining =
    weather && (weather.iconKey === 'rain' || weather.iconKey === 'drizzle' || weather.iconKey === 'storm');
  const isCloudy = weather && weather.cloudCover >= 75;
  const isBrightSun = weather && weather.isDay && weather.cloudCover < 45;

  if (phase.category === 'wake') {
    if (nowMin < solarTimes.sunriseMin) {
      return `Pre-dawn quiet · Sunrise at ${formatClockTime(solarTimes.sunriseMin, use24Hour)}`;
    }
    if (isRaining) {
      return 'Rainy morning · Use bright indoor light to anchor alertness';
    }
    if (isCloudy) {
      return 'Overcast light · Spend 15 min near a window or outdoors';
    }
    if (isBrightSun) {
      return 'Clear morning light · 10 min outside sets your circadian clock';
    }
    return `Morning daylight · Sunrise was at ${formatClockTime(solarTimes.sunriseMin, use24Hour)}`;
  }

  if (phase.category === 'focus') {
    if (weather && weather.uvIndex >= 7) {
      return `High UV (${weather.uvIndex}) outdoors · Ideal hours for indoor deep work`;
    }
    if (isRaining) {
      return 'Steady rain outside · Quiet atmosphere for uninterrupted focus';
    }
    if (weather && weather.temperatureC >= 31) {
      return `Warm outside (${weather.temperatureC}°) · Stay hydrated through this focus block`;
    }
    return 'Steady daylight · Protect this block from notifications';
  }

  if (phase.category === 'recharge') {
    if (isRaining) {
      return 'Rain outside · Stretch indoors and look at a distant horizon';
    }
    if (weather && weather.uvIndex >= 8) {
      return 'Peak midday sun · Seek shade on your lunch walk';
    }
    return 'Midday reset · Natural light + a brief walk sharpens afternoon focus';
  }

  if (phase.category === 'movement') {
    if (isRaining) {
      return 'Wet weather · Good afternoon for gym or indoor mobility';
    }
    if (weather && weather.temperatureC <= 29 && !isRaining) {
      return `${weather.temperatureC}° & ${weather.conditionLabel.toLowerCase()} · Great window for outdoor movement`;
    }
    return `Golden hour approaches · Sunset at ${formatClockTime(solarTimes.sunsetMin, use24Hour)}`;
  }

  if (phase.category === 'personal') {
    if (Math.abs(nowMin - solarTimes.sunsetMin) <= 45) {
      return `Sunset at ${formatClockTime(solarTimes.sunsetMin, use24Hour)} · Shift to warm ambient lighting`;
    }
    if (weather) {
      return `${weather.temperatureC}° ${weather.conditionLabel.toLowerCase()} · Let evening air signal the day’s close`;
    }
    return 'Evening calm · Step down brightness as night settles';
  }

  if (phase.category === 'winddown') {
    if (weather && weather.temperatureC <= 22) {
      return `Cool night air (${weather.temperatureC}°) · Naturally supports melatonin onset`;
    }
    return 'Keep rooms cool & dim · Blue-free light deepens recovery';
  }

  // Sleep & Recovery
  return `Next sunrise at ${formatClockTime(solarTimes.sunriseMin, use24Hour)}`;
}
