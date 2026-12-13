# Selimoglu Idea Foundry

Static bilingual portfolio for https://selimoglu.org/. English lives at `/`; Turkish at `/tr/`. Both contain complete visible HTML, reciprocal language alternatives and self canonical URLs. Language follows the URL, not a saved browser preference. Old `?lang=en/tr` links remain supported by the enhancement script.

## Source and preview

Edit `src/page.html` for bilingual content, `src/opening.css` for first-screen styles and motion, and `src/atelier.css` for the catalogue and supporting sections. Change project behaviour in `src/site.js` and the model in `src/orbit.js`. The build uses Python 3.10+ and its standard library. From this directory on Windows, build and serve only the packaged files in a new temporary directory.

```powershell
$preview = Join-Path $env:TEMP ("foundry-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $preview | Out-Null
python -B tools/build-site.py
python -B tools/package-site.py --output "$preview/site.zip"
python -m zipfile -e "$preview/site.zip" "$preview/public"
python -m http.server 8765 --bind 127.0.0.1 --directory "$preview/public"
```

Open `http://127.0.0.1:8765/tr/` and `http://127.0.0.1:8765/`. Check each language link, project fragment, the 7 December archive and the return link. A local preview and a source push leave production untouched. This directory is the canonical Windows source. The older standalone `buy_me_coffee/selimoglu-site` folder is historical.

The build writes `index.html`, `tr/index.html`, `assets/atelier-v1.css`, `assets/studio-v1.js`, `sitemap.xml`, `robots.txt` and `llms.txt`. The opening styles and compact menu travel with the HTML. The shared stylesheet follows the first section. The shared script is deferred. The builder counts real project panels, hosted demos and skill entries for `{projects}`, `{demos}` and `{skills}`. Update the explicit sitemap dates on content changes. Version shared assets when replacing a published copy.

## Design and motion

The folded blue S is echoed by one continuous band. A fixed sculpture would let visitors look at the art. The interactive version lets them use it to browse software. Five curves with three variations each give each of the 15 current projects a distinct shape. Each transition interpolates position and normal buffers on a single indexed mesh. The shader calculates the ridges and reflections locally. The model has 17,472 triangles, a single draw per active frame and a maximum drawing buffer of 1280 by 1070. The introduction settles after 4.55 seconds. Offscreen scenes and hidden tabs stop drawing. Reduced motion suppresses automatic movement and interpolated transitions.

The first screen uses Instrument Sans and one preloaded font. WebGL initialization follows first contentful paint in supporting browsers. Canvas 2D can project the current form after context loss. A local WebP covers script-free browsing. Project screenshots and the clock enhancement load near their sections. Both languages retain project questions, demo or installation links, source links, screenshot links and archive navigation in plain HTML.

Test arrows, Home/End, horizontal drag, keyboard selection from the grid and a quick sequence of inputs. Check that the project title, category and external link all follow the selection. Open a project, filter by name or topic in either language, navigate filtered results, enlarge an image and press Escape. Verify focus returns, the native selector works on a phone and the mobile menu closes. Repeat with reduced motion, no WebGL and JavaScript disabled. The root accessibility review predates this design.

`tools/render-orbit.cjs` rebuilds the checked-in script-free still, touch icon and English and Turkish sharing cards from the model and vector logo. Optional regeneration uses Node, Chrome and `playwright-core` (tested with 1.66.0). Install that package in a separate tools directory, point `NODE_PATH` to its `node_modules` and run `node tools/render-orbit.cjs`. This step is unnecessary for an ordinary build. Earlier plate sources remain for recovery only.

## Images

PNG masters, full-size lossless project WebPs and editorial art sources are retained for recovery. The featured project links use three 480-pixel WebP screenshots. The original stays available in each project’s dialog. Only referenced delivery files are published. `tools/optimize-previews.py` uses Pillow to regenerate 480/800px previews, comparing lossy and lossless encodings and retaining the smaller result. Decision Recheck and Handrail use their compact full original instead of the larger 800px candidate. The full original remains available in the zoom dialog. See `ASSETS.md` for provenance and the social-card renderer.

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

Social preview metadata is in initial HTML with a 1200×630 image for each language (`orbit-en.jpg` and `orbit-tr.jpg`). Application-specific preview tests remain pending account sign-in at the user's request; do not report them as completed.

## December archive

Maintain the two articles in `archive/7december/index.html` and `tr/arsiv/7december/index.html`. The standard build incorporates the paired excerpts and stylesheet from `src/december-note*`. The two standalone essays share `assets/december-orbit.css`. The calendar in `assets/december-plate.svg` is original artwork. To regenerate the two sharing images using Chrome and playwright-core, run `node tools/render-december-cards.cjs`. Both JPEGs are checked in.

On 13 December 2026 the full release brought the 15-project catalogue, 3D selector and bilingual essay together. The archive preview uses two SVG layers and a glass reflection controlled by `assets/escapement-v1.js`. Reduced motion and unavailable layers retain the original illustration. Archive navigation opens `#archive-note` first. The historical `#archive` destination still reaches the GitHub selection.

Use the full build and packaging commands above for every release. Packaging checks both catalogues and the two article links. Verify the grid selection survives WebGL loss, the mobile menu opens the essay, and both article routes return to the correct locale. Keep a fresh server backup outside the document root. Restore only affected files from that backup if needed. The old 13-project archive packager is retired. The historical source remains available at `22687adba0a90cab00a9d52ed6bf1c8cc6d06ba4` for recovery only.
