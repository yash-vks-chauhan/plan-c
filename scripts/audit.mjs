import { chromium, webkit } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const site = process.env.DEMO_URL || 'http://127.0.0.1:3217'
const prefix = process.env.AUDIT_DIR || 'output/audit'
const details = []
const issues = []
const problems = []
await mkdir(prefix, { recursive: true })
async function test(spec) {
  const { width, height, name, engine, channel } = spec
  const browser = await engine.launch({ headless: true, ...(channel ? { channel } : {}) })
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    locale: 'en-US',
    timezoneId: 'America/New_York',
    acceptDownloads: true,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => problems.push([name, e.message.slice(0, 150)]))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('favicon'))
      problems.push([name, msg.text().slice(0, 150)])
  })
  const btn = (label, exact = true) => page.getByRole('button', { name: label, exact })
  const dialog = page.getByRole('dialog')
  const go = async (label) => {
    await page.getByRole('navigation').getByRole('link', { name: label, exact: true }).click()
    await page
      .locator('nav [aria-current]')
      .getByText(label)
      .or(page.locator('nav [aria-current]').filter({ hasText: label }))
      .first()
      .waitFor()
  }
  const close = async () => {
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
  }
  async function shot(view, axe = false) {
    await page.evaluate(() => document.fonts.ready)
    const over = await page.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      Math.max(
        0,
        ...[...document.querySelectorAll('dialog[open] .modal-body')].map(
          (e) => e.scrollWidth - e.clientWidth
        )
      ),
    ])
    if (over.some((v) => v > 2)) problems.push([name, view, 'overflow', over])
    if (!process.env.SKIP_SHOTS) {
      await page.screenshot({
        path: prefix + '/' + name + '-' + view + '.png',
        fullPage: !(await dialog.count()),
        animations: 'disabled',
      })
    }
    if (axe && !process.env.SKIP_AXE) {
      const r = await new AxeBuilder({ page })
        .exclude('nextjs-portal')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      if (r.violations.length) {
        const found = r.violations.map((v) => [
          v.id,
          v.impact,
          v.nodes.slice(0, 8).map((n) => [n.target.join(), n.failureSummary]),
        ])
        issues.push({ name, view, found })
        console.log(
          name,
          view,
          r.violations.map((v) => v.id + ' ' + v.nodes.length)
        )
      }
    }
    details.push(name + '/' + view)
  }
  async function run(label, expected) {
    const pending = page.waitForResponse(
      (r) => r.url().endsWith('/api/runs') && r.request().method() === 'POST',
      { timeout: 56000 }
    )
    await btn(label).click()
    const response = await pending
    assert.equal(response.status(), 200)
    const rows = (await response.text())
      .trim()
      .split('\n')
      .map((x) => JSON.parse(x))
    const result = rows.at(-1).result
    assert.ok(result)
    assert.equal(result.status, expected)
    if (expected !== 'clarify') assert.ok(result.steps.length >= 7)
    await page.locator('.result-summary').waitFor({ timeout: 48000 })
    console.log(
      name,
      result.state.mode,
      result.outcome,
      result.inference,
      Math.round(result.ms) + 'ms',
      result.stored ? 'stored' : 'local'
    )
    return result
  }
  try {
    console.log('Starting', name)
    const pageResponse = await page.goto(site.replace(/\/$/, '') + '/#challenge', {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    })
    assert.equal(pageResponse.status(), 200)
    await page.locator('html[data-ready="true"]').waitFor()
    await page.locator('.immersive-stage:not([data-engine=pending])').waitFor()
    await shot('challenge', true)
    assert.equal(await page.locator('.choice').count(), 3)
    // WebKit for macOS uses Option-Tab to include links.
    await page.keyboard.press(engine === webkit ? 'Alt+Tab' : 'Tab')
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip to content')
    await page.keyboard.press('Enter')
    await btn('Inspect EL611', false).click()
    await dialog.getByText('Alternative instructions').waitFor()
    await shot('asset', name === 'desktop')
    await close()
    await btn('EL609 L platform', false).click()
    assert.match(await page.locator('.feedback').innerText(), /Neither/)
    await btn('EL610 L platform', false).click()
    assert.match(await page.locator('.feedback').innerText(), /One complete/)
    await btn('Jan 6').click()
    assert.match(await page.locator('.board-status').innerText(), /EL609/)
    await btn('Jan 5').click()
    await shot('move')
    await btn('Compare rides').click()
    await dialog.getByText('Same trip, two schedules').waitFor()
    await dialog.locator('.immersive-stage:not([data-engine=pending])').waitFor()
    await btn('Pause ride').click()
    await page.getByLabel('Ride position').press('End')
    await dialog.locator('.shot-label.arrived').waitFor()
    assert.equal(await dialog.locator('.shot-label.stopped').count(), 1)
    await shot('comparison', true)
    await close()
    await btn('Expand diagram').click()
    await dialog.getByText('Station cross-section').waitFor()
    await close()
    await btn('Use light theme').click()
    await shot('light', true)
    if (process.env.REPLAY_ONLY) {
      await btn('Change constraints').click()
      await dialog.getByRole('checkbox').uncheck()
      await btn('Done').click()
    }
    const challenge = await run('Ask Plan C to solve', 'verified')
    assert.deepEqual(challenge.solution.moved, [610])
    await shot('solved', name === 'desktop')
    await btn('View report & trace').click()
    await dialog.locator('.trace li').last().waitFor()
    await shot('report', true)
    if (name === 'desktop') {
      for (const type of ['JSON', 'CSV', 'PDF']) {
        const next = page.waitForEvent('download', { timeout: 40000 })
        await dialog.getByRole('button', { name: type, exact: true }).click()
        const dl = await next
        await dl.saveAs(prefix + '/challenge.' + type.toLowerCase())
      }
      if (challenge.stored) {
        const receipt = await context.newPage()
        await receipt.goto(site + '/#run/' + challenge.id + '/0')
        await receipt
          .getByRole('dialog')
          .getByRole('heading', { name: challenge.outcome, exact: true })
          .waitFor()
        await receipt.close()
        console.log('Read-only server receipt opened')
      }
    }
    await close()
    await btn('Change constraints').click()
    await dialog.locator('.lock-card').filter({ hasText: 'EL610' }).click()
    await shot('settings', name === 'desktop')
    await btn('Done').click()
    const locked = await run('Ask Plan C to solve', 'verified')
    assert.deepEqual(locked.solution.moved, [609, 611])
    await btn('Change constraints', false).click()
    await btn('Add').click()
    await dialog.locator('.lock-card').filter({ hasText: 'EL609' }).click()
    await btn('Done').click()
    await run('Ask Plan C to solve', 'impossible')
    await btn('Open full planner').click()
    await shot('planner', true)
    if (process.env.REPLAY_ONLY) {
      await btn('Change constraints').click()
      await dialog.getByRole('checkbox').uncheck()
      await btn('Done').click()
    }
    const base = await run('Run Plan C', 'verified')
    assert.equal(base.solution.valid, 168)
    assert.equal(base.solution.moves, 3)
    await shot('proposal', name === 'desktop')
    await btn('View L exits in 3D').click()
    await dialog.locator('.immersive-stage:not([data-engine=pending])').waitFor()
    await dialog.getByRole('button', { name: 'Jan 19', exact: true }).click()
    await dialog.getByRole('button', { name: 'See original', exact: true }).click()
    await dialog.getByRole('button', { name: 'See proposal', exact: true }).waitFor()
    await shot('planner-station', true)
    await dialog.getByRole('button', { name: 'See proposal', exact: true }).click()
    await close()
    await btn('Test another failure').click()
    await page.locator('.test-options button').filter({ hasText: 'Option 5' }).click()
    assert.match(await page.locator('#stress-test').innerText(), /8 of 14/)
    await shot('another-failure', true)
    await btn('EL610 on Jan 5 · A journey check fails').click()
    await btn('View report & trace').click()
    await dialog.locator('summary').filter({ hasText: 'Why this is the minimum' }).click()
    assert.equal(await dialog.locator('.proof tbody tr.delta td').last().innerText(), '6')
    await dialog.locator('summary').filter({ hasText: 'One more outage' }).click()
    assert.match(await dialog.locator('.modal-body').innerText(), /8 of 14/)
    await close()
    const extra = await run('Replan with outage', 'verified')
    assert.equal(extra.solution.moves, 4)
    assert.deepEqual(extra.state.faults, [{ id: 610, night: 5 }])
    await btn('Remove extra outage EL610 Jan 5').click()
    assert.equal(await page.locator('.working').count(), 0)
    await run('Run Plan C', 'verified')
    await page.getByLabel('Choose an equally minimal plan').selectOption('1')
    await btn('Original').click()
    assert.equal(await page.locator('.job-chip.new').count(), 0)
    await btn('Proposed').click()
    assert.equal(await page.locator('.job-chip.new').count(), 3)
    await page
      .locator('#operator')
      .fill('Keep EL610 on January 5. Find another solution without adding extra maintenance nights.')
    const second = await run('Replan', 'verified')
    assert.equal(second.solution.moves, 4)
    assert.deepEqual(second.state.locks, [610])
    await shot('revised', name === 'desktop')
    if (name === 'desktop') {
      await btn('View report & trace').click()
      const download = page.waitForEvent('download')
      await dialog.getByRole('button', { name: 'PDF', exact: true }).click()
      await (await download).saveAs(prefix + '/planner.pdf')
      await close()
    }
    await page.locator('table').getByRole('button', { name: 'Lock EL609', exact: true }).click()
    const impossible = await run('Run Plan C', 'impossible')
    assert.equal(impossible.solution.proposal, null)
    await shot('impossible')
    await btn('Reset plan').click()
    await page.locator('#operator').fill('Keep the uptown lift on the wrong day')
    await run('Run Plan C', 'clarify')
    await go('Replay')
    await shot('replay', true)
    await btn('Restart replay').click()
    assert.equal(await page.locator('.listed').count(), 1)
    await btn('Next change').click()
    assert.equal(await page.locator('.listed').count(), 2)
    await btn('Play').click()
    await btn('Pause').click()
    for (const [i, mins] of [
      [1, '150'],
      [2, '70'],
      [3, '30'],
    ]) {
      await page.locator('.story-tabs button').nth(i).click()
      assert.match(await page.locator('.big-count').innerText(), new RegExp(mins))
      await shot('replay' + i, i === 2 && name === 'desktop')
      if (i === 2) {
        await btn('Watch L exits in 3D').click()
        await dialog.locator('.immersive-stage:not([data-engine=pending])').waitFor()
        assert.match(await dialog.locator('.archive-readout').innerText(), /4 of 4/)
        await btn('Restart station replay').click()
        assert.match(await dialog.locator('.archive-readout').innerText(), /0 of 4/)
        await btn('Next station change').click()
        assert.match(await dialog.locator('.archive-readout').innerText(), /2 of 4/)
        await btn('Next station change').click()
        assert.match(await dialog.locator('.archive-readout').innerText(), /3 of 4/)
        await shot('archived-station', true)
        await btn('Play station replay').click()
        await btn('Pause station replay').click()
        await btn('Follow a rider').click()
        await btn('Pause ride').click()
        await page.getByLabel('Ride position').press('End')
        await page.getByText('Both platform lifts are blocked').waitFor()
        await btn('End ride').click()
        await page.getByLabel('Historical station time').press('End')
        assert.match(await dialog.locator('.archive-readout').innerText(), /0 of 4/)
        await close()
      }
    }
    await go('Evidence')
    await shot('evidence', true)
    await btn('View all 32').click()
    assert.equal(await page.locator('.evaluation-id').count(), 32)
    await btn('Source data').click()
    await page.getByLabel('Filter records').fill('EL610')
    assert.equal(await page.locator('.feed-list details').count(), 1)
    await shot('sources', name === 'desktop')
    if (name === 'desktop') {
      const feed = page.waitForResponse((r) => r.url().includes('/api/maintenance?kind=upcoming'))
      await btn('Refresh schedule').click()
      const result = await (await feed).json()
      console.log('Upcoming data', result.source, result.items?.length)
    }
    await btn('Use dark theme').click()
    await go('Challenge')
    await btn('Reset').click()
    await shot('dark', true)
    await btn('Run history').click()
    await dialog.locator('.history-list button').first().click()
    await dialog.getByText('Corrective action report').waitFor()
    await close()
    if (name === 'desktop') {
      await go('Planner')
      await shot('planner-dark', true)
      await go('Replay')
      await shot('replay-dark', true)
      await go('Evidence')
      await shot('evidence-dark', true)
      // Width sweeps should not generate 12 identical requests for live data.
      await page.route('**/api/arrivals', (route) =>
        route.fulfill({ json: { timestamp: Date.now(), trains: [], vehicles: [] } })
      )
      await page.route('**/api/maintenance?kind=outages', (route) =>
        route.fulfill({ json: { source: 'refresh', asOf: new Date().toISOString(), items: [] } })
      )
      for (const w of [320, 360, 390, 480, 690, 768, 900, 920, 1024, 1280, 1366, 1600]) {
        await page.setViewportSize({ width: w, height: 850 })
        for (const v of ['Challenge', 'Live station', 'Planner', 'Replay', 'Evidence']) {
          await go(v)
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
          if (overflow > 1) problems.push(['width', w, v, overflow])
        }
      }
    }
  } catch (e) {
    console.log('FAIL', name, e.message.slice(0, 600))
    problems.push([name, e.message.slice(0, 500)])
    await page.screenshot({ path: prefix + '/' + name + '-failure.png' }).catch(() => null)
  } finally {
    await context.close()
    await browser.close()
    await writeFile(prefix + '/audit.json', JSON.stringify({ details, issues, problems }, null, 2))
  }
}
for (const spec of [
  {
    name: 'desktop',
    width: 1440,
    height: 938,
    engine: chromium,
    channel: process.env.REAL_CHROME ? 'chrome' : undefined,
  },
  { name: 'phone', width: 390, height: 844, engine: webkit },
])
  if (!process.env.ONLY || process.env.ONLY === spec.name) await test(spec)
console.log(
  details.length + ' views checked',
  issues.length + ' views with axe violations',
  problems.length + ' other problems'
)
if (problems.length || issues.length) process.exitCode = 1
