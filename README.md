# HungryHook — Adelaide fishing outlook

A responsive fishing-planning web app built with **Bun**, **React / TypeScript**, **TanStack Router**, **TanStack Query**, **Tailwind CSS 4**, and local **shadcn/ui Button and Badge components** (Radix Slot / CVA; configured via `components.json`).

## Run locally

```sh
bun install
bun run dev
```

Open the URL Vite prints (normally http://127.0.0.1:5173).

```sh
bun run test       # Bun unit tests
bun run build      # TypeScript checks + production assets in dist/
bun run preview    # Preview production assets
bun run test:e2e   # Desktop + mobile browser tests; requires Google Chrome
```

Playwright uses locally installed Chrome. Set `PLAYWRIGHT_CHROME_PATH` to another Chrome/Chromium executable if necessary. Browser tests intercept weather requests with deterministic fixtures; fixtures are **never used in the running application**.

## Included

- Eight locations: West Lakes, Outer Harbor, Rapid Bay, Onkaparinga River, Port Noarlunga, Grange Jetty, Henley Beach Jetty and West Beach.
- Live 14-day [Open-Meteo](https://open-meteo.com/) hourly and daily forecasts, fetched independently for each location, with 15-minute caching and manual refresh.
- Whole-number 1–5-star **weather-suitability** ratings, transparent condition factors and a suggested contiguous three-hour daylight window.
- Date selection, species filtering, sorting, shareable URL state, schematic coast map, detailed spot guides and daylight wind charts.
- Adelaide-local date/time handling, responsive layout, keyboard-operable dialogs, loading states, explicit missing-data errors and retry.
- Locally drawn coastal SVG artwork; no external image or font dependencies.

## Rating method

Read the [core logic documentation](/Users/zhangsu/workspace/Fishing/docs/core-logic.md) for exact formulas, worked examples, safety overrides, window selection, data handling and current limitations.

Hourly weather scores begin at 100 and subtract penalties for wind, gusts, rain probability, uncomfortable air temperature and severe weather codes. Coastal sites receive a larger wind penalty than lakes or estuaries. The day score is 75% mean daylight score plus 25% worst daylight score; thresholds are 85/70/53/35 for 5/4/3/2 stars. Daylight thunder caps the rating at two stars; strong wind and dangerous gusts impose additional caps. See the documented implementation in `src/lib/fishing.ts`.

The suggested window maximises mean hourly weather score over three consecutive daylight hours, with a small low-light preference. Windows end before sunset. Card temperature is the daily min/max; wind and rain metrics are daily maximum wind speed and peak rain probability. Detail factors separately label daylight averages/peaks.

**Not a catch prediction or a marine safety assessment.** There is no connected tide, swell, water-temperature, water-quality or fish-stock feed. Species filters show general local possibilities, not species-specific rating models or current catches. The map is schematic and not for navigation. Users must check current SA fishing rules, sanctuary zones, access restrictions, marine warnings and local conditions. Forecasts further ahead are less certain.

No API key or server is required for the non-commercial Open-Meteo endpoint. Internet access and provider availability are required for ratings. For commercial deployment, review the provider’s current terms, attribution, rate limits and paid service requirements. No fabricated fallback weather or hard-coded stars are shown when forecasts fail.

## Structure

- `src/App.tsx` — dashboard, map and accessible detail/method dialogs.
- `src/main.tsx` — TanStack Router / Query setup.
- `src/lib/fishing.ts` — location directory, validated weather fetching and scoring.
- `src/components/ui/` — shadcn-style local UI source.
- `src/styles.css` — Tailwind theme and responsive visual design.
- `src/lib/fishing.test.ts` — scoring, safety caps and parsing tests.
- `e2e/dashboard.spec.ts` — desktop/mobile interaction and failure-state checks.
