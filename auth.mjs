import {randomBytes,scrypt as rawScrypt,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(rawScrypt),opts={N:131072,r:8,p:1,maxmem:160*1024*1024};
const sha=v=>createHash('sha256').update(v).digest('hex');
const now=()=>Date.now(), stamp=()=>new Date().toISOString();
export const roles=['admin','technical','finance','auditor'];
export function username(v){return typeof v==='string'&&/^[a-zA-Z0-9_.-]{3,48}$/.test(v)?v.toLowerCase():null}
export function validPassword(v){return typeof v==='string'&&v.length>=14&&v.length<=128&&!/^\d+$/.test(v)}
export async function hashPassword(v){if(!validPassword(v))throw Error('Parola trebuie să aibă 14–128 caractere și să nu fie exclusiv numerică. Folosește o parolă aleatorie.');const salt=randomBytes(16);return salt.toString('hex')+':'+(await scrypt(v,salt,64,opts)).toString('hex')}
const dummy='00000000000000000000000000000000:'+('00'.repeat(64));
export async function checkPassword(v,stored){if(typeof v!=='string'||v.length>128||!v.length)return false;const [salt,digest]=(stored||dummy).split(':');const h=await scrypt(v,Buffer.from(salt,'hex'),64,opts);return timingSafeEqual(h,Buffer.from(digest,'hex'))&&!!stored}
function event(sql,u,ev){sql.prepare('INSERT INTO local_auth_events(user_id,event,created_at) VALUES(?,?,?)').run(u,ev,stamp())}
export async function account(sql,u,role,password,{reset=false}={}){
 u=username(u);if(!u||!roles.includes(role))throw Error('Nume sau rol invalid.');
 const h=await hashPassword(password);
 sql.exec('BEGIN IMMEDIATE');try{
 const before=sql.prepare('SELECT role FROM app_members WHERE user_id=?').get(u);
 if(before&&!reset)throw Error('Contul există; folosește reset-password.');
 if(!before&&reset)throw Error('Cont inexistent.');
 if(before?.role==='admin'&&role!=='admin')throw Error('Rolul administratorului nu se poate schimba prin această comandă.');
 sql.prepare('INSERT INTO app_members(user_id,role,created_at) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET role=excluded.role').run(u,role,stamp());
 sql.prepare('INSERT INTO local_credentials(user_id,password_hash,created_at) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET password_hash=excluded.password_hash').run(u,h,stamp());
 sql.prepare('DELETE FROM local_sessions WHERE user_id=?').run(u);event(sql,u,reset?'password_reset':'account_created');sql.exec('COMMIT');return u
 }catch(e){sql.exec('ROLLBACK');throw e}
}
export function revoke(sql,u){u=username(u);if(!u)throw Error('Nume invalid.');sql.exec('BEGIN IMMEDIATE');try{const row=sql.prepare('SELECT role FROM app_members WHERE user_id=?').get(u);if(!row||row.role==='admin')throw Error('Nu se poate revoca acest cont.');sql.prepare('DELETE FROM local_credentials WHERE user_id=?').run(u);sql.prepare('DELETE FROM app_members WHERE user_id=?').run(u);event(sql,u,'account_revoked');sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}}
const maxAttempts=5,windowMs=15*60*1000;
let authBusy=0;
export async function login(sql,rawUser,pw,ip){
 const u=username(rawUser)||'invalid',keys=['u:'+u,'ip:'+ip];
 sql.prepare('DELETE FROM login_attempts WHERE until_at<=?').run(now());
 if(authBusy>=2||keys.some((k,i)=>(sql.prepare('SELECT count FROM login_attempts WHERE key=?').get(k)?.count||0)>=(i===0?maxAttempts:25)))return{limited:true};
 for(const k of keys)sql.prepare('INSERT INTO login_attempts(key,count,until_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1').run(k,now()+windowMs);
 authBusy++;try{
 const r=sql.prepare('SELECT c.password_hash,m.role FROM local_credentials c JOIN app_members m USING(user_id) WHERE c.user_id=?').get(u);
 if(!await checkPassword(pw,r?.password_hash)){event(sql,r?u:null,'login_failed');return{ok:false}}
 const token=randomBytes(32).toString('hex');sql.prepare('DELETE FROM login_attempts WHERE key=?').run(keys[0]);
 sql.prepare('DELETE FROM local_sessions WHERE expires_at<=?').run(now());
 sql.prepare('INSERT INTO local_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(sha(token),u,now()+8*60*60*1000);event(sql,u,'login');return{ok:true,token}
 }finally{authBusy--}
}
export function session(sql,token){if(!token||!/^[a-f0-9]{64}$/.test(token))return null;return sql.prepare('SELECT s.user_id,m.role FROM local_sessions s JOIN app_members m USING(user_id) WHERE token_hash=? AND expires_at>?').get(sha(token),now())||null}
export function logout(sql,token){const s=session(sql,token);if(s){sql.prepare('DELETE FROM local_sessions WHERE token_hash=?').run(sha(token));event(sql,s.user_id,'logout')}}
