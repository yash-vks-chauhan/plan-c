// Render the WebGL program itself in a local, isolated browser page.
// Recreate the gallery after making changes to artwork or camera tracks.
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const dest = process.env.SHOT_DIR || 'public/shots'
const width = Number(process.env.SHOT_WIDTH || 1280)
const height = Number(process.env.SHOT_HEIGHT || 720)
const program = await build({
  bundle: true,
  platform: 'browser',
  write: false,
  entryPoints: ['scripts/shots.ts'],
})
const browser = await chromium.launch(
  process.env.REAL_CHROME ? { channel: 'chrome' } : { args: ['--enable-unsafe-swiftshader'] }
)
const errors = []
try {
  await mkdir(dest, { recursive: true })
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text().slice(0, 1800))
      errors.push(m.text())
    }
  })
  await page.route('**/*', (r) => {
    const url = new URL(r.request().url())
    if (url.hostname !== 'scenes.invalid') return r.abort()
    if (url.pathname === '/')
      return r.fulfill({
        contentType: 'text/html',
        body: '<!DOCTYPE html><html><title>Plan C</title><body><canvas></canvas></body></html>',
      })
    if (['/city-v1.bin', '/districts-v3.bin'].includes(url.pathname))
      return r.fulfill({ path: 'public' + url.pathname })
    return r.abort()
  })
  await page.goto('http://scenes.invalid/')
  await page.addScriptTag({ content: program.outputFiles[0].text })
  const frames = await page.evaluate(() => window.initialize())
  for (const shot of frames) {
    if (process.env.SHOT_FILTER && !shot.id.match(new RegExp(process.env.SHOT_FILTER))) continue
    const image = await page.evaluate((shot) => window.capture(shot), shot)
    assert.match(image, /^data:image\/webp;base64,/)
    assert.equal(errors.length, 0)
    const bytes = Buffer.from(image.split(',')[1], 'base64')
    assert(bytes.length > 4500, 'Unexpectedly small frame at ' + shot.path)
    const output = dest + '/' + shot.path.split('/').pop()
    await writeFile(output, bytes)
    console.log(output, bytes.length)
  }
  await page.evaluate(() => window.teardown())
} finally {
  await browser.close()
}
