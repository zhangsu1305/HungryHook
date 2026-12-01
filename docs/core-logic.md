# HungryHook: how the core logic works

**Implementation reviewed:** 1 December 2026  
**Scope:** the current weather-based fishing outlook, not a proposed future model.

## 1. What the stars actually mean

HungryHook answers:

> “How suitable does the forecast daylight weather look for a fishing outing at this location?”

It does **not** estimate the probability of catching a fish, predict a species’ bite activity, determine whether fishing is legal, or certify that a boat launch, jetty or rock platform is safe.

The rating is a **deterministic, hand-authored heuristic**. Its coefficients and thresholds were chosen as understandable planning rules: penalise wind, gusts, rain, uncomfortable air temperatures and severe weather; treat exposed coastlines more conservatively; and prevent one hazardous period from being hidden by an otherwise pleasant day. They were **not fitted to Adelaide catch records, scientifically calibrated, or validated as marine safety limits**. The same inputs always produce the same result.

A five-star rating is therefore neither a catch guarantee nor a measured percentage of success.

## 2. End-to-end flow

```text
Eight configured locations
        ↓
One Open-Meteo forecast request per location
        ↓
Validate and normalise hourly/daily forecast arrays
        ↓
Find the day matching the selected Adelaide calendar date
        ↓
Keep daylight hours for scoring
        ↓
Calculate hourly weather scores
        ↓
Aggregate to a daily score → map to 1–5 stars → apply hazard caps
        ↓
Separately rank eligible three-hour daylight windows
        ↓
Display stars, explanation factors, suggested window and spot information
```

The source of truth for fetching, scoring and location metadata is [the fishing module](/Users/zhangsu/workspace/Fishing/src/lib/fishing.ts). [The dashboard](/Users/zhangsu/workspace/Fishing/src/App.tsx) selects the date, invokes the rating function, filters locations and renders results.

## 3. Location configuration and exposure

Each location has a coordinate, a broad environment type, a static species list and access notes. Forecasts use these coordinates—not an exact casting position or a shoreline-resolution model.

| Location           | Latitude | Longitude | Type    | Wind/gust exposure multiplier |
| ------------------ | -------: | --------: | ------- | ----------------------------: |
| West Lakes         |  -34.877 |   138.489 | Lake    |                          0.90 |
| Outer Harbor       |  -34.776 |   138.485 | Coast   |                          1.15 |
| Rapid Bay          |  -35.522 |   138.189 | Coast   |                          1.15 |
| Onkaparinga River  |  -35.170 |   138.483 | Estuary |                          1.00 |
| Port Noarlunga     |  -35.149 |   138.464 | Coast   |                          1.15 |
| Grange Jetty       | -34.9029 |   138.487 | Coast   |                          1.15 |
| Henley Beach Jetty | -34.9203 |   138.490 | Coast   |                          1.15 |
| West Beach         |  -34.946 |   138.501 | Coast   |                          1.15 |

The multiplier applies **only to wind and gust penalties**. For otherwise identical weather, a coastal location gets larger penalties than a lake. It does not change the underlying forecast values or the fixed hazard thresholds.

This is coarse local context: actual shelter depends on wind direction, shoreline orientation, terrain and the precise fishing position. None of those are currently modelled. Two coastal locations with identical hourly forecasts receive identical ratings.

## 4. Forecast inputs, validation and caching

### Data request

The browser requests `https://api.open-meteo.com/v1/forecast` with:

- The location’s latitude/longitude.
- `forecast_days=14`.
- `timezone=Australia/Adelaide`.
- Explicit Celsius temperature and km/h wind units.
- A 15-second timeout **per request attempt**.

| Frequency | Open-Meteo fields                               | Use                                                 |
| --------- | ----------------------------------------------- | --------------------------------------------------- |
| Hourly    | `temperature_2m`                                | Air-temperature comfort penalty                     |
| Hourly    | `wind_speed_10m`, `wind_gusts_10m`              | Wind/gust penalties and hazard checks               |
| Hourly    | `precipitation_probability`                     | Rain-probability penalty                            |
| Hourly    | `weather_code`                                  | Severe-weather penalties and thunder checks         |
| Hourly    | `is_day`                                        | Daylight-only scoring                               |
| Daily     | `temperature_2m_min`, `temperature_2m_max`      | Displayed temperature range                         |
| Daily     | `wind_speed_10m_max`, `wind_gusts_10m_max`      | Normalised daily maxima; card uses maximum wind     |
| Daily     | `precipitation_probability_max`, `weather_code` | Card rain metric and daily weather description      |
| Daily     | `sunrise`, `sunset`                             | Window boundaries, low-light preference and display |

Air temperature is **not water temperature**. Rain probability is **not rainfall amount**. Daily summary values do not directly determine the stars: the scoring function uses the hourly daylight forecast.

### Validation and missing data

The parser rejects non-success HTTP responses, provider errors, missing objects or arrays, mismatched array lengths, invalid/non-finite numbers, invalid daylight indicators, unknown weather codes, out-of-order timestamps/dates, inconsistent sunrise/sunset dates, missing hours for a returned day, and minimum temperatures greater than maximum temperatures.

Accepted numeric ranges include temperatures from −100 to 100°C, wind/gusts from 0 to 500 km/h, and rain probability from 0 to 100%. These are input-sanity bounds, not recommended fishing conditions.

An invalid value causes that location’s **entire forecast request** to fail; the parser does not silently fill gaps or replace null temperatures with zero. Other locations can still succeed independently. It checks that each returned day has hours, but does **not** require exactly 24 hours or a complete set of 14 returned days. Window selection separately rejects gaps between samples.

### Query behaviour

[The TanStack Query configuration](/Users/zhangsu/workspace/Fishing/src/main.tsx#L39-L47) uses:

- Query key `['forecast', location.id]`: all forecast dates for one spot share one query.
- A 15-minute freshness window (`staleTime`).
- One retry after an unsuccessful attempt.
- No automatic refetch merely because the browser window regains focus.
- Manual refresh of all eight locations from the dashboard.

**Fifteen-minute freshness is not a fifteen-minute polling interval.** The app does not continuously refresh on a timer. Selecting another date normally uses the already-fetched forecast, rather than making another request.

With no successful forecast, the UI shows an unavailable/loading state rather than invented stars. If a refresh fails after an earlier success, TanStack Query can retain the old data and the UI can keep displaying it. The header’s “weather checked” timestamp is the **latest successful fetch among the eight locations**, not proof that every location is equally fresh or that the weather model was issued at that instant.

## 5. Hourly scoring formula

Only hours with `isDay === true` are included in the daily rating. Nighttime storms therefore do not reduce this **daylight** rating.

For each daylight hour, define:

```text
w = wind speed in km/h
 g = gust speed in km/h
 r = rain probability as a percentage, 0–100 (not 0–1)
 t = air temperature in °C
 e = location exposure multiplier
 c = WMO weather code
```

The implemented formula is:

```text
windPenalty        = max(0, w − 8) × 1.3 × e
 gustPenalty        = max(0, g − 18) × 0.8 × e
 rainPenalty        = r × 0.32
 temperaturePenalty = max(0, 12 − t, t − 26) × 2

hazardPenalty = 45  if c ≥ 95                         (thunderstorm codes)
                18  if c is one of 65, 67, 75, 82, 86
                 0  otherwise

hourScore = clamp(
  100 − windPenalty − gustPenalty − rainPenalty
      − temperaturePenalty − hazardPenalty,
  0,
  100
)
```

The extra 18-point codes correspond to heavy rain, heavy freezing rain, heavy snow, violent rain showers and heavy snow showers. They are weather-code penalties, not a separate rainfall-amount calculation.

### Interpretation of the coefficients

| Rule                                    | Intended behaviour                                       |
| --------------------------------------- | -------------------------------------------------------- |
| No wind penalty up to 8 km/h            | Give light wind a comfortable baseline                   |
| No gust penalty up to 18 km/h           | Penalise stronger gusts separately from sustained wind   |
| Rain probability × 0.32                 | A 50% probability subtracts 16 points; 100% subtracts 32 |
| No temperature penalty from 12–26°C     | Treat this as a broad human-comfort band                 |
| Two points per degree outside that band | E.g. 30°C subtracts 8 points                             |
| Additional severe-weather penalty       | Reduce suitability beyond ordinary comfort factors       |

These are **design choices**, not evidence that bream, salmon or squid prefer 12–26°C air temperature. Wind and gust penalties overlap deliberately; rain probability and severe-weather code can also both penalise the same hour.

## 6. From hourly scores to daily stars

First aggregate the daylight scores:

```text
dailyScore = 0.75 × mean(daylight hour scores)
           + 0.25 × minimum(daylight hour scores)
```

This balances the overall day against its worst daylight period. For example, a mean of 80 and a worst hour of 40 produces `0.75 × 80 + 0.25 × 40 = 70`.

The worst hour is also part of the mean, so its effective influence is slightly more than 25%: with `N` daylight hours, its weight is `0.25 + 0.75/N`.

| Daily score before hazard caps | Stars | Label       |
| ------------------------------ | ----- | ----------- |
| 85–100                         | ★★★★★ | Excellent   |
| 70 to less than 85             | ★★★★  | Good        |
| 53 to less than 70             | ★★★   | Fair        |
| 35 to less than 53             | ★★    | Challenging |
| Less than 35                   | ★     | Poor        |

Scores are compared **without rounding**. Display rounding does not change the result.

### Hazard overrides

After converting the daily score to stars, apply these checks to **any daylight hour**:

1. Thunderstorm code `>= 95`: cap at **2 stars**.
2. Wind `>= 40 km/h` **or** gusts `>= 60 km/h`: cap at **2 stars**.
3. Wind `>= 60 km/h` **or** gusts `>= 80 km/h`: force **1 star**.

The rules can only reduce stars. These are conservative application rules, not official safety criteria. Even lower wind can be dangerous at a particular site.

If there are **no daylight hours at all**, the function returns 1 star, label “Poor”, a daylight-unavailable factor and “No daylight window”. This is a fallback for insufficient daylight information—not a measured assessment that the actual weather is poor. Normal forecast request failures instead produce the unavailable UI described above.

### Worked comparison: same weather, different exposure

Assume every daylight hour has 18 km/h wind, 30 km/h gusts, 20% rain probability, 22°C air temperature and no severe weather code.

| Calculation                              |       West Lakes (`e = 0.90`) |      Coastal spot (`e = 1.15`) |
| ---------------------------------------- | ----------------------------: | -----------------------------: |
| Wind penalty                             | `(18−8) × 1.3 × 0.90 = 11.70` |  `(18−8) × 1.3 × 1.15 = 14.95` |
| Gust penalty                             | `(30−18) × 0.8 × 0.90 = 8.64` | `(30−18) × 0.8 × 1.15 = 11.04` |
| Rain penalty                             |            `20 × 0.32 = 6.40` |                         `6.40` |
| Temperature / hazard penalties           |                       `0 / 0` |                        `0 / 0` |
| Hour score                               |                     **73.26** |                      **67.61** |
| Daily score, if all daylight hours match |                     **73.26** |                      **67.61** |
| Final rating                             |            **4 stars / Good** |             **3 stars / Fair** |

No hazard cap applies. This illustrates the multiplier; it is not an actual forecast for a particular date.

## 7. How the suggested fishing window is chosen

The window is calculated **separately from the daily stars**. A two-star day can still contain a usable three-hour period, while its daily rating remains low because of hazards elsewhere in the day.

For each consecutive group of three daylight samples:

1. Require exactly one hour between adjacent timestamps. Never join observations across gaps or nighttime.
2. Require the start to be at/after sunrise and the **entire three-hour duration** to end at/before sunset.
3. Reject the group if **any** sample has thunder (`weatherCode >= 95`), wind `>= 40 km/h`, or gusts `>= 60 km/h`.
4. Calculate its mean hourly score plus a small low-light bonus.
5. Keep the candidate with the highest result.

The bonus for one sample is:

```text
distanceMinutes = min(
  abs(sample clock time − sunrise clock time),
  abs(sample clock time − sunset clock time)
)

sampleLowLightBonus = max(0, 3 × (1 − distanceMinutes / 180))
windowScore = mean(the three hour scores)
            + mean(the three sampleLowLightBonuses)
```

Thus a sample exactly at sunrise/sunset can receive 3 bonus points; a sample at least three hours from either receives none. This is a small preference for low light—not a species-specific feeding model—and it **does not affect daily stars**. The window score can exceed 100 because the bonus is added after hourly scoring.

A group sampled at 06:00, 07:00 and 08:00 is displayed as **06:00–09:00**. Equal window scores retain the first encountered candidate, normally the earlier one.

Return values:

- An eligible winning window: `HH:mm–HH:mm` in Adelaide local time.
- Daylight three-hour candidates exist but all fail hazard checks: **“No suitable weather window”**.
- No complete contiguous daylight candidate exists: **“No daylight window”**.

**Current limitation:** selection considers the whole selected day, not just hours remaining after “now”. Today’s suggested window can already have passed. The thresholds also do not exclude every possible hazard: a low-scoring window without the specific thunder/wind/gust exclusions may still be selected. Always read it together with the daily rating and local warnings.

## 8. Why detail colours and card metrics may look different

The detail factors are explanations, not five equally weighted inputs or a second star calculation.

| Factor      | Value shown                   | Good                  | Fair                                 | Poor                         |
| ----------- | ----------------------------- | --------------------- | ------------------------------------ | ---------------------------- |
| Wind        | Mean daylight wind            | `<= 15 km/h`          | `> 15 and <= 25`                     | `> 25`                       |
| Gusts       | Maximum daylight gust         | `<= 25 km/h`          | `> 25 and <= 40`                     | `> 40`                       |
| Rain chance | Maximum daylight probability  | `<= 20%`              | `> 20 and <= 50%`                    | `> 50%`                      |
| Temperature | Daily min–max air temperature | Daylight mean 12–26°C | Outside good band, but within 8–32°C | Daylight mean outside 8–32°C |
| Daylight    | Sunrise–sunset                | Neutral               | Neutral                              | Neutral                      |

In contrast, each card shows the **daily min/max temperature**, **daily maximum wind** and **daily peak rain probability**, which may include nighttime. Consequently, a large card wind value can coexist with good daylight stars if the strongest wind is forecast overnight. Temperature colour uses the daylight mean even though its text shows daily extremes.

Summary sentences are generated from the final star category; they are not a full diagnostic attribution of which penalty caused the result.

## 9. Dates, filters and ordering

[The date utilities](/Users/zhangsu/workspace/Fishing/src/lib/dates.ts) use `Australia/Adelaide` for “today” and derive ACDT/ACST from the selected date. Calendar arithmetic uses a UTC-noon surrogate to avoid the viewer’s own time zone shifting the chosen calendar day. Impossible search dates are rejected by the router, and the dashboard falls back to Adelaide’s current date.

The scoring code receives local timestamp strings from Open-Meteo. It appends `Z` during adjacency/boundary arithmetic to compare their wall-clock components consistently; this is **not** a conversion of those timestamps into real UTC instants. It should not be reused as a general event-time conversion utility, especially around daylight-saving transitions.

Other dashboard rules:

- The date picker covers today through day 13; the quick strip displays the first seven days.
- A valid URL date outside the returned forecast produces an out-of-range state, not a fabricated forecast.
- Date, species, selected spot and list/map view are stored in URL search parameters.
- Sort choice is local component state; it is not persisted in the URL.
- The species filter checks the static species list. It **does not recalculate** weather stars or model species-specific biology.
- Recommended sorting uses final integer stars descending; missing ratings sort as zero. Ties retain the original location-directory order, not an undisplayed fine-grained score.
- The “good weather conditions” count includes all eight locations with at least four stars, even when a species filter is active.
- The coast map is a hand-positioned schematic, not a geographic navigation or access map.

## 10. What is deliberately not in the model

| Missing input                                          | Consequence                                                                         |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Tide heights, times and tidal current                  | No tide-window or moving-water assessment; West Lakes water control is not modelled |
| Swell/wave height and period                           | Cannot assess surf, breakwater wash-over or boating conditions                      |
| Wind direction and local shoreline shelter             | Broad exposure classes cannot identify the sheltered side of a bay                  |
| Water temperature, oxygen, salinity or clarity         | Cannot infer species comfort or estuary water quality                               |
| Algal blooms, pollution and consumption alerts         | Must be checked separately                                                          |
| Fish population, catches, baitfish or fishing pressure | No catch-rate prediction                                                            |
| Species-specific season, spawning and feeding models   | Species selection is a directory filter only                                        |
| Live closures, sanctuary boundaries and access status  | Access notes are static prompts to verify rules, not legal permission               |
| Forecast uncertainty / lead-time adjustment            | Day 14 can display the same stars as day 1 without a confidence discount            |
| Fishing method and personal risk tolerance             | No separate land-based, kayak, boating or rock-fishing model                        |

Cloud cover, moon phase and barometric pressure are also not independently scored. Ordinary weather descriptions do not grant a cloud-cover “bite bonus”.

## 11. Tests and what they establish

[The scoring and parser tests](/Users/zhangsu/workspace/Fishing/src/lib/fishing.test.ts) cover calm and adverse weather, exposure differences, ignoring nighttime storms, hazard caps, exclusion of hazardous windows, preserving calm sub-windows, sample gaps, sunset boundaries, invalid inputs, query parameters, timeout wiring, provider failures and missing/null data.

[The date tests](/Users/zhangsu/workspace/Fishing/src/lib/dates.test.ts) cover impossible dates, leap days, date arithmetic and Adelaide standard/daylight-saving labels. [The browser tests](/Users/zhangsu/workspace/Fishing/e2e/dashboard.spec.ts) exercise desktop/mobile cards, filtering, URL persistence, date changes, details, map view, method explanation, invalid-date recovery and network-error retry. Browser tests use intercepted deterministic weather fixtures; the application itself does not use those fixtures.

Run:

```sh
bun run test
bun run test:e2e
bun run build
```

Passing tests demonstrate that the programmed rules behave as intended. They do **not** demonstrate that the chosen weights predict fishing success or that a highly rated outing is safe.

## 12. How to evolve the logic responsibly

These are future improvements, **not implemented features**:

1. Add tide/current and marine-wave feeds with explicit station coverage, timestamps and unavailable-data states.
2. Separate **weather comfort**, **marine hazards**, **legal/access status** and **species opportunity**, rather than collapsing everything into one apparently precise score.
3. Add wind-direction-aware exposure for specific public fishing positions and selected fishing methods.
4. Exclude elapsed windows for today and expose per-location forecast freshness and failed-refresh warnings.
5. Show forecast confidence/lead time and validate DST-transition behaviour explicitly.
6. Collect ethically sourced catch/effort observations and evaluate any biological model against a baseline before claiming predictive value.
7. Version the scoring coefficients and test threshold boundaries whenever rules change.

Until those data and validations exist, the honest product description is **“a transparent daylight-weather planning aid for eight Adelaide fishing areas.”**
