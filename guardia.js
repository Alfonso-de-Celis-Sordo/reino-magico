'use strict';
// Service worker. Descifra en el dispositivo los archivos de c/ y se los da al juego como si estuvieran sueltos.
// También los guarda, todavía cifrados, para que el juego abra sin conexión, y lleva la partida a la nube.
importScripts('llave.js');
const CAJA='reino-archivos';
const TIPOS={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',txt:'text/plain; charset=utf-8',svg:'image/svg+xml',webp:'image/webp',woff:'font/woff',mp3:'audio/mpeg'};
const sitio=nombre=>RAIZ+'c/'+nombre;
let abierto=null;       // {aes, archivos}: se pierde cuando el navegador duerme al guardia y se rehace solo
const claros=new Map;   // últimos archivos descifrados; Safari pide cada audio en dos o tres trozos

self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(u.origin!==self.location.origin||!u.pathname.startsWith(RAIZ))return;
 const ruta=decodeURIComponent(u.pathname.slice(RAIZ.length));
 if(ruta==='partida')return e.respondWith(partida(e.request).catch(()=>new Response('',{status:503})));
 // Lo que está en claro en el servidor: la propia puerta y los archivos cifrados.
 if(e.request.method!=='GET'||/^(c\/|guardia\.js$|llave\.js$|icono\.png$)/.test(ruta))return;
 if(e.request.mode==='navigate'){
  if(ruta&&ruta!=='index.html')return;
  const pagina=entrar(e.request);
  e.respondWith(pagina);
  e.waitUntil(pagina.then(completar).catch(()=>{}));
 }else e.respondWith(archivo(e.request,ruta).catch(()=>Response.error()));
});

async function llave(){
 const bytes=await llaveGuardada();
 if(!bytes)throw Error('sin llave');
 return cerrojo(bytes);
}
// El índice dice qué archivo cifrado corresponde a cada archivo del juego.
async function indice(aes,fresco){
 const caja=await caches.open(CAJA),guardado=await caja.match(sitio('indice'));
 const leer=async r=>JSON.parse(new TextDecoder().decode(await descifrar(aes,'indice',await r.arrayBuffer()))).archivos;
 if(fresco||!guardado){
  let r=null;
  try{r=await fetch(sitio('indice'),{cache:'no-cache',signal:limite(guardado?3000:20000)})}catch{}
  if(r&&r.ok){
   const copia=r.clone(),archivos=await leer(r); // si la llave ha cambiado, falla aquí y se vuelve a la puerta
   await caja.put(sitio('indice'),copia);
   return archivos;
  }
 }
 if(!guardado)throw Error('sin índice');
 return leer(guardado);
}
function limite(ms){const c=new AbortController;setTimeout(()=>c.abort(),ms);return c.signal}

// Cada vez que se abre el juego: índice al día y, si algo no cuadra, la puerta.
async function entrar(peticion){
 try{
  const aes=await llave();
  abierto={aes,archivos:await indice(aes,true)};
  return await archivo(peticion,'index.html');
 }catch{return fetch(peticion)}
}
async function abrir(){
 if(!abierto){const aes=await llave();abierto={aes,archivos:await indice(aes,false)}}
}
async function archivo(peticion,ruta){
 await abrir();
 if(!abierto.archivos[ruta])return new Response('',{status:404});
 let datos;
 try{datos=await claro(abierto.archivos[ruta])}
 catch{ // el juego se actualizó con esta página abierta: se busca la versión nueva
  abierto={aes:abierto.aes,archivos:await indice(abierto.aes,true)};
  datos=await claro(abierto.archivos[ruta]);
 }
 return trozo(peticion,datos,TIPOS[ruta.split('.').pop()]||'application/octet-stream');
}
function claro(nombre){
 let datos=claros.get(nombre);
 if(!datos){
  datos=cifrado(nombre).then(r=>r.arrayBuffer()).then(b=>descifrar(abierto.aes,nombre,b));
  claros.set(nombre,datos);
  datos.catch(()=>claros.delete(nombre));
  if(claros.size>80)claros.delete(claros.keys().next().value);
 }
 return datos;
}
async function cifrado(nombre){
 const caja=await caches.open(CAJA),guardado=await caja.match(sitio(nombre));
 if(guardado)return guardado;
 const r=await fetch(sitio(nombre),{cache:'no-store'});
 if(!r.ok)throw Error(nombre+' '+r.status);
 await caja.put(sitio(nombre),r.clone());
 return r;
}
// Safari solo reproduce un audio si recibe exactamente el trozo que pide.
function trozo(peticion,datos,tipo){
 const n=datos.byteLength,m=/^bytes=(\d*)-(\d*)$/.exec(peticion.headers.get('range')||'');
 const cabeceras={'content-type':tipo,'accept-ranges':'bytes','cache-control':'no-cache'};
 if(!m||!m[1]&&!m[2])return new Response(datos,{headers:{...cabeceras,'content-length':String(n)}});
 const a=m[1]?Number(m[1]):Math.max(0,n-Number(m[2])),b=m[1]&&m[2]?Math.min(Number(m[2]),n-1):n-1;
 if(a>b)return new Response('',{status:416,headers:{'content-range':'bytes */'+n}});
 return new Response(datos.slice(a,b+1),{status:206,headers:{...cabeceras,'content-length':String(b-a+1),'content-range':'bytes '+a+'-'+b+'/'+n}});
}
// La partida se cifra aquí, con otro cerrojo de la misma llave: la nube solo recibe un código y un texto ilegible.
// «partida.json» dice dónde está la nube. Si no viene con el juego, cada dispositivo guarda solo la suya.
async function partida(peticion){
 await abrir();
 const ficha=abierto.archivos['partida.json'];
 if(!ficha)return new Response('',{status:501});
 const texto=datos=>new TextDecoder().decode(datos),json=x=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
 const {url,clave}=JSON.parse(texto(await claro(ficha))),bytes=await llaveGuardada();
 const id=await codigo(bytes,'partida-id'),aes=await cerrojo(bytes,'partida');
 const pedir=async(funcion,datos)=>{
  const r=await fetch(url+'/rest/v1/rpc/'+funcion,{method:'POST',cache:'no-store',signal:limite(15000),headers:{apikey:clave,'content-type':'application/json'},body:JSON.stringify({p_id:id,...datos})});
  if(!r.ok)throw Error(funcion+' '+r.status);
  return r.json();
 };
 if(peticion.method==='POST'){
  const {version,partida}=await peticion.json();
  let t='';for(const b of await cifrar(aes,id,bytesDe(JSON.stringify(partida))))t+=String.fromCharCode(b);
  return json({version:await pedir('guardar_partida',{p_version:version,p_datos:btoa(t)})});
 }
 const [fila]=await pedir('leer_partida');
 if(!fila)return json({version:0,partida:null});
 return json({version:fila.version,partida:JSON.parse(texto(await descifrar(aes,id,Uint8Array.from(atob(fila.datos),c=>c.charCodeAt(0)).buffer)))});
}
// Con el juego ya abierto, descarga lo que falte y borra lo de versiones anteriores.
async function completar(){
 if(!abierto)return;
 const faltan=new Set(Object.values(abierto.archivos));
 await new Promise(r=>setTimeout(r,4000));
 const caja=await caches.open(CAJA);
 for(const p of await caja.keys()){
  const nombre=p.url.split('/').pop();
  if(!faltan.delete(nombre)&&nombre!=='indice')await caja.delete(p);
 }
 const cola=[...faltan];
 const turno=async()=>{while(cola.length)await cifrado(cola.shift())};
 await Promise.all([turno(),turno(),turno(),turno()]);
}
