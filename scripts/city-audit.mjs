// Production UI checks for the opening film, 3D city and archive.
// Injected feed values never go to the provider or to the planner.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
const env = process.env
const site = (env.DEMO_URL || 'http://127.0.0.1:3217').replace(/\/$/, '') + '/'
const folder = env.AUDIT_DIR || 'output/city-audit'
const stops = JSON.parse(await readFile(new URL('../data/districts.json', import.meta.url), 'utf8'))
const result = { views: [], issues: [], accessibility: [], engines: [], expectedTrips: [], stations: [] }
await mkdir(folder, { recursive: true })

async function suite({ name, engine, width, height, nomodel = false }) {
  const browser = await engine.launch({
    ...(!nomodel && engine === chromium && env.REAL_CHROME ? { channel: 'chrome' } : {}),
    ...(nomodel ? { args: ['--disable-webgl'] } : {}),
  })
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    locale: 'en-US',
    timezoneId: 'America/New_York',
    hasTouch: name === 'phone',
  })
  const p = await context.newPage()
  p.setDefaultTimeout(30000)
  p.on('pageerror', (e) => result.issues.push([name, e.message.slice(0, 221)]))
  p.on('console', (m) => {
    if (
      (m.type() === 'error' && !/favicon/.test(m.text())) ||
      (m.type() === 'warning' && /too many active webgl|GL_INVALID|compile error/i.test(m.text()))
    )
      result.issues.push([name, m.text().slice(0, 177)])
  })
  await p.route('**/api/arrivals', (route) => {
    const now = Date.now()
    return route.fulfill({
      json: {
        timestamp: now,
        fetchedAt: now,
        trains: [],
        vehicles: [
          {
            trip: 'preview',
            reportedAt: now,
            stop: 'L26N',
            status: 'stopped',
            calls: [
              { stop: 'L26N', at: now - 5000, leave: now + 13000 },
              { stop: 'L25N', at: now + 73000, leave: now + 93000 },
            ],
          },
        ],
      },
    })
  })
  await p.route('**/api/maintenance?kind=outages', (r) =>
    r.fulfill({ json: { source: 'refresh', asOf: new Date().toISOString(), items: [] } })
  )
  const btn = (label) => p.getByRole('button', { name: label, exact: true })
  const click = (label) => btn(label).click()
  const link = (label) => p.getByRole('link', { name: label, exact: true }).click()
  const wait = (selector) => p.locator(selector).first().waitFor()
  const stage = '.immersive-stage[data-engine]:not([data-engine=pending])'
  const ready = '[data-city-engine]:not([data-city-engine=pending])'
  const map = '[data-cartography]:not([data-cartography=pending])'
  const archive = '.incident:not([data-illustration=loading])'
  const platform = '[data-renderer]:not([data-renderer=pending])'
  const city = async (place, angle = 0) => {
    await wait(ready + '[data-place="' + place + '"][data-angle="' + angle + '"]')
    if (await p.locator('.nyc-still').count())
      await p.locator('.nyc-still').evaluate((el) => el.decode())
  }
  const view = async (id, audit = false) => {
    await p.evaluate(() => document.fonts.ready)
    await p.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
    )
    const sizes = await p.evaluate(() => {
      const problems = []
      if (document.documentElement.scrollWidth > innerWidth + 2) problems.push('document')
      for (const e of document.querySelectorAll(
        '.nyc-tour button,.nyc-tour a,.nyc-stamp,.nyc-track,.opening-desk button,.opening-caption,.nyc-title,.nyc-shot,.incident-toolbar,.walk-pad,.track-strip'
      )) {
        const b = e.getBoundingClientRect()
        if (e.closest('dialog') || !b.width || !b.height || getComputedStyle(e).visibility === 'hidden')
          continue
        if (
          b.left < -2 ||
          b.right > innerWidth + 2 ||
          e.scrollWidth - e.clientWidth > 3 ||
          (e.closest('.nyc-tour,.opening-desk') && (b.top < -2 || b.bottom > innerHeight + 2))
        )
          problems.push([e.className, e.textContent.slice(0, 25), b.x, b.y, b.width, b.height])
      }
      const hits = ['.nyc-stamp', '.nyc-tools', '.nyc-watch', '.nyc-feature', '.nyc-controls'].map(
        (s) => {
          const r = document.querySelector(s)?.getBoundingClientRect()
          return r?.width ? r : null
        }
      )
      for (const [i, a] of hits.entries())
        for (const [j, b] of hits.entries()) {
          if (
            a &&
            b &&
            i < j &&
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
          )
            problems.push(['overlap', i, j])
        }
      return problems
    })
    if (sizes.length) result.issues.push([name, id, 'layout', sizes])
    if (!env.SKIP_SHOTS)
      await p.screenshot({ path: folder + '/' + name + '-' + id + '.jpg', quality: 91 })
    if (audit) {
      const scan = await new AxeBuilder({ page: p }).analyze()
      for (const v of scan.violations)
        result.accessibility.push([
          name,
          id,
          v.id,
          v.nodes[0].target,
          v.nodes[0].failureSummary?.slice(0, 214),
        ])
    }
    result.views.push([name, id])
    console.log(name, id)
  }
  try {
    await p.goto(site)
    await wait(stage + '.premiere.comparing')
    await btn('Play ride').waitFor()
    await view('opening', true)
    await click('Try east exit')
    assert.match(await p.locator('.opening-caption').innerText(), /east exit/i)
    await click('Try west exit')
    await click('Open dashboard')
    await p.waitForURL('**/#challenge')
    await wait('.board-status')
    await p.goto(site + '#ride')
    await p.waitForURL('**/#ride')
    await wait(stage + '.premiere')
    await click('Explore NYC')
    await city('livonia')
    const driver = await p.locator(ready).getAttribute('data-city-engine')
    result.engines.push([name, driver])
    const live = driver === 'webgl'
    if (nomodel) assert.equal(driver, 'stills')
    if (name === 'desktop' && env.REAL_CHROME) assert.equal(driver, 'webgl')
    if (live) assert.equal(await p.locator(ready).getAttribute('data-motion'), 'paused')
    await view('city', true)
    await link('Test the elevators')
    await city('livonia', 4)
    for (const id of ['EL771', 'EL772']) {
      await click('Close ' + id)
      const text = await p.locator('.nyc-access p').innerText()
      assert.match(text, id === 'EL771' ? /Both platforms lose/ : /first platform is reachable/)
      if (!live) await p.locator('img.nyc-still[src$="' + id + '.webp"]').evaluate((el) => el.decode())
      await view(id, id === 'EL772')
    }
    await click('Both open')
    await click('About this city simulation')
    await wait('dialog[open]')
    assert.equal(await p.locator('dialog .nyc-references a[href*="94fv-bak7"]').count(), 2)
    await view('reference', true)
    await click('Close panel')
    await click('Train')
    await city('livonia', 3)
    if (live) {
      await click('Play simulation')
      const initial = await p.locator('.nyc-stamp time').innerText()
      await p.waitForFunction((t) => document.querySelector('.nyc-stamp time').innerText !== t, initial)
      await click('Pause simulation')
      await click('Restart scene')
      await p.waitForFunction(() =>
        document.querySelector('.nyc-stamp time').innerText.includes('08:43:27')
      )
    }
    await view('train', true)
    const advance = async () => {
      const next = p.locator('.nyc-next-train')
      const [line, time] = (await next.locator('span').innerText()).split(' · ')
      await next.click()
      await p.waitForFunction(
        (t) => document.querySelector('.nyc-stamp time').innerText === t + ' ET',
        time
      )
      assert.ok((await p.locator('.nyc-track').innerText()).startsWith(line + ' · '))
      result.expectedTrips.push([name, line, time])
    }
    const aboard = async (id, move = false) => {
      const clock = live ? await p.locator('.nyc-stamp time').innerText() : null
      await click(live ? 'Ride along' : 'Inside car')
      await wait('[data-aboard=true]')
      await p.waitForURL('**/train/window')
      if (live) {
        await btn('Center view').waitFor()
        assert.equal(await p.locator('.nyc-stamp time').innerText(), clock)
        if (move) {
          await p.mouse.move(width * 0.36, Math.floor(height * 0.35))
          await p.mouse.down()
          await p.mouse.move(width * 0.61, height * 0.4, { steps: 5 })
          await p.mouse.up()
          await p.mouse.wheel(0, 55)
          await click('Center view')
        }
      } else await p.locator('img.nyc-still[src$="-window.webp"]').evaluate((el) => el.decode())
      await view(id + '-window', move)
      if (move && live) {
        await advance()
        await wait('[data-aboard=true]')
      }
      await click('Exit car')
      await wait('[data-aboard=false]')
      await p.waitForURL('**/train')
    }
    await aboard('livonia', true)
    if (live) {
      await p.getByRole('button', { name: /^Lighting/ }).click()
      await click('After dark')
      await wait('[data-light="After dark"]')
      await view('train-night')
      await click('Free camera')
      await btn('Reset camera').waitFor()
      const height = await p.locator('.nyc-stamp time').innerText()
      await p.keyboard.down('e')
      await p.waitForFunction((h) => document.querySelector('.nyc-stamp time').innerText !== h, height)
      await p.keyboard.up('e')
      await p.keyboard.press('w')
      await p.mouse.move(width * 0.44, Math.floor(heightInPixels() * 0.43))
      await p.mouse.down()
      await p.mouse.move(width * 0.62, heightInPixels() * 0.47, { steps: 7 })
      await p.mouse.up()
      await p.mouse.wheel(0, -45)
      await view('free', true)
      await p.keyboard.press('Home')
      await btn('Free camera').waitFor()
    }
    function heightInPixels() {
      return p.viewportSize().height
    }
    await p.keyboard.press('h')
    await btn('Show controls').waitFor()
    await p.keyboard.press('Escape')
    await click('All locations')
    await wait('dialog .nyc-index')
    assert.equal(await p.locator('dialog .nyc-index button').count(), 12)
    await p.locator('.nyc-index img').evaluateAll((nodes) => Promise.all(nodes.map((el) => el.decode())))
    await view('locations', true)
    await p.locator('.nyc-index button').filter({ hasText: 'Court Square' }).click()
    await city('queens')
    await click('Street')
    await city('queens', 4)
    await view('queens-street', true)
    await click('Train')
    await city('queens', 3)
    if (live) await advance()
    await view('queens')
    await aboard('queens')
    await p.keyboard.press('ArrowLeft')
    await city('williamsburg')
    await click('Train')
    await city('williamsburg', 3)
    if (live) await advance()
    await view('williamsburg')
    await aboard('williamsburg')
    if (name === 'desktop') {
      await p.setViewportSize({ width: 667, height: 375 })
      await view('landscape', true)
      await p.setViewportSize({ width, height })
    }
    await p.keyboard.press('ArrowLeft')
    await city('brooklyn-bridge')
    await click('Train')
    await city('brooklyn-bridge', 3)
    if (live) await advance()
    assert.equal(await p.locator('.nyc-title h1').innerText(), 'Manhattan Bridge')
    await view('manhattan')
    await aboard('manhattan')
    await p.keyboard.press('ArrowLeft')
    await city('times-square')
    await view('plaza')
    await link('Replay the outage')
    await wait(archive)
    await click('Restart station replay')
    await click('Next station change')
    assert.match(await p.locator('.archive-readout').innerText(), /Both backups reported out/i)
    await view('archive', true)
    await click('EL231X reported out')
    await click('Next station change')
    await click('Station')
    await view('archive-after')
    await click('Close dialog')
    await p.locator('.story-tabs button').filter({ hasText: '181 St' }).click()
    await click('See platforms in 3D')
    await wait(archive)
    await click('A train')
    await view('heights', true)
    await click('Close dialog')
    await p.locator('dialog[open]').waitFor({ state: 'hidden' })
    await p.goto(site + '#now/L26/street/1')
    await wait('[data-site=L26][data-level=street]')
    await wait(map)
    await view('footbridge', true)
    await click('Next entrance')
    await p.waitForURL('**/#now/L26/street/2')
    await view('street')
    await p.locator('.primary-entry').click()
    await wait(platform)
    if (await p.locator('[data-renderer=webgl]').count()) await click('Trackside')
    await view('platform', true)
    if (name === 'desktop' && env.ALL_STOPS) {
      for (const { id } of stops) {
        for (const level of ['', '/street/1', '/platform']) {
          const hash = '#now/' + id + level
          await p.goto(site + hash)
          const space = level ? level.split('/')[1] : 'district'
          await wait('[data-site="' + id + '"][data-level="' + space + '"]')
          const target = space === 'platform' ? (id === 'L02' ? stage : platform) : map
          await wait(target)
          const kind = await p
            .locator(target)
            .first()
            .evaluate((el) => el.dataset.renderer || el.dataset.engine || el.dataset.cartography)
          if (env.REAL_CHROME) assert.equal(kind, 'webgl', hash + ' is using ' + kind)
          await p.waitForFunction((h) => location.hash === h, hash)
          await p.evaluate(
            () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
          )
          await view(id + (level || '/district').replaceAll('/', '-'))
          result.stations.push(hash)
        }
      }
    }
    if (live && name === 'desktop' && env.MOTION_AUDIT) {
      await p.emulateMedia({ reducedMotion: 'no-preference' })
      await p.goto(site)
      await wait(stage + '.premiere.comparing')
      await btn('Pause ride').waitFor()
      await p.waitForFunction(
        () => Number(document.querySelector('[aria-label="Ride position"]')?.value) >= 3
      )
      await view('ride-motion')
      await wait('.premiere.departing')
      await view('handoff')
      await p.waitForURL('**/#challenge')
      await wait('.board-status')
      await wait(stage)
      assert.equal(await p.locator(stage).first().getAttribute('data-engine'), 'webgl')
      await view('dashboard')
      await p.goto(site + '#city/livonia')
      await city('livonia')
      await click('Play tour')
      await btn('End tour').waitFor()
      await p.waitForURL('**/#city/union-square', { timeout: 49000 })
      await city('union-square')
      await click('End tour')
      await click('Pause simulation')
      await view('next-scene')
      await p.emulateMedia({ reducedMotion: 'reduce' })
    }
    if (live && name === 'desktop') {
      await p.goto(site + '#city/livonia')
      await city('livonia')
      const lost = await p.locator('canvas.nyc-display').evaluate((e) => {
        const ext = e.getContext('webgl2').getExtension('WEBGL_lose_context')
        if (ext) ext.loseContext()
        return !!ext
      })
      if (lost) {
        await wait('[data-city-engine=stills]')
        await click('Access')
        await click('Close EL771')
        await view('context-loss')
      }
    }
  } catch (e) {
    result.issues.push([name, e.message.slice(0, 511)])
    console.log('ERROR', name, p.url(), e.message.slice(0, 340))
    await p.screenshot({ path: folder + '/' + name + '-failure.png' }).catch(() => {})
  } finally {
    await context.close()
    await browser.close()
    await writeFile(folder + '/city.json', JSON.stringify(result, null, 2))
  }
}

for (const spec of [
  { name: 'desktop', engine: chromium, width: 1440, height: 900 },
  { name: 'phone', engine: webkit, width: 390, height: 844 },
  { name: 'gallery', engine: chromium, width: 320, height: 568, nomodel: true },
]) {
  if (!env.ONLY || env.ONLY === spec.name) await suite(spec)
}
console.log(
  'City views',
  result.views.length,
  'other errors',
  result.issues.length,
  'axe findings',
  result.accessibility.length
)
if (result.issues.length || result.accessibility.length) process.exitCode = 1
