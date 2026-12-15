# RHYTHM Native iOS App + WidgetKit + StandBy

Native SwiftUI (iOS 17+) version of **RHYTHM — Your Body Clock** featuring:
- **Lock Screen widgets**: Inline (above system clock), Circular (24h gauge), Rectangular (phase + biological state + next gate)
- **Home Screen widgets**: Small (living biological dial), Medium (dial + countdown + live Bengaluru weather), Large (dial + Process C/S biological balance + 3 gates + remaining opportunities)
- **Smart Stack widget**: Dedicated **Awake Day %** medium card
- **iPhone StandBy Mode**: Full-screen bedside biological clock while charging horizontally
- **Shared App Group**: Schedule changes in the iOS app reload all widgets immediately via `WidgetCenter.shared.reloadAllTimelines()`.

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
   - Select both `RHYTHM` and `RhythmWidgets` targets → **Signing & Capabilities** → pick your Apple ID Team (and customize the bundle identifier / App Group if needed).
   - Connect your iPhone → select your iPhone as the run destination → press **⌘R**.
   - Once installed, long-press your **iPhone Home Screen**, **Lock Screen**, or charge sideways in **StandBy** → tap **`+`** → search **RHYTHM**!
