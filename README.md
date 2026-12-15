# RHYTHM — Your Body Clock

*Live by your rhythm.*

**Live App (HTTPS):** https://tamil5839.github.io/RHYTHM/

A calm, personal 24-hour circadian clock designed for **iPhone** and **MacBook** — answering *where you are in your day*, *what to focus on now*, *how much time remains*, and *what comes next*, without conventional clock clutter.

## Widgets (iPhone Lock/Home Screen & MacBook Menu Bar)

### iPhone Lock Screen, Home Screen, Smart Stack & StandBy Widgets

**Option A — Zero-Xcode Instant Setup (Scriptable v3, Free, 2 minutes)**
Each iPhone surface is independently designed as a full-canvas horological timepiece — Lock Screen (*Inline*, *Solar Horizon Circular*, *Rectangular*) and Home Screen (*Small Watch Dial*, *Medium Timepiece*, *Medium Awake Horizon*, *Large Chronobiology Atlas* with dual Process C/S tide graph & live weather):

1. Install **Scriptable** from the App Store.
2. Open https://tamil5839.github.io/RHYTHM/ on your iPhone → tap **Settings** → **Copy iPhone Widget Script** (automatically pre-filled with your schedule & city), or copy [widgets/iphone-scriptable/RHYTHM-Widget.js](widgets/iphone-scriptable/RHYTHM-Widget.js).
3. In Scriptable, tap **`+`** → Paste → rename to **RHYTHM**.
4. Long-press your **Home Screen** or **Lock Screen** → tap **`+`** → search **Scriptable** → add any size → tap the widget to edit → choose **Script: RHYTHM**.
   - *Parameters*: `personal` (Bengaluru workday/weekend), `personal,10:00,02:00` (custom wake/bed, midnight-safe), `awake` (Medium Smart Stack Day Horizon & Opportunities card), or `sleep=6.0` (adjusts Process S sleep pressure after a short night).

**Option B — Native SwiftUI + WidgetKit + AppIntents + StandBy (`apple/`)**
Includes interactive zero-launch Home Screen anchors (`Light`, `+Cup`, `Woke Now`), per-widget iOS Edit Widget configuration, event-driven Smart Stack relevance, iOS 18 Tinted mode, and a full-bleed luminous bedside dial in **iPhone StandBy Mode**. See [apple/README.md](apple/README.md) for the 3-command XcodeGen build.

### MacBook Live Menu Bar Widget (`🧠 Focus · 1h 23m`)
Uses free **SwiftBar** (`widgets/macbook-swiftbar/rhythm.1m.py`):

```bash
curl -fsSL https://raw.githubusercontent.com/Tamil5839/RHYTHM/main/widgets/macbook-swiftbar/install.sh | bash
```

Shows your current phase & live countdown continuously in your MacBook menu bar, with a dropdown showing progress bar, remaining time until sleep, live Bengaluru weather & sunrise/sunset, 1-click mode switcher (`Reference`, `Personal`, `Adaptive` / *I Woke Up Now*), and 1-click launch to the full circular clock.

## Installing the Full PWA

- **iPhone**: Open https://tamil5839.github.io/RHYTHM/ in **Safari** → tap **Share** → **Add to Home Screen**.
- **MacBook**: Open in **Safari** → **File → Add to Dock** (press `F` for ambient full-screen desk clock mode).

## Local Development

```bash
npm install
npm run dev
npm run build
```
