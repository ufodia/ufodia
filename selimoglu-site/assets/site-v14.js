(() => {
  const language = document.documentElement.lang === 'tr' ? 'tr' : 'en';
  const filters = Array.from(document.querySelectorAll('[data-filter]'));
  const options = Array.from(document.querySelectorAll('[data-select]'));
  const panels = Array.from(document.querySelectorAll('[data-panel]'));
  const list = document.querySelector('.project-list');
  const picker = document.getElementById('project-picker');
  const pickerOptions = new Map(Array.from(picker.options, option => [option.value, option]));
  const mobileIndex = matchMedia('(max-width:900px)');
  const results = document.querySelector('.results');
  const search = document.getElementById('project-search');
  const empty = document.querySelector('.project-empty');
  const workbench = document.querySelector('.workbench');
  const normalize = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ı/g, 'i');
  const index = new Map(options.map(option => [option.dataset.select, normalize(option.dataset.search || option.textContent)]));
  let active = options[0].dataset.select, activeFilter = 'all';

  // Preserve previously shared language-query links; canonical pages determine language.
  const currentUrl = new URL(location.href);
  const requested = currentUrl.searchParams.get('lang');
  if (requested === 'en' || requested === 'tr') {
    currentUrl.searchParams.delete('lang');
    if (requested !== language) {
      currentUrl.pathname = requested === 'tr' ? '/tr/' : '/';
      location.replace(currentUrl.href);
      return;
    }
    history.replaceState(null, '', currentUrl);
  }

  const visible = () => options.filter(option => !option.hidden);
  const pager = document.querySelector('.project-pager');
  const neighbors = Array.from(pager.querySelectorAll('[data-neighbor]'));
  function updateNeighbors(matches) {
    pager.hidden = matches.length < 2;
    if (pager.hidden) return;
    const current = matches.findIndex(option => option.dataset.select === active);
    neighbors.forEach(link => {
      const next = matches[(current + Number(link.dataset.neighbor) + matches.length) % matches.length];
      link.href = next.hash;
      link.querySelector('strong').textContent = next.querySelector('strong').textContent;
      // Both directions lead to the same project when exactly two results match.
      link.hidden = matches.length === 2 && link.dataset.neighbor === '-1';
    });
  }
  function refreshResults() {
    const matches = visible();
    const n = matches.length;
    results.textContent = language === 'tr'
      ? (n === options.length ? n + ' proje' : options.length + ' projeden ' + n + ' gösteriliyor')
      : (n === options.length ? n + ' projects' : n + ' of ' + options.length + ' projects');
    picker.replaceChildren(...matches.map(option => pickerOptions.get(option.dataset.select)));
    picker.value = active;
    updateNeighbors(matches);
  }
  function updateLanguageLinks() {
    document.querySelectorAll('[data-lang]').forEach(link => {
      link.href = (link.dataset.lang === 'tr' ? '/tr/' : '/') + location.hash;
    });
  }
  function select(id, focus = false, sync = true) {
    if (!options.some(option => option.dataset.select === id && !option.hidden)) return;
    active = id;
    const selected = document.getElementById('project-' + id);
    selected.style.setProperty('--index', Number(selected.dataset.spine) / panels.length);
    options.forEach(option => {
      const selected = option.dataset.select === id;
      option.setAttribute('aria-selected', String(selected));
      option.tabIndex = selected ? 0 : -1;
    });
    panels.forEach(panel => panel.hidden = panel.dataset.panel !== id);
    if (focus) options.find(option => option.dataset.select === id).focus();
    if (sync) {
      const url = new URL(location.href);
      url.hash = 'project-' + id;
      history.replaceState(null, '', url);
    }
    picker.value = id;
    updateNeighbors(visible());
    updateLanguageLinks();
  }
  function applyFilters() {
    const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    options.forEach(option => {
      option.hidden = (activeFilter !== 'all' && !option.dataset.group.split(' ').includes(activeFilter))
        || !terms.every(term => index.get(option.dataset.select).includes(term));
    });
    const matches = visible();
    empty.hidden = matches.length !== 0;
    workbench.hidden = matches.length === 0;
    if (!matches.length) {
      active = '';
      options.forEach(option => { option.setAttribute('aria-selected', 'false'); option.tabIndex = -1; });
      panels.forEach(panel => panel.hidden = true);
      if (location.hash.startsWith('#project-')) history.replaceState(null, '', location.pathname + '#work');
      updateLanguageLinks();
    } else if (!matches.some(option => option.dataset.select === active)) select(matches[0].dataset.select);
    refreshResults();
  }
  function resetFilters() {
    search.value = '';
    activeFilter = 'all';
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === 'all')));
    options.forEach(option => option.hidden = false);
    empty.hidden = true;
    workbench.hidden = false;
    refreshResults();
  }
  function readProjectHash(event) {
    // A queued anchor event must not reset search after a later filter update.
    if (event?.newURL && new URL(event.newURL).hash !== location.hash) return;
    const id = location.hash.startsWith('#project-') ? location.hash.slice(9) : '';
    if (options.some(option => option.dataset.select === id)) {
      resetFilters();
      select(id, false, false);
    }
    updateLanguageLinks();
  }

  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-orientation', 'vertical');
  function labelPanels() {
    // The mobile picker replaces the tablist, so label the region by its visible heading.
    panels.forEach(panel => {
      panel.setAttribute('role', mobileIndex.matches ? 'region' : 'tabpanel');
      panel.setAttribute('aria-labelledby', mobileIndex.matches
        ? panel.querySelector('h3').id
        : 'tab-' + panel.dataset.panel);
    });
  }
  options.forEach(option => {
    const id = option.dataset.select, panel = document.getElementById('project-' + id);
    option.id = 'tab-' + id;
    option.setAttribute('role', 'tab');
    option.setAttribute('aria-controls', panel.id);
    option.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(id);
      // The project heading may be above the viewport when the final rows are clicked.
      if (panel.getBoundingClientRect().top < document.querySelector('.site-header').offsetHeight - 12)
        panel.scrollIntoView({block:'start'});
    });
    option.addEventListener('keydown', event => {
      const matches = visible();
      if (!matches.length) return;
      let i = matches.indexOf(option);
      if (['ArrowDown', 'ArrowRight'].includes(event.key)) i = (i + 1) % matches.length;
      else if (['ArrowUp', 'ArrowLeft'].includes(event.key)) i = (i - 1 + matches.length) % matches.length;
      else if (event.key === 'Home') i = 0;
      else if (event.key === 'End') i = matches.length - 1;
      else return;
      event.preventDefault();
      select(matches[i].dataset.select, true);
    });
  });
  filters.forEach(button => button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;
    filters.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    applyFilters();
  }));
  search.addEventListener('input', applyFilters);
  picker.addEventListener('change', () => select(picker.value));
  document.querySelector('.reset-search').addEventListener('click', () => {
    resetFilters();
    select(options[0].dataset.select);
    search.focus();
    // Respect the page's scroll padding so the sticky header does not cover the field.
    search.scrollIntoView({block: 'nearest', inline: 'nearest'});
  });
  labelPanels();
  picker.disabled = false;
  picker.parentElement.hidden = false;
  document.documentElement.classList.add('is-enhanced');
  select(active, false, false);
  readProjectHash();
  refreshResults();
  mobileIndex.addEventListener('change', labelPanels);
  window.addEventListener('hashchange', readProjectHash);
  document.querySelectorAll('[data-project-jump], [data-neighbor]').forEach(link => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const hash = link.hash;
    const title = document.querySelector(hash + ' h3');
    if (!title) return;
    event.preventDefault();
    if (link.hasAttribute('data-neighbor')) {
      // Stay inside the search results instead of clearing the active filter.
      select(title.closest('[data-panel]').dataset.panel);
    } else {
      if (location.hash !== hash) history.pushState(null, '', hash);
      readProjectHash();
    }
    title.tabIndex = -1;
    title.focus({preventScroll: true});
    const destination = mobileIndex.matches ? picker.parentElement : title.closest('[data-panel]');
    destination.scrollIntoView({block: 'start'});
  }));

  const dialog = document.getElementById('preview-dialog');
  const image = document.getElementById('preview-dialog-image');
  let lastPreview;
  if (typeof dialog.showModal === 'function') {
    document.querySelectorAll('[data-preview]').forEach(link => link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      lastPreview = link;
      document.getElementById('preview-dialog-title').textContent = link.dataset.preview;
      const preview = link.querySelector('img');
      image.width = preview.getAttribute('width');
      image.height = preview.getAttribute('height');
      image.alt = preview.alt;
      image.src = link.href;
      document.getElementById('preview-dialog-original').href = link.href;
      dialog.showModal();
    }));
    dialog.addEventListener('close', () => { if (lastPreview) lastPreview.focus(); });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
  }
})();

// Motion layer. Kept apart from the project index above so a fault here cannot break navigation.
// The head script sets .motion only when reduced motion is not requested; without it nothing below hides content.
(() => {
  const root = document.documentElement;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let motion = !preference.matches;
  function updateMotion() {
    motion = !preference.matches;
    root.classList.toggle('motion', motion);
    root.classList.toggle('still', !motion);
  }
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const communityArt = document.querySelector('.community-art');
  const communityImage = communityArt && communityArt.querySelector('img');
  const principles = document.querySelector('.principles');
  const steps = principles ? Array.from(principles.children) : [];

  // Timed entrances start at the destination, even after a long project jump.
  // No pre-hidden states. Native navigation, failed scripts and still mode all
  // leave the underlying images and text in place.
  const chapters = Array.from(document.querySelectorAll('.main-nav a'), link => ({
    link, section:document.getElementById(link.hash.slice(1))
  }));
  const header = document.querySelector('.header-inner');
  if ('IntersectionObserver' in window) {
    const entered = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.classList.toggle('in-frame',entry.isIntersecting);
      }
    }, {rootMargin:'-64px 0px -9% 0px'});
    document.querySelectorAll('.section-heading, .community-head, .approach-head, .contact-layout, '
      + '.work-start-list li, .plate-story, .panel-meta, .project-preview, .cli-example, '
      + '.process-image, .github-feature-card, .principles li').forEach(el => entered.observe(el));
    // Decode shortly before arrival. Lazy images clipped by an entrance can
    // otherwise stay blank until after the visitor has passed the figure.
    const approach = document.querySelector('.process-image img');
    const preload = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        approach.loading = 'eager';
        preload.disconnect();
      }
    }, {rootMargin:'700px 0px'});
    preload.observe(approach);
  }

  // Scroll-linked depth and the approach timeline.
  let queued = false;
  function onScroll() {
    queued = false;
    const height = innerHeight;
    const progress = clamp(scrollY / Math.max(1, root.scrollHeight - height), 0, 1);
    const active = progress >= .999 ? chapters.at(-1) :
      chapters.filter(item=>item.section.getBoundingClientRect().top < height*.38).at(-1);
    for (const item of chapters) {
      if (item === active) {
        if (!item.link.hasAttribute('aria-current')) item.link.setAttribute('aria-current','location');
      } else item.link.removeAttribute('aria-current');
    }
    header.style.setProperty('--read',motion ? progress.toFixed(4) : '0');
    if (motion && communityImage) {
      const box = communityArt.getBoundingClientRect();
      if (box.bottom > 0 && box.top < height) {
        const progress = clamp((height - box.top) / (height + box.height), 0, 1);
        communityImage.style.transform = 'translate3d(0,' + (-progress * 0.19 * box.height).toFixed(1) + 'px,0)';
      }
    }
    if (principles) {
      const box = principles.getBoundingClientRect();
      const progress = motion ? clamp((height * 0.86 - box.top) / (height * 0.5), 0, 1) : 1;
      principles.style.setProperty('--p', progress.toFixed(3));
      steps.forEach((step, i) => step.classList.toggle('is-on', progress >= [0.03, 0.4, 0.76][i]));
    }
  }
  const requestScroll = () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', requestScroll, {passive: true});
  addEventListener('resize', requestScroll, {passive: true});
  if ('ResizeObserver' in window) new ResizeObserver(requestScroll).observe(document.body);
  onScroll();

  preference.addEventListener('change', () => {
    updateMotion();
    if (!motion) communityImage?.style.removeProperty('transform');
    requestScroll();
  });
})();

(() => {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('nav-links');
  const close = () => toggle.setAttribute('aria-expanded','false');
  toggle.hidden = false;
  toggle.addEventListener('click',() => toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded') !== 'true')));
  nav.addEventListener('click',close);
  document.addEventListener('keydown',e => {
    if(e.key==='Escape' && toggle.getAttribute('aria-expanded')==='true') {close();toggle.focus();}
  });
  document.addEventListener('focusin',e=>{if(!nav.contains(e.target) && !toggle.contains(e.target))close()});
  document.addEventListener('click',e=>{if(!toggle.contains(e.target))close()});
})();


/* One solid plate per project. Draw only when selection, orientation or resolution changes.
   Orthographic projection keeps the stamp aligned with the machined faces. */
(() => {
  let canvas = document.querySelector('#plates');
  const deck = document.querySelector('.folio');
  const items = Array.from(document.querySelectorAll('[data-select]'));
  const count = items.length;
  if (!deck || !count) return;
  const label = deck.querySelector('.folio-link');
  const number = deck.querySelector('.folio-number');
  const kind = deck.querySelector('.folio-kind');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let invalidate = () => {};
  function choose(index) {
    const next = (index + count) % count;
    if (next !== current && !reduced.matches && label.hasAttribute('data-picked')) {
      const alternate = deck.classList.toggle('change-a');
      deck.classList.toggle('change-b', !alternate);
      deck.style.setProperty('--direction',index<current ? '-22px' : '22px');
    }
    current = next;
    const item = items[current];
    label.href = item.hash;
    label.firstElementChild.textContent = item.querySelector('strong').textContent;
    kind.textContent = item.querySelector('.option-copy>span').textContent;
    number.textContent = String(current + 1).padStart(2, '0');
    invalidate();
  }
  deck.querySelectorAll('[data-step]').forEach(button => {
    button.addEventListener('click', () => choose(current + Number(button.dataset.step)));
    button.addEventListener('keydown', e => {
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
      e.preventDefault();
      choose(e.key === 'Home' ? 0 : e.key === 'End' ? count - 1 : current + (e.key === 'ArrowLeft' ? -1 : 1));
    });
  });
  choose(Math.max(0,items.findIndex(item => item.hash === location.hash)));
  reduced.addEventListener('change',()=>deck.classList.remove('change-a','change-b'));
  label.dataset.picked = '';
  deck.querySelector('.folio-actions').hidden = false;
  // The GPU view uses the same project list, keyboard controls and detail links.
  // Keep the software projection on browsers without WebGL or after context loss.
  function fallback() {
    const copy = canvas.cloneNode(false);
    canvas.replaceWith(copy);
    canvas = copy;
    softwareView();
  }
  if (window.mountPlates) {
    try {
      const update = window.mountPlates({canvas,deck,items,choose,reduced,fallback,current:()=>current});
      if (update) { invalidate = update; return; }
    } catch {
      fallback();
      return;
    }
  }
  softwareView();
  function softwareView() {
    const g = canvas.getContext('2d');
    if (!g || typeof Path2D === 'undefined' || !Path2D.prototype.roundRect) {
      deck.querySelector('.folio-stage').hidden = true;
      return;
    }
    canvas.hidden = false;
    const logo = new Path2D('M58 16H30L17 29V39L45 49H51V53L46 58H22V66H50L63 53V43L35 33H29V29L34 24H58Z');
    const {cos,sin,PI} = Math;
    const layer = items.map((_,i) => ({lift:i ? 0 : 1}));
    let start = reduced.matches ? 1 : 0, yaw = 0, tilt = 0, turn = 0, targetYaw = 0, targetTilt = 0;
    let frame = 0, last = 0, dragging = null, width = 0, height = 0;
    // Project the same travelling twist in software on devices without WebGL.
    let sweep = 0, targetSweep = 0;
    function readSweep() {
      const box = canvas.getBoundingClientRect();
      if (box.height === 0) return;
      const next = reduced.matches ? 0 : Math.min(1, Math.max(0,(innerHeight * .51-box.top) / (innerHeight * .51 + box.height)));
      if (next !== targetSweep) {
        targetSweep = next;
        invalidate();
      }
    }
    const ramp = (from,to,stops) => {
      const gradient = g.createLinearGradient(...from,...to);
      stops.forEach(([position,value]) => gradient.addColorStop(position,value));
      return gradient;
    };
    function ellipseShadow(x,y,w,h,color) {
      g.save();
      g.translate(x,y);
      g.scale(w,h);
      const gradient = g.createRadialGradient(0,0,0,0,0,1);
      gradient.addColorStop(0,color);
      gradient.addColorStop(0.56,color.slice(0,7)+'19');
      gradient.addColorStop(1,color.slice(0,7)+'00');
      g.fillStyle = gradient;
      g.fillRect(-1,-1,2,2);
      g.restore();
    }
    const outline = new Path2D();
    outline.roundRect(-172,-104,344,208,19);
    const bevel = new Path2D();
    bevel.roundRect(-168,-100,336,200,16);
    const champagne = [[0,'#67717a'],[.08,'#dfe2e3'],[.16,'#fefcf6'],[.32,'#e7e3db'],[.54,'#a2a9ac'],[.63,'#c3c8ca'],[.88,'#fcfaf3'],[1,'#a0a29f']];
    const apple = [[0,'#8ab10c'],[.14,'#e2ff6b'],[.49,'#c4f532'],[.75,'#ddfa8b'],[1,'#a0d812']];
    const chrome = [[0,'#485360'],[.04,'#f6f5ef'],[.05,'#b9c1ca'],[.11,'#3a444e'],[.32,'#737b83'],[.46,'#dbd6cf'],[.52,'#ebe8dc'],[.54,'#333943'],[.66,'#262f34'],[.88,'#b8b6ad'],[.99,'#fff'],[1,'#303438']];
    const tint = [[0,'#62790f'],[.02,'#eaff93'],[.13,'#668518'],[.37,'#92bc19'],[.63,'#e3ff79'],[.77,'#57701b'],[.98,'#d4ee56'],[1,'#556b19']];
    function render() {
      if (!width || !height) return;
      const scale = Math.min(width/496,height/500);
      g.setTransform(1,0,0,1,0,0);
      g.clearRect(0,0,width,height);
      g.setTransform(scale,0,0,scale,width/2,height*.478);
      const pitch = .47 + tilt;
      const depth = sin(pitch), rise = cos(pitch);
      const spacing = 280 / Math.max(1,count - 1);
      ellipseShadow(18,186,242,77,'#42443652');
      ellipseShadow(9,175,181,55,'#28291c80');
      for(let i = count-1; i >= 0; i--) {
        const t = i/(count-1), lift = layer[i].lift;
        const angle = yaw + .53 - t * (2.24 * start + sweep * .75) + turn + sweep * .58;
        const c = cos(angle), s = sin(angle);
        const x = Math.sin(t * 2 * PI) * 19 + lift * 23;
        const y = (i - (count-1)/2) * spacing * rise + (i===0?0:layer[i-1].lift*6) - lift*8;
        const selected = i === current;
        const span = Math.abs(c)*153 + Math.abs(s)*85 + 19;
        const edge = ramp([x-span,y],[x+span,y], selected?tint:chrome);
        const face = ramp([x-span,y+62],[x+span,y-79], selected?apple:champagne);
        g.save();
        g.translate(x,y);
        g.transform(c,s*depth,-s,c*depth,0,0);
        // Sweep the rounded profile vertically to give the sides thickness and a lower bevel.
        g.save();
        g.fillStyle = edge;
        for(let j = 9; j>=1; j-=1.5) {
          g.save();
          g.translate(s*j/depth,c*j/depth);
          g.fill(outline);
          if(j===9) {
            g.strokeStyle = selected?'#647409':'#28333f';
            g.lineWidth=1.4;
            g.stroke(outline);
          }
          g.restore();
        }
        g.restore();
        g.fillStyle = face;
        g.fill(outline);
        g.strokeStyle = '#ffffffcd';
        g.lineWidth = 1.6;
        g.stroke(outline);
        g.strokeStyle = selected?'#667c264a':'#15243240';
        g.lineWidth = .85;
        g.stroke(bevel);
        g.clip(outline);
        if(i) {
          const shade = g.createRadialGradient(0,0,53,0,0,189);
          shade.addColorStop(0,'#0a1323cf');
          shade.addColorStop(.48,selected?'#30450055':'#0e1829a6');
          shade.addColorStop(1,'#15263200');
          g.fillStyle = shade;
          g.fillRect(-173,-105,346,210);
        } else {
          // Match the project title and registration marks on the WebGL lid.
          g.fillStyle = selected?'#273708':'#232e3a';
          g.font='600 12px monospace';
          g.fillText('IDEA FOUNDRY',-150,-66);
          g.font='bold 31px Arial';
          g.fillText(number.textContent+'  /  '+items[current].querySelector('strong').textContent,-150,76,300);
          for(let j=0; j<count; j++)g.fillRect(146-j*5,-76,2,count-1-j===current?23:10);
          g.save();
          g.translate(0,-18);
          g.scale(1.82,1.82);
          g.translate(-40,-39);
          g.fill(logo);
          g.fillStyle = selected?'#35470c':'#b5e71b';
          g.fillRect(60,8,10,10);
          g.restore();
        }
        g.restore();
      }
    }
    function animate(now) {
      frame = 0;
      const dt = Math.min(40,Math.max(8,now-last));
      last = now;
      const easing = reduced.matches ? 1 : 1-Math.exp(-dt/108);
      let dirty = false;
      function step(value,goal,k=easing) {
        const diff = goal - value;
        if (Math.abs(diff)<.001 || reduced.matches) return goal;
        dirty = true;
        return value + k*diff;
      }
      turn = step(turn,.22 * Math.sin(current * .6));
      sweep = step(sweep, targetSweep);
      yaw = step(yaw,reduced.matches?0:targetYaw);
      tilt = step(tilt,reduced.matches?0:targetTilt);
      start = step(start,1,1-Math.exp(-dt/205));
      layer.forEach((l,i) => l.lift = step(l.lift,i===current?1:0));
      render();
      if (dirty) invalidate();
    }
    invalidate = () => {
      if (!frame && !document.hidden) frame = requestAnimationFrame(animate);
    };
    function resize() {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(2,devicePixelRatio||1,1200/box.width,1000/box.height);
      width = canvas.width = Math.max(1,Math.round(box.width*ratio));
      height = canvas.height = Math.max(1,Math.round(box.height*ratio));
      readSweep();
      invalidate();
    }
    canvas.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button!==0) return;
      dragging = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    });
    function clear() {
      dragging = null;
      targetYaw = 0;
      targetTilt = 0;
      invalidate();
    }
    canvas.addEventListener('pointermove', e => {
      if(!e.isPrimary || reduced.matches || (e.pointerType==='touch' && dragging===null))return;
      const box = canvas.getBoundingClientRect();
      targetYaw = (e.clientX-box.left-box.width*.5)/box.width*.85;
      targetTilt = (e.clientY-box.top-box.height*.5)/box.height*.15;
      invalidate();
    });
    canvas.addEventListener('pointerup',e=>{
      if(!e.isPrimary || dragging===null)return;
      const delta = e.clientX - dragging;
      if(Math.abs(delta)>26)choose(current + (delta<0?1:-1));
      clear();
    });
    canvas.addEventListener('pointerleave',()=>{if(dragging===null)clear()});
    canvas.addEventListener('pointercancel',clear);
    window.addEventListener('scroll',readSweep,{passive:true});
    reduced.addEventListener('change',()=>{clear();readSweep()});
    if ('ResizeObserver' in window)new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',invalidate);
    resize();
  }
})();
