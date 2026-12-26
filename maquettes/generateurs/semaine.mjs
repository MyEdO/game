import fs from 'node:fs'
const S=process.argv[2], D=S+'/maq/dist/', F=JSON.parse(fs.readFileSync(S+'/mal/figs.json')), M='bande-de-mordheim'
const nu=t=>t.replace(/<svg/,'<svg class="x"')
const T=t=>`<kbd class="gs-touche">${t}</kbd>`, outil=([t,n])=>`<button class="gs-outil">${T(t)}${n}</button>`
const camp=fs.readFileSync(S+'/maq/camp.svg','utf8')
const m=/viewBox="([^"]+)"/.exec(camp)[1].split(' ').map(Number), [vx,vy,k]=[330,300,1920/1010]
const fond=camp.replace(/<svg[^>]*>/,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${m.join(' ')}" style="position:absolute;left:${(m[0]-vx)*k}px;top:${(m[1]-vy)*k}px;width:${m[2]*k}px;height:${m[3]*k}px">`)
const veine=`<i class="gs-rayure"></i>`
const chefs=[
 [2,'Franz-Erich','Votre chef','S’entraîner au combat',100,1],
 [0,'Eberhard','Lieutenant','Partir en éclaireur : Le Roc de Sigmar',100],
 [3,'Weigand','Lieutenant','Se remettre de ses blessures',46],
 [6,'Gonoth','Lieutenant','Faire fabriquer : une hache-arquebuse',88],
 [1,'Liutgard','Lieutenante','S’entraîner au combat',100],
]
const CADRES=['-15 -77 30 30','-15 -77 30 30','-15 -78.5 30 30','-15 -75.5 30 30','-12 -53 26 26','-15 -80 30 30','-13 -56 28 28']
const rond=i=>`<span class="gs-rond"><svg viewBox="${CADRES[i]}">${F[M][i]}</svg></span>`
const insigne=g=>`<i class="gs-insigne ${g}"><svg viewBox="0 0 24 24">${g==='chef'?'<path d="M4 18h16M4 18L3 8l5 4 4-7 4 7 5-4-1 10z"/>':'<path d="M12 3.5l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.9l6-.8z"/>'}</svg></i>`
const groupe=(t,s,l,on)=>`<button class="gs-groupe${on?' choisi':''}"><span class="gs-tetes">${l.map(rond).join('')}</span><b>${t}</b><small>${s}</small></button>`
const role=(t,s,x='')=>`<button class="gs-role"${x}><span>${t}</span>${s?`<small>${s}</small>`:''}</button>`
const PIECE='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="#e0ae48" stroke="#7d5516" stroke-width="1.6"/><circle cx="12" cy="12" r="7.4" fill="none" stroke="#a87423" stroke-width="1.3"/><path d="M8.5 14.5h7M8.5 14.5L8 9.5l2.4 1.8L12 8.4l1.6 2.9L16 9.5l-.5 5" fill="#8a5d18" stroke="#8a5d18" stroke-width="1" stroke-linejoin="round"/></svg>'
const bourse=(extra='')=>`<div class="bourse">${PIECE}<span><b>101 CO <small>4/3</small></b>${extra}</span></div>`
const css=`
.bourse{position:absolute;right:740px;top:44px;display:flex;align-items:center;gap:16px;padding:10px 22px 10px 14px;background:rgba(var(--gs-fond),.92)}.bourse svg{width:58px;height:58px}.bourse b{display:block;font:500 46px/1 "Grenze Gotisch",serif;color:#fff3d0}.bourse b small{font-size:28px;color:var(--gs-or)}.bourse em{display:block;margin-top:4px;font:700 19px/1.2 "Alegreya Sans",sans-serif;color:var(--gs-os-2)}

.gs-semaine .gs-rang{top:150px;bottom:310px;right:740px}.gs-semaine .gs-pied{height:360px}.gs-semaine .gs-compagnon{flex:0 1 236px}
.gs-pied>svg{position:absolute;left:50%;bottom:0;height:100%;transform:translateX(-50%);overflow:visible;filter:brightness(.72)}.gs-compagnon.choisi .gs-pied>svg{filter:none}.gs-pied>svg>:not(defs,.corps),.gs-rond :is(.halo,.socle){display:none}
.gs-compagnon>.mission{font:700 19px/1.2 "Alegreya Sans",sans-serif;color:var(--gs-or);display:block;min-height:46px;margin-top:10px}
.gs-hommes{position:absolute;left:64px;right:740px;bottom:52px}.gs-hommes h3{margin:0 0 12px;font:700 20px "Alegreya Sans",sans-serif;color:var(--gs-os-2)}
.gs-hommes>div{display:grid;grid-template-columns:1.8fr 1fr 1fr;gap:18px}
.gs-semaine .gs-groupe{display:block;width:100%;padding:16px 20px 16px;text-align:left;background:rgba(var(--gs-fond),.85);border-bottom:4px solid transparent}
.gs-groupe b{display:block;margin-top:12px;font:500 28px/1.05 "Grenze Gotisch",serif}.gs-groupe small{font:400 19px/1.3 "Alegreya Sans",sans-serif;color:var(--gs-os-2)}
.gs-tetes{pointer-events:none;display:flex;gap:8px}.gs-tetes .gs-rond{width:58px;height:58px;margin:0;border-width:2px}.gs-rond>svg{width:100%;height:100%}
.gs-semaine .gs-groupe.choisi{border-bottom-color:var(--gs-voile);background:rgba(var(--gs-fond),.95)}.gs-semaine .gs-ordres{max-height:none}.px{display:inline-block;margin-left:14px;padding:2px 10px;border:1px solid var(--gs-or);font:700 18px "Alegreya Sans",sans-serif;color:var(--gs-or);vertical-align:middle}
.gs-pret{position:absolute;right:64px;bottom:52px;width:620px;text-align:right}.gs-pret p{margin:0 0 12px;font:400 20px/1.35 "Alegreya Sans",sans-serif;color:var(--gs-os-2)}
.gs-pret button{display:flex;justify-content:center;align-items:center;gap:16px;width:100%;padding:18px 26px;background:var(--gs-arme);color:var(--gs-sur-arme);font:500 38px "Grenze Gotisch",serif}.gs-pret .gs-touche{border-color:var(--gs-touche-armee)}
.gs-insigne{display:inline-grid;place-items:center;border-radius:50%;box-sizing:border-box}.gs-insigne svg{width:66%;height:66%;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
.gs-insigne.chef{width:50px;height:50px;background:linear-gradient(#f0cd78,#b98630);border:2px solid #fff3d0}.gs-insigne.chef svg{fill:#1b1208;stroke:#1b1208}
.gs-insigne.lieutenant{width:42px;height:42px;background:#17111f;border:2px solid var(--gs-or)}.gs-insigne.lieutenant svg{fill:var(--gs-or);stroke:var(--gs-or)}
.gs-pied .gs-insigne{position:absolute;left:50%;bottom:0;transform:translate(-50%,50%);z-index:2}.gs-semaine .gs-compagnon>b{margin-top:30px}
.gs-semaine h2 .gs-insigne{width:44px;height:44px;margin-right:14px;vertical-align:-4px}.gs-semaine h2{margin-bottom:22px!important}
.gs-semaine .gs-compagnon{position:relative;border-bottom:0;padding-bottom:10px}.gs-semaine .gs-compagnon>*{position:relative}
.gs-semaine .gs-compagnon::before{content:"";position:absolute;inset:-14px 2px -8px}
.gs-semaine .gs-compagnon.choisi::before{background:linear-gradient(rgba(226,182,90,.05),rgba(226,182,90,.34));border:3px solid var(--gs-or);box-shadow:0 0 34px rgba(226,182,90,.35)}
.gs-semaine .gs-compagnon.choisi>.mission{color:#fff3d0}
.gs-semaine .gs-compagnon:not(.choisi) .gs-pied>svg{filter:brightness(.55) saturate(.8)}
.gs-semaine .gs-compagnon .gs-vie{height:9px;background:#3a3044;box-shadow:0 0 0 1px #0c0712}.gs-semaine .gs-vie i{background:#7bb36a!important}.gs-semaine .gs-vie i.bas{background:#ff7a1a!important}
.gs-semaine .gs-compagnon .gs-vie .etat{display:none}
.gs-semaine .gs-groupe{border:3px solid transparent!important}.gs-semaine .gs-groupe.choisi{border-color:var(--gs-or)!important;background:linear-gradient(rgba(226,182,90,.10),rgba(226,182,90,.30)),rgba(var(--gs-fond),.95)!important;box-shadow:0 0 34px rgba(226,182,90,.35)}
.gs-semaine .gs-groupe:not(.choisi) .gs-tetes{filter:brightness(.7)}
.gs-compagnon>b .plus{border:1px solid var(--gs-or);padding:0 6px;vertical-align:5px;color:var(--gs-or);font:700 20px "Alegreya Sans",sans-serif}
`
fs.writeFileSync(D+'semaine.css',css)
fs.copyFileSync('/home/user/game/.wt-plan/hotes/kit/grandeScene.css',D+'grandeScene.css')
const page=(chefs,hommes,ordres)=>`<!doctype html><html data-theme-du-kit="malepierre"><meta charset=utf-8><link rel=stylesheet href=jetons.css><link rel=stylesheet href=grandeScene.css><link rel=stylesheet href=semaine.css><body><main class="grande-scene en-fond"><div class="gs-champ">${fond}</div><div class="gs-lumiere"></div><div class="gs-ombre"></div>
<div class="gs-chrome gs-compagnie gs-semaine"><h1>Une semaine à Essen</h1><p class="gs-bagages">Du 6 au 13 Pflugzeit 2512 · vivres pour 11 jours</p>${bourse('<em>Gages de la semaine : 2 CO 14/11</em>')}
<nav class="gs-outils">${[['Échap','Rester au camp']].map(outil).join('')}</nav>
<div class="gs-rang">${chefs.map(([i,n,q,o,v,c],j)=>`<button class="gs-compagnon${c?' choisi':''}"><span class="gs-pied"><svg viewBox="-34 -98 68 104">${F[M][i]}</svg>${insigne(j?'lieutenant':'chef')}</span><b>${n}${j===4||j===0?' <span class="plus">PX</span>':''}</b><span>${q}</span><span class="gs-vie"><i class="${v<50?'bas':''}" style="width:${v}%"></i></span><em class="mission" style="font-style:normal">${o}</em></button>`).join('')}</div>
${hommes}
${ordres}
<div class="gs-pret"><p>10 sur 15 prêts à se battre. Un éclaireur dehors, quatre blessés</p><button>${T('Entrée')}Passer la semaine</button></div>
</div></main>`
fs.writeFileSync(D+'m5.html',page(chefs,`<div class="gs-hommes"><h3>Les hommes de main, dix</h3><div>${groupe('S’entraîner au combat','Six hommes. Leur bras sera plus sûr à la prochaine bataille',[4,5,3,1,4,0])}${groupe('Se soigner','Trois hommes au camp',[5,0,3])}${groupe('Monter en carrière','Rolf seul, 100 PX',[0])}</div></div>`,`<section class="gs-ordres">${veine}<h2>${insigne('chef')}Franz-Erich<span class="px">130 PX à dépenser</span></h2><div class="scores">${[['54','Mêlée'],['41','Tir'],['48','Esquive'],['58','Calme'],['13/13','Blessures'],['4/7','Charge']].map(([v,n])=>`<span>${v}<small>${n}</small></span>`).join('')}</div><p>Cette semaine</p>
<div class="gs-tenu"><b>S’entraîner au combat</b><p>S’il réussit, il retourne un jet raté à la prochaine bataille</p></div>
<h3>Lui donner une autre mission</h3><div class="gs-roles">
${role('Partir en éclaireur','Voir qui tient un quartier lointain. Il manquera la bataille de la semaine')}
${role('Faire fabriquer une arme','Chez le forgeron, ce qui ne se vend nulle part au camp')}
${role('Apprendre hors de sa carrière','Un maître se paie, en plus des PX')}
</div><div class="gs-outils">${[['I','Sa fiche'],['S','Suivre son plan']].map(outil).join('')}</div></section>`))
fs.writeFileSync(D+'m6.html',page(chefs.map(c=>c.slice(0,5)),`<div class="gs-hommes"><h3>Les hommes de main, dix</h3><div>${groupe('S’entraîner au combat','Six hommes. Leur bras sera plus sûr à la prochaine bataille',[4,5,3,1,4,0],1)}${groupe('Se soigner','Trois hommes au camp',[5,0,3])}${groupe('Monter en carrière','Rolf seul, 100 PX',[0])}</div></div>`,`<section class="gs-ordres">${veine}<h2>Six hommes de main</h2><p>Cette semaine</p>
<div class="gs-tenu"><b>S’entraîner au combat</b><p>Chaque homme qui réussit retourne un jet raté à la prochaine bataille</p></div>
<h3>Leur donner un autre ordre</h3><div class="gs-roles">
${role('Partir en éclaireur','Un seul y va, le plus discret : Hanno. Il manquera la bataille')}
</div><h3>Leurs progrès</h3><div class="gs-roles">
${role('Ils suivent leur plan','La semaine passée : Hanno, Initiative +5. Rolf monte de niveau')}
</div><div class="gs-outils">${[['D','Donner un ordre à un seul'],['L','Nommer un lieutenant']].map(outil).join('')}</div></section>`))

const arme=(n,d,p,on)=>`<button class="gs-role gs-arme${on?' tenue':''}"><span>${n}<b>${p} CO</b></span><small>${d}</small></button>`
fs.appendFileSync(D+'semaine.css',`.gs-arme>span{display:flex;justify-content:space-between}.gs-arme b{color:var(--gs-or);font:700 24px "Alegreya Sans",sans-serif}.gs-semaine .gs-arme.tenue{padding-top:8px;padding-bottom:8px;background:var(--gs-arme);color:var(--gs-sur-arme)}.gs-arme.tenue :is(b,small,span){color:var(--gs-sur-arme)!important}`)
fs.writeFileSync(D+'m7.html',page(chefs.map((c,j)=>[...c.slice(0,5),j===3]),`<div class="gs-hommes"><h3>Les hommes de main, dix</h3><div>${groupe('S’entraîner au combat','Six hommes. Leur bras sera plus sûr à la prochaine bataille',[4,5,3,1,4,0])}${groupe('Se soigner','Trois hommes au camp',[5,0,3])}${groupe('Monter en carrière','Rolf seul, 100 PX',[0])}</div></div>`,`<section class="gs-ordres">${veine}<h2>${insigne('lieutenant')}Chez le forgeron</h2><p>Payé maintenant, livré après la prochaine bataille</p><div class="gs-roles">
${arme('Hache-arquebuse','Tire à 30 m, +9. Pour lui ou Eberhard',8,1)}
${arme('Arquebuse à double canon','Deux coups, 50 m, +9. Pour lui ou Eberhard',7)}
${arme('Hallebarde-arquebuse','Tire à 30 m, +9. Pour lui ou Eberhard',10)}
${arme('Pistolet patte de griffon','Une gerbe de plombs à 10 m, +7. Pour lui',20)}
${arme('Zweihänder flamberge','À deux mains, BF+5. Pour Franz-Erich',30)}
${arme('Mortier à main','Tire à 30 m, +7. Pour lui',50)}
${arme('Long fusil d’Hochland','Précis, 100 m, +9. Pour Eberhard',100)}
</div><div class="gs-outils">${[['Entrée','Commander'],['Échap','Revenir']].map(outil).join('')}</div></section>`))

fs.writeFileSync(D+'m7.html',fs.readFileSync(D+'m7.html','utf8').replace(/<div class="gs-pret">.*?<\/div>/s,''))

const L=(n,d,p,e='rayon',on)=>`<button class="art ${e}${on?' tenue':''}"><b>${n}</b><u>${p}</u><small>${d}</small><i>${{rayon:'',epuise:'Épuisé, sur commande',commande:'Sur commande'}[e]}</i></button>`
fs.appendFileSync(D+'semaine.css',`
.onglets{position:absolute;left:64px;top:158px;display:flex;gap:8px}.onglets button{padding:10px 24px 12px;font:500 30px "Grenze Gotisch",serif;color:var(--gs-os-2);background:rgba(var(--gs-fond),.7);border-bottom:4px solid transparent}.onglets .ici{color:var(--gs-os);border-bottom-color:var(--gs-or);background:rgba(var(--gs-fond),.95)}
.rayons{position:absolute;left:64px;top:244px;width:1120px;display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.rayons h3{margin:0 0 8px 18px;font:700 20px "Alegreya Sans",sans-serif;color:var(--gs-or)}
.gs-chrome .art{display:grid;grid-template-columns:1fr auto;width:100%;box-sizing:border-box;margin-bottom:6px;padding:12px 18px;text-align:left;background:rgba(var(--gs-fond),.88);border:3px solid transparent}.art b{font:500 24px/1.15 "Alegreya",serif}.art u{justify-self:end;text-decoration:none;font:700 22px "Alegreya Sans",sans-serif;color:var(--gs-or)}.art small{font:400 18px/1.3 "Alegreya Sans",sans-serif;color:var(--gs-os-2)}.art i{font:700 17px/1.35 "Alegreya Sans",sans-serif;text-align:right;color:var(--gs-os-2)}
.gs-chrome .art.tenue{border-color:var(--gs-or);background:linear-gradient(rgba(226,182,90,.10),rgba(226,182,90,.30)),rgba(var(--gs-fond),.95);box-shadow:0 0 34px rgba(226,182,90,.35)}.art:is(.commande,.epuise) i{color:#cdb6ff}
.gs-chrome .pour{display:flex;align-items:center;gap:16px;width:100%;box-sizing:border-box;padding:9px 36px;font:500 24px "Alegreya",serif}.pour .gs-rond{flex:none;width:56px;height:56px;margin:0;border-width:2px}.pour span:nth-child(2){flex:1}.pour small{display:block;font:400 18px "Alegreya Sans",sans-serif;color:var(--gs-os-2)}.pour b{font:700 24px "Alegreya Sans",sans-serif;color:#8fd07a}.pour u{text-decoration:none;text-align:right;font:700 30px "Alegreya Sans",sans-serif;color:#fff3d0;min-width:96px}.pour b{text-align:right;min-width:78px}.pour :is(u,b) small{font:400 16px "Alegreya Sans",sans-serif;color:var(--gs-os-2)}.scores{display:flex;gap:10px;margin:14px 36px 16px}.scores span{flex:1;padding:7px 4px;text-align:center;background:#ffffff10;font:700 28px/1 "Alegreya Sans",sans-serif;color:#fff3d0}.scores small{display:block;margin-top:4px;font:400 16px "Alegreya Sans",sans-serif;color:var(--gs-os-2)}.pour .ch{display:block;font:700 18px "Alegreya Sans",sans-serif;font-style:normal;color:#cfc3dc}.pour .ch.trop{color:#ff6a5e}.pour.ici{background:rgba(226,182,90,.2);box-shadow:inset 4px 0 var(--gs-or)}
.filtre{position:absolute;left:64px;bottom:56px;font:700 20px "Alegreya Sans",sans-serif;display:flex;gap:26px;color:var(--gs-os)}.filtre em{font-style:normal;color:var(--gs-os-2);font-weight:400}`)
const pour=(i,n,d,g,on,sc)=>`<button class="pour${on?' ici':''}">${rond(i)}<span>${n}<small>${d}</small></span>${sc?`<u>${sc}<small>Poudre noire</small></u>`:''}<b>${g}<small>${sc?'Dégâts':'Armure'}</small></b></button>`
fs.writeFileSync(D+'m8.html',`<!doctype html><html data-theme-du-kit="malepierre"><meta charset=utf-8><link rel=stylesheet href=jetons.css><link rel=stylesheet href=grandeScene.css><link rel=stylesheet href=semaine.css><body><main class="grande-scene en-fond"><div class="gs-champ">${fond}</div><div class="gs-lumiere"></div><div class="gs-ombre"></div>
<div class="gs-chrome gs-compagnie gs-semaine"><h1>Chez le forgeron</h1><p class="gs-bagages">Essen</p>${bourse()}
<nav class="gs-outils">${[['Échap','Revenir au camp']].map(outil).join('')}</nav>
<div class="modes">${['Acheter','Vendre','Réparer'].map((o,i)=>`<button class="${i===0?'ici':''}">${o}</button>`).join('')}</div>
<div class="onglets">${['Corps à corps','Tir','Munitions','Armures','Boucliers'].map((o,i)=>`<button class="${i===3?'ici':''}">${o}</button>`).join('')}</div>
<div class="rayons"><div><h3>Tête</h3>${L('Calotte de cuir','1 PA','8/–')}${L('Coiffe de mailles','2 PA','1 CO')}${L('Heaume ouvert','2 PA','2 CO')}${L('Heaume','2 PA, impénétrable','3 CO','epuise')}</div>
<div><h3>Corps</h3>${L('Justaucorps de cuir','1 PA','10/–')}${L('Plastron de cuir','2 PA','18/–')}${L('Chemise de mailles','2 PA','2 CO','epuise')}${L('Cotte de mailles','2 PA, bras compris','3 CO')}${L('Plastron','2 PA, impénétrable','10 CO')}</div>
<div><h3>Bras et jambes</h3>${L('Jambières de cuir','1 PA aux jambes','14/–')}${L('Chausses de mailles','2 PA aux jambes','2 CO')}${L('Brassards','2 PA aux bras, impénétrables','8 CO','rayon',1)}${L('Jambières d’acier','2 PA, impénétrables','10 CO','epuise')}</div></div>
<div class="filtre">${T('F')}<span>Ce que ma bande peut porter <em>· tout voir</em></span></div>
<section class="gs-ordres">${veine}<h2>Brassards</h2><p>Acier. 2 PA aux bras, impénétrables. Encombrement 2 une fois portés</p>
<h3>Pour qui ?</h3>
${pour(chefs[0][0],'Franz-Erich','Rien aux bras<em class="ch">Charge 4 → 6 sur 7</em>','0 → 2',1)}${pour(chefs[2][0],'Weigand','Rien aux bras<em class="ch">Charge 5 → 7 sur 7</em>','0 → 2')}${pour(1,'Eberhard','Veste de cuir<em class="ch trop">Charge 6 → 8 sur 6 : surchargé</em>','1 → 2')}${pour(1,'Liutgard','Veste de cuir<em class="ch">Charge 3 → 5 sur 6</em>','1 → 2')}${pour(5,'Hanno','Rien aux bras<em class="ch trop">Charge 5 → 7 sur 6 : surchargé</em>','0 → 2')}
</section><div class="gs-pret"><p>En rayon, emporté tout de suite. Il vous restera 93 CO</p><button>${T('Entrée')}Acheter, 8 CO</button></div></div></main>`)
fs.writeFileSync(D+'m9.html',`<!doctype html><html data-theme-du-kit="malepierre"><meta charset=utf-8><link rel=stylesheet href=jetons.css><link rel=stylesheet href=grandeScene.css><link rel=stylesheet href=semaine.css><body><main class="grande-scene en-fond"><div class="gs-champ">${fond}</div><div class="gs-lumiere"></div><div class="gs-ombre"></div>
<div class="gs-chrome gs-compagnie gs-semaine"><h1>Chez le forgeron</h1><p class="gs-bagages">Essen</p>${bourse()}
<nav class="gs-outils">${[['Échap','Revenir au camp']].map(outil).join('')}</nav>
<div class="modes">${['Acheter','Vendre','Réparer'].map((o,i)=>`<button class="${i===0?'ici':''}">${o}</button>`).join('')}</div>
<div class="onglets">${['Corps à corps','Tir','Munitions','Armures','Boucliers'].map((o,i)=>`<button class="${i===1?'ici':''}">${o}</button>`).join('')}</div>
<div class="rayons"><div><h3>Arcs</h3>${L('Arc court','20 m, BF+2','3 CO')}${L('Arc','50 m, BF+3','4 CO')}${L('Arc long','100 m, BF+4','5 CO')}<h3 style="margin-top:20px">Armes de lancer</h3>${L('Couteau de lancer','BF+2','18/–')}${L('Hache de lancer','BF+3, taille','1 CO')}${L('Javelot','BF+3, empale','10/6','epuise')}</div>
<div><h3>Poudre noire</h3>${L('Tromblon à mèche','20 m, +7, en gerbe','1 CO')}${L('Tromblon','20 m, +8, en gerbe','2 CO')}${L('Arquebuse à mèche','50 m, +8','2 CO')}${L('Arquebuse','50 m, +9','4 CO')}${L('Pistolet','20 m, +8','8 CO')}${L('Poivrière','10 m, +8, quatre coups','12 CO','epuise')}${L('Pistolet à répétition','10 m, +8, quatre coups','15 CO','epuise')}</div>
<div><h3>Poudre noire, sur commande</h3>${L('Haquebute','40 m, +9','5 CO','commande')}${L('Arquebuse à double canon','50 m, deux coups','7 CO','commande')}${L('Hache-arquebuse','30 m, +9, hache aussi','8 CO','commande',1)}${L('Hallebarde-arquebuse','30 m, +9','10 CO','commande')}${L('Pistolet patte de griffon','10 m, en gerbe','20 CO','commande')}${L('Mortier à main','30 m, +7','50 CO','commande')}${L('Long fusil d’Hochland','100 m, précis','100 CO','commande')}</div></div>
<div class="filtre">${T('F')}<span>Ce que ma bande peut porter <em>· tout voir</em></span></div>
<section class="gs-ordres">${veine}<h2>Hache-arquebuse</h2><p>Se tire à 30 m, se manie comme une hache. Encombrement 1</p>
<h3>Pour qui ?</h3>${pour(chefs[3][0],'Gonoth','Porte un pistolet<em class="ch">Charge 5 → 6 sur 9</em>','8 → 9',1,52)}${pour(1,'Eberhard','Porte un arc<em class="ch trop">Charge 6 → 7 sur 6 : surchargé</em>','7 → 9',0,38)}
</section><div class="gs-pret"><p>Gonoth y passe sa semaine. Il vous restera 93 CO</p><button>${T('Entrée')}Commander, 8 CO</button></div></div></main>`)

fs.appendFileSync(D+'semaine.css','.rayons b{white-space:nowrap}.gs-chrome .art{grid-template-columns:minmax(0,1fr) auto}.gs-chrome .art b{font-size:22px}')

// le bilan de la semaine et le côté « Vendre »
fs.appendFileSync(D+'semaine.css',`
.sens{position:absolute;left:64px;top:158px;display:flex}
.bilan{position:absolute;left:64px;top:170px;width:1120px;display:grid;grid-template-columns:1fr 1fr;gap:18px}.bilan article{display:flex;gap:18px;align-items:center;padding:16px 20px;background:rgba(var(--gs-fond),.9);border-left:5px solid #5a4d68}.bilan article.bon{border-color:#7bb36a}.bilan article.mal{border-color:#ff7a1a}.bilan article.vu{border-color:#cdb6ff}.bilan .gs-rond{flex:none;width:74px;height:74px;margin:0;border-width:2px}.bilan b{display:block;font:500 28px/1.1 "Grenze Gotisch",serif}.bilan p{margin:3px 0 0;font:400 20px/1.3 "Alegreya Sans",sans-serif;color:var(--gs-os-2)}.bilan h3{grid-column:1/-1;margin:6px 0 -6px;font:700 20px "Alegreya Sans",sans-serif;color:var(--gs-or)}
.comptes{margin:12px 36px 0;font:400 23px "Alegreya",serif}.comptes div{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid #ffffff18}.comptes b{font:700 23px "Alegreya Sans",sans-serif}.comptes .plus{color:#8fd07a}.comptes .moins{color:#ff9d5c}.comptes .total{border:0;font-size:28px}.comptes .total b{font-size:30px;color:#fff3d0}`)
const nouvelle=(k,i,t,d)=>`<article class="${k}">${rond(i)}<div><b>${t}</b><p>${d}</p></div></article>`
const compte=(n,v,k)=>`<div${k==='total'?' class="total"':''}><span>${n}</span><b class="${k}">${v}</b></div>`
const tete=(h,sous,outils,b)=>`<!doctype html><html data-theme-du-kit="malepierre"><meta charset=utf-8><link rel=stylesheet href=jetons.css><link rel=stylesheet href=grandeScene.css><link rel=stylesheet href=semaine.css><body><main class="grande-scene en-fond"><div class="gs-champ">${fond}</div><div class="gs-lumiere"></div><div class="gs-ombre"></div><div class="gs-chrome gs-compagnie gs-semaine"><h1>${h}</h1><p class="gs-bagages">${sous}</p>${b}<nav class="gs-outils">${outils.map(outil).join('')}</nav>`
const bourseDe=(co,p,e='')=>bourse(e).replace('101 CO <small>4/3</small>',`${co} CO <small>${p}</small>`)
fs.writeFileSync(D+'m10.html',tete('La semaine a passé','Essen, le 13 Pflugzeit 2512',[['J','Le journal']],bourseDe(90,'9/4'))+`
<div class="bilan"><h3>Vos lieutenants</h3>
${nouvelle('vu',1,'Eberhard est rentré du Roc de Sigmar','Les Sœurs y campent, neuf femmes. Personne ne l’a vu')}
${nouvelle('bon',chefs[2][0],'Weigand est debout','Ses blessures sont refermées')}
${nouvelle('bon',chefs[3][0],'Gonoth a passé commande','Une hache-arquebuse, après la prochaine bataille')}
${nouvelle('bon',chefs[0][0],'Franz-Erich et Liutgard s’entraînent','Un jet raté à retourner chacun, à la prochaine bataille')}
<h3>Vos hommes de main</h3>
${nouvelle('bon',0,'Rolf est devenu sergent','Il a passé la semaine à gagner ses galons')}
${nouvelle('bon',4,'Quatre des six se sont bien entraînés','Hanno et Klaus n’ont rien tiré de leur semaine')}
${nouvelle('mal',5,'Dieter garde le lit','Encore une semaine. Les deux autres blessés sont debout')}
${nouvelle('bon',4,'Hanno a progressé','Initiative +5, selon son plan')}</div>
<section class="gs-ordres">${veine}<h2>Vos comptes</h2><div class="comptes">${compte('En bourse lundi','101 CO 4/3','')}${compte('Gages de quinze hommes','− 2 CO 14/11','moins')}${compte('La hache-arquebuse','− 8 CO','moins')}${compte('Il vous reste','90 CO 9/4','total')}</div>
<h3>Ailleurs dans la cité</h3><div class="gs-roles">${role('Les skavens tiennent le Marché aux Navets','Pris aux répurgateurs mercredi')}${role('Les peaux-vertes ont quitté vos abords','Parties vers le nord')}</div></section>
<div class="gs-pret"><p>14 sur 15 prêts à se battre</p><button>${T('Entrée')}Reprendre la route</button></div></div></main>`)
const lot=(n,d,p,on)=>L(n,d,p,'rayon',on)
fs.writeFileSync(D+'m11.html',tete('Chez le forgeron','Essen',[['Échap','Revenir au camp']],bourseDe(101,'4/3'))+`
<div class="modes">${['Acheter','Vendre','Réparer'].map((o,i)=>`<button class="${i===1?'ici':''}">${o}</button>`).join('')}</div>
<div class="rayons vente"><div><h3>Dans la charrette</h3>${lot('Hache skaven','Prise au clan Eshin','10/–')}${lot('Hallebarde','Prise aux répurgateurs','1 CO',1)}${lot('Deux dagues','Fouille du Marché','16/–')}${lot('Chemise de mailles','Fouille du Marché','1 CO')}</div>
<div><h3>Portés en trop</h3>${lot('Arc court','Eberhard en a un meilleur','1 CO 10/–')}${lot('Calotte de cuir','Weigand porte un heaume','4/–')}</div></div>
<div class="filtre">${T('T')}<span>Vendre tout ce lot <em>· 5 CO</em></span></div>
<section class="gs-ordres">${veine}<h2>Hallebarde</h2><p>Encombrement 3. En bon état</p><h3>Quelqu’un en voudrait ?</h3>
${pour(chefs[2][0],'Weigand','Porte une épée','4 = 4',0,31).replace('Poudre noire','Armes d’hast').replace('4 = 4','Pareil')}
</section><div class="gs-pret"><p>Le forgeron en donne la moitié du prix</p><button>${T('Entrée')}Vendre, 1 CO</button></div></div></main>`)

fs.appendFileSync(D+'semaine.css','.modes{position:absolute;left:470px;top:52px;display:flex}.modes button{padding:9px 20px 11px;font:700 23px "Alegreya Sans",sans-serif;color:var(--gs-os-2);background:rgba(var(--gs-fond),.85);border:1px solid #5a4d68}.modes .ici{background:var(--gs-arme);color:var(--gs-sur-arme);border-color:var(--gs-or)}.vente{top:176px!important}')

// tout ce que l'échoppe du jeu sait faire : panier, marchandage, recherche, baisse, troc, évaluation, payeur
fs.appendFileSync(D+'semaine.css',`
.outilsbas{position:absolute;left:64px;bottom:48px;width:1120px;display:flex;gap:12px}.outilsbas button{flex:1;display:flex;align-items:center;gap:14px;padding:12px 16px;text-align:left;background:rgba(var(--gs-fond),.9);font:500 23px/1.1 "Alegreya",serif}.outilsbas small{display:block;margin-top:3px;font:400 17px/1.2 "Alegreya Sans",sans-serif;color:var(--gs-os-2)}
.panier{margin:18px 0 0;border-top:1px solid #ffffff22;padding-top:12px}.panier h3{margin:0 36px 4px!important}.panier .l{display:flex;align-items:center;gap:12px;padding:6px 36px;font:500 22px "Alegreya",serif}.panier .l span{flex:1}.panier .l small{font:400 18px "Alegreya Sans",sans-serif;color:var(--gs-os-2)}.panier .l b{font:700 21px "Alegreya Sans",sans-serif;color:var(--gs-or)}.panier .l i{display:grid;place-items:center;width:30px;height:30px;border:1px solid #6b5d7c;border-radius:50%;font:700 20px/1 "Alegreya Sans",sans-serif}
.pour .qte{display:flex;align-items:center;gap:8px}.pour .qte i{display:grid;place-items:center;width:32px;height:32px;border:1px solid var(--gs-or);border-radius:50%;font:700 22px/1 "Alegreya Sans",sans-serif;color:var(--gs-or)}.art .lu{color:#ff9d5c!important}`)
const bas=l=>`<div class="outilsbas">${l.map(([k,n,d])=>`<button>${T(k)}<span>${n}<small>${d}</small></span></button>`).join('')}</div>`
const panier=(t,l)=>`<div class="panier"><h3>${t}</h3>${l.map(([n,q,p])=>`<div class="l"><span>${n} <small>${q}</small></span><b>${p}</b><i>−</i></div>`).join('')}</div>`
let a9=fs.readFileSync(D+'m9.html','utf8')
a9=a9.replace(/<div class="filtre">.*?<\/div>/s,bas([['M','Marchander','Weigand, 47. Jusqu’à 10 % de moins'],['C','Chercher ce qui manque','Liutgard, 44. Une fois par semaine'],['F','Ce que ma bande manie','Voir tout ce qu’il vend']]))
a9=a9.replace('</section>',panier('Au panier',[['Hache-arquebuse','sur commande, Gonoth','8 CO'],['Arc','Liutgard','4 CO'],['Poudre et balles × 24','Gonoth','6/–']])+'</section>').replace(/<p>Gonoth y passe sa semaine\. Il vous restera 93 CO/,'<p>Gonoth y passe sa semaine. Il vous restera 88 CO').replace('Commander, 8 CO','Payer 12 CO 6/–')
fs.writeFileSync(D+'m9.html',a9)
let a11=fs.readFileSync(D+'m11.html','utf8')
a11=a11.replace(/<div class="filtre">.*?<\/div>/s,bas([['M','Marchander','Weigand, 47. Jusqu’à 10 % de plus'],['T','Troquer','Vos objets contre les siens, sans argent'],['L','Tout mettre au lot','Quatre objets, 3 CO 16/–']]))
a11=a11.replace(/(<b>Chemise de mailles<\/b><u>1 CO<\/u><small>)Fouille du Marché(<\/small><i>)/,'$1Pas d’acheteur cette semaine$2Brader, 10/–').replace('Calotte de cuir</b><u>4/–','Bague gravée</b><u>?').replace('Weigand porte un heaume</small><i>','Valeur inconnue</small><i>À évaluer')
a11=a11.replace('</section>',panier('Le lot',[['Hallebarde','de la charrette','1 CO'],['Deux dagues','de la charrette','16/–'],['Arc court','d’Eberhard','1 CO 10/–']])+'</section>').replace('Le forgeron en donne la moitié du prix','La moitié du prix neuf. Vous aurez 104 CO 10/3').replace('Vendre, 1 CO','Vendre le lot, 3 CO 6/–')
fs.writeFileSync(D+'m11.html',a11)
