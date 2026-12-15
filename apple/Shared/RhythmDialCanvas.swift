import SwiftUI

// MARK: - Continuous Circadian Sky Theme (Smooth Solar Interpolation, Zero Dusk Dead-Zone)

public struct SkyTheme {
    public let isDark: Bool
    public let top: Color
    public let bottom: Color
    public let primary: Color
    public let secondary: Color
    public let muted: Color
    public let face: Color
    public let cardFill: Color
    public let starOpacity: Double

    private struct Stop {
        let min: Double
        let top: (Double, Double, Double)
        let bot: (Double, Double, Double)
        let darkness: Double
        let stars: Double
    }

    private static func smoothstep(_ t: Double) -> Double {
        let c = max(0.0, min(1.0, t))
        return c * c * (3.0 - 2.0 * c)
    }

    private static func lerpRGB(
        _ a: (Double, Double, Double),
        _ b: (Double, Double, Double),
        _ t: Double
    ) -> Color {
        let k = smoothstep(t)
        return Color(
            .sRGB,
            red: (a.0 + (b.0 - a.0) * k) / 255.0,
            green: (a.1 + (b.1 - a.1) * k) / 255.0,
            blue: (a.2 + (b.2 - a.2) * k) / 255.0,
            opacity: 1.0
        )
    }

    public static func forTime(nowMin rawMin: Double, solar: SolarTimes) -> SkyTheme {
        let nowMin = RhythmBioEngine.modDay(rawMin)
        let sr = Double(solar.sunriseMin)
        let ss = Double(solar.sunsetMin)
        let noon = (sr + ss) / 2.0

        let stops: [Stop] = [
            Stop(min: 0, top: (8, 13, 24), bot: (16, 25, 44), darkness: 1.0, stars: 0.72),
            Stop(min: max(60, sr - 65), top: (11, 17, 32), bot: (25, 35, 58), darkness: 0.96, stars: 0.58),
            Stop(min: max(85, sr - 14), top: (26, 35, 62), bot: (62, 52, 74), darkness: 0.88, stars: 0.25),
            Stop(min: sr + 8, top: (248, 240, 224), bot: (241, 218, 184), darkness: 0.0, stars: 0.0),
            Stop(min: sr + 120, top: (249, 246, 238), bot: (237, 232, 218), darkness: 0.0, stars: 0.0),
            Stop(min: noon, top: (242, 247, 253), bot: (226, 237, 248), darkness: 0.0, stars: 0.0),
            Stop(min: max(noon + 80, ss - 65), top: (249, 242, 228), bot: (242, 220, 192), darkness: 0.0, stars: 0.0),
            Stop(min: max(noon + 100, ss - 6), top: (251, 236, 212), bot: (242, 204, 164), darkness: 0.0, stars: 0.0),
            Stop(min: ss + 14, top: (22, 30, 54), bot: (58, 44, 68), darkness: 0.92, stars: 0.34),
            Stop(min: min(1410, ss + 80), top: (11, 17, 30), bot: (23, 33, 54), darkness: 0.98, stars: 0.64),
            Stop(min: 1440, top: (8, 13, 24), bot: (16, 25, 44), darkness: 1.0, stars: 0.72),
        ].sorted { $0.min < $1.min }

        var prev = stops[0]
        var next = stops[stops.count - 1]
        for i in 0..<(stops.count - 1) {
            if nowMin >= stops[i].min && nowMin <= stops[i + 1].min {
                prev = stops[i]
                next = stops[i + 1]
                break
            }
        }

        let span = max(1.0, next.min - prev.min)
        let t = max(0.0, min(1.0, (nowMin - prev.min) / span))
        let darkness = prev.darkness + (next.darkness - prev.darkness) * t
        let isDark = darkness >= 0.48
        let stars = prev.stars + (next.stars - prev.stars) * t

        return SkyTheme(
            isDark: isDark,
            top: lerpRGB(prev.top, next.top, t),
            bottom: lerpRGB(prev.bot, next.bot, t),
            primary: isDark ? Color(hex: "#F5F8FD", opacity: 0.96) : Color(hex: "#151A24", opacity: 0.95),
            secondary: isDark ? Color(hex: "#CFDCEF", opacity: 0.86) : Color(hex: "#424D60", opacity: 0.86),
            muted: isDark ? Color(hex: "#96A8C7", opacity: 0.82) : Color(hex: "#677387", opacity: 0.82),
            face: isDark ? Color(hex: "#0D1528", opacity: 0.9) : Color.white.opacity(0.84),
            cardFill: isDark ? Color(hex: "#17223B", opacity: 0.52) : Color.white.opacity(0.6),
            starOpacity: stars
        )
    }
}

// MARK: - Living Sky Backdrop with Subtle Upper-Band Nocturnal Starfield

public struct SkyBackdropView: View {
    public let theme: SkyTheme
    public let starSkyLimitRatio: Double

    public init(theme: SkyTheme, starSkyLimitRatio: Double = 1.0) {
        self.theme = theme
        self.starSkyLimitRatio = starSkyLimitRatio
    }

    private static let stars: [(Double, Double, Double)] = [
        (0.08, 0.14, 1.1), (0.18, 0.08, 0.85), (0.31, 0.12, 1.0), (0.46, 0.07, 0.9),
        (0.64, 0.11, 1.15), (0.81, 0.09, 0.9), (0.92, 0.18, 1.05), (0.12, 0.86, 0.85),
        (0.88, 0.82, 0.95), (0.54, 0.22, 0.75), (0.74, 0.28, 0.8),
    ]

    public var body: some View {
        ZStack {
            LinearGradient(colors: [theme.top, theme.bottom], startPoint: .top, endPoint: .bottom)
            if theme.starOpacity > 0.05 {
                Canvas { ctx, size in
                    for (fx, fy, r) in Self.stars where fy <= starSkyLimitRatio {
                        let rect = CGRect(x: size.width * fx - r, y: size.height * fy - r, width: r * 2, height: r * 2)
                        ctx.fill(Path(ellipseIn: rect), with: .color(Color(hex: "#E6EEFF", opacity: theme.starOpacity * 0.72)))
                    }
                }
            }
        }
    }
}

// MARK: - 1. Horological 24-Hour Living Biological Dial Canvas

public struct RhythmDialCanvas: View {
    public let snapshot: RhythmSnapshot
    public let theme: SkyTheme
    public let showCenterCountdown: Bool
    public let showCenterContent: Bool
    public let showLiveSecondTimer: Bool
    public let isStandBy: Bool
    public let isAccentedMode: Bool

    public init(
        snapshot: RhythmSnapshot,
        theme: SkyTheme,
        showCenterCountdown: Bool = false,
        showCenterContent: Bool = true,
        showLiveSecondTimer: Bool = false,
        isStandBy: Bool = false,
        isAccentedMode: Bool = false
    ) {
        self.snapshot = snapshot
        self.theme = theme
        self.showCenterCountdown = showCenterCountdown
        self.showCenterContent = showCenterContent
        self.showLiveSecondTimer = showLiveSecondTimer
        self.isStandBy = isStandBy
        self.isAccentedMode = isAccentedMode
    }

    public var body: some View {
        let darkSurface = theme.isDark || isStandBy
        let activeColor = Color(hex: darkSurface ? snapshot.activePhase.def.nightHex : snapshot.activePhase.def.dayHex)
        let trackBase: Color = darkSurface ? .white : Color(hex: "#161B24")
        let safeEnd = max(snapshot.date.addingTimeInterval(1), snapshot.phaseEndDate)

        ZStack {
            Canvas { ctx, size in
                let side = min(size.width, size.height)
                let center = CGPoint(x: size.width / 2, y: size.height / 2)
                let s = side / 280.0

                func pt(_ radius: CGFloat, _ dialDeg: Double) -> CGPoint {
                    let rad = (dialDeg - 90.0) * .pi / 180.0
                    return CGPoint(x: center.x + radius * cos(rad), y: center.y + radius * sin(rad))
                }

                // 1. Machined outer hairline bezel
                let bezelR = 135 * s
                ctx.stroke(
                    Path(ellipseIn: CGRect(x: center.x - bezelR, y: center.y - bezelR, width: bezelR * 2, height: bezelR * 2)),
                    with: .color(trackBase.opacity(darkSurface ? 0.14 : 0.09)),
                    lineWidth: 1 * s
                )

                // 2. Real local sunrise-to-sunset golden solar daylight arc
                let srAng = RhythmBioEngine.dialAngleDegrees(for: Double(snapshot.solar.sunriseMin))
                let dlSweep = Double(snapshot.solar.daylightMin) / 1440.0 * 360.0
                var solarPath = Path()
                solarPath.addArc(
                    center: center,
                    radius: 129 * s,
                    startAngle: .degrees(srAng - 90),
                    endAngle: .degrees(srAng + dlSweep - 90),
                    clockwise: false
                )
                ctx.stroke(
                    solarPath,
                    with: .color(isAccentedMode ? trackBase.opacity(0.45) : Color(hex: "#E8A642", opacity: darkSurface ? 0.65 : 0.88)),
                    style: StrokeStyle(lineWidth: 2.2 * s, lineCap: .round)
                )

                // Subtle 24-hour chapter ticks (cardinals slightly longer)
                for i in 0..<24 {
                    let deg = Double(i) * 15.0
                    let isCard = i % 6 == 0
                    var tick = Path()
                    tick.move(to: pt(118 * s, deg))
                    tick.addLine(to: pt((isCard ? 124.5 : 121.5) * s, deg))
                    ctx.stroke(
                        tick,
                        with: .color(trackBase.opacity(isCard ? 0.36 : 0.14)),
                        lineWidth: (isCard ? 1.5 : 0.9) * s
                    )
                }

                // 3. Colored 24h circadian phase arcs
                let gap = snapshot.phases.count > 8 ? 1.5 : 2.1
                for phase in snapshot.phases {
                    let st = RhythmBioEngine.dialAngleDegrees(for: Double(phase.def.startMin)) + gap / 2
                    let sw = max(1.0, (Double(phase.durationMin) / 1440.0) * 360.0 - gap)
                    let rIn = (phase.isActive ? 89.0 : 92.0) * s
                    let rOut = (phase.isActive ? 116.0 : 112.0) * s

                    var sector = Path()
                    sector.addArc(center: center, radius: rOut, startAngle: .degrees(st - 90), endAngle: .degrees(st + sw - 90), clockwise: false)
                    sector.addArc(center: center, radius: rIn, startAngle: .degrees(st + sw - 90), endAngle: .degrees(st - 90), clockwise: true)
                    sector.closeSubpath()

                    let col = isAccentedMode
                        ? (phase.isActive ? Color.primary : trackBase)
                        : Color(hex: darkSurface ? phase.def.nightHex : phase.def.dayHex)
                    let alpha: Double = phase.isActive
                        ? 0.98
                        : (phase.isCompleted ? 0.21 : (darkSurface ? 0.46 : 0.62))
                    ctx.fill(sector, with: .color(col.opacity(alpha)))
                }

                // Active phase delicate luminous elapsed filament
                let actSt = RhythmBioEngine.dialAngleDegrees(for: Double(snapshot.activePhase.def.startMin)) + gap / 2
                let actSw = max(1.0, ((Double(snapshot.activePhase.durationMin) / 1440.0) * 360.0 - gap) * snapshot.activePhase.progress)
                var elapsedPath = Path()
                elapsedPath.addArc(
                    center: center,
                    radius: 90.8 * s,
                    startAngle: .degrees(actSt - 90),
                    endAngle: .degrees(actSt + actSw - 90),
                    clockwise: false
                )
                ctx.stroke(elapsedPath, with: .color(.white.opacity(0.8)), style: StrokeStyle(lineWidth: 2.2 * s, lineCap: .round))

                // 4. Three Biological Gate Jewels on bezel (with active window halo)
                for gate in snapshot.gates {
                    let gPt = pt(119 * s, RhythmBioEngine.dialAngleDegrees(for: Double(gate.minuteOfDay)))
                    let gr = (gate.isWindowActive ? 3.8 : (gate.isPassed ? 2.3 : 3.1)) * s
                    let gCol = isAccentedMode ? trackBase : Color(hex: gate.hex)
                    if gate.isWindowActive {
                        let haloRect = CGRect(x: gPt.x - gr * 1.9, y: gPt.y - gr * 1.9, width: gr * 3.8, height: gr * 3.8)
                        ctx.fill(Path(ellipseIn: haloRect), with: .color(gCol.opacity(0.28)))
                    }
                    let rect = CGRect(x: gPt.x - gr, y: gPt.y - gr, width: gr * 2, height: gr * 2)
                    ctx.fill(Path(ellipseIn: rect), with: .color(gCol.opacity(gate.isPassed ? 0.45 : 0.98)))
                    ctx.stroke(Path(ellipseIn: rect), with: .color(darkSurface ? Color(hex: "#080D18") : .white), lineWidth: 1.1 * s)
                }

                // 5. Living Borbély Biological Readiness Ribbon inside the ring
                var bioPath = Path()
                for (idx, bp) in snapshot.bioCurve.enumerated() {
                    let r = (74.0 + bp.readiness * 12.0) * s
                    let p = pt(r, RhythmBioEngine.dialAngleDegrees(for: Double(bp.minuteOfDay)))
                    if idx == 0 { bioPath.move(to: p) } else { bioPath.addLine(to: p) }
                }
                bioPath.closeSubpath()
                ctx.fill(bioPath, with: .color(activeColor.opacity(darkSurface ? 0.17 : 0.13)))
                ctx.stroke(bioPath, with: .color(trackBase.opacity(darkSurface ? 0.44 : 0.28)), lineWidth: 1.35 * s)

                // 6. Recessed sapphire crystal inner face
                let faceR = 71 * s
                let faceRect = CGRect(x: center.x - faceR, y: center.y - faceR, width: faceR * 2, height: faceR * 2)
                if !isStandBy {
                    ctx.fill(Path(ellipseIn: faceRect), with: .color(theme.face))
                } else {
                    ctx.fill(Path(ellipseIn: faceRect), with: .color(Color.black.opacity(0.62)))
                }
                ctx.stroke(Path(ellipseIn: faceRect), with: .color(trackBase.opacity(darkSurface ? 0.15 : 0.1)), lineWidth: 1 * s)

                // 7. Moving current-time radial pointer & sun/moon watch jewel
                let nowAng = RhythmBioEngine.dialAngleDegrees(for: snapshot.nowMin)
                var needle = Path()
                needle.move(to: pt(85.5 * s, nowAng))
                needle.addLine(to: pt(121.5 * s, nowAng))
                ctx.stroke(
                    needle,
                    with: .color(darkSurface ? Color(hex: "#F7F9FC") : Color(hex: "#151A24")),
                    style: StrokeStyle(lineWidth: 2.6 * s, lineCap: .round)
                )

                let orbCenter = pt(117.5 * s, nowAng)
                let orbR = 4.6 * s
                let orbRect = CGRect(x: orbCenter.x - orbR, y: orbCenter.y - orbR, width: orbR * 2, height: orbR * 2)
                ctx.fill(Path(ellipseIn: orbRect), with: .color(Color(hex: darkSurface ? "#DCE6FA" : "#FFF6DD")))
                ctx.stroke(Path(ellipseIn: orbRect), with: .color(darkSurface ? Color(hex: "#080D18") : .white), lineWidth: 1.5 * s)
            }

            if showCenterContent {
                VStack(spacing: isStandBy ? 3 : 2) {
                    Image(systemName: snapshot.activePhase.def.category.sfSymbol)
                        .font(.system(size: isStandBy ? 18 : (showCenterCountdown ? 14 : 21), weight: .light))
                        .foregroundStyle(activeColor)

                    if showCenterCountdown {
                        if showLiveSecondTimer {
                            Text(timerInterval: snapshot.date...safeEnd, countsDown: true, showsHours: true)
                                .font(.system(size: isStandBy ? 18 : 15, weight: .light, design: .rounded))
                                .monospacedDigit()
                                .multilineTextAlignment(.center)
                                .foregroundStyle(isStandBy ? .white : theme.primary)
                                .lineLimit(1)
                                .minimumScaleFactor(0.75)
                        } else {
                            Text(RhythmBioEngine.formatDuration(ceil(snapshot.activePhase.remainingMin), paddedHours: true))
                                .font(.system(size: isStandBy ? 19 : 15.5, weight: .light, design: .rounded))
                                .monospacedDigit()
                                .foregroundStyle(isStandBy ? .white : theme.primary)
                                .lineLimit(1)
                                .minimumScaleFactor(0.75)
                        }
                        Text(snapshot.activePhase.def.shortName.uppercased())
                            .font(.system(size: isStandBy ? 8.5 : 7, weight: .bold))
                            .tracking(0.8)
                            .foregroundStyle(isStandBy ? Color.white.opacity(0.68) : theme.muted)
                            .lineLimit(1)
                    } else {
                        Text(snapshot.isAwake ? "\(snapshot.awakePercent)% day" : "Recovery")
                            .font(.system(size: 9.5, weight: .semibold, design: .rounded))
                            .foregroundStyle(theme.muted)
                    }
                }
                .padding(.horizontal, 12)
            }
        }
        .aspectRatio(1, contentMode: .fit)
    }
}

// MARK: - 2. Bespoke Lock Screen Circular Solar Horizon Complication

public struct LockCircularDialCanvas: View {
    public let snapshot: RhythmSnapshot

    public init(snapshot: RhythmSnapshot) {
        self.snapshot = snapshot
    }

    public var body: some View {
        ZStack {
            Canvas { ctx, size in
                let side = min(size.width, size.height)
                let center = CGPoint(x: size.width / 2, y: size.height / 2)
                let r = side * 0.43

                func pt(_ radius: CGFloat, _ dialDeg: Double) -> CGPoint {
                    let rad = (dialDeg - 90.0) * .pi / 180.0
                    return CGPoint(x: center.x + radius * cos(rad), y: center.y + radius * sin(rad))
                }

                // Subtle 24h orbital track
                ctx.stroke(
                    Path(ellipseIn: CGRect(x: center.x - r, y: center.y - r, width: r * 2, height: r * 2)),
                    with: .color(.white.opacity(0.24)),
                    lineWidth: side * 0.055
                )

                // Subtle solar horizon chord (6 AM left -> 6 PM right)
                var horizon = Path()
                horizon.move(to: CGPoint(x: center.x - r * 0.8, y: center.y))
                horizon.addLine(to: CGPoint(x: center.x + r * 0.8, y: center.y))
                ctx.stroke(horizon, with: .color(.white.opacity(0.18)), lineWidth: 0.9)

                // Luminous active phase arc
                let st = RhythmBioEngine.dialAngleDegrees(for: Double(snapshot.activePhase.def.startMin))
                let sw = max(8.0, (Double(snapshot.activePhase.durationMin) / 1440.0) * 360.0)
                var actPath = Path()
                actPath.addArc(
                    center: center,
                    radius: r,
                    startAngle: .degrees(st - 90),
                    endAngle: .degrees(st + sw - 90),
                    clockwise: false
                )
                ctx.stroke(
                    actPath,
                    with: .color(.white.opacity(0.95)),
                    style: StrokeStyle(lineWidth: side * 0.08, lineCap: .round)
                )

                // Current position jewel on the 24h ring
                let jewel = pt(r, RhythmBioEngine.dialAngleDegrees(for: snapshot.nowMin))
                let jr = side * 0.068
                ctx.fill(
                    Path(ellipseIn: CGRect(x: jewel.x - jr, y: jewel.y - jr, width: jr * 2, height: jr * 2)),
                    with: .color(.white)
                )
            }

            VStack(spacing: 1) {
                Image(systemName: snapshot.activePhase.def.category.sfSymbol)
                    .font(.system(size: 12, weight: .medium))
                Text(RhythmBioEngine.formatDuration(ceil(snapshot.activePhase.remainingMin)))
                    .font(.system(size: 10.5, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            .foregroundStyle(.primary)
        }
    }
}

// MARK: - 3. Continuous Dual-Curve Biological Tide Graph (Process C vs Process S)

public struct BiologicalTideCanvas: View {
    public let snapshot: RhythmSnapshot
    public let theme: SkyTheme
    public let activeColor: Color

    public init(snapshot: RhythmSnapshot, theme: SkyTheme, activeColor: Color) {
        self.snapshot = snapshot
        self.theme = theme
        self.activeColor = activeColor
    }

    public var body: some View {
        Canvas { ctx, size in
            let w = size.width
            let h = size.height
            let trackBase: Color = theme.isDark ? .white : Color(hex: "#161B24")

            // Subtle horizontal midline
            var midLine = Path()
            midLine.move(to: CGPoint(x: 0, y: h * 0.5))
            midLine.addLine(to: CGPoint(x: w, y: h * 0.5))
            ctx.stroke(midLine, with: .color(trackBase.opacity(0.09)), lineWidth: 0.8)

            // Process S (Adenosine Sleep Pressure) smooth lavender curve
            var sPath = Path()
            for (idx, pt) in snapshot.tideCurve.enumerated() {
                let x = pt.fraction * w
                let y = h * (1.0 - pt.processS * 0.88 - 0.06)
                if idx == 0 { sPath.move(to: CGPoint(x: x, y: y)) }
                else { sPath.addLine(to: CGPoint(x: x, y: y)) }
            }
            ctx.stroke(sPath, with: .color(Color(hex: "#8C84C4", opacity: 0.74)), style: StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round))

            // Process C (Circadian Alertness) luminous primary wave
            var cPath = Path()
            for (idx, pt) in snapshot.tideCurve.enumerated() {
                let x = pt.fraction * w
                let y = h * (1.0 - pt.processC * 0.88 - 0.06)
                if idx == 0 { cPath.move(to: CGPoint(x: x, y: y)) }
                else { cPath.addLine(to: CGPoint(x: x, y: y)) }
            }
            ctx.stroke(cPath, with: .color(activeColor.opacity(0.96)), style: StrokeStyle(lineWidth: 2.1, lineCap: .round, lineJoin: .round))

            // Vertical NOW cursor + glowing watch-jewel ring
            if snapshot.isAwake {
                let frac = max(0.0, min(1.0, snapshot.nowOffsetFromWake / Double(max(1, snapshot.awakeTotalMin))))
                let nx = frac * w
                var cursor = Path()
                cursor.move(to: CGPoint(x: nx, y: 0))
                cursor.addLine(to: CGPoint(x: nx, y: h))
                ctx.stroke(cursor, with: .color(trackBase.opacity(0.32)), lineWidth: 1.0)

                let ny = h * (1.0 - snapshot.alertness * 0.88 - 0.06)
                ctx.fill(Path(ellipseIn: CGRect(x: nx - 6.5, y: ny - 6.5, width: 13, height: 13)), with: .color(activeColor.opacity(0.28)))
                ctx.fill(Path(ellipseIn: CGRect(x: nx - 4.4, y: ny - 4.4, width: 8.8, height: 8.8)), with: .color(theme.isDark ? Color(hex: "#0D1528") : .white))
                ctx.fill(Path(ellipseIn: CGRect(x: nx - 2.8, y: ny - 2.8, width: 5.6, height: 5.6)), with: .color(activeColor))
            }
        }
    }
}

// MARK: - 4. Proportional Waking-Day Phase Ribbon with Circular NOW Watch Jewel

public struct AwakeHorizonBar: View {
    public let snapshot: RhythmSnapshot
    public let theme: SkyTheme
    public let activeColor: Color

    public init(snapshot: RhythmSnapshot, theme: SkyTheme, activeColor: Color) {
        self.snapshot = snapshot
        self.theme = theme
        self.activeColor = activeColor
    }

    public var body: some View {
        Canvas { ctx, size in
            let w = size.width
            let barH: CGFloat = 8.0
            let barY = (size.height - barH) / 2.0
            let awakePhases = snapshot.phases.filter { !$0.def.isSleep }
            let gap: CGFloat = 2.5
            let usableW = max(1, w - gap * CGFloat(max(0, awakePhases.count - 1)))
            let totalMin = Double(max(1, snapshot.awakeTotalMin))

            var x: CGFloat = 0
            for phase in awakePhases {
                let segW = max(4, usableW * CGFloat(Double(phase.durationMin) / totalMin))
                let col = Color(hex: theme.isDark ? phase.def.nightHex : phase.def.dayHex)
                let alpha: Double = phase.isActive ? 0.98 : (phase.isCompleted ? 0.3 : 0.65)
                let pill = Path(roundedRect: CGRect(x: x, y: barY, width: segW, height: barH), cornerRadius: barH / 2)
                ctx.fill(pill, with: .color(col.opacity(alpha)))
                x += segW + gap
            }

            if snapshot.isAwake {
                let frac = max(0.0, min(1.0, snapshot.nowOffsetFromWake / totalMin))
                let cx = max(7, min(w - 7, w * CGFloat(frac)))
                let cy = size.height / 2.0
                let haloCol = theme.isDark ? Color.white : Color(hex: "#151A24")
                ctx.fill(Path(ellipseIn: CGRect(x: cx - 7, y: cy - 7, width: 14, height: 14)), with: .color(haloCol.opacity(0.24)))
                ctx.fill(Path(ellipseIn: CGRect(x: cx - 5.5, y: cy - 5.5, width: 11, height: 11)), with: .color(theme.isDark ? .white : Color(hex: "#151A24")))
                ctx.fill(Path(ellipseIn: CGRect(x: cx - 3.6, y: cy - 3.6, width: 7.2, height: 7.2)), with: .color(theme.isDark ? Color(hex: "#0D1528") : .white))
                ctx.fill(Path(ellipseIn: CGRect(x: cx - 2.2, y: cy - 2.2, width: 4.4, height: 4.4)), with: .color(activeColor))
            }
        }
        .frame(height: 16)
    }
}
