import { useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import {
  Anchor,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CloudRain,
  Compass,
  ExternalLink,
  Fish,
  Info,
  LayoutGrid,
  LoaderCircle,
  Map,
  MapPin,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  Waves,
  Wind,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  LOCATIONS,
  fetchForecast,
  rateConditions,
  weatherLabel,
  type ForecastDay,
  type Location,
} from '@/lib/fishing'
import { cn } from '@/lib/utils'

import {
  localDate,
  addDays,
  formatDate,
  adelaideTimeZoneLabel,
} from '@/lib/dates'
function clock(value: string) {
  return value.split('T')[1]?.slice(0, 5) ?? '—'
}
function Stars({ value, small = false }: { value: number; small?: boolean }) {
  return (
    <span
      className={cn('stars', small && 'stars-small')}
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden="true"
          className={n <= value ? 'filled' : ''}
        />
      ))}
    </span>
  )
}
function Scene({
  variant = 0,
  hero = false,
}: {
  variant?: number
  hero?: boolean
}) {
  return (
    <svg
      className={cn('coast-scene', hero && 'hero-scene')}
      viewBox="0 0 600 260"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sea-${variant}`} x2="1" y2="1">
          <stop
            stopColor={
              ['#a3bcb2', '#789d9b', '#80a7a9', '#95b5a2', '#77a6a7'][
                variant % 5
              ]
            }
          />
          <stop offset="1" stopColor="#245b59" />
        </linearGradient>
        <pattern
          id={`lines-${variant}`}
          width="28"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 12q7-4 14 0t14 0"
            fill="none"
            stroke="#fff"
            strokeOpacity=".12"
          />
        </pattern>
      </defs>
      <rect width="600" height="260" fill={`url(#sea-${variant})`} />
      <rect width="600" height="260" fill={`url(#lines-${variant})`} />
      <path
        d={
          variant % 2
            ? 'M360-20Q410 40 350 91T390 182T460 280H650V-20Z'
            : 'M-20-20H240Q210 35 270 76T230 150T310 280H-20Z'
        }
        fill="#e5d7b5"
      />
      <path
        d={
          variant % 2
            ? 'M383-20Q434 40 374 91T414 182T484 280H650V-20Z'
            : 'M-20-20H215Q185 35 245 76T205 150T285 280H-20Z'
        }
        fill="#7c8b66"
      />
      <path
        d={
          variant % 2
            ? 'M410-20Q460 40 400 91T440 182T510 280'
            : 'M188-20Q158 35 218 76T178 150T258 280'
        }
        stroke="#cbd1ac"
        strokeWidth="2"
        fill="none"
        opacity=".7"
      />
      <path
        d={
          variant % 2
            ? 'M336-20Q386 40 326 91T366 182T436 280'
            : 'M264-20Q234 35 294 76T254 150T334 280'
        }
        stroke="#e4efdd"
        strokeWidth="2"
        fill="none"
        opacity=".5"
      />
      <path
        d={
          variant % 2
            ? 'M310-20Q360 40 300 91T340 182T410 280'
            : 'M290-20Q260 35 320 76T280 150T360 280'
        }
        stroke="#e4efdd"
        fill="none"
        opacity=".2"
      />
      <g fill="#d4d7b6" opacity=".45">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <circle
            key={n}
            cx={variant % 2 ? 470 + n * 17 : 45 + n * 17}
            cy={35 + ((n * 39) % 190)}
            r={12 + (n % 3) * 4}
          />
        ))}
      </g>
      <g
        transform={
          hero
            ? 'translate(400 130) rotate(-25)'
            : 'translate(400 105) rotate(-25)'
        }
      >
        <ellipse cy="10" rx="7" ry="28" fill="#0c3939" opacity=".25" />
        <path d="M0-27Q12 0 0 27Q-12 0 0-27" fill="#fbf5e5" />
        <path d="M0-12V14" stroke="#9d7352" strokeWidth="2" />
      </g>
    </svg>
  )
}

export function App() {
  const search = useSearch({ from: '/' })
  const navigate = useNavigate({ from: '/' })
  const today = localDate()
  const date = search.date ?? today
  const [sort, setSort] = useState('recommended')
  const [methodOpen, setMethodOpen] = useState(false)
  const [mobileFilters, setMobileFilters] = useState(false)
  const forecasts = useQueries({
    queries: LOCATIONS.map((location) => ({
      queryKey: ['forecast', location.id],
      queryFn: () => fetchForecast(location),
    })),
  })
  const update = (values: Partial<typeof search>) => {
    void navigate({ search: (prev) => ({ ...prev, ...values }) })
  }
  const entries = LOCATIONS.map((location, index) => {
    const query = forecasts[index]
    const day = query.data?.find((d) => d.date === date)
    return {
      location,
      query,
      day,
      rating: day ? rateConditions(day, location) : undefined,
    }
  })
  const speciesOptions = Array.from(
    new Set(LOCATIONS.flatMap((l) => l.species)),
  ).sort()
  const filtered = entries
    .filter(
      (e) => !search.species || e.location.species.includes(search.species),
    )
    .sort((a, b) =>
      sort === 'name'
        ? a.location.name.localeCompare(b.location.name)
        : (b.rating?.stars ?? 0) - (a.rating?.stars ?? 0),
    )
  const selected = entries.find((e) => e.location.id === search.spot)
  const good = entries.filter((e) => (e.rating?.stars ?? 0) >= 4).length
  const loaded = entries.filter((e) => e.day).length
  const fetching = forecasts.some((q) => q.isFetching)
  const updatedAt = Math.max(...forecasts.map((q) => q.dataUpdatedAt))
  const dates = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  const refresh = () => {
    forecasts.forEach((q) => {
      void q.refetch()
    })
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <a href="/" className="brand" aria-label="HungryHook home">
            <span className="brand-icon">
              <Fish size={24} />
            </span>
            <span>
              HungryHook<span className="brand-dot">.</span>
            </span>
          </a>
          <nav aria-label="Main navigation">
            <a href="#spots" className="nav-active">
              Find a spot
            </a>
            <button onClick={() => setMethodOpen(true)}>
              How ratings work <ArrowUpRight size={13} />
            </button>
          </nav>
          <div className="region">
            <span className="live-dot" />
            <span>Adelaide, South Australia</span>
            <Compass size={15} />
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="tiny-line" /> LESS GUESSWORK. MORE TIME ON THE
              WATER.
            </div>
            <h1>
              A good day starts
              <br />
              with a <em>better spot.</em>
            </h1>
            <p>
              Your next fishing window, a little clearer. Explore local spots
              <br className="desktop-break" /> and find the conditions worth
              getting up for.
            </p>
            <div className="hero-meta">
              <span>
                <MapPin size={15} /> {LOCATIONS.length} Adelaide favourites
              </span>
              <span>
                <Clock3 size={15} /> Local time, always
              </span>
            </div>
          </div>
          <div className="hero-art">
            <Scene hero variant={1} />
            <div className="hero-coordinate">35°S &nbsp; / &nbsp; 138°E</div>
            <div className="hero-compass">
              N<span>↑</span>
            </div>
            <div className="hero-float">
              <span className="hero-float-icon">
                <Waves size={21} />
              </span>
              <div>
                <strong>A little local knowledge.</strong>
                <span>A better plan for the water.</span>
              </div>
            </div>
            <div className="art-label">
              THE FLEURIEU & BEYOND <span>↗</span>
            </div>
          </div>
        </section>

        <section className="explore" id="spots">
          <div className="section-heading">
            <div>
              <div className="eyebrow">THE LOCAL OUTLOOK</div>
              <h2>Where will you cast?</h2>
            </div>
            <div className="updated">
              {fetching ? (
                <LoaderCircle className="animate-spin" size={13} />
              ) : (
                <span className="live-dot" />
              )}
              {fetching
                ? 'Checking conditions…'
                : updatedAt
                  ? `Weather checked ${new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Adelaide', hour: 'numeric', minute: '2-digit' }).format(updatedAt)}`
                  : 'Waiting for weather'}
              <button
                onClick={refresh}
                disabled={fetching}
                aria-label="Refresh forecasts"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          <div className="toolbar">
            <div className="date-control">
              <CalendarDays size={18} />
              <label className="sr-only" htmlFor="fishing-date">
                Fishing date
              </label>
              <input
                id="fishing-date"
                type="date"
                value={date}
                min={today}
                max={addDays(today, 13)}
                onChange={(e) =>
                  e.target.value && update({ date: e.target.value })
                }
              />
              <span className="timezone">{adelaideTimeZoneLabel(date)}</span>
            </div>
            <div className="toolbar-divider" />
            <label className="species-control">
              <Fish size={17} />
              <span className="sr-only">Filter by species</span>
              <select
                value={search.species ?? ''}
                onChange={(e) =>
                  update({ species: e.target.value || undefined })
                }
              >
                <option value="">All species</option>
                {speciesOptions.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <Button
              variant="ghost"
              className="mobile-filter-button"
              onClick={() => setMobileFilters(!mobileFilters)}
            >
              <SlidersHorizontal />
              Sort
            </Button>
            <div className={cn('sort-control', mobileFilters && 'sort-open')}>
              <label htmlFor="sort">Sort by</label>
              <select
                id="sort"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="recommended">Best conditions</option>
                <option value="name">Spot name</option>
              </select>
            </div>
            <div className="view-switch" aria-label="View mode">
              <Button
                variant="ghost"
                size="icon"
                className={search.view !== 'map' ? 'active' : ''}
                aria-label="Card view"
                aria-pressed={search.view !== 'map'}
                onClick={() => update({ view: 'list' })}
              >
                <LayoutGrid />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className={search.view === 'map' ? 'active' : ''}
                aria-label="Map view"
                aria-pressed={search.view === 'map'}
                onClick={() => update({ view: 'map' })}
              >
                <Map />
              </Button>
            </div>
          </div>

          <div className="date-strip">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous day"
              disabled={date <= today}
              onClick={() => update({ date: addDays(date, -1) })}
            >
              <ChevronLeft />
            </Button>
            <div className="date-options">
              {dates.map((d, i) => (
                <button
                  key={d}
                  onClick={() => update({ date: d })}
                  className={date === d ? 'selected' : ''}
                >
                  <span>
                    {i === 0
                      ? 'Today'
                      : i === 1
                        ? 'Tomorrow'
                        : formatDate(d, { weekday: 'short' })}
                  </span>
                  <strong>
                    {formatDate(d, { day: 'numeric', month: 'short' })}
                  </strong>
                  {date === d && <span className="date-dot" />}
                </button>
              ))}
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next day"
              disabled={date >= addDays(today, 13)}
              onClick={() => update({ date: addDays(date, 1) })}
            >
              <ChevronRight />
            </Button>
          </div>

          <div className="results-heading">
            <p>
              <strong>{filtered.length} spots</strong> to explore <span>·</span>{' '}
              {formatDate(date, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
            {loaded > 0 && (
              <span className="good-count">
                <span className="live-dot" />
                {good
                  ? `${good} with good weather conditions`
                  : 'Find your most sheltered option'}
              </span>
            )}
          </div>
          {search.view === 'map' && (
            <SpotMap
              entries={filtered}
              onSelect={(id) => update({ spot: id })}
            />
          )}
          <div
            className={cn('spot-grid', search.view === 'map' && 'map-cards')}
          >
            {filtered.map(({ location, query, day, rating }) => (
              <article className="spot-card" key={location.id}>
                <button
                  className="card-image"
                  onClick={() => update({ spot: location.id })}
                  aria-label={`View ${location.name} details`}
                >
                  <Scene variant={LOCATIONS.indexOf(location)} />
                  <Badge className="location-type">
                    {location.kind === 'lake'
                      ? 'LAKE'
                      : location.kind === 'estuary'
                        ? 'ESTUARY'
                        : 'COASTAL'}
                  </Badge>
                  <span className="image-arrow">
                    <ArrowUpRight size={18} />
                  </span>
                  <span className="scene-caption">ILLUSTRATED COASTLINE</span>
                </button>
                <div className="card-body">
                  <div className="spot-title">
                    <div>
                      <h3>
                        <button onClick={() => update({ spot: location.id })}>
                          {location.name}
                        </button>
                      </h3>
                      <p>
                        <MapPin size={12} />
                        {location.subtitle}
                      </p>
                    </div>
                  </div>
                  {day && rating ? (
                    <>
                      <div className="card-rating">
                        <Stars value={rating.stars} />
                        <span
                          className={cn(
                            'rating-label',
                            rating.stars >= 4
                              ? 'rating-good'
                              : rating.stars <= 2
                                ? 'rating-poor'
                                : 'rating-fair',
                          )}
                        >
                          {rating.label}
                        </span>
                      </div>
                      <div className="card-metrics">
                        <span title="Daily minimum–maximum air temperature">
                          <Thermometer />
                          {Math.round(day.minTemp)}–{Math.round(day.maxTemp)}
                          <small>°C</small>
                        </span>
                        <span title="Daily maximum wind speed">
                          <Wind />
                          {Math.round(day.windKmh)}
                          <small>km/h</small>
                        </span>
                        <span title="Daily peak rain probability">
                          <CloudRain />
                          {Math.round(day.rainProbability)}
                          <small>%</small>
                        </span>
                      </div>
                      <div className="window">
                        <Sunrise size={16} />
                        <div>
                          <span>SUGGESTED WINDOW</span>
                          <strong>{rating.bestWindow}</strong>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => update({ spot: location.id })}
                          aria-label={`Explore ${location.name}`}
                        >
                          <ArrowRight />
                        </Button>
                      </div>
                    </>
                  ) : query.isPending ? (
                    <div className="card-loading" role="status">
                      <div className="skeleton w-4/5" />
                      <div className="skeleton w-full" />
                      <div className="skeleton w-3/5" />
                      <span>Checking local weather…</span>
                    </div>
                  ) : (
                    <div className="card-error">
                      <Info size={18} />
                      <strong>
                        {query.isError
                          ? 'Weather unavailable'
                          : 'Outside forecast range'}
                      </strong>
                      <p>
                        {query.isError
                          ? 'No made-up stars. Try refreshing when you’re connected.'
                          : 'Choose a date within the available 14-day forecast.'}
                      </p>
                      {query.isError && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            void query.refetch()
                          }}
                        >
                          Try again
                        </Button>
                      )}
                    </div>
                  )}
                </div>
                <div className="card-footer">
                  <span>
                    <Fish size={13} />
                    {location.species.slice(0, 2).join(' · ')}
                  </span>
                  <button onClick={() => update({ spot: location.id })}>
                    Spot guide <ArrowUpRight size={12} />
                  </button>
                </div>
              </article>
            ))}
          </div>
          {filtered.length === 0 && (
            <div className="empty-state">
              <Fish size={32} />
              <h3>No matching spots</h3>
              <p>Try a different species to explore more locations.</p>
              <Button
                variant="outline"
                onClick={() => update({ species: undefined })}
              >
                Clear filter
              </Button>
            </div>
          )}
          <div className="conditions-note">
            <Info size={18} />
            <p>
              <strong>Conditions, not promises.</strong> Stars rate weather
              suitability—not fish abundance or whether fishing is permitted.
              Tide data is not connected. Always check local access, closures,
              marine warnings and tides before heading out.
            </p>
            <button onClick={() => setMethodOpen(true)}>
              About the ratings <ArrowUpRight size={14} />
            </button>
          </div>
        </section>
        <section className="bottom-banner">
          <div className="banner-icon">
            <Anchor size={28} />
          </div>
          <div>
            <div className="eyebrow">LEAVE IT BETTER THAN YOU FOUND IT</div>
            <h3>Good fishing starts with looking after the coast.</h3>
            <p>
              Know your limits. Respect sanctuary zones. Take your line and
              litter home.
            </p>
          </div>
          <a
            href="https://pir.sa.gov.au/recreational_fishing"
            target="_blank"
            rel="noreferrer"
          >
            Check SA fishing rules <ArrowUpRight size={16} />
          </a>
        </section>
      </main>
      <footer>
        <a className="brand footer-brand" href="/">
          <Fish size={21} />
          HungryHook.
        </a>
        <span>Made for days outside. Adelaide, SA.</span>
        <div>
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
            Weather by Open-Meteo <ExternalLink size={11} />
          </a>
          <button onClick={() => setMethodOpen(true)}>Method & sources</button>
        </div>
      </footer>

      {selected && (
        <div
          className="modal-backdrop"
          onClick={() => update({ spot: undefined })}
        >
          <section
            className="detail-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="spot-dialog-title"
            ref={(el) => el?.focus()}
            tabIndex={-1}
            onKeyDown={(e) => {
              if (e.key === 'Escape') update({ spot: undefined })
              trapFocus(e)
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="outline"
              size="icon"
              className="modal-close"
              aria-label="Close spot details"
              onClick={() => update({ spot: undefined })}
            >
              <X />
            </Button>
            <div className="detail-image">
              <Scene variant={LOCATIONS.indexOf(selected.location)} />
            </div>
            <div className="detail-content">
              <Badge>{selected.location.kind}</Badge>
              <h2 id="spot-dialog-title">{selected.location.name}</h2>
              <p className="detail-subtitle">
                <MapPin size={14} />
                {selected.location.subtitle}
              </p>
              <p>{selected.location.description}</p>
              {selected.day && selected.rating ? (
                <>
                  <div className="detail-rating">
                    <Stars value={selected.rating.stars} />
                    <strong>{selected.rating.label}</strong>
                  </div>
                  <p className="detail-summary">{selected.rating.summary}</p>
                  <div className="factor-grid">
                    {selected.rating.factors.map((f) => (
                      <div key={f.label} className={`factor factor-${f.tone}`}>
                        <span>{f.label}</span>
                        <strong>{f.value}</strong>
                      </div>
                    ))}
                  </div>
                  <h3>
                    <Sunrise size={18} /> Suggested fishing window
                  </h3>
                  <div className="detail-window">
                    {selected.rating.bestWindow}
                    <span>Adelaide local time · weather-based</span>
                  </div>
                  <div className="sun-times">
                    <span>
                      <Sunrise size={15} />
                      Sunrise {clock(selected.day.sunrise)}
                    </span>
                    <span>
                      <Sunset size={15} />
                      Sunset {clock(selected.day.sunset)}
                    </span>
                    <span>
                      <Sun size={15} />
                      {weatherLabel(selected.day.weatherCode)}
                    </span>
                  </div>
                  <HourlyChart day={selected.day} />
                </>
              ) : (
                <p className="detail-warning">
                  No weather rating available for this date. Try refreshing or
                  choosing another date.
                </p>
              )}
              <h3>
                <Fish size={18} /> Species to consider
              </h3>
              <div className="species-tags">
                {selected.location.species.map((s) => (
                  <Badge variant="secondary" key={s}>
                    {s}
                  </Badge>
                ))}
              </div>
              <div className="detail-warning">
                <ShieldAlert size={19} />
                <p>
                  {selected.location.accessNote} Species listed are general
                  possibilities, not current catch reports. Verify current size,
                  bag and closure rules.
                </p>
              </div>
              <div className="detail-links">
                <Button asChild variant="outline">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${selected.location.lat},${selected.location.lon}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MapPin />
                    Open map <ExternalLink />
                  </a>
                </Button>
                <Button asChild variant="outline">
                  <a
                    href="https://pir.sa.gov.au/recreational_fishing"
                    target="_blank"
                    rel="noreferrer"
                  >
                    SA fishing rules <ExternalLink />
                  </a>
                </Button>
              </div>
              <p className="detail-footnote">
                Tides and water temperature are not included. Wind values are
                land-model forecasts, not a marine safety clearance.
              </p>
            </div>
          </section>
        </div>
      )}
      {methodOpen && (
        <div className="modal-backdrop" onClick={() => setMethodOpen(false)}>
          <section
            className="method-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="method-title"
            ref={(el) => el?.focus()}
            tabIndex={-1}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setMethodOpen(false)
              trapFocus(e)
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="ghost"
              size="icon"
              className="modal-close"
              onClick={() => setMethodOpen(false)}
              aria-label="Close rating explanation"
            >
              <X />
            </Button>
            <span className="method-icon">
              <Compass size={28} />
            </span>
            <div className="eyebrow">A LITTLE TRANSPARENCY</div>
            <h2 id="method-title">What’s behind the stars?</h2>
            <p>
              A useful starting point for planning—not a prediction that fish
              will bite.
            </p>
            <div className="rating-legend">
              {[5, 4, 3, 2, 1].map((n, i) => (
                <div key={n}>
                  <Stars value={n} small />
                  <span>
                    {['Excellent', 'Good', 'Fair', 'Challenging', 'Poor'][i]}{' '}
                    weather suitability
                  </span>
                </div>
              ))}
            </div>
            <h3>Weather in. Local context added.</h3>
            <p>
              We compare daylight wind, gusts, rain probability and air
              temperature. Exposed coastal spots are penalised more for wind
              than sheltered lakes and estuaries. The suggested three-hour
              window favours calmer weather with a small early/late-light
              preference.
            </p>
            <ul>
              <li>
                <Check size={15} />
                14-day forecasts from Open-Meteo, cached for 15 minutes.
              </li>
              <li>
                <Check size={15} />
                All dates and times use Australia/Adelaide.
              </li>
              <li>
                <Info size={15} />
                No tide, swell, water-quality or water-temperature data.
              </li>
              <li>
                <Info size={15} />
                No species-specific bite prediction or live catch reports.
              </li>
            </ul>
            <p className="detail-warning">
              Even five stars does not mean it is safe to launch a boat or fish
              rocks. Check official marine forecasts, closures and local
              conditions. Forecast confidence decreases further ahead.
            </p>
            <a
              className="source-link"
              href="https://open-meteo.com/"
              target="_blank"
              rel="noreferrer"
            >
              Open-Meteo forecast data & attribution <ArrowUpRight size={14} />
            </a>
          </section>
        </div>
      )}
    </div>
  )
}

function trapFocus(event: React.KeyboardEvent<HTMLElement>) {
  if (event.key !== 'Tab') return
  const nodes = event.currentTarget.querySelectorAll<HTMLElement>(
    'button:not([disabled]), a[href], input, select, [tabindex="0"]',
  )
  const first = nodes[0],
    last = nodes[nodes.length - 1]
  if (!first) return
  if (
    event.shiftKey &&
    (document.activeElement === first ||
      document.activeElement === event.currentTarget)
  ) {
    event.preventDefault()
    last?.focus()
  } else if (
    !event.shiftKey &&
    (document.activeElement === last ||
      document.activeElement === event.currentTarget)
  ) {
    event.preventDefault()
    first.focus()
  }
}
function HourlyChart({ day }: { day: ForecastDay }) {
  const hours = day.hours.filter((h) => h.isDay)
  return (
    <div className="hourly">
      <h3>
        <Wind size={18} /> Daylight wind <span>km/h</span>
      </h3>
      <div className="hourly-bars">
        {hours.map((h, i) => (
          <div className="hour-column" key={h.time}>
            <span>{Math.round(h.windKmh)}</span>
            <div className="bar-track">
              <div
                className={h.windKmh > 25 ? 'bar windy' : 'bar'}
                style={{
                  height: `${Math.max(5, Math.min(100, (h.windKmh / 50) * 100))}%`,
                }}
              />
            </div>
            <small>{i % 2 === 0 ? clock(h.time) : ''}</small>
          </div>
        ))}
      </div>
    </div>
  )
}
function SpotMap({
  entries,
  onSelect,
}: {
  entries: { location: Location; rating?: ReturnType<typeof rateConditions> }[]
  onSelect: (id: string) => void
}) {
  // Schematic coordinates keyed by ID, independent of directory/filter ordering.
  const positions: Record<string, [number, number]> = {
    'west-lakes': [518, 65],
    'outer-harbor': [520, 30],
    'rapid-bay': [230, 365],
    'onkaparinga-river': [460, 250],
    'port-noarlunga': [475, 217],
    'grange-jetty': [514, 102],
    'henley-beach-jetty': [501, 139],
    'west-beach': [504, 176],
  }
  return (
    <div className="spot-map">
      <div className="map-title">
        <Compass size={19} />
        <div>
          <strong>Along the Adelaide coast</strong>
          <span>Schematic overview · not for navigation</span>
        </div>
      </div>
      <svg
        viewBox="0 0 900 430"
        role="img"
        aria-label={`Schematic of ${entries.length} fishing locations along Adelaide’s coast`}
      >
        <defs>
          <pattern
            id="mapgrid"
            width="35"
            height="35"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M35 0H0V35"
              fill="none"
              stroke="#c1d6d0"
              strokeWidth=".5"
            />
          </pattern>
        </defs>
        <rect width="900" height="430" fill="#dce9e4" />
        <rect width="900" height="430" fill="url(#mapgrid)" />
        <path
          d="M530 0L520 85L500 140L505 185L475 230L425 280L370 320L285 355L160 380L140 430H900V0Z"
          fill="#eeeee1"
          stroke="#abc0a9"
          strokeWidth="2"
        />
        <path
          d="M555 0L545 85L530 140L535 185L505 230L455 280L400 320L315 355"
          stroke="#d7cfb8"
          strokeWidth="5"
          fill="none"
        />
        <text x="190" y="145" fill="#7d9c97" fontSize="17" letterSpacing="6">
          GULF ST VINCENT
        </text>
        <text x="710" y="180" fill="#8b907e" fontSize="15" letterSpacing="4">
          ADELAIDE
        </text>
        {entries.map(({ location, rating }) => {
          const [x, y] = positions[location.id] ?? [450, 200]
          return (
            <g
              key={location.id}
              className="map-marker"
              tabIndex={0}
              role="button"
              aria-label={`View ${location.name}`}
              onClick={() => onSelect(location.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(location.id)
                }
              }}
            >
              <circle
                cx={x}
                cy={y}
                r="12"
                fill="#164c40"
                stroke="white"
                strokeWidth="3"
              />
              <circle cx={x} cy={y} r="3" fill="#f1c66e" />
              <rect
                x={x + 20}
                y={y - 15}
                width="166"
                height="30"
                rx="6"
                fill="white"
              />
              <text
                x={x + 29}
                y={y + 5}
                fill="#253d35"
                fontSize="12"
                fontWeight="600"
              >
                {location.name}
                {rating ? ` · ${rating.stars}★` : ''}
              </text>
            </g>
          )
        })}
        <text x="35" y="390" fill="#63847d" fontSize="12">
          N ↑
        </text>
      </svg>
    </div>
  )
}
