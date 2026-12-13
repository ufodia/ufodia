/* Closed bands. Each project owns one continuous curve, swept with
   a superelliptic section. The selected pair shares one indexed draw. */
function foundryScene(canvas, still, motion, onChange) {
  const {sin,cos,sqrt,abs,pow,PI,min,max}=Math, tau=PI*2;
  const clamp=(n,a,b)=>max(a,min(b,n));
  const steps=312, sides=28, stride=7, size=(steps+1)*(sides+1)*stride;
  const unit=([x,y,z])=>{const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l]};
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  // The same knots are projected as ribbon cross-sections on a 2D canvas
  // if GPU acceleration is unavailable. No texture or model download.
  function curve(id,t){
    const group=id%5;
    if(group===0)return [sin(t)+2*sin(2*t),cos(t)-2*cos(2*t),-1.06*sin(3*t)];
    if(group===1)return [2.18*cos(t),2.43*sin(t),1.48*cos(2*t)];
    if(group===2)return [2.44*sin(t),1.59*sin(2*t),1.16*cos(t)];
    if(group===3){
      const r=2.07+.68*cos(3*t);
      return [r*cos(t),r*sin(t),1.24*sin(3*t)];
    }
    return [sin(3*t+.5)+1.74*cos(t),sin(t)*1.74+cos(3*t+.5),1.12*sin(4*t+1)];
  }
  function shape(id){
    const data=new Float32Array(size);
    const k=id%5, group=Math.floor(id/5);
    const wide=[1.02,1.12,.91,.86,.55][k],thin=[.405,.48,.48,.54,.36][k];
    const roll=[1,2,1,1,1][k]+group;
    let at=0, left=99,right=-99,low=99,high=-99;
    const signed=(v,e)=>Math.sign(v)*pow(abs(v),e);
    // Compute the cross section once. A rigid rotation preserves its unit normals.
    const section=Array.from({length:sides+1},(_,j)=>{
      const r=tau*j/sides,x=cos(r),y=sin(r);
      const nx=signed(x,1.62)/wide,ny=signed(y,1.62)/thin,l=Math.hypot(nx,ny);
      return [signed(x,.38)*wide,signed(y,.38)*thin,nx/l,ny/l];
    });
    const angle=-.20+group*1.48+k*.41, tilt=[.16,.75,-.46,.28,.19][k]+group*.12;
    const ca=cos(angle),sa=sin(angle),ct=cos(tilt),st=sin(tilt);
    const around=([x,y,z])=>{
      const dx=ca*x-sa*y,dy=sa*x+ca*y;
      return [dx,dy*ct-z*st,dy*st+z*ct];
    };
    for(let i=0;i<=steps;i++){
      const t=tau*i/steps;
      const p=around(curve(id,t)),p0=curve(id,t-.001),p1=curve(id,t+.001);
      const tangent=unit(p1.map((x,j)=>x-p0[j]));
      const a=unit(cross(tangent,[0,0,1])),b=cross(tangent,a);
      const spin=roll*t+.56+.26*sin(3*t)+group*.6,c=cos(spin),s=sin(spin);
      const u=around(a.map((n,j)=>c*n+s*b[j])),v=around(b.map((n,j)=>c*n-s*a[j]));
      for(let j=0;j<=sides;j++){
        const f=section[j];
        const x=p[0]+f[0]*u[0]+f[1]*v[0],y=p[1]+f[0]*u[1]+f[1]*v[1];
        data[at++]=x;data[at++]=y;data[at++]=p[2]+f[0]*u[2]+f[1]*v[2];
        data[at++]=f[2]*u[0]+f[3]*v[0];data[at++]=f[2]*u[1]+f[3]*v[1];data[at++]=f[2]*u[2]+f[3]*v[2];
        data[at++]=i/steps;
        left=min(left,x);right=max(right,x);low=min(low,y);high=max(high,y);
      }
    }
    const scale=1.76/max((right-left)/1.16,high-low);
    for(let j=0;j<data.length;j+=stride){
      data[j]=(data[j]-(right+left)*.5)*scale;
      data[j+1]=(data[j+1]-(high+low)*.5)*scale;
      data[j+2]*=scale;
    }
    return data;
  }
  function gpu(gl){
    const program=gl.createProgram(), uniform={};
    function add(type,source){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    add(gl.VERTEX_SHADER,`#version 300 es
    precision highp float;
    layout(location=0)in vec3 p0;
    layout(location=1)in vec3 n0;
    layout(location=2)in vec3 p1;
    layout(location=3)in vec3 n1;
    layout(location=4)in float distanceAlong;
    uniform vec4 view;
    uniform vec2 fit;
    out vec3 pos, norm;
    out float arc;
    mat2 rot(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
    vec3 orient(vec3 p){
      p.yz=rot(view.x)*p.yz;p.xz=rot(view.y)*p.xz;p.xy=rot(view.z)*p.xy;return p;
    }
    void main(){
      arc=distanceAlong;
      pos=orient(mix(p0,p1,view.w));
      norm=orient(mix(n0,n1,view.w));
      gl_Position=vec4(pos.xy*fit,-pos.z*.35,1.-.065*pos.z);
    }`);
    add(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec3 pos, norm;
    in float arc;
    uniform float shine;
    out vec4 color;
    float strip(float d,float w){return 1.-smoothstep(0.,w,abs(d));}
    void main(){
      vec3 N=normalize(norm);
      vec3 V=normalize(vec3(-.15*pos.xy,1.));
      vec3 R=reflect(-V,N);
      float a=R.x*.79+R.y*.56+pos.y*.32+.09*sin(shine);
      float b=R.y-.43*R.z+.19*pos.x;
      float lane=arc*208.;
      float fade=1.-smoothstep(.24,.93,fwidth(lane));
      float groove=fract(lane);
      float brushed=(.5-.5*cos(groove*6.283185))*fade;
      float fres=pow(max(0.,1.-abs(dot(N,V))),3.);
      float level=clamp(.43+.34*N.y+.22*N.x+.16*pos.y+.24*pos.z+.14*R.z,0.,1.);
      vec3 ink=mix(vec3(.003,.008,.08),vec3(.034,.157,.97),smoothstep(.09,.78,level));
      ink=mix(ink,vec3(.33,.63,1.),smoothstep(.64,1.,level)*.72);
      float bands=.58*strip(a-.55,.43)+.32*strip(a+.59,.24)+.24*strip(b+.8,.29);
      ink=mix(ink,vec3(.47,.77,1.),bands);
      ink*=1.-.52*strip(a+.18,.21);
      ink+=vec3(.61,.76,.98)*(.61*strip(a-.61,.098)+.59*strip(b-.26,.085));
      ink+=vec3(.5,.74,1.)*(.45*strip(a+.68,.035)+.29*strip(a-.31,.014));
      ink=mix(ink,vec3(.77,.92,1.),fres*.74);
      ink*=.65+.35*smoothstep(-.65,.19,pos.z);
      ink*=1.-brushed*.48;
      ink+=vec3(.35,.57,.96)*strip(groove-.18,.24)*fade*(.27+.57*level+.31*bands);
      color=vec4(ink,1.);
    }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    for(const k of ['view','fit','shine'])uniform[k]=gl.getUniformLocation(program,k);
    const buffers=[gl.createBuffer(),gl.createBuffer()];
    for(let i=0;i<2;i++){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i]);
      for(const j of (i?[2,3]:[0,1,4])){
        gl.enableVertexAttribArray(j);
        gl.vertexAttribPointer(j,j===4?1:3,gl.FLOAT,false,stride*4,j===4?24:j%2*12);
      }
    }
    gl.enable(gl.DEPTH_TEST);
    const indices=new Uint16Array(steps*sides*6);
    for(let i=0,h=0;i<steps;i++)for(let j=0;j<sides;j++){
      const a=i*(sides+1)+j,b=a+sides+1;
      indices[h++]=a;indices[h++]=b;indices[h++]=a+1;indices[h++]=a+1;indices[h++]=b;indices[h++]=b+1;
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    return {
      supply(u,v){[u,v].forEach((data,i)=>{
        gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i]);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
      })},
      draw(w,h,x,y,z,t,light,fit){
        gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        const scale=fit*min(w/1.16,h);
        gl.uniform2f(uniform.fit,scale/w,scale/h);gl.uniform1f(uniform.shine,light);
        gl.uniform4f(uniform.view,x,y,z,t);
        gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      }
    };
  }

  function software(ctx){
    let u,v;
    return {
      supply(a,b){u=a;v=b},
      draw(w,h,x,y,z,t,light,fit){
        const pts=[],sx=sin(x),cx=cos(x),sy=sin(y),cy=cos(y),sz=sin(z),cz=cos(z);
        const scale=fit*min(w/1.16,h)*.5;
        ctx.clearRect(0,0,w,h);
        const mix=j=>u[j]+(v[j]-u[j])*t;
        for(let i=0;i<steps;i+=2){
          const edge=[];
          let depth=0;
          for(let j=0;j<sides;j+=2){
            const base=(i*(sides+1)+j)*stride;
            const a=mix(base),b=mix(base+1),c=mix(base+2);
            const vy=b*cx-c*sx,vz=b*sx+c*cx,dx=a*cy-vz*sy,dz=a*sy+vz*cy;
            const m=scale/(1-.065*dz);depth+=dz;
            edge.push([w*.5+(dx*cz-vy*sz)*m,h*.5-(dx*sz+vy*cz)*m]);
          }
          pts.push({edge,depth:depth*2/sides});
        }
        pts.sort((a,b)=>a.depth-b.depth);
        ctx.lineJoin='round';
        for(const {edge,depth} of pts){
          const xs=edge.map(p=>p[0]),ys=edge.map(p=>p[1]);
          const g=ctx.createLinearGradient(min(...xs),min(...ys),max(...xs),max(...ys));
          ['#081849','#2545c9','#9bdcff','#1648f1','#0b2061','#487ced','#02103d'].forEach((c,i)=>g.addColorStop(i/6,c));
          ctx.beginPath();edge.forEach(([X,Y])=>ctx.lineTo(X,Y));ctx.closePath();
          ctx.fillStyle=g;ctx.fill();
          ctx.lineWidth=w/600;ctx.strokeStyle='rgba(206,236,255,'+clamp(.39+depth*.45,.09,.8)+')';ctx.stroke();
        }
      }
    };
  }
  let engine,from,to,which=0,frame=0,playing=true,started=0,last=0;
  let mix=1,startMix=-1000,down=null,spin=0,aim=0,tip=0,target=0,scroll=0,rx=0,ry=0;
  const wake=()=>{if(!frame && playing && !document.hidden)frame=requestAnimationFrame(update)};
  const set=n=>{
    if(which===n&&to)return;
    if(!to)from=to=shape(n);
    else {
      if(mix===1)from=to;
      else for(let j=0;j<size;j++)from[j]+=(to[j]-from[j])*mix;
      to=shape(n);
      startMix=performance.now();mix=0;
    }
    which=n;
    engine.supply(from,to);wake();
  };
  function update(now){
    frame=0;
    if(!playing||document.hidden)return;
    const flat=motion.matches,dt=clamp(now-last,5,54);last=now;
    if(!started)started=now;
    const intro=flat?0:pow(max(0,1-(now-started)/1700),3);
    const m=flat?1:clamp((now-startMix)/825,0,1);
    mix=m*m*(3-2*m);
    const factor=flat?1:1-Math.exp(-dt/(down?56:135));
    spin+=(aim-spin)*factor;tip+=(target-tip)*factor;
    rx+=((flat?0:scroll)-rx)*factor;
    ry+=(sin(mix*PI)-ry)*factor;
    const phase=flat?0:clamp((now-started)/4550,0,1);
    const pulse=flat?0:sin(phase*tau)*(1-phase);
    const tilt=clamp(tip+.31*intro+rx*.56+pulse*.12,-1.2,1.2);
    const turn=spin-.58*intro+rx*.51+ry*.47;
    const rotate=rx*-.41+.27*intro+.096*pulse;
    const fit=1/(1+.16*abs(sin(turn))+.10*abs(sin(tilt))+.055*abs(rotate));
    engine.draw(canvas.width,canvas.height,tilt,turn,rotate,mix,rx*3+intro*3+ry*4+pulse,fit);
    if(!still.hidden){still.hidden=true;canvas.classList.add("ready")}
    if((!flat&&phase<1)||m<1||abs(aim-spin)+abs(target-tip)+abs(scroll-rx)+abs(ry)>.001)wake();
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const scale=min(2,window.devicePixelRatio||1,1280/w,1070/h);
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    wake();
  }
  function fallback(){
    const copy=canvas.cloneNode(false);
    canvas.replaceWith(copy);canvas=copy;
    engine=software(canvas.getContext('2d'));if(to)engine.supply(from,to);
    bind();resize();
  }
  function reset(){
    down=null;aim=target=0;wake();
  }
  function bind(){
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary)return;
      down=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if(!e.isPrimary||motion.matches)return;
      if(down){
        aim=clamp((e.clientX-down[0])/canvas.clientWidth,-1,1)*4.2;
        target=(e.clientY-down[1])/canvas.clientHeight*1.3;
      }else if(e.pointerType==='mouse'){
        aim=(e.offsetX/canvas.clientWidth-.5)*.67;
        target=(e.offsetY/canvas.clientHeight-.5)*.45;
      }else return;
      wake();
    });
    canvas.addEventListener('pointerup',e=>{
      if(!down||!e.isPrimary)return;
      const dx=e.clientX-down[0],dy=e.clientY-down[1];
      if(abs(dx)>max(38,abs(dy)*1.4))onChange(dx<0?1:-1);
      reset();
    });
    canvas.addEventListener('pointerleave',()=>{if(!down)reset()});
    canvas.addEventListener('pointercancel',reset);
  }
  function read(){
    scroll=motion.matches?0:clamp(window.scrollY/innerHeight,0,1.35);
    wake();
  }
  try{
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
    if(!gl)fallback();
    else{
      engine=gpu(gl);
      canvas.addEventListener('webglcontextlost',fallback,{once:true});
      bind();
    }
  }catch{fallback()}
  const box=canvas.parentElement;
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(box);
  else window.addEventListener('resize',resize);
  if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{
    playing=e.isIntersecting;if(playing)read();
  }).observe(box);
  document.addEventListener('visibilitychange',wake);
  window.addEventListener('scroll',read,{passive:true});
  motion.addEventListener('change',()=>{started=-5000;reset();read()});
  resize();read();
  return set;
}
