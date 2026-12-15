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
}

public struct BioPoint {
    public let minuteOfDay: Int
    public let readiness: Double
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
    public let nowMin: Double
    public let wakeMin: Int
    public let bedMin: Int
    public let phases: [ComputedPhase]
    public let activePhase: ComputedPhase
    public let nextPhase: ComputedPhase
    public let isAwake: Bool
    public let minutesSinceWaking: Double
    public let minutesUntilSleep: Double
    public let minutesUntilWake: Double
    public let awakePercent: Int
    public let alertness: Double
    public let sleepPressure: Double
    public let bioStateLabel: String
    public let gates: [BiologicalGate]
    public let nextGate: BiologicalGate
    public let bioCurve: [BioPoint]
    public let opportunities: [OpportunitySlice]
    public let solar: SolarTimes
}

// MARK: - Shared Settings Store (App Group synced between App & Widgets)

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

// MARK: - Circadian & Borbély Two-Process Engine

public enum RhythmBioEngine {
    public static let dayMinutes = 1440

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
        let hStr = paddedHours ? String(format: "%02d", h) : "\(h)"
        return m == 0 ? "\(hStr)h" : String(format: "%@h %02dm", hStr, m)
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

    private static func evalBio(minute: Double, wakeMin: Int, awakeSpanMin: Int) -> (c: Double, s: Double, ready: Double) {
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
        let s0 = 0.14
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

    public static func snapshot(for date: Date = Date(), prefs: RhythmPreferences = .load()) -> RhythmSnapshot {
        let cal = Calendar.current
        let comps = cal.dateComponents([.hour, .minute, .second], from: date)
        let nowMin = Double((comps.hour ?? 0) * 60 + (comps.minute ?? 0)) + Double(comps.second ?? 0) / 60.0

        let template = prefs.mode == .personal ? personalWeekdayTemplate : referenceTemplate
        let scaled = scaleSchedule(template: template, wakeMin: prefs.wakeMin, bedMin: prefs.bedMin)
        let awakeTotal = cyclicDuration(start: prefs.wakeMin, end: prefs.bedMin)
        let nowOff = modDay(nowMin - Double(prefs.wakeMin))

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

        let solar = computeSolarTimes(latitude: prefs.latitude, longitude: prefs.longitude, date: date)
        let bioNow = evalBio(minute: nowMin, wakeMin: prefs.wakeMin, awakeSpanMin: awakeTotal)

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

        let curve = (0..<72).map { i -> BioPoint in
            let m = i * 20
            return BioPoint(minuteOfDay: m, readiness: evalBio(minute: Double(m), wakeMin: prefs.wakeMin, awakeSpanMin: awakeTotal).ready)
        }

        let srOff = modDay(Double(solar.sunriseMin - prefs.wakeMin))
        let lightMin = (srOff > 0 && srOff < 180) ? solar.sunriseMin : prefs.wakeMin
        let caffMin = modDayInt(prefs.bedMin - 540)
        let dlmoMin = modDayInt(prefs.bedMin - 120)

        let gates = [
            BiologicalGate(id: "light", label: "Light", minuteOfDay: lightMin, hex: "#E8B24A", isPassed: nowOff >= modDay(Double(lightMin - prefs.wakeMin)) + 90),
            BiologicalGate(id: "caffeine", label: "Caffeine", minuteOfDay: caffMin, hex: "#C78652", isPassed: nowOff >= modDay(Double(caffMin - prefs.wakeMin)) && nowOff < Double(awakeTotal)),
            BiologicalGate(id: "dlmo", label: "Melatonin", minuteOfDay: dlmoMin, hex: "#8C84C4", isPassed: nowOff >= Double(awakeTotal)),
        ]
        let nextGate = gates.first(where: { !$0.isPassed }) ?? gates[0]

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
            nowMin: nowMin,
            wakeMin: prefs.wakeMin,
            bedMin: prefs.bedMin,
            phases: computed,
            activePhase: active,
            nextPhase: next,
            isAwake: isAwake,
            minutesSinceWaking: isAwake ? nowOff : 0,
            minutesUntilSleep: isAwake ? max(0, Double(awakeTotal) - nowOff) : 0,
            minutesUntilWake: isAwake ? 0 : max(0, 1440.0 - nowOff),
            awakePercent: isAwake ? min(100, max(0, Int((nowOff / Double(awakeTotal) * 100).rounded()))) : 100,
            alertness: bioNow.c,
            sleepPressure: bioNow.s,
            bioStateLabel: bioState,
            gates: gates,
            nextGate: nextGate,
            bioCurve: curve,
            opportunities: opportunities,
            solar: solar
        )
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
