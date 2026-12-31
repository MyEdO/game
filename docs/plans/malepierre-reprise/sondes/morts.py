import json,collections,sys
rows=[json.loads(l) for l in open(sys.argv[1]) if l[0]=='{']
F=('bande-de-mordheim','repurgateurs','clan-eshin','culte-des-possedes','mercenaires-de-marienburg','morts-vivants','soeurs-de-sigmar','peaux-vertes')
de={}
for r in rows:
  for b in r['ph']:
    for h in b['h']: de[h['id']]=(b['f'],h['k'] if isinstance(h['k'],str) else h['k']['id'])
e=collections.Counter();m=collections.Counter();par=0;hd=collections.Counter()
for r in rows[1:]:
  for f in r.get('f',[]):
    if f['genre']=='issue':
      if not e: print(json.dumps(f,ensure_ascii=False)[:700])
      par+=1
      for x in f.get('engages',[]):
        i=x if isinstance(x,str) else x.get('id') or (x.get('heros') or {}).get('id'); e[de.get(i,('?',))[0]]+=1
    if f['genre']=='mort': m[de.get(f['heros']['id'],('?',))[0]]+=1
print('batailles',par); 
for k in F: print(k,'engagés',e[k],'morts',m[k])
E1=sum(e[k] for k in F); M=sum(m[k] for k in F); print('BANDES',M,'/',E1,'%.1f%%'%(100*M/max(1,E1)),'menaces',sum(v for k,v in m.items() if k not in F),'/',sum(v for k,v in e.items() if k not in F))
