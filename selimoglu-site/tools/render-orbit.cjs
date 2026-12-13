// Generate the no-script fallback directly from the interactive model.
// Run after build-site.py using Chrome and playwright-core on the source host.
const {chromium}=require('playwright-core');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    const p=await browser.newPage({viewport:{width:720,height:600}});
    await p.setContent('<style>body{margin:0}canvas{width:720px;height:600px}</style><div><canvas></canvas></div>');
    await p.addScriptTag({path:path.join(root,'src/orbit.js')});
    const data=await p.evaluate(async()=>{
      const canvas=document.querySelector('canvas');
      const still=document.createElement('div');
      const init=foundryScene(canvas,still,matchMedia('(min-width:0px)'),()=>{});
      if(!canvas.getContext('webgl2'))throw Error('WebGL 2 required to render artwork');
      init(0);
      await new Promise(requestAnimationFrame);
      return canvas.toDataURL('image/webp',.9);
    });
    const img=Buffer.from(data.split(',')[1],'base64');
    if(img.length<5000 || !data.startsWith('data:image/webp'))throw Error('Invalid poster');
    fs.writeFileSync(path.join(root,'assets/orbit-still.webp'),img);
    console.log('Orbit',img.length,'bytes');
    const file=name=>path.join(root,'assets',name);
    const mark=fs.readFileSync(file('selimoglu-orbit.svg'),'utf8');
    const font=fs.readFileSync(file('fonts/instrument-sans-v1.woff2')).toString('base64');
    await p.setViewportSize({width:512,height:512});
    await p.setContent('<style>body{margin:0;background:#f5f7fb;display:grid;place-items:center;height:100vh}svg{width:78%}</style>'+mark);
    await p.screenshot({type:'png',path:file('orbit-512.png')});
    await p.setViewportSize({width:1200,height:630});
    for(const lang of ['tr','en']){
      const tr=lang==='tr';
      await p.setContent('<!doctype html><html lang="'+lang+'"><style>'+
        '@font-face{font-family:Studio;src:url(data:font/woff2;base64,'+font+') format("woff2");font-weight:400 700}'+
        'body{margin:0;color:#101521;background:radial-gradient(ellipse 45% 65% at 74% 48%,#d5e3ff,transparent),#f5f7fb;font-family:Studio,Arial}'+
        'main{padding:59px 0 0 70px}header{display:flex;align-items:center;gap:14px;font-size:30px;letter-spacing:-.045em;font-weight:630}svg{width:48px}'+
        'h1{font-size:'+(tr?128:110)+'px;line-height:.98;letter-spacing:-.065em;margin:75px 0 0 -6px;font-weight:575}b{color:#214deb}'+
        'img{width:680px;position:absolute;right:-30px;top:28px}footer{position:absolute;bottom:64px;font:550 24px Studio;color:#43516b;letter-spacing:-.02em}'+
        '</style><main><header>'+mark+'Selimoglu Idea Foundry</header><h1>'+(tr?'Fikirler<br>şekil alır':'Ideas<br>take shape')+'<b>.</b></h1>'+
        '<img src="'+data+'"><footer>'+(tr?'Tarayıcı demoları ve yapay zekâ becerileri':'Browser demos and open-source AI skills')+'</footer></main></html>');
      await p.evaluate(()=>document.fonts.ready);
      await p.screenshot({type:'jpeg',quality:93,path:file('orbit-'+lang+'.jpg')});
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
