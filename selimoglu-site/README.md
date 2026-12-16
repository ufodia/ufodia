# Selimoglu Idea Foundry

Static bilingual portfolio for https://selimoglu.org/. English lives at `/`; Turkish at `/tr/`. Both contain complete visible HTML, reciprocal language alternatives and self canonical URLs. Language follows the URL, not a saved browser preference. Old `?lang=en/tr` links remain supported by the enhancement script.

## Source and preview

Edit `src/page.html` for bilingual content, `src/opening.css` for first-screen styles and motion, and `src/atelier.css` for the catalogue and supporting sections. Change project behaviour in `src/site.js` and the light field in `src/light.js`. The chapter transitions and motion control live in `src/story.js`. The build uses Python 3.10+ and its standard library. From this directory on Windows, build and serve only the packaged files in a new temporary directory.

```powershell
$preview = Join-Path $env:TEMP ("foundry-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $preview | Out-Null
python -B tools/build-site.py
python -B tools/package-site.py --output "$preview/site.zip"
python -m zipfile -e "$preview/site.zip" "$preview/public"
python -m http.server 8765 --bind 127.0.0.1 --directory "$preview/public"
```

Open `http://127.0.0.1:8765/tr/` and `http://127.0.0.1:8765/`. Check each language link, project fragment, the 7 December archive and the return link. A local preview and a source push leave production untouched. This directory is the canonical Windows source. The older standalone `buy_me_coffee/selimoglu-site` folder is historical.

The build writes `index.html`, `tr/index.html`, `assets/atelier-light-v2.css`, `assets/studio-light-v3.js`, `sitemap.xml`, `robots.txt` and `llms.txt`. The opening styles and compact menu travel with the HTML. The shared stylesheet follows the first section. The shared script is deferred. The builder counts real project panels, hosted demos and skill entries for `{projects}`, `{demos}` and `{skills}`. Update the explicit sitemap dates on content changes. Version shared assets when replacing a published copy.

## Design and motion

The opening follows one everyday question through observation, an experiment and a published tool. Scroll from a sphere of light to a signal, then to the changed cell in Sheet Sentry and finally the studio mark. The mark comes from the same local SVG in the masthead and the particle field. Open /#skills or /tr/#skills for the complete skills collection. Each bilingual skill panel pairs an original inline SVG in src/page.html with a worked example. The short sequences in src/atelier.css start on entry and respect the motion control and system preference. Decision Recheck belongs to both the skills and demos collections.

The page uses a native sticky stage. Four ordinary anchors support forwards and backwards navigation without taking over scroll input. Brief easing lets the nearest scene resolve when scrolling stops between chapters. WebGL 2 paints the particles and a second pass adds a glow. The canvas stops drawing off screen or on a hidden tab. A small early WebP precedes the renderer. If the browser reports a major rendering cost, loses WebGL or takes over 90 ms per frame four times in a row, the story fades between four local illustrations. Pause, tab visibility and chapter-stage visibility changes reset the timing samples. Offline still generation can continue to use software WebGL. Pause, reduced motion, very short viewports and script-free visits use a stacked layout. With scripts disabled all project details remain accessible. Fonts, thumbnails and artwork come from this repository.

Test the four chapter links by keyboard and by touch. Tab from a selected chapter to its action, pause and resume in the middle, then scroll to the catalogue and back. Filter by topic and text in both languages, navigate projects and check the URL, matching panel, source link and image dialog. Press Escape and verify that focus returns. Follow the archive excerpt and try both puzzle readings. Recheck with reduced motion, WebGL blocked and scripts disabled.

Generated assets are checked in. To refresh them, use `python -B tools/engrave.py` for the three project drawings and `python -B tools/build-wordmark.py` for the wordmark subset (fontTools with WOFF2 support). For the small texture, touch icon, story stills and bilingual social previews run `node tools/render-light.cjs` with Chrome installed. The renderer uses playwright-core 1.66.0, which can be installed in a separate tools directory with NODE_PATH pointing to its node_modules. The earlier orbit renderer is retained for historical recovery.

## Images

PNG masters, full-size lossless project WebPs and editorial art sources are retained for recovery. The three project entry points use original vector drawings. The original stays available in each project’s dialog. Only referenced delivery files are published. `tools/optimize-previews.py` uses Pillow to regenerate 480/800px previews, comparing lossy and lossless encodings and retaining the smaller result. Decision Recheck and Handrail use their compact full original instead of the larger 800px candidate. The full original remains available in the zoom dialog. See `ASSETS.md` for provenance and the social-card renderer.

## Publication

```powershell
python tools/build-site.py
python tools/package-site.py --output site-release.zip
```

After explicit release approval and a fresh backup, upload the reviewed ZIP to the cPanel document root and extract it there. It contains only public pages, discovery files and referenced assets; assets precede HTML. It excludes `src/`, `tools/`, documentation, PNG masters and unused derivatives. Preserve `nope/`, ownership verification files, `assets/site-v3.js`, `assets/site-v4.js`, `assets/site-v5.js`, `assets/site-v6.js`, `assets/site-v7.js`, `assets/site-v8.js`, `assets/site-v9.js`, `assets/site-v10.js`, `assets/site-v11.js`, `assets/site-v12.js`, `assets/plates-v1.js`, `assets/site-v13.js`, `assets/plates-v2.js`, `assets/site-v14.js`, `assets/plates-v3.js`, `assets/plates-v4.js`, `assets/site-v15.js` and unrelated server configuration. Cached older HTML may still request those script versions. The server already provides gzip and one-week image caching; no server configuration change is required. The font files are new: after the first deployment, check that `.woff2` is served as `font/woff2`, and change the versioned file name rather than overwriting a font behind a cached URL.

`BingSiteAuth.xml` is Bing's public site-verification file. Keep it at the production document root; the packaging script includes it when present. It preserves Bing ownership across future deployments without connecting the Search Console account.

The separately reviewed `.htaccess` preserves the existing cPanel PHP handler, redirects HTTP requests for the main hostname to HTTPS (except ACME validation), and sets one-day HSTS without subdomain or preload commitments. Apply this file separately after comparing the current server rules; the content ZIP must not overwrite server configuration. Roll back only the marked Selimoglu HTTPS block if routing fails, and verify `/`, `/tr/`, assets and ownership files from a fresh HTTPS request.

After deployment, verify public HTML/asset hashes and MIME types, both languages, mobile/desktop interactions and PageSpeed results. Submit the production sitemap in Search Console and inspect changed public URLs. Keep sources, assets and recovery scripts integrated into GitHub `main` and record its remote SHA.

## Search and AI discovery

The build publishes accurate WebSite, Organization and project ItemList JSON-LD, a four-URL sitemap and compact `llms.txt` navigation aid. The latter is a community convention, not a search-engine requirement. The robots wildcard policy preserves previous default crawler access while excluding `nope/`; it does not separately change training-crawler policy. No fabricated services, reviews, ratings, legal identity, SearchAction or agent capabilities are declared. Crawl eligibility and valid structured data do not guarantee indexing, ranking or AI citations.

See [the 2026-11-15 search visibility check](SEARCH-VISIBILITY-2026-11-15.md) for verified Bing setup, sitemap processing and actual ChatGPT, Bing Copilot Search and Perplexity observations. Keep brand discovery separate from retrieval after explicitly supplying the domain.

Social preview metadata is in initial HTML with a 1200×630 image for each language (`light-en.jpg` and `light-tr.jpg`). Application-specific preview tests remain pending account sign-in at the user's request; do not report them as completed.

## December archive

Maintain the two articles in `archive/7december/index.html` and `tr/arsiv/7december/index.html`. The standard build incorporates the paired excerpts and stylesheet from `src/december-note*`. The two standalone essays share `assets/december-light.css`. The calendar in `assets/december-plate.svg` is original artwork. To regenerate the two sharing images using Chrome and playwright-core, run `node tools/render-december-cards.cjs`. Both JPEGs are checked in.

On 13 December 2026 the full release brought the 15-project catalogue, 3D selector and bilingual essay together. The archive preview uses two SVG layers and a glass reflection controlled by `assets/escapement-v1.js`. Reduced motion and unavailable layers retain the original illustration. Archive navigation opens `#archive-note` first. The historical `#archive` destination still reaches the GitHub selection.

Use the full build and packaging commands above for every release. Packaging checks both catalogues and the two article links. Verify chapter navigation survives WebGL loss, the mobile menu opens the essay, and both article routes return to the correct locale. Keep a fresh server backup outside the document root. Restore only affected files from that backup if needed. The old 13-project archive packager is retired. The historical source remains available at `22687adba0a90cab00a9d52ed6bf1c8cc6d06ba4` for recovery only.
