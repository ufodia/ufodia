// Local-only export of the exact scene used on the website. Requires playwright-core and Chrome.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),file=n=>path.join(root,'assets',n);
const mark=fs.readFileSync(file('selimoglu-light.svg'),'utf8');
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:900,height:710}});
 // Bake the paper texture once so the browser can tile it without a live filter.
 const grain=await p.evaluate(()=>{
   const tile=document.createElement('canvas');
   tile.width=tile.height=128;
   const ctx=tile.getContext('2d'),im=ctx.createImageData(128,128);
   let seed=102;
   for(let i=0;i<im.data.length;i+=4){
     seed=Math.imul(seed,1664525)+1013904223>>>0;
     im.data[i]=im.data[i+1]=im.data[i+2]=seed>>>24;
     im.data[i+3]=43;
   }
   ctx.putImageData(im,0,0);
   return tile.toDataURL('image/webp',.36);
 });
 fs.writeFileSync(file('light-grain.webp'),Buffer.from(grain.split(',')[1],'base64'));
 await p.setContent('<style>*{margin:0}canvas{width:900px;height:710px;display:block}</style><canvas></canvas><img hidden src="data:image/svg+xml;base64,'+Buffer.from(mark).toString('base64')+'">');
 await p.addScriptTag({path:path.join(root,'src/light.js')});
 await p.evaluate(async()=>{await document.images[0].decode();window.art=await lightField(document.querySelector('canvas'),document.images[0])});
 for(let i=0;i<4;i++){
   const image=await p.evaluate(i=>{
     art.paint(i,0);
     const canvas=document.querySelector('canvas');
     const thumb=document.createElement('canvas');
     thumb.width=486;thumb.height=384;
     thumb.getContext('2d').drawImage(canvas,0,0,486,384);
     return [canvas.toDataURL('image/webp',i===0?.78:.89),thumb.toDataURL('image/webp',.66)]
   },i);
   if(i===0)fs.writeFileSync(file('light-early.webp'),Buffer.from(image[1].split(',')[1],'base64'));
   const bytes=Buffer.from(image[0].split(',')[1],'base64');
   if(bytes.length<5000||!image[0].startsWith('data:image/webp'))throw Error('Invalid frame '+i);
   fs.writeFileSync(file('light-'+i+'.webp'),bytes);console.log(i,bytes.length);
 }
 await p.setViewportSize({width:512,height:512});
 await p.setContent('<style>body{margin:0;display:grid;place-items:center;height:100vh;background:#0b0b0b}svg{width:83%;height:auto}</style>'+mark);
 await p.screenshot({path:file('light-512.png')});
 await p.setViewportSize({width:1200,height:630});
 const fonts=['normal','italic'].flatMap(style=>['latin','latin-ext'].map(subset=>
   '@font-face{font-family:Serif;src:url(data:font/woff2;base64,'+fs.readFileSync(file('fonts/instrument-serif-'+subset+'-400-'+style+'.woff2')).toString('base64')+');font-style:'+style+';unicode-range:'+(subset==='latin'?'U+0000-00FF':'U+0100-024F')+'}')).join('');
 const data=fs.readFileSync(file('light-0.webp')).toString('base64');
 for(const tr of [true,false]){
   await p.setContent('<!doctype html><html><style>'+fonts+'body{margin:0;background:#0b0b0b;color:#f4efe4}header{position:absolute;left:64px;top:51px;display:flex;align-items:center;gap:12px;font:36px Georgia;letter-spacing:-1px}svg{width:60px;height:60px}h1{font:400 116px/1 Serif;letter-spacing:-.024em;position:absolute;top:196px;left:68px;margin:0}em{color:#edc184}img{position:absolute;width:818px;top:-6px;left:441px;mix-blend-mode:screen;mask-image:radial-gradient(ellipse 50% 50%,black 66%,transparent)}footer{position:absolute;bottom:59px;left:71px;font:17px Arial;letter-spacing:3px;color:#edc184}</style><img src="data:image/webp;base64,'+data+'"><header>'+mark+'Selimoglu</header><h1>'+(tr?'Her şey bir<br><em>soruyla</em> başlar.':'It starts with<br>a <em>question.</em>')+'</h1><footer>'+(tr?'BAĞIMSIZ YAZILIM ATÖLYESİ':'INDEPENDENT SOFTWARE STUDIO')+'</footer></html>');
   await p.evaluate(()=>document.fonts.ready);
   await p.screenshot({path:file('light-'+(tr?'tr':'en')+'.jpg'),quality:93});
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
