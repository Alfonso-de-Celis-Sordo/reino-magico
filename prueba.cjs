'use strict';
// ¿Suena en Safari un audio cifrado que descifra el service worker? Web de mentira, llave de prueba y dos tonos.
// Uso: node prueba.cjs mac | ipad | iphone
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),{web}=require('./herramientas/cifrar.cjs');
const donde=process.argv[2]||'mac',T={'.html':'text/html','.js':'text/javascript','.png':'image/png'},pre='/reino-magico/',llave=Buffer.alloc(16,7),saltan=[];
const pagina=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Mini</title>
<style>button{display:block;width:90%;height:60px;margin:14px auto;font-size:20px}</style>
<button id="directo">directo</button><button id="entregado">entregado</button><button id="cadena">cadena</button><script>
const oir=(a,ms=6000)=>new Promise(r=>{const v=[],t=performance.now();for(const e of['loadedmetadata','canplaythrough','playing','ended','error','stalled','suspend'])a.addEventListener(e,()=>{v.push(e+'@'+Math.round(performance.now()-t)+(e==='error'?':'+a.error?.code+' '+a.error?.message:''));if(e==='ended'||e==='error')r(v.join(' '))});setTimeout(()=>r(v.join(' ')+' SIN ACABAR t='+a.currentTime.toFixed(2)+' listo='+a.readyState),ms)});
const listo=f=>fetch(f).then(r=>r.blob()).then(b=>URL.createObjectURL(b));
window.res={};let uno;
const con=(n,f)=>document.getElementById(n).onclick=async()=>{try{res[n]=await f()}catch(e){res[n]='fallo '+e.name+': '+e.message}};
con('directo',()=>{const a=new Audio();a.src='uno.mp3?v=1';const o=oir(a);a.play().catch(e=>res.directoPlay=e.name+': '+e.message);return o});
con('entregado',async()=>{const a=new Audio();a.play().catch(()=>{});const u=await listo('uno.mp3');a.src=u;const o=oir(a);a.play().catch(e=>res.entregadoPlay=e.name+': '+e.message);return o});
// Como el juego: un solo reproductor activado con un toque, que luego dice varias frases sin más toques.
con('cadena',async()=>{const a=uno=new Audio(),n=[];a.src='uno.mp3';let p=a.play();await p;await new Promise(r=>a.onended=r);n.push('primera');for(const f of['dos.mp3','uno.mp3']){await new Promise(r=>setTimeout(r,1500));a.src=f;await a.play();await new Promise(r=>a.onended=r);n.push(f)}a.src=await listo('dos.mp3');await a.play();await new Promise(r=>a.onended=r);n.push('entregada');return n.join(' > ')});
</script>`;
const sitio=web(llave,new Map([['index.html',Buffer.from(pagina)],['uno.mp3',fs.readFileSync(path.join(__dirname,'uno.mp3'))],['dos.mp3',fs.readFileSync(path.join(__dirname,'dos.mp3'))]]));
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0],f=u.startsWith(pre)?u.slice(pre.length)||'index.html':'no',b=sitio.get(f);if(!b)saltan.push(u+' · '+(q.headers['user-agent']||'').slice(0,70)+' · '+(q.headers.range||'sin rango'));r.writeHead(b?200:404,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)});
const espera=ms=>new Promise(r=>setTimeout(r,ms)),base='http://localhost:8123'+pre;
(async()=>{
 await new Promise(r=>srv.listen(8123,r));
 const drv=spawn('safaridriver',['-p','4455'],{stdio:'inherit'});await espera(2000);
 const wd=async(m,ruta,cuerpo)=>{const r=await fetch('http://localhost:4455'+ruta,{method:m,headers:{'content-type':'application/json'},body:cuerpo&&JSON.stringify(cuerpo)});const j=await r.json();if(j.value?.error)throw Error(j.value.error+': '+j.value.message);return j.value};
 const pide=donde==='mac'?{browserName:'safari'}:{browserName:'safari',platformName:'ios','safari:useSimulator':true,'safari:deviceType':donde==='ipad'?'iPad':'iPhone'};
 let s;for(let i=0;!s;i++)try{s=await wd('POST','/session',{capabilities:{alwaysMatch:pide}})}catch(e){console.log('sesión:',e.message.slice(0,300));if(i>5)throw e;await espera(10000)}
 const id='/session/'+s.sessionId;console.log(donde.toUpperCase(),'·',s.capabilities.browserName,s.capabilities.browserVersion,'·',s.capabilities.platformName,s.capabilities['safari:platformVersion']||'');
 const js=(script,...args)=>wd('POST',id+'/execute/sync',{script,args}),toca=async css=>{const e=await wd('POST',id+'/element',{using:'css selector',value:css});await wd('POST',id+'/element/'+Object.values(e)[0]+'/click',{})};
 const hasta=async(script,que,ms=25000)=>{const fin=Date.now()+ms;let v;while(!(v=await js(script).catch(()=>null))){if(Date.now()>fin){console.log('  NO LLEGA',que,'· se ve:',await js('return document.body.innerText.slice(0,200)').catch(e=>e.message));return null}await espera(200)}return v};
 try{
  await wd('POST',id+'/url',{url:base});
  console.log('  sin llave:',await hasta("return document.getElementById('titulo')?.textContent.startsWith('Esta puerta')&&document.getElementById('titulo').textContent",'la puerta'));
  const t=Date.now();await wd('POST',id+'/url',{url:'about:blank'});await wd('POST',id+'/url',{url:base+'#llave='+llave.toString('base64url')});
  if(!await hasta("return document.title==='Mini'",'abrir con la llave'))return process.exitCode=1;
  console.log('  abre con la llave en',Date.now()-t,'ms · la dirección conserva la llave:',await js("return location.hash.startsWith('#llave=')"));
  saltan.length=0;
  for(const b of['directo','entregado','cadena']){await toca('#'+b);console.log('  '+b+':',await hasta(`return res.${b}`,b,20000),await js(`return res.${b}Play||''`))}
  console.log('  peticiones que se saltan al guardia:',saltan.length?saltan:'ninguna');
  await wd('POST',id+'/url',{url:base});console.log('  vuelve a abrir sin el enlace:',!!await hasta("return document.title==='Mini'",'volver'));
 }finally{await wd('DELETE',id).catch(()=>{});drv.kill();srv.close();srv.closeAllConnections()}
})().catch(e=>{console.error('FALLA',e.message);process.exit(1)});
