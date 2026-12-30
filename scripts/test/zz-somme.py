import json,glob,collections
R={k:collections.Counter() for k in 'STA'}
for f in glob.glob('/tmp/zz-profil-*.jsonl'):
    for l in open(f):
        d=json.loads(l)
        for k in 'STA': R[k].update(d[k])
print('total', sum(R['S'].values())/6e7,'min')
for k,n in (('S',150),('T',900),('A',1500)):
    for a,v in R[k].most_common(n): print('PROF',k,round(v/1e6,1),a)
