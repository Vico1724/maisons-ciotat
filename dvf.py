"""Public DVF, sold houses only. No owner information or individual address."""
import csv,json,gzip,io,re,requests,collections
from pathlib import Path
C={'13028':'La Ciotat','13023':'Ceyreste','83112':'Saint-Cyr-sur-Mer','13022':'Cassis','13085':'Roquefort-la-Bédoule'}
URL='https://www.data.gouv.fr/api/1/datasets/demandes-de-valeurs-foncieres-geolocalisees/'
def refresh():
    res=requests.get(URL,timeout=35)
    res.raise_for_status()
    urls=sorted([x['url'] for x in res.json()['resources'] if re.search(r'/full-20\d\d(-s[12])?\.csv.gz$',x['url']) and x['url'].startswith('https://static.data.gouv.fr/')],key=lambda u:u.split('/full-')[-1])[-3:]
    assert len(urls)==3
    target=Path('site/dvf.json')
    if target.exists() and json.loads(target.read_text())['urls']==urls:return
    rows=[]
    for url in urls:
        groups=collections.defaultdict(list)
        local=Path('../full'+url.split('full-20')[1][:2])
        if local.exists():raw=local.open('rb')
        else:
            r=requests.get(url,timeout=120,stream=True)
            r.raise_for_status()
            raw=r.raw
        with gzip.GzipFile(fileobj=raw) as stream:
            head=next(stream).decode('utf-8-sig').strip().split(',')
            for t in csv.DictReader((l.decode() for l in stream if b',130' in l or b',83112,' in l),fieldnames=head):
                if t['code_commune'] in C:groups[t['id_mutation']].append(t)
        for group in groups.values():
            if any(t['nature_mutation']!='Vente' or t['type_local'] not in ['Maison','Dépendance',''] for t in group):continue
            homes=[t for t in group if t['type_local']=='Maison']
            if len(homes)!=1 or len({t['valeur_fonciere'] for t in group})!=1:continue
            t=homes[0]
            try:
                p=round(float(t['valeur_fonciere']))
                s=int(t['surface_reelle_bati'])
                if not(20<=s<=220 and 1800<=p/s<=13500):continue
                rows.append([C[t['code_commune']],t['date_mutation'],p,s,int(t['nombre_pieces_principales'] or 0),round(float(t['latitude']),4),round(float(t['longitude']),4)])
            except (TypeError,ValueError):continue
        print(url.split('/')[-1],len(rows),flush=True)
    assert len(rows)>150
    target.write_text(json.dumps(dict(urls=urls,sales=sorted(rows,key=lambda a:a[1],reverse=True)),ensure_ascii=False))
if __name__=='__main__':refresh()
