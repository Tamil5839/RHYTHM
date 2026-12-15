import type { PhaseCategory, WeatherData } from '../types/rhythm';

interface IconProps {
  size?: number;
  className?: string;
}

/**
 * Bespoke precision hairline horology glyphs replacing platform emojis on the watch face.
 * Ensures museum-grade visual consistency across iPhone, MacBook, and every OS.
 */
export function PhaseGlyph({
  category,
  size = 18,
  className,
}: {
  category: PhaseCategory;
  size?: number;
  className?: string;
}) {
  switch (category) {
    case 'wake':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 16.5h16" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
          <path d="M7.5 16.5a4.5 4.5 0 0 1 9 0" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
          <path d="M12 6.5v2.2M6.4 9.5l1.5 1.5M17.6 9.5l-1.5 1.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case 'focus':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 2.8v2.2M12 19v2.2M2.8 12h2.2M19 12h2.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'recharge':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M6 18.5C6 11 11.5 5.5 19 5.5c0 7.5-5.5 13-13 13Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path d="M6 18.5c2.8-2.8 5.8-5.5 9.5-7.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'movement':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3.5 13h4l2.4-6.5 4.2 11 2.4-4.5h4"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'personal':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 15.5h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M8 15.5a4 4 0 0 1 8 0" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
          <path d="M7 19h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
        </svg>
      );
    case 'winddown':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 7.5c2.5-.8 5.2-.3 7.5 1.3 2.3-1.6 5-2.1 7.5-1.3v10.2c-2.5-.8-5.2-.3-7.5 1.3-2.3-1.6-5-2.1-7.5-1.3V7.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M12 8.8v10.2" stroke="currentColor" strokeWidth="1.4" opacity="0.65" />
        </svg>
      );
    case 'sleep':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M18.8 14.4A7.2 7.2 0 0 1 9.6 5.2a7.5 7.5 0 1 0 9.2 9.2Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17.2" cy="6.8" r="1" fill="currentColor" />
        </svg>
      );
  }
}

export function PulseWaveIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 12c2.2 0 2.8-5.5 5-5.5s2.8 11 5 11 2.8-8 5-8 1.8 2.5 3 2.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CoffeeIcon({ size = 15, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path d="M16 10.5h2a2.2 2.2 0 0 1 0 4.4h-2" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
      <path d="M8.5 5.2c0 1 .7 1.3.7 2.1M12.2 5.2c0 1 .7 1.3.7 2.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function SunDotIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M12 3.5v2M12 18.5v2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M3.5 12h2M18.5 12h2M5.6 18.4L7 17M17 7l1.4-1.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MoonDotIcon({ size = 14, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M19 14.3A7.3 7.3 0 0 1 9.7 5a7.5 7.5 0 1 0 9.3 9.3Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WeatherIcon({
  iconKey,
  size = 18,
  className,
}: {
  iconKey: WeatherData['iconKey'];
  size?: number;
  className?: string;
}) {
  switch (iconKey) {
    case 'clear-day':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="M12 2.8v2.1M12 19.1v2.1M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M2.8 12h2.1M19.1 12h2.1M4.9 19.1l1.5-1.5M17.6 6.4l1.5-1.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'clear-night':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M19.5 14.2A7.6 7.6 0 0 1 9.8 4.5a7.8 7.8 0 1 0 9.7 9.7Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'partly-cloudy-day':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3.5v1.5M6.3 5.8l1.1 1.1M4 11h1.5M17.2 6.2l-1 1"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M9.2 12.2a3.3 3.3 0 0 1 5.6-2.2"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M8.5 19.5h8.7a3.3 3.3 0 0 0 .4-6.6 4.6 4.6 0 0 0-8.8-1A3.4 3.4 0 0 0 8.5 19.5Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'partly-cloudy-night':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M17.2 9.4A4.6 4.6 0 0 1 12.8 4a4.8 4.8 0 0 0-3.3 4.8"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M7.5 19.5h9.5a3.3 3.3 0 0 0 .4-6.6 4.6 4.6 0 0 0-8.8-1 3.4 3.4 0 0 0-1.1 7.6Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'cloudy':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M7.2 18.5h10a3.8 3.8 0 0 0 .5-7.6 5.4 5.4 0 0 0-10.4-1.2 3.8 3.8 0 0 0-.1 8.8Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'fog':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 9.5h15M6.5 13.5h13M4.5 17.5h11"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'drizzle':
    case 'rain':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M7.2 15.5h10a3.4 3.4 0 0 0 .4-6.8 4.9 4.9 0 0 0-9.5-1.1 3.5 3.5 0 0 0-.9 7.9Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M9 18.2l-.9 2.3M13 18.2l-.9 2.3M17 18.2l-.9 2.3"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'storm':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M7.2 15h10a3.4 3.4 0 0 0 .4-6.8 4.9 4.9 0 0 0-9.5-1.1 3.5 3.5 0 0 0-.9 7.9Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M12.6 15.2l-1.8 3.1h2.4l-1.5 3"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'snow':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M7.2 15.5h10a3.4 3.4 0 0 0 .4-6.8 4.9 4.9 0 0 0-9.5-1.1 3.5 3.5 0 0 0-.9 7.9Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <circle cx="9.2" cy="19" r="1" fill="currentColor" />
          <circle cx="12.8" cy="19.5" r="1" fill="currentColor" />
          <circle cx="16.2" cy="19" r="1" fill="currentColor" />
        </svg>
      );
  }
}

export function SunriseIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 3.5v4M12 3.5l-2 2M12 3.5l2 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 17h14M7.5 17a4.5 4.5 0 0 1 9 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M4.2 13l1.3.7M19.8 13l-1.3.7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SunsetIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 7.5v-4M12 7.5l-2-2M12 7.5l2-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 17h14M7.5 17a4.5 4.5 0 0 1 9 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M4.2 13l1.3.7M19.8 13l-1.3.7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function DialIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 12l4.2-3.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function PercentIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M5 16h14M5 10h9M5 6h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="17.5" cy="9.5" r="2.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function ClockNumbersIcon({ size = 16, hidden = false, className }: IconProps & { hidden?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.65" opacity={hidden ? 0.65 : 1} />
      <path d="M12 7.5v4.6l3 1.8" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
      {hidden && <path d="M4.5 19.5L19.5 4.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />}
    </svg>
  );
}

export function SimulatorIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 12h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.45" />
      <circle cx="14" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M4 12h6.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function SlidersIcon({ size = 16, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 7h16M4 17h16" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
      <circle cx="9" cy="7" r="2.3" fill="var(--bg-solid, #fff)" stroke="currentColor" strokeWidth="1.65" />
      <circle cx="15" cy="17" r="2.3" fill="var(--bg-solid, #fff)" stroke="currentColor" strokeWidth="1.65" />
    </svg>
  );
}

export function MaximizeIcon({ size = 16, isFullscreen = false, className }: IconProps & { isFullscreen?: boolean }) {
  return isFullscreen ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PlayIcon({ size = 15, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M7.5 5.6c0-1 1.1-1.6 1.9-1.1l10.2 6.4c.8.5.8 1.7 0 2.2L9.4 19.5c-.8.5-1.9-.1-1.9-1.1V5.6Z" />
    </svg>
  );
}

export function PauseIcon({ size = 15, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <rect x="6.5" y="5" width="4" height="14" rx="1.4" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.4" />
    </svg>
  );
}

export function MapPinIcon({ size = 15, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 20.5s6.5-5.6 6.5-10.8a6.5 6.5 0 1 0-13 0c0 5.2 6.5 10.8 6.5 10.8Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="9.7" r="2.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function RefreshIcon({ size = 15, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M19.5 12a7.5 7.5 0 1 1-2.1-5.2M19.5 4.8v3.6h-3.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function XIcon({ size = 17, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function SearchIcon({ size = 15, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M15.8 15.8L20 20" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function BellIcon({ size = 15, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.5 16.5h11l-1.3-2.2V10a4.2 4.2 0 1 0-8.4 0v4.3l-1.3 2.2ZM10 19a2 2 0 0 0 4 0"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
