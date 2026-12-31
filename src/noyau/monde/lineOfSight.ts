/**
 * Ligne de Vue & Couvert (LDB 14 l.72/81/86 — les trois étalons de couvert ; l.75 — le tir dissimulé).
 * Lit la Scène (terrain, bâtiments, décors, occupants) — vit au noyau car l'engine pur ne dépend
 * jamais de `Scene`. L'ordre et la fusion des classes vivent au moteur (`engine/cover.ts`) ; la rangée de la classe
 * (`cible-sous-couverture`) entre dans `attackModifiers` par `env` (cf. combat/).
 * La table de couvert n'est pas exhaustive (LDB 14 l.48 : « servez-vous de ces exemples comme guide »)
 * — la classification des décors/créatures est une extrapolation des étalons ; celle des STRUCTURES
 * d'arête est authored et sourcée (`couvertPenalty`, `AA 76 l.15`).
 */
import {
  Scene,
  areteOcculte,
  casesDeFace,
  tileAt,
  hauteurDe,
  heightAt,
  normalizeAmbiance,
  plafondDe,
  plancherPresent,
  edgeOf,
  cransDeCouvertPerdus,
  structureIsDown,
  wallBetween,
  wallOnSight,
  aDesVolets,
  croiseeOuverte,
  type WallSeg,
} from './scene';
import {
  echelleDe,
  type Echelle,
  estContinue,
  sceneMetresPerTile,
} from '../../geometry/grid';
import { aretesA } from './wallIndex';
import { estDeLaCoque, terrainHorsGrille, terrainOpaque } from './terrain';
import { caseDansGrille, grilleDesMasses, grilleDesPlanchers, regardSurLaGrille, type Occ } from './opacite';
import { etendueDeLArete } from './aretes';
import { memoByRefDeps } from './sceneMemo';
import { aCouvert, LARGEURS_VISEES, type VueDUnPoint } from './regard';
import { oeilDeLaCase } from './iso';
import { decorsEnCase } from './decorIndex';
import {
  ancreDeLaScene,
  distanceAuSol,
  footprintN,
  footprintTiles,
  pairesEnRegard,
  type Corps,
  rayonDuCorps,
  ecartDesCorps,
  footprintChebyshev,
} from './footprint';
import { coteDuPied, coteDuSol, espaceDeLaScene, type PiedPose } from './espaceDeLaScene';
import { ancreDePart, casesCouvrent, partsOpaquesA, voilesDe, type PartDeZone } from './zones';
import { pointDeCase, type Pt } from './path';
import { METRES_PER_LEVEL, RAYON_DE_L_OEIL_M, verticalTiles } from './relief';
import type { Combatant, CoverClass } from '../../engine/types';
import { effectiveSize, type SizeCategory } from '../../engine/size';
import { couvertDepuisDifficulte, couvertLePlusProtecteur, cranDeCouvertEnMoins } from '../../engine/cover';
import {
  casesDansLaPortee,
  chebyshev,
  porteeEnCases,
  pasDuTrajet,
} from '../../engine/grid';
import { isStructure, structureAimCell } from '../../engine/structures';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';

const worst = couvertLePlusProtecteur;

/** Hauteur (m) des pieds de la cible au-dessus du sol de sa case, que le tireur vise quand son œil est caché. LDB 14 l.86. */
const PIEDS_VISES_M = 0.05;

/** Les hauteurs (m) visées en `to` : son œil (`oeilDeLaCase`), leur milieu, ses pieds (`PIEDS_VISES_M`), au-dessus de son
 *  sol. Le regard ne perd la case que s'il les perd toutes (`regardSurLaGrille`). */
export function hauteursVisees(scene: Scene, to: PiedPose, cat: Catalogue = catalogueDuProcessus()): readonly [oeil: number, milieu: number, pieds: number] {
  const sol = coteDuSol(scene, to, cat);
  const oeil = sol + oeilDeLaCase(scene, to, cat), pieds = sol + PIEDS_VISES_M;
  return [oeil, (oeil + pieds) / 2, pieds];
}

/** Couvert d'un terrain partiel. */
const TERRAIN_COVER: Record<string, CoverClass> = { bois: 'imparfaite' };
/** LDB 14 l.72/81/86. */
function decorCover(ref: string | undefined, cat: Catalogue): CoverClass | undefined {
  const prop = entreeDe('props', ref, cat);
  return prop?.opaque ? undefined : prop?.cover;
}

/** Cases STRICTEMENT entre `a` et `b` (supercover simple sur grille carrée), à l'étage de `a`. */
export function tilesBetween(a: Pt, b: Pt): Pt[] {
  const steps = chebyshev(a, b);
  const out: Pt[] = [];
  for (let i = 1; i < steps; i++) {
    out.push(pointDeCase(pasDuTrajet(a.x, b.x, i, steps), pasDuTrajet(a.y, b.y, i, steps), a.z));
  }
  return out;
}

/** Le trajet droit de `de` à `a`, bouts compris, tel que le lisent les zones traversées (`priseDeLaTraversee`). */
export const trajetDroit = (scene: Scene, de: Pt, a: Pt): Pt[] =>
  scene.deplacement === 'libre' ? [{ ...de }, { ...a }] : [{ ...de }, ...tilesBetween(de, a), { ...a }];

/** Ce que traverse un corps poussé ou tiré de `de` à `a` : sur une grille, les cases où il entre. */
export const trajetSubi = (scene: Scene, de: Pt, a: Pt): Pt[] => trajetDroit(scene, de, a).slice(scene.deplacement === 'libre' ? 0 : 1);

/** Ce que couvre un Souffle entre le souffleur `from` et le centre `center` : les cases du trajet sur une grille, sa bande
 *  large d'une case à une échelle continue. CRB 115 l.48 */
export function trajetDuSouffle(from: PiedPose, center: PiedPose, echelle?: Echelle): PartDeZone[] {
  if (!estContinue(echelle)) return tilesBetween(from, center).map((p) => pointDeCase(p.x, p.y, center.z ?? from.z ?? 0));
  const longueur = Math.hypot(center.x - from.x, center.y - from.y), largeur = porteeEnCases(sceneMetresPerTile(null), echelle);
  return longueur ? [{ ...ancreDePart(from), forme: { kind: 'ligne', longueur, largeur }, vers: { x: center.x, y: center.y } }] : [];
}

/**
 * Cases d'un nuage de fumée (Souffle (Fumée)) : disque de Chebyshev `radius` autour de `center`
 * (la zone soufflée), et le trajet `from`→`center` avec `trajet`. LDB 85 l.318, l.329 ; CRB 115 l.48. PUR. La case source (`from`)
 * n'est PAS enfumée (la créature souffle DEPUIS sa case vers la cible). À une échelle continue, un
 * disque, et le trajet.
 */
export function smokeZone(from: PiedPose, center: PiedPose, radius: number, trajet: boolean, echelle?: Echelle): PartDeZone[] {
  const entre = trajet ? trajetDuSouffle(from, center, echelle) : [];
  if (estContinue(echelle)) return [{ ...ancreDePart(center), forme: { kind: 'disque', rayon: radius } }, ...entre];
  // #805 : les cases de zone portent l'étage (`z` du souffleur/centre), que `lineOfSightCover` filtre
  // (`smoky`/`shotZ` ci-dessous). `pointDeCase` omet `z` au sol.
  const z = center.z ?? from.z ?? 0;
  const seen = new Map<string, Pt>();
  for (let dy = -radius; dy <= radius; dy++)
    for (let dx = -radius; dx <= radius; dx++) {
      const t = pointDeCase(center.x + dx, center.y + dy, z);
      seen.set(`${t.x},${t.y}`, t);
    }
  for (const t of entre) seen.set(`${t.x},${t.y}`, t);
  seen.delete(`${from.x},${from.y}`); // immunisée à son propre Souffle : la créature ne s'aveugle pas (même si elle est dans le disque)
  return [...seen.values()];
}

/** Le sommet (m) d'une arête : sa hauteur dessinée, bornée au premier plancher d'une autre couche au-dessus de son pied dans
 *  l'une des deux cases qu'elle sépare. */
function sommetDeLArete(scene: Scene, seg: WallSeg, { pied, hauteurM }: ReturnType<typeof etendueDeLArete>, cat: Catalogue): number {
  let sommet = pied + hauteurM;
  for (const { x, y } of casesDeFace(seg, 'les-deux')) {
    if (!caseDansGrille(scene.dimensions, x, y)) continue;
    for (const { z } of scene.layers) {
      if (z === (seg.z ?? 0) || !plancherPresent(scene, x, y, z, cat)) continue;
      const h = heightAt(scene, x, y, z);
      if (h > pied && h < sommet) sommet = h;
    }
  }
  return sommet;
}

/** Le premier pont (m) au-dessus de la coque (`estDeLaCoque`) de la colonne (x, y), `-Infinity` sans coque. */
function premierPontSurLaCoque(scene: Scene, x: number, y: number, cat: Catalogue): number {
  let coque = false, pont = Infinity;
  for (const { z } of scene.layers) {
    if (!plancherPresent(scene, x, y, z, cat)) continue;
    if (estDeLaCoque(tileAt(scene, x, y, z, cat), cat)) coque = true;
    else pont = Math.min(pont, heightAt(scene, x, y, z));
  }
  return coque && pont < Infinity ? pont : -Infinity;
}

function compilerLOpacite(scene: Scene, cat: Catalogue): Occ {
  const walls = new Set<string>();
  const aretes: Occ['aretes'] = new Map();
  for (const seg of scene.walls ?? []) {
    if ((seg.side !== 'N' && seg.side !== 'E') || !areteOcculte(scene, seg, cat)) continue;
    const cle = `${seg.x},${seg.y},${seg.side}`;
    const etendue = etendueDeLArete(scene, seg, cat);
    aretes.set(cle, [...aretes.get(cle) ?? [], [etendue.pied, sommetDeLArete(scene, seg, etendue, cat), seg.z ?? 0]]);
    walls.add(`${cle},${seg.z ?? 0}`);
  }
  const masses = grilleDesMasses(scene, cat);
  const plusBasse = Math.min(...scene.layers.map((l) => l.z));
  const sols = new Float64Array(masses.w * masses.h), pleins = new Float64Array(masses.w * masses.h);
  for (let i = 0; i < sols.length; i++) {
    const x = i % masses.w, y = Math.floor(i / masses.w);
    sols[i] = plancherPresent(scene, x, y, plusBasse, cat) ? heightAt(scene, x, y, plusBasse) : -Infinity;
    pleins[i] = Math.max(sols[i], premierPontSurLaCoque(scene, x, y, cat));
  }
  return { ...masses, walls, aretes, planchers: grilleDesPlanchers(scene, cat), sols, pleins };
}

const opaciteRetenue = memoByRefDeps<Scene, Occ>();

export function buildOpaque(scene: Scene, cat: Catalogue = catalogueDuProcessus()): Occ {
  return opaciteRetenue(scene, [cat], () => compilerLOpacite(scene, cat));
}

/** La case (x, y), hors de la grille, porte-t-elle une masse opaque ? */
const masseHorsGrille = (scene: Scene, x: number, y: number, cat: Catalogue): boolean =>
  !caseDansGrille(scene.dimensions, x, y) && (terrainOpaque(terrainHorsGrille(cat), cat)
    || decorsEnCase(scene, x, y, cat).some((decor) => !!entreeDe('props', decor.decor?.id, cat)?.opaque));

/**
 * Arêtes de la case CIBLE dont le côté REGARDE l'attaquant, au tir comme au corps à corps — une en
 * approche cardinale, deux en diagonale. GRANDEUR MAISON (`AA 76 l.15`), au même titre que le seuil
 * d'angle mort plus bas et `STEP_MAX_M` (`relief.ts`) : l'arête de SA PROPRE case du côté d'où vient
 * le coup, locale à la cible, indépendante du trajet du rayon. Les arêtes DIAGONALES (`\`,`/`) n'en
 * sont jamais : `edgeOf` ne connaît que le cardinal, comme `wallBetween`.
 */
function aretesAbritantes(from: Pt, to: Pt): { x: number; y: number; side: 'N' | 'E' }[] {
  const out: { x: number; y: number; side: 'N' | 'E' }[] = [];
  if (from.x !== to.x) {
    const e = edgeOf(to.x, to.y, from.x < to.x ? to.x - 1 : to.x + 1, to.y);
    if (e) out.push(e);
  }
  if (from.y !== to.y) {
    const e = edgeOf(to.x, to.y, to.x, from.y < to.y ? to.y - 1 : to.y + 1);
    if (e) out.push(e);
  }
  return out;
}

/**
 * Couvert que les STRUCTURES d'arête abritant la cible offrent à celle-ci : leur `couvertPenalty`
 * (`AA 76 l.19-42`, barème `couvertDepuisDifficulte`). Une arête sans `structure`, ou dont la Structure
 * n'a pas de `couvertPenalty` (`AA 76 l.33`, `AA 76 l.41`, `ADE II 29 l.173-179`), n'en donne aucun ;
 * une arête ABATTUE non plus (`AA 77 l.35`).
 *
 * MÊME ÉTAGE SEULEMENT (`AA 76 l.15`) : `structures.json` ne porte aucun champ du défenseur perché ; d'un
 * étage à l'autre, les arêtes arrêtent le trajet à leur hauteur (`regardSurLaGrille`).
 *
 * FENÊTRE : `croisee` dit ce que vaut une croisée ouverte (`croiseeOuverte`), du couvert de son mur
 * (`none` sans Structure). Au tir, un cran de moins (`cranDeCouvertEnMoins`, `AA 77 l.30`, arbitrage
 * #1712 du 2026-09-08) ; en mêlée, la règle `combat-croisee-melee-difficulte` (`LDB 14 l.86`, arbitrage
 * #4105 du 2026-11-13).
 *
 * CORPS : les arêtes abritantes de chaque paire de cases en regard (`pairesEnRegard`), le plus protecteur
 * l'emporte, comme entre les deux arêtes d'une diagonale ; arbitrage #4105 du 2026-11-13.
 */
export function couvertDArete(scene: Scene, de: Corps, vers: Corps, croisee: (mur: CoverClass) => CoverClass, cat: Catalogue = catalogueDuProcessus()): CoverClass {
  return couvertDesAretes(scene, de, vers, (seg, mur) => (croiseeOuverte(scene, seg) ? croisee(mur) : mur), cat);
}

/** Le couvert de la Structure de l'arête `seg`, moins les crans que ses Critiques lui ont pris (`cransDeCouvertPerdus`) ; `none` sans
 *  Structure. AA 76 l.15 ; AA 77 l.30 ; AA 77 l.34 */
function couvertDeLaStructure(scene: Scene, seg: WallSeg, cat: Catalogue): CoverClass {
  const pen = entreeDe('structures', seg.structure, cat)?.couvertPenalty;
  let couvert: CoverClass = pen ? couvertDepuisDifficulte(pen) : 'none';
  for (let n = cransDeCouvertPerdus(scene, seg); n > 0; n--) couvert = cranDeCouvertEnMoins(couvert);
  return couvert;
}

/** La Structure de l'arête `seg`, qui donne encore un couvert, abrite-t-elle `vers` de `de` (`aretesAbritantes`, même étage) ? AA 76 l.15 */
export const structureAbrite = (scene: Scene, seg: WallSeg, de: Corps, vers: Corps, cat: Catalogue): boolean =>
  (de.pos.z ?? 0) === (vers.pos.z ?? 0) && (seg.z ?? 0) === (vers.pos.z ?? 0) && couvertDeLaStructure(scene, seg, cat) !== 'none'
  && pairesEnRegard(de, vers, cat).some(([a, b]) => aretesAbritantes(a, b).some((e) => e.x === seg.x && e.y === seg.y && e.side === seg.side));

/** `vers` se tient-il derrière des volets ouverts (`aDesVolets`) par où l'atteint un tir de `de` (`aretesAbritantes`) ? MDG 56 l.168 */
export const derriereDesVolets = (scene: Scene, de: Corps, vers: Corps, cat: Catalogue): boolean =>
  pairesEnRegard(de, vers, cat).some(([a, b]) => aretesAbritantes(a, b).some((e) =>
    aretesA(scene, e.x, e.y, e.side, vers.pos.z ?? 0).some((seg) => aDesVolets(seg) && croiseeOuverte(scene, seg))));

/** Le plus protecteur des couverts `valeur` des arêtes debout qui abritent `vers` de `de` (`aretesAbritantes` de chaque
 *  paire en regard, même étage) ; `mur` est le couvert de la Structure de l'arête. */
function couvertDesAretes(scene: Scene, de: Corps, vers: Corps, valeur: (seg: WallSeg, mur: CoverClass) => CoverClass, cat: Catalogue): CoverClass {
  const z = vers.pos.z ?? 0;
  if ((de.pos.z ?? 0) !== z) return 'none';
  let cover: CoverClass = 'none';
  for (const [a, b] of pairesEnRegard(de, vers, cat)) for (const e of aretesAbritantes(a, b)) for (const seg of aretesA(scene, e.x, e.y, e.side, z)) {
    if (structureIsDown(scene, seg)) continue;
    cover = worst(cover, valeur(seg, couvertDeLaStructure(scene, seg, cat)));
  }
  return cover;
}

/** Couvert de la cible d'un coup de corps à corps : celui des arêtes qui l'abritent (`couvertDArete`), et celui de
 *  toute croisée ouverte par laquelle passe le coup, du côté de l'attaquant compris, au cran de la règle
 *  `combat-croisee-melee-difficulte` (arbitrages #4105 du 2026-11-13 et #4291 du 2026-11-15). Au déplacement libre, celui
 *  du regard d'un corps à l'autre. `sansStructure` : la cible ne se sert d'aucune Structure, et seule compte la croisée, que
 *  le coup traverse. AA 76 l.15 */
export function couvertDuCoup(scene: Scene, attaquant: Corps, cible: Corps, sansStructure: boolean, cat: Catalogue = catalogueDuProcessus()): CoverClass {
  if (scene.deplacement === 'libre') return lineOfSightCover(scene, attaquant.pos, pointDeVueDe(cible, cible.pos), [], SANS_VOILE, cat, sansStructure).cover;
  const croisee = () => couvertDepuisDifficulte(regle('combat-croisee-melee-difficulte', cat));
  return worst(
    couvertDesAretes(scene, attaquant, cible, (seg, mur) => (croiseeOuverte(scene, seg) ? croisee() : sansStructure ? 'none' : mur), cat),
    couvertDesAretes(scene, cible, attaquant, (seg) => (croiseeOuverte(scene, seg) ? croisee() : 'none'), cat),
  );
}

/** Couvert de la cible d'un tir : celui du `trajet` (`lineOfSightCover` vers la case visée) et celui des
 *  arêtes qui l'abritent entre les deux corps (`couvertDArete`, croisée à un cran de moins). Au déplacement libre, le
 *  regard du `trajet` a tout compté. `AA 76 l.15`. */
export function couvertDuTir(scene: Scene, trajet: CoverClass, tireur: Corps, cible: Corps, cat: Catalogue = catalogueDuProcessus()): CoverClass {
  if (scene.deplacement === 'libre') return trajet;
  return worst(trajet, couvertDArete(scene, tireur, cible, cranDeCouvertEnMoins, cat));
}

/** Ce qui voile la vue d'un lieu : ses fumées, et la portée (m) au-delà de laquelle le temps ne laisse rien voir
 *  (`MeteoDuLieu.visibiliteM`), sans portée quand il ne la réduit pas. */
export interface VoileDeVue { fumee: readonly PartDeZone[]; porteeM?: number }
export const SANS_VOILE: VoileDeVue = Object.freeze({ fumee: [] });


/** Un bout de Ligne de Vue : un point du plan, ou le corps qui s'y tient, sa Taille, son empreinte et son altitude jointes. LDB 85 l.437 */
export type PointVu = PiedPose & Pick<Combatant, 'size' | 'footprint' | 'altitude'>;

/** Le point de vue du corps `c` posé en `pos`. */
export type PointDeVue = PointVu & { size: SizeCategory };

/** Le point de vue de `c` posé en `pos`, sous sa Taille et son empreinte, à son altitude. */
export const pointDeVueDe = <P extends PiedPose>(c: Pick<Combatant, 'size' | 'footprint' | 'altitude'>, pos: P): P & PointDeVue =>
  ({ ...pos, size: effectiveSize(c.size), footprint: c.footprint, altitude: c.altitude });

/** La distance au sol, dans l'unité du plan, des corps que tiennent deux points (`distanceAuSol`). LDB 15 l.12 */
export const distanceDeVue = (scene: Scene | null, a: PointVu, b: PointVu, cat: Catalogue): number =>
  distanceAuSol(scene, { ...a, pos: a }, { ...b, pos: b }, cat);

/** Le rayon (m) du corps que tient `p` au déplacement libre ; aucun d'un point sans corps. */
const rayonDuPoint = (scene: Scene, p: PointVu, cat: Catalogue): number | undefined =>
  (p.size === undefined && p.footprint === undefined ? undefined : rayonDuCorps(p, sceneMetresPerTile(scene), cat));

/** La portée du voile à l'`echelle` du plan, infinie sans : la case au contact se voit toujours. EDOC 052 l.31, l.35 ;
 *  Lustria 83 l.48, l.56 */
export const porteeDuVoile = ({ porteeM }: VoileDeVue, echelle: Echelle): number => (porteeM === undefined ? Infinity : casesDansLaPortee(porteeM, echelle));

/** Les corps de `combattants` qui couvrent qui se tient derrière eux (`lineOfSightCover`). LDB 14 l.75 */
export const corpsInterposes = (combattants: readonly Combatant[]): PointVu[] =>
  combattants.flatMap((c) => c.pos ? [pointDeVueDe(c, c.pos)] : []);

/**
 * Couvert + Ligne de Vue du tireur `from` vers la cible `to`. `interposes` = cases occupées par
 * d'autres combattants (couvert imparfait, extrapolation `14` l.75). `voile` = portée de la vue et cases enfumées
 * (Souffle (Fumée)) qui BLOQUENT entièrement la vue (RAW « bloquant les Lignes de vue ») —
 * y compris si le tireur ou la cible est DANS la fumée. `blocked:true` = pas de tir (la Ligne de Vue
 * est requise pour tirer, `13` l.112). Le couvert des arêtes qui abritent la cible se mesure entre CORPS
 * (`couvertDuTir`), jamais ici.
 *
 * Un corps ne couvre qu'à l'altitude des deux bouts ; une fumée, entre deux altitudes, n'arrête la vue que si le bout qui est à la
 * sienne s'y tient (maison, #7421). LDB 85 l.437
 *
 * Sur une grille, l'œil de la case du tireur (`oeilDeLaCase`) vise les trois hauteurs de la case de la cible
 * (`hauteursVisees`) : toutes arrêtées (`regardSurLaGrille`), pas de tir ; assez de couvertes (`aCouvert`), couverture
 * totale. LDB 14 l.86
 *
 * Au déplacement libre, le regard de l'œil du tireur à la silhouette de la cible (`Espace.regard`).
 *
 * `sansStructure` : le couvert d'une cible qui ne se sert d'aucune Structure ; murs et planchers arrêtent le tir sans la couvrir.
 * AA 76 l.15
 */
export function lineOfSightCover(
  scene: Scene,
  from: PointVu,
  to: PointVu,
  interposes: readonly PointVu[],
  voile: VoileDeVue = SANS_VOILE,
  cat: Catalogue = catalogueDuProcessus(),
  sansStructure = false,
): VueDUnPoint {
  if (voile.porteeM !== undefined && distanceDeVue(scene, from, to, cat) > porteeDuVoile(voile, echelleDe(scene))) return { blocked: true, cover: 'totale' };
  const bouts = [from, to], a = (p: Pick<PointVu, 'altitude'>, q: Pick<PointVu, 'altitude'>) => (p.altitude ?? 0) === (q.altitude ?? 0);
  const occupants = interposes.filter((c) => bouts.every((p) => a(p, c)));
  const opaques = voile.fumee.length ? partsOpaquesA(voile.fumee, distanceDeVue(scene, from, to, cat) * sceneMetresPerTile(scene)) : voile.fumee;
  const fumee = opaques.filter((s) => bouts.every((p) => a(p, s)) || bouts.some((p) => a(p, s) && casesCouvrent([s], { pos: p }, scene, cat)));
  if (scene.deplacement === 'libre') {
    return espaceDeLaScene(scene, cat).regard({ ...from, h: coteDuPied(scene, from, cat) + oeilDeLaCase(scene, from, cat) }, { ...to, rayonM: rayonDuPoint(scene, to, cat), cotes: hauteursVisees(scene, to, cat) }, {
      corps: occupants.map((p) => ({ p, rayonM: rayonDuPoint(scene, p, cat) ?? RAYON_DE_L_OEIL_M })), voiles: voilesDe(scene, fumee, cat), sansStructure,
    });
  }
  // Fumée : bloque la vue sur tout le segment, extrémités INCLUSES (être DANS la fumée aveugle aussi).
  // Z-AWARE (#805). Les tiles de zone portent leur étage depuis `smokeZone` (`s.z`) ; une tile
  // héritée sans `z` (appelant tiers) retombe sur le SOL (`0`) — une fumée au sol n'aveugle QUE le sol.
  if (fumee.length) {
    const shotZ = from.z ?? 0;
    const smoky = (p: Pt) => fumee.some((s) => s.x === p.x && s.y === p.y && (s.z ?? 0) === shotZ);
    if (smoky(from) || smoky(to) || tilesBetween(from, to).some(smoky)) return { blocked: true, cover: 'totale' };
  }
  // Angle mort VERTICAL (dead ground) : le parapet masque la vue trop plongeante sur ce qui est COLLÉ
  // au pied du perchoir — symétrique (la cible en contrebas ne voit pas non plus le tireur en hauteur).
  // Seuil de géométrie de la grille, comme `STEP_MAX_M` (`relief.ts`, #151) : bloqué
  // quand l'écart de hauteur (m, `hauteurDe`) dépasse la distance horizontale parcourue (m) — angle de
  // dépression > 45°. Au-delà de ce seuil, la vue par-dessus le parapet redevient dégagée (tests cross-z).
  const shooterH = hauteurDe(scene, from);
  if ((from.z ?? 0) !== (to.z ?? 0)) {
    const dzM = Math.abs(shooterH - hauteurDe(scene, to));
    const horizM = chebyshev(from, to) * sceneMetresPerTile(scene);
    if (dzM > horizM) return { blocked: true, cover: 'totale' };
  }
  const { arrete, couvertes, horsStructure } = regardSurLaGrille(scene, cat, buildOpaque(scene, cat), from, to, shooterH + oeilDeLaCase(scene, from, cat), hauteursVisees(scene, to, cat));
  if (arrete) return { blocked: true, cover: 'totale' };

  let cover: CoverClass = aCouvert((sansStructure ? horsStructure : couvertes) * LARGEURS_VISEES.length, cat) ? 'totale' : 'none';
  for (const t of tilesBetween(from, to)) {
    if (masseHorsGrille(scene, t.x, t.y, cat)) return { blocked: chebyshev(t, to) > 1, cover: 'totale' };
    const terr = tileAt(scene, t.x, t.y, 0, cat);
    if (TERRAIN_COVER[terr]) cover = worst(cover, TERRAIN_COVER[terr]);
    for (const decor of decorsEnCase(scene, t.x, t.y, cat)) {
      const dcov = decorCover(decor.decor?.id, cat);
      if (dcov) cover = worst(cover, dcov);
    }
    if (occupants.some((o) => o.x === t.x && o.y === t.y)) cover = worst(cover, 'imparfaite');
  }
  return { blocked: false, cover };
}

/** Le ciel (m) que laisse la case `p` : son plancher du dessus (`plafondDe`), ou, dans un bâtiment ou une scène d'intérieur, le toit
 *  à un étage de son sol. */
function cielDe(scene: Scene, p: Pt, cat: Catalogue): number {
  const { x, y } = { x: Math.round(p.x), y: Math.round(p.y) };
  const abrite = normalizeAmbiance(scene.ambiance) === 'interieur'
    || !!scene.architecture?.some((corps) => corps.storeys.some((etage) => etage.z === (p.z ?? 0) && etage.parts.some(({ foot }) => x >= foot.x && x < foot.x + foot.w && y >= foot.y && y < foot.y + foot.h)));
  return Math.min(plafondDe(scene, { x, y, z: p.z }, cat), abrite ? hauteurDe(scene, p) + METRES_PER_LEVEL : Infinity);
}

/** Un corps volant de `de` à `vers`, à `monteeM` mètres de haut au plus, ne traverse-t-il rien de solide : son trajet passe au plus haut
 *  que `cielDe` lui laisse aux deux bouts. VDM 51 l.248 */
export function trajetDegage(scene: Scene, de: PiedPose, vers: PiedPose, monteeM: number, cat: Catalogue): boolean {
  const h = Math.min(hauteurDe(scene, de) + monteeM, cielDe(scene, de, cat) - PIEDS_VISES_M, cielDe(scene, vers, cat) - PIEDS_VISES_M);
  return scene.deplacement === 'libre' ? !espaceDeLaScene(scene, cat).regard({ ...de, h }, { ...vers, cotes: [h, h, h] }).blocked
    : !regardSurLaGrille(scene, cat, buildOpaque(scene, cat), de, vers, h, [h], true).arrete;
}

/** Un corps va-t-il sous terre de `de` à `vers` sans mur debout ni bloc plein d'un des `terrains` sur son trajet droit ?
 *  LDB 48 l.721 */
export function trajetSousTerre(scene: Scene, de: Pt, vers: Pt, terrains: readonly string[], cat: Catalogue): boolean {
  if (scene.deplacement === 'libre') return !espaceDeLaScene(scene, cat).separe(de, vers);
  const z = de.z ?? 0;
  return !tilesBetween(de, vers).some((p) => masseHorsGrille(scene, p.x, p.y, cat) && terrains.includes(tileAt(scene, p.x, p.y, 0, cat)))
    && !wallOnSight(scene, de, vers, z, (ax, ay, bx, by) => wallBetween(scene, ax, ay, bx, by, z), cat);
}

/** Ligne de Vue DÉGAGÉE de `from` vers `to` (voile compris) ? Wrapper bas-niveau UNIQUE du
 *  `!lineOfSightCover(...).blocked` — la directionnalité EST le couple `from→to` (le couvert d'adjacence
 *  rend `blocked` non symétrique). Toutes les itérations de LdV (visibilité, `tileSeenByFoe`)
 *  s'y branchent au lieu de recopier le `!...blocked`. */
export const losClear = (scene: Scene, from: PointVu, to: PointVu, voile: VoileDeVue = SANS_VOILE, cat: Catalogue = catalogueDuProcessus()): boolean =>
  !lineOfSightCover(scene, from, to, [], voile, cat).blocked;

/** `c` est-il à couvert total du point `p` : aucune Ligne de Vue de `p` vers lui, voile exclu ? VDM 63 l.31 */
export const aCouvertDuPoint = (scene: Scene, c: Combatant, p: PointVu, cat: Catalogue): boolean =>
  !!c.pos && !losClear(scene, p, pointDeVueDe(c, c.pos), undefined, cat);

/** Une cible posée (`pos`), telle que `pointVise` la lit. */
export type CibleVisee = Pick<Combatant, 'pos' | 'bodyShape' | 'structureEdge' | 'surSesPonts' | 'size' | 'footprint' | 'altitude'>;

/** La case de plancher la plus haute (`plancherPresent`, `heightAt`) de la colonne (x, y), `undefined` sans plancher. */
function plancherLePlusHaut(scene: Scene, x: number, y: number, cat: Catalogue): NonNullable<Combatant['pos']> | undefined {
  let haut: NonNullable<Combatant['pos']> | undefined;
  for (const { z } of scene.layers) {
    if (!plancherPresent(scene, x, y, z, cat)) continue;
    const h = heightAt(scene, x, y, z);
    if (!haut || h > (haut.h ?? 0)) haut = { x, y, z, h };
  }
  return haut;
}

/** Le point (case et hauteur) que vise depuis `depuis` sur `cible` toute Ligne de Vue de combat, toute distance de tir, et
 *  chaque site qui vise une cible. Une cible dont la `pos` n'est qu'une ancre de la scène (`ancreDeLaScene`) se vise par la
 *  géométrie de la scène : la face exposée d'une structure (`structureAimCell`) ; pour un navire sur ses ponts, la case du
 *  pont le plus haut de son empreinte (`footprintTiles`) la plus proche de `depuis` que `voit` dégage, sinon la plus
 *  proche. Toute autre cible : sa `pos` et son corps, à son altitude (`pointDeVueDe`). #4106 */
export function pointVise(scene: Scene, depuis: PointDeVue, cible: CibleVisee, voit: LosMemo['clear'], cat: Catalogue = catalogueDuProcessus()): NonNullable<Combatant['pos']> & PointVu {
  if (!ancreDeLaScene(cible)) return pointDeVueDe(cible, cible.pos!);
  if (isStructure(cible)) return structureAimCell(depuis, cible);
  const pont = footprintTiles(cible.pos!, footprintN(cible, cat))
    .flatMap((c) => plancherLePlusHaut(scene, c.x, c.y, cat) ?? [])
    .sort((a, b) => chebyshev(a, depuis) - chebyshev(b, depuis));
  return pont.find((c) => voit(depuis, c)) ?? pont[0] ?? cible.pos!;
}

/**
 * Distance de COMBAT, dans l'unité du plan, entre deux corps, combattants ou objets posés : `ecartDesCorps` au déplacement libre, sinon Chebyshev d'empreinte et séparation verticale
 * (`verticalTiles` sur la hauteur du point que chacun vise de l'autre, `pointVise`, à l'échelle `sceneMetresPerTile` de
 * `scene`) ; `Infinity` si l'un n'est pas posé. Mesure de la PORTÉE. LDB 15 l.12.
 */
export function distanceDeCombat(scene: Scene | null, a: CibleVisee, b: CibleVisee, cat: Catalogue = catalogueDuProcessus()): number {
  if (!a.pos || !b.pos) return Infinity;
  if (scene?.deplacement === 'libre') return ecartDesCorps(scene, { ...a, pos: a.pos }, { ...b, pos: b.pos }, cat);
  const horizontal = footprintChebyshev(a.pos, footprintN(a, cat), b.pos, footprintN(b, cat));
  const hauteurVisee = (de: CibleVisee, cible: CibleVisee) =>
    (scene ? pointVise(scene, pointDeVueDe(de, de.pos!), cible, (depuis, vers) => losClear(scene, depuis, vers, undefined, cat), cat) : cible.pos!).h ?? 0;
  const vertical = verticalTiles(hauteurVisee(b, a), hauteurVisee(a, b), sceneMetresPerTile(scene));
  return Math.max(horizontal, vertical);
}

/** La Ligne de Vue de `depuis` vers `cible` est-elle dégagée au point qu'il en vise (`pointVise`) ? */
export const cibleDegagee = (scene: Scene, depuis: PointDeVue, cible: CibleVisee, voit: LosMemo['clear'], cat: Catalogue = catalogueDuProcessus()): boolean =>
  voit(depuis, pointVise(scene, depuis, cible, voit, cat));

/** La case `pos` est-elle DANS la Ligne de Vue d'au moins un `foe` (direction adversaire→case) ?
 *  Primitive géométrique du Brisé (LDB 16 l.52, « hors de vue de l'ennemi » = aucun adversaire ne te voit).
 *  `foes` = la liste d'adversaires PERTINENTS (l'appelant filtre camp/vivacité) ; on ignore les sans-position. `voileDe` :
 *  le voile de la vue de chacun. */
export function tileSeenByFoe(scene: Scene, foes: Combatant[], pos: PointDeVue, voileDe: (foe: Combatant) => VoileDeVue | undefined = () => undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return foes.some((e) => e.pos && losClear(scene, pointDeVueDe(e, e.pos), pos, voileDe(e), cat));
}

/**
 * MÉMO de Ligne de Vue d'UNE décision (patron `sceneMemo` mais à durée de vie EXPLICITE, pas par
 * identité de donnée). Un tour d'IA pose la MÊME question `from → to` des dizaines de milliers de
 * fois : `positionValue` interroge chaque héros depuis chaque case atteignable, et `aiApproachPlan`
 * REJOUE l'énumération entière à deux budgets de mouvement supérieurs (Charge puis Course). Le mémo
 * rend la case déjà évaluée sans re-tracer le rayon.
 *
 * La scène, le voile et le catalogue sont capturés à la création. Les occupants sont toujours absents.
 * Le mémo ne vaut que pour ces entrées : c'est ce qui
 * borne sa validité, pas une convention d'appel. Sa DURÉE de vie est la décision : les positions, les
 * `scene.flags` (porte ouverte, structure abattue) et le relief n'y bougent pas. Il ne vit JAMAIS au
 * niveau du module : aucune fuite entre deux tours, aucune dépendance à l'ordre des tests.
 */
export interface LosMemo {
  /** `lineOfSightCover(scène, from, to, [], voile, cat, sansStructure)` mémoïsé. */
  cover(from: PointVu, to: PointVu, sansStructure?: boolean): VueDUnPoint;
  /** `losClear(scène, from, to, voile)` mémoïsé (même entrée de mémo que `cover`). */
  clear(from: PointVu, to: PointVu): boolean;
}

export function makeLosMemo(scene: Scene, voile: VoileDeVue = SANS_VOILE, cat: Catalogue = catalogueDuProcessus()): LosMemo {
  const cache = new Map<string, VueDUnPoint>();
  const cover = (from: PointVu, to: PointVu, sansStructure = false): VueDUnPoint => {
    const k = `${from.x},${from.y},${from.z ?? 0},${from.size ?? ''},${from.footprint ?? ''},${from.altitude ?? 0}|${to.x},${to.y},${to.z ?? 0},${to.size ?? ''},${to.footprint ?? ''},${to.altitude ?? 0}${sansStructure ? '|nu' : ''}`;
    let v = cache.get(k);
    if (v === undefined) { v = lineOfSightCover(scene, from, to, [], voile, cat, sansStructure); cache.set(k, v); }
    return v;
  };
  return { cover, clear: (from, to) => !cover(from, to).blocked };
}
