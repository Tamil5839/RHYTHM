import Foundation

public struct LiveWeather: Codable {
    public let temperatureC: Int
    public let conditionLabel: String
    public let isDay: Bool
    public let fetchedAt: Date
}

public enum WeatherClient {
    private static let cacheKey = "rhythm_ios_weather_cache_v1"

    public static func fetch(latitude: Double, longitude: Double) async -> LiveWeather? {
        let defaults = UserDefaults(suiteName: RhythmPreferences.appGroupID) ?? .standard
        if let data = defaults.data(forKey: cacheKey),
           let cached = try? JSONDecoder().decode(LiveWeather.self, from: data),
           Date().timeIntervalSince(cached.fetchedAt) < 20 * 60 {
            return cached
        }

        let urlStr = "https://api.open-meteo.com/v1/forecast?latitude=\(latitude)&longitude=\(longitude)&current=temperature_2m,weather_code,is_day&timezone=auto&forecast_days=1"
        guard let url = URL(string: urlStr) else { return nil }

        do {
            let (data, _) = try await URLSession.shared.data(from: url)
            let decoded = try JSONDecoder().decode(OpenMeteoResponse.self, from: data)
            let isDay = (decoded.current.is_day ?? 1) == 1
            let weather = LiveWeather(
                temperatureC: Int((decoded.current.temperature_2m ?? 25).rounded()),
                conditionLabel: labelForWMO(decoded.current.weather_code ?? 0, isDay: isDay),
                isDay: isDay,
                fetchedAt: Date()
            )
            if let encoded = try? JSONEncoder().encode(weather) {
                defaults.set(encoded, forKey: cacheKey)
            }
            return weather
        } catch {
            if let data = defaults.data(forKey: cacheKey),
               let stale = try? JSONDecoder().decode(LiveWeather.self, from: data) {
                return stale
            }
            return nil
        }
    }

    private static func labelForWMO(_ code: Int, isDay: Bool) -> String {
        switch code {
        case 0: return isDay ? "Clear" : "Clear"
        case 1, 2: return "Partly cloudy"
        case 3: return "Overcast"
        case 45, 48: return "Misty"
        case 51...67, 80...82: return "Rain"
        case 95...99: return "Storm"
        default: return "Fair"
        }
    }

    private struct OpenMeteoResponse: Decodable {
        struct Current: Decodable {
            let temperature_2m: Double?
            let weather_code: Int?
            let is_day: Int?
        }
        let current: Current
    }
}
