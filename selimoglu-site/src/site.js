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
  const index = new Map(options.map(option => [option.dataset.select, normalize([option.dataset.search,option.textContent,
    document.querySelector(option.hash+' .panel-question').textContent,
    document.querySelector(option.hash+' .panel-copy p').textContent].join(' '))]));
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
    window.dispatchEvent(new CustomEvent('catalogue',{detail:id}));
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
      const preview = link.querySelector('img') || link.querySelector('template').content.querySelector('img');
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


/* The catalogue is usable independently of the sculpture. */
(()=>{
  const motion=matchMedia('(prefers-reduced-motion:reduce)');
  const $=selector=>document.querySelector(selector);
  const stage=$('.folio-stage'), grid=$('.plate-index'),toggle=$('.plate-switch');
  const link=$('.folio-link'),external=$('.plate-try'),label=$('.folio-caption');
  const items=Array.from(document.querySelectorAll('[data-select]'));
  const n=items.length, tr=document.documentElement.lang==='tr';
  const gridName=toggle.getAttribute('aria-label');
  const path=toggle.querySelector('path'),squares=path.getAttribute('d');
  const small=matchMedia('(max-width:560px)');
  function nameGrid(){
    const closed=grid.hidden;
    const title=closed?gridName:tr?'Kapat':'Close';
    const compact=closed&&small.matches;
    toggle.querySelector('span').textContent=compact?(tr?'Dizin':'Grid'):title;
    toggle.setAttribute('aria-label',compact?(tr?'Dizin, tüm projeler':'Grid, all projects'):title);
    path.setAttribute('d',closed?squares:'M5 12h14M12 5v14');
  }
  small.addEventListener('change',nameGrid);
  nameGrid();
  const num=i=>String(i+1).padStart(2,'0');
  let active=Math.max(0,items.findIndex(item=>item.hash===location.hash)),draw;
  const btns=items.map((item,i)=>{
    const key=document.createElement('button'),no=document.createElement('span');
    no.textContent=num(i);
    key.type='button';key.append(no,item.querySelector('strong').textContent);
    const kind=document.createElement('small');
    kind.textContent=item.querySelector('.option-copy>span').textContent;
    key.append(kind);
    key.style.setProperty('--n',i);grid.append(key);
    key.addEventListener('click',()=>{choose(i);open(false,true)});
    key.addEventListener('keydown',e=>{
      const k={ArrowRight:i+1,ArrowLeft:i-1,ArrowUp:i-3,ArrowDown:i+3,Home:0,End:n-1}[e.key];
      if(k===undefined)return;
      e.preventDefault();btns[(k+n)%n].focus({preventScroll:true});
    });
    return key;
  });
  function choose(index){
    const next=(index+n)%n,item=items[next];
    if(active!==next&&!motion.matches && label.animate){
      label.getAnimations().forEach(a=>a.cancel());
      label.animate([{transform:'translate3d(0,9px,0)',opacity:.15},{transform:'none',opacity:1}],{duration:450,easing:'cubic-bezier(.17,.84,.15,1)'});
    }
    active=next;
    link.href=item.hash;link.firstElementChild.textContent=item.querySelector('strong').textContent;
    $('.folio-number').textContent=num(active);
    $('.folio-kind').textContent=item.querySelector('.option-copy>span').textContent;
    const demo=$(item.hash+' .demo-link');
    external.href=demo.href;external.hidden=false;
    external.querySelector('.try-label').textContent=demo.firstElementChild.textContent;
    const description=demo.firstElementChild.textContent+' · '+link.firstElementChild.textContent;
    external.title=description;external.setAttribute('aria-label',description);
    btns.forEach((b,i)=>{b.tabIndex=i===active?0:-1;b.setAttribute('aria-pressed',String(i===active))});
    draw?.(active);
  }
  function open(state,restore){
    stage.classList.toggle('has-index',state);
    toggle.setAttribute('aria-expanded',String(state));grid.hidden=!state;nameGrid();
    if(restore)toggle.focus({preventScroll:true});
  }
  toggle.hidden=false;$('.folio-actions').hidden=false;
  toggle.addEventListener('click',()=>open(grid.hidden));
  stage.addEventListener('keydown',e=>{if(e.key==='Escape'&&!grid.hidden)open(false,true)});
  window.addEventListener('catalogue',e=>choose(items.findIndex(item=>item.dataset.select===e.detail)));
  function step(i){open(false);choose(active+i)}
  document.querySelectorAll('[data-step]').forEach(b=>{
    b.addEventListener('click',()=>step(Number(b.dataset.step)));
    b.addEventListener('keydown',e=>{
      const delta={ArrowLeft:-1,ArrowRight:1,Home:-active,End:n-active-1}[e.key];
      if(delta!==undefined){e.preventDefault();step(delta)}
    });
  });
  choose(active);
  const boot=()=>{
    try{
      draw=foundryScene($('#plates'),$('.still-life'),motion,step);
      draw(active);
    }catch{
      $('.still-life').classList.add('backup');$('.drag').hidden=true;
    }
  };
  // Let the browser paint the title and usable controls before shader compilation.
  const afterPaint=()=>requestAnimationFrame(()=>setTimeout(boot,0));
  if(window.PerformanceObserver?.supportedEntryTypes?.includes('paint')){
    const fallback=setTimeout(()=>{ready.disconnect();afterPaint()},2200);
    const ready=new PerformanceObserver(entries=>{
      if(!entries.getEntriesByName('first-contentful-paint').length)return;
      clearTimeout(fallback);ready.disconnect();afterPaint();
    });
    ready.observe({type:'paint',buffered:true});
  }else requestAnimationFrame(afterPaint);
})();

/* In ordinary scrolling the next illustration is prepared just ahead
   of view. Fragment jumps and script-free navigation retain the same URLs. */
(()=>{
  const root=document.documentElement;
  const media=matchMedia('(prefers-reduced-motion:reduce)');
  const onApproach=(nodes,load,margin)=>{
    if(!window.IntersectionObserver){nodes.forEach(load);return}
    const io=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){io.unobserve(e.target);load(e.target)}
    },{rootMargin:margin});
    nodes.forEach(node=>io.observe(node));
  };
  onApproach(document.querySelectorAll('.art-slot'),box=>{
    const t=box.querySelector('template');
    if(t){
      const img=document.importNode(t.content.querySelector('img'),true);
      img.loading='eager';img.decoding='async';t.replaceWith(img);
    }
  },'95px 0px');
  onApproach(document.querySelectorAll('.an-clock'),()=>{
    const script=document.createElement('script');
    script.src='/assets/escapement-v1.js';document.head.append(script);
  },'380px 0px');
  const scenes=document.querySelectorAll('.section-heading,.work-start-list li,.archive-note .wrap,.community-head,.github-feature-card,.approach-head,.principles li,.contact-layout,.process-image');
  if(window.IntersectionObserver){
    const enter=new IntersectionObserver(entries=>{
      for(const e of entries)e.target.classList.toggle('entered',e.isIntersecting);
    },{rootMargin:'-3% 0px -3% 0px'});
    scenes.forEach(node=>enter.observe(node));
  }
  const anchors=Array.from(document.querySelectorAll('.main-nav a'),a=>[a,document.getElementById(a.hash.slice(1))]);
  const header=document.querySelector('.site-header'),photo=document.querySelector('.proof');
  let queued=false;
  function move(){
    queued=false;
    const end=root.scrollHeight-innerHeight;
    const top=window.scrollY;
    root.classList.toggle('scrolled',top>6);
    header.style.setProperty('--read',media.matches?'0':(top/Math.max(end,1)).toFixed(4));
    const current=top>=end-2?anchors.at(-1):anchors.filter(pair=>pair[1].getBoundingClientRect().top<innerHeight*.4).at(-1);
    for(const entry of anchors){
      const a=entry[0];
      if(current===entry)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
    }
    if(!media.matches){
      const r=photo.getBoundingClientRect();
      if(r.bottom>=0&&r.top<=innerHeight)photo.style.setProperty('--turn',Math.max(-1,Math.min(1,(r.top+r.height/2-innerHeight/2)/innerHeight)).toFixed(3));
    }
  }
  const refresh=()=>{if(!queued){queued=true;requestAnimationFrame(move)}};
  window.addEventListener('resize',refresh);window.addEventListener('scroll',refresh,{passive:true});
  media.addEventListener('change',()=>{root.classList.toggle('motion',!media.matches);root.classList.toggle('still',media.matches);refresh()});
  refresh();
})();
