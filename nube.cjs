'use strict';
// Una nube de mentira con las mismas respuestas que las funciones de herramientas/partidas.sql.
// No es un test: la usan puerta.cjs y herramientas/comprobar-web.cjs.
module.exports=class Nube{
 clave='clave-publicable-de-prueba';filas=new Map;recibido=[];caida=false;
 // Devuelve [estado, respuesta].
 atender(ruta,clave,cuerpo){
  this.recibido.push(ruta+' '+clave+' '+cuerpo);
  if(this.caida)return[540,{}];
  if(clave!==this.clave)return[401,{}];
  const{p_id,p_version,p_datos}=JSON.parse(cuerpo),fila=this.filas.get(p_id);
  if(ruta==='/rest/v1/rpc/leer_partida')return[200,fila?[fila]:[]];
  if(ruta!=='/rest/v1/rpc/guardar_partida')return[404,{}];
  if((fila?.version||0)!==p_version)return[200,null];
  this.filas.set(p_id,{datos:p_datos,version:p_version+1});return[200,p_version+1];
 }
};
