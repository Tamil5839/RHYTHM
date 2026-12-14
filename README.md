# RHYTHM — Your Body Clock

*Live by your rhythm.*

A calm, personal 24-hour circadian clock designed for **iPhone** and **MacBook** — answering *where you are in your day*, *what to focus on now*, *how much time remains*, and *what comes next*, without conventional clock clutter.

## What’s Built

- **Living 24-Hour Circular Dial**: One full clockwise rotation per day (solar noon at top, sunrise left, sunset right, midnight bottom). Active phase glows softly, past phases gently fade, upcoming phases remain calm and readable. Tap or hover any segment to inspect it.
- **Time-less by Default**: Regular clock numbers stay hidden until you tap the center dial for a quick peek or toggle them on (`T`).
- **Live Weather & Real Solar Cycle**: Zero-API-key live weather via Open-Meteo (temperature, feels-like, UV index, humidity, wind, rain probability, exact sunrise & sunset) with GPS geolocation + global city search (defaulting to Bengaluru) and pure astronomical offline solar fallback.
- **Automatic Living Sky**: Continuous dawn, sunlit morning, energetic midday, golden hour, twilight, and serene starlit night transitions synced to your real local sunrise, sunset, and cloud/rain conditions.
- **Three Rhythm Modes**:
  1. **Reference Rhythm** — Classic 7-phase schedule, proportionally scalable around your custom wake & bedtime.
  2. **Personal Rhythm** — Tailored Bengaluru software-engineer workday & weekend schedules with customizable labels/prompts.
  3. **Adaptive Rhythm** — One-tap *"I Woke Up Now"* anchor that adapts flexible windows around your actual wake time and local solar cues.
- **Awake Day in Percentages (`L`)**: Optional contemplative view showing `% completed` of your waking day and *Today’s remaining opportunities* grouped by focus, movement, recharge, personal time, and wind-down.
- **24-Hour Time Simulator (`S`)**: Scrub smoothly across all 24 hours or run a live 24-hour timelapse.
- **iPhone & MacBook Native PWA Polish**:
  - Offline-ready Service Worker + Web App Manifest
  - Dynamic iPhone `theme-color` matching the live sky & Dynamic Island safe-area spacing
  - Live MacBook browser tab countdown (`🧠 Deep Focus · 1h 23m — RHYTHM`)
  - Ambient full-screen mode (`F`) that fades UI chrome when your pointer rests

## Quick Start

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Installing on iPhone & MacBook

- **iPhone**: Open your deployed URL (or local network Vite URL) in Safari → tap **Share** → **Add to Home Screen**.
- **MacBook**: Open in Safari → **File → Add to Dock** (or Chrome → **Install RHYTHM**). Press `F` for ambient desk-clock mode.
