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
    @State private var prefs = RhythmPreferences.load()
    @State private var weather: LiveWeather?
    @State private var showSettings = false
    @State private var peekTime = false

    var body: some View {
        TimelineView(.periodic(from: .now, by: 15)) { context in
            let snap = RhythmBioEngine.snapshot(for: context.date, prefs: prefs)
            let theme = SkyTheme.forTime(nowMin: snap.nowMin, solar: snap.solar)
            let activeColor = Color(hex: theme.isDark ? snap.activePhase.def.nightHex : snap.activePhase.def.dayHex)

            ZStack {
                LinearGradient(colors: [theme.top, theme.bottom], startPoint: .top, endPoint: .bottom)
                    .ignoresSafeArea()

                VStack(spacing: 18) {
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
                            Text("Next → \(snap.nextPhase.def.shortName)")
                                .font(.system(size: 11, weight: .medium))
                                .foregroundStyle(theme.muted)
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

                    // Horizon pill
                    HStack(spacing: 12) {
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
                    .font(.system(size: 12.5, weight: .medium))
                    .foregroundStyle(theme.secondary)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 9)
                    .background(.ultraThinMaterial, in: Capsule())

                    Spacer()
                }
                .padding(.vertical, 12)
            }
            .task {
                weather = await WeatherClient.fetch(latitude: prefs.latitude, longitude: prefs.longitude)
            }
            .sheet(isPresented: $showSettings) {
                RhythmSettingsView(prefs: $prefs)
            }
        }
    }
}

struct RhythmSettingsView: View {
    @Binding var prefs: RhythmPreferences
    @Environment(\.dismiss) private var dismiss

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
                        let cal = Calendar.current
                        let comps = cal.dateComponents([.hour, .minute], from: Date())
                        let nowMin = (comps.hour ?? 8) * 60 + (comps.minute ?? 0)
                        prefs.mode = .adaptive
                        prefs.wakeMin = nowMin
                        prefs.bedMin = RhythmBioEngine.modDayInt(nowMin - 480)
                        syncWidgets()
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
        WidgetCenter.shared.reloadAllTimelines()
    }
}
