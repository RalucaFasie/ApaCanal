"use strict";
let leafletMap, lastView;
function closeGIS(){
 if(leafletMap){lastView=[leafletMap.getCenter(),leafletMap.getZoom()];leafletMap.remove();leafletMap=null}
}
function gisView(){
 return title('Hartă și Excel','Perișoru · Poziții și tronsoane orientative. Fundalul stradal necesită internet.')+
 '<section class="panel" id="gis">'+(me.role==='admin'?'<div class="geoBar"><label class="smallbtn">Importă Excel <input type="file" id="xlsx" accept=".xlsx"></label><span>Prima foaie din model · maximum 2.000 de rânduri</span></div>':'')+
 streetPanel()+'<div id="geoMessage" role="status"></div><div class="geoBar" id="tools"></div><p id="guide"></p><div id="geoMap"></div><p id="tileMsg"></p>'+
 '<div class="geoBar"><strong id="summary"></strong><input id="findMeter" placeholder="Caută strada, codul sau seria"><label><input id="missing" type="checkbox"> Doar fără poziție</label></div><div id="geoList"></div></section>'
}
const tidy=v=>String(v??'').trim();
const fold=v=>tidy(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-_ ]+/g,'');
function importRows([head=[],...body]){
 const headers=head.map(fold), keys=['Cod','Sat','Strada','Numar','Serie','Serviciu','Latitudine','Longitudine'];
 const ix=keys.map(k=>{const i=headers.indexOf(fold(k));if(i<0||headers.lastIndexOf(fold(k))!==i)throw Error('Verifică antetul coloanei '+k);return i});
 const result=[];
 body.forEach((row,i)=>{
  let [code,v,street,number,meter,s,a,b]=ix.map(j=>tidy(row[j]));
  if(![code,v,street,number,meter,s,a,b].some(Boolean))return;
  const village=['Perișoru','Tudor Vladimirescu','Mărculești-Gară'].find(x=>fold(x)===fold(v));
  const service=['Apă','Canalizare','Apă + canal'].find(x=>fold(x)===fold(s))||(['ambele','apa+canalizare'].includes(fold(s))?'Apă + canal':null);
  if(!village||!service||!code||!meter||!street)throw Error('Rândul '+(i+2)+' – verifică satul, serviciul, codul, seria și strada.');
  const pos=a||b?[Number(a.replace(',','.')),Number(b.replace(',','.'))]:null;
  if(pos&&(!a||!b||!pos.every(Number.isFinite)))throw Error('Rândul '+(i+2)+' – completează ambele coordonate sau lasă ambele celule goale.');
  const optional=k=>tidy(row[headers.indexOf(k)]);
  result.push({house:optional('gospodarie'),connection:optional('bransament'),contract:optional('contract'),code,village,street,number,meter,service,pos});
 });
 if(!result.length||result.length>2000)throw Error('Sunt acceptate între 1 și 2.000 de rânduri.');
 return result
}
function mountGIS(){
 const map=leafletMap=L.map('geoMap',{doubleClickZoom:false,preferCanvas:true,zoomAnimation:false,fadeAnimation:false}).setView(...(lastView||[[44.43594,27.54435],15]));
 const write=['technical','admin'].includes(me.role),tools=$('#tools'),guide=$('#guide'),message=$('#geoMessage');
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).on('tileerror',()=>{if(map===leafletMap)$('#tileMsg').textContent='Fundal incomplet. Verifică internetul înainte de poziționare.'}).addTo(map);
 const button=(parent,label,fn,color)=>{let b=document.createElement('button');b.type='button';b.className='smallbtn';b.textContent=label;b.onclick=fn;if(color)b.style.borderLeft='6px solid '+color;parent.append(b);return b};
 const colors={'Apă':'#0076d4','Canalizare':'#a34c1e','Ambele':'#7535b4'};
 const address=c=>[c.village,c.street,c.number].filter(Boolean).join(' · ');
 const lines=[],markers=new Map(),bounds=[],draft=L.layerGroup().addTo(map);
 let mode='',pts=[],chosen=null;
 async function save(action,payload){
  try{await command(action,payload);render();toast('Salvat în aplicație.')}
  catch(e){toast(e.message,true);if(leafletMap===map)message.textContent=e.message}
 }
 function reset(){mode='';chosen=null;pts=[];draft.clearLayers();map.closePopup();guide.textContent='Verde = apometru. Selectează un punct pentru detalii sau alege un apometru din lista de sub hartă.'}
 function place(c){reset();chosen=c;guide.textContent='Apasă pe hartă pentru a poziționa '+c.meter+' · '+address(c);$('#tools').scrollIntoView({block:'start'})}
 function popup(label){const box=document.createElement('div'),p=document.createElement('p');p.textContent=label;box.append(p);return box}
 for(const c of db.clients.filter(c=>c.pos)){
  bounds.push(c.pos);const marker=L.circleMarker(c.pos,{radius:8,weight:2,color:'white',fillColor:'#00855d',fillOpacity:1,bubblingMouseEvents:false}).addTo(map);
  const box=popup(c.code+' · '+c.meter+' · '+c.service+' · '+address(c));
  if(write){button(box,'Mută',()=>place(c));button(box,'Scoate de pe hartă',()=>{if(confirm('Păstrezi fișa fără poziție?'))save('locate',{id:c.id,pos:null})})}
  marker.on("click",()=>selectStreet(streetKey(c),false));marker.bindPopup(box);markers.set(c.id,marker)
 }
 for(const r of db.routes.filter(r=>!r.hidden)){
  bounds.push(...r.pts);const box=popup(r.name+' · '+r.type);
  if(write)button(box,'Retrage',()=>{if(confirm('Retragi acest tronson?'))save('route',{id:r.id})});
  const line=L.polyline(r.pts,{color:colors[r.type],weight:5,bubblingMouseEvents:false}).addTo(map).bindPopup(box).bringToBack();
  const matches=[...new Set(db.clients.filter(c=>(!r.village||r.village===c.village)&&streetName(c.street)===streetName(r.name)).map(streetKey))];
  const key=r.village?streetKey({village:r.village,street:r.name}):matches.length===1?matches[0]:null;
  lines.push({line,r,key});line.on('click',()=>{if(key)selectStreet(key,false);else toast('Alege satul și strada din listă.')})
 }
 button(tools,'Centru',()=>map.setView([44.43594,27.54435],15));
 const show=()=>{if(bounds.length)map.fitBounds(bounds,{padding:[25,25],maxZoom:17,animate:false})};
 button(tools,'Vezi toate',show);
 if(!lastView)show();
 function redraw(){draft.clearLayers();L.polyline(pts,{interactive:false,color:colors[mode],dashArray:'6 4'}).addTo(draft);for(let p of pts)L.circleMarker(p,{radius:4,color:colors[mode],interactive:false}).addTo(draft)}
 if(write){
  const village=document.createElement('select');village.id='routeVillage';village.title='Sat pentru tronsonul desenat';village.innerHTML=options(['Perișoru','Tudor Vladimirescu','Mărculești-Gară'],'Perișoru');tools.append(village);
  for(const [type,color] of Object.entries(colors))button(tools,type,()=>{reset();mode=type;guide.textContent=mode+' · Marchează capetele și cotiturile, apoi apasă „Termină”.'},color);
  button(tools,'Înapoi',()=>{if(pts.length){pts.pop();redraw()}});
  button(tools,'Termină',()=>{if(pts.length<2)return toast('Alege un serviciu și minimum două puncte.',true);const name=prompt('Denumirea străzii din registru · '+village.value);if(name?.trim())save('route',{name,village:village.value,type:mode,pts})});
  button(tools,'Anulează',reset);
  map.on('click',e=>{const pos=[e.latlng.lat,e.latlng.lng];if(chosen){if(confirm('Salvezi aici apometrul '+chosen.meter+'?'))save('locate',{id:chosen.id,pos})}else if(mode){pts.push(pos);redraw()}})
 }
 reset();
 const select=$('#streetChoice'), groups=new Map();
 for(const c of db.clients)groups.set(streetKey(c),c.village+' · '+(c.street||'Fără stradă'));
 for(const {key,r} of lines)if(key&&!groups.has(key))groups.set(key,r.village+' · '+r.name);
 select.innerHTML=options([['','Toată comuna'],...[...groups].sort((a,b)=>a[1].localeCompare(b[1],'ro'))],selectedStreet);
 let scope=db.clients;
 function selectStreet(key,zoom=true){
  selectedStreet=groups.has(key)?key:'';select.value=selectedStreet;
  scope=db.clients.filter(c=>!selectedStreet||streetKey(c)===selectedStreet);
  const pts=scope.filter(c=>c.pos).map(c=>c.pos),ids=new Set(scope.map(c=>c.id));
  for(const [id,m] of markers)m.setStyle({opacity:ids.has(id)?1:0.2,fillOpacity:ids.has(id)?1:0.12});
  for(const {line,key:k,r} of lines){
   const match=!selectedStreet||k===selectedStreet;
   line.setStyle({opacity:match?1:0.16,weight:match?5:3});if(match)pts.push(...r.pts);
  }
  if(zoom&&pts.length)map.fitBounds(pts,{padding:[22,22],maxZoom:17,animate:false});
  if(write&&selectedStreet)$('#routeVillage').value=scope[0]?.village||lines.find(l=>l.key===selectedStreet)?.r.village;
  displayStreet(scope);listing()
 }
 select.onchange=()=>{reset();$('#findMeter').value='';$('#missing').checked=false;selectStreet(select.value)};
 const listing=()=>{
  const q=fold($('#findMeter').value),filtered=scope.filter(c=>(!$('#missing').checked||!c.pos)&&fold([address(c),c.code,c.meter].join(' ')).includes(q));
  $('#summary').textContent=scope.filter(c=>c.pos).length+' pe hartă · '+scope.filter(c=>!c.pos).length+' fără poziție';
  $('#geoList').innerHTML=table(['Cod','Adresă','Serie','Serviciu','Hartă'],filtered.map(c=>[esc(c.code),esc(address(c)),esc(c.meter),esc(c.service),c.pos||write?'<button class="smallbtn" data-meter="'+esc(c.id)+'">'+(c.pos?'Vezi':'Poziționează')+'</button>':'Fără poziție']))
 };
 $('#findMeter').oninput=$('#missing').onchange=listing;selectStreet(selectedStreet,false);
 $('#geoList').onclick=e=>{let c=client(e.target.dataset.meter);if(!c)return;if(!c.pos)return place(c);reset();$('#tools').scrollIntoView();map.setView(c.pos,18,{animate:false});markers.get(c.id).openPopup()};
 if($('#xlsx'))$('#xlsx').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
   if(file.size>3000000||!file.name.toLowerCase().endsWith('.xlsx'))throw Error('Alege un fișier .xlsx de maximum 3 MB.');
   const rows=importRows(await readXlsxFile(file));if(leafletMap!==map)return;
   const known=new Set(db.clients.map(c=>c.code.toUpperCase()));
   const updates=rows.filter(c=>known.has(c.code.toUpperCase())).length;
   if(confirm((rows.length-updates)+' fișe noi, '+updates+' coduri existente. '+rows.filter(c=>c.pos).length+' cu coordonate. Se actualizează adresa, serviciul și pozițiile completate. Continui?')){
    lastView=null;selectedStreet="";await save('mapImport',{rows});if(leafletMap!==map&&page==='gis')$('#tools button:nth-child(2)').click()
   }
  }catch(err){message.textContent='Import oprit. '+err.message}
 }
}
