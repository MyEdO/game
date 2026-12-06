/* La planche du kit (#4411) : chaque pièce de `../gestes.js`, à chaque taille et dans chaque état (repos, survol, armé,
   fermé), étiquetée de l'appel qui la pose. Une feuille par `data-etat` : boutons, plaques, portraits, marques, annonces, titres,
   textes, listes.
   Maquette hors du jeu. */
el(S, 'rect', { width: W, height: H, fill: '#120c08' });
const appel = (texte) => `<code style="display:block;margin-top:6px;font:10px/13px monospace;color:inherit;opacity:.85;white-space:nowrap">${texte}</code>`;
const piece = (libelle, html, style = '') => `<figure style="margin:0;display:flex;flex-direction:column;align-items:center;${style}">${html}${appel(libelle)}</figure>`;
const suite = (...pieces) => `<div style="display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px 22px;margin-bottom:12px">${pieces.join('')}</div>`;
const large = (l, html) => `<div style="width:${l}px">${html}</div>`;
const page = (id, x, y, w, h, matiere, titre, ...rangs) => Kit.cadre(`<div style="padding:26px 22px 0;${matiere === 'parchemin' ? 'color:var(--encre-2)' : 'color:var(--creme-2)'}">${rangs.join('')}</div>`, { fond: matiere, ruban: titre, attrs: pose(id, { left: x, top: y, width: w, height: h }) });
const TAILLES = ['menu', 'petit', 'moyen', 'grand', 'maitre'];
const repere = (x, y, libelle) => `<div style="position:absolute;left:${x}px;top:${y}px;color:var(--creme-2)">${appel(libelle)}</div>`;
const marques = (matiere) => [
  suite(piece("segments([…], 'Bois')", Kit.segments([['fer', 'Fer'], ['bois', 'Bois'], ['cuir', 'Cuir']], 'bois', '')), piece("{ egaux: true }", Kit.segments([['1', '1'], ['2', '2'], ['3', '3']], '2', '', { egaux: true })), piece('ouiNon(true)', ouiNon(true))),
  suite(piece('reglette(.6)', Kit.reglette(.6)), piece('reglette(.3, null)', large(140, Kit.reglette(.3, null))), piece('rangDePas({ pleins: 3, total: 5 })', Kit.rangDePas({ pleins: 3, total: 5 })), piece("{ forme: 'clous' }", Kit.rangDePas({ pleins: 6, total: 8, forme: 'clous' }))),
  suite(piece('jauge(8 / 14)', large(140, Kit.jauge(8 / 14))), piece("jauge(.6, { taille: 'forte' })", large(140, Kit.jauge(.6, { taille: 'forte' }))), piece("{ teinte: 'or', ajout: .2 }", large(140, Kit.jauge(.5, { teinte: 'or', taille: 'forte', ajout: .2 })))),
  suite(piece('filet()', large(100, Kit.filet())), piece('{ fondu: true }', large(100, Kit.filet({ fondu: true }))), piece('{ losange: true }', large(100, Kit.filet({ losange: true }))), piece(matiere === 'bois' ? '{ or: true, losange: true }' : '{ fondu, losange }', large(100, Kit.filet(matiere === 'bois' ? { or: true, losange: true } : { fondu: true, losange: true })))),
];
const FEUILLES = {
  boutons: () => [
    page('ronds', 24, 22, 1060, 234, 'bois', "Kit.rond(contenu, libelle, attrs, taille, { survol, arme, ferme })",
      suite(...TAILLES.map((t) => piece(`rond(epee, …, '${t}')`, Kit.rond(dessin('epee'), 'Attaquer', '', t)))),
      suite(piece("rond(epee, …, 'moyen')", Kit.rond(dessin('epee'), 'Attaquer', '', 'moyen')), piece('{ survol: true }', Kit.rond(dessin('epee'), 'Attaquer', '', 'moyen', { survol: true })), piece('{ arme: true }', Kit.rond(dessin('epee'), 'Attaquer', '', 'moyen', { arme: true })), piece('{ ferme: true }', Kit.rond(dessin('epee'), 'Attaquer', '', 'moyen', { ferme: true })), piece("rond(2, …, 'petit')", Kit.rond(2, 'Deux', '', 'petit')),
        piece("Kit.moinsPlus(entre, REGLAGE)", Kit.moinsPlus('<b class="chiffres">3</b>', REGLAGE)), piece('{ ...REGLAGE, moins: false }', Kit.moinsPlus('<b class="chiffres">0</b>', { ...REGLAGE, moins: false })))),
    page('outils', 24, 280, 1040, 146, 'bois', "Kit.outil(dessin, libelle, attrs, { ouvert, ferme, taille })",
      suite(piece("outil(carte, 'Carte', '')", Kit.outil(dessin('carte'), 'Carte', '')), piece('{ ouvert: true }', Kit.outil(dessin('carte'), 'Carte', '', { ouvert: true })), piece('{ ferme: true }', Kit.outil(dessin('carte'), 'Carte', '', { ferme: true })), piece("{ taille: 'grand' }", Kit.outil(dessin('carte'), 'Carte', '', { taille: 'grand' })))),
    page('medaillons', 24, 450, 1060, 130, 'bois', "Kit.medaillon(dessin(nom), { taille, ferme, inerte, vise })",
      suite(...['grand', 'moyen', 'petit'].map((t) => piece(t === 'grand' ? "Kit.medaillon(dessin('carte'), { taille: 'grand' })" : `{ taille: '${t}' }`, Kit.medaillon(dessin('carte'), { taille: t }))), piece('{ vise: true }', Kit.medaillon(dessin('carte'), { taille: 'grand', vise: true })), piece('{ ferme: true }', Kit.medaillon(dessin('carte'), { taille: 'grand', ferme: true })), piece('{ inerte: true }', Kit.medaillon(dessin('carte'), { taille: 'grand', inerte: true })))),
    Kit.croix(dessin('croix'), 'data-piece="fermer"'), repere(1110, 30, 'croix(…) →'),
    `<div style="position:absolute;top:300px;right:0">${Kit.ouvrir('La carte', dessin('carte'), 'data-piece="ouvrir-1"')}</div>`, repere(1088, 352, "ouvrir('La carte', carte, attrs)"),
    Kit.retour('Quitter la planche', dessin('sortie'), 'data-piece="retour"'), repere(180, 664, "← retour('Quitter la planche', sortie, attrs)"),
    coinsHorsCombat(), repere(1150, 560, 'coins(ronds, attrs) ↓'),
  ],
  plaques: () => [
    page('plaques', 24, 22, 1232, 380, 'bois', "Kit.plaque(libelle, attrs, { survol, armee, fermee, gauche, icone, numero, prix, taille, bulle })",
      suite(...[['plaque(\'Attaquer\')', {}], ['{ survol: true }', { survol: true }], ['{ armee: true }', { armee: true }], ['{ fermee: true }', { fermee: true }]].map(([a, o]) => piece(a, Kit.plaque('Attaquer', '', o), 'width:140px')), piece("{ icone: 'epee', prix: '2/-' }", Kit.plaque('Acheter', '', { icone: dessin('epee'), prix: '2/-' }), 'width:190px'),
        piece("{ taille: 'geste' }", large(96, Kit.plaque('Utiliser une compétence', '', { taille: 'geste' })), 'width:120px'), piece("{ prix: '25 PX' }", Kit.plaque('', '', { prix: '<span class="chiffres">25 PX</span>', taille: 'petite' }), 'width:110px')),
      suite(...[["{ taille: 'petite' }", {}], ['petite, survol', { survol: true }], ['petite, armee', { armee: true }], ['petite, fermee', { fermee: true }]].map(([a, o]) => piece(a, Kit.plaque('Réussite', '', { taille: 'petite', ...o }), 'width:130px')),
        piece("{ fermee, bulle: raison(texte) }", `<div style="position:relative;display:flex;justify-content:center;margin-top:40px">${Kit.plaque('Lancer', '', { fermee: true, bulle: raison('Plus de Chance à dépenser.') })}</div>`, 'width:220px'),
        piece("onglets(noms, actif)", `<div style="position:relative;width:300px;height:30px">${Kit.onglets([['etat', 'État'], ['charge', 'Charge'], ['cargaison', 'Cargaison']], 'etat')}</div>`)),
      suite(piece("{ taille: 'appel' }", Kit.plaque('Commencer', '', { taille: 'appel', armee: true, icone: dessin('route') }), 'width:230px'), piece('{ numero: 2 }', Kit.plaque('Parlons.', '', { numero: 2, gauche: true }), 'width:190px'),
        ...[['carte({ nom, sous, portrait })', {}], ['{ armee, marque }', { armee: true, marque: 'Action et Mouvement' }], ['{ fermee: true }', { fermee: true }]].map(([a, o]) => piece(a, large(220, Kit.carte({ nom: 'Bjorn', sous: 'Chasseur', attrs: '', portrait: portraitDuBuste('bjorn', { taille: 'petit' }), ...o })))))),
    page('saisies', 24, 426, 700, 270, 'parchemin', 'bourse(…) · champ(…) — parchemin',
      suite(piece('bourse({ icone, heros, avoir })', large(220, Kit.bourse({ icone: dessin('bourse'), heros: 'Bjorn', avoir: '14/-' }))), piece('bourse({ icone, parts, total })', large(300, Kit.bourse({ icone: dessin('bourse'), parts: [{ nom: 'Bjorn', part: '10/-', avoir: '14/-', reglage: REGLAGE }, { nom: 'Mira', part: '5/-', avoir: '9/-', reglage: REGLAGE }], total: '15/-' })))),
      suite(piece('{ parts: [{ …, sans reglage }] }', large(260, Kit.bourse({ icone: dessin('bourse'), parts: [{ nom: 'Bjorn', part: '10/-', avoir: '14/-' }], total: '10/-' }))), piece("champ('Nom', '', { valeur, enSaisie })", large(160, Kit.champ('Nom', '', { valeur: 'Bjorn', enSaisie: true }))), piece('{ attente }', large(160, Kit.champ('Nom', '', { attente: 'Un nom…' }))))),
    page('saisies-bois', 748, 426, 508, 270, 'bois', 'bourse(…) · champ(…) — bois',
      suite(piece('bourse({ icone, heros, avoir })', large(220, Kit.bourse({ icone: dessin('bourse'), heros: 'Bjorn', avoir: '14/-' })))),
      suite(piece("champ('Nom', '', { valeur, enSaisie })", large(160, Kit.champ('Nom', '', { valeur: 'Bjorn', enSaisie: true }))), piece("champ('', '', { attente })", large(160, Kit.champ('', '', { attente: 'Un nom…' }))))),
  ],
  portraits: () => [
    page('portraits', 24, 22, 820, 330, 'bois', "portraitDuBuste(genre, { camp, taille, choisi })",
      suite(...[...TAILLES, 'affiche'].map((t) => piece(`'${t}'`, portraitDuBuste('bjorn', { taille: t }))))),
    page('camps', 24, 376, 820, 320, 'bois', "camp heros · pnj · ennemi, choisi",
      suite(piece("'mira', { taille: 'grand' }", portraitDuBuste('mira', { taille: 'grand' })), piece('{ choisi: true }', portraitDuBuste('mira', { taille: 'grand', choisi: true })), piece("'hote' → camp 'pnj'", portraitDuBuste('hote', { taille: 'grand' })),
        piece("{ camp: 'pnj', choisi }", portraitDuBuste('hote', { taille: 'grand', choisi: true })), piece("{ camp: 'ennemi' }", portraitDuBuste('orc', { camp: 'ennemi', taille: 'grand' })), piece('ennemi, choisi', portraitDuBuste('orc', { camp: 'ennemi', taille: 'grand', choisi: true })),
        piece("'esquisse'", portraitDuBuste('esquisse', { taille: 'grand' })), piece('sans nom : place libre', portraitDuBuste(null, { taille: 'grand' })))),
    page('rangs', 868, 376, 388, 320, 'bois', 'Kit.rang({ portrait, nom, … }) · cartouche(…)',
      suite(piece("Kit.rang({ portrait, nom, sous })", Kit.rang({ portrait: portraitDuBuste('mira'), nom: 'Mira', sous: 'Éclaireuse' })), piece("{ gothique: 'moyen', ennemi }", Kit.rang({ portrait: portraitDuBuste('orc', { camp: 'ennemi', taille: 'grand' }), nom: 'Orc', gothique: 'moyen', ennemi: true }))),
      suite(piece('cartouche({ icone, nom, sous })', Kit.cartouche({ icone: dessin('chope'), nom: 'Odelina Landau', sous: 'L’aubergiste' })))),
    page('pictos', 868, 22, 388, 330, 'bois', "Kit.picto(dessin(nom), taille, couleur)",
      suite(piece("Kit.picto(dessin('epee'), 16)", Kit.picto(dessin('epee'), 16)), piece("Kit.picto(dessin('epee'))", Kit.picto(dessin('epee'))), piece("Kit.picto(dessin('epee'), 32)", Kit.picto(dessin('epee'), 32))),
      suite(piece("Kit.picto(dessin('carte'), 22, 'var(--cire)')", Kit.picto(dessin('carte'), 22, 'var(--cire)')))),
  ],
  marques: () => [
    page('disques', 24, 22, 440, 200, 'bois', 'Kit.disque(n, { taille, vide }) · Kit.reserves(jetons, taille)',
      suite(...['grand', 'moyen', 'petit'].map((t) => piece(`'${t}'`, Kit.disque(3, { taille: t }))), piece('{ vide: true }', Kit.disque(0, { vide: true }))),
      suite(piece("Kit.reserves([{ valeur: 2, icone, nom: 'Destin' }], 'grand')", Kit.reserves([{ valeur: 2, icone: Kit.picto(dessin('noeud'), 20, '', 1.8), nom: 'Destin' }], 'grand')))),
    page('sceaux', 24, 246, 440, 450, 'bois', 'Kit.sceau(dessin(nom) ou n, taille, { etat, de })',
      suite(...TAILLES.map((t) => piece(`'${t}'`, Kit.sceau(dessin('goutte'), t)))),
      suite(piece("Kit.sceau(7, 'grand')", Kit.sceau(7, 'grand')), piece("'reussite'", Kit.sceau(7, 'grand', { etat: 'reussite' })), piece("'vide'", Kit.sceau('', 'grand', { etat: 'vide' }))),
      suite(piece("Kit.sceau(4, 'maitre', { de: 'd10' })", Kit.sceau(4, 'maitre', { de: 'd10' })))),
    page('marques-bois', 488, 22, 768, 236, 'bois', 'Marques · bois', ...marques('bois')),
    page('marques-parchemin', 488, 282, 768, 236, 'parchemin', 'Marques · parchemin', ...marques('parchemin')),
    Kit.cadre(`<div style="padding:48px 14px 0;color:var(--creme-2)">${appel('{ ruban, tete: Kit.clouer() }')}</div>`, { fond: 'bois', ruban: 'ruban(libelle)', tete: Kit.clouer(), attrs: pose('clous', { left: 488, top: 542, width: 240, height: 154 }) }),
    Kit.cadre(`<div style="padding:48px 14px 0;color:var(--encre-2)">${appel('cadre(…, { tete: Kit.clouer(4) })')}</div>`, { fond: 'parchemin', tete: Kit.clouer(4), attrs: pose('quarts', { left: 752, top: 542, width: 240, height: 154 }) }),
    Kit.cadre(`<div style="position:relative;height:100%;color:var(--creme-2)"><div style="position:relative;top:45px">${Kit.ruban('Rubrique')}</div><div style="position:absolute;left:14px;top:72px">${appel("ruban('Rubrique')")}</div></div>`, { fond: 'bois', attrs: pose('rubans', { left: 1016, top: 542, width: 240, height: 154 }) }),
  ],
  /* les pièces d'un écran de gestion et d'une issue : leur place est celle de leur gabarit (`../../dispositions.md`) */
  annonces: () => [
    Kit.cartouche({ icone: dessin('carte'), nom: 'La planche', sous: "cartouche({ …, taille: 'titre' })", taille: 'titre', cle: 'titre', attrs: AU_TITRE }),
    Kit.croix(dessin('croix'), 'data-piece="fermer"'),
    Kit.signets([{ id: 'tests', nom: 'Tests', compte: 11 }, { id: 'combat', nom: 'Combat', compte: 22, marque: true }, { id: 'destin', nom: 'Destin & Résistance', compte: 1 }, { id: 'voyage', nom: 'Voyage', compte: 32, marque: true }], 'combat', { attrs: 'data-piece="signets"' }),
    repere(1096, 262, "signets(sections, 'combat')"),
    issueAuxPlaces('Victoire', { geste: Kit.plaque('Continuer', '', { armee: true, taille: 'appel' }) }), repere(364, 430, "issueAuxPlaces('Victoire', { geste })"),
    `<div style="position:absolute;left:364px;top:500px">${Kit.rond(dessin('epee'), 'Attaquer', '', 'moyen')}</div>`,
    apercuSurvole({ nom: 'Orc', nature: 'Cible', vers: 'gauche', style: 'left:420px;top:480px;--pointe:30px', corps: `<p style="margin:4px 0 0;font-style:italic;font-size:13px;line-height:17px">300 de large, la pointe vers ce qu’on survole, à 12 de lui.</p>${appel("apercuSurvole({ nom, nature, corps, vers: 'gauche' })")}` }),
    Kit.actionDeCoin(Kit.plaque('Continuer', '', { armee: true }) + Kit.plaque('Plus tard', ''), 'data-piece="action de coin"'), repere(1120, 576, 'action de coin ↓'),
  ],
};
/* les titres (#4585) : le cartouche de titre, le ruban, le titre de panneau, l'intertitre et le filet posé au-dessus de
   lui, sur bois et sur parchemin */
const titres = () => [
  suite(piece("titre({ texte })", Kit.titre({ texte: 'Un héritage à Bögenhafen' }))),
  suite(piece("rubrique({ texte, note })", Kit.rubrique({ texte: 'Compétences de carrière', note: 'une Augmentation à la fois' })),
    piece("filet() + Kit.rubrique({ texte })", large(220, `${Kit.filet()}${Kit.rubrique({ texte: 'Lots en cale' })}`))),
];
FEUILLES.titres = () => [
  Kit.cartouche({ icone: dessin('carte'), nom: 'Carnet d’enquête', sous: "cartouche({ …, taille: 'titre' })", taille: 'titre', cle: 'titre', attrs: AU_TITRE }),
  `<div class="bois" style="position:absolute;left:420px;top:34px;padding:12px 16px">${Kit.titre({ texte: 'Compendium', ecran: true })}${appel("titre({ texte, ecran: true })")}</div>`,
  page('titres-bois', 24, 160, 600, 250, 'bois', "ruban(libelle) · bois", ...titres()),
  page('titres-parchemin', 656, 160, 600, 250, 'parchemin', "ruban(libelle) · parchemin", ...titres()),
];
/* les textes (#4585) : la ligne libellé-valeur et ses quatre variantes, la rubrique, le sous-titre, la note et le nom, sur
   bois et sur parchemin */
const textes = () => [
  suite(piece("ligne({ libelle, valeur })", large(230, Kit.ligne({ libelle: 'Poursuivant', valeur: 'Cogue pirate' }))),
    piece("{ format: 'nombre' }", large(150, Kit.ligne({ libelle: 'Blessures', valeur: '10 / 14', format: 'nombre' })))),
  suite(piece("{ variante: 'empilee' }", large(160, Kit.ligne({ libelle: 'Race', valeur: 'Humains (Reikland)', variante: 'empilee' }))),
    piece("{ variante: 'mesure', dessous }", large(200, Kit.ligne({ libelle: 'Blessures', valeur: '5 / 8', variante: 'mesure', format: 'nombre', dessous: Kit.rangDePas({ pleins: 5, total: 8, taille: 'petit' }) })))),
  suite(piece("{ variante: 'tabulaire' } · etat 'tombee', 'somme'", large(250, `<table style="width:100%;border-collapse:collapse">${Kit.ligne({ libelle: 'Prix de base', valeur: '2 CO', variante: 'tabulaire', format: 'nombre' })}${Kit.ligne({ libelle: 'Marchandage', valeur: '−4/-', variante: 'tabulaire', format: 'nombre', etat: 'tombee' })}${Kit.ligne({ libelle: 'Total', valeur: '1 CO 16/-', variante: 'tabulaire', format: 'nombre', etat: 'somme' })}</table>`))),
  suite(piece("rubrique({ texte, note })", Kit.rubrique({ texte: 'Blessures', note: 'Changer coûte 100 PX.' })), piece("sousTitre({ texte })", Kit.sousTitre({ texte: 'Chasseur · Argent 1' }))),
  suite(piece("glose({ texte })", Kit.glose({ texte: 'Changer coûte 100 PX.' })), piece("{ variante: 'avertissement' }", Kit.glose({ texte: 'Coût doublé', variante: 'avertissement' }))),
  suite(...['grand', 'moyen', 'petit'].map((t) => piece(t === 'moyen' ? 'nom({ texte })' : `{ taille: '${t}' }`, Kit.nom({ texte: 'Aldric Haas', taille: t })))),
];
const consigne = () => suite(piece("glose({ texte, variante: 'consigne' })", large(220, Kit.glose({ texte: 'Choisissez une cible.', variante: 'consigne' }))));
FEUILLES.textes = () => [
  page('textes-bois', 24, 22, 600, 490, 'bois', 'ligne(…) · rubrique · note · nom — bois', ...textes()),
  page('textes-parchemin', 656, 22, 600, 490, 'parchemin', 'ligne(…) · rubrique · note · nom — parchemin', ...textes(), consigne()),
];
/* les listes (#4585) : l'étiquette et ses teintes, la ligne de liste et ses états, la puce et le séparateur, sur bois et sur
   parchemin */
const listes = () => [
  suite(piece("etiquette({ texte })", Kit.etiquette({ texte: 'Orc a peur' })), ...['or', 'cire', 'fer'].map((t) => piece(`{ teinte: '${t}' }`, Kit.etiquette({ texte: 'Hôte', teinte: t })))),
  suite(piece("{ variante: 'pastille' }", Kit.etiquette({ texte: 'Initiative', variante: 'pastille' })), piece("{ variante: 'compte', teinte: 'or' }", Kit.etiquette({ texte: '100 PX', variante: 'compte', teinte: 'or' })), piece("{ texte, valeur }", Kit.etiquette({ texte: 'Hache', variante: 'compte', valeur: 2 }))),
  suite(piece("ligneDeListe({ marque: Kit.puce(), nom, fin })", large(260, Kit.ligneDeListe({ marque: Kit.puce(), nom: 'Apothicaire', fin: Kit.etiquette({ texte: '100 PX', variante: 'compte' }) }))),
    piece("{ precision }", large(260, Kit.ligneDeListe({ marque: Kit.puce(), nom: 'Garder les jets', precision: 'Intelligence · Ténacité' })))),
  suite(piece("{ marque: Kit.puce(dessin('coche')), choisie: true }", large(260, Kit.ligneDeListe({ marque: Kit.puce(dessin('coche')), nom: 'Lettrés', choisie: true }))),
    piece("{ marque, refusee: true }", large(260, Kit.ligneDeListe({ marque: Kit.picto(dessin('epee'), 16), nom: 'Arme lourde', refusee: true })))),
  suite(piece("{ nom: Kit.nom({ taille: 'petit' }) }", large(260, Kit.ligneDeListe({ nom: Kit.nom({ texte: 'Greta Hartmann', taille: 'petit' }), fin: '<em class="chiffres">3</em>' }))),
    piece("nom trop long : deux lignes", large(260, Kit.ligneDeListe({ marque: Kit.puce(), nom: 'Composant d’incantation · Mur de feu de Kaldor' })))),
  suite(piece("Kit.puce()", Kit.puce()), piece("Kit.puce(dessin('coche'))", Kit.puce(dessin('coche'))), piece("Kit.separateur()", `<span>Fer${Kit.separateur()}Bois</span>`)),
];
FEUILLES.listes = () => [
  page('listes-bois', 24, 22, 600, 600, 'bois', 'etiquette(…) · ligneDeListe(…) · puce · séparateur — bois', ...listes()),
  page('listes-parchemin', 656, 22, 600, 600, 'parchemin', 'etiquette(…) · ligneDeListe(…) · puce · séparateur — parchemin', ...listes()),
];
monter(FEUILLES[document.getElementById('ecran').dataset.etat]());
