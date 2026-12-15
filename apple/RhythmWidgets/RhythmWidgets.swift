import SwiftUI
import WidgetKit

// MARK: - Timeline Provider

struct RhythmEntry: TimelineEntry {
    let date: Date
    let snapshot: RhythmSnapshot
    let weather: LiveWeather?
    let prefs: RhythmPreferences
}

struct RhythmProvider: TimelineProvider {
    func placeholder(in context: Context) -> RhythmEntry {
        let prefs = RhythmPreferences()
        return RhythmEntry(date: Date(), snapshot: RhythmBioEngine.snapshot(prefs: prefs), weather: nil, prefs: prefs)
    }

    func getSnapshot(in context: Context, completion: @escaping (RhythmEntry) -> Void) {
        let prefs = RhythmPreferences.load()
        let entry = RhythmEntry(date: Date(), snapshot: RhythmBioEngine.snapshot(prefs: prefs), weather: nil, prefs: prefs)
        completion(entry)
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<RhythmEntry>) -> Void) {
        Task {
            let prefs = RhythmPreferences.load()
            let weather = await WeatherClient.fetch(latitude: prefs.latitude, longitude: prefs.longitude)
            let now = Date()
            // Pre-generate 12 timeline entries (every 5 minutes for the next hour) for crisp battery-efficient countdowns
            var entries: [RhythmEntry] = []
            for step in 0..<12 {
                let entryDate = Calendar.current.date(byAdding: .minute, value: step * 5, to: now) ?? now
                let snap = RhythmBioEngine.snapshot(for: entryDate, prefs: prefs)
                entries.append(RhythmEntry(date: entryDate, snapshot: snap, weather: weather, prefs: prefs))
            }
            completion(Timeline(entries: entries, policy: .atEnd))
        }
    }
}

// MARK: - Segmented Tactile Progress Capsules

struct SegmentedCapsulesView: View {
    let progress: Double
    let activeColor: Color
    let trackColor: Color
    let segments: Int = 10

    var body: some View {
        let filled = max(1, min(segments, Int((progress * Double(segments)).rounded())))
        HStack(spacing: 3.5) {
            ForEach(0..<segments, id: \.self) { idx in
                Capsule()
                    .fill(idx < filled ? activeColor : trackColor.opacity(0.16))
                    .frame(height: 4.5)
            }
        }
    }
}

// MARK: - Widget 1: RHYTHM Biological Clock (Lock Screen + Home Small/Medium/Large + StandBy)

struct RhythmClockWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: RhythmEntry

    var body: some View {
        let snap = entry.snapshot
        let theme = SkyTheme.forTime(nowMin: snap.nowMin, solar: snap.solar)
        let activeColor = Color(hex: theme.isDark ? snap.activePhase.def.nightHex : snap.activePhase.def.dayHex)

        Group {
            switch family {
            case .accessoryInline:
                Label(
                    "\(snap.activePhase.def.shortName) · \(RhythmBioEngine.formatDuration(ceil(snap.activePhase.remainingMin))) left",
                    systemImage: snap.activePhase.def.category.sfSymbol
                )

            case .accessoryCircular:
                ZStack {
                    AccessoryWidgetBackground()
                    Gauge(value: snap.activePhase.progress) {
                        Image(systemName: snap.activePhase.def.category.sfSymbol)
                    } currentValueLabel: {
                        Text(RhythmBioEngine.formatDuration(ceil(snap.activePhase.remainingMin)))
                            .font(.system(size: 10, weight: .semibold, design: .rounded))
                            .monospacedDigit()
                    }
                    .gaugeStyle(.accessoryCircular)
                }

            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 4) {
                        Image(systemName: snap.activePhase.def.category.sfSymbol)
                            .font(.system(size: 11, weight: .semibold))
                        Text(snap.activePhase.def.name.uppercased())
                            .font(.system(size: 11, weight: .bold))
                            .lineLimit(1)
                    }
                    Text("\(RhythmBioEngine.formatDuration(ceil(snap.activePhase.remainingMin))) left · \(snap.bioStateLabel)")
                        .font(.system(size: 11, weight: .medium))
                        .lineLimit(1)
                    Text("Next → \(snap.nextPhase.def.shortName) · \(snap.nextGate.label) \(RhythmBioEngine.formatClockTime(Double(snap.nextGate.minuteOfDay), use24Hour: entry.prefs.use24Hour))")
                        .font(.system(size: 10))
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

            case .systemSmall:
                VStack(spacing: 4) {
                    RhythmDialCanvas(snapshot: snap, theme: theme, showCenterCountdown: true)
                        .frame(maxHeight: 106)
                    Text(snap.activePhase.def.name.uppercased())
                        .font(.system(size: 10, weight: .bold))
                        .tracking(0.8)
                        .foregroundStyle(theme.primary)
                        .lineLimit(1)
                    Text(snap.bioStateLabel)
                        .font(.system(size: 9.5, weight: .medium))
                        .foregroundStyle(theme.muted)
                        .lineLimit(1)
                }
                .padding(10)

            case .systemMedium:
                HStack(spacing: 14) {
                    RhythmDialCanvas(snapshot: snap, theme: theme, showCenterCountdown: false)
                        .frame(width: 122, height: 122)

                    VStack(alignment: .leading, spacing: 5) {
                        HStack {
                            Text(snap.activePhase.def.name.uppercased())
                                .font(.system(size: 10.5, weight: .bold))
                                .tracking(0.8)
                                .foregroundStyle(theme.primary)
                                .lineLimit(1)
                            Spacer()
                            if let w = entry.weather {
                                Text("\(w.temperatureC)° \(entry.prefs.cityName)")
                                    .font(.system(size: 10, weight: .medium))
                                    .foregroundStyle(theme.muted)
                                    .lineLimit(1)
                            }
                        }

                        HStack(alignment: .firstTextBaseline, spacing: 4) {
                            Text(RhythmBioEngine.formatDuration(ceil(snap.activePhase.remainingMin), paddedHours: true))
                                .font(.system(size: 27, weight: .light, design: .rounded))
                                .monospacedDigit()
                                .foregroundStyle(theme.primary)
                            Text("left")
                                .font(.system(size: 11))
                                .foregroundStyle(theme.muted)
                        }

                        SegmentedCapsulesView(
                            progress: snap.activePhase.progress,
                            activeColor: activeColor,
                            trackColor: theme.isDark ? .white : .black
                        )

                        Text(snap.activePhase.def.prompt)
                            .font(.system(size: 11))
                            .foregroundStyle(theme.secondary)
                            .lineLimit(2)

                        Text(snap.isAwake
                             ? "\(snap.bioStateLabel) · \(RhythmBioEngine.formatDuration(snap.minutesUntilSleep)) to sleep"
                             : "Recovery · \(RhythmBioEngine.formatDuration(snap.minutesUntilWake)) to wake")
                            .font(.system(size: 9.5, weight: .medium))
                            .foregroundStyle(theme.muted)
                            .lineLimit(1)
                    }
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 12)

            default: // .systemLarge
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text("RHYTHM")
                            .font(.system(size: 10.5, weight: .semibold))
                            .tracking(2.0)
                            .foregroundStyle(theme.muted)
                        Spacer()
                        Text(entry.weather.map { "\($0.temperatureC)° \($0.conditionLabel) · \(entry.prefs.cityName)" } ?? entry.prefs.cityName)
                            .font(.system(size: 10.5, weight: .medium))
                            .foregroundStyle(theme.secondary)
                    }

                    HStack(spacing: 14) {
                        RhythmDialCanvas(snapshot: snap, theme: theme, showCenterCountdown: false)
                            .frame(width: 120, height: 120)

                        VStack(alignment: .leading, spacing: 4) {
                            Text(snap.activePhase.def.name.uppercased())
                                .font(.system(size: 11, weight: .bold))
                                .tracking(0.8)
                                .foregroundStyle(theme.primary)
                            Text(RhythmBioEngine.formatDuration(ceil(snap.activePhase.remainingMin), paddedHours: true))
                                .font(.system(size: 28, weight: .light, design: .rounded))
                                .monospacedDigit()
                                .foregroundStyle(theme.primary)
                            SegmentedCapsulesView(
                                progress: snap.activePhase.progress,
                                activeColor: activeColor,
                                trackColor: theme.isDark ? .white : .black
                            )
                            Text(snap.bioStateLabel)
                                .font(.system(size: 10.5, weight: .semibold))
                                .foregroundStyle(activeColor)
                            Text("Next → \(snap.nextPhase.def.name)")
                                .font(.system(size: 10.5))
                                .foregroundStyle(theme.muted)
                        }
                    }

                    Divider().opacity(0.25)

                    // Biological Balance (Process C vs Process S)
                    VStack(alignment: .leading, spacing: 5) {
                        HStack {
                            Text("BIOLOGICAL BALANCE")
                                .font(.system(size: 9.5, weight: .bold))
                                .tracking(1.0)
                                .foregroundStyle(theme.muted)
                            Spacer()
                            Text("Alertness \(Int((snap.alertness * 100).rounded()))% · Pressure \(Int((snap.sleepPressure * 100).rounded()))%")
                                .font(.system(size: 9.5, weight: .medium))
                                .monospacedDigit()
                                .foregroundStyle(theme.secondary)
                        }
                        ProgressView(value: snap.alertness).tint(activeColor)
                        ProgressView(value: snap.sleepPressure).tint(Color(hex: "#8C84C4"))
                    }

                    // 3 Biological Gates
                    HStack {
                        ForEach(snap.gates) { gate in
                            VStack(alignment: .leading, spacing: 2) {
                                Text(gate.label)
                                    .font(.system(size: 9.5, weight: .medium))
                                    .foregroundStyle(theme.muted)
                                Text(RhythmBioEngine.formatClockTime(Double(gate.minuteOfDay), use24Hour: entry.prefs.use24Hour))
                                    .font(.system(size: 11.5, weight: .semibold, design: .rounded))
                                    .monospacedDigit()
                                    .foregroundStyle(theme.primary.opacity(gate.isPassed ? 0.52 : 0.96))
                            }
                            if gate.id != snap.gates.last?.id { Spacer() }
                        }
                    }

                    Divider().opacity(0.25)

                    // Awake Day & Remaining Opportunities
                    VStack(alignment: .leading, spacing: 4) {
                        HStack {
                            Text(snap.isAwake ? "AWAKE DAY · \(snap.awakePercent)%" : "NOCTURNAL RECOVERY")
                                .font(.system(size: 9.5, weight: .bold))
                                .tracking(1.0)
                                .foregroundStyle(theme.muted)
                            Spacer()
                            Text(snap.isAwake ? "\(RhythmBioEngine.formatDuration(snap.minutesUntilSleep)) to sleep" : "\(RhythmBioEngine.formatDuration(snap.minutesUntilWake)) to wake")
                                .font(.system(size: 9.5, weight: .medium))
                                .foregroundStyle(theme.secondary)
                        }
                        ForEach(snap.opportunities.prefix(3)) { item in
                            HStack {
                                Image(systemName: item.category.sfSymbol)
                                    .font(.system(size: 10.5))
                                    .foregroundStyle(Color(hex: item.hex))
                                Text(item.label)
                                    .font(.system(size: 11.5, weight: .medium))
                                    .foregroundStyle(theme.primary)
                                Spacer()
                                Text(RhythmBioEngine.formatDuration(item.remainingMin))
                                    .font(.system(size: 11.5, weight: .semibold))
                                    .monospacedDigit()
                                    .foregroundStyle(theme.secondary)
                            }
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
                LinearGradient(colors: [theme.top, theme.bottom], startPoint: .top, endPoint: .bottom)
            }
        }
    }
}

struct RhythmClockWidget: Widget {
    let kind: String = "RhythmClockWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: RhythmProvider()) { entry in
            RhythmClockWidgetView(entry: entry)
        }
        .configurationDisplayName("RHYTHM Body Clock")
        .description("Living 24-hour biological dial, circadian alertness wave, and phase countdown for Home Screen, Lock Screen, and StandBy.")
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

// MARK: - Widget 2: Awake Day % Smart Stack Widget

struct RhythmAwakeWidgetView: View {
    let entry: RhythmEntry

    var body: some View {
        let snap = entry.snapshot
        let theme = SkyTheme.forTime(nowMin: snap.nowMin, solar: snap.solar)
        let activeColor = Color(hex: theme.isDark ? snap.activePhase.def.nightHex : snap.activePhase.def.dayHex)

        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("YOUR AWAKE DAY")
                    .font(.system(size: 10, weight: .bold))
                    .tracking(1.2)
                    .foregroundStyle(theme.muted)
                Spacer()
                Text(snap.bioStateLabel)
                    .font(.system(size: 10, weight: .medium))
                    .foregroundStyle(theme.secondary)
            }

            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(snap.isAwake ? "\(snap.awakePercent)%" : "Resting")
                    .font(.system(size: 32, weight: .light, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(theme.primary)
                Text(snap.isAwake
                     ? "\(RhythmBioEngine.formatDuration(snap.minutesUntilSleep)) to sleep"
                     : "\(RhythmBioEngine.formatDuration(snap.minutesUntilWake)) to wake")
                    .font(.system(size: 12))
                    .foregroundStyle(theme.secondary)
            }

            SegmentedCapsulesView(
                progress: Double(snap.awakePercent) / 100.0,
                activeColor: activeColor,
                trackColor: theme.isDark ? .white : .black
            )

            HStack {
                ForEach(snap.opportunities.prefix(3)) { item in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(item.label)
                            .font(.system(size: 10, weight: .medium))
                            .foregroundStyle(theme.muted)
                        Text(RhythmBioEngine.formatDuration(item.remainingMin))
                            .font(.system(size: 13, weight: .semibold, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(theme.primary)
                    }
                    if item.id != snap.opportunities.prefix(3).last?.id { Spacer() }
                }
            }
        }
        .padding(16)
        .containerBackground(for: .widget) {
            LinearGradient(colors: [theme.top, theme.bottom], startPoint: .top, endPoint: .bottom)
        }
    }
}

struct RhythmAwakeDayWidget: Widget {
    let kind: String = "RhythmAwakeDayWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: RhythmProvider()) { entry in
            RhythmAwakeWidgetView(entry: entry)
        }
        .configurationDisplayName("RHYTHM Awake Day %")
        .description("See how much of your waking day remains and today’s remaining opportunities at a glance.")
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
