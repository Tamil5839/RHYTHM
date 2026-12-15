# RHYTHM v3 — Native iOS App + WidgetKit + AppIntents + StandBy

Native SwiftUI (iOS 17 / iOS 18+) pocket timepiece for **RHYTHM — Your Body Clock**, engineered so every Apple surface answers the right question in a single glance:

## Independently Conceived iOS Surfaces
- **Lock Screen Inline**: Pure biological compass above the iOS clock (`Focus · 1h 30m left`).
- **Lock Screen Circular**: Bespoke monochrome **Solar Horizon Complication** (`LockCircularDialCanvas`) — 24h orbital ring, solar horizon line, glowing active arc, moving jewel, SF symbol & countdown.
- **Lock Screen Rectangular**: Active phase + segmented tactile capsules + biological state + dynamic **next biological decision point** (morning light window, sleep debt warning, caffeine cutoff, melatonin onset, or next phase).
- **Home Screen Small**: Pure horological 24-hour watch dial + single biological state whisper.
- **iPhone StandBy Mode (Nightstand)**: Automatically detects `@Environment(\.showsWidgetContainerBackground)` when charging sideways and transforms into a **full-bleed luminous 24h horological bedside dial** with zero extra chrome (pairs natively with StandBy Night Mode).
- **Home Screen Medium**: Sculpted 24h dial + live weather + countdown + interactive iOS 17+ **`Light`** and **`+Cup`** zero-launch anchor buttons right on the Home Screen.
- **Home Screen Medium — Awake Horizon (Smart Stack Companion)**: Proportional waking-day colored phase ribbon with circular `NOW` watch jewel, remaining opportunities, and a 1-tap **`Woke Now`** adaptive wake anchor.
- **Home Screen Large — Chronobiology Atlas**: Sculpted dial + continuous dual-curve **Estimated Biological Tide** (`BiologicalTideCanvas` plotting Process C circadian alertness vs. Process S adenosine sleep pressure + glowing `NOW` jewel) + 3 biological gates + 3-column remaining opportunities + interactive anchors + explicit `"Estimated model"` honesty caption.

## Native WidgetKit Engineering
- **Per-Widget Configuration (`ConfigureRhythmWidgetIntent`)**: Long-press any widget → **Edit Widget** to set its Mode, Schedule Preset (`Classic`, `Bengaluru Target`, `Night Owl`), or toggle **Live Second Timer** (`Text(timerInterval:countsDown:)`).
- **Event-Driven Timeline Scheduling**: Aligns WidgetKit timeline entries with exact upcoming phase transitions, biological gate crossings, sunrise/sunset, and clean 5-minute clock ticks (respecting iOS's daily reload budget).
- **Smart Stack Relevance (`TimelineEntryRelevance`)**: Raises relevance around phase boundaries and biological gates so iOS Smart Stack surfaces RHYTHM automatically when your window shifts — zero noisy notifications.
- **iOS 18 Tinted / Vibrant Rendering**: Adapts cleanly across `.fullColor`, `.accented`, and `.vibrant` modes using `.widgetAccentable()`.
- **Shared App Group (`group.com.kalai.rhythm`)**: Tapping interactive anchors on any widget or changing settings in the app reloads every Lock Screen, Home Screen, and StandBy widget instantaneously.

## Build & Install on Your iPhone (3 Commands on MacBook)

1. Install **Xcode** (Mac App Store) and **XcodeGen**:
   ```bash
   brew install xcodegen
   ```
2. Generate the Xcode project:
   ```bash
   cd apple
   xcodegen generate
   open RHYTHM.xcodeproj
   ```
3. In Xcode:
   - Select both `RHYTHM` and `RhythmWidgets` targets → **Signing & Capabilities** → pick your Apple ID Team (and customize bundle ID / App Group if desired).
   - Connect your iPhone → select your iPhone as the run destination → press **⌘R**.
   - Long-press your **Home Screen**, **Lock Screen**, or charge sideways in **StandBy** → tap **`+`** → search **RHYTHM**.
