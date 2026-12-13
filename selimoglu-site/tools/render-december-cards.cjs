'use strict';

// node tools/render-december-cards.cjs [selimoglu-site]
// Requires playwright-core and Chrome. Only the bundled artwork and fonts are rendered.
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright-core');

const assets = path.join(path.resolve(process.argv[2] || path.join(__dirname, '..')), 'assets');
const embed = (file, mime) => 'data:' + mime + ';base64,' + fs.readFileSync(path.join(assets, file)).toString('base64');
const headings = {
  tr: ['ATÖLYE ARŞİVİ', 'Bir geri<br>sayımın', 'ardından.'],
  en: ['STUDIO ARCHIVE', 'After the', 'countdown.']
};

function layout(lang) {
  const [edition, lead, accent] = headings[lang];
  return `<!doctype html><html lang="${lang}"><meta charset="UTF-8">
  <style>
  @font-face{font-family:Fraunces;src:url(${embed('fonts/fraunces-v1.woff2', 'font/woff2')});font-weight:100 700}
  @font-face{font-family:Instrument;src:url(${embed('fonts/instrument-sans-v1.woff2', 'font/woff2')});font-weight:400 700}
  body{margin:0;width:1200px;height:630px;background:radial-gradient(ellipse at 77% 44%,#2f4763,#142338 34%,#08121f 74%);color:#f3f0e8;font-family:Instrument,sans-serif}
  body::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#d3e8fc0c 1px,transparent 1px),linear-gradient(#d3e8fc0c 1px,transparent 1px);background-size:52px 52px;mask-image:radial-gradient(ellipse 42% 66% at 81% 49%,black 5%,transparent 99%)}
  header,footer,section{position:absolute;left:72px}
  header,footer,.issue{display:flex;align-items:center}
  header{top:51px;gap:13px;font-weight:650;font-size:28px;line-height:1;letter-spacing:-.045em}
  small{display:block;margin-top:6px;font-size:13px;font-weight:500;letter-spacing:.17em}
  section{top:50%;transform:translateY(-45%)}
  .issue{gap:15px;color:#d6ee79;font:600 17px/1.35 Instrument,sans-serif;letter-spacing:.11em}
  .issue::before{content:"";width:39px;height:2px;background:currentColor}
  h1{font:390 107px/.94 Fraunces,serif;letter-spacing:-.053em;margin:25px 0 0}
  html[lang=en] h1{font-size:97px;line-height:1.02}
  strong{font-weight:inherit;color:#d6ee79}
  footer{bottom:51px;gap:22px;font-size:22px;font-weight:550}
  i{width:45px;height:1px;background:#8591a2}
  time{color:#c7d3de;font-size:18px;letter-spacing:.07em}
  .dial{position:absolute;right:0;top:31px;width:621px;height:auto}
  </style>
  <header><img alt="" src="${embed('foundry-mark-v3.svg','image/svg+xml')}" width="58" height="58"><div>Selimoglu<small>IDEA FOUNDRY</small></div></header>
  <section><div class="issue">${edition} &nbsp; / &nbsp; 7DECEMBER.ORG</div>
  <h1>${lead}<br><strong>${accent}</strong></h1></section>
  <img class="dial" src="${embed('december-plate.svg','image/svg+xml')}" alt="">
  <footer>Yusuf Selimoğlu<i></i><time>2011 — 2012</time></footer></html>`;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.route('**/*', route => route.abort());
    for (const lang of Object.keys(headings)) {
      await page.setContent(layout(lang));
      await page.evaluate(async () => {
        await Promise.all(Array.from(document.images, image => image.decode()));
        await document.fonts.ready;
        if (!document.fonts.check('390 100px Fraunces') || !document.fonts.check('550 22px Instrument'))
          throw new Error('Missing local font');
        const rect = tag => document.querySelector(tag).getBoundingClientRect();
        if (rect('section').right > rect('.dial').left + 28 ||
            rect('section').bottom > rect('footer').top - 15 ||
            rect('section').top < rect('header').bottom + 15)
          throw new Error('Share card collision');
      });
      const file = path.join(assets, 'december-' + lang + '.jpg');
      await page.screenshot({ path: file, type: 'jpeg', quality: 93 });
      console.log(file, fs.statSync(file).size, 'bytes');
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
