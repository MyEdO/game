import re,sys,collections
S=collections.defaultdict(collections.Counter)
import glob
sk=re.compile(r'Queue|Flaire|Museau|Ronge|Croc|Patte-V|Dos-P|Oreille|Mange|Pue-la|Grise|Sans-Q|Vole|Coup|Fêlé|Boiteux|Croûte|Dents|Fouine|Galeux|Gros|Quatre|Tique|Griffe|Moustache|Œil|Oeil|Pelé|Fendu')
for f in sys.argv[1:]:
    for l in open(f):
        l=re.sub(r'^R\d+ ','',l.strip())
        w='ESH' if sk.search(l.split(' touche ')[0].split(' manque ')[0].split(' charge')[0].split(' : ')[0].split(' — ')[0].split(' subit ')[0].split(' rate ')[0].split(' reçoit ')[0].split(' court ')[0]) else 'ADV'
        m=re.search(r' touche .*: (\d+) dégâts − (\d+).*= (\d+)',l)
        if m: S[w]['touche']+=1; S[w]['deg']+=int(m[1]); S[w]['red']+=int(m[2]); S[w]['bless']+=int(m[3]); S[w]['crit']+='CRITIQUE' in l
        for k in (' manque ',' rate son attaque',' charge ','court :','Encourager','Défensive','subit Peur','État Brisé','Inconscient','recharge','échoue à incanter',' lance ','Viser','dégaine','Transmettre','prend la fuite'):
            if k in l: S[w][k.strip()]+=1
for w in S: print(w,dict(S[w])); c=S[w]; print('  degmoy',round(c['deg']/c['touche'],1),'red',round(c['red']/c['touche'],1),'net',round(c['bless']/c['touche'],1))
