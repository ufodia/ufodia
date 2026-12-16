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
