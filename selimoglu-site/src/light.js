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