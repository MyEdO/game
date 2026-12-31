import json,collections,sys
rows=[json.loads(l) for l in open(sys.argv[1]) if l[0]=='{']
F=('bande-de-mordheim','repurgateurs','clan-eshin','culte-des-possedes','mercenaires-de-marienburg','morts-vivants','soeurs-de-sigmar','peaux-vertes')
def b(r): return {x['f']:x for x in r['ph'] if x['f'] in F and x['h']}
last=None;tot=collections.Counter();vus=set()
for r in rows:
  if r['s']!=0 and r['s'] in vus: continue
  vus.add(r['s'])
  o=b(r); c=collections.Counter(x['genre'] for x in r.get('f',[]))
  eng=sum(len(x.get('engages',[])) for x in r.get('f',[]) if x['genre']=='issue')
  tot['b']+=c['issue'];tot['m']+=c['mort'];tot['e']+=eng
  print('s%2d %3ds bat %d eng %2d morts %d |'%(r['s'],r.get('ms',0)//1000,c['issue'],eng,c['mort']),' '.join(f"{k[:5]}:{len(v['h'])}h/{v['or']}co/{v['eclats']}e/{''.join(sorted(str(h.get('n') or '-') for h in v['h']))}{'M%d'%len(v['montures']) if v.get('montures') else ''}" for k,v in o.items()))
print(dict(tot),'morts par bataille %.2f, part des engagés %.1f%%'%(tot['m']/max(1,tot['b']),100*tot['m']/max(1,tot['e'])))
causes=collections.Counter(x.get('cause') for r in rows for x in r.get('f',[]) if x['genre']=='mort'); print(causes)
