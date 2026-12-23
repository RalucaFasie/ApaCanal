import {randomBytes} from 'node:crypto';
import {resolve} from 'node:path';
import {existsSync, copyFileSync, chmodSync, mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {openDB,dbPath,fullBackup} from './storage.mjs';
import {account,revoke,username} from './auth.mjs';
const [cmd,user,role]=process.argv.slice(2);
const secret=()=>randomBytes(24).toString('base64url');
let sql;
try{
 if(cmd==='restore'){
  if(!user||!role)throw Error('Utilizare: node admin.mjs restore COPIE.sqlite DESTINATIE.sqlite');
  const src=resolve(user),dst=resolve(role);if(!existsSync(src)||existsSync(dst))throw Error('Copia trebuie să existe, iar destinația trebuie să fie nouă.');
  const source=new DatabaseSync(src,{readOnly:true});try{if(source.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||!source.prepare("SELECT name FROM sqlite_master WHERE name='local_credentials'").get())throw Error('Copie invalidă.');mkdirSync(dirname(dst),{recursive:true,mode:0o700});await fullBackup(source,dst)}finally{source.close()}
  sql=openDB(dst);sql.exec('DELETE FROM local_sessions; DELETE FROM login_attempts;');console.log('Copie restaurată într-un fișier separat: '+dst+' (sesiunile au fost invalidate).');
 }else{
  sql=openDB();
  if(cmd==='setup'||cmd==='create'||cmd==='reset-password'){
   if(cmd==='setup'&&sql.prepare("SELECT user_id FROM app_members WHERE role='admin'").get()){console.log('Administratorul există deja; nu se modifică parola.');}
   else{
    const u=user||(cmd==='setup'?'admin_demo':null);if(!username(u))throw Error('Nume utilizator invalid.');
    const r=cmd==='setup'?'admin':cmd==='reset-password'?sql.prepare('SELECT role FROM app_members WHERE user_id=?').get(username(u))?.role:role;
    const pass=secret();const uid=await account(sql,u,r,pass,{reset:cmd==='reset-password'});
    console.log('Cont: '+uid+'\nRol: '+r+'\nParolă generată (afișată o singură dată): '+pass+'\nSalveaz-o în managerul de parole; nu o transmite în chat.');
   }
  }else if(cmd==='revoke'){revoke(sql,user);console.log('Cont revocat, inclusiv sesiunile.')}
  else if(cmd==='list'){console.table(sql.prepare('SELECT user_id,role,created_at FROM app_members ORDER BY created_at').all())}
  else if(cmd==='backup'){
   if(!user)throw Error('Utilizare: node admin.mjs backup FISIER.sqlite');
   await fullBackup(sql,user);console.log('Backup integral verificat: '+resolve(user))
  }else if(cmd==='auth-log'){console.table(sql.prepare('SELECT user_id,event,created_at FROM local_auth_events ORDER BY id DESC LIMIT 100').all())}
  else{console.log('Comenzi: setup [utilizator] | create UTILIZATOR ROL | reset-password UTILIZATOR | revoke UTILIZATOR | list | backup CALE | restore COPIE DESTINATIE | auth-log');}
 }
}catch(e){console.error(e.message);process.exitCode=1}finally{sql?.close()}
