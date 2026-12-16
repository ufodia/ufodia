/* Aperture. One shared 3D point field, from the first spark to the studio mark.
   x is horizontal; y is up. Light is painted additively on a black surface. */
async function lightField(canvas, emblem, detail=1, {realtime=false}={}) {
  // Still exports can afford software rendering. The interactive story cannot.
  const gl=canvas.getContext('webgl2',{
    alpha:false,depth:false,antialias:false,powerPreference:'low-power',
    failIfMajorPerformanceCaveat:realtime
  });
  if (!gl) throw Error('WebGL 2 unavailable');
  const mobile=matchMedia('(max-width:760px)').matches;
  const count=Math.floor((mobile?82000:180000)*detail);
  let program=gl.createProgram();
  const parallel=gl.getExtension('KHR_parallel_shader_compile');
  const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  async function link(){
    gl.linkProgram(program);
    gl.flush();
    // Do not synchronously wait for the driver on the browser's main thread.
    if(parallel){
      while(!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR)){
        if(gl.isContextLost())throw Error('Graphics context lost');
        await nextPaint();
      }
    }else await nextPaint();
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  }
  const add=(type,source)=>{
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    gl.attachShader(program,shader);gl.deleteShader(shader);
  };
  add(gl.VERTEX_SHADER,`#version 300 es
  precision highp float;
  precision highp int;
  layout(location=0) in vec2 mark;
  uniform vec2 scale, mouse;
  uniform float progress, time, pixel, exposure;
  out vec3 tint;
  out float blur;
  const float TAU=6.2831853;
  mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  uint noise(uint n){
    n=n^(n>>16u);n*=0x7feb352du;n=n^(n>>15u);n*=0x846ca68bu;return n^(n>>16u);
  }
  float r(uint k){return float(noise(uint(gl_VertexID)+k*239147u))*(1./4294967296.);}
  float bell(float x){return exp(-x*x);}
  struct Site{vec3 p;float value;};
  // Spherical wave fronts, a bright limb and a loose belt of sparks.
  Site seed(vec4 q,vec3 u){
    float a=TAU*q.x+time*.044, h=q.y*2.-1.;
    float radius=sqrt(max(.0001,1.-h*h));
    float k=u.x-.5;
    float v;
    vec3 p;
    if(q.z<.62){
      float band=floor(q.y*132.)/66.-1.;
      float drift=.14*sin(a*3.+band*5.+time*.13)+.064*cos(7.*band-a*2.-time*.22)+.034*sin(10.*a-7.*band);
      float lat=1.57*band+drift*(1.-band*band)+.003*k;
      float swell=1.+.04*sin(4.*lat+2.*a+time*.15)+.045*sin(4.*a+7.*lat-time*.13)+.012*k;
      p=vec3(cos(a)*cos(lat),sin(lat),sin(a)*cos(lat))*swell;
      p.yz=rot(.34+.23*sin(a+lat*4.+time*.14))*p.yz;
      p.xy=rot(.43)*p.xy;
      float rim=bell((p.z+.03)*3.45);
      float race=pow(.5+.5*sin(lat*14.-a*2.+time*.17),5.);
      v=(.012+.19*rim+.17*race)*(.6+.4*cos(a+time*.05))*(p.z<0.?.22:1.);
      v+=.02*bell((p.z-.22)*4.);
    }else if(q.z<.835){
      float d=1.+.018*sin(a*5.+time*.29)+.009*cos(a*11.-time*.22)+.005*sin(a*21.);
      float lift=pow(q.y,3.)*(.018+.135*pow(.5+.5*cos(7.*a-.3*time),2.));
      d+=lift*(u.x>.23?1.:-1.)+.003*(u.y-.5);
      p=vec3(cos(a)*d,sin(a)*d,.22*h+.07*cos(a*3.));
      float flame=pow(.5+.5*cos(a*3.-.4),4.);
      v=(.038+.105*flame+.8*bell((cos(a)+.71)*6.)*max(0.,sin(a)))*(.35+.65*(1.-q.y));
    }else{
      float ring=floor(q.y*27.)/27.;
      float d=1.07+.66*ring+.035*sin(a*4.+3.*ring)+.05*k*k;
      p=vec3(cos(a)*d,sin(a)*d,k*.018);
      p.yz=rot(1.09+.28*ring+.1*sin(2.*a+.2*time))*p.yz;
      p.xy=rot(.32+.12*sin(5.*ring+time*.11))*p.xy;
      v=(p.z<0.&&length(p.xy)<.995?.001:.04+.09*bell((ring-.11)*4.))*(1.1-ring);
    }
    float side=dot(p.xy,vec2(-.67,.73));
    v*=.9+1.6*pow(max(0.,side),4.)+.35*sin(p.x*5.+p.y*2.);
    return Site(p,v*6.6);
  }
  // A trace is a sheaf of nearby measurements, not a flat sine graphic.
  Site trace(vec4 q,vec3 u){
    float x=q.x*3.6-1.8,z=floor(q.y*116.)/58.-1.;
    float phase=x*3.6+z*1.15+sin(x*2.+time*.32)*.45-time*.12;
    float b=bell((x-.24*z)*1.4);
    float y=.14*sin(phase*.53)+(.31+.11*cos(z*8.)) * sin(phase)*cos(2.6*z+2.*x)
      +b*(.59*sin(phase-.4)+.13*cos(x*14.+z*5.+time*.3));
    vec3 p=vec3(x,y+.009*(u.x-.5),z);
    p.yz=rot(-.34)*p.yz;
    p.xy=rot(.23)*p.xy;
    float v=(.07+.14*b+.62*bell(z*8.))*(1.-smoothstep(1.05,1.8,abs(x)));
    return Site(p,v*2.6);
  }
  // An ordered spreadsheet, with one raised value in its grid.
  Site proof(vec4 q,vec3 u){
    vec2 cell=vec2(floor(q.x*11.),floor(q.y*9.))-vec2(5.,4.);
    vec2 local=vec2(u.y-.5,.49*sign(u.x-.5));
    if(q.z<.5)local=local.yx;
    bool hot=cell==vec2(0.,0.);
    float dist=length(cell);
    float height=.06*sin(1.2*dist-time*.48)+.065*cos(cell.x*.9+cell.y*.41);
    if(hot)height=.94+.055*cos(time*.83);
    vec3 p=vec3((cell+local)*.198,height);
    if(q.w<.28){p.z-=u.z*(hot?.96:.13);local=sign(local)*.48;p.xy=(cell+local)*.198;}
    float v=(.07+.12*bell(dist*.3)+.045*sin(cell.x*1.2-cell.y*.4))*(q.w<.28?.21:1.);
    if(hot){
      v=2.2;
      if(q.w>.37){
        p.xy=(cell+u.xy-.5)*.198;
        v=.94+.41*u.x;
      }else if(q.w<.23){
        p.xy=(cell+vec2(u.y-.5,sign(u.x-.5)*.5))*.198;
        p.z=height*u.z;v=.07+.5*pow(u.z,4.);
      }
    }else if(q.w>.71){
      p.xy=(cell+u.xy-.5)*.188;
      v=.034+.08*bell(dist*.55);
    }
    p.xy=rot(.66+.035*sin(time*.13))*p.xy;
    p.yz=rot(-.99)*p.yz;
    p.xy=rot(-.135)*p.xy;
    p.y-=.05;
    return Site(p,v*2.9);
  }
  Site signature(vec4 q,vec3 u){
    vec3 p=vec3(mark*1.22,.12*(u.x-.5)+.09*sin(mark.y*6.+time*.51));
    p.xz=rot(.13*sin(time*.3))*p.xz;
    float v=.069+.045*sin(8.*mark.y+time*.38);
    if(q.z>.78){
      float a=q.x*TAU, k=1.06+pow(q.y,2.)*1.78;
      p=vec3(cos(a)*k,sin(a)*k,(u.x-.5)*1.6);
      p.xy=rot(.09*time+.06*k)*p.xy;
      v=.044*(1.-q.y);
    }
    return Site(p,v*7.2);
  }
  Site state(int i,vec4 q,vec3 u){
    if(i==0)return seed(q,u);
    if(i==1)return trace(q,u);
    if(i==2)return proof(q,u);
    return signature(q,u);
  }
  void main(){
    vec4 q=vec4(r(0u),r(1u),r(2u),r(3u));
    vec3 u=vec3(r(4u),r(5u),r(6u));
    int i=min(2,int(progress));
    float t=smoothstep(.09+.13*u.y,.75+.17*u.y,progress-float(i));
    Site s=state(t>.999?i+1:i,q,u);
    float lift=sin(t*3.141593);
    if(t>.001&&t<.999){
      Site e=state(i+1,q,u);
      s.p=mix(s.p,e.p,t);
      s.value=mix(s.value,e.value,t);
      s.p.z+=lift*(q.w-.4)*1.68;
      s.p.xy=rot(lift*(.64+.55*u.y))*s.p.xy;
      s.p.xy+=lift*.32*vec2(sin(q.y*28.+u.x),cos(q.x*17.+u.x));
    }
    vec3 p=s.p;
    float stray=step(.881,u.z);
    if(stray>.5){
      float d=pow((u.z-.881)/.119,2.0);
      p+=(u*2.-1.)*vec3(d*1.92,d*1.92,0.);
      p.z+=d*(q.x-.5)*2.;
      s.value=.33*(1.-d*.85);
    }
    p.xz=rot(mouse.x*.115+lift*.38)*p.xz;
    p.yz=rot(mouse.y*.115+.045*sin(time*.16+progress*2.))*p.yz;
    float z=1.-p.z*.135;
    gl_Position=vec4(p.xy*scale,-.15*p.z,z);
    float spark=pow(r(9u),12.);
    float bokeh=step(.987,q.w)*stray;
    float sz=(1.24+1.25*spark+stray*1.65*spark)*(1.+.11*p.z)+bokeh*(3.+14.*spark);
    gl_PointSize=clamp(pixel*sz,1.,32.);
    float v=s.value*(.27+2.8*pow(r(8u),3.))*(1.+.28*sin(time*1.24+q.y*12.+u.y*34.));
    v*=exposure*(1.-.54*lift)*mix(1.,.26,bokeh);
    tint=mix(vec3(1.,.48,.155),vec3(1.,.87,.61),u.y)*v;
    blur=bokeh;
  }`);
  add(gl.FRAGMENT_SHADER,`#version 300 es
  precision highp float;
  in vec3 tint;
  in float blur;
  out vec4 light;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float d=dot(p,p);
    float f=max(0.,1.-d);
    light=vec4(tint*f*(1.+blur*f),1.);
  }`);
  await link();
  gl.useProgram(program);
  const loc={};
  for(const k of ['scale','mouse','progress','pixel','time','exposure'])loc[k]=gl.getUniformLocation(program,k);
  const tile=document.createElement('canvas');
  tile.width=tile.height=320;
  const c=tile.getContext('2d',{willReadFrequently:true});
  c.drawImage(emblem,0,0,320,320);
  const alpha=c.getImageData(0,0,320,320).data;
  const pts=[];
  for(let j=3;j<alpha.length;j+=4)if(alpha[j]>115)pts.push(j>>2);
  if(!pts.length)throw Error('Missing emblem');
  let salt=912;
  const random=()=>((salt=Math.imul(1664525,salt)+1013904223>>>0)/4294967296);
  const data=new Int16Array(2*count);
  for(let i=0;i<count*2;){
    if(i>0&&i%90000===0)await nextPaint();
    const a=pts[Math.floor(random()*pts.length)];
    data[i++]=((a%320+random())/160-1)*32767;
    data[i++]=(1-(Math.floor(a/320)+random())/160)*32767;
  }
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.SHORT,true,0,0);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  // A mip pyramid diffuses light at several distances from the same particles.
  const field=program,frame=gl.createFramebuffer(),texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  program=gl.createProgram();
  add(gl.VERTEX_SHADER,`#version 300 es
    out vec2 uv;
    void main(){
      uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
      gl_Position=vec4(uv*2.-1.,0.,1.);
    }`);
  add(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec2 uv;
    uniform sampler2D field;
    uniform float lod;
    out vec4 color;
    void main(){
      vec3 stars=textureLod(field,uv,0.).rgb;
      vec3 light=textureLod(field,uv,2.+lod).rgb*.48 + textureLod(field,uv,4.+lod).rgb*.52;
      vec3 amber=textureLod(field,uv,5.8+lod).rgb*.7 + textureLod(field,uv,7.+lod).rgb*.42;
      vec3 x=stars+light*vec3(1.,.82,.58)+amber*vec3(.86,.49,.22);
      color=vec4((1.-exp(-1.45*x))*1.18,1.);
    }`);
  await link();
  const lod=gl.getUniformLocation(program,'lod');
  const size=()=>{
    const W=canvas.clientWidth,H=canvas.clientHeight;
    if(!W||!H)return;
    const d=Math.min(2,devicePixelRatio,1800/W,1600/H);
    const w=Math.round(W*d),h=Math.round(H*d);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    gl.viewport(0,0,w,h);
    const span=Math.min(w/1.29,h)*.705;
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.useProgram(program);
    gl.uniform1f(lod,Math.log2(span/560));
    gl.useProgram(field);
    const px=Math.max(1.26,span/470);
    gl.uniform2f(loc.scale,span/w,span/h);
    gl.uniform1f(loc.pixel,px);
    gl.uniform1f(loc.exposure,Math.pow(span/(px*414),1.78)*180000/count);
  };
  size();
  return {size,paint(progress,time,x=0,y=0){
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
    gl.enable(gl.BLEND);gl.useProgram(field);
    gl.uniform2f(loc.mouse,x,y);gl.uniform1f(loc.progress,progress);gl.uniform1f(loc.time,time);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS,0,count);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.generateMipmap(gl.TEXTURE_2D);
    gl.disable(gl.BLEND);gl.useProgram(program);gl.drawArrays(gl.TRIANGLES,0,3);
  }};
}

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
    if (location.hash === '#skills') {
      search.value = '';
      activeFilter = 'skill';
      filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === activeFilter)));
      applyFilters();
      // Keep this collection deep link when switching languages.
      history.replaceState(null, '', location.pathname + location.search + '#skills');
      updateLanguageLinks();
      return;
    }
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
    if (location.hash === '#skills' && activeFilter !== 'skill') {
      history.replaceState(null, '', location.pathname + location.search + '#work');
      updateLanguageLinks();
    }
    filters.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    applyFilters();
  }));
  search.addEventListener('input', applyFilters);
  document.querySelector('.skill-entry').addEventListener('click', event => {
    // A same-fragment jump after a search needs to restore the full collection too.
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && location.hash === '#skills') readProjectHash();
  });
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
  const scenes=document.querySelectorAll('.skill-plate,.section-heading,.work-start-list li,.archive-note .wrap,.community-head,.github-feature-card,.approach-head,.principles li,.contact-layout,.process-image');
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
    if(!media.matches&&photo){
      const r=photo.getBoundingClientRect();
      if(r.bottom>=0&&r.top<=innerHeight)photo.style.setProperty('--turn',Math.max(-1,Math.min(1,(r.top+r.height/2-innerHeight/2)/innerHeight)).toFixed(3));
    }
  }
  const refresh=()=>{if(!queued){queued=true;requestAnimationFrame(move)}};
  window.addEventListener('resize',refresh);window.addEventListener('scroll',refresh,{passive:true});
  media.addEventListener('change',refresh);
  refresh();
})();

/* Story progress follows the document, including backwards and deep-link navigation.
   No synthetic wheel events or touch interception. */
(()=>{
  const root=document.documentElement, home=document.querySelector('#home');
  const stage=home.querySelector('.story-stage'),canvas=stage.querySelector('canvas');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),small=matchMedia('(max-height:450px),(max-height:615px) and (max-width:760px)');
  const all=s=>Array.from(home.querySelectorAll(s));
  const steps=all('.chapter'), links=all('[data-chapter]'), stops=all('.waypoint');
  const control=home.querySelector('.motion-toggle'), down=home.querySelector('.descend');
  const tr=root.lang==='tr';
  let ready=false,engine, busy=false, active=-1, flow=false, stopped=false, visible=true, failed=false;
  let at=0,changedAt=0,frame=0,stamp=0,phase=0,offset=0,stride=1,x=0,y=0,tx=0,ty=0,dirty=true;
  const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(x,h));
  const schedule=()=>{if(!frame&&visible&&flow&&!document.hidden)frame=requestAnimationFrame(tick)};
  // The scroll waypoints are outside the sticky stage. Direct keyboard navigation
  // needs to land back inside the corresponding chapter, ahead of its action.
  let focusStep=-1,focusTimer;
  home.addEventListener('click',e=>{
    const link=e.target.closest('a[href^="#"]');
    if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
    const goal=links.findIndex(a=>a.hash===link.hash);
    if(goal<0)return;
    focusStep=goal;
    clearTimeout(focusTimer);
    focusTimer=setTimeout(()=>{focusStep=-1},1800);
    requestAnimationFrame(focusHeading);
  });
  document.addEventListener('keydown',e=>{if(e.key==='Tab')focusStep=-1});
  function focusHeading(){
    if(focusStep<0||(flow&&active!==focusStep))return;
    const title=steps[focusStep].querySelector('h1,h2');
    focusStep=-1;
    title.tabIndex=-1;
    title.focus({preventScroll:true});
  }
  function chapter(index,instant){
    if(index===active)return;
    const prev=active;active=index;
    steps.forEach((step,i)=>{
      const current=i===index;
      step.inert=!current;
      step.classList.toggle('is-current',current);
      if(current)links[i].setAttribute('aria-current','step');
      else links[i].removeAttribute('aria-current');
      const copy=step.querySelector('.chapter-copy');
      copy.getAnimations?.().forEach(a=>a.cancel());
      if(current&&!instant&&prev!==-1&&copy.animate){
        const dir=index>prev?1:-1;
        Array.from(copy.children).forEach((row,j)=>{
          row.getAnimations().forEach(a=>a.cancel());
          row.animate([{opacity:.12,transform:'translate3d(0,'+dir*26+'px,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],{duration:520,delay:j*34,fill:'backwards',easing:'cubic-bezier(.16,.72,.22,1)'});
        });
      }
    });
    down.href=links[active+1]?.hash||'#work';
    down.querySelector('span').textContent=(tr?
      ['Hikâyeyi keşfedin','Sonraki bölüm','Sonraki bölüm','Projelere geçin']:
      ['Follow the story','Next chapter','Next chapter','View projects'])[index];
    down.setAttribute('aria-label',down.querySelector('span').textContent);
  }
  function update(instant){
    offset=clamp(-home.getBoundingClientRect().top/stride,0,3);
    const index=Math.round(offset);
    chapter(index,instant);
    focusHeading();
    links.forEach((link,i)=>link.style.setProperty('--read',String(clamp(offset-i))));
    if(instant)at=offset;
    changedAt=performance.now();
    dirty=true;
  }
  let slowFrames=0;
  function resetCadence(){
    slowFrames=0;
    stamp=0;
  }
  function tick(now){
    frame=0;
    if(!visible||!flow||document.hidden)return;
    // Some drivers accept WebGL but cannot keep up. Measure actual frame
    // intervals before the simulation clamps them. Ignore isolated stalls.
    const elapsed=now-stamp;
    if(engine){
      slowFrames=stamp && elapsed>90 ? slowFrames+1 : 0;
      if(slowFrames>=4){fallback();return}
    }
    const dt=Math.min(64,Math.max(1,elapsed));
    if(!dirty&&dt<31&&Math.abs(at-active)<.002){schedule();return}
    phase+=dt/1000;stamp=now;
    x+=(tx-x)*.115;y+=(ty-y)*.115;
    if(engine){
      // Smooth coarse wheel ticks. Settle into a readable object even if the
      // user lets go halfway between two stops. Never alter document scrolling.
      const settle=clamp((now-changedAt-130)/360);
      const target=offset+(active-offset)*settle;
      at+=(target-at)*(1-Math.exp(-dt/65));
      engine.paint(at,phase,x,y);
      stage.classList.add('lit');
      schedule();
    }
    dirty=false;
  }
  function stills(){
    const first=steps[0].querySelector('.echo');
    if(first.getAttribute('src')!=='/assets/light-0.webp')first.src='/assets/light-0.webp';
    all('template.alternate').forEach(t=>t.replaceWith(t.content));
  }
  function fallback(){
    stills();
    engine=null;failed=true;
    stage.classList.add('fallback');
    stage.classList.remove('lit');
  }
  async function begin(){
    if(!ready||!flow||!visible||engine||failed||busy)return;
    busy=true;
    try{
      const logo=document.querySelector('.brand-mark');
      await logo.decode();
      if(!flow||!visible)return;
      const renderer=await lightField(canvas,logo,1,{realtime:true});
      if(!failed){resetCadence();engine=renderer;schedule()}
    }catch{fallback()}finally{busy=false}
  }
  function layout(){
    const next=!stopped&&!reduced.matches&&!small.matches;
    const change=flow!==next;
    if(change)resetCadence();
    flow=next;
    root.classList.toggle('flow',flow);
    root.classList.toggle('stopped',stopped&&!reduced.matches&&!small.matches);
    control.hidden=reduced.matches||small.matches;
    if(flow){
      if(change)for(const stop of stops)home.appendChild(stop);
      stride=stops[stops.length-1].offsetTop/(steps.length-1)||1;
      update(true);engine?.size();schedule();
      if(change&&ready)begin();
    }else{
      stills();
      steps.forEach((step,i)=>{
        step.inert=false;step.getAnimations?.({subtree:true}).forEach(a=>a.cancel());
        if(i)step.before(stops[i-1]);
      });
      stage.classList.remove('lit');
      active=-1;
    }
  }
  control.addEventListener('click',()=>{
    const i=flow?active:steps.reduce((a,b,j)=>b.getBoundingClientRect().top<innerHeight*.5?j:a,0);
    stopped=!stopped;
    control.setAttribute('aria-label',stopped?(tr?'Hareketi başlat':'Play motion'):(tr?'Hareketi durdur':'Pause motion'));
    control.querySelector('path').setAttribute('d',stopped?'M8 5l11 7-11 7Z':'M9 5v14m6-14v14');
    layout();
    document.querySelector(links[i].hash).scrollIntoView({behavior:'instant'});
    if(flow)update(true);
  });
  canvas.addEventListener('webglcontextlost',fallback);
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
    resetCadence();
    visible=entry.isIntersecting;
    if(visible&&flow){update(true);begin();schedule()}
  }).observe(home);
  window.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||!visible||!flow)return;
    tx=clamp(e.clientX/innerWidth*2-1,-1,1);ty=clamp(1-2*e.clientY/innerHeight,-1,1);
  },{passive:true});
  window.addEventListener('scroll',()=>{if(flow){update(false);schedule()}},{passive:true});
  window.addEventListener('resize',layout);
  for(const preference of [small,reduced])preference.addEventListener('change',layout);
  document.addEventListener('visibilitychange',()=>{resetCadence();schedule()});
  layout();
  // Let the poster and typography paint before asking for a graphics context.
  function awaken(){
    if(ready)return;
    ready=true;
    begin();
  }
  if(window.PerformanceObserver?.supportedEntryTypes?.includes('paint')){
    const observer=new PerformanceObserver(list=>{
      if(!list.getEntries().some(e=>e.name==='first-contentful-paint'))return;
      observer.disconnect();
      requestAnimationFrame(awaken);
    });
    observer.observe({type:'paint',buffered:true});
    setTimeout(awaken,1800);
  }else requestAnimationFrame(()=>requestAnimationFrame(awaken));
  if(stops.some(el=>'#'+el.id===location.hash))document.querySelector(location.hash).scrollIntoView({behavior:'instant'});
})();
