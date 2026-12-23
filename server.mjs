import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {openDB,adapters} from './storage.mjs';
import {login,session,logout} from './auth.mjs';
import core from './core.mjs';
const assets=Object.fromEntries(await Promise.all(['index.html','app.js','leaflet.js','leaflet.css','excel.js','map.js','street.js','style.css','login.html'].map(async f=>[f,await readFile(new URL('./web/'+f,import.meta.url),'utf8')])));
const security={'cache-control':'no-store, private','x-content-type-options':'nosniff','referrer-policy':'same-origin','permissions-policy':'camera=(), microphone=(), geolocation=()','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"};
const response=(body,status=200,extra={})=>new Response(body,{status,headers:{...security,...extra}});
const html=(text,status=200)=>response(text,status,{'content-type':'text/html; charset=utf-8'});
const json=(data,status=200)=>response(JSON.stringify(data),status,{'content-type':'application/json; charset=utf-8'});
const page=(error='',status=200)=>html(assets['login.html'].replace('__ERROR__',error),status);
const cookieToken=(r,name)=>r.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
const sameOrigin=(r,origin)=>r.headers.origin===origin&&r.headers['sec-fetch-site']!=='cross-site';
async function body(r,limit){let size=0,chunks=[];for await(const chunk of r){size+=chunk.length;if(size>limit)throw Object.assign(Error('Cerere prea mare.'),{status:413});chunks.push(chunk)}return Buffer.concat(chunks)}
export function startServer({sql=openDB(),host='127.0.0.1',port=8080,origin,secure=false}={}){
 // Local pilot deliberately refuses all public binds. TLS/MFA and review are prerequisites for any external hosting.
 if(!['127.0.0.1','::1'].includes(host))throw Error('Pilotul acceptă numai acces local.');
 const env=adapters(sql),cookieName='apacanal_session';
 let base=origin;
 const server=createServer({maxHeaderSize:8192,requestTimeout:30000,headersTimeout:10000},async(req,res)=>{
  let result;
  try{
   const url=new URL(req.url,base),p=url.pathname,m=req.method,t=cookieToken(req,cookieName);
   if(url.origin!==base||req.headers.host!==new URL(base).host)result=json({error:'Gazdă invalidă.'},400);
   else if(p==='/style.css'&&m==='GET')result=response(assets['style.css'],200,{'content-type':'text/css; charset=utf-8'});
   else if(p==='/login'&&m==='POST'){
    if(!sameOrigin(req,base)||!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded'))result=page('Reîncarcă pagina și încearcă din nou.',403);
    else{const form=new URLSearchParams((await body(req,4096)).toString()),r=await login(sql,form.get('username'),form.get('password'),req.socket.remoteAddress||'unknown');
     result=r.ok?response(null,303,{'location':'/','set-cookie':cookieName+'='+r.token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800'+(secure?'; Secure':'')}):page(r.limited?'Prea multe încercări. Încearcă mai târziu.':'Numele de utilizator sau parola nu sunt corecte.',r.limited?429:401)}
   }else if(p==='/logout'&&m==='POST'){
    if(!sameOrigin(req,base))result=json({error:'Cerere neautorizată.'},403);
    else{logout(sql,t);result=response(null,303,{'location':'/','set-cookie':cookieName+'=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'+(secure?'; Secure':'')})}
   }else{
    const who=session(sql,t);
    if(!who)result=p==='/'&&m==='GET'?page():json({error:'Autentificare necesară.'},401);
    else{
     const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(typeof v==='string'&&!/^oai-authenticated-/i.test(k)&&k!=='host'&&k!=='cookie')headers.set(k,v);
     const args={method:m,headers};if(m!=='GET'&&m!=='HEAD')args.body=await body(req,750000);
     result=await core.fetch(new Request(url,args),{...env,authenticatedUser:who.user_id,assets});
    }
   }
  }catch(e){result=json({error:e.status===413?'Cerere prea mare.':'Eroare de sistem; operațiunea nu a fost confirmată.'},e.status||500);if(!e.status)console.error('request error',e.name)}
  try{res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))}catch{res.destroy()}
 });
 server.maxConnections=50;
 return new Promise((ok,no)=>{server.once('error',no);server.listen(port,host,()=>{base=origin||'http://'+(host==='::1'?'[::1]':host)+':'+server.address().port;ok({server,sql,origin:base})})});
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const sql=openDB();if(!sql.prepare("SELECT user_id FROM app_members WHERE role='admin' LIMIT 1").get()){console.error('Creează mai întâi contul de administrator: node admin.mjs create admin_demo admin');sql.close();process.exitCode=1}
 else{const running=await startServer({sql,port:Number(process.env.APACANAL_PORT||8080)});console.log('ApaCanal Perișoru – pilot independent: '+running.origin);for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>running.server.close(()=>{sql.close();process.exit(0)}))}
}
