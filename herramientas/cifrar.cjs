'use strict';
// Cifra el juego con la llave de la familia, para que en la web pública no se pueda leer nada.
// El mismo contenido da siempre el mismo archivo: al publicar solo cambia lo que de verdad ha cambiado.
const C=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const RAIZ=path.join(__dirname,'..'),PUERTA=path.join(RAIZ,'puerta'),DIST=path.join(RAIZ,'dist');
const derivar=(llave,uso)=>Buffer.from(C.hkdfSync('sha256',llave,Buffer.alloc(0),uso,32));
const listar=(dir,pre='')=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?listar(path.join(dir,e.name),pre+e.name+'/'):[pre+e.name]).sort();
const leerJuego=()=>new Map(listar(DIST).map(ruta=>[ruta,fs.readFileSync(path.join(DIST,ruta))]));

// Devuelve las piezas cifradas (nombre → contenido) y qué pieza corresponde a cada archivo del juego.
function cifrar(llave,juego=leerJuego(),version=''){
 const aes=derivar(llave,'archivos'),firma=derivar(llave,'nombres'),archivos={},piezas=new Map;
 const huella=(uso,ruta,datos)=>C.createHmac('sha256',firma).update(uso+'\0'+ruta+'\0').update(C.createHash('sha256').update(datos).digest()).digest();
 const cerrar=(nombre,ruta,datos)=>{
  const iv=huella('vector',ruta,datos).subarray(0,12),c=C.createCipheriv('aes-256-gcm',aes,iv).setAAD(Buffer.from(nombre));
  piezas.set(nombre,Buffer.concat([iv,c.update(datos),c.final(),c.getAuthTag()]));
 };
 for(const[ruta,datos]of juego)cerrar(archivos[ruta]=huella('nombre',ruta,datos).toString('hex').slice(0,32),ruta,datos);
 cerrar('indice','indice',Buffer.from(JSON.stringify({version,archivos})));
 return{archivos,piezas};
}
// La web entera, tal como se sube: la puerta en claro y todo lo demás cifrado en c/.
function web(llave,juego,version){
 const sitio=new Map(fs.readdirSync(PUERTA).map(f=>[f,fs.readFileSync(path.join(PUERTA,f))]));
 sitio.set('.nojekyll',Buffer.alloc(0));
 // Git no debe tocar los finales de línea: estropearía los archivos cifrados.
 sitio.set('.gitattributes',Buffer.from('* -text\n'));
 sitio.set('README.md',Buffer.from('Web privada de una familia. Los archivos están cifrados y no se pueden usar sin su llave.\n'));
 for(const[nombre,datos]of cifrar(llave,juego,version).piezas)sitio.set('c/'+nombre,datos);
 return sitio;
}
module.exports={cifrar,web,leerJuego,RAIZ,PUERTA};
