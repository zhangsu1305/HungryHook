export type Location = {
  id: string
  name: string
  subtitle: string
  lat: number
  lon: number
  kind: 'lake' | 'estuary' | 'coast'
  species: string[]
  description: string
  accessNote: string
}

export const LOCATIONS: Location[] = [
  {
    id: 'west-lakes',
    name: 'West Lakes',
    subtitle: 'Sheltered metropolitan water',
    lat: -34.877,
    lon: 138.489,
    kind: 'lake',
    species: ['Bream', 'Mullet', 'Mulloway'],
    description:
      'A tidal, saltwater lake with sheltered banks in Adelaide’s western suburbs.',
    accessNote:
      'Use public shoreline access; respect residents and check local fishing restrictions.',
  },
  {
    id: 'outer-harbor',
    name: 'Outer Harbor',
    subtitle: 'Breakwater & gulf coastline',
    lat: -34.776,
    lon: 138.485,
    kind: 'coast',
    species: ['Australian salmon', 'Garfish', 'Squid'],
    description:
      'Exposed Gulf St Vincent shoreline near the Port River entrance.',
    accessNote:
      'Stay clear of shipping and restricted port areas. Swell can wash over breakwaters.',
  },
  {
    id: 'rapid-bay',
    name: 'Rapid Bay',
    subtitle: 'Deep water on the Fleurieu',
    lat: -35.522,
    lon: 138.189,
    kind: 'coast',
    species: ['Squid', 'Tommy ruff', 'Garfish'],
    description:
      'A scenic Fleurieu Peninsula bay with a public fishing jetty and deeper coastal water.',
    accessNote:
      'Check current public-jetty access; the old jetty is closed. Watch wind, swell and slippery surfaces.',
  },
  {
    id: 'onkaparinga-river',
    name: 'Onkaparinga River',
    subtitle: 'Tidal estuary & riverbanks',
    lat: -35.17,
    lon: 138.483,
    kind: 'estuary',
    species: ['Bream', 'Mullet', 'Mulloway'],
    description:
      'A tidal estuary winding through Adelaide’s southern suburbs toward Port Noarlunga.',
    accessNote:
      'Use signed public access and check reserve rules. River flow and tides affect bank conditions.',
  },
  {
    id: 'port-noarlunga',
    name: 'Port Noarlunga',
    subtitle: 'Jetty, beach & reef outlook',
    lat: -35.149,
    lon: 138.464,
    kind: 'coast',
    species: ['Australian salmon', 'Garfish', 'Squid'],
    description:
      'A beach and jetty on Gulf St Vincent beside the protected Port Noarlunga reef.',
    accessNote:
      'Check aquatic-reserve boundaries and fishing restrictions; the reef has protected areas.',
  },
  {
    id: 'grange-jetty',
    name: 'Grange Jetty',
    subtitle: 'Metropolitan jetty & sandy coast',
    lat: -34.9029,
    lon: 138.487,
    kind: 'coast',
    species: ['Garfish', 'Tommy ruff', 'Australian salmon', 'Squid'],
    description:
      'A metropolitan fishing jetty extending over sandy Gulf St Vincent shallows at Grange Beach.',
    accessNote:
      'Check current jetty access and posted fishing rules. Keep clear of swimmers and other jetty users; exposed sections can be windy and slippery.',
  },
  {
    id: 'henley-beach-jetty',
    name: 'Henley Beach Jetty',
    subtitle: 'Beachfront jetty near Henley Square',
    lat: -34.9203,
    lon: 138.49,
    kind: 'coast',
    species: ['Garfish', 'Tommy ruff', 'Australian salmon', 'Squid'],
    description:
      'A popular metropolitan jetty beside Henley Square, with sandy-bottom coastal fishing in Gulf St Vincent.',
    accessNote:
      'Check current jetty access and posted fishing rules. Share the jetty with pedestrians and keep fishing lines clear of swimmers; watch for wind and slippery surfaces.',
  },
  {
    id: 'west-beach',
    name: 'West Beach',
    subtitle: 'Sandy metropolitan beach & surf gutters',
    lat: -34.946,
    lon: 138.501,
    kind: 'coast',
    species: ['Australian salmon', 'Yellowfin whiting', 'Mullet'],
    description:
      'An open sandy beach on Adelaide’s metropolitan coast, with beach-fishing opportunities around gutters and sandy shallows when conditions allow.',
    accessNote:
      'Use public beach access and check posted fishing restrictions. Keep lines clear of swimmers and patrolled swimming areas; check surf conditions and any marina or harbour access restrictions nearby.',
  },
]

export type ForecastHour = {
  time: string
  temperature: number
  windKmh: number
  gustKmh: number
  rainProbability: number
  weatherCode: number
  isDay: boolean
}

export type ForecastDay = {
  date: string
  minTemp: number
  maxTemp: number
  windKmh: number
  gustKmh: number
  rainProbability: number
  weatherCode: number
  sunrise: string
  sunset: string
  hours: ForecastHour[]
}

export type ConditionsRating = {
  stars: number
  label: string
  summary: string
  factors: {
    label: string
    value: string
    tone: 'good' | 'fair' | 'poor' | 'neutral'
  }[]
  bestWindow: string
}

type JsonRecord = Record<string, unknown>
const HOUR_FIELDS = [
  'temperature_2m',
  'wind_speed_10m',
  'wind_gusts_10m',
  'precipitation_probability',
  'weather_code',
  'is_day',
] as const
const DAY_FIELDS = [
  'temperature_2m_min',
  'temperature_2m_max',
  'wind_speed_10m_max',
  'wind_gusts_10m_max',
  'precipitation_probability_max',
  'weather_code',
] as const
const KNOWN_CODES = new Set([
  0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77,
  80, 81, 82, 85, 86, 95, 96, 99,
])

function invalid(field: string): never {
  throw new Error(
    `Weather service returned missing or invalid ${field}. Please try again.`,
  )
}
function record(value: unknown, field: string): JsonRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    return invalid(field)
  return value as JsonRecord
}
function array(value: unknown, field: string, length?: number): unknown[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    (length !== undefined && value.length !== length)
  )
    return invalid(field)
  return value
}
function numeric(value: unknown, field: string, min = -100, max = 100): number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < min ||
    value > max
  )
    return invalid(field)
  return value
}
function code(value: unknown): number {
  const result = numeric(value, 'weather code', 0, 99)
  if (!KNOWN_CODES.has(result)) return invalid('weather code')
  return result
}
function timestamp(value: unknown, field: string): string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(`${value}Z`))
  )
    return invalid(field)
  return value
}

/** Live Open-Meteo data only. All returned times are local to Australia/Adelaide. */
export async function fetchForecast(
  location: Location,
): Promise<ForecastDay[]> {
  if (
    !Number.isFinite(location.lat) ||
    Math.abs(location.lat) > 90 ||
    !Number.isFinite(location.lon) ||
    Math.abs(location.lon) > 180
  ) {
    throw new Error('A valid fishing location is required.')
  }
  const params = new URLSearchParams({
    latitude: String(location.lat),
    longitude: String(location.lon),
    hourly: HOUR_FIELDS.join(','),
    daily: [...DAY_FIELDS, 'sunrise', 'sunset'].join(','),
    timezone: 'Australia/Adelaide',
    forecast_days: '14',
    wind_speed_unit: 'kmh',
    temperature_unit: 'celsius',
  })
  const response = await fetch(
    `https://api.open-meteo.com/v1/forecast?${params}`,
    {
      signal: AbortSignal.timeout(15_000),
    },
  )
  if (!response.ok)
    throw new Error(
      `Weather service unavailable (HTTP ${response.status}). Please try again.`,
    )
  const data = record(await response.json(), 'forecast')
  if (data.error === true)
    throw new Error(
      'Weather service could not provide a forecast for this location.',
    )
  const hourly = record(data.hourly, 'hourly forecast')
  const daily = record(data.daily, 'daily forecast')
  const times = array(hourly.time, 'hourly times')
  const dates = array(daily.time, 'daily dates')
  const h = Object.fromEntries(
    HOUR_FIELDS.map((field) => [
      field,
      array(hourly[field], `hourly ${field}`, times.length),
    ]),
  ) as Record<(typeof HOUR_FIELDS)[number], unknown[]>
  const d = Object.fromEntries(
    [...DAY_FIELDS, 'sunrise', 'sunset'].map((field) => [
      field,
      array(daily[field], `daily ${field}`, dates.length),
    ]),
  ) as Record<(typeof DAY_FIELDS)[number] | 'sunrise' | 'sunset', unknown[]>
  const byDate = new Map<string, ForecastHour[]>()
  let previousTime = ''
  times.forEach((value, index) => {
    const time = timestamp(value, 'hourly time')
    if (time <= previousTime) return invalid('hourly time order')
    previousTime = time
    const isDay = numeric(h.is_day[index], 'daylight indicator', 0, 1)
    if (isDay !== 0 && isDay !== 1) return invalid('daylight indicator')
    const hour: ForecastHour = {
      time,
      temperature: numeric(h.temperature_2m[index], 'hourly temperature'),
      windKmh: numeric(h.wind_speed_10m[index], 'hourly wind', 0, 500),
      gustKmh: numeric(h.wind_gusts_10m[index], 'hourly gusts', 0, 500),
      rainProbability: numeric(
        h.precipitation_probability[index],
        'hourly rain probability',
        0,
        100,
      ),
      weatherCode: code(h.weather_code[index]),
      isDay: isDay === 1,
    }
    const date = time.slice(0, 10)
    const hours = byDate.get(date) ?? []
    hours.push(hour)
    byDate.set(date, hours)
  })
  let previousDate = ''
  return dates.map((value, index): ForecastDay => {
    if (
      typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      value <= previousDate
    )
      return invalid('daily date')
    previousDate = value
    const sunrise = timestamp(d.sunrise[index], 'sunrise')
    const sunset = timestamp(d.sunset[index], 'sunset')
    if (
      !sunrise.startsWith(`${value}T`) ||
      !sunset.startsWith(`${value}T`) ||
      sunrise >= sunset
    )
      return invalid('sunrise or sunset')
    const hours = byDate.get(value)
    if (!hours?.length) return invalid('hours for forecast date')
    const minTemp = numeric(d.temperature_2m_min[index], 'minimum temperature')
    const maxTemp = numeric(d.temperature_2m_max[index], 'maximum temperature')
    if (minTemp > maxTemp) return invalid('temperature range')
    return {
      date: value,
      minTemp,
      maxTemp,
      windKmh: numeric(d.wind_speed_10m_max[index], 'daily wind', 0, 500),
      gustKmh: numeric(d.wind_gusts_10m_max[index], 'daily gusts', 0, 500),
      rainProbability: numeric(
        d.precipitation_probability_max[index],
        'daily rain probability',
        0,
        100,
      ),
      weatherCode: code(d.weather_code[index]),
      sunrise,
      sunset,
      hours,
    }
  })
}

export function weatherLabel(code: number): string {
  if (code === 0) return 'Clear sky'
  if (code === 1) return 'Mostly clear'
  if (code === 2) return 'Partly cloudy'
  if (code === 3) return 'Overcast'
  if ([45, 48].includes(code)) return 'Fog'
  if ([51, 53, 55].includes(code)) return 'Drizzle'
  if ([56, 57, 66, 67].includes(code)) return 'Freezing rain'
  if ([61, 63, 65].includes(code)) return 'Rain'
  if ([71, 73, 75, 77].includes(code)) return 'Snow'
  if ([80, 81, 82].includes(code)) return 'Rain showers'
  if ([85, 86].includes(code)) return 'Snow showers'
  if ([95, 96, 99].includes(code)) return 'Thunderstorms'
  return 'Unknown conditions'
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}
function clockMinutes(time: string): number {
  return Number(time.slice(11, 13)) * 60 + Number(time.slice(14, 16))
}
function clock(minutes: number): string {
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}
function hourScore(hour: ForecastHour, location: Location): number {
  const exposure =
    location.kind === 'coast' ? 1.15 : location.kind === 'estuary' ? 1 : 0.9
  const windPenalty = Math.max(0, hour.windKmh - 8) * 1.3 * exposure
  const gustPenalty = Math.max(0, hour.gustKmh - 18) * 0.8 * exposure
  const rainPenalty = hour.rainProbability * 0.32
  const temperaturePenalty =
    Math.max(0, 12 - hour.temperature, hour.temperature - 26) * 2
  const hazardPenalty =
    hour.weatherCode >= 95
      ? 45
      : [65, 67, 75, 82, 86].includes(hour.weatherCode)
        ? 18
        : 0
  return Math.max(
    0,
    Math.min(
      100,
      100 -
        windPenalty -
        gustPenalty -
        rainPenalty -
        temperaturePenalty -
        hazardPenalty,
    ),
  )
}

/**
 * Weather suitability, not a catch prediction or a marine safety assessment.
 * Daylight hourly scores start at 100, with explicit wind/gust/rain/temperature
 * penalties above. A poor daytime hour contributes 25% of the daily score.
 * Stars: 85+=5, 70+=4, 53+=3, 35+=2, otherwise 1. Thunder caps at 2.
 * Best window: three adjacent daylight hours, weather score + up to 3 points
 * for low light near sunrise/sunset. Windows containing thunder, wind >=40 km/h
 * or gusts >=60 km/h are excluded. Tides, swell and fish activity are not modeled.
 */
export function rateConditions(
  day: ForecastDay,
  location: Location,
): ConditionsRating {
  const daylight = day.hours.filter((hour) => hour.isDay)
  if (!daylight.length) {
    return {
      stars: 1,
      label: 'Poor',
      summary:
        'No daylight forecast is available. A weather-only rating cannot identify a fishing window.',
      factors: [{ label: 'Daylight', value: 'Unavailable', tone: 'neutral' }],
      bestWindow: 'No daylight window',
    }
  }
  for (const hour of daylight) {
    timestamp(hour.time, 'hourly time')
    numeric(hour.temperature, 'hourly temperature')
    numeric(hour.windKmh, 'hourly wind', 0, 500)
    numeric(hour.gustKmh, 'hourly gusts', 0, 500)
    numeric(hour.rainProbability, 'hourly rain probability', 0, 100)
    code(hour.weatherCode)
  }
  const scores = daylight.map((hour) => hourScore(hour, location))
  const score = average(scores) * 0.75 + Math.min(...scores) * 0.25
  let stars =
    score >= 85 ? 5 : score >= 70 ? 4 : score >= 53 ? 3 : score >= 35 ? 2 : 1
  if (daylight.some((hour) => hour.weatherCode >= 95))
    stars = Math.min(stars, 2)
  const maxGust = Math.max(...daylight.map((hour) => hour.gustKmh))
  const maxWind = Math.max(...daylight.map((hour) => hour.windKmh))
  // Strong wind can be unsafe even when the rest of the day is pleasant.
  if (maxWind >= 40 || maxGust >= 60) stars = Math.min(stars, 2)
  if (maxWind >= 60 || maxGust >= 80) stars = 1
  let bestWindow = 'No daylight window'
  let hasDaylightWindow = false
  let bestScore = -Infinity
  for (let index = 0; index <= daylight.length - 3; index++) {
    const window = daylight.slice(index, index + 3)
    const start = Date.parse(`${window[0]!.time}Z`)
    if (
      window.some(
        (hour, offset) =>
          Date.parse(`${hour.time}Z`) !== start + offset * 3_600_000,
      )
    )
      continue
    // is_day describes the sample instant, not the entire following hour.
    if (
      start < Date.parse(`${day.sunrise}Z`) ||
      start + 3 * 3_600_000 > Date.parse(`${day.sunset}Z`)
    )
      continue
    hasDaylightWindow = true
    if (
      window.some(
        (hour) =>
          hour.weatherCode >= 95 || hour.windKmh >= 40 || hour.gustKmh >= 60,
      )
    )
      continue
    const lowLight = average(
      window.map((hour) => {
        const minutes = clockMinutes(hour.time)
        const distance = Math.min(
          Math.abs(minutes - clockMinutes(day.sunrise)),
          Math.abs(minutes - clockMinutes(day.sunset)),
        )
        return Math.max(0, 3 * (1 - distance / 180))
      }),
    )
    const windowScore =
      average(window.map((hour) => hourScore(hour, location))) + lowLight
    if (windowScore > bestScore) {
      bestScore = windowScore
      bestWindow = `${window[0]!.time.slice(11, 16)}–${clock(clockMinutes(window[2]!.time) + 60)}`
    }
  }
  if (hasDaylightWindow && bestScore === -Infinity)
    bestWindow = 'No suitable weather window'
  const wind = average(daylight.map((hour) => hour.windKmh))
  const rain = Math.max(...daylight.map((hour) => hour.rainProbability))
  const temperature = average(daylight.map((hour) => hour.temperature))
  const label = ['Poor', 'Challenging', 'Fair', 'Good', 'Excellent'][stars - 1]!
  const main =
    stars >= 4
      ? 'Lighter wind and comfortable daylight conditions.'
      : stars === 3
        ? 'Mixed daylight conditions; choose the calmer hours.'
        : 'Wind, rain or other difficult conditions reduce suitability.'
  return {
    stars,
    label,
    summary: `${main} Weather-only estimate; tides, swell and fish activity are not included.`,
    factors: [
      {
        label: 'Wind',
        value: `${Math.round(wind)} km/h daytime avg`,
        tone: wind <= 15 ? 'good' : wind <= 25 ? 'fair' : 'poor',
      },
      {
        label: 'Gusts',
        value: `Up to ${Math.round(maxGust)} km/h`,
        tone: maxGust <= 25 ? 'good' : maxGust <= 40 ? 'fair' : 'poor',
      },
      {
        label: 'Rain chance',
        value: `${Math.round(rain)}% daytime peak`,
        tone: rain <= 20 ? 'good' : rain <= 50 ? 'fair' : 'poor',
      },
      {
        label: 'Temperature',
        value: `${Math.round(day.minTemp)}–${Math.round(day.maxTemp)}°C`,
        tone:
          temperature >= 12 && temperature <= 26
            ? 'good'
            : temperature >= 8 && temperature <= 32
              ? 'fair'
              : 'poor',
      },
      {
        label: 'Daylight',
        value: `${day.sunrise.slice(11, 16)}–${day.sunset.slice(11, 16)}`,
        tone: 'neutral',
      },
    ],
    bestWindow,
  }
}
