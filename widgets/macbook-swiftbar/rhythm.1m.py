#!/usr/bin/env python3
# <xbar.title>RHYTHM — Your Body Clock</xbar.title>
# <xbar.version>v1.0</xbar.version>
# <xbar.author>Kalai / RHYTHM</xbar.author>
# <xbar.desc>Living 24-hour circadian phase & countdown in your MacBook menu bar with Bengaluru solar & live weather.</xbar.desc>
# <swiftbar.hideAbout>true</swiftbar.hideAbout>
# <swiftbar.hideRunInTerminal>true</swiftbar.hideRunInTerminal>
# <swiftbar.hideDisablePlugin>true</swiftbar.hideDisablePlugin>
# <swiftbar.hideSwiftBar>false</swiftbar.hideSwiftBar>

import datetime
import json
import math
import os
import sys
import time
import urllib.request
from pathlib import Path

APP_URL = "https://tamil5839.github.io/RHYTHM/"
CONFIG_PATH = Path.home() / ".config" / "rhythm-menubar.json"
WEATHER_CACHE_PATH = Path.home() / ".cache" / "rhythm-menubar-weather.json"
WEATHER_TTL_SEC = 20 * 60
DAY_MIN = 1440

DEFAULT_CONFIG = {
    "mode": "reference",  # reference | personal | adaptive
    "referenceWakeMin": 360,   # 6:00 AM
    "referenceBedMin": 1350,   # 10:30 PM
    "personalWakeMin": 480,    # 8:00 AM
    "personalBedMin": 0,       # 12:00 AM
    "adaptiveWakeMin": 510,    # 8:30 AM
    "adaptiveSleepMin": 480,   # 8h
    "cityName": "Bengaluru",
    "latitude": 12.9716,
    "longitude": 77.5946,
    "showClockTimes": False,
}

REFERENCE_PHASES = [
    ("Morning Reset", "Morning", "🌅", "Sunlight, water, and a calm start.", 360, 540, "wake", False),
    ("Deep Focus", "Focus", "🧠", "Solve difficult problems. Build something.", 540, 720, "focus", False),
    ("Recharge", "Recharge", "🌿", "Lunch, a short walk, and mental reset.", 720, 900, "recharge", False),
    ("Physical Activity", "Activity", "⚡", "Move your body. Release built-up energy.", 900, 1080, "movement", False),
    ("Evening Relaxation", "Relax", "🌇", "Unwind and let the workday dissolve.", 1080, 1260, "personal", False),
    ("Digital Sunset", "Sunset", "📖", "Dim screens. Read and slow down.", 1260, 1350, "winddown", False),
    ("Sleep & Recovery", "Recovery", "🌙", "Deep rest. Let your body repair.", 1350, 360, "sleep", True),
]

PERSONAL_WEEKDAY = [
    ("Wake & Reset", "Wake", "🌅", "Sunlight, freshen up, and breakfast.", 480, 540, "wake", False),
    ("Preparation", "Prep", "🚶", "Get ready and commute calmly.", 540, 630, "wake", False),
    ("Deep Focus", "Focus", "🧠", "Coding and complex engineering problems.", 630, 780, "focus", False),
    ("Recharge", "Recharge", "🍃", "Lunch and a gentle walk outside.", 780, 840, "recharge", False),
    ("Light Work", "Light", "💻", "Reviews, testing, and meetings.", 840, 960, "focus", False),
    ("Second Focus", "Focus II", "🚀", "Development and problem-solving.", 960, 1140, "focus", False),
    ("Movement", "Move", "🏋️", "Commute and gym session.", 1140, 1230, "movement", False),
    ("Relaxation", "Relax", "🌇", "Dinner and unhurried personal time.", 1230, 1320, "personal", False),
    ("Creation", "Create", "💡", "AI experiments and side projects.", 1320, 1380, "personal", False),
    ("Digital Sunset", "Sunset", "📖", "Reading and winding down.", 1380, 0, "winddown", False),
    ("Recovery", "Recovery", "🌙", "Deep sleep and restoration.", 0, 480, "sleep", True),
]


def mod_day(m: float) -> float:
    return ((m % DAY_MIN) + DAY_MIN) % DAY_MIN


def cyc_dur(a: int, b: int) -> int:
    d = int(mod_day(b - a))
    return DAY_MIN if d == 0 else d


def fmt_dur(minutes: float) -> str:
    safe = max(0, int(round(minutes)))
    h, m = divmod(safe, 60)
    if h == 0:
        return f"{m}m"
    if m == 0:
        return f"{h}h"
    return f"{h}h {m:02d}m"


def fmt_clock(minutes: float) -> str:
    n = int(mod_day(minutes))
    h24, m = divmod(n, 60)
    suf = "PM" if h24 >= 12 else "AM"
    h12 = 12 if h24 % 12 == 0 else h24 % 12
    return f"{h12}:{m:02d} {suf}"


def progress_bar(progress: float, segments: int = 10) -> str:
    filled = max(1, min(segments, int(round(progress * segments))))
    return "▰" * filled + "▱" * (segments - filled)


def load_config() -> dict:
    cfg = dict(DEFAULT_CONFIG)
    if CONFIG_PATH.exists():
        try:
            cfg.update(json.loads(CONFIG_PATH.read_text()))
        except Exception:
            pass
    return cfg


def save_config(cfg: dict) -> None:
    try:
        CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
        CONFIG_PATH.write_text(json.dumps(cfg, indent=2))
    except Exception:
        pass


def handle_cli_actions(cfg: dict) -> bool:
    args = sys.argv[1:]
    if not args:
        return False

    cmd = args[0]
    if cmd == "--set-mode" and len(args) >= 2 and args[1] in ("reference", "personal", "adaptive"):
        cfg["mode"] = args[1]
        save_config(cfg)
        return True
    if cmd == "--woke-now":
        now = datetime.datetime.now()
        now_min = int(round((now.hour * 60 + now.minute) / 5.0) * 5) % DAY_MIN
        cfg["mode"] = "adaptive"
        cfg["adaptiveWakeMin"] = now_min
        save_config(cfg)
        return True
    if cmd == "--set-window" and len(args) >= 3:
        wake = int(args[1]) % DAY_MIN
        bed = int(args[2]) % DAY_MIN
        if cfg["mode"] == "personal":
            cfg["personalWakeMin"] = wake
            cfg["personalBedMin"] = bed
        else:
            cfg["referenceWakeMin"] = wake
            cfg["referenceBedMin"] = bed
        save_config(cfg)
        return True
    if cmd == "--toggle-times":
        cfg["showClockTimes"] = not cfg.get("showClockTimes", False)
        save_config(cfg)
        return True
    return False


def scale_schedule(template, wake_min: int, bed_min: int):
    awake = [p for p in template if not p[7]]
    sleep = [p for p in template if p[7]][0]
    target = max(240, min(1260, cyc_dur(wake_min, bed_min)))
    eff_bed = int(mod_day(wake_min + target))

    base_durs = [cyc_dur(p[4], p[5]) for p in awake]
    base_total = sum(base_durs)
    exact = wake_min == template[0][4] and eff_bed == sleep[4]

    if exact:
        durs = list(base_durs)
    else:
        durs = [max(20, int(round((d / base_total) * target / 5.0) * 5)) for d in base_durs]
        delta = target - sum(durs)
        i = 0
        while delta != 0 and i < 400:
            idx = i % len(durs)
            step = 5 if delta >= 5 else (-5 if delta <= -5 else (1 if delta > 0 else -1))
            if durs[idx] + step >= 15:
                durs[idx] += step
                delta -= step
            i += 1

    cur = wake_min
    result = []
    for p, dur in zip(awake, durs):
        start = int(mod_day(cur))
        end = int(mod_day(cur + dur))
        cur = end
        result.append({
            "name": p[0], "short": p[1], "emoji": p[2], "prompt": p[3],
            "start": start, "end": end, "dur": dur, "cat": p[6], "isSleep": False,
        })
    result.append({
        "name": sleep[0], "short": sleep[1], "emoji": sleep[2], "prompt": sleep[3],
        "start": eff_bed, "end": wake_min, "dur": DAY_MIN - target, "cat": "sleep", "isSleep": True,
    })
    return result, wake_min, eff_bed


def compute_solar(lat: float, lon: float) -> dict:
    now = datetime.datetime.now().astimezone()
    doy = now.timetuple().tm_yday
    g = (2 * math.pi / 365.0) * (doy - 1)
    eq = 229.18 * (0.000075 + 0.001868 * math.cos(g) - 0.032077 * math.sin(g)
                   - 0.014615 * math.cos(2 * g) - 0.040849 * math.sin(2 * g))
    decl = (0.006918 - 0.399912 * math.cos(g) + 0.070257 * math.sin(g)
            - 0.006758 * math.cos(2 * g) + 0.000907 * math.sin(2 * g))
    lat_r = math.radians(lat)
    cos_ha = max(-0.99, min(0.99, math.cos(math.radians(90.833)) / (math.cos(lat_r) * math.cos(decl))
                            - math.tan(lat_r) * math.tan(decl)))
    ha = math.degrees(math.acos(cos_ha))
    tz_offset = int((now.utcoffset() or datetime.timedelta(minutes=330)).total_seconds() // 60)
    noon = mod_day(720 - 4 * lon - eq + tz_offset)
    return {"sunrise": int(round(mod_day(noon - 4 * ha))), "sunset": int(round(mod_day(noon + 4 * ha)))}


def wmo_info(code: int, is_day: bool):
    if code == 0:
        return ("☀️" if is_day else "🌙", "Clear")
    if code <= 2:
        return ("⛅" if is_day else "☁️", "Partly cloudy")
    if code == 3:
        return ("☁️", "Overcast")
    if code in (45, 48):
        return ("🌫️", "Misty")
    if 51 <= code <= 67 or 80 <= code <= 82:
        return ("🌧️", "Rain")
    if code >= 95:
        return ("⛈️", "Thunderstorm")
    return ("🌤️" if is_day else "🌙", "Fair")


def fetch_weather(cfg: dict):
    cached = None
    if WEATHER_CACHE_PATH.exists():
        try:
            cached = json.loads(WEATHER_CACHE_PATH.read_text())
            if time.time() - cached.get("fetchedAt", 0) < WEATHER_TTL_SEC:
                return cached
        except Exception:
            pass

    url = (
        f"https://api.open-meteo.com/v1/forecast?latitude={cfg['latitude']}&longitude={cfg['longitude']}"
        "&current=temperature_2m,apparent_temperature,weather_code,is_day"
        "&daily=sunrise,sunset&timezone=auto&forecast_days=1"
    )
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "RHYTHM-MenuBar/1.0"})
        with urllib.request.urlopen(req, timeout=2.5) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        cur = data.get("current", {})
        daily = data.get("daily", {})
        fb = compute_solar(cfg["latitude"], cfg["longitude"])

        def parse_iso(val, default_min):
            if not val or "T" not in val:
                return default_min
            hh, mm = val.split("T")[1].split(":")[:2]
            return int(mod_day(int(hh) * 60 + int(mm)))

        is_day = bool(cur.get("is_day", 1))
        emoji, label = wmo_info(int(cur.get("weather_code", 0)), is_day)
        fresh = {
            "temp": int(round(cur.get("temperature_2m", 25))),
            "feels": int(round(cur.get("apparent_temperature", cur.get("temperature_2m", 25)))),
            "emoji": emoji,
            "label": label,
            "sunrise": parse_iso((daily.get("sunrise") or [None])[0], fb["sunrise"]),
            "sunset": parse_iso((daily.get("sunset") or [None])[0], fb["sunset"]),
            "fetchedAt": time.time(),
        }
        try:
            WEATHER_CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
            WEATHER_CACHE_PATH.write_text(json.dumps(fresh))
        except Exception:
            pass
        return fresh
    except Exception:
        return cached


def render_menu():
    cfg = load_config()
    if handle_cli_actions(cfg):
        return

    mode = cfg["mode"]
    if mode == "personal":
        phases, wake_min, bed_min = scale_schedule(PERSONAL_WEEKDAY, cfg["personalWakeMin"], cfg["personalBedMin"])
        mode_label = "Personal Rhythm (Bengaluru)"
    elif mode == "adaptive":
        wake_min = cfg["adaptiveWakeMin"]
        bed_min = int(mod_day(wake_min - cfg["adaptiveSleepMin"]))
        phases, wake_min, bed_min = scale_schedule(REFERENCE_PHASES, wake_min, bed_min)
        mode_label = "Adaptive Rhythm"
    else:
        phases, wake_min, bed_min = scale_schedule(REFERENCE_PHASES, cfg["referenceWakeMin"], cfg["referenceBedMin"])
        mode_label = "Reference Rhythm"

    now = datetime.datetime.now()
    now_min = now.hour * 60 + now.minute + now.second / 60.0
    awake_total = cyc_dur(wake_min, bed_min)
    now_off = mod_day(now_min - wake_min)

    cursor = 0
    active_idx = 0
    for idx, p in enumerate(phases):
        start_off = cursor
        end_off = cursor + p["dur"]
        cursor = end_off
        if start_off <= now_off < end_off:
            p["status"] = "active"
            p["elapsed"] = now_off - start_off
            p["remaining"] = end_off - now_off
            p["progress"] = max(0.0, min(1.0, p["elapsed"] / p["dur"]))
            active_idx = idx
        elif now_off >= end_off:
            p["status"] = "completed"
            p["elapsed"] = p["dur"]
            p["remaining"] = 0.0
            p["progress"] = 1.0
        else:
            p["status"] = "upcoming"
            p["elapsed"] = 0.0
            p["remaining"] = float(p["dur"])
            p["progress"] = 0.0

    active = phases[active_idx]
    nxt = phases[(active_idx + 1) % len(phases)]
    is_awake = (not active["isSleep"]) and now_off < awake_total
    since_waking = now_off if is_awake else 0.0
    until_sleep = max(0.0, awake_total - now_off) if is_awake else 0.0
    until_wake = 0.0 if is_awake else max(0.0, DAY_MIN - now_off)
    awake_pct = int(round((now_off / awake_total) * 100)) if is_awake else 100

    weather = fetch_weather(cfg)
    solar = {"sunrise": weather["sunrise"], "sunset": weather["sunset"]} if weather else compute_solar(cfg["latitude"], cfg["longitude"])
    script_path = os.path.abspath(__file__)

    # 1. Menu Bar Title (Always visible on your MacBook!)
    print(f"{active['emoji']} {active['short']} · {fmt_dur(math.ceil(active['remaining']))}")
    print("---")

    # 2. Current Phase Focus Block
    print(f"{active['emoji']} {active['name']} — {fmt_dur(math.ceil(active['remaining']))} remaining | size=14")
    print(f"{progress_bar(active['progress'])}  {int(round(active['progress'] * 100))}% through phase | font=Menlo size=12")
    print(f"{active['prompt']} | size=12")
    print(f"Next → {nxt['name']} | size=12")
    print("---")

    # 3. Awake Day Horizon & Biological Gates
    caff_cutoff = int(mod_day(bed_min - 540))
    dlmo_min = int(mod_day(bed_min - 120))
    if is_awake:
        print(f"☀️ {fmt_dur(since_waking)} since waking · 🌙 {fmt_dur(until_sleep)} until sleep | size=12")
        print(f"Your Awake Day: {awake_pct}% completed | size=12")
        print(f"☕ Caffeine cutoff {fmt_clock(caff_cutoff)} · 🌆 Melatonin rise {fmt_clock(dlmo_min)} | size=11")
    else:
        print(f"🌙 Nocturnal Recovery · ☀️ {fmt_dur(until_wake)} until waking | size=12")

    # 4. Weather & Solar Context
    print("---")
    if weather:
        print(f"{weather['emoji']} {weather['temp']}°C {weather['label']} · {cfg['cityName']} (Feels {weather['feels']}°) | size=12")
    else:
        print(f"☀️ {cfg['cityName']} Solar Cycle | size=12")
    print(f"Sunrise {fmt_clock(solar['sunrise'])} · Sunset {fmt_clock(solar['sunset'])} | size=11")

    # 5. Today's Schedule Submenu
    print("---")
    print(f"Today’s Schedule ({mode_label})")
    show_times = cfg.get("showClockTimes", False)
    for p in phases:
        mark = "●" if p["status"] == "active" else ("✓" if p["status"] == "completed" else "○")
        suffix = f" ({fmt_clock(p['start'])}–{fmt_clock(p['end'])})" if show_times else f" · {fmt_dur(p['dur'])}"
        print(f"--{mark} {p['emoji']} {p['name']}{suffix}")

    # 6. Quick Mode & Anchor Switching right from Menu Bar
    print("Switch Mode")
    for m_key, m_name in [
        ("reference", "Reference Rhythm (7 Phases)"),
        ("personal", "Personal Rhythm (Bengaluru Workday)"),
        ("adaptive", "Adaptive Rhythm (Actual Wake)"),
    ]:
        check = "✓ " if mode == m_key else "   "
        print(f"--{check}{m_name} | bash='{script_path}' param1='--set-mode' param2='{m_key}' terminal=false refresh=true")
    print("-----")
    print(f"--☀️ I Woke Up Now ({fmt_clock(now_min)}) | bash='{script_path}' param1='--woke-now' terminal=false refresh=true")
    print("-----")
    print(f"--Preset: Classic (6 AM – 10:30 PM) | bash='{script_path}' param1='--set-window' param2='360' param3='1350' terminal=false refresh=true")
    print(f"--Preset: Bengaluru Target (8 AM – 12 AM) | bash='{script_path}' param1='--set-window' param2='480' param3='0' terminal=false refresh=true")
    print(f"--Preset: Night Owl (10 AM – 2 AM) | bash='{script_path}' param1='--set-window' param2='600' param3='120' terminal=false refresh=true")
    print("-----")
    t_label = "Hide Clock Times in Schedule" if show_times else "Show Clock Times in Schedule"
    print(f"--{t_label} | bash='{script_path}' param1='--toggle-times' terminal=false refresh=true")

    # 7. Launch Full Living Circular Clock
    print("---")
    print(f"Open Full RHYTHM Clock ↗ | href={APP_URL}")
    print("Refresh Now | refresh=true")


if __name__ == "__main__":
    render_menu()
