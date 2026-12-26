// Local browser acceptance checks. By default exercise deterministic feed
// responses. Set STATION_LIVE=1 to check the responses served to visitors.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
const site = (process.env.DEMO_URL || 'http://127.0.0.1:3217').replace(/\/$/, '')
const folder = process.env.AUDIT_DIR || 'output/station-audit'
const live = process.env.STATION_LIVE === '1'
const results = {
  source: live ? 'network' : 'test fixtures',
  views: [],
  problems: [],
  accessibility: [],
  engines: [],
  reports: [],
}
await mkdir(folder, { recursive: true })
async function suite({ name, engine, width, height, nomodel = false, real = false }) {
  const browser = await engine.launch({
    headless: true,
    ...(nomodel
      ? { args: ['--disable-webgl'] }
      : real && process.env.REAL_CHROME
        ? { channel: 'chrome' }
        : {}),
  })
  const c = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    locale: 'en-US',
    timezoneId: 'America/New_York',
  })
  const p = await c.newPage()
  p.setDefaultTimeout(38000)
  p.on('pageerror', (e) => results.problems.push([name, e.message.slice(0, 150)]))
  p.on('console', (msg) => {
    if (msg.type() === 'error' && !/favicon|503|429/.test(msg.text()))
      results.problems.push([name, msg.text().slice(0, 160)])
  })
  const b = (label, exact = true) => p.getByRole('button', { name: label, exact })
  const go = (label) => p.locator('nav').getByRole('link', { name: label, exact: true }).click()
  const station = p.locator('.immersive-stage[data-engine]:not([data-engine=pending])')
  const map = p.locator('.line-map:not([data-cartography=pending])')
  const ride = p.getByRole('slider', { name: 'Ride position' })
  const next = () =>
    p.waitForFunction(() => {
      const el = document.querySelector('[aria-label="Refresh station feeds"]')
      return el && !el.disabled
    })
  async function shot(label, axe = false) {
    await p.evaluate(() => document.fonts.ready)
    const sizes = await p.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      ...[
        ...document.querySelectorAll(
          '.station-tools,.tour-time,.station-top,.board-status,.modal-body,.tour-flow,.line-controls'
        ),
      ].map((el) => el.scrollWidth - el.clientWidth),
    ])
    if (sizes.some((v) => v > 2)) results.problems.push([name, label, 'overflow', sizes])
    if (!process.env.SKIP_SHOTS)
      await p.screenshot({
        path: folder + '/' + name + '-' + label + '.png',
        animations: 'disabled',
        fullPage: !(await p.getByRole('dialog').count()),
      })
    if (axe && !process.env.SKIP_AXE) {
      const scan = await new AxeBuilder({ page: p })
        .exclude('nextjs-portal')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      for (const issue of scan.violations) {
        const affected = issue.nodes.slice(0, 6).map((n) => [n.target.join(), n.failureSummary])
        results.accessibility.push({ name, label, rule: issue.id, affected })
      }
    }
    results.views.push(name + '/' + label)
    console.log(name, label)
  }
  let state = 'normal'
  const fixture = () => {
    const now = Date.now()
    const asOf = state === 'expired' ? now - 145000 : state === 'late' ? now - 72000 : now - 3000
    const service = { at: now + 104000, stop: 'L02N', type: 'arrival' }
    const trips = {
      timestamp: asOf,
      fetchedAt: now,
      trains: [service, { at: now + 140000, stop: 'L02S', type: 'arrival' }],
      vehicles: [
        {
          trip: 'alpha',
          reportedAt: asOf,
          stop: 'L03N',
          status: 'stopped',
          prediction: service,
          calls: [
            { stop: 'L03N', at: now - 1000, leave: now + 18000 },
            { stop: 'L02N', at: service.at, leave: service.at + 19000 },
          ],
        },
        { trip: 'beta', reportedAt: asOf, stop: 'L08N', status: 'toward' },
        // Keep a second report at the selected station so its pin has a name and a count.
        { trip: 'gamma', reportedAt: asOf, stop: 'L03S', status: 'approaching' },
      ],
    }
    const elevators = {
      source: 'refresh',
      asOf: new Date(asOf).toISOString(),
      items: [
        { equipment: 'EL611', isupcomingoutage: 'N', reason: 'Test outage' },
        { equipment: 'EL610', isupcomingoutage: 'Y', reason: 'Future test work' },
      ],
    }
    return { trips, elevators }
  }
  if (!live) {
    await p.route('**/api/arrivals', (route) =>
      route.fulfill({ json: state === 'no-trains' ? {} : fixture().trips })
    )
    await p.route('**/api/maintenance?kind=outages', (route) =>
      route.fulfill({ json: state === 'no-list' ? {} : fixture().elevators })
    )
  }
  try {
    const response = await p.goto(site + '/#ride', { waitUntil: 'domcontentloaded', timeout: 95000 })
    assert.equal(response.status(), 200)
    await p.locator('html[data-ready=true]').waitFor()
    await station.waitFor()
    await b('Play ride').waitFor()
    await ride.press('End')
    await p.getByText('Reach 14 St', { exact: true }).waitFor()
    await p.getByText('Move EL610', { exact: true }).waitFor()
    // Centering a focused control on a short laptop used to scroll the
    // backdrop inside its own clipped grid, hiding the top half of the ride.
    if (real) await p.setViewportSize({ width: 1440, height: 720 })
    await ride.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    assert.equal(await station.evaluate((el) => el.scrollTop), 0)
    if (real) await p.setViewportSize({ width, height })
    await shot('direct-link', true)
    await b('Open dashboard').click()
    await p.waitForURL('**/#challenge')
    await station.waitFor()
    const render = await station.getAttribute('data-engine')
    results.engines.push({ name, render })
    if (real && process.env.REAL_CHROME) assert.equal(render, 'webgl')
    if (nomodel) assert.equal(render, 'fallback')
    assert.equal(await b('Mute station sound').count(), 0)
    if (render === 'webgl') {
      const canvas = p.locator('.world canvas')
      await b('Play city motion').waitFor()
      await b('Enable station sound').click()
      await b('Mute station sound').click()
      await b('Pause city motion').click()
      await b('Street').click()
      await p.locator('.pin:not([hidden])').first().waitFor()
      await p.waitForFunction(() => document.querySelectorAll('.pin:not([hidden])').length === 2)
      assert.equal(await b('Inspect EL609', false).count(), 0)
      await b('Mezzanine').click()
      await p.waitForFunction(() => document.querySelectorAll('.pin:not([hidden])').length === 4)
      await b('Platform').click()
      await p.waitForFunction(() => document.querySelectorAll('.pin:not([hidden])').length === 2)
      assert.equal(await b('Inspect EL611', false).count(), 0)
      await b('All levels').click()
      await p.waitForFunction(() => document.querySelectorAll('.pin:not([hidden])').length === 4)
      const coord = () => b('Inspect EL610', false).evaluate((el) => el.getBoundingClientRect().left)
      const x = await coord()
      await canvas.press('ArrowLeft')
      await p.waitForFunction(
        (x) =>
          Math.abs(
            document.querySelector('[aria-label="Inspect EL610"]').getBoundingClientRect().left - x
          ) > 1,
        x
      )
      await canvas.press('Home')
      await canvas.press('+')
      if (await b('Reset camera').isVisible()) await b('Reset camera').click()
      await canvas.press('Home')
      const rect = await canvas.boundingBox()
      await p.mouse.move(rect.x + rect.width * 0.42, rect.y + rect.height * 0.4)
      await p.mouse.down()
      await p.mouse.move(rect.x + rect.width * 0.68, rect.y + rect.height * 0.57, { steps: 5 })
      await p.mouse.up()
      await p.waitForFunction(
        (x) =>
          Math.abs(
            document.querySelector('[aria-label="Inspect EL610"]').getBoundingClientRect().left - x
          ) > 1,
        x
      )
      await canvas.press('Home')
      await b('Switch to 2D').click()
      await p.locator('.atlas .station-art').waitFor()
      await b('Switch to 3D').click()
      await p.locator('[data-engine=webgl]').waitFor()
    }
    await shot('opening')
    await b('Follow a rider').click()
    await b('Pause ride').click()
    assert.equal(await ride.getAttribute('max'), '6')
    await ride.press('End')
    await p.getByText('Both platform lifts are blocked').waitFor()
    await shot('blocked', true)
    await b('Replay ride').click()
    await b('Pause ride').click()
    await b('End ride').click()
    await b('EL610 L platform', false).click()
    await b('Follow a rider').click()
    await b('Pause ride').click()
    assert.equal(await ride.getAttribute('max'), '21')
    if (render === 'webgl') {
      await b('Wide view').click()
      await b('Rider view').click()
    }
    await b('Ride speed 1 times').click()
    await b('Ride speed 2 times').click()
    await b('Ride speed 0.5 times').click()
    await ride.press('End')
    await p.getByText('Reach 14 St').waitFor()
    await shot('arrived')
    await b('Try east exit').click()
    await b('Pause ride').click()
    assert.equal(await ride.getAttribute('max'), '6')
    await b('End ride').click()
    await b('Fail a lift').click()
    await b('Fail EL612', false).click()
    await p.getByLabel('Remove extra outage EL612 Jan 5').waitFor()
    await b('Follow a rider').click()
    await b('Pause ride').click()
    assert.equal(await ride.getAttribute('max'), '14')
    await ride.press('End')
    await p.getByText('EL612 blocks this exit').waitFor()
    await shot('upper-barrier')
    await b('End ride').click()
    await b('Fail a lift').click()
    await b('Restore EL612', false).click()
    assert.match(await p.locator('.board-status').innerText(), /EL612/)
    await b('Compare rides').click()
    await station.waitFor()
    await b('Pause ride').click()
    await ride.press('End')
    await p.locator('.shot-label.arrived').waitFor()
    await shot('two-schedules', true)
    await ride.press('Home')
    assert.equal(await p.locator('.shot-label.arrived').count(), 0)
    await b('End comparison').click()
    await station.waitFor()
    await go('Live station')
    await map.waitFor()
    await next()
    await shot('line', true)
    assert.equal(await p.locator('select[aria-label="Select L stop"] option').count(), 24)
    const num = await b('Next train report').isEnabled()
    const count = await p.locator('.train-picker span').innerText()
    results.reports.push({
      name,
      terrain: await map.getAttribute('data-cartography'),
      count,
      estimates: await p.locator('.departure strong').allTextContents(),
      listed: await p.locator('.listed-out').count(),
    })
    if (!live) {
      assert.ok(num)
      const union = b('Select 14 St-Union Sq, 2 train reports')
      assert.match(await union.textContent(), /14 St-Union Sq\s*2/)
      assert.match(count, /1 \/ 3/)
      assert.equal(await p.locator('.listed-out').count(), 1)
      assert.equal(await p.locator('.unlisted').count(), 3)
    }
    if (!live || (await b('Ride to 6 Av').count())) {
      await b('Ride to 6 Av').click()
      await b('Pause trip').click()
      const route = p.getByRole('slider', { name: 'Trip position' })
      await route.press('Home')
      if (!live) await p.getByText('At 14 St-Union Sq', { exact: true }).waitFor()
      await route.evaluate((el) => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '0.53')
        el.dispatchEvent(new Event('input', { bubbles: true }))
      })
      if (!live) await p.getByText('Next · 6 Av', { exact: true }).waitFor()
      await b('Zoom into line').click()
      await map.press('ArrowRight')
      await map.press('Home')
      await p.locator('.forecast-stamp').waitFor()
      await shot('train', true)
      await route.press('End')
      await p.getByText('At 6 Av', { exact: true }).waitFor()
      await b('Replay trip').click()
      await b('Pause trip').click()
      await b('End trip').click()
      await map.waitFor()
    }
    if (num) {
      await b('Next train report').click()
      if (!live) {
        assert.match(await p.locator('.train-status').innerText(), /Heading to Bedford/)
        assert.equal(await b('Ride to 6 Av').count(), 0)
        await b('Find inbound').waitFor()
      }
      await b('Previous train report').click()
    }
    if (!live) {
      await b('Ride to 6 Av').click()
      await b('Pause trip').click()
      const route = p.getByRole('slider', { name: 'Trip position' })
      await route.press('End')
      const time = (await p.locator('.forecast-status .status-text').innerText())
        .replace('6 Av ETA · ', '')
        .replace(' ET', '')
      await route.press('ArrowLeft')
      await b('Play trip').click()
      await station.waitFor()
      assert.ok((await p.getByText(/Simulating the/).innerText()).includes(time))
      await b('Line view').click()
      await map.waitFor()
    }
    await p.getByLabel('Select L stop').selectOption('23')
    await p.getByLabel('Select L stop').selectOption('1')
    await b('Zoom into line').click()
    await map.press('ArrowRight')
    await map.press('Home')
    await b('Expand line map').click()
    await map.waitFor()
    await p.keyboard.press('Escape')
    await map.waitFor()
    if (await b('Preview the next arrival').count()) {
      await b('Preview the next arrival').click()
      await station.waitFor()
      await p.getByText(/Simulating the/).waitFor()
      if (render === 'webgl')
        await p.locator('.levels button[aria-pressed=true]').filter({ hasText: 'Platform' }).waitFor()
      await shot('preview')
      await b('End preview · return to now').click()
    } else {
      assert.ok(live)
      await b('6 Av station').click()
      await station.waitFor()
    }
    await shot('now', true)
    if (!live) {
      assert.match(await p.locator('.board-status').innerText(), /EL610/)
      for (const mode of ['late', 'expired', 'no-trains', 'no-list', 'normal']) {
        state = mode
        await Promise.all([
          p.waitForResponse((r) => r.url().endsWith('/api/arrivals')),
          p.waitForResponse((r) => r.url().endsWith('/api/maintenance?kind=outages')),
          b('Refresh station feeds').click(),
        ])
        await next()
        await p.waitForFunction((mode) => {
          const unknown = mode === 'no-list' || mode === 'expired'
          const button = [...document.querySelectorAll('button')].find((b) =>
            b.textContent.includes('Follow a rider')
          )
          return !!button && button.disabled === unknown
        }, mode)
        if (mode === 'late') await p.getByText(/Feed over one minute/).waitFor()
        const unknown = mode === 'no-list' || mode === 'expired'
        assert.equal(await b('Follow a rider').isDisabled(), unknown)
        assert.equal(
          await b('Preview the next arrival').count(),
          mode === 'no-trains' || mode === 'expired' ? 0 : 1
        )
        if (mode === 'expired') await shot('expired', true)
      }
    }
    await b('Line view').click()
    await map.waitFor()
    await b('Try the January challenge').click()
    await station.waitFor()
    assert.match(await p.locator('.board-status').innerText(), /Both exit pairs affected/)
  } catch (err) {
    results.problems.push([name, err.message.slice(0, 390)])
    console.log('ERROR', name, err.message.slice(0, 315))
    await p.screenshot({ path: folder + '/' + name + '-failure.png' }).catch(() => null)
  } finally {
    await c.close()
    await browser.close()
    await writeFile(folder + '/station.json', JSON.stringify(results, null, 2))
  }
}
for (const spec of [
  { name: 'desktop', engine: chromium, width: 1440, height: 900, real: true },
  { name: 'mobile', engine: webkit, width: 390, height: 844 },
  { name: 'fallback', engine: chromium, width: 320, height: 740, nomodel: true },
])
  if (!process.env.ONLY || process.env.ONLY === spec.name) await suite(spec)
console.log(
  'Station views',
  results.views.length,
  'errors',
  results.problems.length,
  'axe findings',
  results.accessibility.length
)
if (results.problems.length || results.accessibility.length) process.exitCode = 1
