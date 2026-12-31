import { type Scene, type SceneDeLaPartie, type SceneEntity, isWalkable, tileAt } from './scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { memoByRefDeps } from './sceneMemo';
import { aUnCorpsSolide, entityBlockedAt } from './sceneRules';
import { entitesEnCaseEtage } from './decorIndex';
import { abordsDuCorps, cheminsDepuis, pasAutour, tileFromKey, type CheminsDepuis, type MoveEnv, type Pt } from './path';
import { portalsForParty } from './roomPortals';
import { memeCase, placesJouables, seatSlotsOf } from './seating';
import { estUtilisable } from './usable';
import { DIR8_DELTA, secteurDe, type Dir8 } from '../../geometry/dir8';
import { distanceEntre, porteeEnCases } from '../../engine/grid';
import { espaceDeLaScene, memeNiveau, type CorpsEnPlace } from './espaceDeLaScene';
import { distanceALEntite, entiteFootTiles, porteeDuContact, rayonDeLEntite, rayonDuCorps, rectDuDecor, type EntitePosee } from './footprint';
import { mouvementDeSaut, porteesDuSaut, slowestMovement } from '../../engine/movement';
import { planJump } from './jumpMove';
import { niMortNiATerre } from './combatants';
import { solsOuvertsA } from './combatGeometry';
import { eauxOuvertes, eauxProfondes, saitNager } from '../../engine/nage';
import { zonesEnJeu } from './zones';
import type { Combatant } from '../../engine/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';

/** Case libre et ATTEIGNABLE la plus proche au contact d'une entité (`distanceALEntite`), pour le move-to-interact
 *  (P5), à son ÉTAGE (un PNJ de loge s'aborde depuis une case voisine, même z). Au déplacement libre, le point au
 *  contact de la cible le plus court à gagner (`abordsDuCorps`) : d'un décor, celui de son rectangle le plus proche. */
export function adjacentWalkable(sc: Scene, ent: EntitePosee, from: Pt, cat: Catalogue = catalogueDuProcessus()): Pt | null {
  const tz = ent.z ?? 0;
  if (sc.deplacement === 'libre') {
    const mpt = sceneMetresPerTile(sc), homme = rayonDuCorps({}, mpt, cat), chemins = espaceDeLaScene(sc, cat).pour(homme).cheminsDepuis(from);
    const abords = abordsDuCorps(sc, corpsAAborder(sc, ent, from, homme, cat), homme, chemins, cat);
    return abords.length ? abords.reduce((a, b) => (b.cout < a.cout ? b : a)).p : null;
  }
  const chemins = cheminsDepuis(sc, from, { blocked: new Set() }, cat);
  let best: Pt | null = null;
  let bestLen = Infinity;
  const cases = entiteFootTiles(ent, sceneMetresPerTile(sc), cat), xs = cases.map((c) => c.x), ys = cases.map((c) => c.y);
  for (let x = Math.min(...xs) - 1; x <= Math.max(...xs) + 1; x++) {
    for (let y = Math.min(...ys) - 1; y <= Math.max(...ys) + 1; y++) {
      const c: Pt = tz ? { x, y, z: tz } : { x, y };
      if (cases.some((d) => d.x === x && d.y === y) || !isWalkable(sc, x, y, tz, undefined, cat)) continue;
      const p = chemins.vers(c);
      if (p && p.length < bestLen) {
        best = c;
        bestLen = p.length;
      }
    }
  }
  return best;
}

/** Le corps de `ent` que `depuis` aborde au déplacement libre : celui d'un personnage ; d'un décor, un homme au point de son
 *  rectangle (`rectDuDecor`), rentré d'un homme, le plus proche. */
function corpsAAborder(sc: Scene, ent: EntitePosee, depuis: Pt, homme: number, cat: Catalogue): CorpsEnPlace {
  const mpt = sceneMetresPerTile(sc);
  if (ent.kind !== 'prop') return { p: { ...ent.pos, z: ent.z }, rayonM: rayonDeLEntite(ent, mpt, cat) };
  const { x, y, demiW, demiH } = rectDuDecor(ent, mpt, cat), rentre = porteeEnCases(homme, echelleDe(sc));
  const sur = (v: number, centre: number, demi: number) => centre + Math.min(Math.max(v - centre, -Math.max(0, demi - rentre)), Math.max(0, demi - rentre));
  return { p: { x: sur(depuis.x, x, demiW), y: sur(depuis.y, y, demiH), z: ent.z }, rayonM: homme };
}

/** PORTÉE D'UN GESTE SUR UNE CHOSE DU CHAMP — SOURCE UNIQUE (#1687) : elle est à portée de `pos` (le
 *  groupe en exploration, le combattant ACTIF en combat) à la portée du contact (`porteeDuContact`, la case
 *  8-adjacente d'une grille) de son corps entier (`distanceALEntite`), au MÊME étage (`memeNiveau`) ET au sol, où elle est posée (LDB 85 l.437). L'étage fait partie de la portée, il n'en est pas un raffinement : deux
 *  cases superposées sont à distance de Chebyshev 0 et pourtant séparées par un plancher (#800). `allonge` : ce que la main atteint de plus (m,
 *  `allongeDeLaPrise`). DSLF 018 l.23
 *
 *  Ce prédicat est le MÊME pour ce que la pastille montre, pour ce que le clic joue sur place, pour
 *  ce que `jouerAction` accepte, pour ce que l'abord décide et pour ce qu'un Round permet de
 *  ramasser : l'écrire deux fois, c'est promettre d'un côté ce que l'autre refuse. */
export function aPorteeDe(scene: Scene | null, pos: Pt & Pick<Combatant, 'altitude'>, ent: EntitePosee, cat: Catalogue = catalogueDuProcessus(), allonge = 0): boolean {
  return !pos.altitude && distanceALEntite(scene, pos, ent, cat) <= Math.max(porteeDuContact(scene), allonge / sceneMetresPerTile(scene)) && memeNiveau(scene, pos, { ...ent.pos, z: ent.z }, cat);
}

/** Le GROUPE peut-il être posé en `pt`, case de SON étage ? Seule lecture de cette question : le pas du
 *  groupe (`deplacerLeGroupe`), l'atterrissage de l'Effet `fall` et la validation de ses réfs (`validateScene`). Au déplacement libre,
 *  un homme y tient debout. `sols` : ceux qui lui sont ouverts de plus (`solsDuGroupe`). */
export function groupePosable(scene: Scene, pt: { x: number; y: number; z?: number }, cat: Catalogue = catalogueDuProcessus(), sols?: PathOpts['swim']): boolean {
  if (scene.deplacement !== 'libre') return isWalkable(scene, pt.x, pt.y, pt.z ?? 0, sols, cat);
  return espaceDeLaScene(scene, cat).pour(rayonDuCorps({}, sceneMetresPerTile(scene), cat)).tient(pt);
}

/** Les entités sous `p`, et si un corps solide l'occupe : celles qui couvrent sa case (`entitesEnCaseEtage`,
 *  `entityBlockedAt`), au déplacement libre celles dont le disque ou l'empreinte couvre le point à son niveau. */
function entitesSous(sc: Scene, p: Pt, cat: Catalogue): { entites: readonly SceneEntity[]; occupe: boolean } {
  if (sc.deplacement !== 'libre') return { entites: entitesEnCaseEtage(sc, p.x, p.y, p.z ?? 0, cat), occupe: entityBlockedAt(sc, p.x, p.y, p.z ?? 0, cat) };
  const mpt = sceneMetresPerTile(sc);
  const couvre = (e: SceneEntity) => {
    if (e.kind === 'personnage') return distanceEntre(echelleDe(sc), e.pos, p) <= porteeEnCases(rayonDeLEntite(e, mpt, cat), echelleDe(sc));
    const { x, y, demiW, demiH } = rectDuDecor(e, mpt, cat);
    return Math.abs(p.x - x) <= demiW && Math.abs(p.y - y) <= demiH;
  };
  const entites = sc.entities.filter((e) => (e.kind === 'personnage' || e.kind === 'prop') && couvre(e) && memeNiveau(sc, { ...e.pos, z: e.z }, p, cat));
  return { entites, occupe: entites.some((e) => aUnCorpsSolide(sc, e, cat)) };
}

/** Un corps solide occupe-t-il `p` (`entitesSous`) ? */
export const corpsSolideEn = (sc: Scene, p: Pt, cat: Catalogue = catalogueDuProcessus()): boolean => entitesSous(sc, p, cat).occupe;

/** Case d'ARRIVÉE qu'un clic/survol sur `tile` enverrait au groupe en EXPLORATION — SOURCE UNIQUE
 *  partagée par l'aperçu de chemin (IsoStage `explorePath`) et le clic (`performClick`), pour qu'ils
 *  ne divergent jamais (la divergence = le bug « le chemin ne s'affiche pas au survol d'un objet »).
 *
 *  `null` = aucune marche : interaction sur place (on est déjà à côté), badaud déjà adjacent, ou aucune
 *  case adjacente atteignable. Pour un déplacement simple on renvoie la case telle quelle — le filtrage
 *  « marchable » reste à `pathTo` (aperçu) / `exploreMovePlan` (clic). `connue` : l'entité est connue du groupe
 *  (`entiteConnue`) ; l'abord ne lit que celles-là. #7067 */
export function exploreMoveDest(sc: Scene, partyPos: Pt, tile: Pt, connue: (e: SceneEntity) => boolean, cat: Catalogue = catalogueDuProcessus()): Pt | null {
  // Plusieurs entités tiennent dans une case : l'utilisable arrête la marche, sinon le personnage ou le décor qui occupe.
  // On ne marche jamais SUR un personnage ni sur un décor qui OCCUPE sa case : on s'approche d'une case
  // adjacente (sinon le groupe entrerait dans le corps du PNJ, et la case d'un décor bloquant est
  // infranchissable). L'occupation ne se lit PAS au `kind` : c'est la règle unique de blocage
  // (`noyau/monde/sceneRules.entityBlockedAt` — empreinte déclarée, solidité de type, action authorée), la
  // même que `isWalkable`. Un décor PASSABLE (mare de sang, tas de foin : ni empreinte, ni solide, ni
  // action) reste du SOL — on marche DESSUS, comme sur la case nue.
  // L'ABORD se décide sur l'OFFRE qui EXISTE, drapeaux non comptabilisés : on s'approche d'un coffre
  // qu'on a déjà vidé comme on s'en approchait avant — c'est le geste, arrivé, qui dit qu'il est vide.
  const { entites, occupe } = entitesSous(sc, tile, cat);
  const connues = entites.filter(connue);
  const ent = connues.find((e) => estUtilisable(sc, e, undefined, cat)) ?? connues.find((e) => e.kind === 'personnage' || (e.kind === 'prop' && occupe));
  if (ent) {
    if (aPorteeDe(sc, partyPos, ent, cat)) return null; // déjà à portée → interaction/échange/badaud sur place
    return adjacentWalkable(sc, ent, partyPos, cat);
  }
  // Déplacement simple : on renvoie la case cliquée telle quelle. Le franchissement vertical s'auto-dérive
  // du relief le long du chemin (`pathTo` via `surfaceLink` — rampe/falaise), sans escalier explicite.
  return tile;
}

export type PathOpts = MoveEnv;

/**
 * MOUVEMENT de saut du GROUPE hors combat : le plus petit (`slowestMovement`, LDB 51 l.193, sur `mouvementDeSaut`) des
 * membres NI MORTS NI À TERRE (`niMortNiATerre`, `noyau/monde/combatants.ts`). Groupe vide ou entièrement à terre → 0. PUR.
 */
export function mouvementDuGroupe(party: readonly Combatant[], cat: Catalogue): number {
  return slowestMovement(party.filter(niMortNiATerre), (c) => mouvementDeSaut(c, cat));
}

/** Les sols (`solsOuvertsA`) où chacun des vivants de `party` tient depuis `de`, le groupe marchant d'un seul pas, les eaux où il
 *  nage (`saitNager`), où on le tire à terre ou qu’il doit quitter comprises ; aucun : `undefined`. LDB 09 l.372 ; CRB 032 l.47 ; LDB 42 l.33 ; VDM 51 l.154 */
export function solsDuGroupe(scene: Scene & Pick<SceneDeLaPartie, 'zonesPosees'>, de: Pt, party: readonly Combatant[], cat: Catalogue): PathOpts['swim'] {
  const eaux = eauxProfondes(cat), dansLEau = !!eaux?.has(tileAt(scene, de.x, de.y, de.z ?? 0, cat));
  const siens = party.filter((h) => !h.dead).map((h) =>
    new Set([...solsOuvertsA(h, scene, zonesEnJeu({ scene }), party, cat), ...(dansLEau || !niMortNiATerre(h) || saitNager(h, cat) ? eaux ?? [] : [])]));
  const terrainDe = (sol: string): string => { const { x, y, z } = tileFromKey(sol); return Number.isNaN(x) ? sol : tileAt(scene, x, y, z ?? 0, cat); };
  const communs = [...new Set(siens.flatMap((s) => [...s]))].filter((sol) => siens.every((s) => s.has(sol) || s.has(terrainDe(sol))));
  return communs.length ? new Set(communs) : undefined;
}

/**
 * OPTIONS DE CHEMIN du groupe hors combat depuis `de` — dérivation UNIQUE, consommée par l'aperçu de survol comme
 * par le clic : la portée de saut découle du `mouvementDuGroupe`, et seul un saut qui a sa réception (`planJump`) se
 * prend en chemin ; ses sols ouverts sont ceux de tous (`solsDuGroupe`). PUR.
 */
export function optionsDeCheminDuGroupe(scene: Scene, de: Pt, party: readonly Combatant[], cat: Catalogue): PathOpts {
  const mouvement = mouvementDuGroupe(party, cat), swim = solsDuGroupe(scene, de, party, cat);
  // À chacun son élément : l'eau coûte à celui qui y nage. LDB 09 l.374 ; CRB 032 l.47
  const nage = eauxOuvertes([], cat);
  return {
    ...(swim ? { swim, ...(nage ? { nage } : {}) } : {}),
    blocked: new Set(), jump: porteesDuSaut(mouvement, echelleDe(scene), cat).max,
    sautPermis: (de, vers) => planJump(scene, de, vers, mouvement, 0, cat).kind !== 'none',
  };
}

const cheminsParScene = memoByRefDeps<Scene, CheminsDepuis>();

/**
 * LES CHEMINS DU GROUPE hors combat depuis sa case (`cheminsDepuis` sous `optionsDeCheminDuGroupe`), le moins exigeant
 * d'abord : à pied, puis par des sauts libres, par des sauts que la réussite du Test couvre, et par ceux qui demandent des
 * DR (`porteesDuSaut`). Ils ne tiennent qu'à la scène, à sa case, à son Mouvement de saut et à ses sols (`solsDuGroupe`), et leur parcours sert tous ses
 * lecteurs (le survol, le clic, les gestes d'exploration) tant qu'aucun des quatre ne change.
 */
export function cheminsDuGroupe(scene: Scene, partyPos: Pt, party: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): CheminsDepuis {
  const mouvement = mouvementDuGroupe(party, cat);
  const opts = optionsDeCheminDuGroupe(scene, partyPos, party, cat);
  return cheminsParScene(scene, [partyPos.x, partyPos.y, partyPos.z, mouvement, [...opts.swim ?? []].sort().join(), cat], () => {
    const { libre, reussi, max } = porteesDuSaut(mouvement, sceneMetresPerTile(scene), cat);
    const paliers = [...new Set([0, ...[libre, reussi, max].filter((cases) => cases > 1)])];
    const parcours = paliers.map((jump) => cheminsDepuis(scene, partyPos, { ...opts, jump }, cat));
    return {
      depart: partyPos,
      vers(but) {
        for (const chemins of parcours) {
          const chemin = chemins.vers(but);
          if (chemin) return chemin;
        }
        return null;
      },
    };
  });
}

export interface ExploreMovePlan {
  dest: Pt;
  path: Pt[];
  portalId?: string;
}

/** Marche PLANIFIÉE vers une place assise : la première place LIBRE du meuble (ordre du catalogue,
 *  `seatSlotsOf`) dont l'abord EFFECTIF soit atteignable. `null` = ce meuble n'a pas de place, elles
 *  sont toutes prises, ou aucun abord libre n'est joignable.
 *
 *  L'abord ne se redérive JAMAIS ici : `slot.approach` porte déjà l'approche effective (repli sur le
 *  voisinage du siège compris) — `noyau/monde/seating` en est la seule couture.
 *
 *  `seatSlotsOf` et non `placesJouables` : ce plan n'est atteint que DERRIÈRE le gate d'activation
 *  d'`exploreMovePlan` (ou par un appelant qui a déjà décidé de l'assise) — il résout la géométrie,
 *  il ne décide pas de l'offre.
 *
 *  Le chemin retourné se termine EXACTEMENT sur l'abord : c'est ce que `interagirAvecLEntite` exige pour
 *  asseoir (le groupe doit être SUR la case d'abord, pas simplement à côté du meuble). Déjà sur
 *  l'abord → chemin d'un seul point, à l'appelant d'y voir « rien à marcher ». */
export function exploreSeatPlan(
  scene: Scene,
  propId: string,
  chemins: CheminsDepuis,
  cat: Catalogue = catalogueDuProcessus(),
): { slotId: string; approach: Pt; path: Pt[] } | null {
  const partyPos = chemins.depart;
  const libres = seatSlotsOf(scene, propId, cat).filter((s) => !scene.seatAssignments?.[propId]?.[s.slotId]);
  // La place SOUS LES PIEDS prime sur l'ordre du catalogue — c'est celle que `interagirAvecLEntite` prendra
  // (il n'accepte que le slot dont l'abord est exactement `partyPos`) : diverger ici ferait planifier
  // une marche vers une place que le geste refuserait à l'arrivée.
  const surPlace = libres.find((s) => memeCase(s.approach, partyPos));
  if (surPlace) return { slotId: surPlace.slotId, approach: surPlace.approach, path: [partyPos] };
  for (const slot of libres) {
    const path = chemins.vers(slot.approach);
    if (path && path.length >= 2) return { slotId: slot.slotId, approach: slot.approach, path };
  }
  return null;
}

/** La marche du groupe vers `tile` par ses `chemins` ; `connue` comme à `exploreMoveDest`. */
export function exploreMovePlan(
  scene: Scene,
  tile: Pt,
  chemins: CheminsDepuis,
  connue: (e: SceneEntity) => boolean,
  cat: Catalogue = catalogueDuProcessus(),
): ExploreMovePlan | null {
  const partyPos = chemins.depart;
  // MEUBLE À PLACES : on rejoint l'ABORD d'une place libre plutôt qu'une case « à côté ». Ici, et pas
  // seulement au clic : l'aperçu de chemin au survol lit la MÊME source (diverger ferait disparaître
  // le tracé sous le curseur d'un meuble parfaitement joignable).
  // Les places AJOUTENT une destination, elles n'en retirent AUCUNE : sans place servable (toutes
  // prises, aucun abord atteignable), on REPASSE la main à la marche générique — un meuble plein qui
  // porte une fouille se rejoint encore par une case adjacente.
  // ...et seulement si l'auteur a ACTIVÉ l'instance (`placesJouables`, #1687) : la destination du
  // clic est une lecture d'INTERACTION, comme le halo et le curseur.
  const meuble = entitesSous(scene, tile, cat).entites.find((e) => e.kind === 'prop' && connue(e) && placesJouables(scene, e.id, cat).length);
  if (meuble) {
    const place = exploreSeatPlan(scene, meuble.id, chemins, cat);
    if (place && place.path.length >= 2) return { dest: place.approach, path: place.path };
  }
  const dest = exploreMoveDest(scene, partyPos, tile, connue, cat);
  if (!dest) return null;
  const path = chemins.vers(dest);
  if (!path || path.length < 2) return null;
  const portal = portalsForParty(scene, partyPos, cat).find((candidate) =>
    candidate.to.x === tile.x
    && candidate.to.y === tile.y
    && (candidate.to.z ?? 0) === (tile.z ?? 0));
  return { dest, path, ...(portal ? { portalId: portal.id } : {}) };
}

/** Seuil d'alignement écran sous lequel un voisin n'est PLUS considéré comme
 *  « dans le sens poussé » (#792). En iso, la case voisine IDÉALE d'un cardinal (pas diagonal de
 *  grille) colle à ~0.89–1.0 ; les repêchages hors-axe (pas simple-axe de grille, quasi-perpendiculaires
 *  en vertical du fait du ratio 2:1 TW/TH) tombent à ~0.45 — c'est ce rabattement trompeur qui
 *  provoquait le zigzag/oscillation silencieux au clavier. 0.6 sépare les deux paliers mesurés
 *  (clusters 0.4472 et 0.8944 en losange iso par défaut) sans jamais mordre sur
 *  la 8-connectivité en champ libre (le voisin idéal de chaque cardinal reste toujours ≥ 0.89).
 */
const ALIGN_MIN = 0.6;

/** Case d'ARRIVÉE d'un PAS clavier en exploration : la surface voisine CONNECTÉE (`pasAutour` —
 *  même connectivité que le BFS : `flat`/`ramp`, arête non murée, z auto-dérivé) qui colle le mieux à la
 *  direction ÉCRAN poussée. L'`alignement` d'un voisin (normalisé, >0 ⇒ dans le sens poussé) est la
 *  projection d'écran de l'appelant (`stepPartyDir` : `screenStepDot`, partagée avec le curseur de
 *  combat). Gère rampes/tabliers sans aucune ambiguïté de z. Bloqué (`null`) si aucune surface voisine
 *  n'est SUFFISAMMENT alignée (seuil `ALIGN_MIN`) sur la direction poussée — on ne rabat plus vers un
 *  voisin fortement latéral (source du zigzag/oscillation #792). PUR. */
export function exploreStepDest(scene: Scene, from: Pt, alignement: (voisin: Pt) => number, cat: Catalogue = catalogueDuProcessus()): Pt | null {
  let best: Pt | null = null;
  let bestDot = 0; // strictement positif : sinon aucune surface voisine ne part dans ce sens écran
  for (const n of pasAutour(scene, from, cat)) {
    const dot = alignement(n);
    if (dot > bestDot) {
      bestDot = dot;
      best = n;
    }
  }
  return bestDot >= ALIGN_MIN ? best : null;
}

/** Case d'ARRIVÉE d'un pas en vue SUBJECTIVE (POV) dans une direction MONDE `worldDir` (Dir8, ≠ écran :
 *  le POV raisonne en cap réel, indépendant de la caméra). La surface voisine CONNECTÉE (`pasAutour` —
 *  même connectivité que le BFS : rampes/tabliers/arête non murée, z auto-dérivé) dont le delta grille a le
 *  MÊME signe (x ET y) que le delta unitaire de `worldDir` (`DIR8_DELTA`). `null` si aucune (bord/mur/vide).
 *  PUR — réutilise `pasAutour` (zéro géométrie ré-implémentée). */
export function povStepDest(scene: Scene, from: Pt, worldDir: Dir8, cat: Catalogue = catalogueDuProcessus(), sols?: PathOpts['swim']): Pt | null {
  const d = DIR8_DELTA[worldDir];
  for (const n of pasAutour(scene, from, cat, sols)) {
    if (Math.sign(n.x - from.x) === Math.sign(d.gx) && Math.sign(n.y - from.y) === Math.sign(d.gy)) return n;
  }
  return null;
}

/** Orientation du MENEUR à l'ENTRÉE d'une scène (spawn / transition) : regarde vers le CONTENU —
 *  le centroïde du rectangle jouable `zone` (`rectJouable`, (x+(w−1)/2, y+(h−1)/2)) quantifié en Dir8 par SECTEURS de 45° (`secteurDe`, PAS le
 *  signe du delta : depuis le bord sud d'une carte large on regarde N, pas NE/NO au moindre décalage).
 *  Sans cela, le défaut 'S' fait contempler le VIDE hors-carte en vue subjective (POV) au bord sud.
 *  Entrée déjà au centre → 'S' (aucune direction « vers le contenu » ne domine). PUR.
 *  Une orientation AUTHORÉE (`facing` du heroStart) prime sur ce calcul — arbitré au seam (store). */
export function spawnFacing(pos: { x: number; y: number }, zone: RectDeCases): Dir8 {
  const dx = zone.x + (zone.w - 1) / 2 - pos.x;
  const dy = zone.y + (zone.h - 1) / 2 - pos.y;
  if (dx === 0 && dy === 0) return 'S';
  return secteurDe({ x: dx, y: dy });
}
