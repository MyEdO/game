/* Le kit des images d'intention (#3935, #4411) : le fond commun (dessin du décor, textures, ferrures) et la définition
   unique de chaque pièce d'interface, quel que soit le socle de la page. Cotes, teintes et signatures :
   `../kit.md`. Se charge avant tout socle. Maquette hors du jeu. */
/* ───────── le fond commun : dessin du décor, textures, ferrures ───────── */
const NS = 'http://www.w3.org/2000/svg';
const W = 1280, H = 720;
const el = (hote, tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; hote.appendChild(e); return e; };
const alea = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const melange = (c1, c2, t) => { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); const a = p(c1), b = p(c2); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const svgUrl = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
document.documentElement.style.setProperty('--tex-bois', svgUrl(`<svg xmlns='${NS}' width='600' height='300'><filter id='f' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.006 0.22' numOctaves='4' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.55  0 0 0 0 0.42  0 0 0 0 0.30  0.9 0.9 0.9 0 -0.75'/></filter><rect width='100%' height='100%' fill='#c9a57a'/><rect width='100%' height='100%' filter='url(#f)'/></svg>`));
document.documentElement.style.setProperty('--tex-parchemin', svgUrl(`<svg xmlns='${NS}' width='500' height='400'><filter id='a' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.012' numOctaves='4' seed='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.45  0 0 0 0 0.32  0 0 0 0 0.16  0.9 0.9 0.9 0 -0.95'/></filter><filter id='b' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' seed='5' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35  0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0.22 0'/></filter><rect width='100%' height='100%' fill='#fff'/><rect width='100%' height='100%' filter='url(#a)'/><rect width='100%' height='100%' filter='url(#b)'/></svg>`));
const S = document.getElementById('scene');
const defs = el(S, 'defs');
const grad = (id, stops, attrs = { x1: 0, y1: 0, x2: 0, y2: 1 }, type = 'linearGradient') => { const g = el(defs, type, { id, ...attrs }); stops.forEach(([o, c, a]) => el(g, 'stop', { offset: o, 'stop-color': c, 'stop-opacity': a ?? 1 })); return g; };
const ferrures = '<i class="ferrure hg"></i><i class="ferrure hd"></i><i class="ferrure bg"></i><i class="ferrure bd"></i>';
/* les flous et les dégradés d'écran que les décors appellent par `url(#…)` */
for (const [id, d] of [['f1', .8], ['f2', 2], ['f4', 4], ['f6', 6], ['f8', 8], ['f18', 18]]) el(el(defs, 'filter', { id, x: '-40%', y: '-40%', width: '180%', height: '180%' }), 'feGaussianBlur', { stdDeviation: d });
grad('vignette', [[.5, '#000', 0], [.82, '#000', .4], [1, '#000', .8]], { cx: .5, cy: .44, r: .74 }, 'radialGradient');
grad('haut', [[0, '#000', .6], [1, '#000', 0]]);
grad('bas', [[0, '#000', 0], [1, '#000', .85]]);

/* ───────── les pièces : une définition chacune, publiées sur `globalThis` (`../kit.md` § 5) ───────── */
{
  /* l'icône du catalogue (`src/data/schemas/icons`) que dessine chaque pictogramme des maquettes, par son nom */
  const ICONE = {
    attaque: 'action/attaquer', defensive: 'drapeau/posture-defensive', sort: 'action/incanter',
    focaliser: 'drapeau/focalisation', competence: 'action/tester', poser: 'action/poser',
    armes: 'action/changer-d-arme', fin: 'interface/fin-du-tour', annuler: 'interface/revenir',
    pause: 'interface/pause', journal: 'navigation/compendium', systeme: 'interface/reglages', epee: 'objet/arme',
    croix: 'interface/fermer', munition: 'objet/munition', objet: 'objet/divers', monter: 'action/monter-en-selle',
    servir: 'action/servir-l-engin', pousser: 'melee/pousser', aTerre: 'etat/a-terre', sortie: 'interface/sortir',
    route: 'scenario/voyage', lit: 'repos/lit', chope: 'repos/chope', bulle: 'journal/dialogue',
    des: 'navigation/des', soin: 'journal/soin', scalpel: 'medical/scalpel', porte: 'outil-de-carte/porte',
    tente: 'repos/campement', oeil: 'interface/oeil', carte: 'expedition/cartographie', arc: 'action/tirer',
    ciel: 'meteo/couvert', sommeil: 'navigation/repos', feu: 'feu/flamme', vivres: 'ressource/vivres',
    flocon: 'meteo/neige', bol: 'repos/ragout', fer_a_cheval: 'voyage/en-selle', bourse: 'ressource/bourse',
    balance: 'interface/balance', bouclier: 'objet/bouclier', enclume: 'navigation/atelier',
    livre: 'navigation/compendium', pieces: 'marchand/pieces', cible: 'action/viser', poing: 'melee/poing',
    plus: 'interface/ajouter', moins: 'interface/retirer', ancre: 'voyage/ancre', sablier: 'temps/heure',
    noeud: 'ressource/destin', lune: 'temps/nuit', ville: 'scenario/ville', fer: 'voyage/en-selle',
    cle: 'interface/cle', coche: 'interface/fait', goutte: 'etat/hemorragique', botte: 'voyage/a-pied',
    reseau: 'navigation/en-ligne', roue: 'voyage/roue', soleil: 'meteo/beau', pluie: 'meteo/pluie',
    brume: 'meteo/brume', vent: 'nautique/vent', barre: 'action/tenir-la-barre', canon: 'objet/canon',
    voile: 'voyage/navire-a-voile', etoile: 'interface/etoile', couronne: 'objet/couronne',
    cordage: 'nautique/cordage', marmite: 'repos/marmite', chant: 'son/musique', coque: 'nautique/coque',
    dresse: 'voyage/dresse', nerveux: 'voyage/nerveux', tonneau: 'objet/tonneau', loupe: 'interface/rechercher',
    plume: 'interface/editer', fuite: 'melee/fuir', coeur: 'ressource/resilience', gauche: 'interface/precedent',
    droite: 'interface/suivant', disque: 'fichier/enregistrer', jouer: 'interface/jouer', note: 'fichier/note',
    palette: 'outil-de-carte/peindre', epi: 'marchand/grain', masque: 'objet/masque', chevron_d: 'interface/suivant',
    chevron_g: 'interface/precedent', de20: 'navigation/des', cadenas: 'interface/verrou', panier: 'marchand/panier',
    ballot: 'marchand/ballot', charrette: 'voyage/charrette', navire: 'voyage/navire-a-voile',
    deplacer: 'ressource/mouvement', marteau: 'objet/marteau', equipage: 'nautique/equipage',
    planches: 'voyage/reparer', joyau: 'scenario/tresor', moitie: 'interface/partiel', main: 'objet/main',
    sac: 'objet/sac', habit: 'objet/cape', lettre: 'fichier/lettre', de: 'navigation/des', baton: 'objet/baton',
    dague: 'objet/dague', fiole: 'objet/consommable', jambe: 'medical/jambe', parchemin: 'fichier/document',
    selection: 'outil-de-carte/selection', terrain: 'outil-de-carte/peindre', hauteur: 'outil-de-carte/hauteur',
    murs: 'outil-de-carte/mur', volee: 'outil-de-carte/volee', crenelage: 'outil-de-carte/crenelage',
    decor: 'outil-de-carte/decor', personnage: 'outil-de-carte/personnage', baliste: 'action/servir-l-engin',
    depart: 'outil-de-carte/depart', zone: 'outil-de-carte/zone', gomme: 'outil-de-carte/gomme',
    epingle: 'outil-de-carte/epingle', chemin: 'outil-de-carte/chemin', copier: 'fichier/copier',
    coller: 'fichier/coller', dupliquer: 'fichier/dupliquer', refaire: 'interface/refaire',
    couches: 'outil-de-carte/couches',
  };
  /* le dessin du catalogue d'un pictogramme des maquettes, que `Kit.picto` trace */
  const dessin = (nom) => Kit.ICON_DEFS[ICONE[nom]].svg;

  /* les bustes : silhouette de la teinte du camp, détails sombres `.s`, clairs `.c` */
  const BASE = '<path d="M14 90c0-18 8-26 20-28l-2-8c-6-5-8-16-4-24 4-7 18-7 22 0 4 8 2 19-4 24l-2 8c12 2 20 10 20 28z"/>';
  const BUSTES = {
    ilyanwe: '<path d="M16 90c0-17 7-25 19-27l-2-8c-6-5-8-15-5-23 3-8 19-8 22 0 3 8 1 18-5 23l-2 8c12 2 19 10 19 27z"/><path d="M25 37l-10-10 10 3zM53 37l10-10-10 3z"/><path d="M21 41c-3-17 5-30 18-30s21 13 18 30c4 10 5 23 3 36l-9-7c2-10 1-21-3-28-4-5-14-5-18 0-4 7-5 18-3 28l-9 7c-2-13-1-26 3-36z" class="s"/>',
    berta: '<path d="M14 90c0-18 8-26 20-28l-2-8c-6-5-8-16-4-24 4-7 18-7 22 0 4 8 2 19-4 24l-2 8c12 2 20 10 20 28z"/><path d="M24 31c0-12 7-19 15-19s15 7 15 19c-10-5-20-5-30 0z" class="s"/><path d="M52 33c7 9 7 22 2 33l-6-3c4-10 4-19-1-27z" class="s"/>',
    gobelin: '<path d="M18 90c0-14 8-20 17-22l-1-5c-8-4-11-13-8-21 3-8 23-8 26 0 3 8 0 17-8 21l-1 5c9 2 17 8 17 22z"/><path d="M27 45L5 34l20 21zM51 45l22-11-20 21z"/><path d="M24 47c-2-16 5-27 15-31 10 4 17 15 15 31-10-6-20-6-30 0z" class="s"/>',
    orc: '<path d="M4 90c0-22 11-30 25-32l-1-6c-8-5-11-17-7-26 4-9 32-9 36 0 4 9 1 21-7 26l-1 6c14 2 25 10 25 32z"/><path d="M21 33c7-6 29-6 36 0l-3 5c-9-4-21-4-30 0z" class="s"/><path d="M29 54l-2-11 6 8zM49 54l2-11-6 8z" class="c"/>',
    cheval: '<path d="M10 90c0-24 6-38 18-46l-6-20 9 6c4-8 10-12 18-12l2-12 7 13c8 6 13 16 14 28l-12 10-8-10c-4 6-5 14-3 22l6 21z"/><path d="M33 22c-2 14 0 26 6 36l-9 6c-6-12-7-26-3-40z" class="s"/>',
    bjorn: BASE + '<path d="M24 31c0-12 7-19 15-19s15 7 15 19c-10-5-20-5-30 0z" class="s"/>',
    mira: BASE + '<path d="M22 40c-3-17 5-29 17-29s20 12 17 29c4 10 4 22 2 33l-8-6c2-10 1-20-3-27-4-5-12-5-16 0-4 7-5 17-3 27l-8 6c-2-11-2-23 2-33z" class="s"/>',
    aldric: BASE + '<path d="M25 30c0-11 6-18 14-18s14 7 14 18c-9-4-19-4-28 0z" class="s"/><path d="M25 27c9-4 19-4 28 0v5c-9-4-19-4-28 0z" class="c"/>',
    greta: BASE + '<circle cx="39" cy="8" r="6.500" class="s"/><path d="M24 33c-1-13 6-21 15-21s16 8 15 21c-4-7-9-10-15-10s-11 3-15 10z" class="s"/>',
    hote: BASE + '<path d="M22 34c-2-14 6-23 17-23s19 9 17 23c-3-8-9-12-17-12s-14 4-17 12z" class="s"/><circle cx="39" cy="9" r="5" class="s"/>',
    docteur: BASE + '<path d="M21 28h36l-3 6H24zM27 28c0-11 5-17 12-17s12 6 12 17z" class="s"/>',
    brasseur: '<path d="M8 90c0-20 10-27 24-29l-1-7c-7-5-9-17-5-25 4-8 22-8 26 0 4 8 2 20-5 25l-1 7c14 2 24 9 24 29z"/><path d="M25 30c0-10 6-16 14-16s14 6 14 16c-9-3-19-3-28 0z" class="s"/>',
    batelier: BASE + '<path d="M18 30h42l-2 5H20zM25 30c1-12 6-18 14-18s13 6 14 18z" class="s"/>',
    cocher: BASE + '<path d="M17 27h44v4H17zM27 27V13h24v14z" class="s"/>',
    drapier: BASE + '<path d="M22 31c0-13 8-20 17-20s17 7 17 20c-5-5-11-7-17-7s-12 2-17 7z" class="s"/><path d="M22 30h34v4H22z" class="s"/>',
    gustav: '<path d="M6 90c0-21 11-28 25-30l-1-6c-8-5-10-18-6-27 4-9 26-9 30 0 4 9 2 22-6 27l-1 6c14 2 25 9 25 30z"/><path d="M24 30c1-4 3-7 6-9-3 4-4 7-4 11zM54 30c-1-4-3-7-6-9 3 4 4 7 4 11z" class="s"/><path d="M30 48c6 4 12 4 18 0-2 6-16 6-18 0z" class="s"/>',
    astrid: BASE + '<path d="M21 26c1-9 9-15 20-14 9 1 15 6 14 13-11-3-23-3-34 1z" class="s"/><path d="M23 34c-1 8 0 16 2 22l5-3c-2-7-2-13 0-19zM55 34c1 8 0 16-2 22l-5-3c2-7 2-13 0-19z" class="s"/>',
    /* les voyageurs à recruter de la nouvelle partie */
    kirsten: BASE + '<path d="M23 36c-3-15 5-25 16-25s19 10 16 25l-3 8c1-9-1-17-4-20-5-4-13-4-18 0-3 3-5 11-4 20z" class="s"/>',
    harbull: '<path d="M16 90c0-15 8-21 19-23l-1-6c-8-4-11-14-7-22 4-8 20-8 24 0 4 8 1 18-7 22l-1 6c11 2 19 8 19 23z"/><path d="M24 40c-3-13 4-22 15-22s18 9 15 22c-2-7-8-10-15-10s-13 3-15 10z" class="s"/>',
    sigrid: BASE + '<path d="M22 34c-2-14 6-23 17-23s19 9 17 23c-3-8-9-12-17-12s-14 4-17 12z" class="s"/><path d="M36 13h6v12h-6zM31 17h16v4H31z" class="c"/>',
    malmir: '<path d="M16 90c0-17 7-25 19-27l-2-8c-6-5-8-15-5-23 3-8 19-8 22 0 3 8 1 18-5 23l-2 8c12 2 19 10 19 27z"/><path d="M25 37l-10-10 10 3zM53 37l10-10-10 3z"/><path d="M24 30c0-12 7-19 15-19s15 7 15 19c-10-5-20-5-30 0z" class="s"/>',
    /* les possessions : le navire, la bête, le véhicule */
    navire: '<path d="M6 66h66l-9 17H16z"/><path d="M37 12h4v54h-4z"/><path d="M13 23c17 5 35 5 52 0 3 12 3 25-1 35-17 5-33 5-50 0-4-10-4-23-1-35z"/><path d="M41 12l14 4-14 4z"/>',
    mule: '<path d="M18 90c0-20 5-33 13-41-6-8-8-17-6-27l-7-18 11 13c3-2 6-3 10-3s7 1 10 3l10-13-6 18c2 10 0 19-6 27 8 8 14 21 14 41z"/><path d="M33 22c2 8 2 16 0 24M45 22c-2 8-2 16 0 24" stroke="#1c1410" stroke-width="2" fill="none"/>',
    charrette: '<path d="M8 30h54l6 8v20H8z"/><path d="M62 44h14v4H62z"/><circle cx="26" cy="66" r="15" fill="none" stroke="#2a1f17" stroke-width="5"/><path d="M26 51v30M11 66h30M15.500 55.500l21 21M36.500 55.500l-21 21" stroke="#2a1f17" stroke-width="2.500"/>',
    /* le héros qui se dessine : au trait de sanguine, avec ses repères */
    esquisse: '<path d="M14 90c0-18 8-26 20-28l-2-8c-6-5-8-16-4-24 4-7 18-7 22 0 4 8 2 19-4 24l-2 8c12 2 20 10 20 28"/><path d="M21 26c1-9 9-15 20-14 9 1 15 6 14 13-11-3-23-3-34 1z" class="s"/><path d="M39 2v88M10 42h58" class="repere"/>',
  };
  /* Wanda, voyageuse à recruter, porte le buste de Mira */
  BUSTES.wanda = BUSTES.mira;
  const CAMP = { hote: 'pnj', docteur: 'pnj', brasseur: 'pnj', batelier: 'pnj', cocher: 'pnj', drapier: 'pnj', gustav: 'pnj', esquisse: 'esquisse' };
  const MATIERE = { heros: 'laiton', esquisse: 'laiton', ennemi: 'fer', pnj: 'fer' };
  /* `taille` : menu, petit, moyen, grand, maitre, affiche ; sans `genre`, la place est libre */
  const portrait = (genre, { camp = CAMP[genre] ?? 'heros', taille = 'moyen', choisi = false, classe = '', style = '' } = {}) => `<div class="portrait ${genre ? `${MATIERE[camp]} ${camp}` : 'fer vide'} ${taille}${choisi ? ' choisi' : ''} ${classe}" data-primitive="portrait" style="${style}"><div>${genre ? `<svg viewBox="0 0 78 90" preserveAspectRatio="xMidYMax slice">${BUSTES[genre]}</svg>` : Kit.picto(dessin('plus'), 26)}</div></div>`;

  /* le bouton rond : `contenu` = nom de pictogramme ou chiffre ; `taille` menu, petit, moyen, grand, maitre ; le pictogramme suit */
  const ROND = { menu: 11, petit: 18, moyen: 20, grand: 24, maitre: 44 };
  const rond = (contenu, taille = 'moyen', { ferme = false, arme = false, survol = false } = {}) => `<div class="bouton-rond ${ferme ? 'fer ferme' : 'laiton'} ${taille}${arme ? ' arme' : ''}${survol ? ' survol' : ''}" data-primitive="rond"><div>${ICONE[contenu] ? Kit.picto(dessin(contenu), ROND[taille]) : `<b>${contenu}</b>`}</div></div>`;
  /* la plaque : `taille` appel, moyenne, petite, ou geste (la rangée des gestes de la fenêtre du bas, sur trois lignes au
     plus) ; `numero` : sa touche, en tête ; `prix` : un nombre, à droite du libellé, seul au centre sans libellé */
  const plaque = (libelle, { armee = false, fermee = false, survol = false, icone = null, numero = null, prix = null, taille = 'moyenne', classe = '', style = '' } = {}) => `<div class="plaque ${fermee ? 'fer fermee' : 'laiton'} ${taille}${armee ? ' armee' : ''}${survol ? ' survol' : ''} ${classe}" data-primitive="plaque" style="${style}"><div>${numero == null ? '' : `<b class="numero">${numero}</b>`}${icone ? Kit.picto(dessin(icone), 19) : ''}${libelle}${prix ? `<span class="prix chiffres${libelle ? '' : ' seul'}">${prix}</span>` : ''}</div></div>`;
  /* choisir par carte : la plaque haute, un portrait et deux lignes ; `marque` : son étiquette, sur sa ligne sous le texte ;
     `refus` : la bulle de la carte fermée survolée ; `detail` : tout son détail, dans la bulle de son survol */
  const carte = (nom, sous, { armee = false, fermee = false, portrait: buste = '', classe = '', refus = '', detail = '', marque = '' } = {}) => `<div class="plaque ${fermee ? 'fer fermee' : 'laiton'} carte${armee ? ' armee' : ''} ${classe}" data-primitive="carte"><div>${buste}<div class="qui"><div class="n gothique">${nom}</div><div class="c" data-secondaire>${sous}</div></div>${marque ? `<div class="marque-de-carte">${etiquette({ texte: marque })}</div>` : ''}</div>${refus ? raison(refus) : ''}${detail ? raison(detail, { survolee: false }) : ''}</div>`;
  /* l'outil : un rond et son libellé ; `ouvert` : son écran est posé ; `taille` du rond, `grand` hors du jeu */
  const outil = (nom, libelle, { ouvert = false, ferme = false, taille = 'petit' } = {}) => `<div class="outil${ouvert ? ' ouvert' : ''}" data-primitive="outil">${rond(nom, taille, { ferme, arme: ouvert })}<span class="rubrique">${libelle}</span></div>`;
  /* le médaillon à pictogramme : `taille` grand, moyen, petit ; `inerte` : il ne se presse pas ; `vise` : ce qu'il
     désigne est visé */
  const MEDAILLON = { grand: 27, moyen: 20, petit: 15 };
  const medaillon = (nom, { taille = 'grand', ferme = false, inerte = false, vise = false } = {}) => `<div class="medaillon ${ferme || inerte ? 'fer' : 'laiton'} ${taille}${ferme ? ' ferme' : ''}${inerte ? ' inerte' : ''}${vise ? ' vise' : ''}" data-primitive="medaillon"><div>${Kit.picto(dessin(nom), MEDAILLON[taille])}</div></div>`;
  /* les réserves d'un héros : un jeton par réserve, chacun dans sa case de largeur fixe, son icône
     (un pictogramme, ou le portrait de qui la porte) et son disque ; son nom et sa valeur dans la bulle de son survol
     (`survol`), comme les influences du seuil (fiche `user-doctrine-icone-identifie-survol-detaille`) ; `taille` du disque */
  const reserves = (r, taille = 'petit') => `<div class="en-reserve ${taille}" data-primitive="reserves">${r.map(({ valeur, icone, nom, survol = false }) => `<div class="res${valeur ? '' : ' vide'}">${icone}${Kit.disque(valeur, { taille, vide: !valeur })}${survol ? raison(`${nom} : ${valeur}`) : ''}</div>`).join('')}</div>`;
  /* le sceau de cire : `contenu` = nom de pictogramme ou chiffre ; `taille` menu, petit, moyen, grand, maitre ; `etat` reussite, reussite critique ou
     vide ; `de` : le dé dont le chiffre est le jet, écrit dessous */
  const SCEAU = { menu: 12, petit: 15, moyen: 20, grand: 26, maitre: 32 };
  const sceau = (contenu, taille = 'petit', { etat = '', classe = '', de = '' } = {}) => `<div class="sceau ${taille} ${etat}${de ? ' de' : ''} ${classe}" data-primitive="sceau">${ICONE[contenu] ? Kit.picto(dessin(contenu), SCEAU[taille]) : `<b>${contenu}</b>`}${de ? `<i>${de}</i>` : ''}</div>`;
  /* le ruban : le titre d'un cadre, centré sur son `left` */
  const ruban = (texte, { style = '' } = {}) => `<div class="ruban gothique" data-primitive="ruban" style="${style}">${texte}</div>`;
  /* le cadre de chêne ferré : géométrie en px (une cote `null` reste à la feuille), `matiere` du fond, `ruban`,
     `tete` : ce qui se pose sur le bord haut ; `piece` : son rôle au relevé du rendu, son `id` sans autre rôle */
  const cadre = (id, x, y, w, h, matiere, contenu, { ruban: titre = null, classe = '', tete = '', piece = id } = {}) => `<div id="${id}" class="cadre bois ${classe}" data-primitive="cadre" data-piece="${piece}" style="${[['left', x], ['top', y], ['width', w], ['height', h]].filter(([, v]) => v != null).map(([k, v]) => `${k}:${v}px`).join(';')}"><div class="fond ${matiere}" data-emplacement="contenu">${contenu}</div>${tete}${ferrures}${titre ? ruban(titre) : ''}</div>`;
  /* une rangée de cartes se lit en liste à partir de quatre, paginée, ou quand ses cartes n'y tiennent pas à 200 de large */
  const ranger = () => document.querySelectorAll('.cartes').forEach((r) => {
    const n = r.querySelectorAll(':scope>.carte').length;
    r.classList.toggle('liste', r.classList.contains('paginee') || n > 3 || r.clientWidth < n * 200 + (n - 1) * 9);
    r.querySelectorAll(':scope>.carte').forEach((c) => {
      c.classList.remove('deux-lignes');
      const l = c.querySelector('.c');
      if (r.classList.contains('liste') && l && l.scrollHeight > 1.5 * parseFloat(getComputedStyle(l).lineHeight)) c.classList.add('deux-lignes');
    });
  });
  /* aucun clou du haut d'un cadre à moins de 12 px de son ruban, queues comprises : le clou se retire */
  const degager = () => document.querySelectorAll('.cadre>.ruban').forEach((r) => {
    const q = r.getBoundingClientRect();
    r.parentElement.querySelectorAll(':scope>.clou[style*="top"]').forEach((c) => { const k = c.getBoundingClientRect(); if (k.right > q.left - 12 && k.left < q.right + 12) c.remove(); });
  });
  /* la bulle reste dans son cadre (dans la vue hors cadre, sous ce qui la rogne) et ne couvre aucun texte libre, pas
     même le libellé de l'élément qu'elle qualifie, ni d'abord un autre contrôle : au-dessus de lui, centrée, puis alignée
     sur son bord droit ou gauche, décalée pour rester dans le cadre ; sinon dessous, de même, puis sous les lignes de texte qui le bordent ; sinon à sa droite, puis à sa
     gauche, centrée sur sa hauteur ; sinon la raison prend la place de
     la ligne secondaire de l'élément refusé (`data-secondaire`) ; sans elle, la bulle peut couvrir un autre contrôle,
     son libellé compris, jamais un texte libre : sans aucune pose, elle porte `data-sans-pose`, que le relevé refuse */
  const poserLesBulles = () => {
    const lignesDe = (e) => [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((n) => { const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()].filter((l) => l.width && l.height); });
    const CONTROLE = '.plaque, .bouton-rond, .champ, .portrait, .jauge, .sceau, .disque, .medaillon, .etiquette.pastille, .facettes .etiquette, .niche';
    const textes = [...document.querySelectorAll('#ui *')].filter((e) => !e.closest('.bulle-refus') && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => ({ e, lignes: lignesDe(e) }));
    const controles = [...document.querySelectorAll(`#ui :is(${CONTROLE})`)];
    document.querySelectorAll('.bulle-refus:not([hidden])').forEach((b) => {
      const refuse = b.parentElement;
      /* l'élément survolé est en vue : ce qui le fait défiler l'y amène */
      refuse.scrollIntoView({ block: 'nearest' });
      const r = refuse.getBoundingClientRect();
      const bord = [...(function* ancetres(a) { for (; a && a.id !== 'ui'; a = a.parentElement) yield a; })(refuse)].filter((a) => a.matches('.cadre') || getComputedStyle(a).overflow !== 'visible')
        .reduce((c, a) => { const q = a.getBoundingClientRect(); return new DOMRect(Math.max(c.left, q.left), Math.max(c.top, q.top), Math.min(c.right, q.right) - Math.max(c.left, q.left), Math.min(c.bottom, q.bottom) - Math.max(c.top, q.top)); }, document.getElementById('ui').getBoundingClientRect());
      const autres = controles.filter((c) => !c.contains(b)).map((c) => c.getBoundingClientRect());
      /* les textes libres : hors de tout contrôle, sauf celui que la bulle qualifie */
      const libres = textes.filter(({ e }) => !e.closest(CONTROLE) || e.closest(CONTROLE).contains(b)).flatMap((t) => t.lignes);
      const libre = (obstacles) => (q, [x, y]) => q.left + x >= bord.left && q.right + x <= bord.right && q.top + y >= bord.top && q.bottom + y <= bord.bottom
        && !obstacles.some((l) => Math.min(l.right, q.right + x) - Math.max(l.left, q.left + x) > 1 && Math.min(l.bottom, q.bottom + y) - Math.max(l.top, q.top + y) > 1);
      /* le décalage de côté qui garde la bulle `q`, déplacée de `x`, dans le cadre */
      const dans = (q, x = 0) => x + Math.max(bord.left + 6 - q.left - x, Math.min(0, bord.right - 6 - q.right - x));
      const cotes = [() => 0, (q) => r.right - q.right, (q) => r.left - q.left];
      const sousLesLignes = (q, x) => Math.max(r.bottom, ...textes.flatMap((t) => t.lignes).filter((l) => l.right > q.left + x && l.left < q.right + x && l.top >= r.bottom - 1 && l.top < r.bottom + 11 + q.height).map((l) => l.bottom));
      const milieu = (q) => (r.top + r.bottom) / 2 - (q.top + q.bottom) / 2;
      const places = [
        ...cotes.map((cote) => ['dessus', (q) => [dans(q, cote(q)), 0]]),
        ...cotes.map((cote) => ['dessous', (q) => [dans(q, cote(q)), r.bottom + 11 - q.top]]),
        /* dessous, passé sous les lignes de texte qui le bordent (l'issue sous le camp) */
        ...cotes.map((cote) => ['dessous', (q) => { const x = dans(q, cote(q)); return [x, sousLesLignes(q, x) + 11 - q.top]; }]),
        ['cote-droit', (q) => [r.right + 11 - q.left, milieu(q)]],
        ['cote-gauche', (q) => [r.left - 11 - q.right, milieu(q)]],
      ];
      const poser = (obstacles) => places.find(([, ou]) => { const q = b.getBoundingClientRect(); return libre(obstacles)(q, ou(q)); });
      const secondaire = refuse.querySelector('[data-secondaire]');
      const pose = poser([...textes.flatMap((t) => t.lignes), ...autres]) ?? (secondaire ? null : poser(libres));
      if (!pose && secondaire) {
        secondaire.textContent = b.textContent;
        secondaire.classList.add('raison-de-refus');
        b.remove();
        refuse.scrollIntoView({ block: 'nearest' });
        return;
      }
      /* aucune pose ne laisse libre tout texte libre : la bulle reste au-dessus, marquée, et le relevé refuse l'état */
      if (!pose) b.dataset.sansPose = '';
      const [nom, ou] = pose ?? places[0];
      const [x, y] = ou(b.getBoundingClientRect());
      b.style.translate = `${x}px ${y}px`;
      if (!nom.startsWith('cote-')) b.style.setProperty('--pointe', `${-x}px`);
      b.classList.add(nom);
    });
  };
  /* les clous d'un meuble (barre, jet, arrêt), ou d'un bandeau de `cases` héros : aux bords et entre deux cases */
  const MEUBLE = [[.0593, .2797, .7203, .9407], [.0593, .2797, .5, .7203, .9407]];
  const clouer = (cases = null) => (cases ? [0, 1].map(() => [.05, ...Array.from({ length: cases - 1 }, (_, k) => (k + 1) / cases), .945]) : MEUBLE)
    .map((ligne, k) => ligne.map((t) => `<i class="clou" data-primitive="clouer" style="left:${(100 * t).toFixed(2)}%;${k ? 'bottom' : 'top'}:3px"></i>`).join('')).join('');
  /* le cartouche : le médaillon de ce dont on parle, son nom et ce qu'il est (`sous`, une ligne ou une liste de lignes) ; `taille` ligne, ou titre : celui de
     l'écran, dans son cadre au coin haut-gauche */
  const cartouche = ({ icone, nom: nomme, sous = '', marque = '', texte = nomme, taille = 'ligne' }) => {
    const deTitre = taille === 'titre';
    const tenu = `${nomme}${marque ? etiquette({ texte: marque, teinte: 'or' }) : ''}`;
    const corps = `${medaillon(icone, deTitre ? { inerte: true } : { taille: 'moyen' })}<div>${deTitre ? `<div class="n gothique" data-texte="${texte}">${tenu}</div>` : nom({ texte: tenu, taille: 'grand', cle: texte })}${[sous].flat().filter(Boolean).map((s) => sousTitre({ texte: s })).join('')}</div>`;
    return deTitre ? cadre('titre', null, null, null, null, 'bois cartouche', corps, { piece: 'cartouche' }) : `<div class="cartouche" data-primitive="cartouche">${corps}</div>`;
  };
  /* le rang d'un personnage : son portrait, son nom (`gothique` : celui qui agit, la taille de son `nom`), `sous` ce qu'il
     est, `corps` sous son nom, `fin` au bout du rang */
  const rang = (genre, { camp, taille = 'moyen', choisi = false, nom: nomme, gothique = '', sous = '', corps = '', fin = '', classe = '' }) => `<div class="rang ${camp === 'ennemi' ? 'ennemi' : ''} ${classe}" data-primitive="rang">${portrait(genre, { camp, taille, choisi })}
    <div class="qui">${gothique ? nom({ texte: nomme, taille: gothique, cle: `rang ${nomme}` }) : `<div class="nom rubrique ombre" data-texte="rang ${nomme}">${nomme}</div>`}${sous ? sousTitre({ texte: sous }) : ''}${corps}</div>${fin}</div>`;
  /* le contenu de chaque place d'un cadre (`cadre/place`), que `rendu.js` pose au rect de sa ligne (`PLACES`) ; une
     place sans contenu n'est pas posée */
  const places = (cadre, contenus) => Object.entries(contenus).filter(([, html]) => html).map(([nom, html]) => `<div class="place" data-primitive="places" data-emplacement="place" data-place="${cadre}/${nom}">${html}</div>`).join('');
  /* la grille d'une colonne (`cadre` : son rôle) : sa tête, son corps qui défile, ses entrées à écarts uniformes, ce
     qui décide au pied du corps (`pied` : une place fixe entre le corps et le geste, que le corps laisse dans tous les
     états), son geste au pied fixe et la note sous lui, chacun à sa place (`cadre/tete`, `cadre/corps`, `cadre/pied`,
     `cadre/geste`, `cadre/note`) ; sans tête, le corps prend aussi sa bande (`cadre/plein`, qu'aucun état ne porte avec
     la tête) ; `liste` : le corps est une liste longue par nature (`defile`) */
  const colonne = (cadre, { tete = '', corps = '', pied = '', geste = '', note = '', liste = false }) => `<div class="colonne" data-primitive="colonne">${places(cadre, { tete, [tete ? 'corps' : 'plein']: corps && defile(corps, 'corps', { liste }), pied, geste, note })}</div>`;
  /* les sections d'un panneau en onglets, sur son bord haut : l'active est le ruban, les autres des plaques ; `cadre` :
     chaque onglet à sa place `cadre/onglet-k`, de même largeur, une section absente (`null`) laisse la sienne vide */
  const onglets = (noms, active, cadre = '') => {
    const onglet = (s) => (s === active ? ruban(s) : plaque(s, { taille: 'petite' }));
    return `<div class="onglets" data-primitive="onglets">${cadre ? places(cadre, Object.fromEntries(noms.map((s, k) => [`onglet-${k + 1}`, s && onglet(s)]))) : noms.map(onglet).join('')}</div>`;
  };
  /* les sections d'un panneau en signets, au bord droit de son registre : `sections` = [{ nom, compte, marque }], le
     signet `ouverte` est de laiton ; `marque` : une règle de la section est modifiée */
  const signets = (sections, ouverte) => `<div class="signets" data-primitive="signets" data-piece="signets">${sections.map(({ nom, compte = null, marque = false }) => `<div class="signet${nom === ouverte ? ` ouvert${nom.length > 12 ? ' serre' : ''}` : ''}"><span class="rubrique">${nom}</span>${marque ? '<i class="cire"></i>' : ''}${compte == null ? '' : `<em class="chiffres">${compte}</em>`}</div>`).join('')}</div>`;
  /* ce qui suit ce qu'il désigne, hors de la table des cadres (`../rendu.js`) : `ancre` survol (aperçu, bulle de refus),
     scene (marque, pastille, poste) ou ancre (liste déroulée, fiche d'un combattant) */
  const mobile = (ancre) => ` data-mobile data-ancre="${ancre}"`;
  /* l'aperçu au survol : son nom, à droite ce qu'il est, son corps ; `vers` : le bord dont la pointe montre l'élément
     survolé (gauche, droite, haut, bas) ; `style` le place */
  /* la table d'un aperçu, à hauteur fixe, qui défile si elle déborde */
  const tableDApercu = (lignes) => defile(`<table>${lignes}</table>`, 'table');
  const apercu = ({ nom: nomme, sous = '', corps = '', vers = 'gauche', style = '' }) => `<div class="apercu parchemin vers-${vers}" data-primitive="apercu" data-piece="apercu"${mobile('survol')} style="${style}"><div class="tete">${nom({ texte: nomme, taille: 'grand' })}${sous ? sousTitre({ texte: sous }) : ''}</div>${corps}</div>`;
  /* la bannière d'issue d'un combat, et sous elle, chacun à sa place (`issue/suite`, `issue/geste`), ce que l'issue
     laisse (`suite`) et sa sortie, une plaque d'appel */
  const issue = (texte, { action = '', suite = '' } = {}) => `<div class="issue-du-combat" data-primitive="issue" data-piece="issue"><div class="banniere"><span class="gothique" data-texte="issue">${texte}</span></div>${places('issue', { suite: suite && `<p class="ombre" data-texte="suite de l'issue">${suite}</p>`, geste: action && plaque(action, { armee: true, taille: 'appel' }) })}</div>`;
  /* le titre d'un panneau, ou d'un écran hors cartouche (`ecran`, la forme du cartouche de titre) ; `cle` : son rôle au relevé */
  const titre = ({ texte, cle = '', ecran = false }) => `<div class="titre${ecran ? ' ecran' : ''} gothique" data-primitive="titre"${cle ? ` data-texte="${cle}"` : ''}>${texte}</div>`;
  /* le nom d'une personne, d'un lieu, d'un objet : `taille` grand, moyen ou petit ; `cle` : son rôle au relevé */
  const nom = ({ texte, taille = 'moyen', cle = '' }) => `<div class="nom-propre ${taille} gothique" data-primitive="nom"${cle ? ` data-texte="${cle}"` : ''}>${texte}</div>`;
  /* ce qu'est ce que nomme le titre ou le nom au-dessus de lui ; `cle` : son rôle au relevé */
  const sousTitre = ({ texte, cle = '' }) => `<div class="sous-titre" data-primitive="sousTitre"${cle ? ` data-texte="${cle}"` : ''}>${texte}</div>`;
  /* l'intertitre d'un bloc, sa note et ce qui se pose à sa fin ; nu : un trait voulu est un `filet()` posé au-dessus */
  const rubrique = ({ texte, note = '', fin = '' }) => `<div class="rub" data-primitive="rubrique">${texte}${note ? ` ${glose({ texte: note })}` : ''}${fin}</div>`;
  /* la ligne libellé-valeur, son libellé en rubrique : `courante`, la valeur à droite ; `empilee`, la valeur dessous ;
     `mesure`, la valeur « x / y » à droite et sa jauge dessous (`dessous`) ; `tabulaire`, la rangée d'un tableau, son
     libellé en entrée. `format` : `texte`, ou `nombre` en chiffres ; `etat` : `somme`, `tombee`, `seuil` ou `grise` ;
     `cle` : le rôle de la valeur au relevé */
  const ligne = ({ libelle, valeur, variante = 'courante', format = 'texte', dessous = '', etat = '', cle = '' }) => {
    const texte = cle ? ` data-texte="${cle}"` : '';
    return variante === 'tabulaire'
      ? `<tr class="libelle-valeur tabulaire${etat ? ` ${etat}` : ''}" data-primitive="ligne"><td>${libelle}</td><td class="valeur ${format}"${texte}>${valeur}</td></tr>`
      : `<div class="libelle-valeur ${variante}${etat ? ` ${etat}` : ''}" data-primitive="ligne">${rubrique({ texte: libelle })}<div class="valeur ${format}"${texte}>${valeur}</div>${dessous}</div>`;
  };
  /* la note : une précision, une aide ; `variante` courante, consigne (ce que le joueur a à faire) ou avertissement (un
     coût, un refus) ; `cle` : son rôle au relevé ; `secondaire` : une raison de refus peut prendre sa place (`poserLesBulles`) */
  const glose = ({ texte, variante = 'courante', cle = '', secondaire = false }) => `<span class="glose ${variante}" data-primitive="glose"${cle ? ` data-texte="${cle}"` : ''}${secondaire ? ' data-secondaire' : ''}>${texte}</span>`;
  /* l'étiquette : `variante` rectangle, pastille ou compte (en chiffres) ; `teinte` or, cire ou fer, sinon au repos ; `valeur` : le
     nombre qui suit le texte */
  const etiquette = ({ texte, variante = 'rectangle', teinte = '', valeur = null }) => `<span class="etiquette ${variante}${teinte ? ` ${teinte}` : ''}" data-primitive="etiquette">${texte}${valeur == null ? '' : `<em>${valeur}</em>`}</span>`;
  /* la puce d'une ligne, de la teinte de son texte : `losange`, ou `coche` (la ligne choisie) */
  const puce = (forme) => (forme === 'coche' ? `<i class="coche" data-primitive="puce">${Kit.picto(dessin('coche'), 15)}</i>` : '<i class="losange" data-primitive="puce"></i>');
  /* la ligne d'une liste, 28 de haut : sa `puce` (`losange`, `coche`) ou sa `marque` (un emplacement : pictogramme,
     portrait, sceau, case) devant le nom ; sa `precision`, sous le nom, la porte à 44 ; `fin` (un emplacement : chiffres,
     étiquette, plaques, raison) au bout ; `choisie` : bordure de laiton ; `refusee` : pâlie ; `cle` : le rôle du nom au
     relevé */
  const ligneDeListe = ({ puce: forme = '', marque = '', nom, precision = '', fin = '', choisie = false, refusee = false, cle = '' }) => `<div class="ligne-de-liste${precision ? ' a-precision' : ''}${choisie ? ' choisie' : ''}${refusee ? ' refusee' : ''}" data-primitive="ligneDeListe">${forme ? puce(forme) : ''}${marque}<span class="n"${cle ? ` data-texte="${cle}"` : ''}>${precision ? `<span>${nom}</span><small class="precision">${precision}</small>` : nom}</span>${fin}</div>`;
  /* entre deux textes d'une même ligne : `median`, le point médian entre deux espaces, où la ligne peut se couper */
  const separateur = (forme) => `<span class="separateur ${forme}" data-primitive="separateur"> · </span>`;
  /* le filet : `fondu` s'éteint vers les bords, `losange` au milieu, `or` sur un fond sombre */
  const filet = ({ fondu = false, losange = false, or = false } = {}) => `<div class="filet${fondu ? ' fondu' : ''}${or ? ' or' : ''}" data-primitive="filet">${losange ? puce('losange') : ''}</div>`;
  /* un choix parmi quelques valeurs nommées : la valeur tenue est dorée ; `egaux` : cases de même largeur */
  const segments = (options, la, { egaux = false } = {}) => `<span class="segments${egaux ? ' egaux' : ''}" data-primitive="segments">${options.map((o) => `<b class="${o === la ? 'la' : ''}">${o}</b>`).join('')}</span>`;
  const ouiNon = (v) => segments(['Non', 'Oui'], v ? 'Oui' : 'Non', { egaux: true });
  /* le curseur : `part` de 0 à 1 ; `largeur` null : celle de son hôte */
  const reglette = (part, largeur = 118) => `<span class="reglette" data-primitive="reglette"${largeur == null ? '' : ` style="width:${largeur}px"`}><u style="width:${100 * part}%"></u><i style="left:${100 * part}%"></i></span>`;
  /* la jauge : `teinte` cire (la vie) ou or ; `taille` fine ou forte ; `ajout` : la part prévue, hachurée */
  const jauge = (part, { teinte = 'cire', taille = 'fine', ajout = 0 } = {}) => `<div class="jauge ${teinte} ${taille}" data-primitive="jauge"><i style="width:${100 * part}%"></i>${ajout ? `<u style="left:${100 * part}%;width:${100 * ajout}%"></u>` : ''}</div>`;
  const vie = (pv, max) => jauge(pv / max);
  /* un rang de pas : `pleins` sur `total` ; en losanges, `taille` moyen ou petit, `teinte` cire ; `forme` clous : des ronds
     d'or par groupes de cinq */
  const rangDePas = ({ pleins, total, taille = 'moyen', teinte = '', forme = 'losanges' }) => `<div class="pas ${forme === 'clous' ? 'clous' : `${taille}${teinte ? ` ${teinte}` : ''}`}" data-primitive="rangDePas">${Array.from({ length: total }, (_, k) => `<i class="${k < pleins ? '' : 'vide'}"></i>`).join('')}</div>`;
  /* ce qui défile dans son cadre, qui garde sa taille : `data-defile` au relevé du rendu ; la suite cachée s'annonce
     par un fondu au pied, ce qui a défilé par un fondu en tête (`suites`), hors ce qui se pagine ; `au-pied` : il montre
     sa fin ; sinon, sa dernière action principale (plaque armée, étape en cours) vient au-dessus du fondu du pied ;
     `liste` : une liste longue par nature (`data-defile="liste"`), la seule que le relevé `masque` laisse déborder ; `cle` : l'id
     stable de ce qu'il porte, sa clé au relevé `contenu` */
  const defile = (contenu, classe = '', { liste = false, cle = '' } = {}) => `<div class="defile ${classe}" data-primitive="defile" data-emplacement="contenu" data-defile${liste ? '="liste"' : ''}${cle ? ` data-cle="${cle}"` : ''}>${contenu}</div>`;
  const suites = () => document.querySelectorAll('.defile:not(.pages)').forEach((d) => {
    const action = [...d.querySelectorAll('.plaque.armee, .en-cours')].at(-1);
    if (d.classList.contains('au-pied')) d.scrollTop = d.scrollHeight;
    else if (action) d.scrollTop += Math.max(0, action.getBoundingClientRect().bottom - d.getBoundingClientRect().bottom + parseFloat(getComputedStyle(d).getPropertyValue('--fondu')));
    d.classList.toggle('suite', d.scrollTop + d.clientHeight < d.scrollHeight - 1);
    d.classList.toggle('avant', d.scrollTop > 1);
  });
  /* ce qui se pagine (`defile(contenu, 'pages')`) : sa page tient un nombre entier de ses lignes, la suite est aux pages
     suivantes ; le folio de son cadre dit la page lue et leur nombre, à partir de deux */
  const paginer = () => document.querySelectorAll('.defile.pages').forEach((d) => {
    const ligne = parseFloat(getComputedStyle(d).lineHeight), hauteur = Math.floor(d.clientHeight / ligne) * ligne;
    Object.assign(d.style, { flex: 'none', height: `${hauteur}px` });
    const n = Math.ceil(d.scrollHeight / d.clientHeight);
    const folio = d.closest('.cadre').querySelector('.folio');
    folio.querySelector('b').textContent = `Page 1 sur ${n}`;
    folio.hidden = n < 2;
  });
  /* une ligne de liste dont le nom ne tient pas sur une ligne le passe sur deux, à 44 de haut */
  const plier = () => document.querySelectorAll('.ligne-de-liste:not(.a-precision)').forEach((l) => {
    const n = l.querySelector(':scope>.n');
    l.classList.toggle('a-deux-lignes', n.scrollWidth > n.clientWidth);
  });
  /* pose les pièces ; une fois les polices chargées, range les cartes, dégage les rubans de leurs clous, plie les lignes
     trop longues, pose les bulles, annonce les suites et les pages ; passe le grain */
  const monter = (pieces) => {
    document.getElementById('ui').innerHTML = pieces.join('');
    document.fonts.ready.then(() => { ranger(); degager(); plier(); poserLesBulles(); suites(); paginer(); });
    document.getElementById('grain').style.backgroundImage = svgUrl(`<svg xmlns='${NS}' width='300' height='300'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' seed='9'/><feColorMatrix values='0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.5 0'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>`);
  };

  /* ───────── la charte des gestes ───────── */
  /* fermer un panneau posé sur le jeu : la croix de laiton, en haut à droite de l'écran. `dansLePanneau` : elle se pose
     dans le cadre qu'elle ferme, dont la feuille la place */
  const croix = ({ dansLePanneau = false } = {}) => `<div class="croix" data-primitive="croix"${dansLePanneau ? '' : ' data-piece="fermer"'}>${rond('croix')}</div>`;
  /* quitter un lieu ou un écran de jeu : la pastille du bas à gauche, son libellé dit où l'on retourne */
  /* hors combat : le journal, et le système sous lui, au coin bas droit (`../dispositions.md`) */
  const coins = () => `<div id="coins" data-primitive="coins" data-piece="coins">${rond('journal', 'grand')}${rond('systeme', 'grand')}</div>`;
  const retour = (libelle, icone = 'sortie') => `<div class="retour" data-primitive="retour" data-piece="retour">${rond(icone, 'grand')}<span class="rubrique ombre">${libelle}</span></div>`;
  /* ouvrir un écran posé sur celui-ci (carte, dossier du navire, postes de bord) : la pastille du bord droit, la `rang`-ième */
  const ouvrir = (libelle, icone, rang) => `<div class="ouvrir" data-primitive="ouvrir" data-piece="ouvrir-${rang}"><span class="rubrique ombre">${libelle}</span>${rond(icone)}</div>`;
  /* régler une quantité : − et +, la valeur réglée entre les deux ; un bord atteint se ferme */
  const moinsPlus = ({ moins = true, plus = true, entre = '' } = {}) => `<div class="moins-plus" data-primitive="moinsPlus">${rond('moins', 'menu', { ferme: !moins })}${entre}${rond('plus', 'menu', { ferme: !plus })}</div>`;
  /* fiche `user-arbitrage-raison-de-refus-au-survol-jamais-inline` : la bulle du geste fermé que le curseur survole, ou
     le détail de ce qu'il survole (fiche `user-doctrine-icone-identifie-survol-detaille`) ; `survolee: false` : ce
     qu'elle qualifie n'est pas sous le curseur, la bulle est cachée et ne se pose au-dessus de rien */
  const raison = (texte, { survolee = true } = {}) => `<span class="bulle-refus parchemin" data-primitive="raison"${mobile('survol')}${survolee ? ' data-dessus' : ' hidden'}>${texte}</span>`;
  /* #3004. Acte individuel : `bourse({ heros, avoir })`, la bourse de celui qui agit. Entreprise commune ou tarif par
     personne : `bourse({ parts: [[nom, part, avoir]], total })`, la part de chacun réglable avant validation ;
     `reglable: false` pour qui regarde sans régler (l'invité d'une partie à plusieurs). */
  const bourse = ({ heros, avoir, parts, total, reglable = true }) => `<div class="qui-paie${parts ? ' parts' : ''}" data-primitive="bourse">${medaillon('bourse', { taille: 'moyen' })}<div class="q">${parts
    ? `<span class="rubrique">Bourses du groupe</span>${parts.map(([nom, part, reste]) => `<div class="part"><span>${nom}</span>${reglable ? moinsPlus({ entre: `<b class="chiffres">${part}</b>` }) : `<b class="chiffres">${part}</b>`}<i>sur ${reste}</i></div>`).join('')}<div class="total"><span class="rubrique">Total</span><b class="chiffres">${total}</b></div>`
    : `<span class="rubrique">Bourse ${de(heros)}</span><b class="chiffres">${avoir}</b>`}</div></div>`;
  /* les bourses du groupe au pied d'une page : une case fixe par héros, son portrait et sa part, puis le total ; le −/+
     de la part réglée (`reglee`) autour du portrait, ce que la bourse contient dans la bulle du survol (fiche
     `user-doctrine-icone-identifie-survol-detaille`) ; `reglable: false` comme `bourse` */
  const rangeeDeBourses = ({ parts, total, reglable = true }) => `<div class="bourses" data-primitive="rangeeDeBourses">${parts.map(({ id, nom, part, avoir, reglee }) => `<div class="case-bourse">${reglable && reglee ? moinsPlus({ entre: portrait(id, { taille: 'menu' }) }) : portrait(id, { taille: 'menu' })}<b class="chiffres" data-texte="part ${nom}">${part}</b>${raison(`${nom} : ${part} sur ${avoir}`, { survolee: false })}</div>`).join('')}<div class="case-bourse total">${medaillon('bourse', { taille: 'petit' })}<b class="chiffres" data-texte="total">${total}</b></div></div>`;
  /* « de » devant un nom, élidé devant une voyelle (« Bourse d’Ilyanwe », « Test d’Intuition ») */
  const de = (nom) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(String(nom)) ? `d’${nom}` : `de ${nom}`);
  /* saisir un texte : le libellé de rubrique s'il y en a un, la valeur et son curseur, ou l'attente d'un champ vide ;
     `defile` : la valeur, plus haute que le champ, y défile */
  const champ = (libelle, valeur, { attente = '', classe = '', defile = false } = {}) => `<label class="champ ${classe}" data-primitive="champ">${libelle ? `<span class="rubrique">${libelle}</span>` : ''}<b class="${valeur ? '' : 'vide'}"${defile ? ' data-defile' : ''}>${valeur || attente}${valeur ? '<i class="curseur-texte"></i>' : ''}</b></label>`;

  Object.assign(globalThis, {
    W, H, alea, melange,
    dessin, BASE, BUSTES, portrait, rond, plaque, carte, outil, medaillon, reserves, sceau, ruban, cadre, clouer, cartouche, titre, nom, sousTitre, rubrique, ligne, glose, etiquette, rang, places, colonne, onglets, signets, apercu, tableDApercu, issue,
    puce, ligneDeListe, separateur, filet, segments, ouiNon, reglette, jauge, vie, rangDePas, monter, croix, coins, retour, ouvrir, moinsPlus, raison, bourse, rangeeDeBourses, champ, mobile, defile, de,
  });
}
