/**
 * Empreinte de grille des créatures par Taille — LDB `15 - Deplacement.md` l.12 :
 * « 1 case = 2 mètres … Les créatures plus grandes peuvent occuper 2, 4 ou même plus de cases
 * sur la carte, en fonction de leur trait Taille (voir page 342). » Le canon n'imprime AUCUNE barre
 * par catégorie : les 7 valeurs sont une extrapolation MAISON, sortie en donnée éditable
 * (`sizes.json::footprintSide`).
 *
 * Géométrie de grille, pas une règle testée. Convention d'ANCRAGE : `pos` = coin Nord-Ouest
 * (min x, min y) de l'empreinte, qui s'étend vers +x/+y. Une créature 1×1 garde sa sémantique
 * actuelle (pos = sa tuile), donc tout le code positionnel existant reste correct par défaut.
 *
 * Les fonctions de CRÉATURE (`sizeFootprint`…) restent des fonctions pures de leurs arguments ; celles
 * de DÉCOR (`propFootTiles`) LISENT le catalogue app-owned `props.json` (`../data`),
 * vérité unique de l'empreinte d'un prop — ce module n'est donc pas sans dépendance de données.
 */
import { tailleDuProfil } from '../../data/schemas/catalogue/porteurs';
import { decalageDuCalage, empreinteDuProp, offsetAncre, type OrientationDeDecor } from '../../data/schemas/props.types';
import { effectiveSize, tailleCourante, type SizeCategory } from '../../engine/size';
import { pireExposition, type ExposureLevel } from '../../engine/corruption';
import type { Combatant } from '../../engine/types';
import type { CustomStatblock } from '../../engine/statblock';
import type { Pt } from './path';
import { areteSepareLeCoupEntre, wallOnSight } from './vueDesAretes';
import { solSepare, type Scene, type SceneEntity } from './scene';
import { echelleDe, estContinue, sceneMetresPerTile } from '../../geometry/grid';
import { reachTiles } from '../../engine/engagement';
import { isStructure } from '../../engine/structures';
import { estCoqueTerrestre, isVehicle } from '../../engine/coque';
import { estDansLEau } from '../../engine/ops/passifs';
import { chebyshev, distanceEntre, porteeEnCases } from '../../engine/grid';
import { verticalTiles } from './relief';
import { espaceDeLaScene, type CorpsEnPlace, type PiedPose } from './espaceDeLaScene';
import { grilleDesMasses, masseOcculte, solDuRegard } from './opacite';
import { rectangleDesPontsPoses } from '../../data/schemas/catalogue/poseDesPonts';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';

/** Côté de l'empreinte carrée d'une créature. Un catalogue sans table des tailles garde une seule case. */
export function sizeFootprint(size: SizeCategory | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return cat['sizes.json']?.footprintSide[effectiveSize(size)] ?? 1;
}

/** Ce qui mesure un corps : son empreinte propre, sinon sa Taille courante (`tailleCourante`). LDB 15 l.12 ; LDB 85 l.342-344 */
export type CorpsMesure = Parameters<typeof tailleCourante>[0] & { footprint?: number };

/** Côté de l'empreinte ENTIÈRE d'une ENTITÉ, là où rien ne la serre — accesseur UNIQUE qui DÉCOUPLE l'empreinte de grille
 *  de la Taille créature : `footprint` explicite (objet à empreinte propre — un NAVIRE, MDG 54-58, qui occupe N cases sans
 *  être une créature) prime ; sinon dérivée de la Taille courante (`tailleCourante`). Un navire n'a donc PAS de `size`
 *  (→ aucune Peur de Taille / Piétinement / ×Dégâts) tout en occupant ses cases. */
export const coteEntier = (c: CorpsMesure, cat: Catalogue = catalogueDuProcessus()): number =>
  c.footprint ?? sizeFootprint(tailleCourante(c), cat);

/** Côté N des cases que l'entité occupe où elle est posée : `coteEntier`, au plus celui où l'on s'y serre (`Combatant.pos.cote`). */
export const footprintN = (c: CorpsMesure & { pos?: { cote?: number } }, cat: Catalogue = catalogueDuProcessus()): number =>
  Math.min(coteEntier(c, cat), c.pos?.cote ?? Infinity);

/** Rayon en mètres du corps sur une scène au déplacement libre, `mpt` mètres par unité : la moitié du côté d'une empreinte
 *  explicite, sinon celui de la Taille (`sizes.json::rayonM`). LDB 15 l.12 */
export function rayonDuCorps(c: CorpsMesure, mpt: number, cat: Catalogue = catalogueDuProcessus()): number {
  return c.footprint !== undefined ? (c.footprint * mpt) / 2 : garanti(cat['sizes.json']?.radiusM?.[tailleCourante(c)], 'sizes.json', 'rayon du corps');
}

/** Le plus petit côté, en cases de `mpt` mètres, où passe le corps : celui de son diamètre (`rayonDuCorps`), au plus le sien ;
 *  une empreinte explicite et un catalogue sans rayon ne se serrent pas. ADE II 11 l.29 ; LRCC 80 l.53 */
export function coteSerre(c: CorpsMesure, mpt: number, cat: Catalogue = catalogueDuProcessus()): number {
  const entier = coteEntier(c, cat), rayon = cat['sizes.json']?.radiusM?.[tailleCourante(c)];
  return c.footprint !== undefined || rayon === undefined ? entier : Math.min(entier, Math.ceil(2 * rayon / mpt));
}

/** Le rayon (m) du corps d'un personnage de scène, celui de son combattant (`rayonDuCorps`). */
export const rayonDeLEntite = (ent: Partial<SceneEntity>, mpt: number, cat: Catalogue = catalogueDuProcessus()): number =>
  rayonDuCorps({ size: entitySize(ent, cat), footprint: empreinteDeLaFiche(ent, cat) }, mpt, cat);

/** Tuiles occupées par une empreinte carrée de côté `n` ancrée en `pos` (coin NO). Renvoie n×n tuiles. */
export function footprintTiles(pos: Pt, n = 1): Pt[] {
  if (n <= 1) return [{ x: pos.x, y: pos.y }];
  const out: Pt[] = [];
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) out.push({ x: pos.x + dx, y: pos.y + dy });
  return out;
}

/** L'empreinte (pos, côté `n`) couvre-t-elle la tuile (x, y) ? */
export function occupiesTile(pos: Pt, n: number, x: number, y: number): boolean {
  const side = Math.max(1, n);
  return x >= pos.x && x < pos.x + side && y >= pos.y && y < pos.y + side;
}

/**
 * ANCRE MONDE d'un décor posé — le point sur lequel TOUT ce que le décor projette se pose :
 * sa géométrie volumique (`buildPropVolumes`), son dessin billboard, ses places assises et
 * le FOYER de la source qu'il porte (`noyau/monde/vision.ts` → `LightSource.foyer`). Un décor s'ancre au
 * CENTRE de son empreinte (`pos` en est le coin NO, `decorFootGeometry` donne le décalage
 * fractionnaire vers ce centre), décalé dans son jeu libre par son `calage` (`decalageDuCalage`). UNE définition,
 * parce qu'une lampe calée sur un autre point que sa propre géométrie s'en détacherait dès la première empreinte
 * non 1×1 — mesuré à 1,414 m sur une empreinte 2×2 (#1680 ligne 5). PURE.
 */
export function ancreDuDecor(ent: Pick<SceneEntity, 'pos' | 'decor' | 'facing' | 'biaisDeg' | 'calage'>, mpt: number, cat: Catalogue = catalogueDuProcessus()): { x: number; y: number } {
  const prop = entreeDe('props', ent.decor?.id, cat);
  const { offX, offY } = decorFootGeometry(empreinteDuProp(prop, ent, mpt));
  const decalage = decalageDuCalage(prop, ent, mpt, ent.calage);
  return { x: ent.pos.x + offX + decalage.x, y: ent.pos.y + offY + decalage.y };
}

/**
 * Cases couvertes par un décor de ref `ref` ancré en `pos`, tourné à `orientation` et à l'échelle `mpt` —
 * la COUTURE UNIQUE de l'empreinte effective d'un décor pour tous ses consommateurs de cases
 * (walkability `sceneRules`, Ligne de Vue `lineOfSight`, opacité de lumière `vision`, outillage).
 *
 * L'étendue vient de `empreinteDuProp` (`data/schemas/props.types.ts`) : le CORPS TOURNÉ de sa recette
 * (#1509 — une table 2×1 au cap E couvre 1×2). Ce que cette fonction rend, c'est une ÉTENDUE ; elle ne
 * dit RIEN de la porte de blocage (`sceneRules` `entityBlockedAt`).
 */
export function propFootTiles(ref: string | undefined, pos: Pt, orientation: OrientationDeDecor, mpt: number, cat: Catalogue = catalogueDuProcessus()): Pt[] {
  const { w, h } = empreinteDuProp(entreeDe('props', ref, cat), orientation, mpt);
  const out: Pt[] = [];
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) out.push({ x: pos.x + dx, y: pos.y + dy });
  return out;
}

/** Catégorie de Taille d'une entité de scène (créature posée) : champ explicite du statbloc, sinon
 *  celle de son profil (`tailleDuProfil` : statbloc ou créature du bestiaire). */
export function entitySize(ent: { creature?: { id: string }; statblock?: CustomStatblock }, cat: Catalogue = catalogueDuProcessus()): SizeCategory {
  const creature = entreeDe('creatures', ent.creature?.id, cat);
  return tailleDuProfil({
    size: ent.statblock?.size,
    traits: ent.statblock?.traits ?? creature?.traits,
    talents: ent.statblock?.talents ?? creature?.talents,
  }, cat);
}

/** L'empreinte que la fiche d'un corps déclare, celle que `ficheDuCorps` pose au combattant : coque (`hull.footprint`),
 *  engin de siège (`siegeFootprint`). */
function empreinteDeLaFiche(ent: Pick<SceneEntity, 'vehicule' | 'engin'>, cat: Catalogue): number | undefined {
  if (ent.vehicule) return entreeDe('vehicles', ent.vehicule.id, cat)?.hull?.footprint;
  if (ent.engin) return entreeDe('siegeEngines', ent.engin.id, cat)?.siegeFootprint;
  return undefined;
}

/** Le côté de l'empreinte d'un corps de scène (`footprintN`), celui de son combattant. */
export const coteDeLEmpreinte = (ent: Partial<SceneEntity>, cat: Catalogue = catalogueDuProcessus()): number =>
  footprintN({ size: entitySize(ent, cat), footprint: empreinteDeLaFiche(ent, cat) }, cat);

/** Les cases d'une entité de scène : l'empreinte dérivée au cap pour un DÉCOR (`propFootTiles`, la
 *  couture unique de la marchabilité et de la ligne de vue), sinon le carré de `coteDeLEmpreinte`. */
export function entiteFootTiles(ent: EntitePosee, mpt: number, cat: Catalogue = catalogueDuProcessus()): Pt[] {
  if (ent.kind === 'prop') return propFootTiles(ent.decor?.id, ent.pos, ent, mpt, cat);
  return footprintTiles(ent.pos, coteDeLEmpreinte(ent, cat));
}

/** Le plus fort Degré d'Exposition à la Corruption des décors de `scene` ; avec un `corps`, de ceux dont il occupe une
 *  case ou une case voisine, à son étage, les `contenus` tus. LDB 19 l.40 ; VDM 27 l.254 ; MyEdO/game#5215 */
export function expositionDesDecors(scene: Scene, corps: Corps | null, cat: Catalogue = catalogueDuProcessus(), contenus: readonly string[] = []): ExposureLevel | null {
  const mpt = sceneMetresPerTile(scene);
  const voisin = (e: SceneEntity): boolean => !corps || ((e.z ?? 0) === (corps.pos.z ?? 0)
    && entiteFootTiles(e, mpt, cat).some((t) => footprintChebyshev(t, 1, corps.pos, footprintN(corps, cat)) <= 1));
  return pireExposition(scene.entities.map((e) => {
    const degre = e.kind === 'prop' ? entreeDe('props', e.decor?.id, cat)?.corruptionExposure : undefined;
    return degre && !contenus.includes(e.id) && voisin(e) ? degre : null;
  }));
}

/**
 * Géométrie d'un DÉCOR à empreinte rectangulaire (DÉRIVÉE du corps tourné de sa recette, #1509 ;
 * ancre = coin NO) : décalage fractionnaire vers le
 * CENTRE du bloc (pour y poser le token), ÉTENDUE en cases sur chaque axe, et facteur d'échelle
 * visuel. Absent/1×1 ⇒ identité — le décor historique ne bouge pas.
 *
 * DEUX grandeurs, deux emplois, et pas l'une pour l'autre :
 *  - `sx`/`sy` = l'étendue de l'empreinte, AXE PAR AXE. C'est ce que suit toute figure POSÉE AU SOL
 *    sur l'empreinte — le halo d'interaction. Un `scale` isotrope
 *    y débordait d'une demi-case sur l'axe court d'un meuble 1×2 : le halo d'une table murale passait
 *    à travers le mur, dans la pièce voisine.
 *  - `scale` = l'échelle du DESSIN, isotrope par nature : une vignette de billboard s'agrandit sans
 *    se déformer, donc au plus grand côté (`PropEl.echelle`).
 * Le décalage est LU à `data/schemas/props.types.ts` (`offsetAncre`), où le validateur de catalogue et la
 * résolution des places le lisent aussi : `src/data` ne peut pas remonter jusqu'ici sans cycle.
 */
export function decorFootGeometry(foot?: { w: number; h: number }): { offX: number; offY: number; sx: number; sy: number; scale: number } {
  const { x, y } = offsetAncre(foot);
  const sx = Math.max(1, foot?.w ?? 1);
  const sy = Math.max(1, foot?.h ?? 1);
  return { offX: x, offY: y, sx, sy, scale: Math.max(sx, sy) };
}

/** Écart 1D minimal entre les intervalles [a, a+an) et [b, b+bn) (0 s'ils se recouvrent ou se touchent). */
function gapAxis(a: number, an: number, b: number, bn: number): number {
  const a2 = a + an - 1;
  const b2 = b + bn - 1;
  if (a <= b2 && b <= a2) return 0; // recouvrement sur cet axe
  return Math.max(b - a2, a - b2); // écart positif (l'un est strictement avant l'autre)
}

/**
 * Distance de Chebyshev MINIMALE entre deux empreintes (la plus petite distance tuile-à-tuile,
 * diagonale incluse) : 0 = chevauchement, 1 = au contact/adjacentes. Coïncide avec `chebyshev`
 * pour deux créatures 1×1. Base de l'adjacence / portée / Engagement « par empreinte ».
 */
export function footprintChebyshev(aPos: Pt, an: number, bPos: Pt, bn: number): number {
  return Math.max(gapAxis(aPos.x, an, bPos.x, bn), gapAxis(aPos.y, an, bPos.y, bn));
}

/** Deux empreintes (de côtés `an`/`bn`) se chevauchent-elles (collision de placement) ? */
export function footprintsOverlap(aPos: Pt, an: number, bPos: Pt, bn: number): boolean {
  return footprintChebyshev(aPos, an, bPos, bn) === 0;
}

/** Ce dont le corps de `c` dépasse celui d'un homme sur une scène au déplacement libre, dans l'unité du plan ; 0 sur une
 *  grille, où l'empreinte le dit. LDB 15 l.12 */
export function debordDuCorps(scene: Scene | null, c: Pick<Combatant, 'size' | 'footprint'>, cat: Catalogue = catalogueDuProcessus()): number {
  if (scene?.deplacement !== 'libre') return 0;
  const mpt = sceneMetresPerTile(scene);
  return porteeEnCases(rayonDuCorps(c, mpt, cat) - rayonDuCorps({}, mpt, cat), echelleDe(scene));
}

/** Ce qu'un calcul flottant peut ajouter à une distance (unité de la scène). */
const TOLERANCE_DU_CALCUL = 1e-6;

/** Au déplacement libre : l'écart des centres, hauteur comprise, moins le débord de chaque corps. LDB 15 l.12 ; CRB 035 l.7 */
export function ecartDesCorps(scene: Scene, a: Corps, b: Corps, cat: Catalogue): number {
  const ecart = Math.hypot(distanceEntre(echelleDe(scene), a.pos, b.pos), verticalTiles(a.pos.h ?? 0, b.pos.h ?? 0, sceneMetresPerTile(scene)));
  return Math.max(0, ecart - (debordDuCorps(scene, a, cat) + debordDuCorps(scene, b, cat)) - TOLERANCE_DU_CALCUL);
}

/** La distance au sol de deux corps posés, hauteur ignorée, dans l'unité du plan : Chebyshev d'empreinte sur une grille.
 *  LDB 15 l.12 */
export const distanceAuSol = (scene: Scene | null, a: Corps, b: Corps, cat: Catalogue = catalogueDuProcessus()): number =>
  scene?.deplacement === 'libre' ? ecartDesCorps(scene, { ...a, pos: { ...a.pos, h: 0 } }, { ...b, pos: { ...b.pos, h: 0 } }, cat)
    : footprintChebyshev(a.pos, footprintN(a, cat), b.pos, footprintN(b, cat));

/** Le rectangle (centre, demi-côtés, dans l'unité du plan) du corps du décor `ent` au déplacement libre. */
export function rectDuDecor(ent: Pick<SceneEntity, 'pos' | 'decor' | 'facing' | 'biaisDeg' | 'calage'>, mpt: number, cat: Catalogue): { x: number; y: number; demiW: number; demiH: number } {
  const { w, h } = empreinteDuProp(entreeDe('props', ent.decor?.id, cat), ent, mpt);
  return { ...ancreDuDecor(ent, mpt, cat), demiW: w / 2, demiH: h / 2 };
}

/** Une entité posée, de sa seule place à l'entité entière. */
export type EntitePosee = Pick<SceneEntity, 'pos'> & Partial<SceneEntity>;

/** La distance au sol de `pos` au corps de l'entité `ent`, dans l'unité du plan : à la plus proche de ses cases
 *  (`entiteFootTiles`) ; au déplacement libre, au corps d'un personnage (`distanceAuSol`), à ce dont le rectangle d'un décor
 *  (`rectDuDecor`) dépasse un homme. LDB 15 l.12 */
export function distanceALEntite(scene: Scene | null, pos: Pt, ent: EntitePosee, cat: Catalogue = catalogueDuProcessus()): number {
  const mpt = sceneMetresPerTile(scene);
  if (scene?.deplacement === 'libre' && ent.kind === 'prop') {
    const { x, y, demiW, demiH } = rectDuDecor(ent, mpt, cat), homme = porteeEnCases(rayonDuCorps({}, mpt, cat), echelleDe(scene));
    const audela = (ecart: number, demi: number) => Math.max(0, Math.abs(ecart) - Math.max(0, demi - homme));
    return Math.hypot(audela(pos.x - x, demiW), audela(pos.y - y, demiH));
  }
  if (ent.kind === 'prop') return Math.min(...propFootTiles(ent.decor?.id, ent.pos, ent, mpt, cat).map((t) => chebyshev(pos, t)));
  return distanceAuSol(scene, { pos }, { pos: ent.pos, size: entitySize(ent, cat), footprint: empreinteDeLaFiche(ent, cat) }, cat);
}

/** La `pos` de `c` n'est-elle qu'une ancre, sa géométrie étant celle de la scène : une structure de siège (ses arêtes), un
 *  navire sur ses ponts (leurs cloisons) ? */
export const ancreDeLaScene = (c: Pick<Combatant, 'bodyShape' | 'surSesPonts'>): boolean => isStructure(c) || !!c.surSesPonts;

/** Le corps de `c` est-il porté par la scène, qui tient ses cases et ne le déplace pas : une ancre de la scène
 *  (`ancreDeLaScene`), ou une coque terrestre, que l'index de la scène bloque (`aUnCorpsSolide`, #4471) ? */
export const porteParLaScene = (c: Pick<Combatant, 'bodyShape' | 'creatureId' | 'surSesPonts'>, cat: Catalogue = catalogueDuProcessus()): boolean =>
  ancreDeLaScene(c) || (isVehicle(c) && estCoqueTerrestre(c.creatureId, cat));

/** L'entité `e` est-elle une coque terrestre (`estCoqueTerrestre`) que `scene` porte, hors d'une pose par ses ponts
 *  (`rectangleDesPontsPoses`, #4471) ? */
export const estCoqueTerrestrePosee = (scene: Pick<Scene, 'metresPerTile' | 'dimensions'>, e: SceneEntity, cat: Catalogue = catalogueDuProcessus()): boolean =>
  e.kind === 'personnage' && e.vehicule !== undefined && estCoqueTerrestre(e.vehicule.id, cat) && rectangleDesPontsPoses(scene, e, cat) === null;

/** Un corps posé : son ancre (coin NO) et ce dont `footprintN` tire son côté, lus sur le MÊME objet. */
export interface Corps { pos: PiedPose; size?: SizeCategory; footprint?: number }

/** La direction du corps `de` vers le corps `vers`, en vecteur : sur une grille, le signe de leur écart d'empreinte par axe,
 *  celui de leurs `pos` quand elles se chevauchent ; sur une échelle continue, le vecteur de centre à centre. Le sud quand
 *  leurs `pos` se confondent. LDB 14 l.62 ; EER 014 l.49 */
export function directionDesCorps(scene: Parameters<typeof echelleDe>[0], de: Corps, vers: Corps, cat: Catalogue = catalogueDuProcessus()): Pt {
  const x = vers.pos.x - de.pos.x, y = vers.pos.y - de.pos.y;
  if (!x && !y) return { x: 0, y: 1 };
  if (estContinue(echelleDe(scene))) return { x, y };
  const n = footprintN(de, cat), m = footprintN(vers, cat);
  const chevauche = footprintsOverlap(de.pos, n, vers.pos, m);
  return {
    x: chevauche || gapAxis(de.pos.x, n, vers.pos.x, m) ? Math.sign(x) : 0,
    y: chevauche || gapAxis(de.pos.y, n, vers.pos.y, m) ? Math.sign(y) : 0,
  };
}

/** Les points du plan que tient le corps `c` ancré en `pos` : les cases de son empreinte, son centre au déplacement libre. */
export const pointsDuCorps = (scene: Scene | null, c: CorpsMesure, pos: PiedPose, cat: Catalogue = catalogueDuProcessus()): Pt[] =>
  scene?.deplacement === 'libre' ? [pos] : footprintTiles(pos, footprintN(c, cat)).map((p) => ({ x: p.x, y: p.y, z: pos.z }));

/** Le corps d'un combattant posé, `undefined` sans `pos`. */
export const corpsDe = (c: CorpsMesure & Pick<Combatant, 'pos'>): Corps | undefined =>
  c.pos && { pos: c.pos, size: tailleCourante(c), footprint: c.footprint };

/** Toutes les paires (case de `a`, case de `b`) de deux empreintes, avec leur distance de Chebyshev. */
function pairesDeCases(aPos: Pt, an: number, bPos: Pt, bn: number): { ta: Pt; tb: Pt; d: number }[] {
  const out: { ta: Pt; tb: Pt; d: number }[] = [];
  for (const ta of footprintTiles(aPos, an)) for (const tb of footprintTiles(bPos, bn)) out.push({ ta, tb, d: chebyshev(ta, tb) });
  return out;
}

/** Les paires de cases EN REGARD de deux corps : celles à la plus petite distance de Chebyshev (`footprintChebyshev`). */
export function pairesEnRegard(a: Corps, b: Corps, cat: Catalogue = catalogueDuProcessus()): [Pt, Pt][] {
  const an = footprintN(a, cat), bn = footprintN(b, cat);
  const d = footprintChebyshev(a.pos, an, b.pos, bn);
  return pairesDeCases(a.pos, an, b.pos, bn).filter((p) => p.d === d).map((p) => [p.ta, p.tb]);
}

/** Distance horizontale de contact : la plus petite distance de Chebyshev entre une case de chaque empreinte que
 *  nulle arête ne sépare pour le coup (`wallOnSight` sous `areteSepareLeCoupEntre`, à la couche la plus haute des deux) ; `Infinity` s'il n'y en a aucune.
 *  Au coin de deux cases en diagonale, une masse opaque (`masseOcculte`, au plus haut des deux sols) ferme son contournement comme une arête (#7566).
 *  Une ancre de la scène (`ancreDeLaScene`) n'est séparée de personne par une arête. LDB 13 l.94 ; LDB 13 l.114. */
function horizontalDeContact(scene: Scene | null, a: Combatant, b: Combatant, aPos: Pt, bPos: Pt, cat: Catalogue): number {
  const an = footprintN(a, cat), bn = footprintN(b, cat);
  if (!scene?.walls?.length || ancreDeLaScene(a) || ancreDeLaScene(b)) return footprintChebyshev(aPos, an, bPos, bn);
  const z = Math.max(aPos.z ?? 0, bPos.z ?? 0);
  let best = Infinity;
  const separe = (ax: number, ay: number, bx: number, by: number) => areteSepareLeCoupEntre(scene, ax, ay, bx, by, z, cat);
  const masses = grilleDesMasses(scene, cat);
  const sol = solDuRegard(scene, aPos, bPos);
  const auCoin = (ta: Pt, tb: Pt) => (ax: number, ay: number, bx: number, by: number) =>
    separe(ax, ay, bx, by) || [[ax, ay], [bx, by]].some(([x, y]) => (x !== ta.x || y !== ta.y) && (x !== tb.x || y !== tb.y) && masseOcculte(masses, y * masses.w + x, sol));
  for (const { ta, tb, d } of pairesDeCases(aPos, an, bPos, bn)) if (d < best && !wallOnSight(scene, ta, tb, z, d === 1 ? auCoin(ta, tb) : separe, cat)) best = d;
  return best;
}

/** Un plancher sépare-t-il l'empreinte de côté `n` posée en `p` d'une surface de hauteur `hHaut` : chacune de ses cases
 *  l'est (`solSepare`). */
function empreinteSeparee(scene: Scene, p: Pt, n: number, hHaut: number, cat: Catalogue): boolean {
  return footprintTiles(p, n).every((t) => solSepare(scene, { ...t, z: p.z ?? 0 }, hHaut, cat));
}

/** Se touche-t-on de `a` à `b` : à la même altitude, ou d'une coque en plongée à un corps qui vit sous l'eau (`estDansLEau`).
 *  LDB 85 l.437 ; DPG 30 l.115 */
export function aMemeAltitude(a: Combatant, b: Combatant, cat: Catalogue): boolean {
  const [bas, haut] = (a.altitude ?? 0) <= (b.altitude ?? 0) ? [a, b] : [b, a];
  return (a.altitude ?? 0) === (b.altitude ?? 0) || (!haut.altitude && isVehicle(bas) && estDansLEau(haut, cat));
}

/** Distance de CONTACT, dans l'unité du plan : celle de tout ce qui dit « au contact » (Allonge, adjacence, Surnombre).
 *  `Infinity` entre deux altitudes (`aMemeAltitude`), quand un plancher sépare l'empreinte du plus bas du sol du plus haut (`empreinteSeparee`, lu à la
 *  scène), ou quand une arête les sépare pour le coup (`horizontalDeContact`). La séparation verticale se lit à
 *  l'échelle `sceneMetresPerTile` de `scene`. Au déplacement libre, `ecartDesCorps`, `Infinity` quand le bâti les sépare
 *  (`Espace.separe`). Sans scène, ni plafond ni arête. LDB 13 l.114 ; LDB 15 l.12. */
export function distanceDeContact(scene: Scene | null, a: Combatant, b: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  if (!a.pos || !b.pos || !aMemeAltitude(a, b, cat)) return Infinity;
  if (scene?.deplacement === 'libre') return espaceDeLaScene(scene, cat).separe(a.pos, b.pos) ? Infinity : ecartDesCorps(scene, { ...a, pos: a.pos }, { ...b, pos: b.pos }, cat);
  const [bas, posBas, posHaut] = (a.pos.h ?? 0) <= (b.pos.h ?? 0) ? [a, a.pos, b.pos] : [b, b.pos, a.pos];
  if (scene && empreinteSeparee(scene, posBas, footprintN(bas, cat), posHaut.h ?? 0, cat)) return Infinity;
  return Math.max(horizontalDeContact(scene, a, b, a.pos, b.pos, cat), verticalTiles(a.pos.h ?? 0, b.pos.h ?? 0, sceneMetresPerTile(scene)));
}

/** `c` atteint-il `cible` d'une de ses armes de mêlée, au contact ou à son Allonge ? HEPG 30 */
export const aPorteeDeMelee = (scene: Scene | null, c: Combatant, cible: Combatant, cat: Catalogue): boolean =>
  c.weapons.some((w) => w.type === 'melee' && distanceDeContact(scene, c, cible, cat) <= reachTiles(w, echelleDe(scene)));

/** La portée du contact dans l'unité du plan de `scene` : une case sur une grille. LDB 15 l.12 ; LDB 62 l.161-162 */
export function porteeDuContact(scene: Scene | null): number {
  const echelle = echelleDe(scene);
  return estContinue(echelle) ? reachTiles(null, echelle) : 1;
}

/** Ce qu'un corps qui arrive garde (m) en deçà de la limite qu'il vise. */
export const EN_DECA_M = 0.01;

/** Au déplacement libre, le point où un corps de rayon `rayonM` prend le contact du corps `cible`, du côté de `vers` et juste
 *  en deçà de sa `portee` (`porteeDuContact`) ; `null` sans sol à cette place. LDB 15 l.35-37 */
export function pointDeContact(scene: Scene, cible: CorpsEnPlace, rayonM: number, vers: Pt, cat: Catalogue, portee = porteeDuContact(scene)): Pt | null {
  const mpt = sceneMetresPerTile(scene), espace = espaceDeLaScene(scene, cat), cote = espace.coteDe(cible.p);
  const l = Math.hypot(vers.x - cible.p.x, vers.y - cible.p.y);
  if (cote === null || !l) return null;
  const d = portee + porteeEnCases(rayonM + cible.rayonM - 2 * rayonDuCorps({}, mpt, cat), echelleDe(scene)) - porteeEnCases(EN_DECA_M, echelleDe(scene));
  const p = { x: cible.p.x + d * (vers.x - cible.p.x) / l, y: cible.p.y + d * (vers.y - cible.p.y) / l }, sol = espace.pour(rayonM).sol(p, cote);
  return sol === null ? null : { ...p, z: espace.pointA(p, sol).z };
}

/** Deux combattants sont-ils au contact (`distanceDeContact`) ? LDB 13 l.114 ; LDB 62 l.161-162 */
export const auContact = (scene: Scene | null, a: Combatant, b: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean =>
  distanceDeContact(scene, a, b, cat) <= porteeDuContact(scene);
