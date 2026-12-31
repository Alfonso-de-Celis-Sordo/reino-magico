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
// Sin toques: en silencio, que Safari lo permite. «control» no pasa por el guardia.
window.nube=async()=>{const leer=()=>fetch('partida').then(r=>r.json()),antes=await leer(),g=await fetch('partida',{method:'POST',body:JSON.stringify({version:0,partida:{prueba:'ñandú'}})}).then(r=>r.json());return JSON.stringify([antes,g,await leer()])};
window.toques=[];for(const e of['touchstart','pointerdown','click'])addEventListener(e,x=>toques.push(e+':'+(x.target.id||x.target.tagName)),true);
window.mudo=async(n,f)=>{try{const a=new Audio();a.muted=true;a.src=n==='entregado'?await listo(f):f;const o=oir(a);a.play().catch(e=>res[n+'MudoPlay']=e.name+': '+e.message);res[n+'Mudo']=await o}catch(e){res[n+'Mudo']='fallo '+e.name+': '+e.message}};
con('directo',()=>{const a=new Audio();a.src='uno.mp3?v=1';const o=oir(a);a.play().catch(e=>res.directoPlay=e.name+': '+e.message);return o});
con('entregado',async()=>{const a=new Audio();a.play().catch(()=>{});const u=await listo('uno.mp3');a.src=u;const o=oir(a);a.play().catch(e=>res.entregadoPlay=e.name+': '+e.message);return o});
// Como el juego: un solo reproductor activado con un toque, que luego dice varias frases sin más toques.
con('cadena',async()=>{const a=uno=new Audio(),n=[];a.src='uno.mp3';let p=a.play();await p;await new Promise(r=>a.onended=r);n.push('primera');for(const f of['dos.mp3','uno.mp3']){await new Promise(r=>setTimeout(r,1500));a.src=f;await a.play();await new Promise(r=>a.onended=r);n.push(f)}a.src=await listo('dos.mp3');await a.play();await new Promise(r=>a.onended=r);n.push('entregada');return n.join(' > ')});
</script>`;
const Nube=require('./nube.cjs');let nube=new Nube;
const sitio=web(llave,new Map([['partida.json',Buffer.from(JSON.stringify({url:'http://localhost:8123/nube',clave:nube.clave}))],['index.html',Buffer.from(pagina)],['uno.mp3',fs.readFileSync(path.join(__dirname,'uno.mp3'))],['dos.mp3',fs.readFileSync(path.join(__dirname,'dos.mp3'))]]));
const trozo=(q,r)=>{const d=fs.readFileSync(path.join(__dirname,'uno.mp3')),m=/^bytes=(\d+)-(\d*)$/.exec(q.headers.range||''),a=m?+m[1]:0,b=m&&m[2]?Math.min(+m[2],d.length-1):d.length-1;r.writeHead(m?206:200,{'content-type':'audio/mpeg','accept-ranges':'bytes','content-length':b-a+1,...(m?{'content-range':`bytes ${a}-${b}/${d.length}`}:{})});r.end(d.subarray(a,b+1))};
const srv=http.createServer((q,r)=>{if(q.url.startsWith('/llano/'))return trozo(q,r);
 if(q.url.startsWith('/nube/')){let t='';return void q.on('data',d=>t+=d).on('end',()=>{const[e,x]=nube.atender(q.url.slice(5),q.headers.apikey,t);r.writeHead(e,{'content-type':'application/json'});r.end(JSON.stringify(x))})}
 const u=q.url.split('?')[0],f=u.startsWith(pre)?u.slice(pre.length)||'index.html':'no',b=sitio.get(f);if(!b)saltan.push(u+' · '+(q.headers['user-agent']||'').slice(0,70)+' · '+(q.headers.range||'sin rango'));r.writeHead(b?200:404,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)});
module.exports={nubeNueva(){nube=new Nube},srv,saltan,enlace:'#llave='+llave.toString('base64url'),base:'http://localhost:8123'+pre};
