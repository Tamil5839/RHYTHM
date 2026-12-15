import SwiftUI
import WidgetKit

@main
struct RhythmApp: App {
    var body: some Scene {
        WindowGroup {
            RhythmHomeView()
        }
    }
}

struct RhythmHomeView: View {
    @Environment(\.scenePhase) private var scenePhase
    @State private var prefs = RhythmPreferences.load()
    @State private var dailyLog = DailyBioLog.load()
    @State private var weather: LiveWeather?
    @State private var showSettings = false
    @State private var peekTime = false

    private func reloadFromSharedGroup() {
        prefs = RhythmPreferences.load()
        dailyLog = DailyBioLog.load()
    }

    private func saveDailyLog() {
        dailyLog.save()
        WidgetCenter.shared.reloadAllTimelines()
    }

    var body: some View {
        TimelineView(.periodic(from: .now, by: 15)) { context in
            let snap = RhythmBioEngine.snapshot(for: context.date, prefs: prefs, dailyLog: dailyLog)
            let theme = SkyTheme.forTime(nowMin: snap.nowMin, solar: snap.solar)
            let activeColor = Color(hex: theme.isDark ? snap.activePhase.def.nightHex : snap.activePhase.def.dayHex)

            ZStack {
                SkyBackdropView(theme: theme, starSkyLimitRatio: 0.65)
                    .ignoresSafeArea()

                VStack(spacing: 16) {
                    // Top bar
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("RHYTHM")
                                .font(.system(size: 13, weight: .semibold))
                                .tracking(3)
                                .foregroundStyle(theme.primary)
                            Text(prefs.mode.title)
                                .font(.system(size: 12))
                                .foregroundStyle(theme.muted)
                        }
                        Spacer()
                        Button {
                            showSettings = true
                        } label: {
                            HStack(spacing: 6) {
                                Text(weather.map { "\($0.temperatureC)° · \(prefs.cityName)" } ?? prefs.cityName)
                                    .font(.system(size: 13, weight: .medium))
                                Image(systemName: "slider.horizontal.3")
                                    .font(.system(size: 13))
                            }
                            .foregroundStyle(theme.primary)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .background(.ultraThinMaterial, in: Capsule())
                        }
                    }
                    .padding(.horizontal, 20)

                    Spacer()

                    // Living 24-Hour Biological Dial
                    ZStack {
                        RhythmDialCanvas(snapshot: snap, theme: theme, showCenterCountdown: false, showCenterContent: false)
                            .frame(maxWidth: 340, maxHeight: 340)

                        VStack(spacing: 5) {
                            HStack(spacing: 6) {
                                Image(systemName: snap.activePhase.def.category.sfSymbol)
                                    .font(.system(size: 14, weight: .medium))
                                    .foregroundStyle(activeColor)
                                Text(snap.activePhase.def.name.uppercased())
                                    .font(.system(size: 12, weight: .bold))
                                    .tracking(1.4)
                                    .foregroundStyle(theme.primary)
                            }
                            Text(RhythmBioEngine.formatDuration(ceil(snap.activePhase.remainingMin), paddedHours: true))
                                .font(.system(size: 36, weight: .light, design: .rounded))
                                .monospacedDigit()
                                .foregroundStyle(theme.primary)
                            Text("remaining")
                                .font(.system(size: 11))
                                .foregroundStyle(theme.muted)
                            Text(snap.activePhase.def.prompt)
                                .font(.system(size: 12))
                                .multilineTextAlignment(.center)
                                .foregroundStyle(theme.secondary)
                                .frame(maxWidth: 165)
                            Text(snap.nextInflection)
                                .font(.system(size: 11, weight: .medium))
                                .foregroundStyle(theme.muted)
                                .lineLimit(1)
                            if peekTime || prefs.showClockNumbers {
                                Text(RhythmBioEngine.formatClockTime(snap.nowMin, use24Hour: prefs.use24Hour))
                                    .font(.system(size: 11, weight: .medium, design: .rounded))
                                    .monospacedDigit()
                                    .foregroundStyle(theme.muted)
                            }
                        }
                        .padding(16)
                    }
                    .onTapGesture {
                        withAnimation(.easeInOut(duration: 0.25)) {
                            peekTime.toggle()
                        }
                    }

                    // Interactive Biological Anchors (100% synced with Home Screen interactive widgets)
                    HStack(spacing: 8) {
                        Button {
                            dailyLog.gotMorningLight.toggle()
                            saveDailyLog()
                        } label: {
                            Label(dailyLog.gotMorningLight ? "Light Anchored" : "Morning Light", systemImage: dailyLog.gotMorningLight ? "sun.max.fill" : "sun.max")
                                .font(.system(size: 12, weight: .medium))
                                .foregroundStyle(dailyLog.gotMorningLight ? Color(hex: "#E5A832") : theme.primary)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .background(.ultraThinMaterial, in: Capsule())
                        }

                        Button {
                            let comps = Calendar.current.dateComponents([.hour, .minute], from: Date())
                            let nowMin = Double((comps.hour ?? 9) * 60 + (comps.minute ?? 0))
                            dailyLog.caffeineMinutes.append(nowMin)
                            saveDailyLog()
                        } label: {
                            let count = dailyLog.caffeineMinutes.count
                            Label(count == 0 ? "+ Coffee" : "\(count) Cup\(count == 1 ? "" : "s")", systemImage: "cup.and.saucer")
                                .font(.system(size: 12, weight: .medium))
                                .foregroundStyle(count > 0 ? Color(hex: "#C78652") : theme.primary)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .background(.ultraThinMaterial, in: Capsule())
                        }
                    }

                    // Horizon pill
                    HStack(spacing: 10) {
                        if snap.isAwake {
                            Text("\(RhythmBioEngine.formatDuration(snap.minutesSinceWaking)) awake")
                            Text("·")
                            Text("\(RhythmBioEngine.formatDuration(snap.minutesUntilSleep)) to sleep")
                            Text("·")
                            Text(snap.bioStateLabel)
                                .foregroundStyle(activeColor)
                        } else {
                            Text("Recovery · \(RhythmBioEngine.formatDuration(snap.minutesUntilWake)) to wake")
                        }
                    }
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(theme.secondary)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 9)
                    .background(.ultraThinMaterial, in: Capsule())

                    Text("Estimated circadian model · Local solar & weather")
                        .font(.system(size: 10))
                        .foregroundStyle(theme.muted)

                    Spacer()
                }
                .padding(.vertical, 12)
            }
            .task {
                weather = await WeatherClient.fetch(latitude: prefs.latitude, longitude: prefs.longitude)
            }
            .onChange(of: scenePhase) { _, newPhase in
                if newPhase == .active {
                    reloadFromSharedGroup()
                }
            }
            .sheet(isPresented: $showSettings) {
                RhythmSettingsView(prefs: $prefs, dailyLog: $dailyLog)
            }
        }
    }
}

struct RhythmSettingsView: View {
    @Binding var prefs: RhythmPreferences
    @Binding var dailyLog: DailyBioLog
    @Environment(\.dismiss) private var dismiss

    private let sleepHourOptions: [Double?] = [nil, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0]

    var body: some View {
        NavigationStack {
            Form {
                Section("Rhythm Mode") {
                    Picker("Mode", selection: $prefs.mode) {
                        ForEach(RhythmMode.allCases) { mode in
                            Text(mode.title).tag(mode)
                        }
                    }
                    .pickerStyle(.inline)
                }

                Section("Schedule Presets") {
                    Button("Classic (6:00 AM – 10:30 PM)") {
                        prefs.wakeMin = 360
                        prefs.bedMin = 1350
                        syncWidgets()
                    }
                    Button("Bengaluru Target (8:00 AM – 12:00 AM)") {
                        prefs.mode = .personal
                        prefs.wakeMin = 480
                        prefs.bedMin = 0
                        syncWidgets()
                    }
                    Button("Night Owl (10:00 AM – 2:00 AM)") {
                        prefs.mode = .personal
                        prefs.wakeMin = 600
                        prefs.bedMin = 120
                        syncWidgets()
                    }
                    Button("I Woke Up Now (Adaptive)") {
                        let comps = Calendar.current.dateComponents([.hour, .minute], from: Date())
                        let nowMin = (comps.hour ?? 8) * 60 + (comps.minute ?? 0)
                        prefs.mode = .adaptive
                        prefs.wakeMin = nowMin
                        prefs.bedMin = RhythmBioEngine.modDayInt(nowMin - 480)
                        dailyLog.adaptiveWakeOverrideMin = nowMin
                        syncWidgets()
                    }
                }

                Section("Today's Biological Anchors") {
                    Picker("Last night's sleep", selection: $dailyLog.lastNightSleepHours) {
                        ForEach(sleepHourOptions, id: \.self) { opt in
                            if let hrs = opt {
                                Text(String(format: "%.1f hours", hrs)).tag(opt)
                            } else {
                                Text("Use habitual schedule").tag(opt)
                            }
                        }
                    }
                    Toggle("Got 10m outdoor morning light", isOn: $dailyLog.gotMorningLight)
                    if !dailyLog.caffeineMinutes.isEmpty {
                        Button("Clear today's caffeine logs (\(dailyLog.caffeineMinutes.count))", role: .destructive) {
                            dailyLog.caffeineMinutes.removeAll()
                            syncWidgets()
                        }
                    }
                }

                Section("Display") {
                    Toggle("Show conventional clock time", isOn: $prefs.showClockNumbers)
                    Toggle("24-hour time format", isOn: $prefs.use24Hour)
                }
            }
            .navigationTitle("Personalize RHYTHM")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") {
                        syncWidgets()
                        dismiss()
                    }
                }
            }
        }
    }

    private func syncWidgets() {
        prefs.save()
        dailyLog.save()
        WidgetCenter.shared.reloadAllTimelines()
    }
}
