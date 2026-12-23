import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openDB,fullBackup} from '../storage.mjs';
import {account,revoke} from '../auth.mjs';
import {startServer} from '../server.mjs';
const pass=crypto.randomUUID()+'!A1';
test('pilot HTTP independent: sesiuni, drepturi, registre, buget, imagini, persistență și restaurare',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'apa-test-')),path=join(dir,'pilot.sqlite');
 let sql=openDB(path),run;
 async function close(){if(run){await new Promise(ok=>run.server.close(ok));run=null}}
 try{
  await account(sql,'admin_demo','admin',pass);await account(sql,'demo_tech','technical',pass);await account(sql,'demo_fin','finance',pass);await account(sql,'demo_audit','auditor',pass);
  assert.notEqual(sql.prepare('SELECT password_hash FROM local_credentials WHERE user_id=?').get('admin_demo').password_hash,pass);
  run=await startServer({sql,port:0});let base=run.origin;
  const req=(url,options={})=>fetch(base+url,{redirect:'manual',...options});
  const get=async(cookie,url='/api/state',status=200)=>{const r=await req(url,{headers:cookie?{cookie}:{}});assert.equal(r.status,status);return r};
  const signin=async(u,p=pass,orig=base,status=303)=>{const r=await req('/login',{method:'POST',headers:{origin:orig,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({username:u,password:p})});assert.equal(r.status,status);return r.headers.get('set-cookie')?.split(';')[0]};
  assert.match(await (await get(null,'/')).text(),/Autentificare/);
  await get(null,'/api/state',401);
  assert.equal((await req('/api/state',{headers:{'oai-authenticated-user-id':'admin_demo'}})).status,401);
  await signin('admin_demo','incorrect',base,401);await signin('admin_demo',pass,'https://evil.invalid',403);
  const admin=await signin('admin_demo'),tech=await signin('demo_tech'),fin=await signin('demo_fin'),aud=await signin('demo_audit');
  assert.match(await (await get(admin,'/')).text(),/Pilot independent/);
  const state=async(c)=>await (await get(c)).json();
  const action=async(c,action,payload={},status=200,revision,origin=base)=>{let r=await req('/api/action',{method:'POST',headers:{cookie:c,origin,'content-type':'application/json','x-pilot-request':'1'},body:JSON.stringify({action,payload,revision:revision??(await state(c)).revision})});let b=await r.json();assert.equal(r.status,status,JSON.stringify(b));return b};
  let a=await state(admin);assert.equal(a.data.clients.length,4);assert.equal(a.me.role,'admin');
  let t=await state(tech);assert.equal(t.data.bills.length,0);assert.equal(t.data.budget.length,0);
  assert.equal((await state(fin)).data.incidents.length,0);
  await action(tech,'budget',{year:2027,type:'Energie',amount:1000},403);
  await action(aud,'cost',{},403);await action(admin,'member',{uid:'outsider',role:'admin'},403);
  await action(admin,'settings',{water:5,canal:3},403,undefined,'https://evil.invalid');
  await action(tech,'reading',{client:'c1',index:124,source:'Agent'},400);
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=';
  t=await action(tech,'reading',{client:'c1',index:132,source:'Agent',photo:png});let rd=t.data.readings.find(x=>x.client==='c1'&&x.status==='În așteptare');
  await get(null,rd.photo,401);const photo=await get(tech,rd.photo);assert.equal(photo.headers.get('content-type'),'image/png');
  await action(tech,'approve',{id:rd.id},403);
  a=await action(admin,'approve',{id:rd.id});assert.equal(a.data.clients.find(x=>x.id==='c1').index,132);
  let f=await action(fin,'bill',{reading:rd.id});let bill=f.data.bills.find(x=>x.reading===rd.id);assert.equal(bill.amount,56);
  await action(fin,'bill',{reading:rd.id},409);
  f=await action(fin,'pay',{id:bill.id,amount:20});assert.equal(f.data.bills.find(x=>x.id===bill.id).paid,20);
  a=await action(admin,'budget',{year:2027,type:'Energie',amount:1000,reference:'Plan DEMO'});assert.equal(a.data.budget[0].amount,1000);
  let rev=a.revision;
  await action(fin,'cost',{date:'2027-01-15',type:'Energie',amount:300,notes:'Test'});
  await action(admin,'budget',{year:2027,type:'Energie',amount:1200},409,rev);
  f=await state(fin);assert.equal(f.data.budget[0].amount-f.data.costs[0].amount,700);
  // Render each administrator section and test the budget math via the real state.
  const real=await state(admin),elements=new Map(),el=()=>({innerHTML:'',textContent:'',style:{},hidden:false,classList:{remove(){},toggle(){}},addEventListener(){},focus(){},setSelectionRange(){},showModal(){},close(){}});
  const dom={querySelector(q){if(!elements.has(q))elements.set(q,el());return elements.get(q)},addEventListener(){}};
  const context=vm.createContext({document:dom,fetch:async()=>new Response(JSON.stringify(real),{status:200}),console,crypto,setTimeout,clearTimeout,Date,JSON,Number,Math,String,Blob,URL});
  vm.runInContext(await readFile(new URL("../web/map.js",import.meta.url),"utf8"),context);
  vm.runInContext(await readFile(new URL('../web/app.js',import.meta.url),'utf8'),context);
  await new Promise(r=>setTimeout(r,40));
  for (const section of ['dashboard','clients','readings','billing','incidents','stock','quality','tasks','reports','budget','portal','settings','security','compliance']){
   vm.runInContext('go('+JSON.stringify(section)+')',context);assert.match(dom.querySelector('#view').innerHTML,/class="heading"/)
  }
  vm.runInContext('budgetYear=2027;go("budget")',context);
  assert.match(dom.querySelector('#view').innerHTML,/700 lei/);
  assert.match(dom.querySelector('#view').innerHTML,/30%/);
  a=await action(admin,'backup');await get(admin,'/api/backup/'+a.backups[0].id);await get(fin,'/api/backup/'+a.backups[0].id,403);
  const x={code:'TEST',meter:'00123',village:'Mărculești-Gară',street:'Test',number:'1',service:'Apă',pos:null};
  await action(tech,'mapImport',{rows:[x]},403);
  await action(admin,'mapImport',{rows:[x,x]},400);
  const oldCount=(await state(admin)).data.clients.length;
  const imported=await action(admin,'mapImport',{rows:[x]});
  assert.equal(imported.data.clients.length,oldCount+1);
  const last=imported.data.clients.at(-1),pos=[44.435,27.54];
  await action(tech,'locate',{id:last.id,pos});
  const again=await action(admin,'mapImport',{rows:[x]});
  assert.deepEqual(again.data.clients.at(-1).pos,pos);
  await action(admin,'mapImport',{rows:[{...x,pos:[27,44]}]},400);
  await action(admin,'route',{name:'Test',pts:[pos,[44.436,27.54]],type:'Apă'});
  assert.equal((await state(fin)).data.routes.length,0);
  // Persist and restore every record and photo, not just exported JSON.
  let full=join(dir,'backup.sqlite');await fullBackup(sql,full);
  await close();sql.close();sql=openDB(path);run=await startServer({sql,port:0});base=run.origin;
  a=await state(admin);assert.equal(a.data.clients.find(x=>x.id==='c1').index,132);assert.equal(a.data.budget[0].amount,1000);
  const restored=openDB(full);assert.equal(restored.prepare("SELECT count(*) n FROM local_objects").get().n,2);assert.equal(restored.prepare("SELECT count(*) n FROM app_records WHERE kind='budget'").get().n,1);restored.close();
  assert.equal((await req('/logout',{method:'POST',headers:{cookie:admin,origin:base}})).status,303);await get(admin,'/api/state',401);
  revoke(sql,'demo_tech');await get(tech,'/api/state',401);
  for(let i=0;i<5;i++)await signin('missing_user','wrong-password-demo',base,401);
  await signin('missing_user','wrong-password-demo',base,429);
 }finally{await close();try{sql.close()}catch{}await rm(dir,{recursive:true,force:true})}
});
test('Indicatori pe stradă, coduri comune, citiri și încasări',async()=>{
 const context=vm.createContext({});
 vm.runInContext(await readFile(new URL('../web/street.js',import.meta.url),'utf8'),context);
 const rows=[{id:'a',house:'G1',contract:'C',connection:'B1'},{id:'b',house:'G1',connection:'B2'}];
 const s=context.streetStats(rows,[{client:'a',status:'Validat',index:132,previous:115},{client:'b',status:'Respins',index:999,previous:0}],[{client:'a',amount:80,paid:50},{client:'z',amount:999,paid:999}]);
 assert.equal(s.rate,62.5);assert.equal(s.volume,17);assert.equal(s.house.count,1);assert.equal(s.contract.missing,1);assert.equal(s.connection.count,2);
 assert.equal(context.streetStats([],[],[]).rate,null);
});
