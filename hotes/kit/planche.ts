/**
 * La planche du kit (#5220) : chaque primitive exportée, à ses tailles et dans ses états, sur bois et sur parchemin, sous
 * l'appel qui la pose ; par feuilles, comme la planche des maquettes (`hotes/godot/cibles/propositions/sources/kit/`).
 * Le kit n'importe rien : ses dessins sont recopiés du catalogue d'icônes (`src/data/schemas/icons/defs/*.ts`, ids en
 * commentaire) ; ses bustes sont les siens (`./bustes`) ; les teintes de ses effets viennent du catalogue des rendus
 * (`src/data/rendus.json`). Point d'entrée de sa page (`index.html`), qu'elle monte et dont elle joue les effets
 * (`jouerLesEffets`) et dont elle joue les sons au clic (`lecteurDeSons`) ; `construire.mjs` la construit, le site des pages la publie sous `kit/` (#5971).
 */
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
  ruban,
  signets,
  apercu,
  apercuDe,
  bulle,
  poserLesTextures,
  type Reglage,
} from './kit';
import {
  calqueDEffets,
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
import { bourse, carte, cartouche, rang, rangeeDeBourses } from './figures';
import { filet, ligneDeListe, puce, separateur } from './listes';
import { clouer, d10, disque, rangDePas, reglette, reserves, sceau } from './marques';
import { colonne, defile, issue } from './pages';
import { caseACocher, champ, installerLesListesAChoisir, listeAChoisir, segments } from './saisies';
import { installerLesSurvols } from './survols';
import { dialogue } from './dialogues';
import { ecran, fenetreDuBas, fondDeCarton, issueAuxPlaces, rondDeFin } from './ecran';
import { fiche } from './fiche';
import { etiquette, glose, ligne, nom, rubrique, sousTitre, titre } from './textes';

const K = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const KF = 'fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor" stroke="none"';
/** Les dessins du catalogue que la planche passe à ses pièces. */
const D = {
  /** interface/fermer */
  fermer: `<path ${K} d="M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5"/>`,
  /** interface/fait */
  fait: `<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M4.9 12.7 C6.7 14.1 8.3 15.8 9.8 17.9 C12.5 13.4 15.7 9.5 19.3 6.1"/><path ${KF} opacity="0.5" d="M6.9 11.6 C7.9 12.4 8.8 13.3 9.7 14.4"/>`,
  /** interface/ajouter */
  ajouter: `<circle ${K} cx="12" cy="12" r="8.1"/><path ${K} d="M12 7.4 V16.6 M7.4 12 H16.6"/>`,
  /** interface/precedent */
  precedent: `<path ${K} d="M14.5 5.5 L8 12 L14.5 18.5"/>`,
  /** interface/suivant */
  suivant: `<path ${K} d="M9.5 5.5 L16 12 L9.5 18.5"/>`,
  /** interface/revenir */
  revenir: `<path ${K} d="M17.6 5.3 C18.8 7.9 18.6 10.9 17 13.1 C15.4 15.3 12.7 16.4 9 16.4"/><path ${K} d="M9 16.4 L12.2 13.8 M9 16.4 L12.4 19.2"/><path ${KF} opacity="0.5" d="M16.4 6.4 C17.2 8.4 17.1 10.5 16 12.2"/>`,
  /** navigation/compendium */
  compendium: `<path ${K} d="M12 6.3 C10.1 4.9 7.5 4.4 4.4 4.7 V17.8 C7.5 17.5 10.1 18 12 19.4 C13.9 18 16.5 17.5 19.6 17.8 V4.7 C16.5 4.4 13.9 4.9 12 6.3 Z"/><path ${KF} d="M12 6.3 C12.1 10.7 12.1 15 12 19.4"/><path ${KF} d="M6.6 8.1 C7.9 8.1 9.1 8.4 10.2 8.9 M6.6 11 C7.9 11 9.1 11.3 10.2 11.8 M13.8 8.9 C14.9 8.4 16.1 8.1 17.4 8.1 M13.8 11.8 C14.9 11.3 16.1 11 17.4 11"/>`,
  /** interface/reglages */
  reglages: `<circle fill="none" stroke="currentColor" stroke-width="1.6" cx="12" cy="12" r="3.2"/><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>`,
  /** objet/arme */
  arme: `<path ${F} d="M12 2.6 C13 5.4 13.4 9.6 13.1 13.9 L10.9 13.9 C10.6 9.6 11 5.4 12 2.6 Z"/><path ${K} d="M8.7 14.9 C10.9 14.4 13.1 14.4 15.3 14.9"/><path ${K} d="M12 15.6 V18.4"/><circle ${F} cx="12" cy="19.8" r="1.2"/>`,
  /** expedition/cartographie */
  carte: `<path ${K} d="M4 6 L9 4 L15 6 L20 4 V18 L15 20 L9 18 L4 20 Z"/><path ${K} d="M9 4 V18 M15 6 V20"/><path ${KF} d="M6 14 L11 10 L14 12 L18 8"/>`,
  /** ressource/bourse */
  bourse: `<path ${F} d="M12 9.2 C15.7 9.2 18.4 11.8 18.4 15.2 C18.4 18.2 15.9 20.2 12 20.2 C8.1 20.2 5.6 18.2 5.6 15.2 C5.6 11.8 8.3 9.2 12 9.2 Z"/><path ${K} d="M9.6 8.6 C9.2 7.4 9.2 6.3 9.6 5.1 M14.4 8.6 C14.8 7.4 14.8 6.3 14.4 5.1"/><path ${K} d="M9.2 8.9 C10.7 8.1 13.3 8.1 14.8 8.9"/><circle fill="var(--gold)" stroke="none" cx="12" cy="3.6" r="1.5"/>`,
  /** scenario/voyage */
  voyage: `<circle ${K} cx="12" cy="12" r="7.3"/><path ${F} d="M16.8 7.2 L13.7 13.7 L7.2 16.8 L10.3 10.3 Z"/><path ${KF} d="M12 4.7 V3.4 M12 20.6 V19.3 M4.7 12 H3.4 M20.6 12 H19.3"/>`,
  /** repos/chope */
  chope: `<path ${F} d="M4.9 8.3 C3.6 6.5 5.4 4.2 7.6 4.9 C8.6 2.7 11.9 2.7 12.9 4.9 C15 4 16.9 6 16.2 8.3 Z"/><path ${F} d="M5.7 9.8 H15.5 C15.6 12.8 15.6 15.7 15.5 18.6 C15.5 19.8 14.7 20.6 13.5 20.6 H7.7 C6.5 20.6 5.7 19.8 5.7 18.6 C5.6 15.7 5.6 12.8 5.7 9.8 Z"/><path ${K} d="M16.3 11.7 H17.3 C18.8 11.7 19.8 12.7 19.8 14.1 V14.6 C19.8 16 18.8 17 17.3 17 H16.3"/>`,
  /** ressource/destin */
  destin: `<path ${F} d="M8.3 13.6 L9.4 15.9 L11.9 16.2 L10.1 17.9 L10.5 20.4 L8.3 19.2 L6.1 20.4 L6.5 17.9 L4.7 16.2 L7.2 15.9 Z"/><path ${K} d="M10.9 14.9 C13.9 11.9 17 9 20.4 6.4"/><path ${K} d="M12.5 16.9 C15.5 14.7 18.2 12.2 20.6 9.5"/>`,
  /** ressource/blessures */
  blessures: `<path ${F} d="M11.3 7.3 C10.5 6.2 9.4 5.6 8.1 5.6 C5.8 5.6 4.1 7.4 4.1 9.9 C4.1 13.2 6.8 16.5 11.4 19.8 L10.6 15.9 L12.3 13.5 L10.7 11 L12.1 8.5 Z"/><path ${F} d="M12.8 7.1 C13.6 6.2 14.7 5.6 15.9 5.6 C18.2 5.6 19.9 7.4 19.9 9.9 C19.9 13.2 17.3 16.4 12.9 19.6 L12.2 15.7 L13.9 13.3 L12.3 10.8 L13.7 8.3 Z"/>`,
};

/** L'appel qui pose une pièce, sous elle. */
const appel = (texte: string) => `<code class="appel">${texte}</code>`;
const piece = (libelle: string, html: string, largeur = 0) => `<figure class="piece"${largeur ? ` style="width:${largeur}px"` : ''}>${html}${appel(libelle)}</figure>`;
const suite = (...pieces: string[]) => `<div class="suite">${pieces.join('')}</div>`;
const large = (l: number, html: string) => `<div style="width:${l}px">${html}</div>`;
/** Une scène, pour les pièces que leur feuille place (bord d'écran, bord de cadre) : `hauteur` en px. */
const scene = (hauteur: number, html: string, largeur = 0) => `<div class="scene-de-planche" style="height:${hauteur}px${largeur ? `;width:${largeur}px` : ''}">${html}</div>`;
const feuille = (titreDeFeuille: string, fond: 'bois' | 'parchemin', ...rangs: string[]) => cadre(rangs.join(''), { ruban: titreDeFeuille, fond, classe: 'feuille' });

const TAILLES = ['menu', 'petit', 'moyen', 'grand', 'maitre'] as const;
const reglage = (moins = true, plus = true): Reglage => ({ dessins: { moins: D.precedent, plus: D.suivant }, attrsMoins: 'data-a="moins"', attrsPlus: 'data-a="plus"', moins, plus });
const mesure = (libelle: string, valeur: string, part: number) => ligne({ libelle, valeur, variante: 'mesure', format: 'nombre', dessous: jauge(part, { taille: 'forte' }) });

const boutons = () => feuille('Boutons', 'bois',
  suite(...TAILLES.map((t) => piece(`rond(arme, …, '${t}')`, rond(D.arme, 'Attaquer', '', t))),
    piece('{ survol }', rond(D.arme, 'Attaquer', '', 'moyen', { survol: true })), piece('{ arme }', rond(D.arme, 'Attaquer', '', 'moyen', { arme: true })),
    piece('{ ferme }', rond(D.arme, 'Attaquer', '', 'moyen', { ferme: true })), piece("rond(2, …, 'petit')", rond(2, 'Deux', '', 'petit'))),
  suite(piece('outil(carte, …)', outil(D.carte, 'Carte', '')), piece('{ ouvert }', outil(D.carte, 'Carte', '', { ouvert: true })), piece('{ ferme }', outil(D.carte, 'Carte', '', { ferme: true })),
    piece("{ taille: 'grand' }", outil(D.carte, 'Carte', '', { taille: 'grand' })),
    piece('moinsPlus(entre, reglage)', moinsPlus('<b class="chiffres">3</b>', reglage())), piece('{ moins: false }', moinsPlus('<b class="chiffres">0</b>', reglage(false)))),
  suite(...(['grand', 'moyen', 'petit'] as const).map((t) => piece(`medaillon(carte, { taille: '${t}' })`, medaillon(D.carte, { taille: t }))),
    piece('{ vise }', medaillon(D.carte, { taille: 'grand', vise: true })), piece('{ ferme }', medaillon(D.carte, { taille: 'grand', ferme: true })), piece('{ inerte }', medaillon(D.carte, { taille: 'grand', inerte: true }))),
  suite(piece('croix(fermer, attrs) · coins(ronds) · retour(…) · ouvrir(…)', scene(300, croix(D.fermer, 'data-a="fermer"')
    + coins(rond(D.compendium, 'Journal', 'data-a="journal"') + rond(D.reglages, 'Réglages', 'data-a="reglages"'))
    + retour('Quitter la planche', D.revenir, 'data-a="retour"') + `<div style="position:absolute;top:84px;right:0;left:0">${ouvrir('La carte', D.carte, 'data-a="carte"')}</div>`, 1180))));

const plaques = () => feuille('Plaques et cartes', 'bois',
  suite(...([['plaque(Attaquer, attrs)', {}], ['{ survol }', { survol: true }], ['{ armee }', { armee: true }], ['{ fermee }', { fermee: true }]] as const).map(([a, o]) => piece(a, plaque('Attaquer', '', o), 140)),
    piece("{ icone, prix: '2/-' }", plaque('Acheter', '', { icone: D.arme, prix: '2/-' }), 190), piece("{ taille: 'geste' }", large(96, plaque('Utiliser une compétence', '', { taille: 'geste' })), 120),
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
    piece("signets(sections, 'combat')", scene(180, signets([{ id: 'tests', nom: 'Tests', compte: 11 }, { id: 'combat', nom: 'Combat', compte: 22, marque: true }, { id: 'destin', nom: 'Destin & Résistance', compte: 1 }], 'combat'), 200), 200)));

const saisies = (fond: 'bois' | 'parchemin') => feuille(`Saisies · ${fond}`, fond,
  suite(piece('bourse({ icone, heros, avoir })', large(220, bourse({ icone: D.bourse, heros: 'Ilyanwe', avoir: '14/-' }))),
    piece('bourse({ icone, parts, total })', large(300, bourse({ icone: D.bourse, parts: [{ nom: 'Bjorn', part: '10/-', avoir: '14/-', reglage: reglage() }, { nom: 'Mira', part: '5/-', avoir: '9/-', reglage: reglage(true, false) }], total: '15/-' }))),
    piece('parts sans reglage', large(260, bourse({ icone: D.bourse, parts: [{ nom: 'Bjorn', part: '10/-', avoir: '14/-' }], total: '10/-' })))),
  suite(piece('rangeeDeBourses({ icone, parts, total })', scene(64, rangeeDeBourses({ icone: D.bourse, parts: [{ portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'menu' }), nom: 'Bjorn', part: '10/-', avoir: '14/-', reglage: reglage() }, { portrait: portrait(BUSTES.mira, 'heros', { taille: 'menu' }), nom: 'Mira', part: '5/-', avoir: '9/-' }], total: '15/-' }), 340)),
    piece("champ('Nom', attrs, { valeur })", large(200, champ('Nom', '', { valeur: 'Bjorn' }))), piece("champ('', attrs, { attente })", large(200, champ('', '', { attente: 'Un nom…' }))),
    piece("{ nature: 'nombre' }", large(120, champ('Dé', 'min="1" max="100"', { valeur: '42', nature: 'nombre' }))),
    piece("{ nature: 'lignes' }", large(260, champ('Prédiction', '', { valeur: 'Le loup hurle trois fois.\nLa porte cède.', nature: 'lignes' })))),
  suite(piece("segments(options, 'bois', attrs)", segments([['fer', 'Fer'], ['bois', 'Bois'], ['cuir', 'Cuir']], 'bois', 'data-a="matiere"')),
    piece('{ egaux }', segments([['non', 'Non'], ['oui', 'Oui']], 'oui', 'data-a="oui-non"', { egaux: true })),
    piece('valeur refusée', segments([['fer', 'Fer'], ['bois', 'Bois'], ['cuir', 'Cuir', 'Aucun cuir en réserve']], 'fer', 'data-a="matiere"'))),
  suite(piece("listeAChoisir(arbre, 'reiklander', attrs, { libelle, coche })", large(300, listeAChoisir({ groupes: [
    { nom: 'Humains', groupes: [{ nom: 'Empire', entrees: [{ cle: 'reiklander', nom: 'Reiklander', precision: 'Humains (Reikland)' }, { cle: 'middenlander', nom: 'Middenlander' }] }] },
    { nom: 'Nains', entrees: [{ cle: 'nain', nom: 'Nain des montagnes' }] }] }, 'reiklander', 'data-a="espece"', { libelle: 'Espèce', coche: D.fait }))),
    piece('{ libre }', large(300, listeAChoisir({ entrees: [{ cle: 'corde', nom: 'Corde' }] }, 'Bâton de pèlerin', 'data-a="objet"', { libelle: 'Objet', coche: D.fait, libre: true }))),
    piece("caseACocher('Lanceur', attrs, { coche })", caseACocher('Lanceur', 'data-a="lanceur"', { coche: D.fait })),
    piece('{ cochee }', caseACocher('Lanceur', 'data-a="lanceur"', { cochee: true, coche: D.fait }))),
  suite(piece("dialogue({ titre, corps, pied, fermer })", dialogue({ titre: 'Garder en troupe', corps: champ('Nombre', '', { valeur: '5', nature: 'nombre' }), pied: plaque('Garder la troupe', 'data-a="garder"', { armee: true }), fermer: 'data-a="fermer"' }))));

const portraits = () => feuille('Portraits et figures', 'bois',
  suite(...[...TAILLES, 'affiche' as const].map((t) => piece(`portrait(buste, 'heros', { taille: '${t}' })`, portrait(BUSTES.bjorn, 'heros', { taille: t })))),
  suite(piece("'heros', { taille: 'grand' }", portrait(BUSTES.mira, 'heros', { taille: 'grand' })), piece('{ choisi }', portrait(BUSTES.mira, 'heros', { taille: 'grand', choisi: true })), piece("'pnj'", portrait(BUSTES.hote, 'pnj', { taille: 'grand' })),
    piece("'pnj', { choisi }", portrait(BUSTES.hote, 'pnj', { taille: 'grand', choisi: true })), piece("'ennemi'", portrait(BUSTES.orc, 'ennemi', { taille: 'grand' })), piece("'ennemi', { choisi }", portrait(BUSTES.orc, 'ennemi', { taille: 'grand', choisi: true })),
    piece("'esquisse'", portrait(BUSTES.esquisse, 'esquisse', { taille: 'grand' })), piece("portrait(picto(ajouter), 'libre')", portrait(picto(D.ajouter, 26), 'libre', { taille: 'grand' }))),
  suite(piece('rang({ portrait, nom, sous })', large(220, rang({ portrait: portrait(BUSTES.mira, 'heros', { taille: 'moyen' }), nom: 'Mira', sous: 'Éclaireuse' }))),
    piece("{ gothique: 'moyen', ennemi }", large(220, rang({ portrait: portrait(BUSTES.orc, 'ennemi', { taille: 'grand' }), nom: 'Orc', gothique: 'moyen', ennemi: true, sous: 'Cible' }))),
    piece("{ gothique: 'petit', corps, classe: 'hors' } · nom tronqué", large(220, rang({ portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'petit' }), nom: 'Thurrikz Faziksdottir', gothique: 'petit', classe: 'hors', corps: mesure('Blessures', '0 / 13', 0) })))),
  suite(piece('cartouche({ icone, nom, sous })', cartouche({ icone: D.chope, nom: 'Odelina Landau', sous: 'L’aubergiste' })), piece('{ marque }', cartouche({ icone: D.chope, nom: 'Palier 2', marque: 'Neuf', sous: 'Auberge relais' })),
    piece('{ ferme }', cartouche({ icone: D.chope, nom: 'Palier 1', sous: 'en ruine', ferme: true })),
    piece("{ taille: 'titre' }", large(372, cartouche({ icone: D.voyage, nom: 'Lisière du Reikwald', sous: 'Salle 1 sur 6 · jour 12', taille: 'titre' }))),
    piece('picto(arme, 16) · picto(arme) · picto(arme, 32)', `<span>${picto(D.arme, 16)} ${picto(D.arme)} ${picto(D.arme, 32)}</span>`)));

const marques = (fond: 'bois' | 'parchemin') => feuille(`Marques · ${fond}`, fond,
  suite(...(['grand', 'moyen', 'petit'] as const).map((t) => piece(`disque(3, { taille: '${t}' })`, disque(3, { taille: t }))), piece('{ vide }', disque(0, { vide: true })),
    piece("reserves(jetons, 'grand')", reserves([{ valeur: 2, icone: picto(D.destin, 20), nom: 'Destin' }, { valeur: 0, icone: picto(D.blessures, 20), nom: 'Résilience' }], 'grand'))),
  suite(...TAILLES.map((t) => piece(`sceau(blessures, '${t}')`, sceau(D.blessures, t))), piece("sceau(7, 'grand')", sceau(7, 'grand')), piece("{ etat: 'reussite' }", sceau(7, 'grand', { etat: 'reussite' })),
    piece("{ etat: 'critique' }", sceau(9, 'grand', { etat: 'critique' })), piece("sceau('', 'grand', { etat: 'vide' })", sceau('', 'grand', { etat: 'vide' })), piece("sceau(4, 'maitre', { de: 'd10' })", sceau(4, 'maitre', { de: 'd10' })), piece("d10('7') · d10('10')", `<span>${d10('7')} ${d10('10')}</span>`)),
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

const listes = (fond: 'bois' | 'parchemin') => feuille(`Listes · ${fond}`, fond,
  suite(piece('etiquette({ texte })', etiquette({ texte: 'Orc a peur' })), ...(['or', 'cire', 'fer'] as const).map((t) => piece(`{ teinte: '${t}' }`, etiquette({ texte: 'Hôte', teinte: t }))),
    piece("{ variante: 'pastille' }", etiquette({ texte: 'Initiative', variante: 'pastille' })), piece("{ variante: 'compte', teinte: 'or' }", etiquette({ texte: '100 PX', variante: 'compte', teinte: 'or' })), piece('{ texte, valeur }', etiquette({ texte: 'Hache', variante: 'compte', valeur: 2 }))),
  suite(piece('ligneDeListe({ marque: puce(), nom, fin })', large(260, ligneDeListe({ marque: puce(), nom: 'Apothicaire', fin: etiquette({ texte: '100 PX', variante: 'compte' }) }))),
    piece('{ precision, apercu }', large(260, ligneDeListe({ marque: puce(), nom: 'Garder les jets', precision: 'Intelligence · Ténacité', apercu: { nom: 'Garder les jets', nature: 'Talent', texte: 'Le texte du livre, au survol.' } })))),
  suite(piece('{ marque: puce(fait), choisie }', large(260, ligneDeListe({ marque: puce(D.fait), nom: 'Lettrés', choisie: true }))),
    piece('{ marque: picto(arme), refusee }', large(260, ligneDeListe({ marque: picto(D.arme, 16), nom: 'Arme lourde', refusee: true })))),
  suite(piece("{ nom: nom({ taille: 'petit' }), fin }", large(260, ligneDeListe({ nom: nom({ texte: 'Greta Hartmann', taille: 'petit' }), fin: '<em class="chiffres">3</em>' }))),
    piece('{ fin: plaque(…) }', large(260, ligneDeListe({ marque: puce(), nom: 'Frénésie', fin: plaque('Apprendre', 'data-a="apprendre"', { taille: 'petite' }) })))),
  suite(piece('puce()', puce()), piece('puce(fait)', puce(D.fait)), piece('separateur()', `<span>Fer${separateur()}Bois</span>`)));

const pages = () => feuille('Pages et survols', 'bois',
  suite(piece("issue('Victoire', { suite, geste })", scene(300, issue('Victoire', { suite: 'Les orcs fuient vers la forêt.', geste: plaque('Continuer', 'data-a="continuer"', { armee: true, taille: 'appel' }) }), 600), 600),
    piece('colonne({ tete, corps, pied, geste, note })', scene(300, cadre(colonne({ tete: titre({ texte: 'Équipement' }), corps: [1, 2, 3, 4, 5, 6, 7, 8].map((k) => ligneDeListe({ marque: puce(), nom: `Objet ${k}` })).join(''), pied: ligne({ libelle: 'Encombrement', valeur: '7 / 8', variante: 'mesure', format: 'nombre', dessous: jauge(7 / 8, { teinte: 'or', taille: 'forte' }) }), geste: plaque('Partir', '', { armee: true }), note: glose({ texte: 'le détail au survol' }) }), { fond: 'parchemin', classe: 'echantillon' }), 300), 300),
    piece('defile(contenu)', scene(140, defile([1, 2, 3, 4, 5, 6, 7].map((k) => `<p>Ligne ${k} de ce qui défile.</p>`).join(''))), 200)),
  suite(piece('caseObjet({ icone, nom, apercu, compte, attrs })', caseObjet({ icone: D.arme, nom: 'Épée', compte: 2, attrs: 'data-a="objet"', apercu: { nom: 'Épée', nature: 'Arme', texte: 'Dégâts +4.' } })),
    piece("{ taille: 'grande', refus }", caseObjet({ icone: D.chope, nom: 'Bière', taille: 'grande', attrs: 'data-a="objet"', refus: 'Sac plein', apercu: { nom: 'Bière', nature: 'Provision' } })),
    piece('caseObjet({ nom, apercu }) : vide', caseObjet({ nom: 'Vide', apercu: { nom: 'Vide' } })),
    piece('data-bulle : la bulle (survols)', `<span class="glose" data-bulle="Bonus de Force">BF, au survol</span>`),
    piece('apercuDe(apercu) : l’aperçu (survols)', `<span class="glose"${apercuDe({ nom: 'Jocelin Brandenstadter', nature: 'Pyromancien · Feu · Lanceur de sorts · Humain', texte: 'Le texte du livre, en romain, sur plusieurs lignes.', pied: 'Hors de combat' })}>un aperçu, au survol</span>`),
),
  suite(piece("apercu({ nom, nature, corps, pied }, { vers: 'gauche' })", scene(150, apercu({ nom: 'Épée', nature: 'Arme', corps: '<p>Dégâts +4.</p>', pied: 'Sac plein' }, { attrs: 'style="left:12px;top:0"' }), 340), 340),
    piece('bulle(texte)', scene(150, `<span style="position:absolute;left:160px;top:120px">${bulle('Plus de Chance à dépenser.')}</span>`, 320), 320)),
  suite(piece('rond au bord de l’écran : la bulle se recale, sa pointe suit le porteur', scene(70, `<div style="position:absolute;right:0;top:30px">${rond(D.fermer, 'Fermer ce panneau', 'data-a="fermer"', 'petit')}</div>`, 1180))),
  suite(piece('cadre(fondDeCarton({ vignette, titre, surTitre, texte, gestes }), { classe: carton })', scene(290, cadre(fondDeCarton({ vignette: portrait(BUSTES.hote, 'pnj', { taille: 'affiche' }), titre: 'Le pont', surTitre: 'Salle 1', texte: '<p>Le récit de la salle, qui défile entre le titre et les gestes.</p>', gestes: plaque('Continuer', '', { armee: true }) }), { classe: 'carton echantillon-carton' }), 960), 960)));

/** L'écran de gestion et la fiche d'un personnage, réduits de moitié : la réduction tient l'écran, fixe, dans sa scène. */
const ecrans = () => feuille('Écrans', 'bois',
  suite(piece("ecran({ nom, cadres: fiche({ identite, bande, gauche, droite }), socle, fermer })", `<div style="width:640px;height:360px;overflow:hidden"><div style="width:1280px;height:720px;transform:scale(.5);transform-origin:0 0">${ecran({
    nom: 'Bjorn', fermer: D.fermer,
    cadres: fiche({
      identite: { portrait: portrait(BUSTES.bjorn, 'heros', { taille: 'grand' }), nom: 'Bjorn', lignes: ['Humain', 'Soldat', 'Destin 2'], precision: 'Pour l’Empereur !', blessures: { pv: 9, max: 13 }, pied: plaque('Renvoyer', '', { taille: 'petite' }) },
      bande: [{ abr: 'CC', valeur: 41, marquee: true }, { abr: 'CT', valeur: 30 }, { abr: 'F', valeur: 35, reglage: reglage() }],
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
  })}</div></div>`, 640)));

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

const sons = () => feuille('Sons', 'parchemin',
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
const silhouette = `<svg width="150" height="200" viewBox="-75 -182 150 200" style="position:absolute;left:0;top:0"><ellipse cx="3" cy="2" rx="22" ry="8" fill="#000" opacity=".3"/><path d="M-8 0L-6-26-12-28-13-50-6-54H6L13-50 12-28 6-26 8 0H2L0-22-2 0Z" fill="#6a5038" stroke="#1b120a" stroke-width="1.4"/><circle cy="-62" r="9" fill="#d8b090" stroke="#1b120a" stroke-width="1.4"/><circle cx="4" cy="-63" r="1.3" fill="#1b120a"/></svg>`;
/** La scène d'une marque de la planche, que `jouerLesEffets` pose en boucle sur sa figure. */
const sceneDeMarque = (cle: string) => `<div class="scene-de-marque" data-marques="${cle}" style="position:relative;width:150px;height:200px">${silhouette}</div>`;

const marquesDesEtats = (fond: 'bois' | 'parchemin') => feuille(`Marques des États · ${fond}`, fond,
  `<div data-primitive="poserLesMarques">`,
  suite(...(Object.keys(MARQUES) as NomDeMarque[]).map((n) => piece(`MARQUES['${n}']`, sceneDeMarque(n)))),
  suite(piece('poserLesMarques(pion, [Sonné, Hémorragique, Empoisonné, À Terre], { pied, tete, graine, finesse })', sceneDeMarque('ensemble'))),
  '</div>');

/** La planche entière, ses feuilles l'une sous l'autre. */
export const planche = () => [boutons(), plaques(), saisies('parchemin'), saisies('bois'), portraits(), marques('bois'), marques('parchemin'), titres('bois'), titres('parchemin'), listes('bois'), listes('parchemin'), pages(), ecrans(), effets(), sons(), marquesDesEtats('parchemin'), marquesDesEtats('bois')].join('');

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
  const finesse = Math.min(2, window.devicePixelRatio || 1);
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

if (import.meta.main) {
  const racine = document.getElementById('planche')!;
  poserLesTextures();
  racine.innerHTML = planche();
  jouerLesEffets(racine);
  installerLesListesAChoisir();
  installerLesSurvols((texte) => { const p = document.createElement('p'); p.textContent = texte; return [p]; });
  const lecteur = lecteurDeSons((son) => son.volume);
  racine.addEventListener('click', (ev) => {
    const n = (ev.target as Element).closest<HTMLElement>('[data-son]')?.dataset.son;
    if (n) lecteur.jouer(SONS[n]);
  });
}
