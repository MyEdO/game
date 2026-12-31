window.MAQ=(quoi)=>{
const I=window.ICO; I['objet/cuirasse']='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M7 3 3.5 6l2 5-.5 9c4 1.6 10 1.6 14 0l-.5-9 2-5L17 3c-.8 2.4-2.7 3.6-5 3.6S7.8 5.400 7 3Z"/><path d="M12 6.600v14.500M6 14.500c4 1.200 8 1.200 12 0"/></svg>'; const  page=document.querySelector('.gs-ecran');
const pieces=(o,a,c)=>`<span class="en-pieces" data-primitive="argentEnPieces">${o?`<span class="piece or">${o}<i> couronnes</i></span>`:''}${a?`<span class="piece argent">${a}<i> pistoles</i></span>`:''}${c?`<span class="piece cuivre">${c}<i> sous</i></span>`:''}</span>`;
const px=(n)=>`<span class="pl-px">${n} <small>XP</small></span>`;
const chev=(n,plus='')=>`<i class="gs-chevrons pl-chev ${plus}" data-rang="${n}"><svg viewBox="0 0 20 ${8+6*n}">${Array.from({length:n},(_,k)=>`<path d="M1 ${8+6*k} 10 ${1+6*k} 19 ${8+6*k}v5l-9-7-9 7z"/>`).join('')}</svg></i>`;
const ico=(k)=>k==='px'?'<i class="pl-ico"><em class="pl-xp">XP</em></i>':`<i class="pl-ico">${IC[k]??I[k]??(console.warn('ico',k),'')}</i>`;
const lieu=(k,t)=>`<small class="pl-lieu">${I[k]}${t}</small>`;
const rond=(i,c='')=>`<span class="pl-rond ${c}">${RONDS[i%RONDS.length]}</span>`;
const rang=({i,nom,sous='',fin='',c='',avant=''})=>`<button type="button" class="pl-rang ${c}">${avant}${i?ico(i):''}<span><b>${nom}</b>${sous}</span><em>${fin}</em></button>`;
if(!document.getElementById('pl-css')) document.head.insertAdjacentHTML('beforeend',`<style id="pl-css">
.pl-tete{display:flex;align-items:center;gap:calc(28*var(--u));padding:calc(14*var(--u)) calc(24*var(--u));background:rgba(var(--gs-fond),.9);font:700 max(17px,calc(30*var(--u)))/1 "Alegreya Sans",sans-serif;color:var(--gs-os)}
.pl-tete>span{display:flex;align-items:center;gap:calc(10*var(--u));white-space:nowrap}
.pl-px{white-space:nowrap}.pl-px small{font-size:.72em;font-weight:700;color:var(--gs-or)}
.pl-route{flex:1;display:flex!important;gap:calc(14*var(--u))}
.pl-route>b{flex:1;height:calc(12*var(--u));min-height:6px;background:#ffffff1c;position:relative}.pl-route>b>i{position:absolute;inset:0 auto 0 0;background:var(--gs-or)}
.pl-chev{position:static!important;transform:none!important;flex:none;display:inline-block;width:max(18px,calc(30*var(--u)))!important;filter:none}.pl-chev svg{display:block;width:100%;height:auto}
.pl-chev.non{opacity:.35}
.pl-deux{display:grid;grid-template-columns:1fr 1fr;gap:calc(12*var(--u)) calc(20*var(--u));margin-top:calc(14*var(--u));align-items:start}
.pl-deux h3,.pl-plus h3{margin:0 0 calc(8*var(--u))}
.pl-rang{box-sizing:border-box;width:100%;display:flex!important;align-items:center;gap:calc(14*var(--u));min-height:calc(70*var(--u));padding:calc(8*var(--u)) calc(18*var(--u))!important;margin:0 0 calc(6*var(--u));background:rgba(var(--gs-fond),.9)!important;border:calc(3*var(--u)) solid transparent!important;text-align:left;color:var(--gs-os)}
.pl-rang>span{flex:1;min-width:0}.pl-rang b{display:block;font:500 max(16px,calc(24*var(--u)))/1.15 Alegreya,serif}
.pl-rang em{font:700 max(16px,calc(25*var(--u)))/1 "Alegreya Sans",sans-serif;font-style:normal;color:var(--gs-os);text-align:right}
.pl-rang.la{border-color:var(--gs-or)!important;background:var(--gs-choisi) border-box,rgba(var(--gs-fond),.95)!important;box-shadow:0 0 calc(18*var(--u)) var(--gs-eclat)}
.pl-rang.non>span,.pl-rang.non>em,.pl-rang.non>.pl-ico{opacity:.55}
.pl-ico{flex:none;display:grid;place-items:center;width:max(26px,calc(44*var(--u)));height:max(26px,calc(44*var(--u)));color:var(--gs-or)}.pl-ico>svg,.pl-ico>.objet-peint{width:100%;height:100%}
.pl-lieu{display:flex!important;align-items:center;gap:calc(6*var(--u));margin-top:2px;font:500 max(14px,calc(19*var(--u)))/1.2 "Alegreya Sans",sans-serif!important;color:var(--gs-os-2)!important}
.pl-lieu svg{width:1.15em;height:1.15em;color:var(--gs-or);flex:none}
.gs-onglets button>svg{width:1.1em;height:1.1em;vertical-align:-.18em;margin-right:.35em;color:var(--gs-or)}
.pl-plus{margin-top:calc(12*var(--u))}
.pl-plus>div{display:flex;flex-wrap:wrap;align-items:center;gap:calc(8*var(--u)) calc(22*var(--u));padding:calc(12*var(--u)) calc(18*var(--u));margin-bottom:calc(6*var(--u));background:rgba(var(--gs-fond),.75);font:500 max(15px,calc(22*var(--u)))/1.2 Alegreya,serif;color:var(--gs-os-2)}
.pl-plus>div>span{display:flex;align-items:center;gap:calc(8*var(--u))}.pl-plus .pl-ico{width:max(20px,calc(30*var(--u)));height:max(20px,calc(30*var(--u)))}
.pl-ronds{display:flex}.pl-rond{display:block;width:max(30px,calc(50*var(--u)));margin-left:calc(-10*var(--u))}.pl-rond .gs-rond{display:block;width:100%!important;height:auto!important}.pl-rond .gs-rond>:is(.gs-insigne,.gs-chevrons){display:none}
.pl-ronds>:first-child{margin-left:0}
.pret .gs-chevrons,.pl-chev.pret{color:#7dff6a!important;filter:drop-shadow(0 0 calc(8*var(--u)) #6be04f) drop-shadow(0 0 1px #000)!important;fill:#7dff6a!important}.pret .gs-chevrons path,.pl-chev.pret path{fill:#7dff6a!important}
.pl-tuiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:calc(8*var(--u)) calc(12*var(--u))}
.pl-tuiles .pl-rang{margin:0}
.pl-ou{display:grid;gap:calc(4*var(--u));margin:calc(6*var(--u)) calc(32*var(--u)) 0}
.pl-ou>div{display:flex;justify-content:space-between;align-items:center;padding:calc(9*var(--u)) 0;border-bottom:1px solid #ffffff1a;font:600 max(16px,calc(22*var(--u)))/1.2 "Alegreya Sans",sans-serif}
.pl-ou .pl-lieu{margin:0;font-size:inherit!important;color:var(--gs-os)!important}
.pl-coche{flex:none;width:max(20px,calc(32*var(--u)));height:max(20px,calc(32*var(--u)));border:2px solid var(--gs-rond);display:grid;place-items:center;color:var(--gs-sur-insigne)}.pl-coche.oui{background:var(--gs-or);border-color:var(--gs-or)}.pl-coche svg{width:80%}
.gs-modes button.tenu{background:none!important;color:var(--gs-or)!important;box-shadow:inset 0 calc(-4*var(--u)) 0 var(--gs-or)!important;border-color:transparent!important}
.fr-case .pl-px small{display:inline!important;margin:0;width:auto;color:var(--gs-or)!important}
.frise{display:grid;grid-template-columns:1.35fr 1fr 1fr;gap:calc(26*var(--u));margin-top:calc(16*var(--u));align-items:start}
.fr-rang{position:relative;min-width:0}.fr-rang>header{display:flex;align-items:center;flex-wrap:wrap;gap:4px calc(12*var(--u));padding:0 0 calc(12*var(--u));margin-bottom:calc(12*var(--u));border-bottom:calc(4*var(--u)) solid #ffffff2b;min-height:calc(56*var(--u))}
.fr-rang.ici>header{border-color:var(--gs-or)}
.fr-rang>header>b{font:500 max(18px,calc(32*var(--u)))/1.1 Alegreya,serif;color:var(--gs-os)}.fr-rang>header>small{margin-left:auto;display:flex;align-items:center;gap:6px;font:700 max(15px,calc(22*var(--u)))/1 "Alegreya Sans",sans-serif;color:var(--gs-os)}
.fr-rang.loin .fr-case{background:rgba(var(--gs-fond),.72)!important}
.fr-case{box-sizing:border-box;width:100%;display:flex!important;align-items:center;gap:calc(14*var(--u));min-height:calc(74*var(--u));margin:0 0 calc(7*var(--u));padding:calc(7*var(--u)) calc(16*var(--u))!important;background:rgba(var(--gs-fond),.92)!important;border:calc(3*var(--u)) solid transparent!important;text-align:left;color:var(--gs-os)}
.fr-case b{display:block;font:500 max(16px,calc(25*var(--u)))/1.12 Alegreya,serif;color:var(--gs-os)}.fr-case small{display:flex!important;align-items:center;gap:7px;margin-top:3px;font:700 max(15px,calc(21*var(--u)))/1 "Alegreya Sans",sans-serif!important;color:var(--gs-os)!important}
.fr-case.eu{min-height:calc(48*var(--u));background:none!important}.fr-case.eu b{color:var(--gs-os-2);font-size:max(15px,calc(22*var(--u)))}.fr-ok{color:#7dcf6a}
.fr-case.la{min-height:calc(104*var(--u));border-color:var(--gs-or)!important;background:var(--gs-choisi) border-box,rgba(var(--gs-fond),.95)!important;box-shadow:0 0 calc(18*var(--u)) var(--gs-eclat)}.fr-case.la b{font-size:max(18px,calc(30*var(--u)))}.fr-case.la .pl-ico{width:max(34px,calc(60*var(--u)));height:max(34px,calc(60*var(--u)))}
.fr-case.cher small .piece,.cher .piece,.manque .piece{color:#ff8f7d!important}
.fr-ou{display:inline-grid;margin-left:auto}.fr-ou svg{width:max(16px,calc(24*var(--u)));height:max(16px,calc(24*var(--u)));color:var(--gs-os-2)}
.fr-case small{width:100%}.fr-case>span{flex:1;min-width:0}
.fr-de{color:var(--gs-os-2);text-decoration:line-through;margin-right:.3em}
.fr-auto{display:flex;align-items:center;gap:10px;margin:calc(18*var(--u)) calc(32*var(--u));font:500 max(16px,calc(25*var(--u)))/1.3 Alegreya,serif;color:var(--gs-os)}.fr-auto svg{flex:none;width:1.4em;height:1.4em;color:var(--gs-or)}
.pl-xp{font:800 max(11px,calc(20*var(--u)))/1 "Alegreya Sans",sans-serif;color:var(--gs-or);font-style:normal;border:1.5px solid var(--gs-or);padding:.35em .25em}
@media (max-width:899px){.frise{grid-template-columns:1fr;gap:18px}.fr-case.eu{min-height:0}.frise{padding-bottom:90px}.fr-achat,.fr-auto{position:fixed!important;margin:0!important;left:12px;right:12px;bottom:12px;width:auto!important;z-index:60}.fr-auto{background:rgb(var(--gs-fond));padding:14px;border-top:2px solid var(--gs-or)}}
@media (max-width:899px){.pl-tete{flex-wrap:wrap}.pl-route{flex:1 0 100%}.pl-deux,.pl-tuiles{grid-template-columns:1fr}}
</style>`);
const coche=(o)=>`<span class="pl-coche${o?' oui':''}">${o?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><path d="M5 12l5 5 9-10"/></svg>':''}</span>`;
const droite=(titre,sous,corps,bouton)=>`<h2>${titre}</h2><p class="gs-sous-titre">${sous}</p><div class="gs-corps">${corps}</div>`;

const OK='<svg class="fr-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"><path d="M5 12l5 5 9-10"/></svg>';
const cas=({i,nom,prix='',c='',ou=''})=>`<button type="button" class="fr-case ${c}">${c.includes('eu')?`<i class="pl-ico">${OK}</i>`:ico(i)}<span><b>${nom}</b>${c.includes('eu')?'':`<small>${prix}${ou}</small>`}</span></button>`;
const camp=`<i class="fr-ou">${I['repos/campement']}</i>`, marche=`<i class="fr-ou">${I['marchand/panier']}</i>`;
const colonne=(tete,cases,c='')=>`<section class="fr-rang ${c}"><header>${tete}</header>${cases.join('')}</section>`;

const EPINGLE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 21.500c-4.500-5-7-8.500-7-12a7 7 0 0 1 14 0c0 3.500-2.500 7-7 12Z"/><circle cx="12" cy="9.500" r="2.500"/></svg>';
const SABLIER='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M6 3h12M6 21h12M7.500 3v3.500c0 2.500 4.500 3.500 4.500 5.500s-4.500 3-4.500 5.500V21M16.500 3v3.500c0 2.500-4.500 3.500-4.500 5.500s4.500 3 4.500 5.500V21"/></svg>';
const chez=(t,e)=>`<span class="q-lieu">${e?I.ecus[e]:t==='Votre camp'?I['repos/campement']:EPINGLE}${t}</span>`;
if(!document.getElementById('q-css')) document.head.insertAdjacentHTML('beforeend',`<style id="q-css">
.q-tete{display:flex;align-items:center;gap:calc(22*var(--u));padding:calc(14*var(--u)) calc(24*var(--u));background:rgba(var(--gs-fond),.9);font:700 max(17px,calc(30*var(--u)))/1 "Alegreya Sans",sans-serif;color:var(--gs-os)}
.q-tete b{font:500 max(18px,calc(30*var(--u)))/1 Alegreya,serif;white-space:nowrap}.q-tete>span{display:flex;align-items:center;gap:calc(12*var(--u));white-space:nowrap}
.q-pas{flex:1;display:flex;gap:calc(5*var(--u))}.q-pas i{flex:1;height:calc(16*var(--u));min-height:8px;background:#ffffff26}.q-pas i.eu{background:var(--gs-or)}
.q-tete .loin b,.q-tete .loin .pl-chev{opacity:.6}
.q-outils{display:flex;justify-content:space-between;align-items:center;margin:calc(20*var(--u)) 0 calc(12*var(--u))}
.q-solde{display:flex;align-items:center;gap:calc(10*var(--u));font:700 max(18px,calc(32*var(--u)))/1 "Alegreya Sans",sans-serif;color:var(--gs-os)}
.q-solde .pl-ico{width:max(24px,calc(38*var(--u)));height:max(24px,calc(38*var(--u)))}
.q-grille{display:grid;grid-template-columns:1fr 1fr;gap:calc(7*var(--u)) calc(12*var(--u));grid-auto-flow:column;grid-template-rows:repeat(7,auto)}
.q-l{box-sizing:border-box;width:100%;display:flex!important;align-items:center;gap:calc(14*var(--u));min-height:calc(62*var(--u));padding:calc(6*var(--u)) calc(18*var(--u))!important;margin:0;background:rgba(var(--gs-fond),.92)!important;border:calc(3*var(--u)) solid transparent!important;text-align:left;color:var(--gs-os)}
.q-l b{flex:1;font:500 max(16px,calc(25*var(--u)))/1.12 Alegreya,serif;color:var(--gs-os)}
.q-l em{font:700 max(16px,calc(25*var(--u)))/1 "Alegreya Sans",sans-serif;font-style:normal;white-space:nowrap}
.q-l u{flex:none;width:1.5em;text-decoration:none;font:700 max(14px,calc(20*var(--u)))/1 "Alegreya Sans",sans-serif;color:var(--gs-os-2)}
.q-l.la{border-color:var(--gs-or)!important;background:var(--gs-choisi) border-box,rgba(var(--gs-fond),.95)!important;box-shadow:0 0 calc(18*var(--u)) var(--gs-eclat)}
.q-l.tard b,.q-l.tard em{color:var(--gs-os-2)}
.q-l.rang{border-color:#ffffff40!important}.q-l.rang svg{width:max(16px,calc(26*var(--u)))}.q-l.rang .fin{display:flex;align-items:center;gap:calc(8*var(--u))}.q-l.rang .fin svg{color:var(--gs-or)}
.q-objets{display:grid;gap:calc(7*var(--u))}
.q-o{min-height:calc(82*var(--u))}.q-o b{flex:1.15}
.q-lieu{flex:1;display:flex;align-items:center;gap:calc(12*var(--u));font:600 max(15px,calc(23*var(--u)))/1.15 "Alegreya Sans",sans-serif;color:var(--gs-os)}
.q-lieu>svg{flex:none;width:max(20px,calc(30*var(--u)));height:max(22px,calc(34*var(--u)));color:var(--gs-or)}
.q-o em{min-width:calc(76*var(--u));text-align:right}
.q-titre{display:flex;align-items:center;gap:calc(12*var(--u));margin:calc(20*var(--u)) 0 calc(10*var(--u));font:500 max(18px,calc(29*var(--u)))/1 Alegreya,serif;color:var(--gs-os)}
.gs-panneau .q-etal{padding:0 calc(32*var(--u))}.q-etal .q-lieu{--n:1}.q-etal>div{display:grid;grid-template-columns:1fr auto;align-items:center;padding:calc(12*var(--u)) 0;border-bottom:1px solid #ffffff1a}.q-etal em{font:700 max(16px,calc(25*var(--u)))/1 "Alegreya Sans",sans-serif;font-style:normal}
.q-etal .ferme em{opacity:.6}
@media (max-width:899px){.q-grille{grid-template-columns:1fr;grid-auto-flow:row;grid-template-rows:none;padding-bottom:90px}.q-objets{padding-bottom:0}.q-tete{flex-wrap:wrap}.q-pas{order:9;flex:1 0 100%}.q-tete .loin{margin-left:auto}.q-l{min-height:46px}
.q-o{flex-wrap:wrap}.q-o b{flex:1 1 60%}.q-o .q-lieu{order:9;flex:1 0 100%;padding-left:40px;margin-top:-2px}}
</style>`);
const ongl=(k)=>{ const o=page.querySelector('.gs-onglets'); const b=[...o.querySelectorAll('button')]; if(b.length<4){ const n=b[2].cloneNode(true); n.textContent='Achats'; b[2].after(n) }
 o.querySelectorAll('button').forEach((x,i)=>{ x.classList.toggle('tenu',i===k); x.setAttribute('aria-pressed',i===k) }) };
const panneau=(t,sous,corps,pied)=>{ const d=page.querySelector('.gs-a-droite .gs-panneau'); d.innerHTML=`<h2>${t}</h2><p class="gs-sous-titre">${sous}</p><div class="gs-corps">${corps}</div>`; page.querySelectorAll('.fr-achat,.fr-auto').forEach((x)=>x.remove()); (innerWidth<900?page:d).insertAdjacentHTML('beforeend',pied) };
if(quoi==='plan'){
 ongl(2);
 const T=[['Infatigable',100],['Résistance à l’alcool',50],['Divertissement (Narration)',50],['Intimidation',50],['Survie en extérieur',50],['Perception',50],['Musicien (Tambour)',50],['Force Mentale',125],['Escalade',75],['Résistance',75],['Pari',75],['Langue (Bataille)',75]];
 let reste=150;
 page.querySelector('.gs-en-tete').innerHTML=`<div class="q-tete"><span>${chev(2)}<b>Soldat</b></span><div class="q-pas">${Array.from({length:12},(_,i)=>`<i class="${i<4?'eu':''}"></i>`).join('')}</div><span class="loin">${chev(3)}<b>Sergent</b></span></div>`;
 const file=[...T.slice(0,8)];
 page.querySelector('.gs-page').innerHTML=`<div class="q-outils"><span class="q-solde">${px(150)}</span><div class="gs-modes"><button type="button" class="tenu" aria-pressed="true">Conseillé</button><button type="button">Tout</button></div></div>
 <div class="q-grille" style="grid-template-rows:repeat(5,auto)">${file.map(([n,c],i)=>{ const ok=(reste-=c)>=0; return `<button type="button" class="q-l ${i?'':'la'} ${ok?'':'tard'}"><u>${i+1}</u><b>${n}</b><em>${px(c)}</em></button>` }).join('')}<button type="button" class="q-l rang tard">${chev(3)}<b>Sergent</b><em class="fin">${px(100)}${SABLIER}1</em></button></div>`;
 panneau('Infatigable','Talent',`<p>Il tient plus longtemps avant d’être à bout de souffle.</p>`,`<button type="button" class="gs-appel fr-achat" style="width:100%"><span>Apprendre, 100 <span style="font:800 .8em 'Alegreya Sans',sans-serif">XP</span></span></button>`);
}
if(quoi==='achats'||quoi==='auto'){
 const auto=quoi==='auto'; ongl(3);
 const o=(i,n,p,t,e,c='')=>`<button type="button" class="q-l q-o ${c}">${ico(i)}<b>${n}</b>${chez(t,e)}<em>${p}</em></button>`;
 page.querySelector('.gs-en-tete').innerHTML=`<div class="q-tete"><span>${ico('Bourse')}${pieces(auto?9:14,auto?6:0,8)}</span></div>`;
 page.querySelector('.gs-page').innerHTML=`<div class="q-titre">${chev(2)}Soldat</div><div class="q-objets">
 ${o('objet/cuirasse','Chemise de mailles',pieces(9),'Votre camp','','la')}
 ${o('objet/bouclier','Bouclier',pieces(2),'Votre camp','')}
 ${o('objet/cuirasse','Plastron',pieces(18),'Quartier Nain','marteau-de-sigmar','cher')}</div>
 <div class="q-titre">${chev(3)}Sergent</div><div class="q-objets">
 ${o('objet/arme','Épée à deux mains',pieces(6),'Les Baraquements','','tard')}
 ${o('objet/cuirasse','Brassards',pieces(18),'Quartier Nain','marteau-de-sigmar','tard cher')}
 ${o('objet/cuirasse','Jambières',pieces(20),'Quartier Nain','marteau-de-sigmar','tard cher')}</div>`;
 panneau('Chemise de mailles','Armure flexible',`<dl class="gs-faits"><div><dt>Armure</dt><dd><span class="fr-de">1</span> 2</dd></div><div><dt>Protège</dt><dd>Corps</dd></div><div><dt>Encombrement</dt><dd>2</dd></div></dl><h3>Où la trouver</h3><div class="q-etal"><div>${chez('Votre camp')}<em>${pieces(9)}</em></div><div>${chez('Les Baraquements')}<em>${pieces(8)}</em></div><div class="ferme">${chez('Quartier Nain','marteau-de-sigmar')}<em>${pieces(12)}</em></div></div>`,
  auto?`<p class="fr-auto">${ico('Bourse')}Il l’achètera à la fin de la semaine.</p>`:`<button type="button" class="gs-appel fr-achat" style="width:100%"><span>Acheter, ${pieces(9)}</span></button>`);
}
if(quoi==='troupe'){
 page.className='gs-chrome gs-ecran gs-comptoir';
 page.innerHTML=`<header><h1>Les mercenaires de Mordheim</h1><div class="gs-modes"><button type="button">La bande</button><button type="button" class="tenu" aria-pressed="true">Leurs besoins</button></div><nav class="gs-outils"><button type="button" class="gs-outil"><kbd class="gs-touche">Échap</kbd>Fermer</button></nav></header>
 <div class="gs-etal"><div class="gs-rayons"><h3>Prêts à passer de rang</h3><div class="pl-tuiles">
  ${rang({avant:chev(2,'pret'),nom:'Gotsche Seig',sous:`<small class="pl-lieu">${SABLIER}1</small>`,fin:`<span class="pl-ronds">${rond(1)}</span>`})}</div><h3 style="margin-top:calc(18*var(--u))">Votre camp</h3><div class="pl-tuiles">
  ${rang({i:'objet/cuirasse',nom:'Chemise de mailles',fin:pieces(9),sous:`<span class="pl-ronds" style="margin-top:4px">${rond(1)}${rond(2)}</span>`,c:'la'})}
  ${rang({i:'objet/armure',nom:'Calotte de cuir',fin:pieces(1),sous:`<span class="pl-ronds" style="margin-top:4px">${rond(1)}${rond(2)}${rond(3)}${rond(4)}</span>`})}
  ${rang({i:'objet/cuirasse',nom:'Cotte de mailles',fin:pieces(12),sous:`<span class="pl-ronds" style="margin-top:4px">${rond(0)}</span>`})}
  ${rang({i:'objet/bouclier',nom:'Bouclier',fin:pieces(2),sous:`<span class="pl-ronds" style="margin-top:4px">${rond(1)}</span>`})}</div>
  <h3 style="margin-top:calc(18*var(--u))">Les Baraquements</h3><div class="pl-tuiles">
  ${rang({i:'objet/arbalete',nom:'Arbalète',fin:pieces(10),sous:`<span class="pl-ronds" style="margin-top:4px">${rond(3)}${rond(4)}</span>`,c:''})}</div>
  </div></div>
 <div class="gs-vis-a-vis"><aside class="gs-panneau"><h2>Chemise de mailles</h2><div class="gs-corps"><h3>Qui la veut</h3>${[[2,'Ortolphus Bardtheimer',15,0],[1,'Gotsche Seig',4,8]].map(([k,n,o,a])=>`<div class="gs-essai">${RONDS[k]}<span class="gs-elu"><b>${n}</b><small>${o<9?'Il lui manque '+(pieces(4,12)):'Il peut la payer'}</small></span><span class="${o<9?'manque':''}" style="font:700 max(16px,calc(24*var(--u))) 'Alegreya Sans',sans-serif">${pieces(o,a)}</span></div>`).join('')}<h3>Où la trouver</h3><div class="pl-ou"><div>${lieu('repos/campement','Votre camp')}${pieces(9)}</div></div></div></aside><div class="gs-conclure"><button type="button" class="gs-appel" style="width:100%"><span>Aller à la forge</span></button></div></div>`;
}
if(quoi==='marchand'){
 page.className='gs-chrome gs-ecran gs-comptoir';
 page.innerHTML=`<header><h1>La forge du camp</h1><div class="gs-modes"><button type="button" class="tenu" aria-pressed="true">Acheter</button><button type="button">Vendre</button><button type="button">Réparer</button></div><div class="gs-bourse"><i>${ico('Bourse')}</i><b>${pieces(64,0,8)}</b></div><nav class="gs-outils"><button type="button" class="gs-outil"><kbd class="gs-touche">Échap</kbd>Sortir</button></nav></header>
 <div class="gs-etal"><div class="gs-onglets"><button type="button" class="tenu" aria-pressed="true">${I['marchand/panier']}Recommandé <em>4</em></button><button>Corps à corps</button><button>Tir</button><button>Munitions</button><button>Boucliers</button><button>Armures</button></div><div class="gs-rayons"><div class="pl-tuiles">
  ${rang({i:'objet/cuirasse',nom:'Chemise de mailles',fin:pieces(9),sous:`<span class="pl-ronds" style="margin-top:4px">${rond(1)}${rond(2)}</span>`,c:'la'})}
  ${rang({i:'objet/armure',nom:'Calotte de cuir',fin:pieces(1),sous:`<span class="pl-ronds" style="margin-top:4px">${rond(1)}${rond(2)}${rond(3)}${rond(4)}</span>`})}
  ${rang({i:'objet/cuirasse',nom:'Cotte de mailles',fin:pieces(12),sous:`<span class="pl-ronds" style="margin-top:4px">${rond(0)}</span>`})}
  ${rang({i:'objet/bouclier',nom:'Bouclier',fin:pieces(2),sous:`<span class="pl-ronds" style="margin-top:4px">${rond(1)}</span>`})}</div></div></div>
 <div class="gs-vis-a-vis"><aside class="gs-panneau"><h2>Chemise de mailles</h2><div class="gs-corps"><h3>Vous l’offrez à</h3>${[[1,'Gotsche Seig','Porte une veste de cuir','+2',1],[2,'Ortolphus Bardtheimer','Porte une veste de cuir','+2',1],[0,'Fridelinus Jodokus','Porte un plastron','=',0],[3,'Heimann Krebs','Porte une veste de cuir','+2',0]].map(([k,n,t,g,o])=>`<button type="button" class="gs-essai${o?' tenu':''}">${RONDS[k]}<span class="gs-elu"><b>${n}</b><small>${t}</small></span><span class="gs-chiffre"><em class="${g==='='?'':'mieux'}">${g}</em><small>Armure</small></span>${coche(o)}</button>`).join('')}</div></aside><div class="gs-conclure"><p>Il vous restera ${pieces(46,0,8)}</p><button type="button" class="gs-appel" style="width:100%"><span>Acheter 2, ${pieces(18)}</span></button></div></div>`;
}
}
