import Foundation
import SwiftUI

// MARK: - Domain Models

public enum RhythmMode: String, Codable, CaseIterable, Identifiable {
    case reference
    case personal
    case adaptive

    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .reference: return "Reference Rhythm"
        case .personal: return "Personal Rhythm"
        case .adaptive: return "Adaptive Rhythm"
        }
    }
}

public enum PhaseCategory: String, Codable {
    case wake, focus, recharge, movement, personal, winddown, sleep

    public var sfSymbol: String {
        switch self {
        case .wake: return "sunrise"
        case .focus: return "scope"
        case .recharge: return "leaf"
        case .movement: return "waveform.path.ecg"
        case .personal: return "sunset"
        case .winddown: return "book.closed"
        case .sleep: return "moon.stars"
        }
    }
}

public struct PhaseDefinition: Identifiable, Hashable {
    public let id: String
    public let name: String
    public let shortName: String
    public let prompt: String
    public let startMin: Int
    public let endMin: Int
    public let dayHex: String
    public let nightHex: String
    public let category: PhaseCategory
    public let isSleep: Bool
}

public struct ComputedPhase: Identifiable {
    public let def: PhaseDefinition
    public let durationMin: Int
    public let isActive: Bool
    public let isCompleted: Bool
    public let progress: Double
    public let remainingMin: Double

    public var id: String { def.id }
}

public struct BiologicalGate: Identifiable {
    public let id: String
    public let label: String
    public let minuteOfDay: Int
    public let hex: String
    public let isPassed: Bool
    public let isWindowActive: Bool
}

public struct BioPoint {
    public let minuteOfDay: Int
    public let readiness: Double
}

public struct TidePoint {
    /// Normalized progress across waking day [0...1]
    public let fraction: Double
    /// Estimated circadian alerting signal (Process C) [0...1]
    public let processC: Double
    /// Estimated homeostatic sleep pressure (Process S) [0...1]
    public let processS: Double
}

public struct OpportunitySlice: Identifiable {
    public var id: String { category.rawValue }
    public let category: PhaseCategory
    public let label: String
    public let hex: String
    public let remainingMin: Double
}

public struct SolarTimes {
    public let sunriseMin: Int
    public let sunsetMin: Int
    public let daylightMin: Int
}

public struct RhythmSnapshot {
    public let date: Date
    public let nowMin: Double
    public let wakeMin: Int
    public let bedMin: Int
    public let awakeTotalMin: Int
    public let nowOffsetFromWake: Double
    public let phases: [ComputedPhase]
    public let activePhase: ComputedPhase
    public let nextPhase: ComputedPhase
    public let phaseEndDate: Date
    public let isAwake: Bool
    public let minutesSinceWaking: Double
    public let minutesUntilSleep: Double
    public let minutesUntilWake: Double
    public let awakePercent: Int
    public let alertness: Double
    public let sleepPressure: Double
    public let sleepDebtHours: Double
    public let residualCaffeineAtBedPct: Int
    public let bioStateLabel: String
    public let nextInflection: String
    public let gates: [BiologicalGate]
    public let nextGate: BiologicalGate
    public let bioCurve: [BioPoint]
    public let tideCurve: [TidePoint]
    public let opportunities: [OpportunitySlice]
    public let solar: SolarTimes
    public let relevanceScore: Float
}

// MARK: - Shared App Group Store (Synced between App & Interactive Widgets)

public struct RhythmPreferences: Codable {
    public var mode: RhythmMode = .reference
    public var wakeMin: Int = 360      // 6:00 AM
    public var bedMin: Int = 1350      // 10:30 PM
    public var cityName: String = "Bengaluru"
    public var latitude: Double = 12.9716
    public var longitude: Double = 77.5946
    public var showClockNumbers: Bool = false
    public var use24Hour: Bool = false

    public static let appGroupID = "group.com.kalai.rhythm"
    private static let storageKey = "rhythm_ios_prefs_v2"

    public static func load() -> RhythmPreferences {
        let defaults = UserDefaults(suiteName: appGroupID) ?? .standard
        guard let data = defaults.data(forKey: storageKey),
              let decoded = try? JSONDecoder().decode(RhythmPreferences.self, from: data) else {
            return RhythmPreferences()
        }
        return decoded
    }

    public func save() {
        let defaults = UserDefaults(suiteName: Self.appGroupID) ?? .standard
        if let data = try? JSONEncoder().encode(self) {
            defaults.set(data, forKey: Self.storageKey)
        }
    }
}

/// Daily user-logged biological anchors (auto-resets at local day rollover, synced via App Group).
public struct DailyBioLog: Codable {
    public var dayKey: String
    public var gotMorningLight: Bool = false
    public var caffeineMinutes: [Double] = []
    public var lastNightSleepHours: Double? = nil
    public var adaptiveWakeOverrideMin: Int? = nil

    private static let storageKey = "rhythm_ios_daily_bio_log_v3"

    public static func todayKey(for date: Date = Date()) -> String {
        let comps = Calendar.current.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", comps.year ?? 2026, comps.month ?? 1, comps.day ?? 1)
    }

    public static func load(for date: Date = Date()) -> DailyBioLog {
        let key = todayKey(for: date)
        let defaults = UserDefaults(suiteName: RhythmPreferences.appGroupID) ?? .standard
        if let data = defaults.data(forKey: storageKey),
           let decoded = try? JSONDecoder().decode(DailyBioLog.self, from: data),
           decoded.dayKey == key {
            return decoded
        }
        return DailyBioLog(dayKey: key)
    }

    public func save() {
        let defaults = UserDefaults(suiteName: RhythmPreferences.appGroupID) ?? .standard
        if let data = try? JSONEncoder().encode(self) {
            defaults.set(data, forKey: Self.storageKey)
        }
    }
}

// MARK: - Circadian & Borbély Two-Process Engine

public enum RhythmBioEngine {
    public static let dayMinutes = 1440
    /// Population mean caffeine plasma half-life in healthy adults (~5.5h; wide individual variation 3–7h)
    public static let caffeineHalfLifeHours = 5.5

    public static func modDay(_ minutes: Double) -> Double {
        let m = minutes.truncatingRemainder(dividingBy: 1440)
        return m < 0 ? m + 1440 : m
    }

    public static func modDayInt(_ minutes: Int) -> Int {
        let m = minutes % dayMinutes
        return m < 0 ? m + dayMinutes : m
    }

    public static func cyclicDuration(start: Int, end: Int) -> Int {
        let d = modDayInt(end - start)
        return d == 0 ? dayMinutes : d
    }

    /// 12:00 PM -> 0° (top / solar zenith), 6:00 PM -> 90°, 12:00 AM -> 180°, 6:00 AM -> 270°
    public static func dialAngleDegrees(for minuteOfDay: Double) -> Double {
        (modDay(minuteOfDay - 720) / 1440.0) * 360.0
    }

    public static func formatDuration(_ minutes: Double, paddedHours: Bool = false) -> String {
        let safe = max(0, Int(minutes.rounded()))
        let h = safe / 60
        let m = safe % 60
        if h == 0 {
            return paddedHours ? String(format: "%02dm", m) : "\(m)m"
        }
        if paddedHours {
            return String(format: "%02dh %02dm", h, m)
        }
        return m == 0 ? "\(h)h" : String(format: "%dh %02dm", h, m)
    }

    public static func formatClockTime(_ minuteOfDay: Double, use24Hour: Bool = false) -> String {
        let n = Int(modDay(minuteOfDay))
        let h24 = n / 60
        let m = n % 60
        if use24Hour {
            return String(format: "%02d:%02d", h24, m)
        }
        let suffix = h24 >= 12 ? "PM" : "AM"
        let h12 = h24 % 12 == 0 ? 12 : h24 % 12
        return String(format: "%d:%02d %@", h12, m, suffix)
    }

    public static let referenceTemplate: [PhaseDefinition] = [
        PhaseDefinition(id: "r1", name: "Morning Reset", shortName: "Morning", prompt: "Step into daylight and anchor your mind.", startMin: 360, endMin: 540, dayHex: "#E5A832", nightHex: "#F0BC52", category: .wake, isSleep: false),
        PhaseDefinition(id: "r2", name: "Deep Focus", shortName: "Focus", prompt: "Solve difficult problems. Build something.", startMin: 540, endMin: 720, dayHex: "#2F82C4", nightHex: "#57A5E5", category: .focus, isSleep: false),
        PhaseDefinition(id: "r3", name: "Recharge", shortName: "Recharge", prompt: "Lunch, unhurried movement, and mental reset.", startMin: 720, endMin: 900, dayHex: "#559E74", nightHex: "#76C195", category: .recharge, isSleep: false),
        PhaseDefinition(id: "r4", name: "Physical Activity", shortName: "Activity", prompt: "Move your body and restore momentum.", startMin: 900, endMin: 1080, dayHex: "#E47835", nightHex: "#F29357", category: .movement, isSleep: false),
        PhaseDefinition(id: "r5", name: "Evening Relaxation", shortName: "Relax", prompt: "Unwind and let the workday dissolve.", startMin: 1080, endMin: 1260, dayHex: "#D85A58", nightHex: "#E77B79", category: .personal, isSleep: false),
        PhaseDefinition(id: "r6", name: "Digital Sunset", shortName: "Sunset", prompt: "Dim screens. Read and slow down.", startMin: 1260, endMin: 1350, dayHex: "#7D74B2", nightHex: "#A199D1", category: .winddown, isSleep: false),
        PhaseDefinition(id: "r7", name: "Sleep & Recovery", shortName: "Recovery", prompt: "Deep rest. Let your body repair.", startMin: 1350, endMin: 360, dayHex: "#2B406E", nightHex: "#4A66A1", category: .sleep, isSleep: true),
    ]

    public static let personalWeekdayTemplate: [PhaseDefinition] = [
        PhaseDefinition(id: "p1", name: "Wake & Reset", shortName: "Wake", prompt: "Sunlight, freshen up, and breakfast.", startMin: 480, endMin: 540, dayHex: "#E5A832", nightHex: "#F0BC52", category: .wake, isSleep: false),
        PhaseDefinition(id: "p2", name: "Preparation", shortName: "Prep", prompt: "Get ready and commute calmly.", startMin: 540, endMin: 630, dayHex: "#C89B45", nightHex: "#DFB664", category: .wake, isSleep: false),
        PhaseDefinition(id: "p3", name: "Deep Focus", shortName: "Focus", prompt: "Architecture, coding, and hard problems.", startMin: 630, endMin: 780, dayHex: "#2F82C4", nightHex: "#57A5E5", category: .focus, isSleep: false),
        PhaseDefinition(id: "p4", name: "Recharge", shortName: "Recharge", prompt: "Lunch and a gentle walk outside.", startMin: 780, endMin: 840, dayHex: "#559E74", nightHex: "#76C195", category: .recharge, isSleep: false),
        PhaseDefinition(id: "p5", name: "Light Work", shortName: "Light", prompt: "Reviews, testing, and collaborative flow.", startMin: 840, endMin: 960, dayHex: "#4B8EA8", nightHex: "#6EB2CC", category: .focus, isSleep: false),
        PhaseDefinition(id: "p6", name: "Second Focus", shortName: "Focus II", prompt: "Ship features and close open loops.", startMin: 960, endMin: 1140, dayHex: "#2872B2", nightHex: "#4E98D9", category: .focus, isSleep: false),
        PhaseDefinition(id: "p7", name: "Movement", shortName: "Move", prompt: "Leave work behind — commute, lift, or run.", startMin: 1140, endMin: 1230, dayHex: "#E47835", nightHex: "#F29357", category: .movement, isSleep: false),
        PhaseDefinition(id: "p8", name: "Relaxation", shortName: "Relax", prompt: "Dinner and unhurried personal time.", startMin: 1230, endMin: 1320, dayHex: "#D85A58", nightHex: "#E77B79", category: .personal, isSleep: false),
        PhaseDefinition(id: "p9", name: "Creation", shortName: "Create", prompt: "AI experiments and side projects.", startMin: 1320, endMin: 1380, dayHex: "#C76D8E", nightHex: "#DE8EAD", category: .personal, isSleep: false),
        PhaseDefinition(id: "p10", name: "Digital Sunset", shortName: "Sunset", prompt: "Put the phone down. Read and slow down.", startMin: 1380, endMin: 0, dayHex: "#7D74B2", nightHex: "#A199D1", category: .winddown, isSleep: false),
        PhaseDefinition(id: "p11", name: "Recovery", shortName: "Recovery", prompt: "Deep sleep. Restore focus for tomorrow.", startMin: 0, endMin: 480, dayHex: "#2B406E", nightHex: "#4A66A1", category: .sleep, isSleep: true),
    ]

    public static let personalWeekendTemplate: [PhaseDefinition] = [
        PhaseDefinition(id: "w1", name: "Slow Morning", shortName: "Morning", prompt: "Unhurried wake-up, sunlight, and coffee.", startMin: 540, endMin: 660, dayHex: "#E5A832", nightHex: "#F0BC52", category: .wake, isSleep: false),
        PhaseDefinition(id: "w2", name: "Creative Flow", shortName: "Create", prompt: "Build, read, or explore curiosity projects.", startMin: 660, endMin: 810, dayHex: "#2F82C4", nightHex: "#57A5E5", category: .focus, isSleep: false),
        PhaseDefinition(id: "w3", name: "Midday Recharge", shortName: "Recharge", prompt: "Long lunch, rest, and light wandering.", startMin: 810, endMin: 990, dayHex: "#559E74", nightHex: "#76C195", category: .recharge, isSleep: false),
        PhaseDefinition(id: "w4", name: "Active Afternoon", shortName: "Move", prompt: "Gym, run, or outdoors before sunset.", startMin: 990, endMin: 1140, dayHex: "#E47835", nightHex: "#F29357", category: .movement, isSleep: false),
        PhaseDefinition(id: "w5", name: "Evening Leisure", shortName: "Relax", prompt: "Friends, dinner, music, and unhurried rest.", startMin: 1140, endMin: 1350, dayHex: "#D85A58", nightHex: "#E77B79", category: .personal, isSleep: false),
        PhaseDefinition(id: "w6", name: "Digital Sunset", shortName: "Sunset", prompt: "Dim lights and ease into deep recovery.", startMin: 1350, endMin: 30, dayHex: "#7D74B2", nightHex: "#A199D1", category: .winddown, isSleep: false),
        PhaseDefinition(id: "w7", name: "Recovery", shortName: "Recovery", prompt: "Deep, restorative weekend sleep.", startMin: 30, endMin: 540, dayHex: "#2B406E", nightHex: "#4A66A1", category: .sleep, isSleep: true),
    ]

    public static func scaleSchedule(template: [PhaseDefinition], wakeMin: Int, bedMin: Int) -> [PhaseDefinition] {
        let awake = template.filter { !$0.isSleep }
        guard let sleep = template.first(where: { $0.isSleep }) else { return template }

        let target = max(240, min(1260, cyclicDuration(start: wakeMin, end: bedMin)))
        let effBed = modDayInt(wakeMin + target)
        let baseDurs = awake.map { cyclicDuration(start: $0.startMin, end: $0.endMin) }
        let baseTotal = Double(baseDurs.reduce(0, +))
        let isExact = wakeMin == template[0].startMin && effBed == sleep.startMin

        var durs: [Int]
        if isExact {
            durs = baseDurs
        } else {
            durs = baseDurs.map { max(20, Int((Double($0) / baseTotal * Double(target) / 5.0).rounded()) * 5) }
            var delta = target - durs.reduce(0, +)
            var idx = 0
            while delta != 0 && idx < 400 {
                let i = idx % durs.count
                let step = abs(delta) >= 5 ? (delta > 0 ? 5 : -5) : (delta > 0 ? 1 : -1)
                if durs[i] + step >= 15 {
                    durs[i] += step
                    delta -= step
                }
                idx += 1
            }
        }

        var cursor = wakeMin
        var scaled: [PhaseDefinition] = []
        for (phase, dur) in zip(awake, durs) {
            let s = modDayInt(cursor)
            let e = modDayInt(cursor + dur)
            cursor = e
            scaled.append(PhaseDefinition(
                id: phase.id, name: phase.name, shortName: phase.shortName, prompt: phase.prompt,
                startMin: s, endMin: e, dayHex: phase.dayHex, nightHex: phase.nightHex,
                category: phase.category, isSleep: false
            ))
        }
        scaled.append(PhaseDefinition(
            id: sleep.id, name: sleep.name, shortName: sleep.shortName, prompt: sleep.prompt,
            startMin: effBed, endMin: wakeMin, dayHex: sleep.dayHex, nightHex: sleep.nightHex,
            category: .sleep, isSleep: true
        ))
        return scaled
    }

    public static func computeSolarTimes(latitude: Double, longitude: Double, date: Date = Date()) -> SolarTimes {
        let cal = Calendar.current
        let doy = Double(cal.ordinality(of: .day, in: .year, for: date) ?? 1)
        let gamma = (2.0 * .pi / 365.0) * (doy - 1.0)
        let eq = 229.18 * (0.000075 + 0.001868 * cos(gamma) - 0.032077 * sin(gamma)
            - 0.014615 * cos(2 * gamma) - 0.040849 * sin(2 * gamma))
        let decl = 0.006918 - 0.399912 * cos(gamma) + 0.070257 * sin(gamma)
            - 0.006758 * cos(2 * gamma) + 0.000907 * sin(2 * gamma)
        let latRad = latitude * .pi / 180.0
        let cosHa = max(-0.99, min(0.99, cos(90.833 * .pi / 180.0) / (cos(latRad) * cos(decl)) - tan(latRad) * tan(decl)))
        let haDeg = acos(cosHa) * 180.0 / .pi
        let tzOffsetMin = Double(TimeZone.current.secondsFromGMT(for: date)) / 60.0
        let solarNoon = modDay(720.0 - 4.0 * longitude - eq + tzOffsetMin)
        return SolarTimes(
            sunriseMin: Int(modDay(solarNoon - 4.0 * haDeg).rounded()),
            sunsetMin: Int(modDay(solarNoon + 4.0 * haDeg).rounded()),
            daylightMin: Int((8.0 * haDeg).rounded())
        )
    }

    private static func circularHourDist(_ a: Double, _ b: Double) -> Double {
        let d = abs(a - b).truncatingRemainder(dividingBy: 24)
        return d > 12 ? 24 - d : d
    }

    /// Estimate residual caffeine fraction at target minute (wake-anchored cyclic hours, 5.5h mean half-life)
    public static func residualCaffeineAtBed(wakeMin: Int, awakeSpanMin: Int, caffeineLogsMin: [Double]) -> Double {
        guard !caffeineLogsMin.isEmpty else { return 0 }
        let awakeSpan = Double(awakeSpanMin)
        var totalRemaining = 0.0
        for logMin in caffeineLogsMin {
            let logOff = modDay(logMin - Double(wakeMin))
            guard logOff <= awakeSpan else { continue }
            let hoursToBed = max(0, (awakeSpan - logOff) / 60.0)
            totalRemaining += pow(0.5, hoursToBed / caffeineHalfLifeHours)
        }
        return min(1.0, totalRemaining)
    }

    private static func evalBio(
        minute: Double,
        wakeMin: Int,
        awakeSpanMin: Int,
        sleepDebtHours: Double
    ) -> (c: Double, s: Double, ready: Double) {
        let cbt = Double(modDayInt(wakeMin - 120))
        let hrsFromCbt = modDay(minute - cbt) / 60.0
        let phi = (2.0 * .pi * hrsFromCbt) / 24.0
        let awakeH = Double(awakeSpanMin) / 60.0
        let dlmoCenter = min(20.5, max(15.5, awakeH + 1.2))

        let baseC = 0.52 - 0.36 * cos(phi)
        let morning = 0.28 * exp(-pow(circularHourDist(hrsFromCbt, 6.2) / 2.5, 2))
        let dip = -0.26 * exp(-pow(circularHourDist(hrsFromCbt, 10.2) / 1.85, 2))
        let evening = 0.20 * exp(-pow(circularHourDist(hrsFromCbt, 13.8) / 2.2, 2))
        let dlmo = -0.24 * exp(-pow(circularHourDist(hrsFromCbt, dlmoCenter) / 2.2, 2))
        let processC = max(0.08, min(0.96, baseC + morning + dip + evening + dlmo))

        let offWake = modDay(minute - Double(wakeMin))
        let isAwake = offWake < Double(awakeSpanMin)
        // Sleep debt elevates starting adenosine pressure s0 (Borbély Process S)
        let s0 = min(0.38, 0.14 + max(0, sleepDebtHours) * 0.055)
        let processS: Double
        if isAwake {
            processS = 1.0 - (1.0 - s0) * exp(-(offWake / 60.0) / 18.2)
        } else {
            let sBed = 1.0 - (1.0 - s0) * exp(-awakeH / 18.2)
            processS = sBed * exp(-((offWake - Double(awakeSpanMin)) / 60.0) / 4.2)
        }

        let inertia = isAwake ? 0.24 * exp(-(offWake / 60.0) / 0.55) : 0.0
        let readiness = isAwake
            ? max(0.14, min(0.96, processC * 0.84 + (1.0 - processS) * 0.28 - 0.1 - inertia))
            : max(0.06, min(0.26, processC * 0.38))
        return (processC, processS, readiness)
    }

    public static func snapshot(
        for date: Date = Date(),
        prefs: RhythmPreferences = .load(),
        dailyLog: DailyBioLog? = nil
    ) -> RhythmSnapshot {
        let log = dailyLog ?? DailyBioLog.load(for: date)
        let cal = Calendar.current
        let comps = cal.dateComponents([.hour, .minute, .second, .weekday], from: date)
        let nowMin = Double((comps.hour ?? 0) * 60 + (comps.minute ?? 0)) + Double(comps.second ?? 0) / 60.0

        let effectiveWakeMin = (prefs.mode == .adaptive ? (log.adaptiveWakeOverrideMin ?? prefs.wakeMin) : prefs.wakeMin)
        let effectiveBedMin = (prefs.mode == .adaptive && log.adaptiveWakeOverrideMin != nil)
            ? modDayInt(effectiveWakeMin - 480)
            : prefs.bedMin

        let isWeekend = (comps.weekday == 1 || comps.weekday == 7)
        let template: [PhaseDefinition]
        if prefs.mode == .personal {
            template = isWeekend ? personalWeekendTemplate : personalWeekdayTemplate
        } else {
            template = referenceTemplate
        }

        let scaled = scaleSchedule(template: template, wakeMin: effectiveWakeMin, bedMin: effectiveBedMin)
        let awakeTotal = cyclicDuration(start: effectiveWakeMin, end: effectiveBedMin)
        let nowOff = modDay(nowMin - Double(effectiveWakeMin))

        let habitualSleepHours = max(5.0, Double(dayMinutes - awakeTotal) / 60.0)
        let sleepDebtHours = log.lastNightSleepHours.map { max(0.0, habitualSleepHours - $0) } ?? 0.0

        var cursor = 0
        var computed: [ComputedPhase] = []
        var activeIdx = 0

        for (idx, phase) in scaled.enumerated() {
            let dur = cyclicDuration(start: phase.startMin, end: phase.endMin)
            let startOff = Double(cursor)
            let endOff = Double(cursor + dur)
            cursor += dur

            let isActive = nowOff >= startOff && nowOff < endOff
            let isCompleted = nowOff >= endOff
            let rem = isActive ? (endOff - nowOff) : (isCompleted ? 0 : Double(dur))
            let prog = isActive ? max(0, min(1, (nowOff - startOff) / Double(dur))) : (isCompleted ? 1 : 0)
            if isActive { activeIdx = idx }

            computed.append(ComputedPhase(
                def: phase, durationMin: dur, isActive: isActive,
                isCompleted: isCompleted, progress: prog, remainingMin: rem
            ))
        }

        let active = computed[activeIdx]
        let next = computed[(activeIdx + 1) % computed.count]
        let isAwake = !active.def.isSleep && nowOff < Double(awakeTotal)
        let phaseEndDate = date.addingTimeInterval(max(1, active.remainingMin * 60.0))

        let solar = computeSolarTimes(latitude: prefs.latitude, longitude: prefs.longitude, date: date)
        let bioNow = evalBio(minute: nowMin, wakeMin: effectiveWakeMin, awakeSpanMin: awakeTotal, sleepDebtHours: sleepDebtHours)

        let hrsAwake = nowOff / 60.0
        let minsToBed = Double(awakeTotal) - nowOff
        let bioState: String
        if !isAwake { bioState = "Nocturnal Recovery" }
        else if hrsAwake < 0.85 { bioState = "Sleep Inertia Clearing" }
        else if minsToBed <= 125 { bioState = "Melatonin Rise" }
        else if hrsAwake >= 6.8 && hrsAwake <= 9.2 && bioNow.ready < 0.68 { bioState = "Post-Lunch Dip" }
        else if hrsAwake >= 2.2 && hrsAwake <= 6.2 && bioNow.ready >= 0.68 { bioState = "Morning Crest" }
        else if hrsAwake >= 9.5 && minsToBed > 150 && bioNow.ready >= 0.72 { bioState = "Second-Wind Peak" }
        else { bioState = "Steady Baseline" }

        // 24h polar biological readiness ribbon (72 samples)
        let curve = (0..<72).map { i -> BioPoint in
            let m = i * 20
            return BioPoint(
                minuteOfDay: m,
                readiness: evalBio(minute: Double(m), wakeMin: effectiveWakeMin, awakeSpanMin: awakeTotal, sleepDebtHours: sleepDebtHours).ready
            )
        }

        // Continuous waking-day dual tide curve (48 samples) for Large Chronobiology Atlas
        let tideSamples = 48
        let tideCurve = (0...tideSamples).map { i -> TidePoint in
            let frac = Double(i) / Double(tideSamples)
            let m = modDay(Double(effectiveWakeMin) + frac * Double(awakeTotal))
            let b = evalBio(minute: m, wakeMin: effectiveWakeMin, awakeSpanMin: awakeTotal, sleepDebtHours: sleepDebtHours)
            return TidePoint(fraction: frac, processC: b.c, processS: b.s)
        }

        let srOff = modDay(Double(solar.sunriseMin - effectiveWakeMin))
        let lightMin = (srOff > 0 && srOff < 180) ? solar.sunriseMin : effectiveWakeMin
        let lightOff = modDay(Double(lightMin - effectiveWakeMin))
        let caffMin = modDayInt(effectiveBedMin - 540)
        let caffOff = modDay(Double(caffMin - effectiveWakeMin))
        let dlmoMin = modDayInt(effectiveBedMin - 120)
        let dlmoOff = modDay(Double(dlmoMin - effectiveWakeMin))

        let lightPassed = log.gotMorningLight || nowOff >= lightOff + 90
        let lightActive = !log.gotMorningLight && isAwake && nowOff >= lightOff && nowOff < lightOff + 90
        let caffPassed = nowOff >= caffOff && nowOff < Double(awakeTotal)
        let caffWindowActive = isAwake && abs(caffOff - nowOff) <= 30
        let dlmoActive = isAwake && nowOff >= dlmoOff

        let gates = [
            BiologicalGate(id: "light", label: "Light", minuteOfDay: lightMin, hex: "#E8B24A", isPassed: lightPassed, isWindowActive: lightActive),
            BiologicalGate(id: "caffeine", label: "Caffeine", minuteOfDay: caffMin, hex: "#C78652", isPassed: caffPassed, isWindowActive: caffWindowActive),
            BiologicalGate(id: "dlmo", label: "Melatonin", minuteOfDay: dlmoMin, hex: "#8C84C4", isPassed: nowOff >= Double(awakeTotal), isWindowActive: dlmoActive),
        ]
        let nextGate = gates.first(where: { !$0.isPassed }) ?? gates[0]

        let residualPct = Int((residualCaffeineAtBed(wakeMin: effectiveWakeMin, awakeSpanMin: awakeTotal, caffeineLogsMin: log.caffeineMinutes) * 100.0).rounded())

        // Actionable, calm next biological inflection line
        let nextInflection: String
        if !isAwake {
            nextInflection = "Next → \(next.def.shortName) · \(formatDuration(max(0, 1440.0 - nowOff))) to wake"
        } else if lightActive {
            nextInflection = "Get 10m outdoor light · Anchor clock"
        } else if sleepDebtHours >= 1.0 && minsToBed > 150 {
            let roundedDebt = (sleepDebtHours * 2).rounded() / 2
            let debtStr = roundedDebt.truncatingRemainder(dividingBy: 1) == 0 ? "\(Int(roundedDebt))h" : String(format: "%.1fh", roundedDebt)
            nextInflection = "~\(debtStr) sleep debt · Protect recharge"
        } else if caffOff > nowOff && (caffOff - nowOff) <= 45 {
            nextInflection = "Caffeine cutoff in \(formatDuration(caffOff - nowOff))"
        } else if residualPct >= 25 && nowOff >= caffOff && minsToBed > 125 {
            nextInflection = "~\(residualPct)% est. caffeine at bedtime"
        } else if dlmoOff > nowOff && (dlmoOff - nowOff) <= 45 {
            nextInflection = "Melatonin rise in \(formatDuration(dlmoOff - nowOff))"
        } else if minsToBed <= 125 {
            nextInflection = "Dim lights · Sleep in \(formatDuration(minsToBed))"
        } else {
            nextInflection = "Next → \(next.def.shortName)"
        }

        // Smart Stack Relevance Score (iOS surfaces RHYTHM automatically near phase transitions & bio gates)
        let relevanceScore: Float
        if active.remainingMin <= 12 || active.progress <= 0.08 || lightActive || caffWindowActive || (dlmoOff > nowOff && dlmoOff - nowOff <= 20) {
            relevanceScore = 90
        } else if bioState == "Morning Crest" || bioState == "Second-Wind Peak" || bioState == "Melatonin Rise" {
            relevanceScore = 55
        } else {
            relevanceScore = 25
        }

        let catMeta: [(PhaseCategory, String, String)] = [
            (.focus, "Focus", "#2F82C4"),
            (.movement, "Fitness", "#E47835"),
            (.recharge, "Recharge", "#559E74"),
            (.personal, "Personal", "#D85A58"),
            (.winddown, "Wind down", "#7D74B2"),
        ]
        var buckets: [PhaseCategory: Double] = [:]
        for p in computed where !p.def.isSleep && !p.isCompleted {
            buckets[p.def.category, default: 0] += p.isActive ? p.remainingMin : Double(p.durationMin)
        }
        let opportunities = catMeta.compactMap { (cat, label, hex) -> OpportunitySlice? in
            guard let rem = buckets[cat], rem >= 5 else { return nil }
            return OpportunitySlice(category: cat, label: label, hex: hex, remainingMin: rem)
        }

        return RhythmSnapshot(
            date: date,
            nowMin: nowMin,
            wakeMin: effectiveWakeMin,
            bedMin: effectiveBedMin,
            awakeTotalMin: awakeTotal,
            nowOffsetFromWake: nowOff,
            phases: computed,
            activePhase: active,
            nextPhase: next,
            phaseEndDate: phaseEndDate,
            isAwake: isAwake,
            minutesSinceWaking: isAwake ? nowOff : 0,
            minutesUntilSleep: isAwake ? max(0, Double(awakeTotal) - nowOff) : 0,
            minutesUntilWake: isAwake ? 0 : max(0, 1440.0 - nowOff),
            awakePercent: isAwake ? min(100, max(0, Int((nowOff / Double(awakeTotal) * 100).rounded()))) : 100,
            alertness: bioNow.c,
            sleepPressure: bioNow.s,
            sleepDebtHours: sleepDebtHours,
            residualCaffeineAtBedPct: residualPct,
            bioStateLabel: bioState,
            nextInflection: nextInflection,
            gates: gates,
            nextGate: nextGate,
            bioCurve: curve,
            tideCurve: tideCurve,
            opportunities: opportunities,
            solar: solar,
            relevanceScore: relevanceScore
        )
    }

    /// Generate exact event-driven WidgetKit timeline dates for the next ~90 minutes:
    /// hits exact phase transitions, biological gate crossings, sunrise/sunset, and clean 5-minute ticks.
    public static func timelineDates(from start: Date, prefs: RhythmPreferences, dailyLog: DailyBioLog) -> [Date] {
        let horizonSec: TimeInterval = 90 * 60
        let endDate = start.addingTimeInterval(horizonSec)
        let baseSnap = snapshot(for: start, prefs: prefs, dailyLog: dailyLog)

        var timestamps: Set<Int> = [Int(start.timeIntervalSince1970)]

        // Align 5-minute ticks onto clean clock boundaries so displayed minutes flip cleanly
        let cal = Calendar.current
        let comps = cal.dateComponents([.minute, .second], from: start)
        let curSec = Double(comps.second ?? 0)
        let curMin = comps.minute ?? 0
        let minsToNext5 = 5 - (curMin % 5)
        var cursor = start.addingTimeInterval(Double(minsToNext5) * 60.0 - curSec)
        while cursor < endDate {
            timestamps.insert(Int(cursor.timeIntervalSince1970))
            cursor = cursor.addingTimeInterval(5 * 60)
        }

        // Exact minute ticks during the final 4 minutes before a phase change
        if baseSnap.activePhase.remainingMin <= 20 {
            let phaseEnd = baseSnap.phaseEndDate
            for mBefore in 0...4 {
                let d = phaseEnd.addingTimeInterval(Double(-mBefore) * 60.0)
                if d > start && d <= endDate {
                    timestamps.insert(Int(d.timeIntervalSince1970))
                }
            }
        }

        // Exact phase transitions, biological gates, and sunrise/sunset inside horizon
        let criticalMinutes = baseSnap.phases.map(\.def.startMin)
            + baseSnap.gates.map(\.minuteOfDay)
            + [baseSnap.solar.sunriseMin, baseSnap.solar.sunsetMin]

        for targetMin in criticalMinutes {
            let deltaMin = modDay(Double(targetMin) - baseSnap.nowMin)
            if deltaMin > 0.05 && deltaMin <= 90.0 {
                let d = start.addingTimeInterval(deltaMin * 60.0)
                if d <= endDate {
                    timestamps.insert(Int(d.timeIntervalSince1970))
                }
            }
        }

        return timestamps.sorted().map { Date(timeIntervalSince1970: TimeInterval($0)) }
    }
}

// MARK: - Color Hex Helper

public extension Color {
    init(hex: String, opacity: Double = 1.0) {
        let clean = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: clean).scanHexInt64(&int)
        let r = Double((int >> 16) & 0xFF) / 255.0
        let g = Double((int >> 8) & 0xFF) / 255.0
        let b = Double(int & 0xFF) / 255.0
        self.init(.sRGB, red: r, green: g, blue: b, opacity: opacity)
    }
}
