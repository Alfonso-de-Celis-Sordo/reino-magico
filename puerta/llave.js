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

async function cerrojo(bytes){
 const base=await crypto.subtle.importKey('raw',bytes,'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:bytesDe('archivos')},base,{name:'AES-GCM',length:256},false,['decrypt']);
}
// Cada archivo de c/ son 12 bytes de vector inicial y el contenido cifrado. El nombre va firmado: no se pueden intercambiar.
const descifrar=(aes,nombre,datos)=>crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(datos,0,12),additionalData:bytesDe(nombre)},aes,new Uint8Array(datos,12));
