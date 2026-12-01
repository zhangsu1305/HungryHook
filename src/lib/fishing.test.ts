import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import {
  fetchForecast,
  LOCATIONS,
  rateConditions,
  weatherLabel,
  type ForecastDay,
  type ForecastHour,
} from './fishing'

const lake = LOCATIONS.find((location) => location.kind === 'lake')!
const coast = LOCATIONS.find((location) => location.kind === 'coast')!

function hour(at: number, overrides: Partial<ForecastHour> = {}): ForecastHour {
  return {
    time: `2026-12-01T${String(at).padStart(2, '0')}:00`,
    temperature: 20,
    windKmh: 8,
    gustKmh: 15,
    rainProbability: 5,
    weatherCode: 1,
    isDay: at >= 6 && at < 20,
    ...overrides,
  }
}
function day(
  hours = Array.from({ length: 24 }, (_, at) => hour(at)),
): ForecastDay {
  return {
    date: '2026-12-01',
    minTemp: 15,
    maxTemp: 24,
    windKmh: 8,
    gustKmh: 15,
    rainProbability: 5,
    weatherCode: 1,
    sunrise: '2026-12-01T05:55',
    sunset: '2026-12-01T20:10',
    hours,
  }
}
function payload() {
  const forecast = day()
  return {
    hourly: {
      time: forecast.hours.map((hour) => hour.time),
      temperature_2m: forecast.hours.map((hour) => hour.temperature),
      wind_speed_10m: forecast.hours.map((hour) => hour.windKmh),
      wind_gusts_10m: forecast.hours.map((hour) => hour.gustKmh),
      precipitation_probability: forecast.hours.map(
        (hour) => hour.rainProbability,
      ),
      weather_code: forecast.hours.map((hour) => hour.weatherCode),
      is_day: forecast.hours.map((hour) => Number(hour.isDay)),
    },
    daily: {
      time: [forecast.date],
      temperature_2m_min: [15],
      temperature_2m_max: [24],
      wind_speed_10m_max: [8],
      wind_gusts_10m_max: [15],
      precipitation_probability_max: [5],
      weather_code: [1],
      sunrise: [forecast.sunrise],
      sunset: [forecast.sunset],
    },
  }
}
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>> | undefined
function respond(body: unknown, status = 200) {
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(body), { status }),
  )
  return fetchSpy
}
afterEach(() => {
  fetchSpy?.mockRestore()
  fetchSpy = undefined
})

describe('location directory and weather labels', () => {
  test('contains all eight distinct South Australian fishing spots', () => {
    expect(LOCATIONS.map((location) => location.name)).toEqual([
      'West Lakes',
      'Outer Harbor',
      'Rapid Bay',
      'Onkaparinga River',
      'Port Noarlunga',
      'Grange Jetty',
      'Henley Beach Jetty',
      'West Beach',
    ])
    expect(new Set(LOCATIONS.map((location) => location.id)).size).toBe(8)
    for (const location of LOCATIONS) {
      expect(location.lat).toBeGreaterThan(-36)
      expect(location.lat).toBeLessThan(-34)
      expect(location.lon).toBeGreaterThan(138)
      expect(location.lon).toBeLessThan(139)
      expect(location.species.length).toBeGreaterThan(0)
      expect(location.accessNote.length).toBeGreaterThan(20)
    }
  })
  test('describes standard WMO codes without inventing unknown conditions', () => {
    expect(weatherLabel(0)).toBe('Clear sky')
    expect(weatherLabel(45)).toBe('Fog')
    expect(weatherLabel(63)).toBe('Rain')
    expect(weatherLabel(82)).toBe('Rain showers')
    expect(weatherLabel(99)).toBe('Thunderstorms')
    expect(weatherLabel(-1)).toBe('Unknown conditions')
  })
})

describe('weather-only suitability heuristic', () => {
  test('rates calm comfortable daylight highly and declares exclusions', () => {
    const rating = rateConditions(day(), lake)
    expect(rating.stars).toBe(5)
    expect(rating.label).toBe('Excellent')
    expect(rating.summary).toContain(
      'tides, swell and fish activity are not included',
    )
    expect(rating.factors.map((factor) => factor.label)).toEqual([
      'Wind',
      'Gusts',
      'Rain chance',
      'Temperature',
      'Daylight',
    ])
    expect(rating.bestWindow).toBe('06:00–09:00')
  })
  test('penalizes gusty wet weather and extreme temperatures', () => {
    const adverse = day(
      Array.from({ length: 24 }, (_, at) =>
        hour(at, {
          windKmh: 38,
          gustKmh: 58,
          rainProbability: 90,
          temperature: 36,
          weatherCode: 65,
        }),
      ),
    )
    expect(rateConditions(adverse, coast).stars).toBe(1)
    expect(
      rateConditions(adverse, coast).factors.find(
        (factor) => factor.label === 'Rain chance',
      )?.tone,
    ).toBe('poor')
  })
  test('treats coastal exposure less favorably than sheltered water', () => {
    const breezy = day(
      Array.from({ length: 24 }, (_, at) =>
        hour(at, { windKmh: 18, gustKmh: 30, rainProbability: 20 }),
      ),
    )
    expect(rateConditions(breezy, lake).stars).toBeGreaterThan(
      rateConditions(breezy, coast).stars,
    )
  })
  test('does not let nighttime storms dominate daytime opportunities', () => {
    const forecast = day()
    forecast.hours[0] = hour(0, {
      windKmh: 80,
      gustKmh: 100,
      rainProbability: 100,
      weatherCode: 99,
    })
    expect(rateConditions(forecast, lake).stars).toBe(5)
  })
  test('caps ratings for isolated daytime thunder and dangerous gusts', () => {
    const thunder = day()
    thunder.hours[12] = hour(12, { weatherCode: 95 })
    expect(rateConditions(thunder, lake).stars).toBeLessThanOrEqual(2)
    const gust = day()
    gust.hours[12] = hour(12, { gustKmh: 85 })
    expect(rateConditions(gust, lake).stars).toBe(1)
  })
  test('selects the best contiguous three hours rather than low light in bad weather', () => {
    const forecast = day(
      Array.from({ length: 24 }, (_, at) =>
        hour(
          at,
          at >= 12 && at <= 14
            ? {}
            : { windKmh: 35, gustKmh: 50, rainProbability: 80 },
        ),
      ),
    )
    expect(rateConditions(forecast, coast).bestWindow).toBe('12:00–15:00')
  })
  for (const [hazard, conditions] of [
    ['thunderstorms', { weatherCode: 95 }],
    ['strong wind', { windKmh: 40 }],
    ['strong gusts', { gustKmh: 60 }],
  ] as const) {
    test(`does not recommend any window during a full day of ${hazard}`, () => {
      const forecast = day(
        Array.from({ length: 24 }, (_, at) => hour(at, conditions)),
      )
      const rating = rateConditions(forecast, lake)
      expect(rating.bestWindow).toBe('No suitable weather window')
      expect(rating.stars).toBeLessThanOrEqual(2)
    })
    test(`excludes ${hazard} but retains a contiguous calm window`, () => {
      const forecast = day(
        Array.from({ length: 24 }, (_, at) =>
          hour(at, at >= 12 && at <= 14 ? {} : conditions),
        ),
      )
      const rating = rateConditions(forecast, coast)
      expect(rating.bestWindow).toBe('12:00–15:00')
      // A usable window must not erase the daily hazard cap.
      expect(rating.stars).toBeLessThanOrEqual(2)
    })
  }
  test('rejects every candidate when isolated hazardous hours interrupt otherwise calm weather', () => {
    const forecast = day(
      Array.from({ length: 24 }, (_, at) =>
        hour(at, at % 3 === 2 ? { weatherCode: 99 } : {}),
      ),
    )
    expect(rateConditions(forecast, lake).bestWindow).toBe(
      'No suitable weather window',
    )
  })
  test('does not join hours across missing observations or nighttime', () => {
    const forecast = day([
      hour(6),
      hour(8),
      hour(10),
      hour(11, { isDay: false }),
    ])
    expect(rateConditions(forecast, lake).bestWindow).toBe('No daylight window')
    expect(rateConditions(day([hour(0)]), lake).stars).toBe(1)
  })
  test('keeps the entire three-hour window before sunset', () => {
    const forecast = day([hour(18), hour(19), hour(20, { isDay: true })])
    expect(rateConditions(forecast, lake).bestWindow).toBe('No daylight window')
    forecast.hours.unshift(hour(17))
    expect(rateConditions(forecast, lake).bestWindow).toBe('17:00–20:00')
  })
  test('rejects invalid numeric scoring inputs', () => {
    expect(() =>
      rateConditions(day([hour(9, { windKmh: NaN })]), lake),
    ).toThrow('invalid hourly wind')
  })
})

describe('live forecast parsing', () => {
  test('requests 14 days in Adelaide local time with explicit units and maps data', async () => {
    const fetch = respond(payload())
    const result = await fetchForecast(lake)
    const url = new URL(String(fetch.mock.calls[0]![0]))
    expect(url.origin).toBe('https://api.open-meteo.com')
    expect(url.searchParams.get('forecast_days')).toBe('14')
    expect(url.searchParams.get('timezone')).toBe('Australia/Adelaide')
    expect(url.searchParams.get('wind_speed_unit')).toBe('kmh')
    expect(url.searchParams.get('hourly')).toContain('is_day')
    expect(url.searchParams.get('latitude')).toBe(String(lake.lat))
    expect(result).toHaveLength(1)
    expect(result[0]).toEqual(day())
  })
  test('limits each request to 15 seconds with an abort signal', async () => {
    const controller = new AbortController()
    const timeout = spyOn(AbortSignal, 'timeout').mockReturnValue(
      controller.signal,
    )
    try {
      const fetch = respond(payload())
      await fetchForecast(lake)
      expect(timeout).toHaveBeenCalledWith(15_000)
      expect(fetch.mock.calls[0]![1]?.signal).toBe(controller.signal)
    } finally {
      timeout.mockRestore()
    }
  })
  test('propagates timeout failures without fabricated data', async () => {
    fetchSpy = spyOn(globalThis, 'fetch').mockRejectedValue(
      new DOMException('Weather request timed out', 'TimeoutError'),
    )
    await expect(fetchForecast(lake)).rejects.toThrow(
      'Weather request timed out',
    )
  })
  test('does not convert missing temperature to a fabricated zero', async () => {
    const body = payload()
    ;(body.hourly.temperature_2m as unknown[])[4] = null
    respond(body)
    await expect(fetchForecast(lake)).rejects.toThrow(
      'invalid hourly temperature',
    )
  })
  test('rejects mismatched array lengths', async () => {
    const body = payload()
    body.hourly.wind_gusts_10m.pop()
    respond(body)
    await expect(fetchForecast(lake)).rejects.toThrow(
      'invalid hourly wind_gusts_10m',
    )
  })
  test('rejects invalid rain probabilities and unknown WMO codes', async () => {
    const body = payload()
    body.hourly.precipitation_probability[5] = 101
    respond(body)
    await expect(fetchForecast(lake)).rejects.toThrow(
      'invalid hourly rain probability',
    )
    fetchSpy?.mockRestore()
    const unknown = payload()
    unknown.daily.weather_code[0] = 20
    respond(unknown)
    await expect(fetchForecast(lake)).rejects.toThrow('invalid weather code')
  })
  test('rejects missing daily values and inconsistent date mappings', async () => {
    const body = payload()
    ;(body.daily.temperature_2m_max as unknown[])[0] = '24'
    respond(body)
    await expect(fetchForecast(lake)).rejects.toThrow(
      'invalid maximum temperature',
    )
    fetchSpy?.mockRestore()
    const wrongDate = payload()
    wrongDate.daily.time[0] = '2026-12-02'
    respond(wrongDate)
    await expect(fetchForecast(lake)).rejects.toThrow(
      'invalid sunrise or sunset',
    )
  })
  test('rejects HTTP and provider failures without fallback forecast', async () => {
    respond({ error: true }, 503)
    await expect(fetchForecast(lake)).rejects.toThrow('HTTP 503')
    fetchSpy?.mockRestore()
    respond({ error: true, reason: 'Unavailable' })
    await expect(fetchForecast(lake)).rejects.toThrow(
      'could not provide a forecast',
    )
  })
  test('propagates network failure and validates coordinates before fetching', async () => {
    fetchSpy = spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Network offline'),
    )
    await expect(fetchForecast(lake)).rejects.toThrow('Network offline')
    await expect(fetchForecast({ ...lake, lat: NaN })).rejects.toThrow(
      'valid fishing location',
    )
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })
})
