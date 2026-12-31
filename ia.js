/* Reemplaza lo que claude.ai le daba a la página: la IA (con tu propia clave) y el historial.
   La clave viaja únicamente a api.anthropic.com. Se olvida al cerrar la pestaña, salvo que se pida recordarla:
   lo recordado lo pueden leer las demás páginas publicadas en este mismo dominio (*.github.io del usuario). */
{
const K='sim-clave',M='sim-informe',ls=localStorage,ss=sessionStorage;
const CHAT='claude-haiku-5-5'; // el prospecto: el más rápido, para que no haya silencios
const client=key=>new AnthropicSDK({apiKey:key,dangerouslyAllowBrowser:true,maxRetries:1});
function explain(e){
 const A=AnthropicSDK,m=String(e?.message||'');
 if(e instanceof A.APIUserAbortError)return{code:'cancelled'};
 if(e instanceof A.AuthenticationError)return{fatal:true,msg:'La clave no es válida o venció. Revísala en «Conexión con la IA».'};
 if(e?.status===402||/credit balance/i.test(m))return{fatal:true,msg:'Tu cuenta de la API no tiene crédito. Se carga en platform.claude.com, en Billing.'};
 if(/anthropic-workspace-id/i.test(m))return{fatal:true,msg:'Esa clave es de toda la organización. Crea una con «Scope» en un solo workspace.'};
 if(e instanceof A.PermissionDeniedError)return{fatal:true,msg:'Tu cuenta no permite usar la clave desde el navegador, o la clave no tiene permiso.'};
 if(e instanceof A.RateLimitError)return{fatal:true,msg:'Llegaste al límite de uso de la API por ahora. Espera un minuto y sigue.'};
 if(e instanceof A.APIConnectionError)return{code:'network',msg:'No pude conectarme. Revisa tu internet.'};
 return{code:'error',msg:m.slice(0,200)}}
async function ask(key,body,opt){
 let r;try{r=await client(key).messages.create(body,opt)}catch(e){throw explain(e)}
 const text=r.content.filter(b=>b.type==='text').map(b=>b.text).join('').trim();
 if(r.stop_reason==='refusal'||!text)throw{code:'empty',msg:'La IA no respondió.'};
 return{text,stop:r.stop_reason}}
const str={type:'string'},list={type:'array',items:str},obj=p=>({type:'object',properties:p,required:Object.keys(p),additionalProperties:false});
const INFORME=obj({puntaje:{type:'integer'},titulo:str,resumen:str,etapas:{type:'array',items:obj({etapa:str,nota:{type:'string',enum:['bien','regular','mal','no llegó']},por_que:str})},bien:list,objeciones:{type:'array',items:obj({objecion:str,respuesta:str,nota:{type:'string',enum:['bien','regular','mal']},por_que:str,mejor:str})},mejorar:list,alertas:list,proxima:str});
function sampler(key){
 const s=(messages,{signal}={})=>ask(key,{model:CHAT,max_tokens:1024,thinking:{type:'disabled'},output_config:{effort:'low'},messages},{signal,timeout:20000});
 s.json=async text=>{const r=await ask(key,{model:IA.informe(),max_tokens:16000,output_config:{effort:'medium',format:{type:'json_schema',schema:INFORME}},messages:[{role:'user',content:text}]},{timeout:180000});
  if(r.stop!=='end_turn')throw{code:'invalid_json'};return JSON.parse(r.text)};
 return s}
const IA=window.IA={
 clave:()=>ss.getItem(K)||ls.getItem(K)||'',
 recordada:()=>!!ls.getItem(K),
 informe:()=>ls.getItem(M)||'claude-opus-5-6',
 setInforme:v=>ls.setItem(M,v),
 borrar(){ss.removeItem(K);ls.removeItem(K)},
 async conectar(key,recordar=false){await ask(key,{model:CHAT,max_tokens:64,thinking:{type:'disabled'},output_config:{effort:'low'},messages:[{role:'user',content:'Respondé solo con la palabra: ok'}]},{timeout:20000});IA.borrar();(recordar?ls:ss).setItem(K,key)}};
/* Historial en este navegador: las últimas 100 llamadas */
const read=c=>{try{return JSON.parse(ls.getItem('sim-db-'+c))||{}}catch{return{}}};
const db={
 doc(path){const[c,id]=path.split('/');return{
  async set(v){const d=read(c);d[id]=v;if(c==='calls')for(const k of Object.keys(d).sort((a,b)=>b-a).slice(100))delete d[k];ls.setItem('sim-db-'+c,JSON.stringify(d))},
  async get(){const v=read(c)[id];return{exists:v!==undefined,data:()=>v}}}},
 collection(c){return{orderBy:()=>({limit:n=>({async get(){return{docs:Object.entries(read(c)).sort((a,b)=>b[1].at-a[1].at).slice(0,n).map(([id,v])=>({id,data:()=>v}))}}})})}}};
window.claude={use:async n=>n==='sample'?(IA.clave()?sampler(IA.clave()):null):n==='db'?db:null};
}
