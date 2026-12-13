/* One manufactured plate per catalogue entry. Native scrolling moves the same
 * mesh between the studio stack and an accessible, selectable contact sheet.
 * No render loop while resting, backgrounded or out of view. */
window.mountPlates = function ({canvas,deck,items,choose,reduced,fallback,current,software=false,resume=null}) {
  const gl = software ? null : canvas.getContext('webgl2', {alpha:true,antialias:true,powerPreference:'low-power'});
  const ctx = !gl && canvas.getContext('2d');
  if (!gl && (!ctx || !window.Path2D || !Path2D.prototype.roundRect)) return null;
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
  const dial=deck.querySelector('.vernier');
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
  const loc = {};
  let mesh,indices;
  if (gl) {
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
        // A narrow reflection on the machined line under the bevel.
        float groove = strip(local.z+.006,.0045);
        float grain = local.y*124. + local.x*2.;
        float brush = sin(grain*2.4)*.014 + sin(grain*4.13)*.009;
        brush *= 1.-smoothstep(.33,1.06,fwidth(grain));
        float light = .52 + .24*N.y + .08*N.z + .13*studio.y
                    + .43*strip(a+.42,.45) - .39*strip(a-.21,.26)
                    + .52*strip(a-.54,.23) + .28*strip(b+.62,.42)
                    - .19*strip(b-.48,.5);
        float rim = strip(local.z-.034,.011) + .75*strip(local.z+.033,.009);
        float occlusion = state.z*(1.-smoothstep(.61,1.17,length(local.xy)));
        float face = smoothstep(.037,.049,local.z);
        vec3 metal = mix(vec3(.046,.080,.106),vec3(1.00,.982,.914),light);
        metal += vec3(.13,.155,.19)*face + brush;
        metal += vec3(.10,.115,.13)*strip(a+.03,.057);
        metal -= vec3(.08,.085,.095)*groove*(1.-face);
        vec3 enamel = vec3(.69,.853,.125)*(.63+.45*light) + vec3(.07,.082,.036)*face;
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
        paint += vec3(.54,.57,.6)*rim*max(.12,light) + .10*strip(a-.42,.035);
        // Reflect the chartreuse cap into the polished upper edge below it.
        paint += vec3(.066,.108,.002)*rim*state.z*strip(b-.41,.73);
        paint = mix(paint,vec3(.055,.092,.109),face*(1.-lettering)*stamp);
        color = vec4(paint,1.);
      }
    `);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    for(const name of ['viewport','basis','origin','radius','state','tile','sheen']) loc[name]=gl.getUniformLocation(program,name);
    gl.enable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    for(let a=0;a<2;a++) {
      gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,a*12);
      gl.enableVertexAttribArray(a);
    }
    let resolution;
    // The pivot is the plate's centre of mass. Each profile ring has the same
    // vertex order. Joining adjacent rings gives a closed, radiused edge.
    mesh = function(steps) {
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
  }
  const mark = new Path2D('M58 16H30L17 29V39L45 49H51V53L46 58H22V66H50L63 53V43L35 33H29V29L34 24H58Z');
  let compact = null;
  const stamp=document.createElement('canvas'),atlas=document.createElement('canvas');
  // Only the lid changes when the user chooses another entry. Upload that
  // tile in place so the inscription and project strip always agree.
  function inscribe(){
    stamp.width=384;stamp.height=224;
    const g=stamp.getContext('2d',{alpha:false});
    // A fine inset and registration marks are printed in the same pass as the title.
    g.fillStyle='white';g.fillRect(0,0,384,224);g.fillStyle='black';
    g.strokeStyle='#acacac';g.lineWidth=1.25;
    g.beginPath();g.roundRect(9,9,366,206,17);g.stroke();
    g.fillStyle='#696969';
    for(let x=24;x<361;x+=6)g.fillRect(x,146,1.3,(x-24)%30?3:6);
    g.fillStyle='#050505';
    g.font='bold 36px Arial';
    g.fillText(number(current())+'  /  '+links[current()].name,24,197,338);
    g.font='600 14px monospace';
    g.fillText('IDEA FOUNDRY',24,37);
    for(let j=0;j<count;j++) g.fillRect(355-j*6,24,3,count-1-j===current()?26:12);
    g.translate(192,86);g.scale(1.96,1.96);g.translate(-40,-39);
    g.fill(mark);g.fillRect(60,8,10,10);
    if(!gl)return;
    gl.texSubImage2D(gl.TEXTURE_2D,0,(count%4)*stamp.width,Math.floor(count/4)*stamp.height,gl.RGBA,gl.UNSIGNED_BYTE,stamp);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  function engraving(small) {
    if (compact===small) return;
    compact=small;
    atlas.width=4*384;
    atlas.height=atlasRows*224;
    const g=atlas.getContext('2d',{alpha:false});
    g.fillStyle='white'; g.fillRect(0,0,atlas.width,atlas.height);
    g.fillStyle='black';
    for(let i=0;i<count;i++) {
      g.setTransform(1,0,0,1,(i%4)*384,Math.floor(i/4)*224);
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
    if(gl)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
    inscribe();
  }
  // The same model, poses, texture atlas and buttons drive both paths.
  // On browsers without WebGL, paint the bevel and face back to front.
  function drawCanvas(i,x,y,radius,k,enamel,shine){
    const g=ctx, lid=i===0, active=enamel>.5;
    const [c,s,,m,d,,,depth,nz]=pose;
    const edge=radius*depth*.094;
    g.save();
    g.translate(width*.5+x,height*.5-y);
    g.transform(c,-s,-m,d,0,0);
    const r=radius, h=.58*r;
    const rect=new Path2D();
    rect.roundRect(-r,-h,2*r,2*h,r*.13);
    function finish(stops){
      const a=g.createLinearGradient(-r,-.29*r,r,.29*r);
      stops.forEach((v,j)=>a.addColorStop(j/(stops.length-1),v));
      return a;
    }
    g.fillStyle=active?finish(['#708413','#edff7e','#5a7205','#e3fd80']):finish(['#374655','#f9f5eb','#888f91','#1d2937','#c7d0d7','#f8f3e7','#43515e']);
    const steps=Math.ceil(edge/1.6);
    for(let j=steps;j>0;j--){
      const shift=edge*(j/steps-.5)/nz;
      g.save();g.translate(-m*shift,c*shift);g.fill(rect);g.restore();
    }
    g.translate(m*.5*edge/nz,-c*.5*edge/nz);
    g.fillStyle=active?finish(['#94b927','#daff41','#c5ec39','#edff8a','#afd410']):
      finish(['#859197','#f9f7ea','#b2babd','#879095','#edf1ea','#afb6b1']);
    g.fill(rect);
    g.lineWidth=1.35;
    g.strokeStyle='#fffbeddf'; g.stroke(rect);
    g.clip(rect);
    if(!lid && k<1){
      const shade=g.createRadialGradient(0,0,0,0,0,r*1.08);
      shade.addColorStop(0,'#071429ed');shade.addColorStop(.63,'#0a172b96');shade.addColorStop(1,'#10213205');
      g.globalAlpha=1-k;g.fillStyle=shade;g.fill(rect);
    }
    if(shine>.01){
      g.globalAlpha=shine*.32;g.fillStyle='#fff';g.fill(rect);
    }
    g.globalCompositeOperation='multiply';
    if(lid && k<.54){
      g.globalAlpha=1-ease((k-.27)/.27);g.drawImage(stamp,-r,-h,2*r,2*h);
    }else if(k>.52){
      g.globalAlpha=ease((k-.52)/.27);
      g.drawImage(atlas,(i%4)*384,Math.floor(i/4)*224,384,224,-r,-h,2*r,2*h);
    }
    g.restore();
  }
  let width,height,span,cols,rows,dx,dy,offY,frame=0,previous=-1;
  let pickup=0, targetPickup=0, direction=1;
  let amount=0,manual=null,originScroll=0,pointer=null,pointerX=0,pointerY=0;
  let yaw=0,tilt=0,turn=0,visible=true,detached=false;
  const start=performance.now(), pose=new Float32Array(9);
  let hovered=-1,focused=-1;
  const motion=items.map(()=>0), sheen=items.map(()=>0);
  let last=start, loading=!reduced.matches && !resume;
  if(resume){
    amount=resume.amount;
    manual=resume.manual;
    originScroll=resume.originScroll;
  }
  function resize(){
    width=canvas.clientWidth; height=canvas.clientHeight;
    span=min(width,height);
    const mobile=width<480;
    const cap=min(mobile?900/width:1400/width,mobile?880/height:1200/height);
    const ratio=min(2,devicePixelRatio||1,cap);
    canvas.width=max(1,Math.round(width*ratio));canvas.height=max(1,Math.round(height*ratio));
    if(gl){
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(loc.viewport,max(1,width),max(1,height));
      mesh(span<360?5:span<520?7:10);
    }else ctx.setTransform(ratio,0,0,ratio,0,0);
    cols=width>=405 && width/height>1.56 ? 5 : 3;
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
    if(gl) gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    else ctx.clearRect(0,0,width+1,height+1);
    for(let i=count-1;i>=0;i--){
      const t=i/max(1,count-1);
      // Each plate leaves the stack on its own beat, fans out radially and
      // then settles in reading order. The middle pose is a complete wheel.
      const f=ease((progress-t*.102)/.372);
      const k=ease((progress-.474-t*.105)/.421);
      const lift=motion[i],glow=sheen[i]*k,helix=t*PI*2+turn;
      // The leading edge tilts into the light and the rest of the stack
      // follows one plate at a time. A new choice replaces the current beat.
      const beat=sin(PI*clamp((pickup-.19*t)/.81));
      // The lower plates turn further than the lid, keeping the inscription legible.
      const twist=-.50+arrival*2.67*t+turn*.72+yaw*(.78+t*.86)+(1-arrival)*.86+direction*beat*.36*(1-.58*t);
      const phi=2*PI*(i>count/2?i-count:i)/count -.22 + (progress-.474)*1.6;
      const angle=mix(mix(twist,-phi-.51,f),0,k);
      const pitch=mix(mix(-1.045+tilt,-.48,f),-.13,k)+lift*.018+glow*.058+beat*lift*k*.18;
      const c=cos(angle),s=sin(angle),u=cos(pitch),v=sin(pitch);
      pose.set([c,u*s,v*s, -s,u*c,v*c, 0,-v,u]);
      const x0=span*(sin(helix)*.071+lift*.056);
      const y0=span*((.5-t)*(.44+.045*arrival)+lift*.011+.002);
      const edge=span*(.276+lift*.016);
      const x=mix(mix(x0,sin(phi)*edge,f),(i%cols-(cols-1)*.5)*dx,k);
      const y=mix(mix(y0,cos(phi)*edge,f),((rows-1)*.5-Math.floor(i/cols))*dy-offY+lift*(2+beat*dy*.075),k);
      const z=mix(mix((.5-t)*span*.31,span*((.5-t)*.78+lift*.06),f),4*lift,k);
      const radius=mix(mix(span*.355,span*.178,f),dx*(.457+lift*.016),k);
      const flash=max(glow,beat*(i===0?1:lift));
      if(!gl){drawCanvas(i,x,y,radius,k,lift,flash);continue}
      gl.uniform1f(loc.sheen,flash);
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
    if(loading && arrival===1) loading=false;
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

    dial.style.transform='rotate('+(turn*.36+yaw*.2+amount*1.42+.45*(1-arrival))+'rad)';
    dial.style.opacity=String((1-ease((amount-.52)/.42))*(.61+.32*sin(amount*PI)));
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
    pointer={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
  });
  on(canvas,'pointermove',e=>{
    if(!e.isPrimary||reduced.matches||(e.pointerType==='touch'&&pointer===null))return;
    const box=canvas.getBoundingClientRect();
    pointerX=(clamp((e.clientX-box.left)/box.width)-.5)*.96;
    pointerY=(clamp((e.clientY-box.top)/box.height)-.5)*.118;
    if(pointer && Math.abs(e.clientX-pointer.x)>1.4*Math.abs(e.clientY-pointer.y)){
      pointerX=clamp((e.clientX-pointer.x)/box.width+.5)-.5;
    }
    invalidate();
  });
  function reset(){pointer=null;pointerX=pointerY=0;invalidate()}
  on(canvas,'pointerup',e=>{
    if(pointer===null||!e.isPrimary)return;
    const delta=e.clientX-pointer.x, vertical=Math.abs(e.clientY-pointer.y);
    if(Math.abs(delta)>max(26,1.4*vertical))choose(current()+(delta<0?1:-1));
    else if(Math.abs(delta)<7 && vertical<7 && index.hidden)toggle.click();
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
    index.replaceChildren();
    hero.classList.remove('with-plates');
    register.hidden=names.hidden=index.hidden=story.hidden=toggle.hidden=true;
  }
  if(gl)on(canvas,'webglcontextlost',()=>{
    // Restore focus only when the user was working inside the grid.
    const focus=index.contains(document.activeElement)?'grid':picker===document.activeElement?'picker':null;
    detach();
    fallback({amount,manual,originScroll,focus});
  });
  try {
    motion[current()]=1;
    hero.classList.add('with-plates');
    register.hidden=story.hidden=toggle.hidden=canvas.hidden=false;
    resize();
    if(resume && amount>=.998){
      index.hidden=false;
      names.hidden=!compact;
      if(resume.focus==='grid')buttons[current()].focus({preventScroll:true});
      if(resume.focus==='picker' && compact)picker.focus({preventScroll:true});
    }
    watcher?.observe(canvas);sizing?.observe(canvas);
  } catch (error) {
    detach();
    throw error;
  }
  return invalidate;
};
