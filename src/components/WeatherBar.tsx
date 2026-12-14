import { useEffect, useState } from 'react';
import { formatClockTime, formatDuration } from '../engine/timeMath';
import {
  BENGALURU_LOCATION,
} from '../data/schedules';
import {
  type CitySearchResult,
  searchCities,
} from '../engine/weatherService';
import type {
  LocationConfig,
  SolarTimes,
  WeatherData,
} from '../types/rhythm';
import {
  MapPinIcon,
  RefreshIcon,
  SearchIcon,
  SunriseIcon,
  SunsetIcon,
  WeatherIcon,
  XIcon,
} from './Icons';

interface WeatherDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  location: LocationConfig;
  weather: WeatherData | null;
  solarTimes: SolarTimes;
  status: 'idle' | 'loading' | 'live' | 'cached' | 'offline';
  isLocatingGps: boolean;
  gpsError: string | null;
  use24HourFormat: boolean;
  weatherCue: string;
  onRefresh: () => void;
  onRequestGps: () => void;
  onSelectLocation: (loc: LocationConfig) => void;
}

export function WeatherDrawer({
  isOpen,
  onClose,
  location,
  weather,
  solarTimes,
  status,
  isLocatingGps,
  gpsError,
  use24HourFormat,
  weatherCue,
  onRefresh,
  onRequestGps,
  onSelectLocation,
}: WeatherDrawerProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CitySearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const hits = await searchCities(trimmed, controller.signal);
        setResults(hits);
      } catch {
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, isOpen]);

  const visibleResults = query.trim().length < 2 ? [] : results;

  if (!isOpen) return null;

  const updatedLabel = weather
    ? new Date(weather.fetchedAt).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Live weather and solar cycle"
      onClick={onClose}
    >
      <div className="sheet-panel sheet-panel--weather" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />

        <div className="sheet-header">
          <div>
            <span className="sheet-eyebrow">ENVIRONMENT & SOLAR</span>
            <h2 className="sheet-title">{location.name}</h2>
            {location.region && <p className="sheet-subtitle">{location.region}</p>}
          </div>
          <div className="sheet-header-actions">
            <button
              type="button"
              id="weather-refresh-btn"
              className="icon-circle-btn"
              onClick={onRefresh}
              aria-label="Refresh weather"
              title="Refresh live weather"
            >
              <RefreshIcon className={status === 'loading' ? 'spin-slow' : ''} />
            </button>
            <button
              type="button"
              id="weather-close-btn"
              className="icon-circle-btn"
              onClick={onClose}
              aria-label="Close weather panel"
            >
              <XIcon />
            </button>
          </div>
        </div>

        <div className="sheet-body">
          {/* Live Conditions */}
          {weather ? (
            <div className="weather-hero">
              <div className="weather-hero-main">
                <WeatherIcon iconKey={weather.iconKey} size={42} className="weather-hero-icon" />
                <div className="weather-temp-group">
                  <span className="weather-temp-big">{weather.temperatureC}°</span>
                  <span className="weather-condition-text">{weather.conditionLabel}</span>
                </div>
              </div>
              <div className="weather-meta-grid">
                <div className="weather-stat">
                  <span className="weather-stat-label">Feels like</span>
                  <span className="weather-stat-val">{weather.apparentTemperatureC}°</span>
                </div>
                <div className="weather-stat">
                  <span className="weather-stat-label">Range</span>
                  <span className="weather-stat-val">
                    {weather.tempMinC}° / {weather.tempMaxC}°
                  </span>
                </div>
                <div className="weather-stat">
                  <span className="weather-stat-label">UV Index</span>
                  <span className="weather-stat-val">
                    {weather.uvIndex} <small>/ {weather.uvMax}</small>
                  </span>
                </div>
                <div className="weather-stat">
                  <span className="weather-stat-label">Humidity</span>
                  <span className="weather-stat-val">{weather.humidity}%</span>
                </div>
                <div className="weather-stat">
                  <span className="weather-stat-label">Wind</span>
                  <span className="weather-stat-val">{weather.windSpeedKmh} km/h</span>
                </div>
                <div className="weather-stat">
                  <span className="weather-stat-label">Rain chance</span>
                  <span className="weather-stat-val">{weather.precipitationProb}%</span>
                </div>
              </div>
              <p className="weather-status-footnote">
                {status === 'cached'
                  ? `Showing cached conditions from ${updatedLabel}`
                  : `Live Open-Meteo · Updated ${updatedLabel}`}
              </p>
            </div>
          ) : (
            <div className="weather-offline-box">
              <p className="weather-offline-title">
                {status === 'loading'
                  ? 'Fetching live weather…'
                  : 'Solar-only mode (weather offline)'}
              </p>
              <p className="weather-offline-desc">
                Sunrise, sunset, and sky lighting remain astronomically accurate for{' '}
                {location.name}. Tap refresh when online for live temperature & UV.
              </p>
            </div>
          )}

          {/* Circadian Weather Guidance */}
          <div className="sheet-note-box">
            <span className="sheet-note-label">CIRCADIAN CONTEXT</span>
            <p className="sheet-note-text">{weatherCue}</p>
          </div>

          {/* Local Solar Rhythm (clearly distinguished from planned routine) */}
          <div className="sheet-section">
            <h3 className="sheet-section-title">Today’s Local Solar Arc</h3>
            <p className="sheet-section-caption">
              Measured astronomical daylight — shown as the golden outer arc on your dial.
            </p>
            <div className="solar-row-grid">
              <div className="solar-card">
                <SunriseIcon size={18} />
                <div>
                  <span className="solar-card-label">Sunrise</span>
                  <strong className="solar-card-value">
                    {formatClockTime(solarTimes.sunriseMin, use24HourFormat)}
                  </strong>
                </div>
              </div>
              <div className="solar-card">
                <SunsetIcon size={18} />
                <div>
                  <span className="solar-card-label">Sunset</span>
                  <strong className="solar-card-value">
                    {formatClockTime(solarTimes.sunsetMin, use24HourFormat)}
                  </strong>
                </div>
              </div>
              <div className="solar-card">
                <span className="solar-length-badge">☀</span>
                <div>
                  <span className="solar-card-label">Daylight</span>
                  <strong className="solar-card-value">
                    {formatDuration(solarTimes.daylightMin)}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Location Switcher */}
          <div className="sheet-section">
            <h3 className="sheet-section-title">Location</h3>
            <div className="location-actions-row">
              <button
                type="button"
                id="weather-gps-btn"
                className="action-pill-btn"
                onClick={onRequestGps}
                disabled={isLocatingGps}
              >
                <MapPinIcon size={15} />
                <span>{isLocatingGps ? 'Locating…' : 'Use Current Location'}</span>
              </button>
              {location.name !== BENGALURU_LOCATION.name && (
                <button
                  type="button"
                  className="action-pill-btn action-pill-btn--subtle"
                  onClick={() => {
                    onSelectLocation(BENGALURU_LOCATION);
                    setQuery('');
                    setResults([]);
                  }}
                >
                  Bengaluru
                </button>
              )}
            </div>
            {gpsError && <p className="form-hint-error">{gpsError}</p>}

            <div className="search-input-wrap">
              <SearchIcon size={15} className="search-input-icon" />
              <input
                id="city-search-input"
                type="text"
                className="text-input text-input--search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any city (e.g. Bengaluru, Mumbai, London)…"
                autoComplete="off"
              />
            </div>

            {isSearching && <p className="form-hint">Searching cities…</p>}
            {visibleResults.length > 0 && (
              <ul className="city-results">
                {visibleResults.map((city, idx) => (
                  <li key={`${city.name}-${city.latitude}-${idx}`}>
                    <button
                      type="button"
                      className="city-result-btn"
                      onClick={() => {
                        onSelectLocation({
                          name: city.name,
                          region: city.region,
                          latitude: city.latitude,
                          longitude: city.longitude,
                          timezone: city.timezone,
                          source: 'search',
                        });
                        setQuery('');
                        setResults([]);
                      }}
                    >
                      <span className="city-result-name">{city.name}</span>
                      <span className="city-result-region">{city.region}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
