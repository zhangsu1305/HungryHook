import { test, expect } from '@playwright/test'

function fixture() {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Australia/Adelaide',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(`${today}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() + i)
    return d.toISOString().slice(0, 10)
  })
  const times = days.flatMap((day) =>
    Array.from(
      { length: 24 },
      (_, h) => `${day}T${String(h).padStart(2, '0')}:00`,
    ),
  )
  return {
    hourly: {
      time: times,
      temperature_2m: times.map(() => 22),
      wind_speed_10m: times.map(() => 10),
      wind_gusts_10m: times.map(() => 16),
      precipitation_probability: times.map(() => 10),
      weather_code: times.map(() => 2),
      is_day: times.map((t) =>
        Number(t.slice(11, 13)) >= 6 && Number(t.slice(11, 13)) < 20 ? 1 : 0,
      ),
    },
    daily: {
      time: days,
      temperature_2m_min: days.map(() => 17),
      temperature_2m_max: days.map(() => 27),
      wind_speed_10m_max: days.map(() => 15),
      wind_gusts_10m_max: days.map(() => 22),
      precipitation_probability_max: days.map(() => 10),
      weather_code: days.map(() => 2),
      sunrise: days.map((d) => `${d}T05:55`),
      sunset: days.map((d) => `${d}T20:15`),
    },
  }
}

test.beforeEach(async ({ page }) => {
  await page.route('https://api.open-meteo.com/**', (route) =>
    route.fulfill({ json: fixture() }),
  )
})

test('loads all five live-data cards with honest ratings and no overflow', async ({
  page,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.locator('.spot-card')).toHaveCount(5)
  await expect(
    page.locator('.spot-card [aria-label="5 out of 5 stars"]'),
  ).toHaveCount(5)
  for (const name of [
    'West Lakes',
    'Outer Harbor',
    'Rapid Bay',
    'Onkaparinga River',
    'Port Noarlunga',
  ])
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  await expect(
    page.getByText('Tide data is not connected.', { exact: false }),
  ).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
  expect(errors).toEqual([])
  await page.screenshot({
    path: `artifacts/dashboard-${info.project.name}.png`,
    fullPage: true,
  })
})

test('filters species and persists selection in URL', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Filter by species').selectOption('Bream')
  await expect(page.locator('.spot-card')).toHaveCount(2)
  await expect(page).toHaveURL(/species=Bream/)
  await page.reload()
  await expect(page.getByLabel('Filter by species')).toHaveValue('Bream')
  await expect(page.locator('.spot-card')).toHaveCount(2)
  await page.getByLabel('Filter by species').selectOption('')
  await expect(page.locator('.spot-card')).toHaveCount(5)
})

test('changes dates, opens details, explains ratings and switches map', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Tomorrow/ }).click()
  await expect(page).toHaveURL(/date=/)
  await page
    .getByRole('heading', { name: 'West Lakes', exact: true })
    .getByRole('button')
    .click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(
    dialog.getByRole('heading', { name: 'Suggested fishing window' }),
  ).toBeVisible()
  await expect(dialog.locator('.detail-window')).toContainText('06:00–09:00')
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await page.getByRole('button', { name: 'Map view', exact: true }).click()
  await expect(page.locator('.spot-map')).toBeVisible()
  await page
    .getByRole('button', { name: 'View Rapid Bay', exact: true })
    .click()
  await expect(
    page
      .getByRole('dialog')
      .getByRole('heading', { name: 'Rapid Bay', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Close spot details' }).click()
  await page.getByRole('button', { name: /How ratings work/ }).click()
  await expect(
    page.getByRole('heading', { name: 'What’s behind the stars?' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Close rating explanation' }).click()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
})

test('invalid date URLs recover instead of crashing', async ({ page }) => {
  await page.goto('/?date=2026-99-99')
  await expect(page.locator('.spot-card .stars')).toHaveCount(5)
  await expect(page.getByLabel('Fishing date')).not.toHaveValue('2026-99-99')
  await page.goto('/?date=2026-02-30')
  await expect(page.locator('.spot-card .stars')).toHaveCount(5)
})

test('network errors show no fabricated ratings and can retry', async ({
  page,
}) => {
  await page.unroute('https://api.open-meteo.com/**')
  await page.route('https://api.open-meteo.com/**', (route) =>
    route.fulfill({ status: 503, json: { error: true } }),
  )
  await page.goto('/')
  await expect(
    page.getByText('Weather unavailable', { exact: true }),
  ).toHaveCount(5, { timeout: 15000 })
  await expect(page.locator('.spot-card .stars')).toHaveCount(0)
  await page.unroute('https://api.open-meteo.com/**')
  await page.route('https://api.open-meteo.com/**', (route) =>
    route.fulfill({ json: fixture() }),
  )
  await page.getByRole('button', { name: 'Refresh forecasts' }).click()
  await expect(page.locator('.spot-card .stars')).toHaveCount(5)
})
