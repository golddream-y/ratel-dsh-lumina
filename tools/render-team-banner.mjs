/**
 * Bilingual README hero. Render with Node, Playwright + Chrome (macOS fonts),
 * ffmpeg and cwebp. Set LUMINA_PLAYWRIGHT_PATH to use an external installation.
 * Run from the repository root. Pass --gif to also encode the animated version.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.LUMINA_PLAYWRIGHT_PATH || 'playwright')
const output = 'assets/readme'
const scratch = '.local/diagnostics/2026-12-27-readme-hero'
mkdirSync(scratch, { recursive: true })
const encode = file => 'data:image/' + file.split('.').pop() + ';base64,' + readFileSync(file).toString('base64')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1902, height: 827 } })
  await page.setContent(`<!doctype html><meta charset="utf-8">
    <style>
      body { margin: 0; color: #101220; font-family: "Helvetica Neue", "PingFang SC", sans-serif; }
      img { position: absolute; inset: 0; }
      main { position: absolute; top: 132px; left: 88px; }
      header { display: flex; align-items: center; font-size: 38px; font-weight: 700; letter-spacing: -1.45px; }
      header img { position: static; width: 67px; margin: 0 13px 0 -5px; mix-blend-mode: multiply; }
      header span { font-weight: 550; color: #42495d; font-size: 35px; letter-spacing: -1px; margin-left: 13px; }
      h1 { margin: 28px 0 26px -4px; font: 900 98px/1.18 "Songti SC", serif; letter-spacing: -.02em; color: #0a0b14; }
      h1 i { display: inline-block; width: .31em; height: .31em; margin-left: .10em; box-sizing: border-box;
        border: .067em solid #ff6751; border-radius: 50%; vertical-align: -.015em; }
      p { margin: 0; font-size: 28px; line-height: 1.35; color: #434a62; letter-spacing: .1px; }
      :lang(en) h1 { margin: 31px 0 29px -3px; font: bold 93px/1.01 "Times New Roman", serif; letter-spacing: -.049em; }
      :lang(en) h1 i { width: .21em; height: .21em; margin-left: .05em; border-width: .05em; }
      :lang(en) p { font-size: 27px; letter-spacing: -.35px; }
    </style>
    <img alt="" src="${encode(output + '/team-glass.png')}">
    <main><header><img alt="" src="${encode('assets/brand/lumina-icon.webp')}">Ratel Lumina<span></span></header>
    <h1></h1><p></p></main>`)
  for (const lang of ['zh-CN', 'en']) {
    const bounds = await page.evaluate(async lang => {
      const zh = lang === 'zh-CN'
      document.documentElement.lang = lang
      document.querySelector('header span').textContent = zh ? '· 流光' : ''
      document.querySelector('h1').innerHTML = (zh ? '让重要的变化，<br>恰好被看见' : 'See what matters<br>as it happens') + '<i></i>'
      document.querySelector('p').textContent = zh ? '为 DeepSeek Harness 打造的开发体验增强套件' : 'A developer experience suite for DeepSeek Harness'
      await Promise.all([...document.images].map(i => i.decode()))
      await document.fonts.ready
      return document.querySelector('main').getBoundingClientRect().toJSON()
    }, lang)
    if (bounds.right > 768 || bounds.bottom > 532) throw Error('Unexpected font metrics for ' + lang)
    const poster = scratch + '/hero-' + lang + '.png'
    await page.screenshot({ path: poster })
    execFileSync('cwebp', ['-quiet', '-q', '95', '-sharp_yuv', poster, '-o', output + '/hero-' + lang + '-team.webp'])
    if (!process.argv.includes('--gif')) continue
    const dir = scratch + '/' + lang
    mkdirSync(dir, { recursive: true })
    await page.evaluate(lighting, encode(poster))
    for (let i = 0; i < 100; i++) {
      const data = await page.evaluate(i => window.frame(i / 100), i)
      writeFileSync(dir + '/' + String(i).padStart(3, '0') + '.png', Buffer.from(data, 'base64'))
    }
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '20', '-i', dir + '/%03d.png',
      '-filter_complex', 'split[a][b];[a]palettegen=reserve_transparent=1[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle',
      '-frames:v', '100', '-gifflags', '+transdiff', '-loop', '0', output + '/hero-' + lang + '-team.gif'])
    console.log('Rendered', lang)
  }
} finally {
  await browser.close()
}

// The illustration stays still. Specular reflections follow the painted folds,
// measured by arc length so the light travels smoothly through tight turns.
async function lighting(poster) {
  const base = new Image()
  base.src = poster
  await base.decode()
  const canvas = document.createElement('canvas')
  canvas.width = 1380
  canvas.height = 600
  const g = canvas.getContext('2d', { alpha: false })
  g.scale(canvas.width / base.width, canvas.height / base.height)
  g.imageSmoothingQuality = 'high'
  const curve = d => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    p.setAttribute('d', d)
    const length = p.getTotalLength()
    return { p, length, shape: new Path2D(d) }
  }
  const ribbon = curve('M-8 501 C175 588 288 609 447 696 S750 819 933 683 S1084 499 1168 439')
  const edge = curve('M-8 739 C214 471 420 811 714 777 C891 756 1020 693 1168 439')
  const branches = [
    curve('M1276 308 C1400 287 1437 147 1596 173'),
    curve('M1295 348 C1440 346 1452 277 1596 296'),
    curve('M1293 394 C1431 394 1474 434 1596 424'),
    curve('M1278 436 C1415 475 1438 569 1596 553'),
  ]
  const hub = [1194, 369]
  const orbs = [[838, 228], [836, 318], [834, 407], [832, 497]]
  const tau = Math.PI * 2
  function glint(x, y, rx, ry, rotation, power) {
    g.save()
    g.translate(x, y)
    g.rotate(rotation)
    g.scale(rx, ry)
    const gradient = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    gradient.addColorStop(0, 'white')
    gradient.addColorStop(.23, 'rgba(255,251,246,.73)')
    gradient.addColorStop(1, 'rgba(255,251,246,0)')
    g.globalAlpha = power
    g.fillStyle = gradient
    g.fillRect(-1, -1, 2, 2)
    g.restore()
  }
  function travel({ p, length, shape }, progress, width) {
    if (progress < 0 || progress > 1) return
    const s = length * progress
    const { x, y } = p.getPointAtLength(s)
    const a = p.getPointAtLength(s - 3)
    const b = p.getPointAtLength(s + 3)
    const angle = Math.atan2(b.y - a.y, b.x - a.x)
    const fade = Math.min(1, progress * 8, (1 - progress) * 8)
    const dx = Math.cos(angle) * width
    const dy = Math.sin(angle) * width
    const gradient = g.createLinearGradient(x - 5 * dx, y - 5 * dy, x + 3 * dx, y + 3 * dy)
    gradient.addColorStop(0, 'rgba(125,173,253,0)')
    gradient.addColorStop(.4, 'rgba(139,199,255,.46)')
    gradient.addColorStop(.61, 'rgba(255,255,255,.95)')
    gradient.addColorStop(1, 'rgba(255,204,183,0)')
    g.save()
    g.strokeStyle = gradient
    g.lineWidth = width * .82
    g.globalAlpha = .55 * fade
    g.stroke(shape)
    g.lineWidth = width * .115
    g.globalAlpha = .95 * fade
    g.stroke(shape)
    g.restore()
    glint(x, y, width * 3.1, width, angle, .84 * fade)
    glint(x, y, width, width * .16, angle, fade)
  }
  window.frame = phase => {
    g.globalCompositeOperation = 'source-over'
    g.drawImage(base, 0, 0)
    g.globalCompositeOperation = 'screen'
    const cycle = phase * 2
    travel(ribbon, (cycle + .13) % 1 / .59, 37)
    travel(edge, (cycle + .04) % 1 / .58, 20)
    const theta = tau * phase
    for (const angle of [theta, theta + Math.PI]) {
      glint(hub[0] + 99 * Math.cos(angle), hub[1] + 98 * Math.sin(angle), 54, 18, angle + Math.PI / 2, .94)
    }
    branches.forEach((path, i) => {
      const time = (cycle + .5 - i * .044) % 1
      travel(path, time / .32, 17)
      const arrival = Math.max(0, 1 - Math.abs(time - .33) * 10)
      if (arrival) glint(1601, path.p.getPointAtLength(path.length).y, 34, 46, 0, .83 * arrival)
      const [x, y] = orbs[i]
      const angle = theta + i * 1.7
      glint(x + 11 * Math.cos(angle), y + 11 * Math.sin(angle), 12, 9, angle, .88)
    })
    return canvas.toDataURL().split(',')[1]
  }
}
