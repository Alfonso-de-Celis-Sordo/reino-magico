'use strict';
// Web de mentira cifrada con una llave de prueba, con dos tonos.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{web}=require('./herramientas/cifrar.cjs');
const T={'.html':'text/html','.js':'text/javascript','.png':'image/png'},pre='/reino-magico/',llave=Buffer.alloc(16,7),saltan=[];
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
module.exports={srv,saltan,enlace:'#llave='+llave.toString('base64url'),base:'http://localhost:8123'+pre};
