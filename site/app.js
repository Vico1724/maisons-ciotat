'use strict'
const $=id=>document.getElementById(id), euro=n=>Math.round(n).toLocaleString('fr-FR')+' €',fmt=n=>n.toLocaleString('fr-FR')+' m²',date=s=>s.slice(0,10).split('-').reverse().join('/'),esc=s=>String(s).replace(/[&"<>]/g,t=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[t]))
const paths={home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',heart:'M12 21 3.6 12.5C-2 6.6 6.7-1 12 5.7 17.3-1 26 6.6 20.4 12.5Z',map:'M3 5 9 3 15 5 21 3V19L15 21 9 19 3 21ZM9 3V19M15 5V21',edit:'M15 5 19 9M4 20 9 19 21 7 17 3 5 15Z',filter:'M3 7H7M12 7H21M3 17H12M17 17H21M7 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M12 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',close:'M6 6 18 18M6 18 18 6',sync:'M21 4V10H15M3 20V14H9M21 10A9 9 0 0 0 4 8M3 14A9 9 0 0 0 20 16',sort:'M7 20V4L3 8M17 4V20L21 16'}
const icon=(k,n=19)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
document.querySelectorAll('i').forEach(e=>e.innerHTML=icon(e.dataset.i))
const cities={'La Ciotat':[43.174,5.606],'Ceyreste':[43.213,5.629],'Saint-Cyr-sur-Mer':[43.181,5.709],'Roquefort-la-Bédoule':[43.248,5.591],'Cassis':[43.216,5.539]}
const types={house:'Maison',land:'Terrain',project:'Terrain + maison',new:'Maison neuve'}
const read=(k,b)=>{try{return JSON.parse(localStorage.getItem('rivage.'+k))??b}catch{return b}}
function save(k,v){try{localStorage.setItem('rivage.'+k,JSON.stringify(v))}catch{}}
const zero={low:0,cap:500000,city:'',area:0,land:0,rooms:0,score:0,deal:false,yard:false,week:false,cut:false,day:false}
let state={...zero,...read('filters',{})},kind='all',tab='list',fav=new Set(read('fav',[])),db,sales=[],rows=[],map,layer,busy=false,failed=false
const median=v=>{v.sort((a,b)=>a-b);return (v[Math.floor(v.length/2)]+v[Math.ceil(v.length/2)-1])/2}
const age=s=>Math.floor((Date.parse(new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'}))-Date.parse(s))/86400000)
function group(){
 const g=new Map()
 for(const x of db.items){
  if(age(x.seen)>3||x.price>500000)continue
  const key=[x.city,x.price,x.area,x.rooms,x.kind,x.kind==='land'?x.land:0].join('/')
  if(!g.has(key))g.set(key,{...x,links:[]})
  let r=g.get(key)
  r.links.push(x)
  if(!r.photo)r.photo=x.photo
  if(x.seen>r.seen)r.seen=x.seen
  if(x.first<r.first)r.first=x.first
 }
 rows=Array.from(g.values())
 for(const r of rows){
  r.comps=r.kind==='house'?sales.filter(([c,d,p,s])=>c===r.city&&Math.abs(s-r.area)<=r.area*.25).sort((a,b)=>Math.abs(a[3]-r.area)-Math.abs(b[3]-r.area)||b[1].localeCompare(a[1])).slice(0,15):[]
  r.mid=r.comps.length>=5?median(r.comps.map(t=>t[2]/t[3])):0
  r.gap=r.mid?Math.round((r.price/r.area/r.mid-1)*100):null
  r.reduce=r.history.length>1?r.history.at(-2)[1]-r.price:0
  r.deal=r.gap!==null&&r.gap<=-8&&!r.tags.some(t=>['À rénover','Surface à vérifier','Rafraîchissement'].includes(t))&&r.seen===db.time.slice(0,10)
  const land=r.kind==='land'
  r.points={'Localisation':['Ceyreste','La Ciotat'].includes(r.city)?25:16,'Budget':Math.max(0,Math.round(30-20*r.price/500000)),'Surface':Math.min(25,Math.round(25*(land?r.land/600:r.area/95))),'Extérieur':r.land>=100||r.tags.includes('Jardin')?10:r.land||r.tags.includes('Terrasse')?5:0,'Prix vs ventes':r.gap===null?0:r.gap<=-8?10:r.gap<=5?6:0}
  if(land){delete r.points['Extérieur'];delete r.points['Prix vs ventes'];r.points['Reste pour construire']=Math.min(20,Math.round((500000-r.price)/10000))}
  if(r.tags.includes('À rénover'))r.points.Travaux=-12
  r.score=Math.max(0,Object.values(r.points).reduce((a,b)=>a+b,0))
 }
}
const isFav=r=>r.links.some(t=>fav.has(t.id))
const results=s=>rows.filter(r=>(tab!=='fav'||isFav(r))&&
 (kind==='all'||(kind==='home'?['house','new'].includes(r.kind):kind==='new'?['new','project'].includes(r.kind):r.kind===kind))&&
 r.price<=s.cap&&r.price>=s.low&&(!s.city||s.city===r.city)&&r.score>=s.score&&r.area>=s.area&&r.land>=s.land&&r.rooms>=s.rooms&&(!s.deal||r.deal)&&(!s.cut||r.reduce>0)&&(!s.yard||r.tags.includes('Jardin')||r.land>0)&&(!s.week||age(r.first)<7)&&(!s.day||age(r.first)===0))
const match=r=>`<span class="match" style="--s:${r.score}%" aria-label="Correspondance ${r.score} %">${r.score} %</span>`
const spec=r=>[r.rooms?r.rooms+' pièces':'',r.area?fmt(r.area):'',r.land?(r.kind==='land'?'':'Terrain ')+fmt(r.land):'',!r.land&&r.tags[0]||''].filter(Boolean).join(' · ')
const photo=r=>`<div class="photo"><small>Photo sur le site de l’annonceur</small>${r.photo?`<img loading="lazy" src="${esc(r.photo)}" alt="${types[r.kind]} à ${r.city}">`:''}</div>`
document.addEventListener('error',e=>{if(e.target.matches?.('.photo img'))e.target.remove()},true)
const mark=r=>r.tags.includes('Surface à vérifier')?'Surface à vérifier':r.seen<db.time.slice(0,10)?'À reconfirmer':r.reduce>0?'Baisse de '+euro(r.reduce):r.tags.includes('À rénover')?'À rénover':r.kind==='project'?'Projet neuf':r.kind==='land'?'Terrain seul':r.deal?'Prix à examiner':r.first!==db.start&&age(r.first)<7?'Nouveau':''
const note=r=>r.tags.includes('Surface à vérifier')?'Deux surfaces annoncées · voir le détail':r.kind==='land'?euro(state.cap-r.price)+' restants avant frais et construction':r.kind==='project'?'Vérifier les frais et prestations incluses':r.gap!==null?`${Math.abs(r.gap)} % ${r.gap<=0?'sous':'au-dessus de'} la médiane au m² · ${r.comps.length} ventes`:r.tags.slice(1,3).join(' · ')||r.src
function card(r){return `<article data-id="${r.id}">${photo(r)}${mark(r)?`<span class="flag">${mark(r)}</span>`:''}<button class="heart" aria-label="Favori à ${r.city}" aria-pressed="${isFav(r)}">${icon('heart',22)}</button><div class="facts"><div class="row"><button class="money" aria-label="Ouvrir la fiche à ${euro(r.price)}">${euro(r.price)}</button>${match(r)}</div><div class="local">${r.city} · ${types[r.kind]}</div><p class="spec">${spec(r)}</p><p class="note">${note(r)}</p></div></article>`}
function slider(el){el.style.setProperty('--progress',100*el.value/el.max+'%');el.setAttribute('aria-valuetext',euro(+el.value))}
function render(){
 $('slider').value=state.cap;slider($('slider'));$('amount').textContent=euro(state.cap)
 $('geo').hidden=tab!=='map'
 $('heading').textContent=tab==='fav'?'Mes favoris':state.city||'La Ciotat & environs'
 $('subtitle').textContent=tab==='fav'?'Enregistrés sur cet appareil':'Maisons et terrains à bâtir'
 document.querySelectorAll('[data-tab]').forEach(e=>e.setAttribute('aria-pressed',e.dataset.tab===tab))
 document.querySelectorAll('[data-kind]').forEach(e=>e.setAttribute('aria-pressed',e.dataset.kind===kind))
 $('nb').textContent=rows.filter(isFav).length||''
 const applied=Object.keys(zero).filter(k=>k!=='cap'&&state[k]!==zero[k])
 const name={low:'Dès '+euro(state.low),city:state.city,rooms:state.rooms+' pièces +',area:fmt(state.area)+' hab.',land:fmt(state.land)+' terrain',score:state.score+' % et plus',deal:'Bons prix',yard:'Jardin ou terrain',week:'7 jours',day:'Du jour',cut:'Baisses'}
 $('n').textContent=applied.length||''
 $('active').innerHTML=applied.map(k=>`<button data-remove="${k}">${esc(name[k])} ×</button>`).join('')
 if(!db)return
 const rank={price:(a,b)=>a.price-b.price,latest:(a,b)=>b.first.localeCompare(a.first),area:(a,b)=>b.area-a.area,deal:(a,b)=>(a.gap??999)-(b.gap??999),score:(a,b)=>b.score-a.score}
 const list=results(state).sort((a,b)=>Number(a.seen<db.time.slice(0,10))-Number(b.seen<db.time.slice(0,10))||rank[$('sort').value](a,b)||b.score-a.score)
 $('total').textContent=list.length+(list.length===1?' résultat':' résultats')
 $('cards').innerHTML=list.map(card).join('')||`<div class="empty"><h2>${tab==='fav'&&!rows.some(isFav)?'Aucun favori visible':'Aucun résultat'}</h2><p>${tab==='fav'?'Touchez le cœur sur une annonce pour la retrouver ici.':'Élargissez vos critères ou consultez les dernières sources.'}</p><button class="primary" id="reset">Tout afficher</button></div>`
 if($('reset'))$('reset').onclick=()=>{state={...zero};kind='all';tab='list';commit()}
 if(tab==='map')geo(list)
}
function commit(){save('filters',state);render()}
$('slider').oninput=e=>{state.cap=+e.target.value;state.low=Math.min(state.low,state.cap);commit()}
$('sort').onchange=render
document.addEventListener('click',e=>{
 const b=e.target.closest('button'),r=e.target.closest('article')
 if(b?.dataset.tab){tab=b.dataset.tab;render();scrollTo(0,0)}
 if(b?.dataset.kind){kind=b.dataset.kind;render()}
 if(b?.dataset.remove){let k=b.dataset.remove;state[k]=zero[k];commit()}
 if(r){
  const item=rows.find(x=>x.id===r.dataset.id)
  if(b?.classList.contains('heart')){
   if(isFav(item))item.links.forEach(t=>fav.delete(t.id));else fav.add(item.id)
   save('fav',[...fav]);render()
  }else detail(item)
 }
})
const panel=$('sheet'), body=$('body')
function openSheet(t,html){$('title').textContent=t;body.innerHTML=html;panel.showModal();panel.scrollTop=0}
$('close').onclick=()=>panel.close()
panel.onclick=e=>{if(e.target===panel&& (e.clientX<panel.getBoundingClientRect().left||e.clientX>panel.getBoundingClientRect().right||e.clientY<panel.getBoundingClientRect().top||e.clientY>panel.getBoundingClientRect().bottom))panel.close()}
const number=(k,l,v,max=500000)=>`<label>${l}<input name="${k}" inputmode="numeric" min="0" max="${max}" type="number" placeholder="Indifférent" value="${v||''}"></label>`
function filters(focus){
 const check=(k,l)=>`<label class="check"><input type="checkbox" name="${k}" ${state[k]?'checked':''}>${l}</label>`
 openSheet('Mes critères',`<form id="form"><div class="fields">${number('low','Prix mini (€)',state.low)}${number('cap','Prix maxi (€)',state.cap)}</div>
 <input type="range" id="budget" aria-label="Plafond" min="0" max="500000" step="5000" value="${state.cap}"><small>Prix affiché, hors frais et travaux. Plafond de 500 000 €.</small>
 <h3>Secteur</h3><select name="city" aria-label="Commune"><option value="">Toutes les communes</option>${Object.keys(cities).map(c=>`<option ${c===state.city?'selected':''}>${c}</option>`).join('')}</select>
 <div class="fields">${number('area','Habitable min. (m²)',state.area)}${number('land','Terrain min. (m²)',state.land)}${number('rooms','Pièces min.',state.rooms,50)}${number('score','Score min. (%)',state.score,100)}</div>
 ${check('yard','Jardin ou terrain renseigné')}${check('deal','Au moins 8 % sous la médiane DVF')}${check('cut','Prix en baisse')}${check('day','Ajouts du jour')}${check('week','Ajouts sur 7 jours')}
 <div class="bottom"><button type="button" class="link" id="clear">Effacer</button><button type="submit" class="primary" id="apply">Appliquer</button></div></form>`)
 const f=$('form'),cap=f.elements.cap,low=f.elements.low
 function readForm(){
  const s={...zero}
  for(let k in s){let el=f.elements[k];s[k]=el.type==='checkbox'?el.checked:k==='city'?el.value:+el.value}
  if(!cap.value)s.cap=500000
  return s
 }
 function show(){let s=readForm();$('budget').value=s.cap;slider($('budget'));low.max=s.cap;$('apply').textContent='Afficher '+results(s).length+(results(s).length===1?' résultat':' résultats')}
 f.oninput=e=>{if(e.target.id==='budget')cap.value=e.target.value;show()}
 f.onsubmit=e=>{e.preventDefault();state=readForm();panel.close();commit()}
 $('clear').onclick=()=>{state={...zero};kind='all';panel.close();commit()}
 show()
 if(focus){cap.focus();cap.select()}
}
$('filters').onclick=()=>filters(false);$('edit').onclick=()=>filters(true)
const notes={
'81094d8afa90df':'Petite copropriété annoncée de 5 lots, 700 € de charges annuelles. Demander les derniers procès-verbaux.',
'6fc4408bec982c':'5 lots et 700 € de charges annuelles annoncés. Vérifier les parties privatives et les travaux votés.',
'7050a84a5ff7c1':'La fiche détaillée indique 128 m² et une copropriété. Le résumé mentionnait 85 m². Faire confirmer la surface avant toute offre.',
'24f516fdf16d67':'Environ 25 m² Carrez et 40 m² au sol. Copropriété de 201 lots. Vérifier le statut de la véranda.',
'12bb540d101ee2':'Maison mitoyenne en copropriété de 30 lots. Environ 42 m² Carrez pour 52 m² annoncés.',
'c1c8423d01a2b7':'Copropriété de 99 lots. Faire distinguer les surfaces au sol et habitables.',
'79f055a0ba59a0':'Plain-pied à Fontsainte. Prévoir un chiffrage du rafraîchissement.',
'a9d9f7d1cab47a':'Copropriété annoncée de 3 lots. Vérifier la répartition des charges et le statut du studio.',
'23a5addfcb5ebb':'Copropriété de 35 lots. Vérifier l’absence de charges annoncée et la surface hors véranda.',
'356ef31acc6167':'Copropriété de 40 lots. Faire confirmer la jouissance du terrain.',
'11dad48c43433a':'Réhabilitation à prévoir. Vérifier les surfaces de l’annexe et obtenir des devis.',
'500b13920899a5':'Rénovation complète ou démolition évoquée. Le terrain de 872 m² peut aussi figurer dans les terrains seuls.',
'd9975c1304d08a':'Sous-sol aménagé. Faire préciser la part habitable des surfaces annoncées.',
'55af6c54092f84':'Maison à rénover. Vérifier la configuration des deux anciens lots et les devis avant offre.'}
function detail(r){
 const land=r.kind==='land', project=r.kind==='project',left=state.cap-r.price
 const lever=land?'Demandez le certificat d’urbanisme opérationnel, le PLU, l’étude de sol et les devis de raccordement. Vérifiez la surface de plancher autorisée.':project?'Faites détailler terrain, maison, adaptation au sol, raccordements et finitions. Exigez un chiffrage écrit des postes exclus.':r.gap>0?'Le prix au m² dépasse la médiane des ventes retenues. Comparez quartier, état et terrain avant de vous appuyer sur cet écart.':'Demandez les diagnostics, les devis des travaux et les charges. Utilisez des coûts documentés pour justifier une offre.'
 const compare=r.mid?`<div class="box"><b>${euro(r.price/r.area)}/m² demandés</b><p>${euro(r.mid)}/m² de médiane sur ${r.comps.length} ventes. ${note(r).split(' · ')[0]}.</p></div>`:'<p>Échantillon trop limité pour une médiane fiable.</p>'
 const links=r.links.map(x=>`<a href="${esc(x.url)}" rel="noopener noreferrer" target="_blank">${x.src} ↗</a>`)
 openSheet(r.city,`${photo(r)}<div class="row"><strong class="money">${euro(r.price)}</strong>${match(r)}</div><b>${types[r.kind]} · ${spec(r)}</b><p>${r.tags.join(' · ')}</p>
 <small>Ajout le ${date(r.first)} · Vu le ${date(r.seen)} sur ${r.src}</small>
 ${r.links.length>1?'<small>Offres similaires regroupées, doublons possibles.</small>':''}
 ${notes[r.id]?`<div class="box">${notes[r.id]}</div>`:''}
 <details><summary>Détail de la correspondance</summary>${Object.entries(r.points).map(([k,v])=>`<div class="row"><span>${k}</span><b>${v} pts</b></div>`).join('')}<small>Barème sur 100 pour le secteur et le plafond de 500 000 €. Ce score ne prédit pas la négociation. Données absentes sans bonus.</small></details>
 <h3>${land?'Budget de construction':'Préparer une offre'}</h3>
 <p>${lever}</p>
 <div class="box"><div class="row"><label for="discount">Baisse simulée</label><b id="pct"></b></div><input id="discount" type="range" min="0" max="15" step="0.5" value="0">${number('extra',land?'Construction, frais et raccordements (€)':'Frais, travaux et suppléments (€)',0,9999999)}<div id="calc"></div><small>Simulation libre. Les coûts non saisis sont exclus. Aucune remise n’est garantie.</small></div>
 ${r.history.length>1?`<h3>Prix constatés</h3>${r.history.map(([d,p])=>`<div class="row"><span>${date(d)}</span>${euro(p)}</div>`).join('')}`:''}
 ${r.kind==='house'?`<h3>Ventes comparables à ${r.city}</h3>${compare}<small>Maisons vendues, surface bâtie à ±25 %. Les écarts de quartier, de terrain et d’état restent à vérifier.</small>${r.comps.slice(0,5).map(([c,d,p,s,n,y,x])=>`<div class="row sale"><span>${fmt(s)} ${n?' · '+n+' p.':''}<small>${date(d)}</small></span><b>${euro(p)}<small>${euro(p/s)}/m²</small></b><a href="https://www.openstreetmap.org/?mlat=${y}&mlon=${x}#map=17/${y}/${x}" target="_blank" rel="noreferrer">Carte ↗</a></div>`).join('')}<small>Source DGFiP, DVF géolocalisées.</small>`:'<p>Les ventes de maisons existantes ne servent pas à estimer ce bien. Vérifiez les autorisations et le coût complet du projet.</p>'}
 ${links.slice(1).join(' ')}
 <div class="bottom"><button class="minor" id="keep">${isFav(r)?'Retirer':'Favori'}</button>${links[0].replace('<a ','<a class="primary" ')}</div>`)
 $('keep').onclick=()=>{if(isFav(r))r.links.forEach(t=>fav.delete(t.id));else fav.add(r.id);save('fav',[...fav]);$('keep').textContent=isFav(r)?'Retirer':'Favori';render()}
 function calc(){
  let pct=+$('discount').value,offer=Math.round(r.price*(1-pct/100)),total=offer+Math.max(0,+body.querySelector('[name=extra]').value)
  $('pct').textContent=pct.toLocaleString('fr-FR')+' %';slider($('discount'));$('discount').setAttribute('aria-valuetext',$('pct').textContent)
  $('calc').innerHTML=`<p>Offre de ${euro(offer)} · Total ${euro(total)}</p><b>${total>state.cap?'Dépassement de '+euro(total-state.cap):euro(state.cap-total)+' restants'}</b>`
 }
 $('discount').oninput=body.querySelector('[name=extra]').oninput=calc;calc()
}
function geo(list){
 if(!window.L){$('map').textContent='Fond de carte indisponible. Les fiches restent consultables.';return}
 if(!map){
  map=L.map('map',{scrollWheelZoom:false}).fitBounds(Object.values(cities),{padding:[33,35]})
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map)
  layer=L.layerGroup().addTo(map)
 }
 map.invalidateSize();layer.clearLayers()
 if($('sold').checked)for(const [c,d,p,s,n,y,x] of sales){
  if((state.city&&state.city!==c)||s<state.area||n<state.rooms||p<state.low||p>state.cap)continue
  L.circleMarker([y,x],{radius:5,color:'white',weight:1,fillColor:'#142135',fillOpacity:.85}).bindPopup(`<b>Vendu ${euro(p)}</b><br>${c} · ${fmt(s)}<br>${date(d)} · DVF`).addTo(layer)
 }
 for(const [city,pt] of Object.entries(cities)){
  const count=list.filter(r=>r.city===city).length
  if(!count)continue
  const marker=L.marker(pt,{title:city,alt:city,icon:L.divIcon({className:'pin',html:String(count),iconSize:[39,38]})}).addTo(layer)
  marker.bindTooltip(city)
  marker.on('click',()=>{state.city=state.city===city?'':city;commit();map.setView(pt,12)})
 }
 $('legend').textContent=$('sold').checked?'Bleu = annonces par commune. Points noirs = ventes DVF dans la fourchette de prix.':'Repères au centre des communes. Touchez un nombre pour filtrer.'
}
$('sold').onchange=render
function info(){
 openSheet('Sources et méthode',`<p>${db?'Dernière collecte le '+date(db.time)+' à '+db.time.slice(11,16)+' (Paris).':'Collecte indisponible.'} Deux passages prévus par jour à 7 h 17 et 19 h 17. Les sites peuvent bloquer ou retarder la lecture.</p><button class="primary" id="force">Vérifier la dernière version</button>
 <h3>Pages d’annonces lues</h3>${Object.entries(db?.status||{}).map(([src,n])=>`<div class="row sale">${src}<b>${n?n+' / 5':'Indisponible'}</b></div>`).join('')}
 <p>Catalogue partiel. Un ajout correspond à la première détection, pas à la date de publication. Après disparition, conservation un jour ou trois si la source est inaccessible. Vérifiez chaque annonce auprès de sa source. Les photos sont chargées depuis les sites d’origine.</p>
 <h3>Ventes et bons prix</h3><p>${sales.length} ventes de maisons retenues. Millésime le plus récent au ${sales.length?date(sales[0][1]):'chargement'}. Une seule ligne maison par vente, sans appartement ni local commercial, 20 à 220 m² et 1 800 à 13 500 €/m². Jusqu’à 15 ventes dans la commune, les plus proches en surface à ±25 %. Médiane à partir de cinq ventes.</p>
 <p>Le filtre bons prix retient les maisons revues lors de la collecte, sans réserve majeure signalée sur les surfaces ou les travaux, avec un prix au m² inférieur d’au moins 8 % à la médiane, après arrondi. Il s’agit d’un repère à vérifier, pas d’une expertise.</p><a href="https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees/" rel="noreferrer" target="_blank">DVF · DGFiP / Etalab ↗</a><p>Les favoris et critères restent dans ce navigateur. La carte et les photos sollicitent des services externes.</p>`)
 $('force').onclick=()=>{panel.close();refresh(true)}
}
$('info').onclick=$('sync').onclick=info
async function refresh(force=false){
 if(busy)return
 busy=true
 try{
  const fresh=async f=>{const r=await fetch(f+'?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error();return r.json()}
  const data=await fresh('data.json')
  if(!data.items?.length)throw Error()
  if(!db||data.time>db.time||force||failed||!sales.length||age(data.time.slice(0,10))>0){
   db=data
   try{sales=(await fresh('dvf.json')).sales}catch{}
   group();render()
   if(!panel.open&&location.hash.startsWith('#bien=')){const r=rows.find(x=>x.id===location.hash.slice(6));if(r)detail(r)}
  }
  failed=false
  $('date').textContent=(age(db.time.slice(0,10))?'Le '+date(db.time).slice(0,5):'Aujourd’hui')+' · '+db.time.slice(11,16)
 }catch{
  failed=true;$('date').textContent='Connexion à vérifier'
  if(!db){$('total').textContent='Chargement interrompu';$('cards').innerHTML='<button class="primary" id="retry">Réessayer</button>';$('retry').onclick=()=>refresh(true)}
 }finally{busy=false}
}
refresh()
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
window.addEventListener('online',()=>refresh(true))
setInterval(()=>{if(!document.hidden)refresh()},600000)
