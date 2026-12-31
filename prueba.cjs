'use strict';
// ¿Suena en Safari un audio cifrado que descifra el service worker?
// Uso: node prueba.cjs mac | ipad | iphone
const {spawn}=require('node:child_process'),{srv,saltan,enlace,base,nubeNueva}=require('./sitio.cjs'),donde=process.argv[2]||'mac';
const espera=ms=>new Promise(r=>setTimeout(r,ms));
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
  const t=Date.now();await wd('POST',id+'/url',{url:'about:blank'});await wd('POST',id+'/url',{url:base+enlace});
  if(!await hasta("return document.title==='Mini'",'abrir con la llave'))return process.exitCode=1;
  console.log('  abre con la llave en',Date.now()-t,'ms · la dirección conserva la llave:',await js("return location.hash.startsWith('#llave=')"));
  saltan.length=0;
  nubeNueva();await js("nube().then(x=>res.nube=x,e=>res.nube='fallo '+e.name+': '+e.message)");console.log('  la nube:',await hasta('return res.nube','la nube',15000));
  // Dos formas de tocar: la normal de WebDriver y un dedo simulado.
  const dedo=async css=>{const e=await wd('POST',id+'/element',{using:'css selector',value:css});await wd('POST',id+'/actions',{actions:[{type:'pointer',id:'dedo',parameters:{pointerType:'touch'},actions:[{type:'pointerMove',duration:0,x:0,y:0,origin:e},{type:'pointerDown',button:0},{type:'pause',duration:90},{type:'pointerUp',button:0}]}]})};
  await toca('#directo').catch(e=>console.log('  toque normal:',e.message));
  let tocan=!!await hasta("return toques.some(t=>t.startsWith('click'))",'el toque normal',6000);
  if(!tocan){await dedo('#directo').catch(e=>console.log('  dedo:',e.message));tocan=!!await hasta("return toques.some(t=>t.startsWith('click'))",'el dedo',6000)}
  console.log('  toques que recibe la página:',JSON.stringify(await js('return toques')));
  for(const[n,f]of[['control','/llano/uno.mp3'],['directo','uno.mp3?v=9'],['entregado','dos.mp3']]){await js(`mudo('${n}','${f}')`);console.log('  en silencio,',n+':',await hasta(`return res.${n}Mudo`,n+' en silencio',12000),await js(`return res.${n}MudoPlay||''`))}
  if(tocan)for(const b of['directo','entregado','cadena']){await js(`delete res.${b}`);await toca('#'+b);console.log('  '+b+':',await hasta(`return res.${b}`,b,20000),await js(`return res.${b}Play||''`))}
  console.log('  peticiones que se saltan al guardia:',saltan.length?saltan:'ninguna');
  await wd('POST',id+'/url',{url:base});console.log('  vuelve a abrir sin el enlace:',!!await hasta("return document.title==='Mini'",'volver'));
 }finally{await wd('DELETE',id).catch(()=>{});drv.kill();srv.close();srv.closeAllConnections()}
})().catch(e=>{console.error('FALLA',e.message);process.exit(1)});
