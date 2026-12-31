import json,collections,sys
W=collections.Counter();N=collections.Counter()
for f in sys.argv[1:]:
  for l in open(f):
    if l[0]!='{': continue
    d=json.loads(l)
    if 'err' in d: print(d); continue
    N[d['a']]+=1;N[d['b']]+=1
    v={'victoire':d['a'],'defaite':d['b'],'fuite':d['b']}.get(d['issue'],'?'); W[v]+=1
for k in N: print(k.ljust(28),W[k],'/',N[k])
print({k:v for k,v in W.items() if k not in N})
