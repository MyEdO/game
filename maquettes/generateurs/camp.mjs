import fs from 'node:fs'
const S=process.argv[2], f=S+'/maq/dist/paquets.json', d=JSON.parse(fs.readFileSync(f)), str=JSON.stringify(d)
const W=28,H=22; let g=7; const al=()=>(g=(g*1103515245+12345)%2147483648)/2147483648
const tiles=[]; for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=Math.hypot((x-14)*.8,(y-11)); const ch=Math.abs(y-11-(x>14?0:(14-x)*.1))<1.3||(Math.abs(x-14)<1.2&&y<12)
 tiles.push(ch?(al()<.6?'sol':'boue'):c<5?(al()<.7?'sol':'boue'):al()<.12?'boue':al()<.3?'cendre':'herbe-morte')}
const P=[]; const p=(id,x,y,o={})=>P.push({id:`${id}-${P.length}`,kind:'prop',decor:{id},pos:{x,y},...o})
for(let x=3;x<26;x++) if(x!==13&&x!==14&&x!==15) p('palissade',x,2)
for(let y=3;y<19;y++) if(y<10||y>12) p('palissade',2,y)
p('banniere-au-laurier',12,3);p('etendard',16,3)
p('tente',5,4);p('tente',8,4);p('tente',18,4);p('tente',21,4);p('tente',4,7);p('tente',4,14);p('tente',5,17);p('tente',23,7)
p('grande-tente-de-marche',9,7);p('etendard',8,9)
p('feu-camp',14,11);p('banc',13,13);p('banc',15,13);p('tronc-couche',12,9);p('marmite',16,10)
p('foyer-de-forge',19,8);p('enclume',18,10);p('rack-armes',21,9);p('bac-de-trempe',20,10);p('tas-de-charbon',22,8)
p('grande-tablee',8,15);p('fut-en-perce',6,15);p('tonneaux-pile',6,12);p('atre-a-broche',11,16)
p('etal-de-curiosites',19,14);p('eventaire-de-curiosites',19,14);p('cage',21,14);p('caisse',18,16);p('coffre',20,16);p('eclats-de-malepierre',22,16)
p('charrette',12,5);p('cargaison-bachee',16,18);p('charrette-chargee',11,19);p('appentis-a-chevaux',23,11);p('tas-foin',25,14)
p('gibet-a-cage',10,3);p('arbre-mort',1,5);p('arbre-mort',26,3);p('arbre-mort',25,18);p('arbre-mort',2,20);p('souche',16,20);p('corbeaux',9,2)
for(const [x,y] of [[12,8],[16,8],[10,13],[17,13],[13,4]])p('torche-plantee',x,y)
p('tas-de-bois',12,14);p('linge-tendu',6,9);p('sacs-de-grain',7,18);p('tonneau',17,5);p('detritus',15,16);p('puits',17,17)
const connus=new Set(JSON.parse(fs.readFileSync('/home/user/game/.wt-fusion/src/data/props.json')).map(x=>x.id))
const go=o=>{if(Array.isArray(o))o.forEach(go);else if(o&&typeof o==='object'){if(o.id==='bourg'&&o.layers){o.dimensions={w:W,h:H};o.ambientLight='couvert';o.layers=[{z:0,tiles}];o.entities=P.filter(e=>connus.has(e.decor.id));o.triggers=[];o.encounters=[];o.entryPoints={};console.log('ok',P.filter(e=>!connus.has(e.decor.id)).map(e=>e.decor.id))}else Object.values(o).forEach(go)}}
go(d); fs.writeFileSync(f,JSON.stringify(d))
