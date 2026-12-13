# Selimoglu Idea Foundry

Static bilingual portfolio for https://selimoglu.org/. English lives at `/`; Turkish at `/tr/`. Both contain complete visible HTML, reciprocal language alternatives and self canonical URLs. Language follows the URL, not a saved browser preference. Old `?lang=en/tr` links remain supported by the enhancement script.

## Source and preview

Edit `src/page.html` for content/styles and `src/site.js` plus `src/plates.js` for interactions, then run:

```powershell
python tools/build-site.py
python -m http.server 8765 --bind 127.0.0.1
```

The build embeds the first scene from the two JavaScript source files in each homepage. The compact menu initializes directly after the header, before any external script. Keep the previously published `assets/plates-v4.js` and `assets/site-v15.js` on the server for cached pages. When testing, delay external scripts and fonts separately and check the header, controls and first scene for layout shifts.

The build uses only Python's standard library. It generates `index.html`, `tr/index.html`, `sitemap.xml`, `robots.txt` and `llms.txt`. Do not edit generated files directly. Copy may cite the collection's size as `{projects}`, `{demos}` and `{skills}`; the build counts the project panels, hosted demos and skill entries and inserts the results, so the numbers cannot drift. When publishing content changes, update the sitemap's explicit last-modified date in the build script. Preview both `/` and `/tr/`.

This repository directory is the canonical source. The earlier standalone `buy_me_coffee/selimoglu-site` folder is a historical copy, not a publication source.

Project search works across both languages. Category filters, keyboard selection, project fragment links and native screenshot dialogs enhance the HTML. Without JavaScript, every project, screenshot, demo/source link and language link remains available. Public demo scopes and synthetic examples are described in each panel.

## Design and motion

The ruled marks above each section echo the plate engravings. The header links to the archive and tracks the visible section. Entrances begin when an element reaches the viewport, including the selected project after a long jump. Leaving and returning to a section replays its entrance. The process image stays visible even if scroll observation is unavailable. The Canvas fallback rotates the plates as the stack crosses the viewport. The route transition is a progressive enhancement for supported same-origin navigations. For keyboard testing, follow a plate to its project, switch entries, then open and dismiss a screenshot. Check both motion preferences.


The opening view uses one projected metal plate per real project. The folded S and chartreuse accent come from the existing Foundry mark. A static frontispiece would introduce the studio but keep discovery a scroll away. The stack links directly to each project's question, demo or setup guide and source. Project numbers in the index correspond to the selector. Instrument Sans sets the headlines and body, Fraunces the questions and display accents. Both are self-hosted with local fallbacks. See ASSETS.md for font and image sources.

After the opening twist, scrolling fans the plates into a wheel and lays them out in a selectable index. The stack lid carries the selected number and name. Compact layouts offer a native project names menu above the numbered plates. It lists every project alongside its plate number. Larger plates carry the project name as well. Use **Project grid** or **Proje dizini** to switch without scrolling. When the plates are still in their circular spread, the switch finishes opening the index. Hover or keyboard focus catches a reflection on one plate. Only the chartreuse plate represents the selected project. Arrow keys, arrow buttons, Home/End, a horizontal swipe or picking a numbered plate update the selected question, description and catalogue link. The preview links directly to the demo, practice page or installation guide from the same project panel as the search index. Navigation below a project steps through the filtered results, including on phones, with keyboard focus restored to the new heading. The transformation follows native scrolling and reverses on the way up. With reduced motion, the two views switch by explicit choice only.

The WebGL 2 renderer in `src/plates.js` draws on demand, reuses a single bevelled mesh and a monochrome atlas and stops when hidden. When WebGL is unavailable or lost, Canvas 2D projects the same model and reuses the grid, selection and controls. If the renderer itself is missing, catalogue links and navigation remain available. Without JavaScript, visitors see the original titanium sculpture and can browse every project by anchor. The compact navigation on small screens supports keyboard input, and the catalogue switches to a native picker.

The renderer has a budget of 15 opaque draws per frame, one per project, with no extra lighting passes or particles. Its three mesh levels use 10, 7 or 5 segments per corner (528, 384 or 288 triangles per plate). The level follows the rendered size. Each card occupies one 384 × 224 tile in a shared mipmapped atlas. A single orthographic view is capped at 1400 × 1200, or 900 × 880 on narrow layouts. Studio highlights are simulated in the shader. No model, library or texture download is needed.

To check the interaction, preview both languages. Scroll to the circular fan, then the spread, select a plate and use the large project link. Return to the top and repeat with the grid toggle followed by Tab, arrow keys and End. Test with reduced motion and WebGL disabled. On a browser without WebGL the original projected stack and direct project links remain available.

The featured project links work as HTML anchors. With JavaScript they reveal the matching project, clear stale filters, and move keyboard focus to its heading. They preserve the project fragment on a language switch. The main copy stays visible while section transitions and the approach timeline gain motion progressively.

The accessibility review in the repository root describes the layout before this redesign. Project keyboard navigation, modal focus recovery and responsive reflow are checked in the browser after a build.

## Images

PNG masters, full-size lossless project WebPs and editorial art sources are retained for recovery. The featured project links use three 480-pixel WebP screenshots. The original stays available in each project’s dialog. Only referenced delivery files are published. `tools/optimize-previews.py` uses Pillow to regenerate 480/800px previews, comparing lossy and lossless encodings and retaining the smaller result. Decision Recheck and Handrail use their compact full original instead of the larger 800px candidate. The full original remains available in the zoom dialog. See `ASSETS.md` for provenance and the social-card renderer.

## Publication

```powershell
python tools/build-site.py
python tools/package-site.py --output site-release.zip
```

Upload the reviewed ZIP to the cPanel document root and extract it there. It contains only public pages, discovery files and referenced assets; assets precede HTML. It excludes `src/`, `tools/`, documentation, PNG masters and unused derivatives. Preserve `nope/`, ownership verification files, `assets/site-v3.js`, `assets/site-v4.js`, `assets/site-v5.js`, `assets/site-v6.js`, `assets/site-v7.js`, `assets/site-v8.js`, `assets/site-v9.js`, `assets/site-v10.js`, `assets/site-v11.js`, `assets/site-v12.js`, `assets/plates-v1.js`, `assets/site-v13.js`, `assets/plates-v2.js` `assets/site-v14.js`, `assets/plates-v3.js` and unrelated server configuration. Cached older HTML may still request those script versions. The server already provides gzip and one-week image caching; no server configuration change is required. The font files are new: after the first deployment, check that `.woff2` is served as `font/woff2`, and change the versioned file name rather than overwriting a font behind a cached URL.

`BingSiteAuth.xml` is Bing's public site-verification file. Keep it at the production document root; the packaging script includes it when present. It preserves Bing ownership across future deployments without connecting the Search Console account.

The separately reviewed `.htaccess` preserves the existing cPanel PHP handler, redirects HTTP requests for the main hostname to HTTPS (except ACME validation), and sets one-day HSTS without subdomain or preload commitments. Apply this file separately after comparing the current server rules; the content ZIP must not overwrite server configuration. Roll back only the marked Selimoglu HTTPS block if routing fails, and verify `/`, `/tr/`, assets and ownership files from a fresh HTTPS request.

After deployment, verify public HTML/asset hashes and MIME types, both languages, mobile/desktop interactions and PageSpeed results. Submit the production sitemap in Search Console and inspect changed public URLs. Keep sources, assets and recovery scripts integrated into GitHub `main` and record its remote SHA.

## Search and AI discovery

The build publishes accurate WebSite, Organization and project ItemList JSON-LD, a two-URL sitemap and compact `llms.txt` navigation aid. The latter is a community convention, not a search-engine requirement. The robots wildcard policy preserves previous default crawler access while excluding `nope/`; it does not separately change training-crawler policy. No fabricated services, reviews, ratings, legal identity, SearchAction or agent capabilities are declared. Crawl eligibility and valid structured data do not guarantee indexing, ranking or AI citations.

See [the 2026-11-15 search visibility check](SEARCH-VISIBILITY-2026-11-15.md) for verified Bing setup, sitemap processing and actual ChatGPT, Bing Copilot Search and Perplexity observations. Keep brand discovery separate from retrieval after explicitly supplying the domain.

Social preview metadata is in initial HTML with a versioned 1200x630 branded image (`social-share-v2.jpg`, rendered by `tools/render-brand.py`). Application-specific preview tests remain pending account sign-in at the user's request; do not report them as completed.

## December archive

Maintain the two articles in `archive/7december/index.html` and `tr/arsiv/7december/index.html`. The standard build incorporates the paired excerpts and stylesheet from `src/december-note*`. The calendar in `assets/december-plate.svg` is original artwork. To regenerate the two sharing images using Chrome and playwright-core, run `node tools/render-december-cards.cjs`. Both JPEGs are checked in.

On 13 December 2026 the full release brought the 15-project catalogue, 3D selector and bilingual essay together. The archive preview uses two SVG layers and a glass reflection controlled by `assets/escapement-v1.js`. Reduced motion and unavailable layers retain the original illustration. Archive navigation opens `#archive-note` first. The historical `#archive` destination still reaches the GitHub selection.

Use the full build and packaging commands above for every release. Packaging checks both catalogues and the two article links. Verify the grid selection survives WebGL loss, the mobile menu opens the essay, and both article routes return to the correct locale. Keep a fresh server backup outside the document root. Restore only affected files from that backup if needed. The old 13-project archive packager is retired. The historical source remains available at `22687adba0a90cab00a9d52ed6bf1c8cc6d06ba4` for recovery only.
