import fs from 'node:fs'
const S=process.argv[2], D=S+'/maq/dist/', F=JSON.parse(fs.readFileSync(S+'/mal/figs.json'))
const esc=s=>s
const plat=(n,)=>fs.readFileSync(`${S}/maq/${n}.svg`,'utf8')
const T=t=>`<kbd class="gs-touche">${t}</kbd>`
const outil=([t,n])=>`<button class="gs-outil">${T(t)}${n}</button>`
const fig=(f,i)=>F[f][i]
const tete=(f,i,k='-17 -86 34 34')=>`<svg viewBox="${k}">${fig(f,i)}</svg>`
// un lieu : vue = [x,y,largeur] dans le repère du plateau
function page({nom,svg,C,vue,pions,sorties=[],chrome,parle}){
 const [vx,vy,vw]=vue, k=1920/vw, P=(x,y)=>[(( (x-y)*32+C[0])-vx)*k, (((x+y)*16+C[1])-vy)*k]
 const m=/viewBox="([^"]+)"/.exec(svg)[1].split(' ').map(Number)
 const s=svg.replace(/<svg[^>]*>/,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${m.join(' ')}" style="position:absolute;left:${(m[0]-vx)*k}px;top:${(m[1]-vy)*k}px;width:${m[2]*k}px;height:${m[3]*k}px">`)
 const tri=[...pions].sort((a,b)=>a.x+a.y-b.x-b.y)
 return `<!doctype html><meta charset=utf-8><link rel=stylesheet href=jetons.css><link rel=stylesheet href=grandeScene.css><link rel=stylesheet href=malepierre.css><body><main class="grande-scene${parle?' parle':''}"><div class="gs-champ" style="cursor:default">${s}
 ${tri.map(p=>{const [X,Y]=P(p.x,p.y),h=.56*150*k,w=h*100/150;return `<div class="pion camp-${p.camp??'autre'}${p.cle?' cle':''}" style="position:absolute;left:${X-w/2}px;top:${Y-h*130/150}px;width:${w}px;height:${h}px"><svg viewBox="-50 -130 100 150" style="width:100%;height:100%;overflow:visible">${p.miroir?`<g transform="scale(-1 1)">${fig(...p.f)}</g>`:fig(...p.f)}</svg></div>`}).join('')}
 ${tri.filter(p=>p.nom).map(p=>{const [X,Y]=P(p.x,p.y);return `<div class="gs-nom${p.cle?' cle':''}" style="left:${X}px;top:${Y-(p.haut??50)*k}px">${p.cle?'<i class="gs-marque"></i>':''}<b>${p.nom}</b><small>${p.sous??''}</small></div>`}).join('')}</div>
 <div class="gs-lumiere"></div><div class="gs-ombre"></div>
 ${parle?'':`<div class="gs-sorties">${sorties.map(o=>`<button class="gs-sortie${o.porte?' porte':''}" style="left:${o.x}px;top:${o.y}px"><i style="transform:rotate(${o.a??0}deg)"></i>${o.n} <small>${o.d??''}</small></button>`).join('')}</div>`}
 <div class="gs-chrome${parle?' parle':''}">${chrome}</div></main>`}
const fil=(a,b,t,g)=>`<div class="gs-fil"><div class="gs-ambition">${a}</div><div class="gs-but">${b}</div><p class="gs-pourquoi">${t}</p>${g?`<button class="gs-aller">${T(g[0])}<span>${g[1]}</span>${(g[2]??[]).map(x=>`<em>${x}</em>`).join('')}</button>`:''}</div>`
const OUTILS=[['C','La cité'],['J','Journal'],['B','La bande'],['Échap','Menu']]
const equipe=l=>`<div class="gs-equipe">${l.map(([f,i,n,v,kk])=>`<button class="gs-membre"><span class="gs-rond">${tete(f,i,kk)}</span><span class="gs-vie"><i class="${v<50?'bas':''}" style="width:${v}%"></i></span>${n}</button>`).join('')}</div>`
const lieu=(n,q,p)=>`<div class="gs-lieu"><h1>${n}</h1><p>${q}</p><div class="gs-outils">${p.map(outil).join('')}</div></div>`
const M='bande-de-mordheim'
const BANDE=[[M,2,'Franz-Erich',100],[M,0,'Eberhard',100],[M,3,'Weigand',72],[M,4,'Rolf',100,'-12 -58 24 24'],[M,6,'Gonoth',38,'-14 -58 28 28']]
const camp=fs.readFileSync(S+'/maq/camp.svg','utf8'), Cc=[704,172]
const gens=[
 {f:[M,2],x:12.6,y:11.4,camp:'heros'},{f:[M,0],x:11.6,y:12.4,camp:'heros'},{f:[M,3],x:13.2,y:12.9,camp:'heros'},{f:[M,4],x:15.4,y:12.2,camp:'heros'},{f:[M,6],x:14.9,y:10,camp:'heros'},
 {f:['soeurs-de-sigmar',0],x:11.3,y:9,nom:'Hedda la Borgne',sous:'Recruteuse',cle:true},
 {f:['mercenaires-de-marienburg',3],x:17.6,y:9.2,nom:'Maître Kolb',sous:'Forgeron'},
 {f:['mercenaires-de-marienburg',4],x:18,y:14.6,nom:'Otto Silberlicht',sous:'Acheteur de malepierre',miroir:true},
 {f:['soeurs-de-sigmar',6],x:8.6,y:14.4,nom:'Sœur Adelheid',sous:'Guérisseuse'},
 {f:['mercenaires-de-marienburg',0],x:15.2,y:4.4,nom:'Le guet d’Essen',sous:'Garde'},
]
const css=`
.grande-scene{--gs-nuit:#0e0a14;--gs-fond:15,10,21;--gs-os:#f4ead5;--gs-os-2:#b9b0bd;--gs-voile:#c9973c;--gs-toile:#e8d9b4;--gs-or:#e5b657;--gs-perte:#ff9d8a}
.gs-champ .pion.camp-heros .socle{stroke:#e8d9b4;stroke-width:3}.gs-champ .pion.camp-ennemi .socle{stroke:#d2483a;stroke-width:3}.gs-champ .pion .halo{fill:#0006}.gs-champ .pion.cle .halo{fill:#e5b65788}
.gs-chrome .gs-aller,.gs-reponses .gs-reponse.choisie{background:linear-gradient(#e2b659,#b98630);color:#1b1208}
.gs-chrome .gs-aller em,.gs-reponse.choisie :is(small,em){color:#4a3108!important}.gs-aller .gs-touche,.gs-reponse.choisie .gs-touche{border-color:#1b120888}
.gs-reponses:not(:hover)>.gs-reponse:not(.choisie):first-child{background:none!important}.gs-reponses .gs-reponse:not(.choisie) :is(small){color:var(--gs-os-2)!important}.gs-reponses .gs-reponse:not(.choisie) em{color:var(--gs-or)!important}
.gs-rayure{background:none!important;height:26px!important;top:-13px!important}.gs-rayure svg{width:100%;height:100%;overflow:visible;display:block}
.gs-conversation{overflow:visible!important}.gs-lumiere{background:linear-gradient(#5a4a8a55,#2a203a33)}
.gs-marque{background:#c9973c;border-color:#fff3d0}
.gs-rond{background:#3a2f45!important}.gs-visage :is(.halo,.socle),.gs-rond :is(.halo,.socle){display:none}.plan{position:absolute;inset:0;background:url(plan.png) center/cover}.fiche{position:absolute;right:44px;top:230px;width:520px;padding:26px 30px 24px;background:rgba(15,10,21,.98);pointer-events:auto}.fiche h2{font-size:42px!important}.fiche p{margin-top:8px!important}.fiche .q{color:var(--gs-os-2);font:21px 'Alegreya Sans'}.fiche .gs-reponse{width:calc(100% + 60px)!important;margin:0 -30px}.fiche .suite{margin-top:18px}
`
fs.writeFileSync(D+'malepierre.css',css)
const veine=`<svg viewBox="0 0 1470 26" preserveAspectRatio="none"><path d="M0 13H1470" stroke="#3b2f45" stroke-width="3"/><path d="M0 13L70 9 120 16 210 11 300 17 380 8 455 15 560 11 640 18 760 9 840 15 930 11 1010 16 1120 8 1210 15 1300 11 1390 16 1470 12" fill="none" stroke="#2f7d34" stroke-width="7" opacity=".55"/><path d="M0 13L70 9 120 16 210 11 300 17 380 8 455 15 560 11 640 18 760 9 840 15 930 11 1010 16 1120 8 1210 15 1300 11 1390 16 1470 12" fill="none" stroke="#7dff6a" stroke-width="2.4"/></svg>`
fs.writeFileSync(D+'m1.html',page({svg:camp,C:Cc,vue:[330,300,1010],pions:gens,
 sorties:[{n:'Porte Sud',d:'dans la cité · 1 j',x:1245,y:96,a:-90},{n:'L’auberge',d:'Entrer',porte:1,x:262,y:640,a:90},{n:'La forge',d:'Entrer',porte:1,x:1428,y:560,a:90}],
 chrome:fil('Faire fortune dans les ruines','Lever une bande qui tienne une rue','Cinq lames, c’est peu pour passer la Porte Sud. Hedda connaît tous les bras à louer du camp.',['A','Parler à Hedda'])
 +`<nav class="gs-outils">${OUTILS.map(outil).join('')}</nav>`+equipe(BANDE)+lieu('Essen','6 Pflugzeit 2512 · semaine 1 · 101 CO 4/3',[['O','Donner les ordres de la semaine']])}))
const rep=(n,t,s,m,c)=>`<button class="gs-reponse${c?' choisie':''}">${T(n)}<span>${t}</span><span class="gs-marques">${m?`<em>${m}</em>`:''}</span>${s?`<small>${s}</small>`:''}</button>`
fs.writeFileSync(D+'m2.html',page({svg:camp,C:Cc,vue:[330,240,1010],pions:gens,parle:true,
 chrome:fil('Faire fortune dans les ruines','Lever une bande qui tienne une rue','Hedda connaît tous les bras à louer du camp.')
 +`<section class="gs-conversation"><div class="gs-visage"><svg viewBox="-31 -86 62 71">${fig('soeurs-de-sigmar',0)}</svg></div><div class="gs-dit"><i class="gs-rayure">${veine}</i><h2>Hedda la Borgne</h2><div class="gs-replique"><p>« Cinq ? Pour la Porte Sud ? Les rats du clan Eshin vous compteront avant que vous ayez franchi l’arche. Il me reste du monde. Du bon, et du moins cher. »</p><p class="gs-vu">Elle retourne son ardoise : une dizaine de noms, quatre rayés d’hier.</p></div></div>
 <div class="gs-reponses">${rep(1,'« Montrez-moi qui est à prendre. »','Les recrues se présentent, une à une','',1)}${rep(2,'« Un soldat, tout de suite. Le premier qui tient debout. »','Il rejoint la bande, et se paie chaque semaine','10/–')}${rep(3,'« Que dit-on de la Porte Sud, cette semaine ? »','Ce qu’elle en sait, si elle vous a à la bonne','Ragot 34 %')}${rep(4,'« Une autre fois. »','','')}</div></section>`}))
const marche=plat('malepierre--quartier-marche'), Cm=[23*32-32+0,172]
const E='clan-eshin'
fs.writeFileSync(D+'m3.html',page({svg:marche,C:JSON.parse(process.argv[3]??'[704,150]'),vue:[380,370,1010],pions:[
 {f:[M,2],x:19,y:15,camp:'heros'},{f:[M,0],x:17.9,y:15.6,camp:'heros'},{f:[M,3],x:19.9,y:16,camp:'heros'},{f:[M,4],x:18.7,y:16.8,camp:'heros'},{f:[M,6],x:20.8,y:15.2,camp:'heros'},
 {f:[E,0],x:17.4,y:8.6,camp:'ennemi'},{f:[E,3],x:18.6,y:9.4,camp:'ennemi'},{f:[E,4],x:16.8,y:9.8,camp:'ennemi',miroir:true},{f:[E,1],x:19.4,y:8.2,camp:'ennemi',nom:'Clan Eshin',sous:'Quatre rats, ils fouillent'},
 ],
 sorties:[{n:'Quartier des Marchands',d:'à vous',x:60,y:560,a:180},{n:'La Fosse',d:'personne n’en revient',x:1500,y:760,a:0},{n:'Hôtel de ville',d:'Répurgateurs',x:1330,y:120,a:-60}],
 chrome:fil('Faire fortune dans les ruines','Prendre la Place du Marché','Le filon affleure au bord de la fosse. Le Clan Eshin est arrivé avant vous, et ne vous a pas encore sentis.',['A','Fouiller le filon',['à portée de rat']])
 +`<nav class="gs-outils">${OUTILS.map(outil).join('')}</nav><div class="gs-nouvelles"><p style="animation:none">Rolf a trouvé trois éclats de malepierre sous un étal.</p></div>`+equipe(BANDE)+lieu('Place du Marché','27 Pflugzeit 2512 · semaine 4 · 7 éclats',[['E','Tendre une embuscade'],['F','Attaquer']])}))

fs.copyFileSync(S+'/mal/plan.png',D+'plan.png')
fs.writeFileSync(D+'m4.html',`<!doctype html><meta charset=utf-8><link rel=stylesheet href=jetons.css><link rel=stylesheet href=grandeScene.css><link rel=stylesheet href=malepierre.css><body><main class="grande-scene"><div class="plan"></div><div class="gs-ombre"></div><div class="gs-chrome">`
 +fil('Faire fortune dans les ruines','Prendre un premier quartier','La Porte Sud n’a plus de maître. Qui la tient tient la route d’Essen.')
 +`<nav class="gs-outils">${[['C','Revenir à la rue'],['J','Journal'],['B','La bande'],['Échap','Menu']].map(outil).join('')}</nav>`
 +`<section class="fiche"><i class="gs-rayure">${veine}</i><h2>Amphithéâtre</h2><p class="q">Tenu par personne · à 1 jour de la Porte Sud</p><p>Trois bandes se le disputent cette semaine : le Clan Eshin, les Sœurs de Sigmar, et quelque chose à quatre pattes.</p><div class="suite gs-reponses" style="padding:0;background:none">${rep(1,'Y marcher','Bataille probable : 18 adversaires en vue','1 j',1)}${rep(2,'Tendre une embuscade sur la route','Vous choisissez le terrain, pas l’heure','')}${rep(3,'Tenir la Porte Sud','La bande se repose et fouille la place','')}</div></section>`
 +equipe(BANDE)+lieu('Porte Sud','8 Pflugzeit 2512 · semaine 1 · 101 CO 4/3',[['Entrée','Finir la semaine']])+`</div></main>`)
