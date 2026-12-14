import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  computeSolarTimes,
  fetchLiveWeather,
  isWeatherCacheFresh,
  loadCachedWeather,
  reverseGeocodeLabel,
} from '../engine/weatherService';
import type { LocationConfig, SolarTimes, WeatherData } from '../types/rhythm';

export interface WeatherState {
  weather: WeatherData | null;
  solarTimes: SolarTimes;
  status: 'idle' | 'loading' | 'live' | 'cached' | 'offline';
  errorMessage: string | null;
  isLocatingGps: boolean;
  gpsError: string | null;
  refresh: (force?: boolean) => Promise<void>;
  requestGpsLocation: () => Promise<LocationConfig | null>;
}

export function useWeather(
  location: LocationConfig,
  onLocationResolved: (loc: LocationConfig) => void,
): WeatherState {
  const [weather, setWeather] = useState<WeatherData | null>(() =>
    loadCachedWeather(location),
  );
  const [status, setStatus] = useState<WeatherState['status']>(() =>
    loadCachedWeather(location) ? 'cached' : 'idle',
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const refresh = useCallback(
    async (force = false) => {
      const cached = loadCachedWeather(location);
      if (cached) {
        setWeather(cached);
        if (!force && isWeatherCacheFresh(cached)) {
          setStatus('live');
          return;
        }
      }

      setStatus((prev) => (prev === 'live' ? 'live' : 'loading'));
      setErrorMessage(null);

      try {
        const fresh = await fetchLiveWeather(location);
        setWeather(fresh);
        setStatus('live');
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to reach weather service';
        setErrorMessage(message);
        if (cached) {
          setWeather(cached);
          setStatus('cached');
        } else {
          setWeather(null);
          setStatus('offline');
        }
      }
    },
    [location],
  );

  // Fetch when location changes + auto-refresh every 20 minutes
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    const loadForLocation = async () => {
      const cached = loadCachedWeather(location);
      if (cached && isWeatherCacheFresh(cached)) {
        if (!cancelled) {
          setWeather(cached);
          setStatus('live');
        }
        return;
      }

      try {
        const fresh = await fetchLiveWeather(location, controller.signal);
        if (!cancelled) {
          setWeather(fresh);
          setStatus('live');
          setErrorMessage(null);
        }
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : 'Unable to reach weather service';
        setErrorMessage(message);
        if (cached) {
          setWeather(cached);
          setStatus('cached');
        } else {
          setWeather(null);
          setStatus('offline');
        }
      }
    };

    void loadForLocation();
    const interval = window.setInterval(() => {
      void refresh(true);
    }, 20 * 60 * 1000);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(interval);
    };
  }, [location, refresh]);

  // Always maintain accurate astronomical solar times, enriched by API sunrise/sunset when available
  const solarTimes = useMemo<SolarTimes>(() => {
    const astronomical = computeSolarTimes(location.latitude, location.longitude);
    if (weather) {
      return {
        sunriseMin: weather.sunriseMin,
        sunsetMin: weather.sunsetMin,
        daylightMin: weather.daylightMin,
        solarNoonMin: Math.round((weather.sunriseMin + weather.sunsetMin) / 2),
      };
    }
    return astronomical;
  }, [location.latitude, location.longitude, weather]);

  const requestGpsLocation = useCallback(async (): Promise<LocationConfig | null> => {
    if (!('geolocation' in navigator)) {
      setGpsError('Location services are unavailable in this browser.');
      return null;
    }

    setIsLocatingGps(true);
    setGpsError(null);

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const latitude = pos.coords.latitude;
          const longitude = pos.coords.longitude;
          const label = await reverseGeocodeLabel(latitude, longitude);
          const nextLoc: LocationConfig = {
            name: label.name,
            region: label.region,
            latitude,
            longitude,
            source: 'gps',
          };
          setIsLocatingGps(false);
          onLocationResolved(nextLoc);
          resolve(nextLoc);
        },
        (err) => {
          setIsLocatingGps(false);
          if (err.code === err.PERMISSION_DENIED) {
            setGpsError('Location permission denied. You can search for your city below.');
          } else {
            setGpsError('Could not determine location. Try searching for your city.');
          }
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300_000 },
      );
    });
  }, [onLocationResolved]);

  return {
    weather,
    solarTimes,
    status,
    errorMessage,
    isLocatingGps,
    gpsError,
    refresh,
    requestGpsLocation,
  };
}
