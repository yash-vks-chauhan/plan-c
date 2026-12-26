// Render the application's original SVG illustration and typography as
// share graphics. Requires the app running at DEMO_URL and Playwright Chromium.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
const base = process.env.DEMO_URL || 'http://127.0.0.1:3217'
await mkdir('output/art', { recursive: true })
const b = await chromium.launch()
try {
  for (const wide of [false, true]) {
    const page = await b.newPage({
      viewport: wide ? { width: 1600, height: 840 } : { width: 1500, height: 1000 },
      reducedMotion: 'reduce',
    })
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await page.locator('html[data-ready=true]').waitFor()
    await page.getByRole('button', { name: /EL610 L platform/ }).click()
    await page.mouse.move(1, 1)
    await page.evaluate(async (wide) => {
      const art = document.querySelector('.station-art').cloneNode(true)
      art.querySelectorAll('.highlighted').forEach((x) => x.classList.remove('highlighted'))
      const style = document.createElement('style')
      style.textContent = [
        'nextjs-portal{display:none!important}body{margin:0;color:white;background:#0c172b;overflow:hidden}',
        '.poster{background-image:radial-gradient(ellipse at 60% 60%,#224871 0%,#112743 47%,#0b1426 95%);position:relative;isolation:isolate;width:100vw;height:100vh;overflow:hidden}',
        '.poster::before{content:"";position:absolute;inset:0;background-image:linear-gradient(#adcfff0c 1px,transparent 1px),linear-gradient(90deg,#adcfff0c 1px,transparent 1px);background-size:54px 54px;mask-image:radial-gradient(#000 44%,#0001)}',
        '.poster .wordmark{font:830 138px/1 var(--display);letter-spacing:-9px;display:flex;align-items:center;gap:33px;color:white}',
        '.poster .wordmark img{height:128px;width:128px;box-shadow:0 8px 40px #06204455;border-radius:34px}',
        '.poster .station-art{position:absolute;width:1150px;left:175px;top:278px;filter:drop-shadow(0 28px 17px #030e1c2e)}',
        '.poster .station-art .asset-callout{font-size:24px;border-width:2px}',
        '.poster .asset-callout>svg{width:26px;height:26px}',
        '.poster .words{position:absolute;left:0;right:0;top:45px;display:grid;justify-items:center;z-index:2}',
        '.poster h1{font:660 52px/1.2 var(--display);letter-spacing:-2.3px;max-width:none;text-wrap:balance;margin-top:27px}',
        '.poster em{font-style:normal;color:#64e4cf}',
        '.poster .rails{display:flex;align-items:center;gap:38px;font:500 25px/1 var(--mono);color:#b4d0fa;position:absolute;bottom:55px;left:72px;letter-spacing:2px}',
        '.rail{width:105px;height:6px;background:#62e3cf;position:relative;border-radius:30px}',
        '.rail:before,.rail:after{content:"";position:absolute;width:19px;height:19px;border-radius:50%;background:#0d182a;top:-7px;border:4px solid #62e3cf}',
        '.rail:after{right:0}',
        '.poster.wide .words{left:72px;right:auto;top:124px;justify-items:start}',
        '.poster.wide h1{width:538px;font-size:62px;line-height:1.18;margin-top:75px;letter-spacing:-2.8px;text-wrap:initial}',
        '.poster.wide .station-art{width:1025px;top:120px;left:575px}',
        '.poster.wide .station-art .asset-callout{font-size:19px}',
        '.poster.wide .wordmark{font-size:124px}',
        '.poster.wide .wordmark img{height:112px;width:112px}',
      ].join('')
      document.head.append(style)
      const poster = document.createElement('div')
      poster.className = 'poster' + (wide ? ' wide' : '')
      poster.innerHTML =
        '<div class="words"><div class="wordmark"><img src="/mark.svg" alt="">Plan C</div><h1>What happens when your <em>backup plan</em> fails?</h1></div>' +
        (wide ? '<div class="rails"><span class="rail"></span>NYC TRANSIT LAB</div>' : '')
      if (wide)
        poster.querySelector('h1').innerHTML = 'What happens<br>when your<br><em>backup plan</em> fails?'
      poster.append(art)
      document.body.append(poster)
      await document.fonts.ready
      await poster.querySelector('img').decode()
    }, wide)
    await page
      .locator('.poster')
      .screenshot({
        path: 'output/art/' + (wide ? 'cover' : 'thumbnail') + '.png',
        animations: 'disabled',
      })
    await page.close()
  }
} finally {
  await b.close()
}
