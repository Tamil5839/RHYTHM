import AppIntents
import Foundation
import WidgetKit

// MARK: - Per-Widget Configuration Enums & Intent (iOS "Edit Widget")

public enum RhythmModeOption: String, AppEnum {
    case appDefault
    case reference
    case personal
    case adaptive

    public static let typeDisplayRepresentation: TypeDisplayRepresentation = "Rhythm Mode"

    public static let caseDisplayRepresentations: [RhythmModeOption: DisplayRepresentation] = [
        .appDefault: "Match App Setting",
        .reference: "Reference Rhythm (7 Phases)",
        .personal: "Personal Rhythm (Workday / Weekend)",
        .adaptive: "Adaptive (Wake-Anchored)",
    ]
}

public enum SchedulePresetOption: String, AppEnum {
    case appDefault
    case classic
    case bengaluruTarget
    case nightOwl

    public static let typeDisplayRepresentation: TypeDisplayRepresentation = "Schedule Preset"

    public static let caseDisplayRepresentations: [SchedulePresetOption: DisplayRepresentation] = [
        .appDefault: "Match App Schedule",
        .classic: "Classic (6:00 AM – 10:30 PM)",
        .bengaluruTarget: "Bengaluru Target (8:00 AM – 12:00 AM)",
        .nightOwl: "Night Owl (10:00 AM – 2:00 AM)",
    ]
}

public struct ConfigureRhythmWidgetIntent: WidgetConfigurationIntent {
    public static let title: LocalizedStringResource = "Configure RHYTHM Clock"
    public static let description = IntentDescription("Choose a rhythm mode, schedule preset, and countdown cadence for this widget.")

    @Parameter(title: "Mode", default: .appDefault)
    public var modeOption: RhythmModeOption

    @Parameter(title: "Schedule", default: .appDefault)
    public var presetOption: SchedulePresetOption

    @Parameter(title: "Live Second Timer", default: false)
    public var showLiveSecondTimer: Bool

    public init() {}

    public func resolvedPreferences(base: RhythmPreferences = .load()) -> RhythmPreferences {
        var resolved = base
        switch modeOption {
        case .appDefault: break
        case .reference: resolved.mode = .reference
        case .personal: resolved.mode = .personal
        case .adaptive: resolved.mode = .adaptive
        }
        switch presetOption {
        case .appDefault: break
        case .classic:
            resolved.wakeMin = 360
            resolved.bedMin = 1350
        case .bengaluruTarget:
            resolved.wakeMin = 480
            resolved.bedMin = 0
        case .nightOwl:
            resolved.wakeMin = 600
            resolved.bedMin = 120
        }
        return resolved
    }
}

// MARK: - Interactive Home Screen Widget Actions (iOS 17+ zero-launch buttons)

/// Tap directly on a RHYTHM widget to confirm 10 minutes of morning outdoor daylight.
public struct ToggleMorningLightIntent: AppIntent {
    public static let title: LocalizedStringResource = "Toggle Morning Light Anchor"
    public static let description = IntentDescription("Record or clear today's outdoor morning light anchor.")

    public init() {}

    public func perform() async throws -> some IntentResult {
        var log = DailyBioLog.load()
        log.gotMorningLight.toggle()
        log.save()
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

/// Tap directly on a RHYTHM widget to log a cup of coffee or tea for 5.5h half-life clearance estimation.
public struct LogCaffeineIntent: AppIntent {
    public static let title: LocalizedStringResource = "Log Caffeine"
    public static let description = IntentDescription("Log a caffeinated drink right now to estimate clearance before bedtime.")

    public init() {}

    public func perform() async throws -> some IntentResult {
        let now = Date()
        let comps = Calendar.current.dateComponents([.hour, .minute], from: now)
        let nowMin = Double((comps.hour ?? 9) * 60 + (comps.minute ?? 0))
        var log = DailyBioLog.load(for: now)
        if let last = log.caffeineMinutes.last, abs(nowMin - last) < 3 {
            return .result()
        }
        log.caffeineMinutes.append(nowMin)
        log.save()
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

/// Tap directly on the Awake Horizon widget to anchor today's adaptive wake-up time right now.
public struct LogWakeNowIntent: AppIntent {
    public static let title: LocalizedStringResource = "I Woke Up Now"
    public static let description = IntentDescription("Anchor today's adaptive biological rhythm to right now.")

    public init() {}

    public func perform() async throws -> some IntentResult {
        let now = Date()
        let comps = Calendar.current.dateComponents([.hour, .minute], from: now)
        let nowMin = (comps.hour ?? 8) * 60 + (comps.minute ?? 0)
        var prefs = RhythmPreferences.load()
        prefs.mode = .adaptive
        prefs.wakeMin = nowMin
        prefs.bedMin = RhythmBioEngine.modDayInt(nowMin - 480)
        prefs.save()

        var log = DailyBioLog.load(for: now)
        log.adaptiveWakeOverrideMin = nowMin
        log.save()

        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}
