"use strict";
let selectedStreet='';
const streetName=s=>fold(s).replace(/^(strada|str\.)/,'');
const streetKey=c=>fold(c.village)+'|'+streetName(c.street);
function streetStats(rows,readings,bills){
 const ids=new Set(rows.map(c=>c.id));
 const valid=readings.filter(x=>ids.has(x.client)&&x.status==='Validat');
 const invoices=bills.filter(b=>ids.has(b.client));
 const sum=(xs,f)=>xs.reduce((a,x)=>a+f(x),0);
 const unique=k=>{
  const list=rows.filter(c=>c[k]);
  return {count:new Set(list.map(c=>c[k].trim().toUpperCase())).size,missing:rows.length-list.length}
 };
 const amount=sum(invoices,b=>Math.round(b.amount*100)),paid=sum(invoices,b=>Math.round(b.paid*100));
 return {house:unique('house'),connection:unique('connection'),contract:unique('contract'),meters:rows.length,located:rows.filter(c=>c.pos).length,
  volume:valid.length?sum(valid,x=>x.index-x.previous):null,reads:valid.length,
  billed:amount/100,paid:paid/100,rate:amount?100*paid/amount:null}
}
function displayStreet(rows){
 const s=streetStats(rows,db.readings,db.bills);
 const card=(label,value,note)=>'<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></div>';
 const count=(label,k)=>card(label,s[k].count||'—',s[k].missing?'Fără cod · '+s[k].missing:'Coduri distincte');
 $('#streetStats').innerHTML=count('Gospodării','house')+count('Branșamente','connection')+count('Contracte','contract')+
 card('Apometre',s.meters,'Localizate · '+s.located)+card('Consum',s.volume===null?'—':fmt(s.volume)+' m³','Citiri validate · '+s.reads)+
 (me.role==='technical'?'':card('Grad de încasare',s.rate===null?'—':fmt(s.rate)+'%',s.billed?money(s.paid)+' din '+money(s.billed):'Fără sume facturate'))
}
function streetPanel(){
 return '<div class="geoBar"><label for="streetChoice"><b>Situația pe stradă</b></label><select id="streetChoice"></select></div><div id="streetStats"></div><p class="streetNote">Toată perioada · Adresele actuale din registru. Codurile lipsă nu sunt numărate. Consumul provine din citiri validate. Sumele sunt simulate.</p>'
}
