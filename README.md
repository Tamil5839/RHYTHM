# RHYTHM — Your Body Clock

*Live by your rhythm.*

**Live App (HTTPS):** https://tamil5839.github.io/RHYTHM/

A calm, personal 24-hour circadian clock designed for **iPhone** and **MacBook** — answering *where you are in your day*, *what to focus on now*, *how much time remains*, and *what comes next*, without conventional clock clutter.

## Widgets (iPhone Lock/Home Screen & MacBook Menu Bar)

### iPhone Lock Screen & Home Screen Widgets (2 minutes, free)
Uses the free **Scriptable** app from the iOS App Store — supports Lock Screen (*Inline*, *Circular*, *Rectangular*) and Home Screen (*Small*, *Medium*, *Large*) with a Retina 24-hour circular dial, live Bengaluru weather, and 1-tap launch to RHYTHM:

1. Install **Scriptable** from the App Store.
2. Open https://tamil5839.github.io/RHYTHM/ on your iPhone → tap **Settings** → **Copy iPhone Widget Script** (automatically pre-filled with your schedule & city), or copy [widgets/iphone-scriptable/RHYTHM-Widget.js](widgets/iphone-scriptable/RHYTHM-Widget.js).
3. In Scriptable, tap **`+`** → Paste → rename to **RHYTHM**.
4. Long-press your **Home Screen** or **Lock Screen** → tap **`+`** → search **Scriptable** → add any size → tap the widget to edit → choose **Script: RHYTHM**.
   - *Optional*: Set **Parameter** to `personal` (Bengaluru workday), `personal,10:00,02:00` (custom wake/bed), or leave blank for defaults.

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
