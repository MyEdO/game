/**
 * La planche du kit (#5220) : chaque primitive exportée, à ses tailles et dans ses états, sur bois et sur parchemin, sous
 * l'appel qui la pose ; par feuilles, comme la planche des maquettes (`hotes/godot/cibles/propositions/sources/kit/`).
 * Le kit n'importe rien : ses dessins sont les icônes du catalogue (`src/data/schemas/icons`) que l'appelant lui donne par
 * id (`ICONES`) ; ses bustes sont les siens (`./bustes`) ; les teintes de ses effets viennent du catalogue des rendus
 * (`src/data/rendus.json`). `monterLaPlanche` monte sa page (`index.html`), en joue les effets (`jouerLesEffets`) et
 * les sons au clic (`lecteurDeSons`), depuis son point d'entrée (`hotes/pions/plancheDuKit.ts`) ; `construire.mjs` la
 * construit, le site des pages la publie sous `kit/` (#5971).
 */
import { accesALaVisite, accesDuJoueur, filtrerLesDomaines, registreDesDomaines, type Registre } from './domaines';
import { panoramaDeLaColonie } from './cote';
import { planDeVille } from './ville';
import {
  actionDeCoin,
  cadre,
  caseObjet,
  coins,
  croix,
  jauge,
  medaillon,
  moinsPlus,
  onglets,
  outil,
  ouvrir,
  picto,
  plaque,
  portrait,
  retour,
  rond,
  rondsDuZoom,
  ruban,
  signets,
  apercu,
  apercuDe,
  bulle,
  poserLesTextures,
  type DessinDIcone,
  type Reglage,
} from './kit';
import {
  calqueDEffets,
  densiteDeLEcran,
  PROJECTILES,
  secouer,
  TRAINEES,
  vignetteDuGeste,
  VISUELS,
  type Dessin,
  type NomDeProjectile,
  type NomDeTrainee,
  type NomDeVisuel,
} from './effets';
import { MARQUES, poserLesMarques, type MarqueAPeindre, type NomDeMarque } from './etats';
import { lecteurDeSons, varianteDuSon, type Son } from './sons';
import { BUSTES } from './bustes';
import { ecu } from './ecu';
import { figureEnScene } from './figuresEnScene';
import { bandeauDuGroupe } from './bandeau';
import { bourse, carte, carteIllustree, cartouche, choixDesRegles, monnaie, rang, rangeeDeBourses } from './figures';
import { filet, ligneDeListe, mention, puce, separateur } from './listes';
import { clouer, d10, disque, rangDePas, reglette, reserves, sceau } from './marques';
import { cartesPaginees, colonne, defile, issue, pasDePage, prose } from './pages';
import { marqueDeScene, hote, poste } from './scene';
import { cadenas, caseACocher, champ, codeEnCases, installerLesListesAChoisir, listeAChoisir, pasAPas, segments, tableauDeSaisie } from './saisies';
import { installerLesSurvols } from './survols';
import { cliquerAuClavier, flecheDeSortie, pointeDeFleche } from './elements';
import { dialogue } from './dialogues';
import { avisDeLaScene, ecran, fenetreAuRole, fenetreDuBas, fondDeCarton, issueAuxPlaces, menuDeGestes, rondDeFin } from './ecran';
import { atelierDuKit } from './atelier';
import { installerLesMenus } from './pose';
import { encadreImprime } from './encadreImprime';
import { entrees, titreLibre } from './ouverture';
import { fiche, figure } from './fiche';
import * as jet from './jet';
import { etiquette, glose, ligne, nom, rubrique, sousTitre, titre } from './textes';
import { compendium, filtreDeLivre, proseARenvois, pucesDeFiche, railDeLettres, renvoi, renvoisDeFiche } from './compendium';

/** Les icônes du catalogue que la planche passe à ses pièces, par le nom de leur rôle sur la planche. */
const ICONES = {
  fermer: 'interface/fermer', fait: 'interface/fait', ajouter: 'interface/ajouter', precedent: 'interface/precedent',
  suivant: 'interface/suivant', revenir: 'interface/revenir', journal: 'navigation/journal', reglages: 'interface/reglages', compendium: 'navigation/compendium',
  arme: 'objet/arme', carte: 'expedition/cartographie', bourse: 'ressource/bourse', voyage: 'scenario/voyage', chope: 'repos/chope',
  chevronGauche: 'interface/chevron-gauche', destin: 'ressource/destin', blessures: 'ressource/blessures', zoomAvant: 'interface/zoom-avant', zoomArriere: 'interface/zoom-arriere', verrou: 'interface/verrou',
} as const;
/** Les dessins de la planche, par le nom de leur rôle (`ICONES`). */
type Dessins = Record<keyof typeof ICONES, DessinDIcone>;

/** L'appel qui pose une pièce, sous elle. */
const appel = (texte: string) => `<code class="appel">${texte}</code>`;
const piece = (libelle: string, html: string, largeur = 0) => `<figure class="piece"${largeur ? ` style="width:${largeur}px"` : ''}>${html}${appel(libelle)}</figure>`;
const suite = (...pieces: string[]) => `<div class="suite">${pieces.join('')}</div>`;
const large = (l: number, html: string) => `<div style="width:${l}px">${html}</div>`;
/** Une scène, pour les pièces que leur feuille place (bord d'écran, bord de cadre) : `hauteur` en px. */
const scene = (hauteur: number, html: string, largeur = 0) => `<div class="scene-de-planche" style="height:${hauteur}px${largeur ? `;width:${largeur}px` : ''}">${html}</div>`;
const feuille = (titreDeFeuille: string, fond: 'bois' | 'parchemin', ...rangs: string[]) => cadre(rangs.join(''), { ruban: titreDeFeuille, fond, classe: 'feuille' });

const TAILLES = ['menu', 'petit', 'moyen', 'grand', 'maitre'] as const;
const pas = (D: Dessins) => ({ icone: (id: string) => (id === ICONES.precedent ? D.precedent : D.suivant) });
const reglage = (D: Dessins, moins = true, plus = true): Reglage => ({ dessins: { moins: D.precedent, plus: D.suivant }, attrsMoins: 'data-a="moins"', attrsPlus: 'data-a="plus"', moins, plus });
const mesure = (libelle: string, valeur: string, part: number) => ligne({ libelle, valeur, variante: 'mesure', format: 'nombre', dessous: jauge(part, { taille: 'forte' }) });

const comptoir: Registre = {
  entree: 'etablissements', carte: false,
  domaines: [{
    id: 'comptoir', nom: 'Le comptoir', colonie: true, ici: true,
    faits: [{ libelle: 'Commerce', valeur: 'Ouvert' }, { libelle: 'Bois', valeur: '10 Enc.' }],
    etablissements: [
      { id: 'port', nom: 'Les quais', sorte: 'Port de colonie', icone: 'scenario/port', entreprise: false, faits: [{ libelle: 'Niveau', valeur: '1' }] },
      { id: 'courriers', nom: 'Les Éclaireurs', sorte: 'Service de coursiers', entreprise: true,
        faits: [{ libelle: 'Dette', valeur: '9 CO' }, { libelle: 'Livraisons à pied', valeur: 'Bronze 4' }] },
    ],
  }],
};

const cote = () => {
  const camp = comptoir.domaines[0];
  const colonie = { ...camp, etablissements: [
    ...camp.etablissements,
    { id: 'moulin', nom: 'Ferme', sorte: 'Ferme', icone: 'marchand/grain' as const, entreprise: false, faits: [] },
    { id: 'tour', nom: 'Fortification', sorte: 'Fortification', icone: 'scenario/siege' as const, vacant: true, entreprise: false, faits: [] },
  ] };
  return feuille('Colonie', 'bois', suite(piece('panoramaDeLaColonie(colonie)', large(556, panoramaDeLaColonie(colonie)))));
};

const registre = () => feuille('Registre des domaines', 'parchemin',
  suite(piece('registreDesDomaines(registre, choix, filtre)', large(430,
    `<div data-comptoir>${registreDesDomaines(comptoir)}</div>`)),
  piece('accesDuJoueur(lieu)', `<div data-primitive="accesDuJoueur">${accesDuJoueur(comptoir.domaines[0])}</div>`),
  piece('accesALaVisite(id, lieux)', `<div data-primitive="accesALaVisite">${accesALaVisite('comptoir', new Set(['comptoir']))}</div>`)));

/** Un plan carré de la planche, bordé, son trait et son fond à la teinte du texte. */
const planCarre = (corps: string) =>
  `<svg width="120" height="120" viewBox="0 0 120 120" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="currentColor"><rect x="1" y="1" width="118" height="118" fill="none" stroke-width="1"/>${corps}</svg>`;
/** La sortie de chaque sens à son bord, la pointe seule, et une sortie en bouton qui se choisit au clavier
 *  (`cliquerAuClavier`, que `monterLaPlanche` branche). */
const sorties = () => suite(
  piece('flecheDeSortie(x, y, sens, l), à chaque bord', `<div data-primitive="flecheDeSortie">${planCarre(([[119, 60, 1, 0], [60, 119, 0, 1], [1, 60, -1, 0], [60, 1, 0, -1]] as const).map(([x, y, dx, dy]) => flecheDeSortie(x, y, { dx, dy }, 40)).join(''))}</div>`),
  piece('pointeDeFleche(x, y, ux, uy, f)', `<div data-primitive="pointeDeFleche">${planCarre(`<path d="${pointeDeFleche(90, 60, 1, 0, 14)}"/>`)}</div>`),
  piece('cliquerAuClavier(racine) · role="button"', `<div data-primitive="cliquerAuClavier">${planCarre(`<g role="button" tabindex="0" aria-label="Vers Skeggi">${flecheDeSortie(119, 60, { dx: 1, dy: 0 }, 40)}</g>`)}</div>`));

const boutons = (D: Dessins) => feuille('Boutons', 'bois',
  suite(...TAILLES.map((t) => piece(`rond(arme, …, '${t}')`, rond(D.arme, 'Attaquer', '', t))),
    piece('{ survol }', rond(D.arme, 'Attaquer', '', 'moyen', { survol: true })), piece('{ arme }', rond(D.arme, 'Attaquer', '', 'moyen', { arme: true })),
    piece('{ ferme }', rond(D.arme, 'Attaquer', '', 'moyen', { ferme: true })), piece("rond(2, …, 'petit')", rond(2, 'Deux', '', 'petit'))),
  suite(piece('outil(carte, …)', outil(D.carte, 'Carte', '')), piece('{ ouvert }', outil(D.carte, 'Carte', '', { ouvert: true })), piece('{ ferme }', outil(D.carte, 'Carte', '', { ferme: true })),
    piece("{ taille: 'grand' }", outil(D.carte, 'Carte', '', { taille: 'grand' })),
    piece('moinsPlus(entre, reglage)', moinsPlus('<b class="chiffres">3</b>', reglage(D))), piece('{ moins: false }', moinsPlus('<b class="chiffres">0</b>', reglage(D, false))), piece("{ taille: 'petit' }", moinsPlus('<b class="chiffres">3</b>', { ...reglage(D), taille: 'petit' })),
    piece('rondsDuZoom(dessins)', rondsDuZoom(D)), piece('{ rapprocher: false }', rondsDuZoom(D, { rapprocher: false })),
    piece('menuDeGestes(nom, gestes)', menuDeGestes('Autres gestes', plaque('Imprimer', '') + plaque('Copier le texte', ''))),
    piece('menuDeGestes(…), ouvert', scene(200, `<div style="position:absolute;right:0;top:0">${menuDeGestes('Autres gestes', plaque('Imprimer', '') + plaque('Copier le texte', '')).replace('<details', '<details open')}</div>`, 290), 290)),
  suite(...(['grand', 'moyen', 'petit'] as const).map((t) => piece(`medaillon(carte, { taille: '${t}' })`, medaillon(D.carte, { taille: t }))),
    piece('{ vise }', medaillon(D.carte, { taille: 'grand', vise: true })), piece('{ ferme }', medaillon(D.carte, { taille: 'grand', ferme: true })), piece('{ inerte }', medaillon(D.carte, { taille: 'grand', inerte: true }))),
  suite(piece('planDeVille()', scene(286, planDeVille(), 422))),
  sorties(),
  suite(piece('croix(fermer, attrs) · coins(ronds) · retour(…) · ouvrir(…)', scene(300, croix(D.fermer, 'data-a="fermer"')
    + coins(rond(D.journal, 'Journal', 'data-a="journal"') + rond(D.reglages, 'Réglages', 'data-a="reglages"'))
    + retour('Quitter la planche', D.revenir, 'data-a="retour"') + `<div style="position:absolute;top:84px;right:0;left:0">${ouvrir('La carte', D.carte, 'data-a="carte"')}</div>`, 1180))));

const plaques = (D: Dessins) => feuille('Plaques et cartes', 'bois',
  suite(...([['plaque(Attaquer, attrs)', {}], ['{ survol }', { survol: true }], ['{ armee }', { armee: true }], ['{ fermee }', { fermee: true }]] as const).map(([a, o]) => piece(a, plaque('Attaquer', '', o), 140)),
    piece("{ icone, prix: '2/-' }", plaque('Acheter', '', { icone: D.arme, prix: '2/-' }), 190), piece("{ taille: 'geste' }", large(96, plaque('Utiliser une compétence', '', { taille: 'geste' })), 120),
    piece("{ taille: 'petite', aLaLigne }", large(190, plaque('+ Savoir (Quartier des docks d’Altdorf) · max 3', '', { taille: 'petite', aLaLigne: true }))),
    piece("plaque('', …, { prix })", plaque('', '', { prix: '25 PX', taille: 'petite' }), 110)),
  suite(...([["{ taille: 'petite' }", {}], ['petite, armee', { armee: true }], ['petite, fermee, titre', { fermee: true, titre: 'Plus de Chance à dépenser.' }]] as const).map(([a, o]) => piece(a, plaque('Réussite', '', { taille: 'petite', ...o }), 150)),
    piece("{ taille: 'appel', armee }", plaque('Commencer', '', { taille: 'appel', armee: true, icone: D.voyage }), 230), piece('{ numero: 2 }', plaque('Parlons.', '', { numero: '2' }), 190),
    piece('actionDeCoin(plaques, attrs)', scene(130, actionDeCoin(plaque('Continuer', '', { armee: true }) + plaque('Plus tard', ''), ''), 200))),
  suite(piece('carte({ nom, sous, portrait })', large(230, carte({ nom: 'Bjorn', sous: 'Chasseur', attrs: '', portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'petit' }) }))),
    piece('{ armee, marque }', large(230, carte({ nom: 'Bjorn', sous: 'Chasseur', attrs: '', armee: true, marque: 'Action et Mouvement', portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'petit' }) }))),
    piece('{ fermee, titre }', large(230, carte({ nom: 'Bjorn', sous: 'Chasseur', attrs: '', fermee: true, titre: 'Il attend au hameau.', portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'petit' }) })))),
  suite(piece('{ corps, choisie }', large(250, carte({ nom: 'Thurrikz Faziksdottir', sous: 'Soldate · Ligne de front', attrs: '', choisie: true, corps: mesure('Blessures', '13 / 13', 1) + glose({ texte: '400 PX · Destin 2' }), portrait: portrait(BUSTES.mira, 'heros', { taille: 'moyen' }) }))),
    piece('{ corps }', large(250, carte({ nom: 'Kunegunde Bischoff', sous: 'Nonne', attrs: '', corps: mesure('Blessures', '9 / 9', 1) + glose({ texte: '400 PX · Destin 4' }), portrait: portrait(BUSTES.hote, 'heros', { taille: 'moyen' }) }))),
    piece('{ corps, hors }', large(250, carte({ nom: 'Jocelin Brandenstadter', sous: 'Pyromancien', attrs: '', hors: true, corps: mesure('Blessures', '0 / 10', 0) + glose({ texte: 'Hors de combat', variante: 'avertissement' }), portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'moyen' }) }))),
    piece('{ corps, retrait, fermee, titre }', large(250, carte({ nom: 'Athren Siegenhaus', sous: 'Ratier', attrs: '', retrait: true, fermee: true, titre: 'Au séjour à l’hospice.', corps: mesure('Hospice', '3 j', 0.4) + glose({ texte: 'revient dans 3 jours' }), portrait: portrait(BUSTES.mira, 'heros', { taille: 'moyen' }) })))),
  suite(piece('onglets(noms, actif)', scene(40, onglets([['etat', 'État'], ['charge', 'Charge'], ['cargaison', 'Cargaison']], 'etat')), 360),
    piece('onglets à comptes, { geste }', scene(40, onglets([['pj', 'Joueurs', 4], ['pnj', 'PNJ', 12]], 'pj', { geste: 'lieu' })), 260),
    piece("signets(sections, 'combat')", scene(180, signets([{ id: 'tests', nom: 'Tests', compte: 11 }, { id: 'combat', nom: 'Combat', compte: 22, marque: true }, { id: 'destin', nom: 'Destin & Résistance', compte: 1 }], 'combat'), 200), 200)));

const saisies = (D: Dessins, fond: 'bois' | 'parchemin') => feuille(`Saisies · ${fond}`, fond,
  suite(piece('bourse({ icone, heros, avoir })', large(220, bourse({ icone: D.bourse, heros: 'Ilyanwe', avoir: '14/-' }))),
    piece('bourse({ icone, parts, total })', large(300, bourse({ icone: D.bourse, parts: [{ nom: 'Bjorn', part: '10/-', avoir: '14/-', reglage: reglage(D) }, { nom: 'Mira', part: '5/-', avoir: '9/-', reglage: reglage(D, true, false) }], total: '15/-' }))),
    piece('parts sans reglage', large(260, bourse({ icone: D.bourse, parts: [{ nom: 'Bjorn', part: '10/-', avoir: '14/-' }], total: '10/-' })))),
  suite(piece('rangeeDeBourses({ icone, parts, total })', scene(64, rangeeDeBourses({ icone: D.bourse, parts: [{ portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'menu' }), nom: 'Bjorn', part: '10/-', avoir: '14/-', reglage: reglage(D) }, { portrait: portrait(BUSTES.mira, 'heros', { taille: 'menu' }), nom: 'Mira', part: '5/-', avoir: '9/-' }], total: '15/-' }), 340)),
    piece("monnaie('or', 3) · 'argent' · 'cuivre'", `<span>${monnaie('or', 3)} ${monnaie('argent', 12)} ${monnaie('cuivre', 140)}</span>`),
    piece("champ('Nom', attrs, { valeur })", large(200, champ('Nom', '', { valeur: 'Bjorn' }))), piece("champ('', attrs, { attente })", large(200, champ('', '', { attente: 'Un nom…' }))), piece('{ enTitre }', large(300, champ('', '', { valeur: 'Embuscade du pont', enTitre: true }))),
    piece("codeEnCases('Code', valeur, 6)", large(326, codeEnCases('Code', 'K7M2QX', 6))), piece("{ nature: 'nombre' }", large(120, champ('Dé', 'min="1" max="100"', { valeur: '42', nature: 'nombre' }))),
    piece("{ nature: 'lignes' }", large(260, champ('Prédiction', '', { valeur: 'Le loup hurle trois fois.\nLa porte cède.', nature: 'lignes' })))),
  suite(piece("segments(options, 'bois', attrs)", segments([['fer', 'Fer'], ['bois', 'Bois'], ['cuir', 'Cuir']], 'bois', 'data-a="matiere"')),
    piece('{ egaux }', segments([['non', 'Non'], ['oui', 'Oui']], 'oui', 'data-a="oui-non"', { egaux: true })),
    piece('valeur refusée', segments([['fer', 'Fer'], ['bois', 'Bois'], ['cuir', 'Cuir', 'Aucun cuir en réserve']], 'fer', 'data-a="matiere"')),
    piece('pasAPas(lue, { avant, apres }, d)', pasAPas('Bois', { avant: 'data-a="matiere" data-k="fer" aria-label="Fer"', apres: 'data-a="matiere" data-k="cuir" aria-label="Cuir"' }, pas(D))),
    piece('au bout', pasAPas('Cuir', { avant: 'data-a="matiere" data-k="bois" aria-label="Bois"' }, pas(D)))),
  suite(piece("listeAChoisir(arbre, 'reiklander', attrs, { libelle, coche })", large(300, listeAChoisir({ groupes: [
    { nom: 'Humains', groupes: [{ nom: 'Empire', entrees: [{ cle: 'reiklander', nom: 'Reiklander', precision: 'Humains (Reikland)' }, { cle: 'middenlander', nom: 'Middenlander' }] }] },
    { nom: 'Nains', entrees: [{ cle: 'nain', nom: 'Nain des montagnes' }] }] }, 'reiklander', 'data-a="espece"', { libelle: 'Espèce', coche: D.fait }))),
    piece('{ libre }', large(300, listeAChoisir({ entrees: [{ cle: 'corde', nom: 'Corde' }] }, 'Bâton de pèlerin', 'data-a="objet"', { libelle: 'Objet', coche: D.fait, libre: true }))),
    piece("caseACocher('Lanceur', attrs, { coche })", caseACocher('Lanceur', 'data-a="lanceur"', { coche: D.fait })),
    piece('{ cochee }', caseACocher('Mutant', 'data-a="mutant"', { cochee: true, coche: D.fait }))),
  ...(fond === 'parchemin' ? [suite(
    piece('tableauDeSaisie({ tetes, rangs })', large(330, tableauDeSaisie({ tetes: [{ texte: 'Armes' }, { texte: 'Dégâts' }, { texte: 'Qté' }, { texte: '' }], rangs: [['Épée', '+BF+4', '1'], ['Dague', '+BF+2', '2']].map(([n, degats, qte]) => ({
      cellules: [n, degats, champ('', `aria-label="Qté ${n}"`, { valeur: qte, nature: 'nombre' }), plaque('×', `aria-label="Retirer ${n}"`, { taille: 'petite' })] })) }))),
    piece('{ centre }, rangs à tete', large(300, tableauDeSaisie({ centre: true, tetes: [{ texte: '' }, { texte: 'CC*', titre: 'Capacité de Combat (de carrière)' }, { texte: 'CT', titre: 'Capacité de Tir' }, { texte: 'F', titre: 'Force' }],
      rangs: [{ tete: 'Profil', cellules: ['33', '34', '30'] }, { tete: 'Augm.', cellules: ['5', '0', '0'].map((v, i) => champ('', `aria-label="Augm. ${i + 1}"`, { valeur: v, nature: 'nombre' })) }, { tete: 'Total', cellules: ['38', '34', '30'] }] }))),
    ...([false, true] as const).map((fige) => piece(fige ? '{ fige: true }' : 'cadenas({ dessin, nom, … })', cadenas({ dessin: D.verrou, nom: 'le nom', fige, bulle: fige ? 'Figé' : 'Libre', attrs: 'data-a="cadenas"' }), 200)))] : []),
  suite(piece("dialogue({ titre, corps, pied, fermer })", dialogue({ titre: 'Garder en troupe', corps: champ('Nombre', '', { valeur: '5', nature: 'nombre' }), pied: plaque('Garder la troupe', 'data-a="garder"', { armee: true }), fermer: 'data-a="fermer"' }))));

const EMBLEMES = { motifs: { emblemes: { cor: '<svg viewBox="0 0 24 24"><path d="M4 8q9 8 16-3l1 9q-9 8-17-2z" fill="#ead9ab"/></svg>' } } };

const portraits = (D: Dessins) => feuille('Portraits et figures', 'bois',
  suite(...[...TAILLES, 'affiche' as const].map((t) => piece(`portrait(buste, 'heros', { taille: '${t}' })`, portrait(BUSTES.bjorn, 'heros', { taille: t })))),
  suite(piece("'heros', { taille: 'grand' }", portrait(BUSTES.mira, 'heros', { taille: 'grand' })), piece('{ choisi }', portrait(BUSTES.mira, 'heros', { taille: 'grand', choisi: true })), piece("'pnj'", portrait(BUSTES.hote, 'pnj', { taille: 'grand' })),
    piece("'pnj', { choisi }", portrait(BUSTES.hote, 'pnj', { taille: 'grand', choisi: true })), piece("'ennemi'", portrait(BUSTES.orc, 'ennemi', { taille: 'grand' })), piece("'ennemi', { choisi }", portrait(BUSTES.orc, 'ennemi', { taille: 'grand', choisi: true })),
    piece("'esquisse'", portrait(BUSTES.esquisse, 'esquisse', { taille: 'grand' })), piece("portrait(picto(ajouter), 'libre')", portrait(picto(D.ajouter, 26), 'libre', { taille: 'grand' }))),
  suite(piece('bandeauDuGroupe(cases, { ruban })', scene(152, `<div style="position:relative;left:-160px;top:-560px">${bandeauDuGroupe([
    { portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'grand', choisi: true }), nom: 'Bjorn', sous: 'Chasseur', choisi: true, blessures: { texte: '16 / 16', part: 1 } },
    { portrait: portrait(BUSTES.mira, 'heros', { taille: 'grand' }), nom: 'Mira', sous: 'Éclaireuse', blessures: { texte: '6 / 11', part: 6 / 11 }, dit: { icone: D.chope, texte: 'fait parler la taverne' } },
  ], { ruban: 'Le groupe' })}</div>`, 960))),
  suite(piece('rang({ portrait, nom, sous })', large(220, rang({ portrait: portrait(BUSTES.mira, 'heros', { taille: 'moyen' }), nom: 'Mira', sous: 'Éclaireuse' }))),
    piece("{ gothique: 'moyen', ennemi }", large(220, rang({ portrait: portrait(BUSTES.orc, 'ennemi', { taille: 'grand' }), nom: 'Orc', gothique: 'moyen', ennemi: true, sous: 'Cible' }))),
    piece("{ gothique: 'petit', corps, classe: 'hors' }", large(220, rang({ portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'petit' }), nom: 'Thurrikz Faziksdottir', gothique: 'petit', classe: 'hors', corps: mesure('Blessures', '0 / 13', 0) })))),
  suite(piece('cartouche({ icone, nom, sous })', cartouche({ icone: D.chope, nom: 'Odelina Landau', sous: 'L’aubergiste' })), piece('{ marque }', cartouche({ icone: D.chope, nom: 'Palier 2', marque: 'Neuf', sous: 'Auberge relais' })),
    piece('{ ferme }', cartouche({ icone: D.chope, nom: 'Palier 1', sous: 'en ruine', ferme: true })),
    piece("{ taille: 'titre' }", large(372, cartouche({ icone: D.voyage, nom: 'Lisière du Reikwald', sous: 'Salle 1 sur 6 · jour 12', taille: 'titre' }))),
    piece("{ taille: 'titre', fin: choixDesRegles({ libelle, valeurs }) }", large(372, cartouche({ icone: D.chope, nom: 'Les Rats d’Égout', sous: 'Composer le groupe', taille: 'titre',
      fin: choixDesRegles({ libelle: 'Règles', valeurs: [{ libelle: '4e', presse: false, refus: null }, { libelle: '5e', presse: true, refus: null }] }) }))),
    piece('picto(arme, 16) · picto(arme) · picto(arme, 32)', `<span>${picto(D.arme, 16)} ${picto(D.arme)} ${picto(D.arme, 32)}</span>`)),
  suite(piece('carteIllustree({ vignette, nom, test, mesures })', large(320, carteIllustree({ vignette: picto(D.arme, 100, '', 1.3), nom: 'Épée', test: { libelle: 'Corps à corps', valeur: 42 },
    mesures: [{ libelle: 'Dégâts', valeur: '+BF+4' }, { libelle: 'Allonge', valeur: 'Moyenne' }] })))),
  suite(piece('ecu({ champ, embleme }, dessins)', large(100, ecu({ champ: '#6b1d14', embleme: 'cor' }, EMBLEMES))), piece('ecu({}, dessins)', large(100, ecu({}, EMBLEMES))),
    ...[false, true].map((loin) => piece(`figureEnScene(id, { x, pied, hauteur${loin ? ', loin' : ''} }, dessins)`, scene(200, figureEnScene('bjorn', { x: 75, pied: 0, hauteur: 200, loin }, { figurine: () => `<svg viewBox="-75 -182 150 200"><g>${CORPS}</g></svg>` }), 150)))));

const marques = (D: Dessins, fond: 'bois' | 'parchemin') => feuille(`Marques · ${fond}`, fond,
  suite(...(['grand', 'moyen', 'petit'] as const).map((t) => piece(`disque(3, { taille: '${t}' })`, disque(3, { taille: t }))), piece('{ vide }', disque(0, { vide: true })),
    piece("reserves(jetons, 'grand')", reserves([{ valeur: 2, icone: picto(D.destin, 20), nom: 'Destin' }, { valeur: 0, icone: picto(D.blessures, 20), nom: 'Résilience' }], 'grand'))),
  suite(...TAILLES.map((t) => piece(`sceau(blessures, '${t}')`, sceau(D.blessures, t))), piece("sceau(7, 'grand')", sceau(7, 'grand')), piece("{ etat: 'reussite' }", sceau(7, 'grand', { etat: 'reussite' })),
    piece("{ etat: 'critique' }", sceau(9, 'grand', { etat: 'critique' })), piece("sceau('', 'grand', { etat: 'vide' })", sceau('', 'grand', { etat: 'vide' })), piece("sceau(4, 'maitre', { de: 'd10' })", sceau(4, 'maitre', { de: 'd10' })), piece("d10('7') · d10('10') · d10('')", `<span>${d10('7')} ${d10('10')} ${d10('')}</span>`), piece("d10('4', 'grand')", d10('4', 'grand'))),
  suite(piece('rangDePas({ pleins: 3, total: 5 })', rangDePas({ pleins: 3, total: 5 })), piece("{ taille: 'petit' }", rangDePas({ pleins: 2, total: 4, taille: 'petit' })), piece("{ teinte: 'cire' }", rangDePas({ pleins: 2, total: 4, teinte: 'cire' })),
    piece("{ forme: 'clous' }", rangDePas({ pleins: 6, total: 8, forme: 'clous' })), piece('reglette(.6)', reglette(0.6)), piece('reglette(.3, null)', large(140, reglette(0.3, null)))),
  suite(piece("jauge(.6)", large(140, jauge(0.6))), piece("{ taille: 'forte' }", large(140, jauge(0.6, { taille: 'forte' }))), piece("{ teinte: 'or', ajout: .2 }", large(140, jauge(0.5, { teinte: 'or', taille: 'forte', ajout: 0.2 })))),
  suite(piece('filet()', large(100, filet())), piece('{ fondu }', large(100, filet({ fondu: true }))), piece('{ losange }', large(100, filet({ losange: true }))), piece('{ or, losange }', large(100, filet({ or: true, losange: true }))),
    piece("cadre(…, { ruban, tete: clouer() })", scene(90, cadre('', { ruban: 'Clous', tete: clouer(), classe: 'echantillon' }), 220)),
    piece("ruban('Rubrique')", scene(40, ruban('Rubrique'), 180))));

const titres = (fond: 'bois' | 'parchemin') => feuille(`Titres et textes · ${fond}`, fond,
  suite(piece("titre({ texte })", titre({ texte: 'Un héritage à Bögenhafen' })), piece("rubrique({ texte, note })", rubrique({ texte: 'Compétences de carrière', note: 'une Augmentation à la fois' })),
    piece('filet() + rubrique({ texte })', large(220, `${filet()}${rubrique({ texte: 'Lots en cale' })}`))),
  suite(piece('ligne({ libelle, valeur })', large(230, ligne({ libelle: 'Poursuivant', valeur: 'Cogue pirate' }))), piece("{ format: 'nombre' }", large(150, ligne({ libelle: 'Blessures', valeur: '10 / 14', format: 'nombre' }))),
    piece("{ variante: 'empilee' }", large(160, ligne({ libelle: 'Race', valeur: 'Humains (Reikland)', variante: 'empilee' })))),
  suite(piece("{ variante: 'mesure', dessous: jauge(…) }", large(200, mesure('Blessures', '13 / 13', 1))), piece("{ variante: 'mesure', dessous: rangDePas(…) }", large(200, ligne({ libelle: 'Palier', valeur: '2 / 4', variante: 'mesure', format: 'nombre', dessous: rangDePas({ pleins: 2, total: 4, taille: 'petit' }) }))),
    piece("{ variante: 'tabulaire' } · etat 'tombee', 'somme'", large(250, `<table>${ligne({ libelle: 'Prix de base', valeur: '2 CO', variante: 'tabulaire', format: 'nombre' })}${ligne({ libelle: 'Marchandage', valeur: '−4/-', variante: 'tabulaire', format: 'nombre', etat: 'tombee' })}${ligne({ libelle: 'Total', valeur: '1 CO 16/-', variante: 'tabulaire', format: 'nombre', etat: 'somme' })}</table>`))),
  suite(piece('sousTitre({ texte })', sousTitre({ texte: 'Chasseur · Argent 1' })), piece('glose({ texte })', glose({ texte: 'Changer coûte 100 PX.' })), piece("{ variante: 'avertissement' }", glose({ texte: 'Coût doublé', variante: 'avertissement' })),
    ...(fond === 'parchemin' ? [piece("{ variante: 'consigne' }", large(220, glose({ texte: 'Choisissez une cible.', variante: 'consigne' })))] : [])),
  suite(...(['grand', 'moyen', 'petit'] as const).map((t) => piece(`nom({ texte, taille: '${t}' })`, nom({ texte: 'Aldric Haas', taille: t })))));

const listes = (D: Dessins, fond: 'bois' | 'parchemin') => feuille(`Listes · ${fond}`, fond,
  suite(piece('etiquette({ texte })', etiquette({ texte: 'Orc a peur' })), ...(['or', 'cire', 'fer'] as const).map((t) => piece(`{ teinte: '${t}' }`, etiquette({ texte: 'Hôte', teinte: t }))),
    piece("{ variante: 'pastille' }", etiquette({ texte: 'Initiative', variante: 'pastille' })), piece("{ variante: 'compte', teinte: 'or' }", etiquette({ texte: '100 PX', variante: 'compte', teinte: 'or' })), piece('{ texte, valeur }', etiquette({ texte: 'Hache', variante: 'compte', valeur: 2 }))),
  suite(piece("mention({ genre: 'talent', nom, apercu })", mention({ genre: 'talent', nom: 'Sixième sens', apercu: { nom: 'Sixième sens', nature: 'Talent', texte: 'Le texte du livre, au survol.' } })),
    piece('{ rang }', mention({ genre: 'trait', nom: 'Protectrice', rang: 2 })), piece("{ genre: 'caracteristique', rang }", mention({ genre: 'caracteristique', nom: 'CC', rang: '+5' })), piece('{ malus }', mention({ genre: 'caracteristique', nom: 'CC', rang: '−3', malus: true })),
    piece("{ genre: 'etat', rang }", mention({ genre: 'etat', nom: 'À Terre', rang: 1 })), piece('{ choisie }', mention({ genre: 'talent', nom: 'Seconde vue', choisie: true })), piece('{ refus }', mention({ genre: 'sort', nom: 'Dard', refus: 'Déjà connu' }))),
  suite(piece('ligneDeListe({ marque: puce(), nom, fin })', large(260, ligneDeListe({ marque: puce(), nom: 'Apothicaire', fin: etiquette({ texte: '100 PX', variante: 'compte' }) }))),
    piece('{ precision, apercu }', large(260, ligneDeListe({ marque: puce(), nom: 'Garder les jets', precision: 'Intelligence · Ténacité', apercu: { nom: 'Garder les jets', nature: 'Talent', texte: 'Le texte du livre, au survol.' } })))),
  suite(piece('{ marque: puce(fait), choisie }', large(260, ligneDeListe({ marque: puce(D.fait), nom: 'Lettrés', choisie: true }))),
    piece('{ marque: picto(arme), refus }', large(260, ligneDeListe({ marque: picto(D.arme, 16), nom: 'Arme lourde', refus: 'Trop lourde' })))),
  suite(piece("{ nom: nom({ taille: 'petit' }), fin }", large(260, ligneDeListe({ nom: nom({ texte: 'Greta Hartmann', taille: 'petit' }), fin: '<em class="chiffres">3</em>' }))),
    ...(fond === 'parchemin' ? [piece('{ fin: champ(…) + listeAChoisir(…) + chiffres }', large(460, ligneDeListe({ marque: mention({ genre: 'caracteristique', nom: 'Int' }), nom: 'Savoir',
      fin: `${listeAChoisir({ entrees: [{ cle: 'docks', nom: 'Docks' }] }, 'docks', 'data-a="specialisation"', { coche: D.fait })}${champ('', 'aria-label="Augm."', { valeur: '5', nature: 'nombre' })}<em class="chiffres">35</em>` }))),
      piece('{ fin: chiffres.depasse }', large(160, ligneDeListe({ nom: 'Dur à cuire', fin: '<em class="chiffres depasse">4 / 3</em>' })))] : []),
    piece('{ fin: plaque(…) }', large(260, ligneDeListe({ marque: puce(), nom: 'Frénésie', fin: plaque('Apprendre', 'data-a="apprendre"', { taille: 'petite' }) })))),
  suite(piece('puce()', puce()), piece('puce(fait)', puce(D.fait)), piece('separateur()', `<span>Fer${separateur()}Bois</span>`)));

const pages = (D: Dessins) => feuille('Pages et survols', 'bois',
  suite(piece("issue('Victoire', { suite, geste })", scene(300, issue('Victoire', { suite: 'Les orcs fuient vers la forêt.', geste: plaque('Continuer', 'data-a="continuer"', { armee: true, taille: 'appel' }) }), 600), 600),
    piece('colonne({ tete, corps, pied, geste, note })', scene(300, cadre(colonne({ tete: titre({ texte: 'Équipement' }), corps: [1, 2, 3, 4, 5, 6, 7, 8].map((k) => ligneDeListe({ marque: puce(), nom: `Objet ${k}` })).join(''), pied: ligne({ libelle: 'Encombrement', valeur: '7 / 8', variante: 'mesure', format: 'nombre', dessous: jauge(7 / 8, { teinte: 'or', taille: 'forte' }) }), geste: plaque('Partir', '', { armee: true }), note: glose({ texte: 'le détail au survol' }) }), { fond: 'parchemin', classe: 'echantillon' }), 300), 300),
    piece('defile(contenu)', scene(140, defile([1, 2, 3, 4, 5, 6, 7].map((k) => `<p>Ligne ${k} de ce qui défile.</p>`).join(''))), 200),
    piece('pasDePage({ precedent, suivant }, { lue })', `<div data-pagine>${pasDePage({ precedent: D.precedent, suivant: D.suivant }, { lue: 'Page 1 sur 2', classe: 'folio' })}</div>`),
    piece('cartesPaginees(cartes, choisie, parPage, dessins)', large(300, cartesPaginees(['Bjorn', 'Mira', 'Aldric', 'Greta'].map((n) => carte({ nom: n, sous: 'Membre du groupe', attrs: 'data-a="membre"', armee: n === 'Mira' })), 1, 3, { precedent: D.precedent, suivant: D.suivant })), 300),
    piece('prose(textes, cle)', large(300, cadre(`<div class="panneau-de-pieces">${prose(['Un paragraphe du livre, son **gras** et son *italique*.\n\n- une liste\n- du livre'], 'prose de la planche')}</div>`, { fond: 'parchemin', classe: 'echantillon' })))),
  suite(piece('caseObjet({ icone, nom, apercu, compte, attrs })', caseObjet({ icone: D.arme, nom: 'Épée', compte: 2, attrs: 'data-a="objet"', apercu: { nom: 'Épée', nature: 'Arme', texte: 'Dégâts +4.' } })),
    piece("{ taille: 'grande', refus }", caseObjet({ icone: D.chope, nom: 'Bière', taille: 'grande', attrs: 'data-a="objet"', refus: 'Sac plein', apercu: { nom: 'Bière', nature: 'Provision' } })),
    piece('caseObjet({ nom, apercu }) : vide', caseObjet({ nom: 'Vide', apercu: { nom: 'Vide' } })),
    piece('data-bulle : la bulle (survols)', `<span class="glose" data-bulle="Bonus de Force">BF, au survol</span>`),
    piece('apercuDe(apercu) : l’aperçu (survols)', `<span class="glose"${apercuDe({ nom: 'Jocelin Brandenstadter', nature: 'Pyromancien · Feu · Lanceur de sorts · Humain', texte: 'Le texte du livre, en romain, sur plusieurs lignes.', pied: 'Hors de combat' })}>un aperçu, au survol</span>`),
),
  suite(piece('poste({ nom, sous, icone })', scene(130, `<div style="position:absolute;left:100px;top:20px">${poste({ nom: 'Le comptoir', sous: 'Parler à l’aubergiste', icone: D.chope })}</div>`, 200), 200),
    piece('poste({ nom, icone, tenants })', scene(130, `<div style="position:absolute;left:100px;top:20px">${poste({ nom: 'La table', icone: D.chope, tenants: [portrait(BUSTES.bjorn, 'heros')] })}</div>`, 200), 200),
    piece('hote({ icone, nom, sous, corps, pointe })', scene(190, hote({ icone: D.chope, nom: 'L’aubergiste', sous: 'La Diligence', cle: 'hote de la planche', corps: '<p>Il reste un lit sous les combles.</p>', pointe: 120, attrs: 'style="left:20px;top:20px;width:260px;height:120px"' }), 300), 300),
    piece('marqueDeScene(icone, attrs)', scene(70, `<div style="position:absolute;left:35px;top:25px">${marqueDeScene(D.fait, 'aria-label="Ouvrir le coffre"')}</div>`, 70), 70)),
  suite(piece("apercu({ nom, nature, corps, pied }, { vers: 'gauche' })", scene(150, apercu({ nom: 'Épée', nature: 'Arme', corps: '<p>Dégâts +4.</p>', pied: 'Sac plein' }, { attrs: 'style="left:12px;top:0"' }), 340), 340),
    piece('bulle(texte)', scene(150, `<span style="position:absolute;left:160px;top:120px">${bulle('Plus de Chance à dépenser.')}</span>`, 320), 320)),
  suite(piece('rond au bord de l’écran : la bulle se recale, sa pointe suit le porteur', scene(70, `<div style="position:absolute;right:0;top:30px">${rond(D.fermer, 'Fermer ce panneau', 'data-a="fermer"', 'petit')}</div>`, 1180))),
  suite(piece('cadre(fondDeCarton({ vignette, titre, surTitre, texte, gestes }), { classe: carton })', scene(290, cadre(fondDeCarton({ vignette: portrait(BUSTES.hote, 'pnj', { taille: 'affiche' }), titre: 'Le pont', surTitre: 'Salle 1', texte: '<p>Le récit de la salle, qui défile entre le titre et les gestes.</p>', gestes: plaque('Continuer', '', { armee: true }) }), { classe: 'carton echantillon-carton' }), 960), 960)));

/** L'écran de gestion et la fiche d'un personnage, réduits de moitié : la réduction tient l'écran, fixe, dans sa scène. */
const ecrans = (D: Dessins) => feuille('Écrans', 'bois',
  suite(piece('encadreImprime({ nom, colonnes, rubriques })', encadreImprime({
    nom: 'Greta Holzmann', sousTitres: ['Ratière'],
    colonnes: [['M', 4], ['CC', 33], ['CT', 34], ['F', 30], ['E', 35], ['I', 32], ['Ag', 36], ['Dex', 30], ['Int', 30], ['FM', 31], ['Soc', 30], ['B', 12]],
    rubriques: [{ titre: 'Traits', lignes: [{ libelle: 'Vision nocturne', texte: 'Voit dans la pénombre.' }] }],
  }))),
  suite(piece('figure(1)', large(100, figure(1)), 120), piece('figure(0.4)', large(100, figure(0.4)), 120)),
  suite(piece("ecran({ nom, cadres: fiche({ identite, bande, gauche, droite }), socle, fermer })", `<div style="width:640px;height:360px;overflow:hidden"><div style="width:1280px;height:720px;transform:scale(.5);transform-origin:0 0">${ecran({
    nom: 'Bjorn', fermer: D.fermer,
    cadres: fiche({
      identite: { portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'grand' }), nom: 'Bjorn', lignes: ['Humain', 'Soldat', 'Destin 2'], precision: 'Pour l’Empereur !', blessures: { pv: 9, max: 13 }, pied: plaque('Renvoyer', '', { taille: 'petite' }) },
      bande: [{ abr: 'CC', valeur: 41, marquee: true }, { abr: 'CT', valeur: 30 }, { abr: 'F', valeur: 35, reglage: reglage(D) }],
      gauche: { contenu: ligneDeListe({ marque: puce(), nom: 'Corps à corps' }), ruban: 'Compétences' },
      droite: { contenu: ligneDeListe({ marque: puce(D.fait), nom: 'Frénésie' }), onglets: onglets([['talents', 'Talents'], ['equipement', 'Équipement']], 'talents') },
    }),
    socle: { cartes: [carte({ nom: 'Bjorn', sous: 'Soldat', attrs: '', portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'grand' }), choisie: true })] },
  })}</div></div>`, 640),
  piece("ecran({ classe: 'lieu', cadres: issueAuxPlaces(…) + fenetreDuBas(…) + rondDeFin(…) })", `<div style="width:640px;height:360px;overflow:hidden"><div style="width:1280px;height:720px;transform:scale(.5);transform-origin:0 0">${ecran({
    nom: 'Victoire', classe: 'lieu',
    cadres: issueAuxPlaces('Victoire', { suite: '20 PX pour chaque membre' })
      + fenetreDuBas('Butin', { 'pleine-gauche': ligneDeListe({ marque: puce(), nom: 'Berta' }), 'pleine-centre': ligneDeListe({ marque: puce(), nom: 'Orc ×1' }) }, [plaque('Dépecer', '', { taille: 'geste' })])
      + rondDeFin(D.suivant, 'Reprendre'),
  })}</div></div>`, 640),
  piece("ecran({ classe: 'sur-le-jeu', cadres: titreLibre(…) + entrees(…) })", `<div style="width:640px;height:360px;overflow:hidden"><div style="width:1280px;height:720px;transform:scale(.5);transform-origin:0 0">${ecran({
    nom: 'Menu de la partie', classe: 'sur-le-jeu',
    cadres: titreLibre({ sur: 'Partie en pause', nom: 'Menu de la partie', filet: true })
      + entrees({ principale: plaque('Reprendre', '', { armee: true, icone: D.suivant, taille: 'appel' }), reprise: 'Steinbruck', autres: plaque('Sauvegardes', '', { icone: D.journal, taille: 'appel' }) }),
  })}</div></div>`, 640)),
  suite(piece('ecran({ nom, cadres: compendium({ barre, liste, fiche, index }) })', `<div style="width:640px;height:360px;overflow:hidden"><div style="width:1280px;height:720px;transform:scale(.5);transform-origin:0 0">${ecran({
    nom: 'Compendium',
    cadres: compendium({
      barre: { livre: D.compendium, titre: 'Compendium', recherche: { champ: champ('', '', { attente: 'Rechercher…' }) }, fil: `${renvoi('Compétences')} › ${renvoi('Talents')} › <b>Négociateur</b>`, fermer: croix(D.fermer, '') },
      liste: {
        titre: 'Talents', compte: 187, filtres: filtreDeLivre({ libelle: 'Livre', valeurs: [{ texte: 'LDB', valeur: 168, tenue: true }, { texte: 'VDM', valeur: 8 }], reste: { texte: '+6' } }),
        rangees: [{ nom: 'Nanti', livre: 'LDB' }, { nom: 'Négociateur', livre: 'LDB', choisie: true }, { nom: 'Noblesse', livre: 'LDB' }], rail: railDeLettres(['M', 'N', 'O'], 'N'),
      },
      fiche: {
        nom: 'Négociateur', genre: 'Talent', source: 'LDB p. 142',
        gauche: `${pucesDeFiche([{ rubrique: 'Max', valeur: 'Bonus de Sociabilité' }, { rubrique: 'Test', valeur: renvoi('Marchandage') }])}${proseARenvois('Quand vous utilisez la Compétence Marchandage, vous réduisez ou augmentez le prix des produits de 10 % supplémentaires.', [{ texte: 'Marchandage' }])}`,
        renvois: renvoisDeFiche({ groupes: [{ cle: 'carrieres', rubrique: 'Carrières', compte: 2 }, { cle: 'creatures', rubrique: 'Créatures', compte: 19 }], ouvert: 'carrieres', legende: 'toutes, la colonne défile', noms: [{ nom: renvoi('Apothicaire'), note: 'N2' }, { nom: renvoi('Colporteur'), note: 'N2' }] }),
      },
    }),
  })}</div></div>`, 640),
  piece("monterLeGabarit('atelier', vue, dessins)", `<div style="width:640px;height:360px;overflow:hidden"><div style="width:1280px;height:720px;transform:scale(.5);transform-origin:0 0">${atelierDuKit({
    titre: 'Atelier', montre: 'gauche',
    lieux: [{ id: 'personnages', nom: 'Personnages', compte: 12, ouvert: true }, { id: 'rencontres', nom: 'Rencontres', compte: 3 }],
    fichiers: { nom: 'Fichiers', gestes: [{ a: 'importer', libelle: 'Importer' }] },
    gauche: {
      tete: { retour: { a: 'terminer', libelle: 'Terminé' }, titre: 'Modifier Greta', geste: { a: 'annuler', libelle: 'Annuler', fermee: true }, onglets: [{ id: 'identite', nom: 'Identité', ouvert: true }, { id: 'talents', nom: 'Talents' }] },
      corps: { cle: 'identite', html: ligneDeListe({ marque: puce(), nom: 'Un réglage', fin: etiquette({ texte: '3', variante: 'compte' }) }) },
    },
    droite: {
      gestes: [{ a: 'garder', libelle: 'Garder', armee: true }, { a: 'autre', libelle: 'Un autre' }], menu: { nom: 'Autres gestes', gestes: [{ a: 'imprimer', libelle: 'Imprimer' }] },
      corps: { cle: 'greta', html: nom({ texte: 'Greta Hartmann', taille: 'grand' }) + prose(['Le texte de la chose ouverte, qui défile seul.'], 'atelier') },
      pied: { texte: 'Ce que le pied dit', gestes: [{ a: 'poser', libelle: 'Poser' }] },
    },
  }, { icone: () => D.chevronGauche })}</div></div>`, 640),
  piece('compendium({ …, index })', `<div style="width:640px;height:360px;overflow:hidden"><div style="width:1280px;height:720px;transform:scale(.5);transform-origin:0 0">${ecran({
    nom: 'Index',
    cadres: compendium({
      barre: { livre: D.compendium, titre: 'Compendium', fil: renvoi('Tables'), fermer: croix(D.fermer, '') },
      liste: { titre: 'Tables', compte: '' }, fiche: { gauche: '' },
      index: { titre: 'Index', resume: '7 familles', familles: [{ nom: 'Monde', compte: 20 }, { nom: 'Tables', compte: 63, choisie: true }], categories: [{ nom: 'Oups !', compte: 8 }, { rubrique: 'Calendrier' }, { nom: 'Calendrier — Mois', compte: 12, tenue: true }] },
    }),
  })}</div></div>`, 640)));

/** Une scène d'écran réduite de moitié, la fenêtre du bas `fenetre` au bas. */
const reduite = (nom: string, fenetre: string) => `<div style="width:640px;height:360px;overflow:hidden"><div style="width:1280px;height:720px;transform:scale(.5);transform-origin:0 0">${ecran({ nom, classe: 'lieu', cadres: fenetre })}</div></div>`;

/** Les pièces du jet dans la fenêtre du bas : un duel tombé, puis un jet avant le dé ; les pièces seules dessous. */
const jets = (D: Dessins) => {
  const heros = portrait(BUSTES.bjorn, 'heros', { taille: 'grand' });
  const touches = [{ icone: picto(D.blessures, 17, '', 1.8), nom: 'Blessures', valeur: '−4', ton: 'perte', bulle: '' }, { icone: null, nom: 'État', valeur: 'À terre', ton: 'perte', bulle: '' }];
  return feuille('Jet', 'bois',
    suite(piece("fenetreDuBas(ruban, { gauche: campDuTesteur(…), droite: campDuTesteur({ cote: 'droite', … }), ...verdict(…) }, plaques)", reduite('Duel', fenetreDuBas('Jet d’attaque', {
      gauche: jet.campDuTesteur({ portrait: heros, nom: 'Bjorn', ligne: 'Corps à corps', seuil: '≤ 45', des: ['2', '3'], total: '23', sens: 'reussite', mot: 'Réussite', dr: 'DR +2' }),
      droite: jet.campDuTesteur({ cote: 'droite', portrait: heros, nom: 'Kurt', ligne: 'Esquive', seuil: '≤ 30', des: ['1', '6'], total: '61', mot: 'Échec', dr: 'DR −3' }),
      ...jet.verdict({ sous: 'Corps à corps', mot: 'Réussite', sens: 'reussite', consequences: jet.consequences(touches), dr: 'DR net +5', phrase: 'Bjorn touche Kurt.' }),
    }, [plaque('Appliquer', '', { taille: 'geste', armee: true })])), 640),
    piece("…reglage({ figure: silhouette(86, …), lignes: [options(…), bascule(…)] }) · camp({ cote: 'droite', rangee: silhouette(50, …) }) · testeurs(…)", reduite('Avant le dé', fenetreDuBas('Jet d’attaque', {
      gauche: jet.campDuTesteur({ portrait: heros, nom: 'Bjorn', ligne: 'Corps à corps', seuil: '≤ 45', reglages: [reglage(D), reglage(D)] }),
      droite: jet.camp({ cote: 'droite', classe: 'touche', portrait: heros, nom: 'Kurt', ligne: 'Touché', rangee: `<div class="des">${jet.silhouette(50, { brasG: 'touchee' })}</div>` }),
      ...jet.reglage({ sous: 'Épée', mot: 'Test opposé', figure: jet.silhouette(86, { tete: 'choisie' }),
        lignes: [jet.options([plaque('Prudente', '', { taille: 'petite', armee: true }), plaque('Normale', '', { taille: 'petite' })]), jet.bascule('Charge', true)], phrase: 'Bjorn vise la tête.' }),
      testeurs: jet.testeurs('Testeur', [{ portrait: heros, choisi: true }, { portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'menu' }), choisi: false }]),
    }, [plaque('Lancer', '', { taille: 'geste', armee: true })])), 640),
    piece('fenetreAuRole(fenetreDuBas(…))', reduite('Au rôle', fenetreAuRole(fenetreDuBas('Race', {
      gauche: rubrique({ texte: 'Tableau des Races aléatoires' }), centre: glose({ texte: 'Un d100 : la rangée atteinte est la race du personnage.' }),
    }, [plaque('Lancer le dé', '', { taille: 'geste', armee: true })]))), 640)),
    piece('avisDeLaScene(texte)', reduite('Avis', avisDeLaScene('Engagé : se désengager avant de rejoindre une autre cible.')), 640),
    piece('avisDeLaScene(texte, { consigne: true })', reduite('Consigne', avisDeLaScene('Pose de la zone : cliquez l’endroit où poser la zone.', { consigne: true })), 640),
    suite(piece('bascule(libelle, allumee)', `${jet.bascule('Charge', true)}${jet.bascule('Riposte')}`),
      piece("silhouette(86, { tete: 'choisie', brasD: 'touchee' })", jet.silhouette(86, { tete: 'choisie', brasD: 'touchee' })),
      piece('consequences(liste)', `<div id="jet">${jet.consequences(touches)}</div>`)));
};

/** La teinte de chaque visuel, de chaque projectile et de chaque traînée sur la planche, celle d'un rendu qui le porte
 *  (`rendus.json`) ou du Domaine qui le joue (`domains.json`). */
const TEINTES: Record<NomDeVisuel | NomDeProjectile | NomDeTrainee, string> = {
  'eclair-de-bouche': '#ffb050', canalisation: '#9b7bff', etincelles: '#d8d8e0', poussiere: '#c8b48a', explosion: '#ff8030', 'eclat-magique': '#9b7bff',
  halo: '#ffe08a', 'gerbe-de-flammes': '#ff6a2a', nuage: '#a6d03a', onde: '#e8e8ff', 'nappe-de-flammes': '#ff6a20', entaille: '#d8d8e0', sillage: '#d8d8e0', choc: '#c8a080',
  foudre: '#5fb8ff', eblouissement: '#fff6d0', 'poussiere-d-or': '#ffd23f', 'brume-rampante': '#9a9aa8', 'griffes-d-ambre': '#b5651d', ronces: '#5fd35f',
  suaires: '#a77bd6', bourbier: '#5a1a6a', 'crocs-du-sol': '#c0392b', dechirure: '#c02060', fureur: '#c0392b', effroi: '#8fa8c8',
  griffures: '#b04030', machoires: '#a8281e', balayage: '#7f9a4a', encorne: '#d8c8a0', fouet: '#8a4a9a', claquement: '#d0607a', givre: '#a8dcff',
  petrification: '#b0aca0', secousse: '#9c8462', dissipation: '#9b7bff',
  'poussiere-de-course': '#c8b48a', 'elan-de-charge': '#d08a3a', glissade: '#9c8462',
  fleche: '#c8b48a', carreau: '#a89070', balle: '#ffb050', boulet: '#ffa040', pierre: '#a0a0a0', 'objet-lance': '#c0c0c8', 'trait-magique': '#9b7bff',
  'jet-de-flammes': '#ff6a20', 'jet-de-souffle': '#6fbf3f', eclair: '#5fb8ff', rayon: '#fff6d0',
};
/** La scène d'un effet de la planche, qui le rejoue en boucle (`jouerLesEffets`) ; `secoue` l'ébranle à chaque fois. */
const effet = (genre: 'visuel' | 'projectile' | 'trainee' | 'geste', nom: string, largeur: number, { secoue = false, primitive = '' } = {}) =>
  `<div class="scene-d-effet" data-effet="${genre}" data-nom="${nom}"${secoue ? ' data-secoue' : ''}${primitive ? ` data-primitive="${primitive}"` : ''} style="position:relative;width:${largeur}px;height:170px"></div>`;

const effets = () => feuille('Effets', 'parchemin',
  `<div data-primitive="calqueDEffets">`,
  suite(...(Object.keys(VISUELS) as NomDeVisuel[]).map((n) => piece(`VISUELS['${n}']`, effet('visuel', n, 130)))),
  suite(...(Object.keys(PROJECTILES) as NomDeProjectile[]).map((n) => piece(`PROJECTILES['${n}']`, effet('projectile', n, 250)))),
  suite(...(Object.keys(TRAINEES) as NomDeTrainee[]).map((n) => piece(`TRAINEES['${n}']`, effet('trainee', n, 250)))),
  suite(piece("vignetteDuGeste(x, pied, 'Frénésie', { couleur })", effet('geste', 'Frénésie', 180, { primitive: 'vignetteDuGeste' }))),
  suite(piece("secouer(el, 7) sous VISUELS['entaille']", effet('visuel', 'entaille', 130, { secoue: true, primitive: 'secouer' }))),
  '</div>');

/** Les sons de démonstration de la planche, recopiés du registre (`src/data/schemas/sons/defs/`), que le site des pages
 *  dépose sous `sons/` ; chacun joue au clic sur son bouton (`data-son`). */
const SONS: Record<string, Son> = {
  tranche: { id: 'tranche', fichiers: ['tranche-1.ogg', 'tranche-2.ogg'], volume: 1, canal: 'effets' },
  impact: { id: 'impact', fichiers: ['impact-1.ogg', 'impact-2.ogg', 'impact-3.ogg'], volume: 1, canal: 'effets' },
  parade: { id: 'parade', fichiers: ['parade-1.ogg', 'parade-2.ogg'], volume: 1, canal: 'effets' },
  critique: { id: 'critique', fichiers: ['critique.ogg'], volume: 0.8, canal: 'effets' },
  sort: { id: 'sort', fichiers: ['sort.ogg'], volume: 0.8, canal: 'effets' },
  hurlement: { id: 'hurlement', fichiers: ['hurlement-1.ogg', 'hurlement-2.ogg', 'hurlement-3.ogg'], volume: 0.9, canal: 'effets' },
};

const sons = (D: Dessins) => feuille('Sons', 'parchemin',
  `<div data-primitive="lecteurDeSons">`,
  suite(...Object.keys(SONS).map((n) => piece(`lecteurDeSons(gain).jouer(SONS['${n}'])`, outil(D.arme, n, `data-son="${n}"`)))),
  '</div>',
  suite(piece("varianteDuSon(SONS['impact']), quatre fois", `<p class="glose" data-primitive="varianteDuSon">${[1, 2, 3, 4].map(() => varianteDuSon(SONS.impact)).join(' · ')}</p>`, 420)));

/** La marque de chaque visuel sur la planche, sous un nom et une teinte de démonstration : ceux d'une entité qui la porte
 *  (`src/data/etats.json`, `psychology.json`, `actions.json`, la Focalisation au violet de l'arcane) ; `flammeche` et `lueur`, visuels de lumière qu'aucun État ne porte, un nom et une teinte de
 *  flamme. */
const MARQUES_DE_LA_PLANCHE: Record<NomDeMarque, MarqueAPeindre> = {
  feu: { texte: 'En flammes', couleur: '#ff7a2a', visuel: 'feu' },
  flammeche: { texte: 'Flammèche', couleur: '#ffd070', visuel: 'flammeche' },
  lueur: { texte: 'Lueur', couleur: '#ffd070', visuel: 'lueur' },
  etoiles: { texte: 'Sonné', couleur: '#e0d060', visuel: 'etoiles' },
  sommeil: { texte: 'Inconscient', couleur: '#6a6a90', visuel: 'sommeil' },
  effroi: { texte: 'Brisé', couleur: '#c060c0', visuel: 'effroi' },
  sursaut: { texte: 'Surpris', couleur: '#e8b830', visuel: 'sursaut' },
  voile: { texte: 'Aveuglé', couleur: '#8a8aa8', visuel: 'voile' },
  bourdonnement: { texte: 'Assourdi', couleur: '#9aa4b0', visuel: 'bourdonnement' },
  liens: { texte: 'Empêtré', couleur: '#7aa050', visuel: 'liens' },
  'souffle-court': { texte: 'Exténué', couleur: '#8a8aa0', visuel: 'souffle-court' },
  saignement: { texte: 'Hémorragique', couleur: '#d02828', visuel: 'saignement' },
  bulles: { texte: 'Empoisonné', couleur: '#5fc05a', visuel: 'bulles' },
  rage: { texte: 'Frénésie', couleur: '#c0301e', visuel: 'rage' },
  mire: { texte: 'Viser', couleur: '#d8c060', visuel: 'mire' },
  garde: { texte: 'Défensive', couleur: '#7090b0', visuel: 'garde' },
  concentration: { texte: 'Focaliser', couleur: '#9b7bff', visuel: 'concentration' },
};
/** Plusieurs États sur une figure, leurs noms l'un au-dessus de l'autre ; À Terre n'a que son nom. */
const ENSEMBLE: MarqueAPeindre[] = [MARQUES_DE_LA_PLANCHE.etoiles, MARQUES_DE_LA_PLANCHE.saignement, MARQUES_DE_LA_PLANCHE.bulles, { texte: 'À Terre', couleur: '#b08a5a', visuel: null }];
/** Le pied et la tête de la figure d'une scène de marque, dans son repère. */
const FIGURE_DE_LA_SCENE = { pied: [75, 182] as const, tete: [75, 120] as const };
/** La figure d'une scène de marque, son pied et sa tête en `FIGURE_DE_LA_SCENE` : une silhouette d'encre, sa tête à
 *  hauteur de celle d'un pion. */
const CORPS = `<ellipse cx="3" cy="2" rx="22" ry="8" fill="#000" opacity=".3"/><path d="M-8 0L-6-26-12-28-13-50-6-54H6L13-50 12-28 6-26 8 0H2L0-22-2 0Z" fill="#6a5038" stroke="#1b120a" stroke-width="1.4"/><circle cy="-62" r="9" fill="#d8b090" stroke="#1b120a" stroke-width="1.4"/><circle cx="4" cy="-63" r="1.3" fill="#1b120a"/>`;
const silhouette = `<svg width="150" height="200" viewBox="-75 -182 150 200" style="position:absolute;left:0;top:0">${CORPS}</svg>`;
/** La scène d'une marque de la planche, que `jouerLesEffets` pose en boucle sur sa figure. */
const sceneDeMarque = (cle: string) => `<div class="scene-de-marque" data-marques="${cle}" style="position:relative;width:150px;height:200px">${silhouette}</div>`;

const marquesDesEtats = (fond: 'bois' | 'parchemin') => feuille(`Marques des États · ${fond}`, fond,
  `<div data-primitive="poserLesMarques">`,
  suite(...(Object.keys(MARQUES) as NomDeMarque[]).map((n) => piece(`MARQUES['${n}']`, sceneDeMarque(n)))),
  suite(piece('poserLesMarques(pion, [Sonné, Hémorragique, Empoisonné, À Terre], { pied, tete, graine, finesse })', sceneDeMarque('ensemble'))),
  '</div>');

/** La planche entière, ses feuilles l'une sous l'autre, aux dessins du catalogue d'icônes que `icone` donne par id. */
export const planche = (icone: (id: string) => DessinDIcone) => {
  const D = Object.fromEntries(Object.entries(ICONES).map(([role, id]) => [role, icone(id)])) as Dessins;
  return [boutons(D), plaques(D), saisies(D, 'parchemin'), saisies(D, 'bois'), portraits(D), marques(D, 'bois'), marques(D, 'parchemin'), titres('bois'), titres('parchemin'), listes(D, 'bois'), listes(D, 'parchemin'), registre(), cote(), pages(D), ecrans(D), jets(D), effets(), sons(D), marquesDesEtats('parchemin'), marquesDesEtats('bois')].join('');
};

/** Le dessin d'une scène d'effet de la planche, à l'échelle `k`, de graine `graine`. */
function dessinDeLaScene(el: HTMLElement, k: number, graine: number): Dessin {
  const nom = el.dataset.nom!;
  const l = el.clientWidth;
  if (el.dataset.effet === 'visuel') return VISUELS[nom as NomDeVisuel](l / 2, 140, { couleur: TEINTES[nom as NomDeVisuel], echelle: k, graine });
  if (el.dataset.effet === 'geste') return vignetteDuGeste(l / 2, 140, nom, { couleur: TEINTES.fureur, echelle: k * 0.8, graine });
  if (el.dataset.effet === 'trainee') return TRAINEES[nom as NomDeTrainee]([[24, 150], [l * 0.45, 128], [l - 28, 146]], { couleur: TEINTES[nom as NomDeTrainee], echelle: k * 0.8, graine, dureeMs: 450 });
  return PROJECTILES[nom as NomDeProjectile]([24, 150], [l - 24, 150], { couleur: TEINTES[nom as NomDeProjectile], echelle: k * 0.8, graine, dureeMs: 700, cloche: 26 });
}

/** Rejoue en boucle chaque effet de la planche posée dans `racine`, chacun sur son calque, et pose chaque marque d'État
 *  sur sa figure. */
export function jouerLesEffets(racine: HTMLElement): void {
  const k = 1.2;
  const finesse = densiteDeLEcran(window.devicePixelRatio);
  for (const el of racine.querySelectorAll<HTMLElement>('.scene-d-effet')) {
    const calque = calqueDEffets(el, { x: 0, y: 0, largeur: el.clientWidth, hauteur: el.clientHeight }, finesse);
    let graine = 1;
    const rejouer = () => {
      const dessin = dessinDeLaScene(el, k, graine++);
      calque.poser(dessin);
      if (el.dataset.secoue !== undefined) setTimeout(() => secouer(el, 7), 80);
      setTimeout(rejouer, dessin.dureeMs + 700);
    };
    rejouer();
  }
  racine.querySelectorAll<HTMLElement>('.scene-de-marque').forEach((el, i) => {
    const cle = el.dataset.marques!;
    poserLesMarques(el, cle === 'ensemble' ? ENSEMBLE : [MARQUES_DE_LA_PLANCHE[cle as NomDeMarque]], { ...FIGURE_DE_LA_SCENE, graine: i + 1, finesse });
  });
}

/** Monte la planche dans `racine`, aux dessins du catalogue d'icônes que `icone` donne par id : ses textures, ses effets
 *  rejoués, ses listes à choisir, ses boutons au clavier, ses survols et ses sons au clic. */
export function monterLaPlanche(racine: HTMLElement, icone: (id: string) => DessinDIcone): void {
  poserLesTextures();
  racine.innerHTML = planche(icone);
  jouerLesEffets(racine);
  installerLesListesAChoisir();
  installerLesMenus();
  cliquerAuClavier(racine);
  installerLesSurvols((texte) => { const p = document.createElement('p'); p.textContent = texte; return [p]; });
  const panneau = racine.querySelector<HTMLElement>('[data-comptoir]')!;
  let filtre = '';
  panneau.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    filtre = e.target.value;
    filtrerLesDomaines(panneau, filtre);
  });
  panneau.addEventListener('click', (e) => {
    const cible = (e.target as Element).closest<HTMLElement>('[data-domaine], [data-registre]');
    if (!cible) return;
    const lieu = cible.dataset.domaine;
    panneau.innerHTML = registreDesDomaines(comptoir, lieu ? { lieu, etablissement: cible.dataset.etablissement } : undefined, filtre);
    filtrerLesDomaines(panneau, filtre);
    panneau.querySelector<HTMLElement>('[data-registre], [data-recherche-domaine]')?.focus();
  });
  const lecteur = lecteurDeSons((son) => son.volume);
  racine.addEventListener('click', (ev) => {
    const n = (ev.target as Element).closest<HTMLElement>('[data-son]')?.dataset.son;
    if (n) lecteur.jouer(SONS[n]);
  });
}
