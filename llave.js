'use strict';
// Lo comparten la puerta (index.html) y el guardia (guardia.js): la llave de la familia y el descifrado.
// La llave viaja detrás de «#» en el enlace, así que el navegador nunca la envía a ningún servidor.
const RAIZ=new URL('./',self.location.href).pathname;
const bytesDe=t=>new TextEncoder().encode(t);

// Acepta el enlace entero, «#llave=…» o la llave sola: 16 bytes en base64url.
function leerLlave(t){
 const m=/(?:^|llave=)([\w-]{22})$/.exec(String(t||'').trim());
 return m&&Uint8Array.from(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
}
function almacen(modo,hacer){
 return new Promise((bien,mal)=>{
  const abrir=indexedDB.open('reino-puerta',1);
  abrir.onupgradeneeded=()=>abrir.result.createObjectStore('llave');
  abrir.onerror=()=>mal(abrir.error);
  abrir.onsuccess=()=>{
   const db=abrir.result,t=db.transaction('llave',modo),r=hacer(t.objectStore('llave'));
   t.oncomplete=()=>{db.close();bien(r.result)};
   t.onerror=t.onabort=()=>{db.close();mal(t.error)};
  };
 });
}
const llaveGuardada=()=>almacen('readonly',o=>o.get('familia'));
const guardarLlave=bytes=>almacen('readwrite',o=>o.put(bytes,'familia'));

// De la llave salen un cerrojo distinto para cada uso y códigos que no permiten adivinarla.
const semilla=bytes=>crypto.subtle.importKey('raw',bytes,'HKDF',false,['deriveKey','deriveBits']);
const receta=uso=>({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:bytesDe(uso)});
const cerrojo=async(bytes,uso='archivos')=>crypto.subtle.deriveKey(receta(uso),await semilla(bytes),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const codigo=async(bytes,uso)=>Array.from(new Uint8Array(await crypto.subtle.deriveBits(receta(uso),await semilla(bytes),128)),b=>b.toString(16).padStart(2,'0')).join('');
// Lo cifrado son 12 bytes de vector inicial y el contenido. El nombre va firmado: no se pueden intercambiar.
const descifrar=(aes,nombre,datos)=>crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(datos,0,12),additionalData:bytesDe(nombre)},aes,new Uint8Array(datos,12));
async function cifrar(aes,nombre,datos){
 const iv=crypto.getRandomValues(new Uint8Array(12)),c=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytesDe(nombre)},aes,datos);
 const todo=new Uint8Array(12+c.byteLength);todo.set(iv);todo.set(new Uint8Array(c),12);return todo;
}
