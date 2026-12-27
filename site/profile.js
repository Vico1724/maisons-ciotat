(()=>{
'use strict'
const house=!document.documentElement.hasAttribute('data-ii-mode')
const shared=document.documentElement.dataset.iiMode==='shared'
const root=house?'rivage':shared?'ii.public':'ii.private'
const store=(k,v)=>{try{localStorage.setItem(root+'.'+k,JSON.stringify(v));return true}catch{return false}}
const read=(k,v)=>{try{return JSON.parse(localStorage.getItem(root+'.'+k))??v}catch{return v}}
const profiles=read('people',[{id:'main',name:'Mon profil'}])
const user=profiles.find(p=>p.id===read('person','main'))||profiles[0]
const id=user.id,settings='prefs.'+id
const initial=house?[25,30,25,10,10,0,0]:shared?[45,17,16,11,0,11]:[40,15,15,10,10,10]
const labels=house?['Secteur','Budget','Surface','Extérieur','Prix face aux ventes','Stationnement','Petite copropriété']:['Budget avec frais','Petite copropriété','Stationnement','Extérieur','Trajet','Surface et chambres']
const defaults={weights:initial,min:0,sort:house?'score':'date',dir:-1,city:''}
const data={...defaults,...read(settings,{})}
const money=n=>n.toLocaleString('fr-FR')+' €'
const sum=v=>v.reduce((a,b)=>a+b,0)
function split(values){
 const total=sum(values)
 if(!total)return values.map(()=>0)
 const real=values.map(v=>100*v/total),result=real.map(Math.floor)
 const order=real.map((v,i)=>[i,v-result[i]]).sort((a,b)=>b[1]-a[1])
 for(let i=0,n=100-sum(result);i<n;i++)result[order[i][0]]++
 return result
}
function contributions(rates){
 const weights=split(data.weights),values=rates.map((v,i)=>Math.min(1,Math.max(0,v||0))*weights[i])
 const out=values.map(Math.floor),seq=values.map((v,i)=>[i,v-out[i]]).sort((a,b)=>b[1]-a[1])
 for(let i=0,n=Math.round(sum(values))-sum(out);i<n;i++)out[seq[i][0]]++
 return out
}
const svg=path=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
const gear=svg('<path d="M9.5 3 10 1.8h4L15 5l1.5.9 3.2-.7 2 3.5-2.2 2.4v1.8l2.2 2.4-2 3.5-3.2-.7-1.5.9-1 3.2h-4L9 19l-1.5-.9-3.2.7-2-3.5 2.2-2.4v-1.8L2.3 8.7l2-3.5 3.2.7L9 5Z"/><circle cx="12" cy="12" r="3.5"/>')
const arrow=svg('<path d="M12 20V4m-7 7 7-7 7 7"/>')
const down=svg('<path d="m6 9 6 6 6-6"/>')
const css=document.createElement('style')
css.textContent=`
#summary,#reading .summary{display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap}
#summary #total,#reading #feedTotal{font-size:14px;letter-spacing:-.02em;flex:1}
#reading .ptools,.ptools{display:flex;align-items:center;gap:4px;flex:none;margin-left:auto}
#reading .ptools button,.ptools button{display:inline-flex;align-items:center;justify-content:center;min-height:42px;width:42px;border-radius:13px;border:0;background:#eff4fa;color:#105cae;padding:0;cursor:pointer}
#reading .ptools button:hover,.ptools button:hover{background:#deecff}
.ptools #pdirection svg{transition:transform .18s}
.ptools #pdirection.desc svg{transform:rotate(180deg)}
#reading .ptools .pchoose,.ptools .pchoose{display:flex;align-items:center;position:relative;max-width:151px;min-width:0}
#reading .ptools .pchoose select,.ptools .pchoose select{-webkit-appearance:none;appearance:none;width:100%;max-width:none;min-height:44px;background:white;color:#1b293e;padding:0 20px 0 2px;text-align:right;font-size:14px;font-weight:600;letter-spacing:-.025em;border:none;cursor:pointer}
.pchoose svg{position:absolute;right:0;pointer-events:none;width:17px}
@media(max-width:390px){#summary #total,#reading #feedTotal{font-size:13px}#reading .ptools .pchoose,.ptools .pchoose{max-width:134px}#reading .ptools .pchoose select,.ptools .pchoose select{font-size:13px}}
@media(max-width:350px){#summary #total,#reading #feedTotal{flex-basis:100%}#reading .ptools,.ptools{margin-inline:0;width:100%;justify-content:flex-end}#reading .ptools .pchoose,.ptools .pchoose{margin-right:auto;max-width:170px}}
#personal,#personal *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:normal}
#personal{width:min(510px,100%);max-width:100%;max-height:92dvh;background:#fff;color:#152238;border:0;border-radius:24px;padding:0;overscroll-behavior:contain;margin:auto;overflow:auto;text-align:left;font-size:15px;line-height:1.4;box-shadow:0 16px 70px #1121372b}
#personal::backdrop{background:#0b1c3659}
body:has(#personal[open]){overflow:hidden}
#personal form{display:block;margin:0;padding:0;background:#fff}
#personal .pbar,#personal .pline{display:flex;align-items:center;justify-content:space-between;gap:8px}
#personal .pbar{position:sticky;z-index:5;top:0;padding:10px 20px;background:#fff;border-bottom:1px solid #e6ecf2}
#personal .pbar.bottomP{top:auto;bottom:0;padding:11px 20px max(11px,env(safe-area-inset-bottom));border:0;border-top:1px solid #e6ecf2}
#personal h2,#personal h3{margin:0;color:#101c2e;font-weight:700;letter-spacing:-.035em;font-size:21px}
#personal h3{margin:18px 0 3px;font-size:18px}
#personal button{display:inline-flex;align-items:center;justify-content:center;font-size:15px;min-height:42px;background:none;border:0;color:#065ec3;font-weight:600;padding:0 4px;cursor:pointer}
#personal #pexit{background:#f1f4f8;border-radius:50%;width:36px;min-height:36px;color:#42526a;font-size:24px;font-weight:400}
#personal #papply{background:#065ec3;color:white;padding:0 20px;border-radius:14px;min-height:46px}
#personal #papply:disabled{opacity:.4}
#personal .pcontent{padding:14px 20px}
#personal label{display:block;font-size:14px;font-weight:600;color:#1a293e;margin:0}
#personal input:not([type=range]),#personal select{border:1px solid #d5deeb;background:white;color:#19283b;border-radius:12px;padding:8px 11px;width:100%;min-height:44px;font-size:16px;margin:5px 0}
#personal select{flex:1;min-width:0;appearance:auto}
#personal p{font-size:13px;line-height:1.45;color:#566578;margin:4px 0 12px}
#personal .prate{padding-top:5px}
#personal output{font-size:15px;color:#065ec3;font-variant-numeric:tabular-nums;font-weight:650}
#personal input[type=range]{display:block;width:100%;position:static;appearance:auto;-webkit-appearance:auto;accent-color:#065ec3;cursor:pointer;min-height:32px;margin:0;padding:0;background:transparent}
#personal .pmin{border-bottom:1px solid #e0e6ee;padding:10px 0}
#personal .pmin input:not([type=range]){width:72px;margin:0 4px;text-align:center}
#personal .prule{border-top:1px solid #e2e8ef;padding-top:12px;margin:10px 0}
#personal #perr{margin:0;color:#9e3616}
#pnotice{position:fixed;bottom:max(86px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);border-radius:24px;background:#11243e;color:white;font:600 14px/1.35 system-ui;padding:11px 19px;z-index:9999;max-width:95vw;width:max-content;box-shadow:0 5px 22px #14213026;pointer-events:none}
@media(max-width:550px){#personal{margin:auto 0 0;border-radius:24px 24px 0 0}}
`
document.head.append(css)
let timer
function notice(msg){
 let el=document.getElementById('pnotice')
 if(!el){el=document.createElement('div');el.id='pnotice';el.setAttribute('role','status');document.body.append(el)}
 el.textContent=msg;el.hidden=false;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,2250)
}
const save=()=>store(settings,data)
function mount(options){
 const select=options.select
 const bar=document.createElement('div')
 bar.className='ptools'
 bar.innerHTML=`<div class="pchoose">${down}</div><button id="pdirection" type="button">${arrow}</button><button type="button" id="pgear" aria-label="Profil et priorités">${gear}</button>`
 select.before(bar);bar.firstElementChild.prepend(select)
 const dir=bar.querySelector('#pdirection'),button=bar.querySelector('#pgear')
 select.replaceChildren()
 const choices=house?[]:[['date','Conseillé',-1]]
 choices.push(['score','Correspondance',-1],['price','Prix',1],['area','Surface',-1],['latest','Ajouts',-1])
 if(house)choices.push(['land','Terrain',-1],['deal','Écart DVF',1])
 for(const [key,label] of choices)select.add(new Option(label,key,key===defaults.sort))
 if(!choices.some(x=>x[0]===data.sort))data.sort=defaults.sort
 function update(){
  select.value=data.sort
  const label=select.selectedOptions[0].textContent
  const ascending=data.dir===1
  const state=label+' · '+(ascending?'croissant':'décroissant')
  dir.classList.toggle('desc',!ascending)
  dir.title=state
  dir.setAttribute('aria-label',state+'. Passer en ordre '+(ascending?'décroissant':'croissant'))
  button.title=user.name+' · Profil et priorités'
 }
 function change(){update();if(!save())notice('Enregistrement local indisponible');options.changed()}
 select.onchange=()=>{data.sort=select.value;data.dir=choices.find(c=>c[0]===data.sort)[2];change()}
 dir.onclick=()=>{data.dir*=-1;change();notice(dir.title)}
 update()
 const box=document.createElement('dialog')
 box.id='personal';box.setAttribute('aria-labelledby','ptitle')
 document.body.append(box)
 function edit(create=false){
  const values=create?{...defaults,sort:'score'}:{...data,min:options.min()}
  const sliders=split(values.weights)
  box.innerHTML=`<form>
  <div class="pbar"><h2 id="ptitle">${create?'Nouveau profil':'Profil et priorités'}</h2><button id="pexit" type="button" aria-label="Fermer le profil">×</button></div>
  <div class="pcontent">
  <div class="pline" ${create?'style="display:none"':''}><select aria-label="Changer de profil" id="pwho"></select><button id="pnew" type="button">+ Nouveau</button></div>
  <label for="pname">Nom du profil</label><input id="pname" required maxlength="32" autocomplete="off" placeholder="Ex. Recherche famille">
  <p>${create?'Nouveaux filtres et liste de favoris vide. ':''}Profil, filtres et favoris enregistrés dans ce navigateur uniquement.</p>
  <div class="pline pmin"><label for="pmin">Correspondance minimum</label><div><input id="pmin" inputmode="numeric" type="number" min="0" max="100" required value="${values.min}"> %</div></div>
  <h3>Mes priorités</h3><p>Augmentez le poids de vos critères essentiels. Les autres poids s’ajustent pour conserver un total de 100 %. À zéro, le critère ne compte plus.</p>
  ${house?'<label for="pcity">Secteur préféré</label><select id="pcity"><option value="">La Ciotat et Ceyreste</option></select>':''}
  ${labels.map((l,i)=>!house&&shared&&i===4?'':`<label class="prate" for="pw${i}"><span class="pline">${l}<output id="pv${i}"></output></span><input id="pw${i}" data-index="${i}" type="range" min="0" max="100" value="${sliders[i]}"></label>`).join('')}
  <p class="prule">${house?'Pour un terrain seul, les poids de l’extérieur et des ventes mesurent le budget restant pour construire. Malus fixes de 12 points pour rénovation et 20 pour plus de 10 lots.':'La correspondance personnelle complète la classe ABNM. Les exclusions restent actives dans la sélection.'} Les informations manquantes ne donnent aucun bonus.</p>
  </div><div class="pbar bottomP"><button id="pdefault" type="button">Réinitialiser</button><div><p id="perr" role="alert"></p><button id="papply" type="submit">Enregistrer</button></div></div></form>`
  const get=k=>box.querySelector('#'+k)
  for(const p of profiles)get('pwho').add(new Option(p.name,p.id,false,p.id===id))
  get('pname').value=create?'':user.name
  if(house){for(const city of options.cities)get('pcity').add(new Option(city,city));get('pcity').value=values.city}
  const error=msg=>{get('perr').textContent=msg}
  function show(){
   const pct=split(sliders)
   pct.forEach((v,i)=>{if(get('pv'+i)){get('pv'+i).textContent=v+' %';get('pw'+i).setAttribute('aria-valuetext',v+' %')}})
   get('papply').disabled=!sum(sliders)
   error(sum(sliders)?'':'Choisissez au moins un critère.')
  }
  for(const el of box.querySelectorAll('[data-index]')){
   let base
   const i=+el.dataset.index
   el.onpointerdown=()=>base=sliders.slice()
   el.onchange=()=>base=null
   el.oninput=()=>{
    const others=(base||sliders).map((w,j)=>j===i?0:w)
    if(!sum(others))others.forEach((v,j)=>{if(j!==i&&get('pw'+j))others[j]=initial[j]||0})
    const part=+el.value,total=sum(others)
    const real=others.map((w,j)=>i===j?part:w*(100-part)/total)
    const next=split(real)
    next.forEach((w,j)=>{sliders[j]=w;if(get('pw'+j))get('pw'+j).value=w})
    show()
   }
  }
  get('pdefault').onclick=()=>{
   initial.forEach((v,i)=>{sliders[i]=v;if(get('pw'+i))get('pw'+i).value=v})
   get('pmin').value=0;if(house)get('pcity').value=''
   show()
  }
  const switchTo=target=>{
   if(!store('person',target))return error('Stockage local indisponible.')
   box.close();options.switchUser()
  }
  get('pwho').onchange=e=>switchTo(e.target.value)
  get('pnew').onclick=()=>edit(true)
  get('pexit').onclick=()=>box.close()
  box.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   const name=get('pname').value.trim()
   if(!name||profiles.some(p=>(create||p.id!==id)&&p.name.toLowerCase()===name.toLowerCase()))return error('Choisissez un nom unique.')
   if(!sum(sliders))return
   const target=create?crypto.randomUUID():id
   const next={...values,min:+get('pmin').value,weights:sliders,city:house?get('pcity').value:''}
   if(!create&&(sliders.some((v,i)=>v!==data.weights[i])||next.city!==data.city||data.min!==next.min)){next.sort='score';next.dir=-1}
   const people=create?[...profiles,{id:target,name}]:profiles.map(p=>p.id===id?{id,name}:p)
   if(!store('prefs.'+target,next)||!store('people',people))return error('Stockage local indisponible.')
   if(create)return switchTo(target)
   user.name=name;Object.assign(data,next)
   box.close();options.setMin(data.min);update();options.changed();notice('Profil enregistré · '+name)
  }
  show()
  if(!box.open)box.showModal()
  box.scrollTop=0
  if(create)get('pname').focus()
 }
 button.onclick=()=>edit()
 return update
}
function compare(a,b){
 const k=data.sort
 const av=a[k],bv=b[k]
 if(av==null||bv==null)return Number(av==null)-Number(bv==null)
 return data.dir*(typeof av==='string'?av.localeCompare(bv):av-bv)
}
window.searchPrefs={data,contributions,compare,mount,notice,id,save,scope:id==='main'?'':'person.'+id+'.'}
})()

