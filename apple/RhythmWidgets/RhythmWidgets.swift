import AppIntents
import SwiftUI
import WidgetKit

// MARK: - Event-Driven AppIntent Timeline Provider with Smart Stack Relevance

struct RhythmEntry: TimelineEntry {
    let date: Date
    let snapshot: RhythmSnapshot
    let weather: LiveWeather?
    let prefs: RhythmPreferences
    let dailyLog: DailyBioLog
    let showLiveSecondTimer: Bool
    let relevance: TimelineEntryRelevance?
}

struct RhythmProvider: AppIntentTimelineProvider {
    typealias Entry = RhythmEntry
    typealias Intent = ConfigureRhythmWidgetIntent

    func placeholder(in context: Context) -> RhythmEntry {
        let now = Date()
        let prefs = RhythmPreferences()
        let log = DailyBioLog.load(for: now)
        let snap = RhythmBioEngine.snapshot(for: now, prefs: prefs, dailyLog: log)
        return RhythmEntry(
            date: now,
            snapshot: snap,
            weather: LiveWeather(temperatureC: 27, conditionLabel: "Partly cloudy", isDay: true, fetchedAt: now),
            prefs: prefs,
            dailyLog: log,
            showLiveSecondTimer: false,
            relevance: TimelineEntryRelevance(score: snap.relevanceScore, duration: 900)
        )
    }

    func snapshot(for configuration: ConfigureRhythmWidgetIntent, in context: Context) async -> RhythmEntry {
        let now = Date()
        let prefs = configuration.resolvedPreferences()
        let log = DailyBioLog.load(for: now)
        let snap = RhythmBioEngine.snapshot(for: now, prefs: prefs, dailyLog: log)
        let weather = context.isPreview
            ? LiveWeather(temperatureC: 27, conditionLabel: "Partly cloudy", isDay: true, fetchedAt: now)
            : await WeatherClient.fetch(latitude: prefs.latitude, longitude: prefs.longitude)
        return RhythmEntry(
            date: now,
            snapshot: snap,
            weather: weather,
            prefs: prefs,
            dailyLog: log,
            showLiveSecondTimer: configuration.showLiveSecondTimer,
            relevance: TimelineEntryRelevance(score: snap.relevanceScore, duration: 900)
        )
    }

    func timeline(for configuration: ConfigureRhythmWidgetIntent, in context: Context) async -> Timeline<RhythmEntry> {
        let now = Date()
        let prefs = configuration.resolvedPreferences()
        let log = DailyBioLog.load(for: now)
        let weather = await WeatherClient.fetch(latitude: prefs.latitude, longitude: prefs.longitude)
        let dates = RhythmBioEngine.timelineDates(from: now, prefs: prefs, dailyLog: log)

        let entries: [RhythmEntry] = dates.map { entryDate in
            let entryLog = DailyBioLog.load(for: entryDate)
            let snap = RhythmBioEngine.snapshot(for: entryDate, prefs: prefs, dailyLog: entryLog)
            return RhythmEntry(
                date: entryDate,
                snapshot: snap,
                weather: weather,
                prefs: prefs,
                dailyLog: entryLog,
                showLiveSecondTimer: configuration.showLiveSecondTimer,
                relevance: TimelineEntryRelevance(score: snap.relevanceScore, duration: 900)
            )
        }
        return Timeline(entries: entries, policy: .atEnd)
    }
}

// MARK: - Tactile Segmented Progress Capsules & Micro Action Pill

struct SegmentedCapsulesView: View {
    let progress: Double
    let activeColor: Color
    let trackColor: Color
    var segments: Int = 10

    var body: some View {
        let filled = max(1, min(segments, Int((progress * Double(segments)).rounded())))
        HStack(spacing: 3.2) {
            ForEach(0..<segments, id: \.self) { idx in
                Capsule()
                    .fill(idx < filled ? activeColor : trackColor.opacity(0.15))
                    .frame(height: 4.2)
            }
        }
    }
}

struct InteractiveAnchorChip<I: AppIntent>: View {
    let intent: I
    let icon: String
    let label: String
    let isActive: Bool
    let accentColor: Color
    let theme: SkyTheme

    var body: some View {
        Button(intent: intent) {
            HStack(spacing: 3.5) {
                Image(systemName: icon)
                    .font(.system(size: 8.5, weight: .semibold))
                Text(label)
                    .font(.system(size: 8.8, weight: .semibold))
                    .lineLimit(1)
            }
            .foregroundStyle(isActive ? accentColor : theme.secondary)
            .padding(.horizontal, 7)
            .padding(.vertical, 3.5)
            .background(
                Capsule()
                    .fill(isActive ? accentColor.opacity(theme.isDark ? 0.22 : 0.14) : theme.cardFill)
            )
        }
        .buttonStyle(.plain)
    }
}

// MARK: - Widget 1: RHYTHM Biological Clock (Lock Screen + Home Small/Medium/Large + StandBy)

struct RhythmClockWidgetView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.showsWidgetContainerBackground) private var showsBackground
    @Environment(\.widgetRenderingMode) private var renderingMode
    let entry: RhythmEntry

    private var isAccented: Bool { renderingMode != .fullColor }

    @ViewBuilder
    private func countdownText(snap: RhythmSnapshot, fontSize: CGFloat, color: Color) -> some View {
        let safeEnd = max(entry.date.addingTimeInterval(1), snap.phaseEndDate)
        if entry.showLiveSecondTimer {
            Text(timerInterval: entry.date...safeEnd, countsDown: true, showsHours: true)
                .font(.system(size: fontSize, weight: .light, design: .rounded))
                .monospacedDigit()
                .foregroundStyle(color)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
        } else {
            Text(RhythmBioEngine.formatDuration(ceil(snap.activePhase.remainingMin), paddedHours: true))
                .font(.system(size: fontSize, weight: .light, design: .rounded))
                .monospacedDigit()
                .foregroundStyle(color)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
        }
    }

    var body: some View {
        let snap = entry.snapshot
        let theme = SkyTheme.forTime(nowMin: snap.nowMin, solar: snap.solar)
        let activeColor = Color(hex: theme.isDark ? snap.activePhase.def.nightHex : snap.activePhase.def.dayHex)
        let isStandBySmall = (family == .systemSmall && !showsBackground)

        Group {
            switch family {
            // 1. Lock Screen — Inline (Pure biological compass above iOS clock)
            case .accessoryInline:
                Label(
                    "\(snap.activePhase.def.shortName) · \(RhythmBioEngine.formatDuration(ceil(snap.activePhase.remainingMin))) left",
                    systemImage: snap.activePhase.def.category.sfSymbol
                )

            // 2. Lock Screen — Circular (Bespoke Solar Horizon Complication)
            case .accessoryCircular:
                ZStack {
                    AccessoryWidgetBackground()
                    LockCircularDialCanvas(snapshot: snap)
                        .padding(1)
                }

            // 3. Lock Screen — Rectangular (Active Phase + Bio Wind + Next Inflection)
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 2.5) {
                    HStack(spacing: 4) {
                        Image(systemName: snap.activePhase.def.category.sfSymbol)
                            .font(.system(size: 10.5, weight: .semibold))
                            .widgetAccentable()
                        Text("\(snap.activePhase.def.name.uppercased()) · \(RhythmBioEngine.formatDuration(ceil(snap.activePhase.remainingMin)))")
                            .font(.system(size: 11, weight: .bold))
                            .lineLimit(1)
                            .minimumScaleFactor(0.82)
                    }
                    HStack(spacing: 5) {
                        SegmentedCapsulesView(progress: snap.activePhase.progress, activeColor: .primary, trackColor: .primary, segments: 6)
                            .frame(width: 44)
                            .widgetAccentable()
                        Text(snap.bioStateLabel)
                            .font(.system(size: 10.5, weight: .medium))
                            .lineLimit(1)
                            .minimumScaleFactor(0.78)
                    }
                    Text(snap.nextInflection)
                        .font(.system(size: 10))
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                        .minimumScaleFactor(0.82)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

            // 4. Home Screen Small & iPhone StandBy Nightstand Dial
            case .systemSmall:
                if isStandBySmall {
                    // StandBy Mode magnifies .systemSmall 2x — full-bleed luminous watch dial, zero clutter
                    RhythmDialCanvas(
                        snapshot: snap,
                        theme: theme,
                        showCenterCountdown: true,
                        showCenterContent: true,
                        showLiveSecondTimer: entry.showLiveSecondTimer,
                        isStandBy: true,
                        isAccentedMode: isAccented
                    )
                    .padding(4)
                } else {
                    VStack(spacing: 3) {
                        RhythmDialCanvas(
                            snapshot: snap,
                            theme: theme,
                            showCenterCountdown: true,
                            showCenterContent: true,
                            showLiveSecondTimer: entry.showLiveSecondTimer,
                            isStandBy: false,
                            isAccentedMode: isAccented
                        )
                        .frame(maxHeight: 126)

                        Text(snap.bioStateLabel)
                            .font(.system(size: 9.5, weight: .medium))
                            .foregroundStyle(theme.muted)
                            .lineLimit(1)
                    }
                    .padding(.horizontal, 8)
                    .padding(.vertical, 8)
                }

            // 5. Home Screen Medium — Flagship Biological Timepiece + Interactive Anchors
            case .systemMedium:
                HStack(spacing: 13) {
                    RhythmDialCanvas(
                        snapshot: snap,
                        theme: theme,
                        showCenterCountdown: false,
                        showCenterContent: true,
                        isAccentedMode: isAccented
                    )
                    .frame(width: 124, height: 124)

                    VStack(alignment: .leading, spacing: 4) {
                        HStack(alignment: .firstTextBaseline) {
                            Text(snap.activePhase.def.name.uppercased())
                                .font(.system(size: 10, weight: .bold))
                                .tracking(0.6)
                                .foregroundStyle(theme.primary)
                                .lineLimit(1)
                            Spacer(minLength: 4)
                            if let w = entry.weather {
                                Text("\(w.temperatureC)° \(entry.prefs.cityName)")
                                    .font(.system(size: 9.5, weight: .medium))
                                    .foregroundStyle(theme.muted)
                                    .lineLimit(1)
                            }
                        }

                        countdownText(snap: snap, fontSize: 27, color: theme.primary)

                        SegmentedCapsulesView(
                            progress: snap.activePhase.progress,
                            activeColor: activeColor,
                            trackColor: theme.isDark ? .white : Color(hex: "#161B24")
                        )
                        .widgetAccentable()

                        Text(snap.bioStateLabel)
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundStyle(activeColor)
                            .widgetAccentable()
                            .lineLimit(1)

                        Text(snap.activePhase.def.prompt)
                            .font(.system(size: 10.5))
                            .foregroundStyle(theme.secondary)
                            .lineLimit(2)

                        Spacer(minLength: 0)

                        HStack(spacing: 5) {
                            Text(snap.nextInflection)
                                .font(.system(size: 9, weight: .medium))
                                .foregroundStyle(theme.muted)
                                .lineLimit(1)
                            Spacer(minLength: 2)
                            if snap.isAwake {
                                InteractiveAnchorChip(
                                    intent: ToggleMorningLightIntent(),
                                    icon: entry.dailyLog.gotMorningLight ? "sun.max.fill" : "sun.max",
                                    label: entry.dailyLog.gotMorningLight ? "Light ✓" : "Light",
                                    isActive: entry.dailyLog.gotMorningLight,
                                    accentColor: Color(hex: "#E5A832"),
                                    theme: theme
                                )
                                InteractiveAnchorChip(
                                    intent: LogCaffeineIntent(),
                                    icon: "cup.and.saucer",
                                    label: entry.dailyLog.caffeineMinutes.isEmpty ? "+Cup" : "\(entry.dailyLog.caffeineMinutes.count)",
                                    isActive: !entry.dailyLog.caffeineMinutes.isEmpty,
                                    accentColor: Color(hex: "#C78652"),
                                    theme: theme
                                )
                            }
                        }
                    }
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 12)

            // 6. Home Screen Large — Full Chronobiology Atlas
            default:
                VStack(alignment: .leading, spacing: 10) {
                    // Header
                    HStack {
                        Text("R H Y T H M")
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundStyle(theme.muted)
                        Spacer()
                        Text(entry.weather.map { "\($0.temperatureC)° \($0.conditionLabel) · \(entry.prefs.cityName)" } ?? "\(entry.prefs.cityName) · Solar")
                            .font(.system(size: 10, weight: .medium))
                            .foregroundStyle(theme.secondary)
                            .lineLimit(1)
                    }

                    // Band 1: Sculpted Dial + Active Countdown
                    HStack(spacing: 14) {
                        RhythmDialCanvas(
                            snapshot: snap,
                            theme: theme,
                            showCenterCountdown: false,
                            showCenterContent: true,
                            isAccentedMode: isAccented
                        )
                        .frame(width: 118, height: 118)

                        VStack(alignment: .leading, spacing: 4) {
                            Text(snap.activePhase.def.name.uppercased())
                                .font(.system(size: 10.5, weight: .bold))
                                .tracking(0.6)
                                .foregroundStyle(theme.primary)
                                .lineLimit(1)
                            countdownText(snap: snap, fontSize: 28, color: theme.primary)
                            SegmentedCapsulesView(
                                progress: snap.activePhase.progress,
                                activeColor: activeColor,
                                trackColor: theme.isDark ? .white : Color(hex: "#161B24")
                            )
                            .widgetAccentable()
                            Text(snap.bioStateLabel)
                                .font(.system(size: 10.5, weight: .semibold))
                                .foregroundStyle(activeColor)
                                .widgetAccentable()
                            Text("Next → \(snap.nextPhase.def.name)")
                                .font(.system(size: 10))
                                .foregroundStyle(theme.muted)
                                .lineLimit(1)
                        }
                    }

                    // Band 2: Continuous Dual-Curve Estimated Biological Tide (Process C vs Process S)
                    VStack(alignment: .leading, spacing: 6) {
                        HStack {
                            Text("ESTIMATED BIOLOGICAL TIDE")
                                .font(.system(size: 8.5, weight: .bold))
                                .tracking(0.6)
                                .foregroundStyle(theme.muted)
                            Spacer()
                            Text("Alertness \(Int((snap.alertness * 100).rounded()))% · Pressure \(Int((snap.sleepPressure * 100).rounded()))%")
                                .font(.system(size: 8.5, weight: .medium))
                                .monospacedDigit()
                                .foregroundStyle(theme.secondary)
                        }

                        BiologicalTideCanvas(snapshot: snap, theme: theme, activeColor: activeColor)
                            .frame(height: 52)

                        HStack {
                            ForEach(snap.gates) { gate in
                                HStack(spacing: 4) {
                                    Circle()
                                        .fill(Color(hex: gate.hex, opacity: gate.isPassed ? 0.45 : 0.96))
                                        .frame(width: 5.5, height: 5.5)
                                    Text("\(gate.label) \(RhythmBioEngine.formatClockTime(Double(gate.minuteOfDay), use24Hour: entry.prefs.use24Hour))")
                                        .font(.system(size: 8.5, weight: .medium))
                                        .monospacedDigit()
                                        .foregroundStyle(theme.secondary.opacity(gate.isPassed ? 0.58 : 0.96))
                                        .lineLimit(1)
                                        .minimumScaleFactor(0.8)
                                }
                                if gate.id != snap.gates.last?.id { Spacer(minLength: 2) }
                            }
                        }
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 9)
                    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(theme.cardFill))

                    // Band 3: Awake Day % + 3-Column Remaining Opportunities + Interactive Anchors
                    VStack(alignment: .leading, spacing: 6) {
                        HStack {
                            Text(snap.isAwake ? "AWAKE DAY · \(snap.awakePercent)% COMPLETED" : "NOCTURNAL RECOVERY")
                                .font(.system(size: 8.8, weight: .bold))
                                .tracking(0.6)
                                .foregroundStyle(theme.muted)
                            Spacer()
                            Text(snap.isAwake ? "\(RhythmBioEngine.formatDuration(snap.minutesUntilSleep)) to sleep" : "\(RhythmBioEngine.formatDuration(snap.minutesUntilWake)) to wake")
                                .font(.system(size: 9, weight: .medium))
                                .foregroundStyle(theme.secondary)
                        }

                        if !snap.opportunities.isEmpty {
                            HStack(spacing: 8) {
                                ForEach(snap.opportunities.prefix(3)) { item in
                                    VStack(alignment: .leading, spacing: 2) {
                                        HStack(spacing: 4) {
                                            Circle()
                                                .fill(Color(hex: item.hex))
                                                .frame(width: 6, height: 6)
                                            Text(item.label)
                                                .font(.system(size: 9.5, weight: .medium))
                                                .foregroundStyle(theme.muted)
                                                .lineLimit(1)
                                        }
                                        Text(RhythmBioEngine.formatDuration(item.remainingMin))
                                            .font(.system(size: 14, weight: .semibold, design: .rounded))
                                            .monospacedDigit()
                                            .foregroundStyle(theme.primary)
                                    }
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                }
                            }
                        } else {
                            Text("All waking windows complete. Let deep recovery run.")
                                .font(.system(size: 10.5))
                                .foregroundStyle(theme.secondary)
                        }
                    }

                    Spacer(minLength: 0)

                    // Footnote: Interactive biological anchors + scientific honesty caption
                    HStack(spacing: 6) {
                        Text("\(snap.nextInflection) · Estimated model")
                            .font(.system(size: 8.5))
                            .foregroundStyle(theme.muted)
                            .lineLimit(1)
                        Spacer(minLength: 2)
                        if snap.isAwake {
                            InteractiveAnchorChip(
                                intent: ToggleMorningLightIntent(),
                                icon: entry.dailyLog.gotMorningLight ? "sun.max.fill" : "sun.max",
                                label: entry.dailyLog.gotMorningLight ? "Light ✓" : "Light",
                                isActive: entry.dailyLog.gotMorningLight,
                                accentColor: Color(hex: "#E5A832"),
                                theme: theme
                            )
                            InteractiveAnchorChip(
                                intent: LogCaffeineIntent(),
                                icon: "cup.and.saucer",
                                label: entry.dailyLog.caffeineMinutes.isEmpty ? "+Cup" : "\(entry.dailyLog.caffeineMinutes.count) cup",
                                isActive: !entry.dailyLog.caffeineMinutes.isEmpty,
                                accentColor: Color(hex: "#C78652"),
                                theme: theme
                            )
                        }
                    }
                }
                .padding(16)
            }
        }
        .containerBackground(for: .widget) {
            if family == .accessoryInline || family == .accessoryCircular || family == .accessoryRectangular {
                Color.clear
            } else {
                SkyBackdropView(theme: theme, starSkyLimitRatio: family == .systemLarge ? 0.46 : 1.0)
            }
        }
    }
}

struct RhythmClockWidget: Widget {
    let kind: String = "RhythmClockWidget"

    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: kind, intent: ConfigureRhythmWidgetIntent.self, provider: RhythmProvider()) { entry in
            RhythmClockWidgetView(entry: entry)
        }
        .configurationDisplayName("RHYTHM Body Clock")
        .description("Living 24-hour biological dial, dual circadian tide graph, and interactive daily anchors for Lock Screen, Home Screen, and StandBy.")
        .supportedFamilies([
            .accessoryInline,
            .accessoryCircular,
            .accessoryRectangular,
            .systemSmall,
            .systemMedium,
            .systemLarge,
        ])
        .contentMarginsDisabled()
    }
}

// MARK: - Widget 2: RHYTHM Awake Horizon & Remaining Opportunities (Smart Stack Companion)

struct RhythmAwakeWidgetView: View {
    let entry: RhythmEntry

    var body: some View {
        let snap = entry.snapshot
        let theme = SkyTheme.forTime(nowMin: snap.nowMin, solar: snap.solar)
        let activeColor = Color(hex: theme.isDark ? snap.activePhase.def.nightHex : snap.activePhase.def.dayHex)

        VStack(alignment: .leading, spacing: 7) {
            HStack {
                Text("YOUR AWAKE HORIZON")
                    .font(.system(size: 9.5, weight: .bold))
                    .tracking(0.8)
                    .foregroundStyle(theme.muted)
                Spacer()
                Text(snap.bioStateLabel)
                    .font(.system(size: 9.8, weight: .semibold))
                    .foregroundStyle(activeColor)
                    .widgetAccentable()
            }

            HStack(alignment: .firstTextBaseline) {
                Text(snap.isAwake ? "\(snap.awakePercent)%" : "Resting")
                    .font(.system(size: 29, weight: .light, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(theme.primary)
                Spacer()
                Text(snap.isAwake
                     ? "\(RhythmBioEngine.formatDuration(snap.minutesUntilSleep)) before sleep"
                     : "\(RhythmBioEngine.formatDuration(snap.minutesUntilWake)) until wake")
                    .font(.system(size: 11.5, weight: .medium))
                    .foregroundStyle(theme.secondary)
            }

            AwakeHorizonBar(snapshot: snap, theme: theme, activeColor: activeColor)

            HStack(alignment: .bottom, spacing: 8) {
                if !snap.opportunities.isEmpty {
                    ForEach(snap.opportunities.prefix(3)) { item in
                        VStack(alignment: .leading, spacing: 1.5) {
                            HStack(spacing: 4) {
                                Circle()
                                    .fill(Color(hex: item.hex))
                                    .frame(width: 5.5, height: 5.5)
                                Text(item.label)
                                    .font(.system(size: 9.5, weight: .medium))
                                    .foregroundStyle(theme.muted)
                                    .lineLimit(1)
                            }
                            Text(RhythmBioEngine.formatDuration(item.remainingMin))
                                .font(.system(size: 13.5, weight: .semibold, design: .rounded))
                                .monospacedDigit()
                                .foregroundStyle(theme.primary)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                } else {
                    Text("Waking day complete · Deep recovery active")
                        .font(.system(size: 11))
                        .foregroundStyle(theme.secondary)
                }

                InteractiveAnchorChip(
                    intent: LogWakeNowIntent(),
                    icon: "sunrise",
                    label: "Woke Now",
                    isActive: entry.dailyLog.adaptiveWakeOverrideMin != nil,
                    accentColor: Color(hex: "#E5A832"),
                    theme: theme
                )
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 13)
        .containerBackground(for: .widget) {
            SkyBackdropView(theme: theme)
        }
    }
}

struct RhythmAwakeDayWidget: Widget {
    let kind: String = "RhythmAwakeDayWidget"

    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: kind, intent: ConfigureRhythmWidgetIntent.self, provider: RhythmProvider()) { entry in
            RhythmAwakeWidgetView(entry: entry)
        }
        .configurationDisplayName("RHYTHM Awake Horizon")
        .description("Proportional waking-day phase ribbon, remaining opportunities, and 1-tap adaptive wake anchor for your Smart Stack.")
        .supportedFamilies([.systemMedium])
        .contentMarginsDisabled()
    }
}

// MARK: - Widget Bundle

@main
struct RhythmWidgetBundle: WidgetBundle {
    var body: some Widget {
        RhythmClockWidget()
        RhythmAwakeDayWidget()
    }
}
