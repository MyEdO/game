import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { Scene, WallSeg, wallIsOpen, edgeOf, heightAt, surfaceDAtterrissage, escaladeDuPas, metresDEscalade } from './monde/scene';
import { gradeBetween } from './monde/relief';
import { aretesA } from './monde/wallIndex';
import type { Pt } from './monde/path';
import type { ChuteVolontaire } from './pendings';
import { rule } from '../engine/policy';
import { climbMovementCost } from '../engine/movement';
import { echelleDe, sceneMetresPerTile, type Echelle } from '../geometry/grid';
import { distanceEntre } from '../engine/grid';
import { espaceDeLaScene } from './monde/espaceDeLaScene';
import { rayonDuCorps } from './monde/footprint';

/**
 * FRANCHISSEMENT d'une arête par un GESTE — planificateur UNIQUE de la chute VOLONTAIRE « à dessein »
 * (LDB 15 l.82) et de l'arête franchissable, croisée ou Structure (`WallSeg.crossable`, #700 ; EDO 01 l.229 ;
 * MSRC 12 l.111), dont la hauteur de suspension (`WallSeg.suspendu`, EDO 01 l.231). Répond :
 * « où atterrit-on, et de quelle hauteur tombe-t-on, quand on quitte volontairement une surface ? »
 * L'atterrissage vient de `surfaceDAtterrissage` (toutes couches) ; `gradeBetween` tranche : `cliff`
 * descendant → `fall` ; pas `flat`/`ramp` à travers une arête franchissable → `enjamber`
 * (LDB 15 l.55, `WallSeg.allege`). Une arête sans allège ne se franchit pas (#700 issuecomment-5984719806).
 * Le pathfinding ne traverse jamais une arête franchissable (arbitrage #1712, 2026-09-08) : seul ce geste la franchit.
 *
 * Le Test de chute se résout par la spec `chute` de `rollFlowSpecs`. LDB 15 l.82
 */
export type RefusFranchissement =
  | 'non-adjacente' // pas une case cardinale voisine
  | 'aucune-surface' // rien de marchable à atteindre en (to.x, to.y)
  | 'muree' // l'arête barre le pas et n'est pas franchissable
  | 'marche'; // pas ordinaire sans arête franchissable : la marche, pas un geste

/** `fall` : `suspendu` = hauteur de chute de qui SE SUSPEND d'abord (EDO 01 l.231), présente
 *  seulement sous `metres` ; `allege` = le saut passe par une arête franchissable, d'allège `allege` m. */
export type PlanFranchissement =
  | { kind: 'none'; raison: RefusFranchissement }
  | { kind: 'fall'; metres: number; to: Pt; suspendu?: number; allege?: number }
  | { kind: 'enjamber'; to: Pt; allege: number };

/** Ce dont le corps qui quitte sa place tire son rayon (`rayonDuCorps`). LDB 15 l.12 */
export type CorpsQuiTombe = Parameters<typeof rayonDuCorps>[0];

/** Défaut d'AUTEUR de la hauteur de suspension (`WallSeg.suspendu`) sur un pas : jamais offerte, lue
 *  par `planDefects`. `trop-haute` = pas sous la hauteur réelle du saut ; `plain-pied` = croisée qu'on
 *  enjambe. */
export type DefautDeSuspension = 'trop-haute' | 'plain-pied';

type Analyse = { plan: PlanFranchissement; defaut?: DefautDeSuspension };

const refus = (raison: RefusFranchissement): Analyse => ({ plan: { kind: 'none', raison } });

/** Arête franchissable, croisée ou Structure, son allège authorée (`LDB 15 l.55` ; MSRC 12 l.111 ; #700
 *  issuecomment-5984719806). */
const estFranchissable = (w: WallSeg): w is WallSeg & { allege: number } => (!!w.window || !!w.structure) && !!w.crossable && w.allege !== undefined;

/** Le plan d'un corps qui quitte sa place vers un point à une unité au plus, au déplacement libre : l'espace de la scène
 *  n'offre que la chute (`MarcheDansLEspace.tomber`) de ce `corps`, au centimètre. */
function analyserEnLibre(scene: Scene, from: Pt, to: Pt, cat: Catalogue, corps: CorpsQuiTombe): Analyse {
  const mpt = sceneMetresPerTile(scene), d = distanceEntre(echelleDe(scene), from, to);
  if (!d || d > 1 + 1e-6) return refus('non-adjacente');
  const chute = espaceDeLaScene(scene, cat).pour(rayonDuCorps(corps, mpt, cat)).tomber(from, to);
  return typeof chute === 'string' ? refus(chute) : { plan: { kind: 'fall', metres: Math.round(chute.metres * 100) / 100, to: chute.p } };
}

function analyser(scene: Scene, from: Pt, to: Pt, cat: Catalogue, corps: CorpsQuiTombe = {}): Analyse {
  if (scene.deplacement === 'libre') return analyserEnLibre(scene, from, to, cat, corps);
  const e = edgeOf(from.x, from.y, to.x, to.y);
  if (!e) return refus('non-adjacente');
  const hDepart = heightAt(scene, from.x, from.y, from.z ?? 0);
  const atterrissage = surfaceDAtterrissage(scene, to.x, to.y, hDepart, 'pas-ou-chute', undefined, cat);
  if (atterrissage.kind === 'aucune-surface') return refus('aucune-surface');
  // L'arête se lit à la couche la PLUS HAUTE du pas (patron `path.ts::neighborsOf`).
  const zHaut = Math.max(from.z ?? 0, atterrissage.to.z ?? 0);
  // Du HAUT d'une escalade (son arrivée plus basse que le départ), le segment grimpable ne barre pas le saut, sauf
  // franchissable (son allège se compte) ; du bas, il reste un mur. LDB 15 l.82 ; CRB 032 l.41-43
  const escalade = escaladeDuPas(scene, from, to, cat);
  const segDescendu = escalade && heightAt(scene, escalade.arrivee.x, escalade.arrivee.y, escalade.arrivee.z ?? 0) < hDepart ? escalade.seg : undefined;
  const barrent = aretesA(scene, e.x, e.y, e.side, zHaut).filter((w) => !wallIsOpen(scene, w) && (w !== segDescendu || estFranchissable(w)));
  const franchissables = barrent.length > 0 && barrent.every(estFranchissable) ? barrent : null;
  if (barrent.length > 0 && !franchissables) return refus('muree');
  // UNE arête, UN segment (#1624) : l'arête franchie est la première.
  const franchie = franchissables?.[0];
  const suspendu = franchie?.suspendu;
  if (gradeBetween(hDepart, atterrissage.hauteur) === 'cliff') {
    const metres = hDepart - atterrissage.hauteur;
    const plan = { kind: 'fall' as const, metres, to: atterrissage.to, ...(franchie ? { allege: franchie.allege } : {}) };
    if (suspendu === undefined) return { plan };
    return suspendu < metres ? { plan: { ...plan, suspendu } } : { plan, defaut: 'trop-haute' };
  }
  if (!franchie) return refus('marche');
  return { plan: { kind: 'enjamber', to: atterrissage.to, allege: franchie.allege }, ...(suspendu !== undefined ? { defaut: 'plain-pied' as const } : {}) };
}

/** `from` = case du mobile (couche comprise), `to` = case cardinale adjacente visée — sa couche
 *  d'arrivée est celle d'ATTERRISSAGE, recalculée ici. Au déplacement libre, `to` est un point à une unité au plus, et la place se juge au `corps`, un homme par défaut. PUR. */
export function planFranchissement(scene: Scene, from: Pt, to: Pt, cat: Catalogue = catalogueDuProcessus(), corps?: CorpsQuiTombe): PlanFranchissement {
  return analyser(scene, from, to, cat, corps).plan;
}

/** Le défaut d'auteur de la hauteur de suspension sur ce pas, s'il y en a un. PUR. */
export function defautDeSuspension(scene: Scene, from: Pt, to: Pt, cat: Catalogue = catalogueDuProcessus()): DefautDeSuspension | undefined {
  return analyser(scene, from, to, cat).defaut;
}

/** Mouvement (cases) que coûte l'allège `allege` (m) de l'arête franchie, à l'échelle `echelleDeMarche` du mobile
 *  (`mount.ts`). LDB 15 l.55 ; CRB 032 l.13
 *  Lu par l'enjambée (`mouvementDeLEnjambee`), l'escalade (`mouvementDEscalade`) et la chute (`mouvementDeLaChute`). */
export function mouvementDeLAllege(allege: number, echelle: Echelle): number {
  return climbMovementCost(allege, echelle);
}

/** Mouvement (cases) que coûte l'enjambée d'une arête franchissable d'allège `allege` (m) : le pas et l'allège
 *  (`mouvementDeLAllege`). LDB 15 l.55 */
export function mouvementDeLEnjambee(allege: number, echelle: Echelle): number {
  return 1 + mouvementDeLAllege(allege, echelle);
}

/** Mouvement (cases) que coûte l'escalade de `from` à `to` à un mobile sans Trait de grimpe : ses mètres
 *  (`metresDEscalade`), et l'allège du segment franchissable que l'escalade passe sur leur arête, de la couche de l'une à
 *  celle de l'autre. LDB 15 l.55 */
export function mouvementDEscalade(scene: Scene, from: Pt, to: Pt, echelle: Echelle): number {
  const e = edgeOf(from.x, from.y, to.x, to.y);
  const [zBas, zHaut] = [Math.min(from.z ?? 0, to.z ?? 0), Math.max(from.z ?? 0, to.z ?? 0)];
  const alleges = e ? scene.layers.filter(({ z }) => z >= zBas && z <= zHaut).flatMap(({ z }) => aretesA(scene, e.x, e.y, e.side, z)).filter(estFranchissable).map((w) => w.allege) : [];
  const allege = alleges.length ? mouvementDeLAllege(Math.max(...alleges), echelle) : 0;
  return climbMovementCost(metresDEscalade(scene, from, to), echelle) + allege;
}

/** Mouvement (cases) que coûte à un tombant, en combat, le geste de chute : le pas, l’allège de l’arête
 *  franchie (`WallSeg.allege`, LDB 15 l.55), la hauteur descendue s'il se suspend (maison
 *  `fenetre-suspension`, LDB 15 l.55, LDB 15 l.57, EDO 01 l.231). */
export function mouvementDeLaChute(
  p: { metres: number; suspendu?: number; allege?: number },
  suspendre: boolean,
  echelle: Echelle,
): number {
  const allege = p.allege !== undefined ? mouvementDeLAllege(p.allege, echelle) : 0;
  const descente = suspendre && p.suspendu !== undefined && rule('fenetre-suspension') === 'descente-facile'
    ? climbMovementCost(p.metres - p.suspendu, echelle)
    : 0;
  return 1 + allege + descente;
}

/** Hauteur de chute RETENUE pour CE tombant (LDB 15 l.82 ; EDO 01 l.231) — la SEULE lecture de la hauteur d'une
 *  chute volontaire, lue par son règlement (`gesteDArete.reglerLaChute`) et par l'enjeu de sa bande. */
export function metresRetenus(p: Pick<ChuteVolontaire, 'metres' | 'suspendu'>, tombant: ChuteVolontaire['tombants'][number]): number {
  if (!tombant.suspendre) return p.metres;
  if (p.suspendu === undefined) throw new Error(`metresRetenus : ${tombant.id} se suspend sans hauteur de suspension offerte`);
  return p.suspendu;
}
