import SwiftUI

public struct SkyTheme {
    public let isDark: Bool
    public let top: Color
    public let bottom: Color
    public let primary: Color
    public let secondary: Color
    public let muted: Color
    public let face: Color

    public static func forTime(nowMin: Double, solar: SolarTimes) -> SkyTheme {
        let sr = Double(solar.sunriseMin)
        let ss = Double(solar.sunsetMin)
        if nowMin >= sr - 30 && nowMin < sr + 160 {
            return SkyTheme(
                isDark: false,
                top: Color(hex: "#FBF7EE"),
                bottom: Color(hex: "#EFE1C4"),
                primary: Color(hex: "#171B22", opacity: 0.94),
                secondary: Color(hex: "#475161", opacity: 0.85),
                muted: Color(hex: "#6B7484", opacity: 0.8),
                face: Color.white.opacity(0.84)
            )
        }
        if nowMin >= sr + 160 && nowMin < ss - 70 {
            return SkyTheme(
                isDark: false,
                top: Color(hex: "#F4F8FD"),
                bottom: Color(hex: "#E2EDF8"),
                primary: Color(hex: "#151A24", opacity: 0.94),
                secondary: Color(hex: "#434E61", opacity: 0.85),
                muted: Color(hex: "#667285", opacity: 0.8),
                face: Color.white.opacity(0.84)
            )
        }
        if nowMin >= ss - 70 && nowMin < ss + 20 {
            return SkyTheme(
                isDark: false,
                top: Color(hex: "#F9EEE0"),
                bottom: Color(hex: "#E8C39E"),
                primary: Color(hex: "#1D1916", opacity: 0.94),
                secondary: Color(hex: "#4E4239", opacity: 0.85),
                muted: Color(hex: "#716156", opacity: 0.8),
                face: Color(hex: "#FFFDF9", opacity: 0.86)
            )
        }
        return SkyTheme(
            isDark: true,
            top: Color(hex: "#090E1B"),
            bottom: Color(hex: "#141F38"),
            primary: Color(hex: "#F5F8FD", opacity: 0.96),
            secondary: Color(hex: "#D0DCEF", opacity: 0.84),
            muted: Color(hex: "#99AAC9", opacity: 0.78),
            face: Color(hex: "#0D1528", opacity: 0.88)
        )
    }
}

/// Native SwiftUI Canvas rendering of RHYTHM's 24-hour biological dial
/// (solar arc, colored phases, Borbély alertness wave, 3 gate jewels, moving celestial needle)
public struct RhythmDialCanvas: View {
    public let snapshot: RhythmSnapshot
    public let theme: SkyTheme
    public let showCenterCountdown: Bool
    public let showCenterContent: Bool

    public init(
        snapshot: RhythmSnapshot,
        theme: SkyTheme,
        showCenterCountdown: Bool = false,
        showCenterContent: Bool = true
    ) {
        self.snapshot = snapshot
        self.theme = theme
        self.showCenterCountdown = showCenterCountdown
        self.showCenterContent = showCenterContent
    }

    public var body: some View {
        let activeColor = Color(hex: theme.isDark ? snapshot.activePhase.def.nightHex : snapshot.activePhase.def.dayHex)

        ZStack {
            Canvas { ctx, size in
                let side = min(size.width, size.height)
                let center = CGPoint(x: size.width / 2, y: size.height / 2)
                let s = side / 280.0

                func pt(_ radius: CGFloat, _ dialDeg: Double) -> CGPoint {
                    let rad = (dialDeg - 90.0) * .pi / 180.0
                    return CGPoint(x: center.x + radius * cos(rad), y: center.y + radius * sin(rad))
                }

                // 1. Subtle outer hairline bezel
                let bezelR = 134 * s
                ctx.stroke(
                    Path(ellipseIn: CGRect(x: center.x - bezelR, y: center.y - bezelR, width: bezelR * 2, height: bezelR * 2)),
                    with: .color((theme.isDark ? Color.white : Color.black).opacity(0.1)),
                    lineWidth: 1 * s
                )

                // 2. Real local sunrise-to-sunset golden solar arc
                let srAng = RhythmBioEngine.dialAngleDegrees(for: Double(snapshot.solar.sunriseMin))
                let dlSweep = Double(snapshot.solar.daylightMin) / 1440.0 * 360.0
                var solarPath = Path()
                solarPath.addArc(
                    center: center,
                    radius: 128 * s,
                    startAngle: .degrees(srAng - 90),
                    endAngle: .degrees(srAng + dlSweep - 90),
                    clockwise: false
                )
                ctx.stroke(
                    solarPath,
                    with: .color(Color(hex: "#EAA849", opacity: theme.isDark ? 0.62 : 0.86)),
                    style: StrokeStyle(lineWidth: 2.2 * s, lineCap: .round)
                )

                // 3. Colored 24h circadian phase arcs
                let gap = snapshot.phases.count > 8 ? 1.5 : 2.1
                for phase in snapshot.phases {
                    let st = RhythmBioEngine.dialAngleDegrees(for: Double(phase.def.startMin)) + gap / 2
                    let sw = max(1.0, (Double(phase.durationMin) / 1440.0) * 360.0 - gap)
                    let rIn = (phase.isActive ? 87.0 : 90.0) * s
                    let rOut = (phase.isActive ? 114.0 : 110.0) * s

                    var sector = Path()
                    sector.addArc(center: center, radius: rOut, startAngle: .degrees(st - 90), endAngle: .degrees(st + sw - 90), clockwise: false)
                    sector.addArc(center: center, radius: rIn, startAngle: .degrees(st + sw - 90), endAngle: .degrees(st - 90), clockwise: true)
                    sector.closeSubpath()

                    let col = Color(hex: theme.isDark ? phase.def.nightHex : phase.def.dayHex)
                    let alpha = phase.isActive ? 0.98 : (phase.isCompleted ? 0.22 : (theme.isDark ? 0.46 : 0.62))
                    ctx.fill(sector, with: .color(col.opacity(alpha)))
                }

                // 4. Three Biological Gate Jewels on bezel
                for gate in snapshot.gates {
                    let gPt = pt(117 * s, RhythmBioEngine.dialAngleDegrees(for: Double(gate.minuteOfDay)))
                    let gr = (gate.isPassed ? 2.4 : 3.3) * s
                    let rect = CGRect(x: gPt.x - gr, y: gPt.y - gr, width: gr * 2, height: gr * 2)
                    ctx.fill(Path(ellipseIn: rect), with: .color(Color(hex: gate.hex, opacity: gate.isPassed ? 0.45 : 0.96)))
                }

                // 5. Living Borbély Biological Readiness Ribbon inside the ring
                var bioPath = Path()
                for (idx, bp) in snapshot.bioCurve.enumerated() {
                    let r = (73.0 + bp.readiness * 11.0) * s
                    let p = pt(r, RhythmBioEngine.dialAngleDegrees(for: Double(bp.minuteOfDay)))
                    if idx == 0 { bioPath.move(to: p) } else { bioPath.addLine(to: p) }
                }
                bioPath.closeSubpath()
                ctx.fill(bioPath, with: .color(activeColor.opacity(theme.isDark ? 0.16 : 0.13)))
                ctx.stroke(bioPath, with: .color((theme.isDark ? Color.white : Color.black).opacity(theme.isDark ? 0.4 : 0.26)), lineWidth: 1.3 * s)

                // 6. Inner recessed watch face crystal
                let faceR = 70 * s
                let faceRect = CGRect(x: center.x - faceR, y: center.y - faceR, width: faceR * 2, height: faceR * 2)
                ctx.fill(Path(ellipseIn: faceRect), with: .color(theme.face))
                ctx.stroke(Path(ellipseIn: faceRect), with: .color((theme.isDark ? Color.white : Color.black).opacity(0.1)), lineWidth: 1 * s)

                // 7. Moving current-time radial pointer & celestial orb
                let nowAng = RhythmBioEngine.dialAngleDegrees(for: snapshot.nowMin)
                var needle = Path()
                needle.move(to: pt(84 * s, nowAng))
                needle.addLine(to: pt(119 * s, nowAng))
                ctx.stroke(
                    needle,
                    with: .color(theme.isDark ? Color(hex: "#F7F9FC") : Color(hex: "#161B24")),
                    style: StrokeStyle(lineWidth: 2.6 * s, lineCap: .round)
                )

                let orbCenter = pt(115 * s, nowAng)
                let orbR = 4.6 * s
                let orbRect = CGRect(x: orbCenter.x - orbR, y: orbCenter.y - orbR, width: orbR * 2, height: orbR * 2)
                ctx.fill(Path(ellipseIn: orbRect), with: .color(Color(hex: theme.isDark ? "#DCE6FA" : "#FFF6DD")))
                ctx.stroke(Path(ellipseIn: orbRect), with: .color(theme.isDark ? Color(hex: "#090E1B") : .white), lineWidth: 1.5 * s)
            }

            // Center SF Symbol & compact readout (hidden when host app provides full interactive face)
            if showCenterContent {
                VStack(spacing: 2) {
                    Image(systemName: snapshot.activePhase.def.category.sfSymbol)
                        .font(.system(size: showCenterCountdown ? 15 : 22, weight: .light))
                        .foregroundStyle(activeColor)

                    if showCenterCountdown {
                        Text(RhythmBioEngine.formatDuration(ceil(snapshot.activePhase.remainingMin), paddedHours: true))
                            .font(.system(size: 15, weight: .light, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(theme.primary)
                    } else {
                        Text(snapshot.isAwake ? "\(snapshot.awakePercent)%" : "Rest")
                            .font(.system(size: 11, weight: .semibold, design: .rounded))
                            .foregroundStyle(theme.muted)
                    }
                }
            }
        }
        .aspectRatio(1, contentMode: .fit)
    }
}
