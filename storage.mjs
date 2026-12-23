import {DatabaseSync,backup} from 'node:sqlite';
import {readFileSync,mkdirSync,existsSync,chmodSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
export const dbPath=()=>resolve(process.env.APACANAL_DB||'data/apacanal.sqlite');
export function openDB(path=dbPath()){
 if(path!==':memory:'){mkdirSync(dirname(path),{recursive:true,mode:0o700}); if(!existsSync(path)){const init=new DatabaseSync(path);init.close();chmodSync(path,0o600)}}
 const sql=new DatabaseSync(path,{timeout:5000});
 sql.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
 if(!sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='local_credentials'").get()){
  sql.exec('BEGIN IMMEDIATE');
  try{if(!sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='local_credentials'").get()) sql.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}
 }
 return sql;
}
class Statement{
 constructor(sql,query,args=[]){this.db=sql;this.query=query;this.args=args}
 bind(...a){return new Statement(this.db,this.query,a)}
 exec(){const p=this.db.prepare(this.query);if(/^\s*SELECT/i.test(this.query))return{results:p.all(...this.args),meta:{changes:0}};const r=p.run(...this.args);return{results:[],meta:{changes:Number(r.changes)}}}
 async run(){return this.exec()} async all(){return this.exec()} async first(){return this.exec().results[0]??null}
}
export function adapters(sql){
 return {
 DB:{prepare:q=>new Statement(sql,q),async batch(list){sql.exec('BEGIN IMMEDIATE');try{const results=list.map(s=>s.exec());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}},
 BUCKET:{async put(k,v,m){sql.prepare('INSERT INTO local_objects(key,body,content_type) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET body=excluded.body,content_type=excluded.content_type').run(k,typeof v==='string'?Buffer.from(v):v,m.httpMetadata.contentType)},async get(k){const r=sql.prepare('SELECT body,content_type FROM local_objects WHERE key=?').get(k);return r?{body:new Uint8Array(r.body),httpMetadata:{contentType:r.content_type}}:null},async delete(k){sql.prepare('DELETE FROM local_objects WHERE key=?').run(k)}}
 };
}
export async function fullBackup(sql,destination){
 const p=resolve(destination);if(existsSync(p))throw Error('Fișierul de destinație există; nu îl suprascriem.');
 mkdirSync(dirname(p),{recursive:true,mode:0o700});await backup(sql,p);chmodSync(p,0o600);
 const check=new DatabaseSync(p,{readOnly:true});try{if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Backup invalid.')}finally{check.close()}
 return p;
}
