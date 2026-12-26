// Recompose the real interactive scene into repository and social covers.
// Run against a local production server, or pass DEMO_URL.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const site = process.env.DEMO_URL || 'http://127.0.0.1:3217'
const dest = process.env.ART_DIR || 'output/art'
await mkdir(dest, { recursive: true })
const browser = await chromium.launch(
  process.env.REAL_CHROME ? { channel: 'chrome' } : { args: ['--enable-unsafe-swiftshader'] }
)
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 840 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  })
  const base = site.split('#')[0]
  await page.goto(base + '#ride', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.locator('[data-engine="webgl"] .world canvas[data-split="row"]').waitFor({ timeout: 60000 })
  await page.evaluate(() => document.fonts.ready)
  const mask = await page.addStyleTag({ content: '.shot-labels{visibility:hidden}' })
  const rect = await page.locator('.premiere .exhibit').boundingBox()
  for (const [i, suffix] of ['before', 'after'].entries()) {
    const shot = await page.screenshot({
      clip: { x: rect.x + i * (rect.width / 2), y: rect.y, width: rect.width / 2, height: rect.height },
    })
    const webp = await page.evaluate(async (png) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + png
      await image.decode()
      const c = document.createElement('canvas')
      c.width = image.naturalWidth
      c.height = image.naturalHeight
      c.getContext('2d').drawImage(image, 0, 0)
      return c.toDataURL('image/webp', 0.86).split(',')[1]
    }, shot.toString('base64'))
    await writeFile(dest + '/ride-' + suffix + '.webp', Buffer.from(webp, 'base64'))
  }
  await mask.evaluate((node) => node.remove())
  await page.goto(base + '#challenge', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page
    .locator('.immersive-stage:not(.premiere):not([data-engine=pending])')
    .waitFor({ timeout: 60000 })
  assert.equal(
    await page.locator('.immersive-stage').getAttribute('data-engine'),
    'webgl',
    'A WebGL2 browser is required for cover art.'
  )
  await page.getByRole('button', { name: /EL610 L platform/ }).click()
  await page.mouse.move(1, 1)
  await page.evaluate(() => document.activeElement?.blur())
  await page.addStyleTag({
    content: [
      'nextjs-portal,.masthead,.mission,.station-top,.station-tools,.board-status,.app-footer,.orbit-hint,.lens-tools,.skip{display:none!important}',
      'html,body{margin:0;overflow:hidden;width:100vw;height:100vh}',
      '.simulation-page,.immersive-stage{display:block;width:100vw;height:100vh;min-height:0;border:0}',
      '.immersive-stage{background:radial-gradient(ellipse at 66% 50%,#294358 0,#152b40 37%,#0b1828 65%,#08111d 92%)}',
      '.immersive-stage::before{background-size:28px 28px;opacity:.7}',
      '.immersive-stage::after{opacity:.7}',
      '.immersive-stage .exhibit{position:absolute;left:585px;top:57px;width:1010px;height:724px}',
      '.world{inset:0}.exhibit::after{bottom:3%}',
      '.immersive-stage .pin{font-size:17px;width:94px;height:35px;border-radius:8px;gap:6px;border-width:2px;box-shadow:0 5px 14px #07131add}',
      '.pin svg{width:16px;height:16px}',
      '.poster{position:absolute;z-index:4;left:76px;top:109px;pointer-events:none;color:#f4f7fa}',
      '.poster .lockup{display:flex;align-items:center;gap:26px;font:820 120px/1 var(--display);letter-spacing:-8px}',
      '.poster img{width:105px;height:105px}',
      '.poster h1{font:695 65px/1.14 var(--display);letter-spacing:-3px;margin-top:78px}',
      '.poster em{color:#ffd064;font-style:normal}',
      '.poster small{display:flex;align-items:center;gap:17px;color:#bac8d9;font:500 20px/1 var(--mono);letter-spacing:1.9px;text-transform:uppercase;margin-top:113px}',
      '.poster small i{display:block;background:#71e8c3;width:51px;height:5px;border-radius:5px}',
      'body.thumb .poster{top:49px;left:0;width:100%;text-align:center}',
      'body.thumb .poster .lockup{justify-content:center;font-size:154px;gap:33px}',
      'body.thumb .lockup img{width:139px;height:139px}',
      'body.thumb .poster h1,body.thumb .poster small{display:none}',
      'body.thumb .immersive-stage{background:radial-gradient(ellipse at 50% 54%,#335771 0%,#14293b 49%,#0b1726 74%,#070f1d 97%)}',
      'body.thumb .immersive-stage .exhibit{left:160px;top:215px;width:1180px;height:750px}',
      'body.thumb .immersive-stage .pin{width:103px;height:40px;font-size:19px}',
    ].join(''),
  })
  await page.evaluate(async () => {
    const title = document.createElement('div')
    title.className = 'poster'
    title.innerHTML =
      '<div class="lockup"><img alt="" src="/mark.svg">Plan C</div><h1>What happens<br>when your<br><em>backup plan</em> fails?</h1><small><i></i> NYC &nbsp; / &nbsp; 14 St &amp; 6 Av</small>'
    document.body.append(title)
    await Promise.all([document.fonts.ready, title.querySelector('img').decode()])
  })
  for (const thumb of [false, true]) {
    if (thumb) {
      await page.setViewportSize({ width: 1500, height: 1000 })
      await page.evaluate(() => document.body.classList.add('thumb'))
    }
    await page.waitForFunction(
      (width) => document.querySelector('.world canvas').width === width,
      thumb ? 1180 : 1010
    )
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    )
    await page.screenshot({ path: dest + '/' + (thumb ? 'thumbnail' : 'cover') + '.png' })
  }
} finally {
  await browser.close()
}
