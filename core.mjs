const today=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Bucharest"});
const initial=()=>({clients:[{id:"c1",code:"DEM-001",name:"Gospodărie demo 01",village:"Perișoru",meter:"AP-TEST-01",index:125,service:"Apă + canal",status:"Activ"},{id:"c2",code:"DEM-002",name:"Gospodărie demo 02",village:"Tudor Vladimirescu",meter:"AP-TEST-02",index:87,service:"Apă + canal",status:"Activ"},{id:"c3",code:"DEM-003",name:"Utilizator demo 03",village:"Perișoru",meter:"AP-TEST-03",index:209,service:"Apă",status:"Activ"},{id:"c4",code:"DEM-004",name:"Gospodărie demo 04",village:"Perișoru",meter:"AP-TEST-04",index:35,service:"Apă + canal",status:"În pregătire"}],readings:[{id:"r1",client:"c1",previous:115,index:125,date:today(),source:"Agent",status:"Validat",photo:""},{id:"r2",client:"c2",previous:87,index:94,date:today(),source:"Portal demo",status:"În așteptare",photo:""}],bills:[{id:"b1",client:"c1",reading:"r1",volume:10,amount:80,paid:50,date:today()}],incidents:[{id:"a1",title:"Verificare presiune – exemplu",village:"Perișoru",type:"Apă",priority:"Normală",owner:"Lăcătuș mecanic",status:"Deschisă",date:today(),notes:"Sesizare fictivă, pentru testarea fluxului."},{id:"a2",title:"Revizie pompă – exemplu",village:"Perișoru",type:"Mentenanță",priority:"Ridicată",owner:"Mecanic motoare",status:"În lucru",date:today(),notes:"Verificare demonstrativă."}],tasks:[{id:"t1",title:"Obținerea documentației tehnice și a proceselor-verbale de recepție",group:"Pornire",done:false},{id:"t2",title:"Verificarea condițiilor licenței ANRSC",group:"Conformare",done:false},{id:"t3",title:"Inventarierea rețelei și a echipamentelor",group:"Tehnic",done:false},{id:"t4",title:"Confirmarea regulamentului și a tarifelor aprobate",group:"Financiar",done:false},{id:"t5",title:"Stabilirea responsabilităților și a intervențiilor în afara programului",group:"Personal",done:false},{id:"t6",title:"Verificarea autorizațiilor și programelor de monitorizare",group:"Conformare",done:false}],stock:[{id:"s1",name:"Garnituri – exemplu",qty:20,unit:"buc",minimum:10},{id:"s2",name:"Coliere – exemplu",qty:3,unit:"buc",minimum:5}],quality:[],costs:[],settings:{water:5,canal:3}});

const KINDS=["clients","readings","bills","payments","incidents","tasks","stock","quality","costs","settings","compliance","budget","routes"];
const roles={admin:KINDS,technical:["routes","clients","readings","incidents","tasks","stock","quality"],finance:["clients","readings","bills","payments","costs","settings","budget"],auditor:KINDS};
const permissions={mapImport:["admin"],locate:["admin","technical"],route:["admin","technical"],
 client:["admin"],reading:["admin","technical"],approve:["admin"],reject:["admin"],bill:["admin","finance"],pay:["admin","finance"],incident:["admin","technical"],stock:["admin","technical"],quality:["admin","technical"],task:["admin"],toggleTask:["admin","technical"],cost:["admin","finance"],settings:["admin"],compliance:["admin"],budget:["admin"],backup:["admin"]
};
const security={"cache-control":"no-store, private","x-content-type-options":"nosniff","referrer-policy":"strict-origin-when-cross-origin","permissions-policy":"camera=(), microphone=(), geolocation=()","content-security-policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"};
const response=(body,status=200,extra={})=>new Response(body,{status,headers:{...security,...extra}});
const json=(value,status=200)=>response(JSON.stringify(value),status,{"content-type":"application/json; charset=utf-8"});
class HttpError extends Error{constructor(status,msg){super(msg);this.status=status}}
const err=(code,msg)=>{throw new HttpError(code,msg)};
const uuid=()=>crypto.randomUUID();
const str=(v,max=150,min=1)=>{if(typeof v!=="string"||v.trim().length<min||v.trim().length>max)err(400,"Câmp text invalid.");return v.trim()};
const opt=(v,allowed)=>{if(!allowed.includes(v))err(400,"Opțiune invalidă.");return v};
const n=(v,min=0,max=1e9,whole=false)=>{if(typeof v!=="number"&&typeof v!=="string")err(400,"Număr invalid.");if(typeof v==="string"&&!v.trim())err(400,"Număr invalid.");v=Number(v);if(!Number.isFinite(v)||v<min||v>max||(whole&&!Number.isInteger(v)))err(400,"Număr invalid.");return v};
const date=v=>{v=str(v,10,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)err(400,"Dată invalidă.");return v};
const yes=v=>{if(typeof v!=="boolean")err(400,"Valoare invalidă.");return v};
const round=x=>Math.round(x*100)/100;
const memberID=v=>str(v,200);
const defaultData=()=>({...initial(),payments:[],budget:[],compliance:[
 {id:"g1",title:"Aprobarea internă și desemnarea responsabilului sistemului",reference:"ROF, act de aprobare",status:"De verificat",evidence:""},
 {id:"g2",title:"Stabilirea scopului, temeiului și minimizării datelor",reference:"GDPR art. 5, 6, 25",status:"De verificat",evidence:""},
 {id:"g3",title:"Analiza furnizorului, contractele și transferurile de date",reference:"GDPR art. 28 și cap. V (după caz)",status:"De verificat",evidence:""},
 {id:"g4",title:"Registrul activităților și informarea persoanelor",reference:"GDPR art. 13, 14, 30 (după caz)",status:"De verificat",evidence:""},
 {id:"g5",title:"Analiza DPIA și consultarea responsabilului cu protecția datelor",reference:"GDPR art. 35, 37–39",status:"De verificat",evidence:""},
 {id:"g6",title:"Test de securitate, restaurare din backup și plan de incidente",reference:"GDPR art. 32–34",status:"De verificat",evidence:""},
 {id:"g7",title:"Validarea fluxului de citire și tarifelor aprobate",reference:"Regulamentul serviciului, contracte și HCL",status:"De verificat",evidence:""},
 {id:"g8",title:"Validare contabilă și fiscală înainte de facturare",reference:"OMFP 2634/2015; obligații fiscale aplicabile",status:"De verificat",evidence:""},
 {id:"g9",title:"Verificarea eventualelor obligații sectoriale de securitate cibernetică",reference:"Legislație națională aplicabilă și analiza încadrării",status:"De verificat",evidence:""}
]});
function stmt(db,sql,...params){return db.prepare(sql).bind(...params)}
async function identity(req,env){const uid=env.authenticatedUser;if(!uid)err(401,"Autentificare necesară.");const row=await stmt(env.DB,"SELECT role FROM app_members WHERE user_id=?",uid).first();return {uid,role:row?.role||null}}
async function initialize(env,who){if(!who.role)err(403,"Nu ai un rol aprobat pentru aplicație.");const found=await env.DB.prepare("SELECT revision FROM app_meta WHERE id=1").first();if(found)return;
 if(who.role!=="admin")err(503,"Administratorul trebuie să inițializeze pilotul.");
 const token=uuid(),seed=defaultData(),sql=[stmt(env.DB,"INSERT OR IGNORE INTO app_meta(id,revision,token) VALUES(1,0,?)",token)];
 for(const kind of KINDS){const items=kind==="settings"?[{id:"config",...seed.settings}]:seed[kind]||[];for(const row of items)sql.push(stmt(env.DB,"INSERT OR IGNORE INTO app_records(kind,id,payload) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM app_meta WHERE id=1 AND token=?)",kind,row.id,JSON.stringify(row),token))}
 sql.push(stmt(env.DB,"INSERT OR IGNORE INTO app_audit(revision,event_id,actor_id,actor_role,action,subject,detail,created_at) SELECT 0,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM app_meta WHERE id=1 AND token=?)",uuid(),who.uid,who.role,"initialize","pilot","Registru fictiv inițial",new Date().toISOString(),token));
 await env.DB.batch(sql);
}
async function state(env){const [m,rs]=await env.DB.batch([env.DB.prepare("SELECT revision FROM app_meta WHERE id=1"),env.DB.prepare("SELECT kind,id,payload FROM app_records ORDER BY rowid")]);const revision=m.results[0]?.revision;if(revision===undefined)err(503,"Pilot neinițializat.");const data=Object.fromEntries(KINDS.map(k=>[k,k==="settings"?{}:[]]));for(const row of rs.results){if(!KINDS.includes(row.kind))continue;const obj=JSON.parse(row.payload);if(row.kind==="settings")data.settings=obj;else data[row.kind].push(obj)}return {revision,data}}
const get=(data,kind,id)=>data[kind].find(x=>x.id===id);
const need=(data,kind,id)=>{const x=get(data,kind,str(id,200));if(!x)err(404,"Înregistrarea nu există.");return x};
async function readAudit(env){const r=await env.DB.prepare("SELECT revision, actor_id, actor_role, action, subject, detail, created_at FROM app_audit ORDER BY revision DESC LIMIT 200").all();return r.results}
async function readMembers(env){return (await env.DB.prepare("SELECT user_id,role,created_at FROM app_members ORDER BY created_at").all()).results}
async function readBackups(env){return (await env.DB.prepare("SELECT id,created_at,revision FROM app_backups ORDER BY created_at DESC LIMIT 30").all()).results}
async function apiState(env,who){const {revision,data}=await state(env);const allowed=roles[who.role];if(!allowed)err(403,"Rol neaprobat.");const filtered=Object.fromEntries(KINDS.map(k=>[k,allowed.includes(k)?data[k]:k==="settings"?{}:[]]));return {revision,data:filtered,me:{id:who.uid,role:who.role},audit:["admin","auditor"].includes(who.role)?await readAudit(env):[],members:who.role==="admin"?await readMembers(env):[],backups:who.role==="admin"?await readBackups(env):[]}}
function imageData(raw){if(!raw)return null;const m=String(raw).match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);if(!m||m[2].length>680000)err(400,"Fotografie invalidă sau prea mare.");let binary;try{binary=atob(m[2])}catch{err(400,"Fotografie invalidă.")}const b=Uint8Array.from(binary,x=>x.charCodeAt(0));if(b.length>500000||b.length<12)err(400,"Fotografie invalidă.");const ok=m[1]==="png"?[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v):m[1]==="jpeg"?b[0]===255&&b[1]===216&&b[2]===255:String.fromCharCode(...b.slice(0,4))==="RIFF"&&String.fromCharCode(...b.slice(8,12))==="WEBP";if(!ok)err(400,"Semnătura fișierului nu corespunde imaginii.");return {bytes:b,mime:"image/"+m[1]}}
function record(kind,row){return {kind,row}}
async function makeChange(action,p,data,env,who,revision){
 const r=[];let subject="",detail="",photo=null,backup=null,acl=null;const put=(kind,row)=>{r.push(record(kind,row));subject=subject||kind+"/"+row.id};
 const village=v=>opt(v,["Perișoru","Tudor Vladimirescu","Mărculești-Gară"]);
 const refs=(x,old,importing=false)=>Object.fromEntries(["house","connection","contract"].map(k=>[k,x[k]==null||(importing&&x[k]==="")?old?.[k]||"":str(x[k],50,0)]));
 const point=a=>{if(!Array.isArray(a)||a.length!==2)err(400,"Coordonate incomplete.");return [n(a[0],44.15,44.7),n(a[1],27.15,27.95)]};
 if(action==="mapImport"){
  if(!Array.isArray(p.rows)||!p.rows.length||p.rows.length>2000)err(400,"Importă între 1 și 2.000 de rânduri.");
  const byCode=new Map(data.clients.map(c=>[c.code.toUpperCase(),c])),byMeter=new Map(data.clients.map(c=>[c.meter.toUpperCase(),c]));
  for(const [i,x] of p.rows.entries()){
   try{
    const code=str(x.code,40),meter=str(x.meter,50),old=byCode.get(code.toUpperCase()),other=byMeter.get(meter.toUpperCase());
    if(old!==other||old===true)err(400,"Cod sau serie repetată ori în conflict cu registrul.");
    const c={...refs(x,old,true),id:old?.id||uuid(),code,meter,name:old?.name||"Test "+code,village:village(x.village),service:opt(x.service,["Apă","Apă + canal","Canalizare"]),street:str(x.street,100),number:str(x.number,20,0),pos:x.pos==null?old?.pos||null:point(x.pos),index:old?.index??0,status:old?.status||"În pregătire"};
    byCode.set(code.toUpperCase(),true);byMeter.set(meter.toUpperCase(),true);put("clients",c);
   }catch(e){err(400,"Rândul "+(i+2)+" – "+(e instanceof HttpError?e.message:"Date nevalide"))}
  }
  detail="Import Excel · "+r.length+" poziții";
 }else if(action==="locate"){
  const c=need(data,"clients",p.id);put("clients",{...c,pos:p.pos===null?null:point(p.pos)});detail="Poziție apometru";
 }else if(action==="route"){
  if(p.id){const line=need(data,"routes",p.id);put("routes",{...line,hidden:true});detail="Retragere tronson"}
  else{if(!Array.isArray(p.pts)||p.pts.length<2||p.pts.length>500)err(400,"Alege între 2 și 500 de puncte.");
  put("routes",{id:uuid(),pts:p.pts.map(point),village:village(p.village||"Perișoru"),name:str(p.name,100),type:opt(p.type,["Apă","Canalizare","Ambele"])});detail="Tronson orientativ"}
 }else
 if(action==="client"){let old=p.id?need(data,"clients",p.id):null;let code=str(p.code,40),meter=str(p.meter,50);if(data.clients.some(x=>x.id!==old?.id&&(x.code.toUpperCase()===code.toUpperCase()||x.meter.toUpperCase()===meter.toUpperCase())))err(400,"Codul sau contorul există deja.");if(old&&meter!==old.meter)err(400,"Înlocuirea contorului necesită o procedură separată.");put("clients",{...old,...refs(p,old),street:str(p.street??old?.street??"",100,0),number:str(p.number??old?.number??"",20,0),id:old?.id||uuid(),code,name:str(p.name,100),village:village(p.village),meter,index:old?old.index:n(p.index,0,1e9,true),service:opt(p.service,["Apă","Apă + canal","Canalizare"]),status:opt(p.status,["Activ","În pregătire","Suspendat"]) });detail=old?"Actualizare utilizator demo":"Adăugare utilizator demo"}
 else if(action==="reading"){const c=need(data,"clients",p.client);if(c.status!=="Activ")err(400,"Utilizator inactiv.");if(data.readings.some(x=>x.client===c.id&&x.status==="În așteptare"))err(400,"Există deja o citire în așteptare.");let rid=uuid();const image=imageData(p.photo);if(image)photo={key:"pilot/photos/"+rid,bytes:image.bytes,mime:image.mime};put("readings",{id:rid,client:c.id,previous:c.index,index:n(p.index,c.index,1e9,true),date:today(),source:opt(p.source,["Agent","Portal demo"]),status:"În așteptare",photo:!!image?"/api/photo/"+rid:""});detail="Index în așteptare"}
 else if(action==="approve"||action==="reject"){let read=need(data,"readings",p.id),c=need(data,"clients",read.client);if(read.status!=="În așteptare")err(409,"Citirea nu este în așteptare.");if(action==="approve"&&read.previous!==c.index)err(409,"Indexul anterior nu mai este actual.");put("readings",{...read,status:action==="approve"?"Validat":"Respins",reviewedAt:new Date().toISOString(),reason:action==="reject"?str(p.reason,250):""});if(action==="approve")put("clients",{...c,index:read.index});detail=action==="approve"?"Validare index și actualizare contor":"Respingere index"}
 else if(action==="bill"){let read=need(data,"readings",p.reading);if(read.status!=="Validat"||data.bills.some(x=>x.reading===read.id))err(409,"Citire deja calculată sau nevalidată.");let c=need(data,"clients",read.client),volume=read.index-read.previous;let water=c.service==="Canalizare"?0:n(data.settings.water),canal=c.service==="Apă"?0:n(data.settings.canal);put("bills",{id:uuid(),reading:read.id,client:c.id,volume,water,canal,amount:round(volume*(water+canal)),paid:0,date:today()});detail="Calcul demonstrativ, fără TVA"}
 else if(action==="pay"){let bill=need(data,"bills",p.id),amount=round(n(p.amount,.01,round(bill.amount-bill.paid)));put("payments",{id:uuid(),bill:bill.id,client:bill.client,amount,date:today()});put("bills",{...bill,paid:round(bill.paid+amount)});detail="Înregistrare plată fictivă"}
 else if(action==="incident"){let old=p.id?need(data,"incidents",p.id):null;put("incidents",{id:old?.id||uuid(),title:str(p.title,150),village:village(p.village),type:opt(p.type,["Apă","Canalizare","Mentenanță","Sesizare"]),priority:opt(p.priority,["Normală","Ridicată","Urgentă"]),owner:opt(p.owner,["Șef serviciu","Lăcătuș mecanic","Mecanic motoare","De repartizat"]),status:opt(p.status,["Deschisă","În lucru","Rezolvată"]),date:old?.date||today(),notes:str(p.notes||"",500,0)});detail="Înregistrare/actualizare intervenție"}
 else if(action==="stock"){let old=p.id?need(data,"stock",p.id):null;put("stock",{id:old?.id||uuid(),name:str(p.name,100),qty:n(p.qty),unit:str(p.unit,15),minimum:n(p.minimum)});detail="Actualizare materiale"}
 else if(action==="quality"){let old=p.id?need(data,"quality",p.id):null;put("quality",{id:old?.id||uuid(),date:date(p.date),point:str(p.point,100),parameter:str(p.parameter,100),result:str(p.result,100),status:opt(p.status,["De verificat","Conform","Neconform"])});detail="Rezultat declarat de utilizator, nu validare sanitară"}
 else if(action==="task"){put("tasks",{id:uuid(),title:str(p.title,200),group:str(p.group,80),done:false});detail="Sarcină nouă"}
 else if(action==="toggleTask"){let old=need(data,"tasks",p.id);put("tasks",{...old,done:yes(p.done)});detail="Stare sarcină"}
 else if(action==="cost"){put("costs",{id:uuid(),date:date(p.date),type:opt(p.type,["Energie","Personal","Materiale","Analize","Mentenanță","Altele"]),amount:round(n(p.amount,0,1e8)),notes:str(p.notes,250)});detail="Cost fictiv"}
 else if(action==="settings"){put("settings",{id:"config",water:round(n(p.water,0,1000)),canal:round(n(p.canal,0,1000))});detail="Tarife de simulare"}
 else if(action==="compliance"){let old=need(data,"compliance",p.id);let status=opt(p.status,["De verificat","În lucru","Documentat"]);let evidence=str(p.evidence||"",400,0);if(status==="Documentat"&&!evidence)err(400,"Adaugă referința documentului de verificare.");put("compliance",{...old,status,evidence});detail="Stare autoevaluare; nu reprezintă certificare"}
 else if(action==="budget"){let year=n(p.year,2020,2100,true),type=opt(p.type,["Energie","Personal","Materiale","Analize","Mentenanță","Altele"]),id=year+"-"+type,amount=round(n(p.amount,0,1e9));put("budget",{id,year,type,amount,reference:str(p.reference||"",250,0)});detail="Buget managerial orientativ: "+year+" / "+type}
 else if(action==="backup"){const bid=uuid();const audit=await readAudit(env);backup={id:bid,key:"pilot/snapshots/"+bid+".json",revision,body:JSON.stringify({mode:"pilot",revision,createdAt:new Date().toISOString(),data,auditRecent:audit,photoNote:"Fotografiile sunt referințe R2; nu sunt incluse în copia JSON."})};subject="backup/"+bid;detail="Instantaneu JSON structurat în același mediu"}
 else err(400,"Operațiune necunoscută.");
 return {r,subject,detail,photo,backup,acl}
}
async function mutate(env,who,input){
 const action=str(input.action,40),expected=n(input.revision,0,Number.MAX_SAFE_INTEGER,true);if(!permissions[action]?.includes(who.role))err(403,"Rolul tău nu permite această operațiune.");
 const snap=await state(env);if(snap.revision!==expected)err(409,"Datele au fost actualizate. Reîncarcă și încearcă din nou.");
 const ch=await makeChange(action,input.payload||{},snap.data,env,who,expected),token=uuid(),next=expected+1,ts=new Date().toISOString();
 const guard="EXISTS(SELECT 1 FROM app_meta WHERE id=1 AND revision=? AND token=?)";
 let uploadKey=null;
 if(ch.photo){uploadKey=ch.photo.key;await env.BUCKET.put(uploadKey,ch.photo.bytes,{httpMetadata:{contentType:ch.photo.mime}})}
 if(ch.backup){uploadKey=ch.backup.key;await env.BUCKET.put(uploadKey,ch.backup.body,{httpMetadata:{contentType:"application/json"}})}
 const sql=[stmt(env.DB,"UPDATE app_meta SET revision=?,token=? WHERE id=1 AND revision=? AND EXISTS(SELECT 1 FROM app_members WHERE user_id=? AND role=?)",next,token,expected,who.uid,who.role)];
 for(const {kind,row} of ch.r)sql.push(stmt(env.DB,"INSERT INTO app_records(kind,id,payload) SELECT ?,?,? WHERE "+guard+" ON CONFLICT(kind,id) DO UPDATE SET payload=excluded.payload",kind,row.id,JSON.stringify(row),next,token));

 if(ch.backup)sql.push(stmt(env.DB,"INSERT INTO app_backups(id,created_at,actor_id,revision,object_key) SELECT ?,?,?,?,? WHERE "+guard,ch.backup.id,ts,who.uid,expected,ch.backup.key,next,token));
 sql.push(stmt(env.DB,"INSERT INTO app_audit(revision,event_id,actor_id,actor_role,action,subject,detail,created_at) SELECT ?,?,?,?,?,?,?,? WHERE "+guard,next,token,who.uid,who.role,action,ch.subject,ch.detail,ts,next,token));
 let result;try{result=await env.DB.batch(sql)}catch(e){if(uploadKey)try{await env.BUCKET.delete(uploadKey)}catch{}throw e}
 if(result[0].meta.changes!==1){if(uploadKey)try{await env.BUCKET.delete(uploadKey)}catch{}err(409,"Modificare concurentă sau drepturi schimbate. Reîncarcă.")}
 return apiState(env,who);
}
async function parseBody(req){if(!req.headers.get("content-type")?.startsWith("application/json")||req.headers.get("x-pilot-request")!=="1"||req.headers.get("origin")!==new URL(req.url).origin||req.headers.get("sec-fetch-site")==="cross-site")err(403,"Cerere neautorizată.");if(Number(req.headers.get("content-length")||0)>750000)err(413,"Cerere prea mare.");const reader=req.body?.getReader();if(!reader)err(400,"Cerere goală.");let size=0,chunks=[];for(;;){let {done,value}=await reader.read();if(done)break;size+=value.length;if(size>750000){await reader.cancel();err(413,"Cerere prea mare.")}chunks.push(value)}let bytes=new Uint8Array(size),offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}let data;try{data=JSON.parse(new TextDecoder().decode(bytes))}catch{err(400,"JSON invalid.")}if(!data||typeof data!=="object"||Array.isArray(data))err(400,"Cerere invalidă.");return data}
async function fetchHandler(req,env){
 const url=new URL(req.url),path=url.pathname;
 try{
  if(!env.DB||!env.BUCKET)err(503,"Stocarea pilotului nu este disponibilă.");
  const who=await identity(req,env);
  if(path==="/api/whoami"&&req.method==="GET")return json({id:who.uid,role:who.role,mode:"pilot"});
  if(!who.role)err(403,"Nu ai un rol aprobat. Cere administratorului să configureze accesul.");
  await initialize(env,who);
  if(path==="/api/state"&&req.method==="GET")return json(await apiState(env,who));
  if(path==="/api/action"&&req.method==="POST")return json(await mutate(env,who,await parseBody(req)));
  if(path.startsWith("/api/photo/")&&req.method==="GET"){
   if(!roles[who.role].includes("readings"))err(403,"Acces interzis.");
   const rid=path.slice(11);if(!/^[a-zA-Z0-9-]{1,80}$/.test(rid))err(404,"Fotografie inexistentă.");
   const r=await stmt(env.DB,"SELECT payload FROM app_records WHERE kind='readings' AND id=?",rid).first();if(!r||JSON.parse(r.payload).photo!==path)err(404,"Fotografie inexistentă.");
   const object=await env.BUCKET.get("pilot/photos/"+rid);if(!object)err(404,"Fotografie inexistentă.");
   return response(object.body,200,{"content-type":object.httpMetadata?.contentType||"application/octet-stream"});
  }
  if(path.startsWith("/api/backup/")&&req.method==="GET"){
   if(who.role!=="admin")err(403,"Acces interzis.");const bid=path.slice(12);const row=await stmt(env.DB,"SELECT object_key FROM app_backups WHERE id=?",bid).first();if(!row)err(404,"Instantaneu inexistent.");let obj=await env.BUCKET.get(row.object_key);if(!obj)err(404,"Instantaneu inexistent.");
   return response(obj.body,200,{"content-type":"application/json","content-disposition":'attachment; filename="apacanal-pilot-'+bid+'.json"'});
  }
  if(req.method!=="GET")err(405,"Metodă neacceptată.");
  const asset=path==="/"?"index.html":path.slice(1);if(!Object.hasOwn(env.assets,asset))err(404,"Pagina nu există.");
  return response(env.assets[asset],200,{"content-type":asset.endsWith(".html")?"text/html; charset=utf-8":asset.endsWith(".css")?"text/css; charset=utf-8":"text/javascript; charset=utf-8"});
 }catch(e){if(e instanceof HttpError){if(!path.startsWith("/api/")&&e.status===403){const safeId=(env.authenticatedUser||"").replace(/[^a-zA-Z0-9_-]/g,"");return response('<!doctype html><html lang="ro"><meta charset="utf-8"><title>Acces restricționat</title><h1>Acces restricționat</h1><p>Rolul tău nu este aprobat în aplicație.</p><p>Identificator: '+safeId+'</p><p>Contactează administratorul serviciului.</p></html>',403,{"content-type":"text/html; charset=utf-8"})}return json({error:e.message},e.status)}console.error("Pilot request failed",path,e?.name);return json({error:"Eroare de sistem. Încearcă din nou; datele nu au fost confirmate."},503)}
}
export default {fetch:fetchHandler};
