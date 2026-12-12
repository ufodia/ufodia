/* One manufactured plate per catalogue entry. Native scrolling moves the same
 * mesh between the studio stack and an accessible, selectable contact sheet.
 * No render loop while resting, backgrounded or out of view. */
window.mountPlates = function ({canvas,deck,items,choose,reduced,fallback,current}) {
  const gl = canvas.getContext('webgl2', {alpha:true,antialias:true,powerPreference:'low-power'});
  if (!gl) return null;
  const {PI,cos,sin,min,max} = Math;
  const count = items.length;
  const clamp = t => max(0,min(1,t));
  const ease = t => (t=clamp(t),t*t*(3-2*t));
  const mix = (a,b,k) => a+(b-a)*k;
  const number = i => String(i+1).padStart(2,'0');
  const hero = deck.closest('.hero');
  const header = document.querySelector('.site-header');
  const toggle = deck.querySelector('.plate-switch');
  const story = hero.querySelector('.plate-story');
  const index = deck.querySelector('.plate-index');
  const names = deck.querySelector('.plate-names');
  const picker = names.querySelector('select');
  const jump = story.querySelector('.plate-jump');
  const action = story.querySelector('.plate-try');
  const register = deck.querySelector('.plate-register');
  register.replaceChildren(...items.map(() => document.createElement('span')));
  const links = items.map(item => {
    const panel = document.getElementById(item.hash.slice(1));
    return {
      name:item.querySelector('strong').textContent, hash:item.hash,
      action:panel.querySelector('.demo-link'),
      question:panel.querySelector('.panel-question').textContent,
      intro:panel.querySelector('.panel-copy p').textContent
    };
  });
  const atlasRows = Math.ceil((count+1)/4);
  const program = gl.createProgram();
  function add(type,source) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  add(gl.VERTEX_SHADER, `#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 normal;
    uniform vec2 viewport;
    uniform mat3 basis;
    uniform vec3 origin;
    uniform float radius;
    out vec3 n;
    out vec3 local;
    out vec2 studio;
    void main(){
      local = point;
      vec3 p = origin + (basis * point) * radius;
      studio = p.xy / viewport * 2.;
      n = basis * normal;
      gl_Position = vec4(studio, -p.z / (4. * viewport.y), 1.);
    }
  `);
  add(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    in vec3 n;
    in vec3 local;
    in vec2 studio;
    uniform vec4 state; // open, enamel, occlusion, glint
    uniform vec2 tile;
    uniform float sheen;
    uniform sampler2D ink;
    out vec4 color;
    float strip(float v,float w){ return 1.-smoothstep(0.,w,abs(v)); }
    void main(){
      vec3 N = normalize(n);
      vec3 r = reflect(normalize(vec3(.20*studio,-1.)),N);
      // Curved studio softboxes follow the polished bevels and brushed faces.
      float a = r.x + .29*r.y + .11*studio.x + state.w;
      float b = local.x + local.y*.3;
      float light = .52 + .24*N.y + .08*N.z + .13*studio.y
                  + .43*strip(a+.42,.45) - .39*strip(a-.21,.26)
                  + .52*strip(a-.54,.23) + .28*strip(b+.62,.42)
                  - .19*strip(b-.48,.5);
      float rim = strip(local.z-.034,.011) + .75*strip(local.z+.033,.009);
      float occlusion = state.z*(1.-smoothstep(.61,1.17,length(local.xy)));
      float face = smoothstep(.037,.049,local.z);
      vec3 metal = mix(vec3(.046,.080,.106),vec3(1.00,.982,.914),light);
      metal += vec3(.14,.16,.20)*face;
      vec3 enamel = vec3(.70,.89,.12)*(.62+.46*light) + vec3(.075,.081,.016)*face;
      vec3 paint = mix(metal,enamel,state.y) * (1.-.71*occlusion);
      vec2 uv = clamp(vec2(.5)+local.xy*vec2(.5,-.86207),.01,.99);
      vec2 size = vec2(4.,${atlasRows}.);
      float mark = texture(ink,(uv+vec2(${count%4}.,${Math.floor(count/4)}.))/size,-.5).r;
      float label = texture(ink,(uv+tile)/size).r;
      float lettering = mix(mark,label,smoothstep(.52,.68,state.x));
      float stamp = mix(1.-step(.001,state.z),1.,smoothstep(.67,.87,state.x));
      if (state.z==0.) stamp = max(stamp*smoothstep(.61,.8,state.x),1.-smoothstep(.27,.53,state.x));
      // The final spread keeps ambient reflections subtle under each title.
      paint = mix(paint,vec3(.84,.85,.82),face * (1.-state.y) * smoothstep(.35,.92,state.x) * .69);
      // Catch a strip of light before engraving the text, keeping the label dark.
      paint += vec3(.115,.126,.135)*face*sheen*strip(b+.80-.94*sheen,.76);
      paint = mix(paint,vec3(.069,.101,.111),face*(1.-lettering)*stamp);
      paint += vec3(.54,.57,.6)*rim*max(.12,light) + .10*strip(a-.42,.035);
      color = vec4(paint,1.);
    }
  `);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc = {};
  for(const name of ['viewport','basis','origin','radius','state','tile','sheen']) loc[name]=gl.getUniformLocation(program,name);
  gl.enable(gl.DEPTH_TEST);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  for(let a=0;a<2;a++) {
    gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,a*12);
    gl.enableVertexAttribArray(a);
  }
  let indices, resolution;
  // The pivot is the plate's centre of mass. Each profile ring has the same
  // vertex order. Joining adjacent rings gives a closed, radiused edge.
  function mesh(steps) {
    if(resolution===steps) return;
    resolution=steps;
    const profile = [[.028,.05,0,1],[.009,.044,.63,.78],[0,.026,1,0],
      [0,-.026,1,0],[.009,-.044,.63,-.78],[.028,-.05,0,-1]];
    const vertices = [0,0,.05,0,0,1,0,0,-.05,0,0,-1], faces=[];
    const length = 4*(steps+1);
    for(const [k,[inset,z,h,v]] of profile.entries()) {
      for(let corner=0;corner<4;corner++) for(let j=0;j<=steps;j++){
        const angle=(corner+j/steps)*PI/2;
        const x=[.87,-.87,-.87,.87][corner],y=corner<2 ? .45 : -.45;
        vertices.push(x+(.13-inset)*cos(angle),y+(.13-inset)*sin(angle),z,h*cos(angle),h*sin(angle),v);
        const i=corner*(steps+1)+j, p=2+k*length+i,q=2+k*length+(i+1)%length;
        if(!k) faces.push(0,p,q);
        else faces.push(p,q,p-length,p-length,q,q-length);
        if(k===profile.length-1) faces.push(1,q,p);
      }
    }
    indices=faces.length;
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces),gl.STATIC_DRAW);
  }
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const mark = new Path2D('M58 16H30L17 29V39L45 49H51V53L46 58H22V66H50L63 53V43L35 33H29V29L34 24H58Z');
  let compact = null;
  const stamp=document.createElement('canvas');
  // Only the lid changes when the user chooses another entry. Upload that
  // tile in place so the inscription and project strip always agree.
  function inscribe(){
    const scale=compact ? .5 : 1;
    stamp.width=384*scale;stamp.height=224*scale;
    const g=stamp.getContext('2d',{alpha:false});
    g.scale(scale,scale);
    g.fillStyle='white';g.fillRect(0,0,384,224);g.fillStyle='black';
    g.font='bold 36px Arial';
    g.fillText(number(current())+'  /  '+links[current()].name,24,197,338);
    g.font='600 14px monospace';
    g.fillText('IDEA FOUNDRY',24,37);
    for(let j=0;j<count;j++) g.fillRect(355-j*6,24,3,count-1-j===current()?26:12);
    g.translate(192,91);g.scale(2.18,2.18);g.translate(-40,-39);
    g.fill(mark);g.fillRect(60,8,10,10);
    gl.texSubImage2D(gl.TEXTURE_2D,0,(count%4)*stamp.width,Math.floor(count/4)*stamp.height,gl.RGBA,gl.UNSIGNED_BYTE,stamp);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  function engraving(small) {
    if (compact===small) return;
    compact=small;
    const atlas=document.createElement('canvas'),scale=small ? .5 : 1;
    atlas.width=4*384*scale;
    atlas.height=atlasRows*224*scale;
    const g=atlas.getContext('2d',{alpha:false});
    g.fillStyle='white'; g.fillRect(0,0,atlas.width,atlas.height);
    g.fillStyle='black';
    for(let i=0;i<count;i++) {
      g.setTransform(scale,0,0,scale,(i%4)*384*scale,Math.floor(i/4)*224*scale);
      if (compact) {
        g.font='bold 128px Arial';
        g.fillText(number(i),42,158);
        for(let j=0;j<5;j++)g.fillRect(264+16*j,61,7,j===(i%5)?76:35);
      } else {
        g.font='bold 94px Arial';g.fillText(number(i),32,111);
        g.font='bold 38px Arial';g.fillText(links[i].name,32,183,320);
        for(let j=0;j<5;j++)g.fillRect(295+12*j,40,4,j===(i%5)?40:18);
      }
    }
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
    inscribe();
  }
  let width,height,span,cols,rows,dx,dy,offY,frame=0,previous=-1;
  let pickup=0, targetPickup=0, direction=1;
  let amount=0,manual=null,originScroll=0,pointer=null,pointerX=0,pointerY=0;
  let yaw=0,tilt=0,turn=0,visible=true,detached=false;
  const start=performance.now(), pose=new Float32Array(9);
  let hovered=-1,focused=-1;
  const motion=items.map(()=>0), sheen=items.map(()=>0);
  let last=start, loading=!reduced.matches;
  function resize(){
    width=canvas.clientWidth; height=canvas.clientHeight;
    span=min(width,height);
    const mobile=width<480;
    const cap=min(mobile?900/width:1400/width,mobile?880/height:1200/height);
    const ratio=min(2,devicePixelRatio||1,cap);
    canvas.width=max(1,Math.round(width*ratio));canvas.height=max(1,Math.round(height*ratio));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(loc.viewport,max(1,width),max(1,height));
    mesh(span<260?2:span<360?4:span<520?6:10);
    cols=width/height>1.68||mobile||width<height*1.14?5:3;
    rows=Math.ceil(count/cols);
    // The layout reserves a control row in CSS on small screens and
    // within the drawing on wider screens. Hit areas follow the same offset.
    const inset=canvas.offsetTop;
    const space=inset?14:58;
    dx=min((width-8)/cols,(height-space-10)/(.64*rows));
    engraving(dx<113);
    dy=dx*.64;
    offY=space/2-6;
    Object.assign(index.style,{
      top:inset+(height-rows*dy)/2+offY+'px',left:(width-cols*dx)/2+'px',
      width:cols*dx+'px',height:rows*dy+'px',gridTemplateColumns:'repeat('+cols+',1fr)'
    });
    invalidate();
  }
  // Resolve object-space spin first, then pitch the entire stack into the light.
  function draw(progress,arrival){
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    for(let i=0;i<count;i++){
      const t=i/max(1,count-1);
      // Each plate leaves the stack on its own beat, fans out radially and
      // then settles in reading order. The middle pose is a complete wheel.
      const f=ease((progress-t*.102)/.372);
      const k=ease((progress-.474-t*.105)/.421);
      const lift=motion[i],glow=sheen[i]*k,helix=t*PI*2+turn;
      // The leading edge tilts into the light and the rest of the stack
      // follows one plate at a time. A new choice replaces the current beat.
      const beat=sin(PI*clamp((pickup-.19*t)/.81));
      const twist=-.56+arrival*2.56*t+turn+yaw+(1-arrival)*.86+direction*beat*.36*(1-.58*t);
      const phi=2*PI*(i>count/2?i-count:i)/count -.22 + (progress-.474)*1.6;
      const angle=mix(mix(twist,-phi-.51,f),0,k);
      const pitch=mix(mix(-1.075+tilt,-.48,f),-.13,k)+lift*.018+glow*.058+beat*lift*k*.18;
      const c=cos(angle),s=sin(angle),u=cos(pitch),v=sin(pitch);
      pose.set([c,u*s,v*s, -s,u*c,v*c, 0,-v,u]);
      const x0=span*(sin(helix)*.071+lift*.056);
      const y0=span*((.5-t)*(.45+.055*arrival)+lift*.014+.007);
      const edge=span*(.276+lift*.016);
      const x=mix(mix(x0,sin(phi)*edge,f),(i%cols-(cols-1)*.5)*dx,k);
      const y=mix(mix(y0,cos(phi)*edge,f),((rows-1)*.5-Math.floor(i/cols))*dy-offY+lift*(2+beat*dy*.075),k);
      const z=mix(mix((.5-t)*span*.31,span*((.5-t)*.78+lift*.06),f),4*lift,k);
      const radius=mix(mix(span*.355,span*.178,f),dx*(.457+lift*.016),k);
      gl.uniform1f(loc.sheen,max(glow,beat*lift));
      gl.uniformMatrix3fv(loc.basis,false,pose);
      gl.uniform3f(loc.origin,x,y,z);
      gl.uniform1f(loc.radius,radius);
      gl.uniform4f(loc.state,k,lift,i===0?0:1-k,yaw*.25+(1-arrival)*.38+.068*cos(helix));
      gl.uniform2f(loc.tile,i%4,Math.floor(i/4));
      gl.drawElements(gl.TRIANGLES,indices,gl.UNSIGNED_SHORT,0);
    }
  }
  function sync(){
    if(previous!==-1) {
      inscribe();
      direction = (current() - previous + count) % count > count/2 ? -1 : 1;
      pickup=0;
      targetPickup=reduced.matches?0:1;
    }
    previous=current();
    picker.selectedIndex=previous;
    const link=links[previous];
    story.querySelector('.plate-ref').textContent=number(previous)+' / '+count;
    story.querySelector('.plate-question').textContent=link.question;
    story.querySelector('.plate-intro').textContent=link.intro;
    jump.href=link.hash;
    action.href=link.action.href;
    action.firstElementChild.textContent=link.action.firstElementChild.textContent;
    Array.from(register.children).forEach((tick,i)=>tick.classList.toggle('is-current',i===previous));
    jump.setAttribute('aria-label',jump.firstElementChild.textContent+' · '+link.name);
    buttons.forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(i===previous));
      button.tabIndex=i===previous?0:-1;
    });
    if (!reduced.matches && story.classList.contains('in-frame')) {
      // Restart only the visible text. The offscreen preview enters on scroll.
      story.classList.remove('in-frame');
      void story.offsetWidth;
      story.classList.add('in-frame');
    }
  }
  function update(now){
    frame=0;
    if(detached || !visible || document.hidden) return;
    const dt=min(60,max(6,now-last));
    last=now;
    const rect=hero.getBoundingClientRect();
    const distance=header.offsetHeight-rect.top;
    const duration=innerWidth>900?min(640,.74*(innerHeight-header.offsetHeight)):
      max(175,deck.getBoundingClientRect().top-rect.top-60);
    let path=clamp((distance-9)/max(140,duration));
    // Keep the spread stable when a mobile browser scrolls to reveal a
    // newly focused key or changes the height of its address bar.
    if(!index.hidden && path>.83)path=1;
    if(!reduced.matches && manual!==null && Math.abs(distance-originScroll)>85)manual=null;
    const target=manual===null?(reduced.matches?0:path):manual;
    let dirty=false;
    function move(value,goal,rate){
      if(reduced.matches||Math.abs(goal-value)<.001)return goal;
      dirty=true;
      return mix(value,goal,1-Math.exp(-dt/rate));
    }
    const arrival=reduced.matches?1:1-Math.pow(1-clamp((now-start)/1280),3);
    if(loading && (arrival===1||path>.04)) loading=false;
    amount=move(amount,target,manual===null?47:107);
    yaw=move(yaw,pointerX,105);
    tilt=move(tilt,pointerY,105);
    turn=move(turn,sin(current()*.62)*.28,150);
    if (reduced.matches) pickup=targetPickup=0;
    if (targetPickup) {
      pickup=min(1,pickup+dt/620);
      dirty=true;
      if (pickup===1) pickup=targetPickup=0;
    }
    const highlight=hovered>=0?hovered:focused;
    for(let i=0;i<count;i++) {
      motion[i]=move(motion[i],i===current()?1:0,78);
      sheen[i]=move(sheen[i],i===highlight && amount>=.998?1:0,86);
    }
    if(!index.hidden && amount<.998) {
      if(index.contains(document.activeElement)||picker===document.activeElement)toggle.focus({preventScroll:true});
      hovered=focused=-1;
      index.hidden=true;
    }
    if(index.hidden&&amount>=.998)index.hidden=false;
    if(names.hidden!==(index.hidden||!compact))names.hidden=index.hidden||!compact;
    // Midway through the wheel the index cannot be used yet. A press
    // should finish opening it rather than unexpectedly return to the lid.
    const isOpen=manual===1 || !index.hidden;
    if(toggle.getAttribute('aria-pressed')!==String(isOpen)) toggle.setAttribute('aria-pressed',String(isOpen));
    deck.style.setProperty('--unfold',amount.toFixed(3));
    draw(amount,loading?arrival:1);
    if(dirty||loading)invalidate();
  }
  function invalidate(){
    if(detached)return;
    if(previous!==current())sync();
    if(!frame && visible && !document.hidden)frame=requestAnimationFrame(update);
  }
  const binding=new AbortController();
  const on=(target,event,fn)=>target.addEventListener(event,fn,{signal:binding.signal});
  // Native picker exposes the same numbered list on compact displays,
  // with platform keyboard navigation, dismissal and screen reader support.
  picker.replaceChildren(...links.map((link,i)=>new Option(number(i)+'  ·  '+link.name,String(i))));
  on(picker,'change',()=>choose(picker.selectedIndex));
  const buttons=links.map((link,i)=>{
    const button=document.createElement('button'),name=document.createElement('span');
    button.type='button';button.title=link.name;name.textContent=number(i)+' '+link.name;
    button.append(name);index.append(button);
    on(button,'pointerenter',e=>{if(e.pointerType==='mouse'){hovered=i;invalidate()}});
    on(button,'pointerleave',()=>{if(hovered===i){hovered=-1;invalidate()}});
    on(button,'focus',()=>{if(button.matches(':focus-visible')){focused=i;invalidate()}});
    on(button,'blur',()=>{if(focused===i){focused=-1;invalidate()}});
    on(button,'click',()=>choose(i));
    on(button,'keydown',e=>{
      const positions={ArrowRight:i+1,ArrowLeft:i-1,ArrowDown:i+cols,ArrowUp:i-cols,Home:0,End:count-1};
      if(!Object.prototype.hasOwnProperty.call(positions,e.key))return;
      e.preventDefault();
      const next=(positions[e.key]+count)%count;
      choose(next);buttons[next].focus({preventScroll:true});
    });
    return button;
  });
  on(toggle,'click',()=>{
    manual=toggle.getAttribute('aria-pressed')==='true'?0:1;
    toggle.setAttribute('aria-pressed',String(manual===1));
    originScroll=header.offsetHeight-hero.getBoundingClientRect().top;
    invalidate();
  });
  on(canvas,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    pointer=e.clientX;canvas.setPointerCapture(e.pointerId);
  });
  on(canvas,'pointermove',e=>{
    if(!e.isPrimary||reduced.matches||(e.pointerType==='touch'&&pointer===null))return;
    const box=canvas.getBoundingClientRect();
    pointerX=(clamp((e.clientX-box.left)/box.width)-.5)*.96;
    pointerY=(clamp((e.clientY-box.top)/box.height)-.5)*.18;
    invalidate();
  });
  function reset(){pointer=null;pointerX=pointerY=0;invalidate()}
  on(canvas,'pointerup',e=>{
    if(pointer===null||!e.isPrimary)return;
    const delta=e.clientX-pointer;
    if(Math.abs(delta)>26)choose(current()+(delta<0?1:-1));
    reset();
  });
  on(canvas,'pointercancel',reset);
  on(canvas,'pointerleave',()=>{if(pointer===null)reset()});
  on(reduced,'change',reset);
  on(document,'visibilitychange',invalidate);
  window.addEventListener('scroll',invalidate,{passive:true,signal:binding.signal});
  on(window,'resize',resize);
  const watcher='IntersectionObserver' in window ? new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;
    if(visible)invalidate();
  },{rootMargin:'80px'}) : null;
  const sizing='ResizeObserver' in window ? new ResizeObserver(resize) : null;
  function detach(){
    detached=true;
    binding.abort();watcher?.disconnect();sizing?.disconnect();
    cancelAnimationFrame(frame);
    hero.classList.remove('with-plates');
    register.hidden=names.hidden=index.hidden=story.hidden=toggle.hidden=true;
  }
  on(canvas,'webglcontextlost',()=>{detach();fallback()});
  try {
    motion[current()]=1;
    hero.classList.add('with-plates');
    register.hidden=story.hidden=toggle.hidden=canvas.hidden=false;
    resize();
    watcher?.observe(canvas);sizing?.observe(canvas);
  } catch (error) {
    detach();
    throw error;
  }
  return invalidate;
};
