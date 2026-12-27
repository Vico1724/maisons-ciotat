"""Recherche quotidienne sur des pages publiques. Lecture seule et débit limité."""
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin,urlsplit
from urllib.robotparser import RobotFileParser
from datetime import datetime,date,timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from bs4 import BeautifulSoup
import re, json, time, subprocess, hashlib, unicodedata, collections
towns={'La Ciotat':'13600','Ceyreste':'13600','Saint-Cyr-sur-Mer':'83270','Roquefort-la-Bédoule':'13830','Cassis':'13260'}
sources={'Orpi':'orpi','iad':'iadfrance','LeSiteImmo':'lesiteimmo','Terrain Construction':'terrain-construction','SeLoger':'seloger','Century 21':'century21'}
now=datetime.now(ZoneInfo('Europe/Paris'))
today=now.date().isoformat()
agent='MaisonsCiotat/1.0'
def slug(t):return re.sub('[^a-z0-9]+','-',unicodedata.normalize('NFKD',t.lower()).encode('ascii','ignore').decode()).strip('-')
def get(url):
    assert url.startswith('https://')
    r=subprocess.run(['curl','-s','-A',agent,'--max-time','17','--max-filesize','7000000','-w','%{http_code}',url],capture_output=True)
    if r.stdout[-3:] in [b'403',b'429']:raise PermissionError
    return r.stdout[:-3].decode('utf8','replace') if r.stdout[-3:]==b'200' and not r.returncode else ''
def pages(src):
    for city,cp in towns.items():
        name=slug(city)
        if src=='Orpi':yield f'/annonces-immobilieres-{name}/vente-maison/'
        if src=='Century 21':yield '/annonces/achat-maison/v-'+name.replace('-','+')+'/'
        if src=='Terrain Construction':yield '/terrain-a-vendre/'+('var-83/' if cp[0]=='8' else 'bouches-du-rhone-13/')+name.replace('saint-','st-')+'-'+cp
        if src=='LeSiteImmo':yield f'/acheter/maison/{name}-{cp}'
        if src=='iad':yield f'/annonces/{name}-{cp}/vente/maison'
        if src=='SeLoger':yield f'/immobilier/achat/immo-{name}-{cp[:2]}/bien-maison/'
def one(p,t):
    m=re.search(p,t,re.I)
    return m[1] if m else ''
def n(v):return round(float((v or '0').replace(' ','').replace(',','.')),1)
def clean(x):return ' '.join(x.get_text(' ',strip=True).split()) if x else ''
def parse(a,src,base):
    t=clean(a)
    if re.search(r'viager|enchère|mobil.?home|habitation légère|loisirs?|nue.propriété|non.constructible|inconstructible|vente interactive|bail réel|usufruit|sous (?:offre|compromis)|vendu loué|déjà vendu|sous promesse|vente à terme|quote.part indivise|droit au bail|parts de sci|résidence de tourisme|sous mandat de recherche',t,re.I):return
    orpi=src=='Orpi'
    ter=src=='Terrain Construction'
    c21=src=='Century 21'
    tag=a.select_one({'Orpi':'a[href*="/annonce-vente-maison-"]','Century 21':'a[href*="/trouver_logement/detail/"]','iad':'a[href*="/annonce/"]','LeSiteImmo':'a[href^="/acheter/maison"]','Terrain Construction':'a[href^="/terrain-a-vendre/"]','SeLoger':'a[href*="/annonce/achat/"]'}[src])
    if not tag:return
    url=urljoin(base,tag['href'].split('?')[0])
    if not url.startswith(base+'/'):return
    if orpi:
        loc=clean(a.select_one('.c-estate-thumb__infos__location')).split(' - ')[0].split(' (')[0]
        city=next((x for x in towns if slug(x)==slug(loc)),None)
    elif src=='iad':city=next((x for x,cp in towns.items() if '-'+slug(x)+'-' in url and cp in t),None)
    elif c21:city=next((x for x in towns if slug(clean(a.h3)).startswith(slug(x)+'-')),None)
    else:city=next((x for x,cp in towns.items() if '/'+(slug(x).replace('saint-','st-') if ter else slug(x))+'-' in url and (cp in url or cp in t)),None)
    if not city:return
    label=clean(a.h3) if c21 else clean(tag) if orpi else t
    raw=clean(a.select_one('.c-estate-thumb__price span.h4')) if orpi else label
    if not orpi:raw=next((' '.join(x.split()) for x in (a.h3 if c21 else a).stripped_strings if '€' in x and not re.search(r'/ *m',x)),raw)
    price=n(one(r'\b(\d{1,3}(?: \d{3})+|\d{5,}) *€',raw))
    if price<50000:return
    kind='house'
    area=n(one(r'\b(\d{1,3}(?:[.,]\d+)?) *m(?:²| *2)\b',label))
    rooms=int(one(r'\b(\d{1,2}) pièces?',label) or 0)
    land=n(one(r'\b(\d{1,2} \d{3}|\d{2,4}) *m² de terrain',t) or one(r'(?:terrain|parcelle)(?: plat| privatif| environ| de| d.environ| :)* *(\d{1,2} \d{3}|\d{2,4}) *m²',t))
    if ter:
        if 'terrain seul' in t.lower():
            if not re.search('constructible|[àa] bâtir|permis|construction|libre constructeur|emprise|constructeur',t,re.I):return
            kind='land'
        elif 'programme terrain' in t.lower():kind='project'
        else:return
        land=n(one(r'(\d{1,2} \d{3}|\d{2,4}) m² (?:terrain seul|programme)',t))
        if not land:return
        area=0 if kind=='land' else n(one(r'(?:maison|habitable|villa)(?: de| :| individuelle| de plain.pied)* (\d{2,3}) m²',t))
        if kind=='land':rooms=0
    elif re.search(r'\b(?:projet de construction|à construire|terrain \+ maison)\b',t,re.I):kind='project'
    elif re.search(r'\b(?:maison neuve|villa neuve|vefa|programme neuf|immobilier neuf|neuf à vendre)\b',t,re.I):kind='new'
    if kind in ['house','new'] and not 16<=area<=400:return
    if src=='SeLoger' and not re.search('maison|villa|bastide',t[:100],re.I):return
    img=a.select_one('img[data-src],img[src]')
    photo=urljoin(base,(img.get('data-src') or img.get('src') or '')) if img else ''
    if ter:photo=photo[photo.rfind('https://'):]
    if src=='iad':photo=photo.replace('width=300','width=600')
    if not photo.startswith('https://') or photo==base or 'logo' in photo.lower() or '/_ipx/' in photo:photo=''
    tags=[]
    for title,p in [('Jardin',r'jardin'),('Terrasse','terrasse'),('Stationnement','parking|garage|stationnement'),('Plain-pied','plain.pied'),('Piscine','piscine'),('À rénover','à rénover|travaux à prévoir|à restaurer'),('Copropriété','en copropriété|bien en copropri'),('Libre constructeur','libre constructeur'),('Vue mer','vue mer|vue sur (?:la )?mer'),('Exposition sud','plein sud|expos[ée]+ sud')]:
        if re.search(r'\b('+p+r')\b',t,re.I) and not re.search(r'(?:sans|pas de|aucun|hors|possibilité de) [^.,]{0,20}('+p+')',t,re.I):tags.append(title)
    return dict(id=hashlib.sha256(url.encode()).hexdigest()[:14],city=city,price=int(price),area=area,land=land,rooms=rooms,kind=kind,tags=tags,src=src,url=url,photo=photo)
def album(row,soup,detail=False):
    first=row.get('photo') or ''
    if not first:return
    seen={urlsplit(first).path.split('/')[-1]}
    urls=[first]
    for img in soup.select('img'):
        u=urljoin(row['url'],img.get('data-src') or img.get('src') or '')
        if not u.startswith('https://'):continue
        if row['src']=='Orpi' and '--' in first and u.startswith(first.split('--')[0]+'--'):pass
        elif row['src']=='LeSiteImmo' and u.startswith('https://www.lesiteimmo.com/api/listing-image/'+row['url'].rstrip('/').split('/')[-1]+'/'):
            u=u.split('?')[0]+'?w=768&h=576&q=70'
        elif row['src']=='LeSiteImmo' and detail and u.startswith('https://media.studio-net.fr/biens/'+row['url'].rstrip('/').split('/')[-1]+'/'):
            u=u.split('?')[0]+'?w=704&h=458&q=80'
        elif row['src']=='iad' and u.startswith(('https://images.iadfrance.fr/photos/realestate/','https://images.iadfrance.fr/property/broadcast/')):
            if detail and not ('product-' in first and u.startswith(first.rsplit('-',1)[0]+'-')):continue
            u=re.sub('width=[0-9]+','width=800',u)
        else:continue
        key=urlsplit(u).path.split('/')[-1]
        if key not in seen:
            urls.append(u);seen.add(key)
            if len(urls)>=18:break
    if len(urls)>len(row.get('photos',[])):row['photos']=urls
past={}
def scan(src):
    base='https://www.'+sources[src]+('.com' if src in ['Orpi','LeSiteImmo','SeLoger','Terrain Construction'] else '.fr')
    good=0
    out=[]
    try:
        raw=get(base+'/robots.txt')
        if 'user-agent:' not in raw.lower():raise PermissionError
        rp=RobotFileParser()
        rp.parse(raw.splitlines())
        for path in pages(src):
            if not rp.can_fetch(agent,base+path):continue
            time.sleep(max(1,rp.crawl_delay(agent) or 0))
            soup=BeautifulSoup(get(base+path),'html.parser')
            cards=soup.select({'Orpi':'article.c-estate-thumb','Century 21':'.c-the-property-thumbnail-with-content','SeLoger':'[data-testid^="classified-card-mfe-"]'}.get(src,'article'))
            if cards:good+=1
            for card in cards:
                row=parse(card,src,base)
                if row and not any(v['id']==row['id'] for v in out):
                    prev=past.get(row['id'],{})
                    if row['photo'] and row['photo']==prev.get('photo'):row['photos']=prev.get('photos',[])
                    album(row,card)
                    if src=='iad':
                        if not rp.can_fetch(agent,row['url']):continue
                        time.sleep(max(1,rp.crawl_delay(agent) or 0))
                        detail=BeautifulSoup(get(row['url']),'html.parser')
                        album(row,detail,True)
                        desc=clean(detail.select_one('main') or detail)[:3800]
                        if len(desc)<250 or re.search('viager|mobil.?home|habitation légère|loisir|vendu loué|mise à prix|vente interactive|enchère|parts de|nue.propriété|usufruit|sous compromis|camping|vente à terme|bouquet',desc,re.I):continue
                        for term in ['Jardin','Terrasse','Piscine','Garage','À rénover']:
                            if term.lower() in desc.lower() and term not in row['tags']:row['tags'].append(term)
                    out.append(row)
        if src in ('Orpi','LeSiteImmo'):
            missing=[v for v in out if v.get('photo') and len(v.get('photos',[]))<2]
            for row in sorted(missing,key=lambda v:(past.get(v['id'],{}).get('attempt',''),v['price']))[:22]:
                if not rp.can_fetch(agent,row['url']):continue
                time.sleep(max(1,rp.crawl_delay(agent) or 0))
                row['attempt']=now.isoformat(timespec='minutes')
                album(row,BeautifulSoup(get(row['url']),'html.parser'),True)
    except PermissionError:pass
    except Exception as e:print(src,type(e).__name__)
    print(src,good,len(out),flush=True)
    return src,good,out
def main():
    global past
    target=Path('site/data.json')
    old=json.loads(target.read_text()) if target.exists() else {}
    past={r['id']:r for r in old.get('items',[])}
    fresh={}
    status={}
    with ThreadPoolExecutor(6) as pool:
        for src,good,rows in pool.map(scan,sources):
            status[src]=good
            for row in rows:
                key=row['id']
                prev=past.get(key,{})
                if 'attempt' in prev:row.setdefault('attempt',prev['attempt'])
                history=prev.get('history',[])
                if not history or history[-1][1]!=row['price']:history.append([today,row['price']])
                row.update(first=prev.get('first',today),seen=today,history=history[-30:])
                fresh[key]=row
    if not fresh:raise RuntimeError('Aucune source exploitable, publication précédente maintenue')
    for key,r in past.items():
        if key not in fresh and (now.date()-date.fromisoformat(r['seen'])).days<=(3 if not status.get(r['src']) else 1):fresh[key]=r
    data=dict(time=now.isoformat(timespec='minutes'),start=old.get('start',today),status=status,items=list(fresh.values()))
    edits={'7050a84a5ff7c1':(128,['Copropriété','Surface à vérifier']),'81094d8afa90df':(0,['5 lots']),'6fc4408bec982c':(0,['5 lots']),'24f516fdf16d67':(25,['201 lots','Surface Carrez']),'12bb540d101ee2':(42,['30 lots','Surface Carrez']),'c1c8423d01a2b7':(0,['99 lots']),'79f055a0ba59a0':(0,['Rafraîchissement','Plain-pied']),'a9d9f7d1cab47a':(0,['3 lots']),'23a5addfcb5ebb':(0,['35 lots']),'356ef31acc6167':(0,['40 lots']),'11dad48c43433a':(0,['À rénover']),'95a1a446d51d09':(0,['À rénover'])}
    for r in data['items']:
        if r['id'] in edits:
            a,t=edits[r['id']]
            if a:r['area']=a
            r['tags']=list(dict.fromkeys(t+r['tags']))
    assert all(0<r['price'] and r['city'] in towns for r in data['items'])
    target.write_text(json.dumps(data,ensure_ascii=False,indent=1))
if __name__=='__main__':main()
