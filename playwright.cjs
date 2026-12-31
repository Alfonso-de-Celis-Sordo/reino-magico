'use strict';
// Lo mismo con el WebKit de Playwright en un Mac.
const {webkit,devices}=require('playwright'),{srv,saltan,enlace,base}=require('./sitio.cjs');
(async()=>{
 await new Promise(r=>srv.listen(8123,r));const n=await webkit.launch();
 try{const p=await (await n.newContext({...devices['iPad (gen 7)']})).newPage();await p.goto(base+enlace);await p.waitForFunction("document.title==='Mini'",null,{timeout:15000});saltan.length=0;
  for(const b of['directo','entregado','cadena']){await p.tap('#'+b);await p.waitForFunction(`res.${b}`,null,{timeout:20000}).catch(()=>{});console.log('  '+b+':',await p.evaluate(`res.${b}+' '+(res.${b}Play||'')`))}
  console.log('  peticiones que se saltan al guardia:',saltan.length?saltan:'ninguna');
 }finally{await n.close();srv.close();srv.closeAllConnections()}
})().catch(e=>{console.error('FALLA',e.message);process.exit(1)});
