/**
 * Zones persistantes de bataille (Jalon 2.6 L11) : une zone = des cases + une durée (`Duration`) + des effets optionnels :
 *  - `blocksLoS`   : bloque la Ligne de Vue (LDB 85) ;
 *  - `onCross`     : Flow joué sur qui passe dans la zone en se déplaçant, ou n'y fait qu'entrer ou qu'en sortir
 *                    (`franchit`) (LDB 47) ;
 *  - `perRound`    : Flow joué sur quiconque est DANS la zone au franchissement de Round (VDM 63 l.29) ;
 *  - `barriere`    : ce qui en arrête le bord.
 * Tous ne prennent que ceux qu'admet `qui`. La durée s'éprouve à chaque frontière de Round (`decayZones`). La
 * TÉLÉPORTATION ne « traverse » pas (apparition — exempte d'onCross).
 */
import type { VortexDeclare } from '../../engine/spellRange';
import { DIR8_DELTA, type Dir8 } from '../../geometry/dir8';
import type { LancerDuSort } from '../pendings/coup';
import type { SouffleAuPoint } from '../pendings/cloture';
import { combatConditionCtx } from '../combat/flowEval';
import { debordDuCorps, footprintChebyshev, footprintN, occupiesTile, rayonDuCorps, type Corps } from './footprint';
import type { Pt } from './path';
import { type Echelle, echelleDe, estContinue, sceneMetresPerTile } from '../../geometry/grid';
import { carreDeLEcart, cordeDuDisque, cordesDuContour } from '../../geometry/contour';
import { bande, cotesDe, entrePoints } from './batiment/plan';
import { inBattleId } from './combatants';
import { coteDuPied, memeNiveau, type PiedPose } from './espaceDeLaScene';
import { METRES_PER_LEVEL } from './relief';
import type { Cordes, Voile } from './regard';
import { spellSLFor, zoneTalentSpellDRMod } from '../../engine/testDeMagie';
import { type FormeDeZdE } from '../../engine/magic';
import { chebyshev, distanceEntre, porteeEnCases } from '../../engine/grid';
import { isStructure, structureCombatant, structureFaceCells } from '../../engine/structures';
import { altitudeDe } from '../../engine/trauma';
import { garanti } from '../../lib/garanti';
import { memoParIdentiteEtDeps } from '../../lib/memoParIdentite';
import { campOf, type Camp } from '../../engine/relations';
import type {
  AireDEffet,
  Combatant,
  Difficulty,
  EffectSource,
  HitLocation,
  ItemInstance,
} from '../../engine/types';
import { ctxDeLaDuree, type OpsCtx } from '../../engine/ops/contexte';
import type { FormuleSansTirage } from '../../engine/ops/formules';
import type { GameOp, OpPassive } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { RaisonSansObjet } from '../../engine/ops/sansObjet';
import type { FormuleParDR } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { quantiteParDR, valeurSansTirage, type DrsDuCtx } from '../../engine/formule';
import { EMPTY_FLOW, flowHasTest, type Condition, type Flow, type FlowTest } from '../../engine/flowCore';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { tickRound, type Duration } from '../../engine/duration';
import {
  isDescriptiveZone,
  structureAt,
  type Scene,
  type ZoneArea,
  type SceneEffectZone,
  type Trigger,
} from './scene';
import { poserLesSols, type SceneDeLaPartie, type SolPose } from './sceneDeLaPartie';
import { memeJsonCanonique } from '../../lib/jsonCanonique.mjs';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { immuniseAuSort } from '../../engine/traits/dispatch';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { VapeursPercees } from '../../engine/perception';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { EntreeDuJournal } from '../../engine/journal';
import { sourceDuLot } from '../../engine/faits';
import { tempsSuspendu } from '../../engine/suspension';
import { TIME_COST } from '../../engine/timeCost';
import { idDEtiquetteDeSort } from '../../lib/entityId';
import { poserLesBlessures } from '../../engine/characteristics';

/** Une part de zone : une case, ou la forme exacte qu'une échelle continue donne à la zone, ancrée au centre de son disque
 *  ou au départ de sa ligne, qui va `vers` un point ; une fumée y joint l'`altitude` de sa pose (`losBlockingTiles`), une brume
 *  `vueMaxM` : la vue la perce jusqu'à cette distance (m). */
export type PartDeZone = PoseDeZone['centre'] & { forme?: Exclude<FormeDeZdE, { kind: 'mur' }>; vers?: Pt; vueMaxM?: number };

/** La pose d'une ZdE : sa visée, à l'altitude du corps qui la tient (LDB 85 l.437), et, quand sa forme est chiffrée, ses
 *  cases (`casesDeLaZdE`). */
export type PoseDeZone = { centre: PiedPose & Pick<AireDEffet, 'altitude'>; cases?: PartDeZone[]; forme?: FormeDeZdE };
/** Une pose aux cases chiffrées. */
export type PoseCouverte = PoseDeZone & { cases: PartDeZone[] };

/** Ce que ses cases font du sol : son terrain, son élévation. VDM 27 l.11, l.78 */
export interface SolDeZone { terrain?: { id: string }; hauteurM?: number; /** VDM 45 l.167 ; Lustria 53 l.148 */ sur?: readonly { id: string }[] }

export interface BattleZone {
  /** id STABLE de la zone authoree (`SceneEffectZone.id`), propage par `sceneZonesToBattle` — identite
   *  de la zone la ou `label` est de l'AFFICHAGE (#598). Absent = zone creee au RUNTIME (op `zone`
   *  d'un sort), sauf un vortex, un impact differe, une barriere a Test et une zone qui inscrit qui elle prend, que leurs etapes designent : les consommateurs retombent sur la position dans `battle.zones`, jamais sur le libelle. */
  id?: string;
  label: string;
  tiles: PartDeZone[];
  /** L'altitude de sa pose, en pieds ; absente : au sol. LDB 85 l.437 */
  altitude?: number;
  /** Le gabarit que ses cases prennent où qu'on la pose, d'une zone posée au combat. LDB 47 l.28 */
  forme?: FormeDeZdE;
  /** Le piège qu'elle est : sa sorte, qui l'a posé et pour quel camp, ce qu'il faut pour le voir, les camps qui le connaissent et s'en gardent (`piegeConnuDe`), et l'objet qu'il tient.
   *  CRB 027 l.100-180 */
  piege?: { sorte: string; poseur: string; camp: Camp; reperage: Difficulty; connus: Camp[]; objet?: ItemInstance };
  /** Ce qu'elle dure, comme un effet actif : permanente si elle est authorée dans la scène. LDB 47 l.15 */
  duration: Duration;
  blocksLoS?: boolean;
  /** Une vapeur, qu'un regard peut percer (`vapeursPercees`) ; magique si un Sort l'a posée. MDG 29 l.130 ; DPG 34 l.183 */
  vapeur?: boolean;
  /** Le temps qu'elle change à la ronde (`cielAlentour`, `noyau/meteoDuLieu.ts`). HEPG 46 l.135 */
  cielAlentour?: Extract<GameOp, { op: 'zone' }>['cielAlentour'];
  /** `onCross` : Flow joué sur qui passe dans la zone, ou n'en franchit le bord que dans le sens `franchit` ; `perRound` : Flow
   *  joué sur chaque occupant à chaque fin de Round (cf. `op:'zone'`). LDB 48 l.284, l.745 ; VDM 63 l.29 */
  onCross?: Flow;
  franchit?: OpDeZone['franchit'];
  /** Ses portes valent celle qui les renforce (`portesDesZones`). HEPG 45 l.217 */
  portes?: OpDeZone['portes'];
  /** L'allure au-delà de laquelle `onCross` prend (`franchieAuDela`). VDM 39 l.88-99 */
  franchitAuDelaDe?: OpDeZone['franchitAuDelaDe'];
  perRound?: Flow;
  /** Le Round de combat avant lequel `perRound` ne joue pas. LRCC 23 l.347 */
  parRoundDes?: number;
  /** Flow joué une fois par Round au nom du lanceur, autour de la zone ; Flow joué par Round sur chaque combattant qui la voit.
   *  EDOC 103 l.60-64 */
  duLanceur?: Flow;
  quiLaVoit?: Flow;
  /** Joué au franchissement du Round sur qui se tient à `entendueAM` mètres au plus de son milieu. CRB 070 l.365 */
  quiLEntend?: Flow;
  entendueAM?: number;
  /** Ce que son bord arrête : qui veut entrer, et qui veut sortir sous `deuxSens` (`casesBarrees`) ; sous `test`, le Test
   *  franchit (`barriereFranchie`). LDB 48 l.385-391, l.556 */
  barriere?: OpDeZone['barriere'];
  /** Les seuls que la zone concerne, `target` l'occupant et `caster` le poseur : barrière, traversée, Round, passifs.
   *  LDB 48 l.385-391 ; EDOC 103 l.64 */
  qui?: Condition;
  /** Aucun gain de Corruption pour les occupants tant que la zone est active (Protection de Phâ). */
  noCorruption?: boolean;
  /** La lumière qu'elle jette de `centre`, son rayon résolu à la pose, ou ses cases noires (`entreesDeLaVue`). LDB 47 l.148-160 ;
   *  VDM 51 l.127-136 */
  lumiere?: { centre: Pt; radiusM: number; tone?: string } | 'tenebres';
  /** Ce que la zone projette sur ceux qu'elle couvre (`aurasDuCombat`). VDM 11 l.86 */
  passive?: OpPassive[];
  /** Sa hauteur (m) : qui se tient au moins aussi haut la survole (`survole`). VDM 27 l.108 ; VDM 63 l.277 */
  hauteurM?: number;
  /** La Structure qu'elle vaut, et les Blessures qui lui restent hors combat (`structuresDesZones`). VDM 27 l.112 ; VDM 39 l.94 */
  structure?: { id: string; blessures?: number };
  abri?: OpDeZone['abri'];
  chasse?: OpDeZone['chasse'];
  /** Le sol qu'elle pose sous ses cases, élévation résolue (m) (`solsDesZones`). VDM 27 l.11, l.78 */
  sol?: SolDeZone;
  /** Le sol qui prend et reste sous ses cases une fois qu'elle y a tenu `apresRounds` Rounds, dont `tenus` écoulés. VDM 45 l.167 */
  solAVenir?: { sol: SolDeZone; apresRounds: number; tenus: number };
  /** Les ids de ceux qui ont raté son Test d'entrée et ne l'ont pas quittée, et ce qu'elle projette sur eux seuls. LDB 49 l.31 */
  pris?: string[];
  passiveDesPris?: OpPassive[];
  /** La plus grande distance (m) où la vue porte à travers elle. Lustria 35 l.127-135 */
  vueMaxM?: number;
  /** Le combattant que la zone ne touche pas : le souffleur dans la fumée de son Souffle. LDB 85 l.331 ; CRB 115 l.50 */
  indemne?: string;
  /** Référent des formules de l'effet (« votre BFM » = le lanceur) — résolu à l'application. */
  casterId?: string;
  /** DR obtenu au Test d'Incantation qui a posé la zone, que `perRound` et `onCross` lisent réduit pour chaque visé (`spellSLFor`) ;
   *  absent d'une zone de scène. VDM 63 l.29 ; LDB 48 l.284 ; LDB 85 l.302 */
  drDIncantation?: DrsDuCtx['drDIncantation'];
  /** DR que son lancer a alloués à l'option du Sort, que lisent ses Flows. EDOC 103 l.62 ; VDM 51 l.136 */
  drDOption?: DrsDuCtx['drDOption'];
  /** Localisation du Test d'Incantation inversé qui a posé la zone, la même pour chaque visé. LDB 46 l.104 ; LDB 48 l.284 */
  location?: HitLocation;
  /** ENTITÉ qui a POSÉ la zone (ids stables, `EffectSource`) — le sort/trait dont elle est l'œuvre.
   *  Le Test de traversée (`crossTest`) en DÉRIVE son enjeu et son renvoi Codex (#1262 V2 L6d) :
   *  sans elle, la fenêtre demanderait un jet sans dire ce qui barre le passage. */
  source?: EffectSource;
  /** Le Domaine où son lanceur a lancé le sort qui la pose (`domaineDuLancement`), figé à la pose : elle survit à son
   *  lanceur. LDB 47 l.307 */
  domain?: { id: string };
  /** Le rendu qui la montre tant qu'elle dure (#3834) : celui de la zone de scène, de la fumée d'un Souffle ; une
   *  zone de sort prend celui de son sort (`source`). Aucun des deux : elle ne se voit pas. */
  rendu?: { id: string };
  /** Le sens où son eau emporte qui s'y tient (`push`, `direction: 'courant'`). ADE II 29 l.210 */
  courant?: Dir8;
  /** Ce qui déplace la zone et ce qu'elle fait à ce qu'elle balaie. VDM 10 l.70-97 */
  vortex?: VortexDeZone;
  /** Le Projectile magique qui tombe quand la zone s'épuise : elle demeure jusqu'à lui. LDB 48 l.147-149 ; CRB 071 l.237-239 */
  impact?: ImpactEnAttente;
  /** L'engin qui attend à terre que sa mèche brûle, et qui éclate quand la zone s'épuise. AA 64 l.15 ; LRCC 21 l.121 */
  engin?: { centre: Pt; souffle: Omit<SouffleAuPoint, 'meche'> };
  /** Le tourbillon qu'elle fait de la mer, le temps que son M vaut 0, et les navires qu'il retient en son centre, chacun à ses DR
   *  d'Évasion (`combat/tourbillon.ts`). MDG 67 l.55-78 ; MDG 50 l.9-13 */
  tourbillon?: { id: string; centre: Pt };
  /** Le feu du décor qu'elle tient allumé le temps qu'elle dure (`crochetDuFeu`) ; sans lancer à sa trace, aucune dissipation ne la
   *  lève. VDM 63 l.178-182 */
  feuTenu?: { id: string };
  apaise?: Duration;
  retenus?: Record<string, number>;
  /** Qui surgit à la case de la zone quand elle s'épuise. LDB 48 l.721 ; CRB 071 l.319 */
  arrivee?: Teleportation;
  /** La porte que la zone ouvre : on y entre pour ressortir au `centre` de la zone `sortie`. `dedans` : qui s'y tient sans y être entré. TOS 28 l.31 */
  porte?: { centre: Pt; sortie: string; dedans: readonly string[] };
}

/** La téléportation du combattant `id` par l'op `op`, que nomme `label`. LDB 47 l.513 ; LDB 48 l.677, l.721 ; CRB 071 l.319, l.563 */
export interface Teleportation {
  id: string;
  op: Extract<GameOp, { op: 'teleport' }>;
  label: string;
  source?: EffectSource;
  /** La case dont se comptent les arrivées, quand ce n'est pas celle du téléporté (`depuisLeLanceur`). TT 11 l.418 */
  origine?: Pt;
}

/** Un Sort à impact différé, en donnée : le point visé, la forme de sa Zone et son lancer figé. LDB 48 l.147 ; CRB 071 l.237-239 */
export interface ImpactEnAttente {
  centre: Pt;
  forme: FormeDeZdE;
  lancer: LancerDuSort;
}

/** Un vortex posé : son centre et son rayon dans l'unité du plan, le Round de son dernier déplacement, le mouvement que son op déclare et le
 *  lancer qui touche ce qu'il balaie ; `touches` : ceux que son dernier déplacement a touchés, absent tant qu'il n'en a fait
 *  aucun, et `touchesAuCoeur` ceux que son cœur a touchés ; `ephemere` : il disparaît après un déplacement ; `libreAu` : le Round où son
 *  lanceur n'en a plus la conduite (`dirige.pendantRounds`). VDM 10 l.70-97 ; VDM 63 l.291 ; LRCC 23 l.171 */
export interface VortexDeZone {
  centre: Pt;
  rayon: number;
  deplaceAu: number;
  mouvement: VortexDeclare;
  lancer: LancerDuSort;
  touches?: string[];
  touchesAuCoeur?: string[];
  ephemere?: true;
  libreAu?: number;
}

/** Le point à `n` unités de `depart` vers `cap`, à son étage : des pas sur une grille, la distance réelle à une échelle continue. */
export const aPasVers = (depart: Pt, cap: Dir8, n: number, echelle: Echelle): Pt => {
  const { gx, gy } = DIR8_DELTA[cap];
  const pas = estContinue(echelle) ? n / Math.hypot(gx, gy) : n;
  return { ...ancreDePart(depart), x: depart.x + pas * gx, y: depart.y + pas * gy };
};

/** Le centre d'un vortex de `rayon` au contact du corps `lanceur`, vers `cap`, sans le couvrir. VDM 10 l.78 */
export function centreAuContact(scene: Scene | null, lanceur: Corps, rayon: number, cap: Dir8, cat: Catalogue): Pt {
  const echelle = echelleDe(scene);
  if (estContinue(echelle)) return aPasVers(lanceur.pos, cap, rayon + porteeEnCases(rayonDuCorps(lanceur, sceneMetresPerTile(scene), cat), echelle), echelle);
  const cote = footprintN(lanceur, cat);
  let n = rayon + 1;
  while (footprintChebyshev(aPasVers(lanceur.pos, cap, n, echelle), 1, lanceur.pos, cote) <= rayon) n++;
  return aPasVers(lanceur.pos, cap, n, echelle);
}

/** Les centres d'un vortex parti de `centre` qui avance de `distance` vers `cap`, départ et arrivée compris. */
export const trajetDuVortex = (centre: Pt, cap: Dir8 | null, distance: number, echelle: Echelle): Pt[] =>
  Array.from({ length: (cap ? Math.ceil(distance) : 0) + 1 }, (_, n) => (cap ? aPasVers(centre, cap, Math.min(n, distance), echelle) : { ...centre }));

/** Ceux de `presents` qu'un disque de `rayon` touche le long de `trajet`, une fois chacun, dans l'ordre où il les atteint ;
 *  à une échelle continue, la bande qui mène d'un point du trajet au suivant comprise. VDM 10 l.79 */
export function balayes<C extends CorpsDeZone>(scene: Scene | null, presents: readonly C[], trajet: readonly Pt[], rayon: number, cat: Catalogue): C[] {
  const echelle = echelleDe(scene);
  const pas = trajet.map((p, n): PartDeZone[] => {
    const avant = trajet[n - 1];
    return [...discTiles(p, rayon, p.z, echelle), ...(avant && estContinue(echelle)
      ? [{ ...ancreDePart(avant), forme: { kind: 'ligne' as const, longueur: Math.hypot(p.x - avant.x, p.y - avant.y), largeur: 2 * rayon }, vers: p }] : [])];
  });
  const rang = (c: C): number => pas.findIndex((parts) => casesCouvrent(parts, c, scene, cat));
  return presents.map((c) => ({ c, n: rang(c) })).filter(({ n }) => n >= 0).sort((a, b) => a.n - b.n).map(({ c }) => c);
}

/** Ceux de `presents` que touche le cœur d'un vortex le long de `trajet` : les balayés, et les structures dont il longe ou
 *  franchit l'arête. VDM 57 l.64 */
export function auCoeur(scene: Scene | null, presents: readonly Combatant[], trajet: readonly Pt[], rayon: number, cat: Catalogue): Combatant[] {
  const [structures, autres] = [presents.filter(isStructure), presents.filter((c) => !isStructure(c))];
  return [...balayes(scene, autres, trajet, rayon, cat), ...structures.filter((s) =>
    trajet.some((p) => (p.z ?? 0) === (s.structureEdge?.z ?? 0) && structureFaceCells(s).some((f) => chebyshev(p, f) <= rayon)))];
}

type OpDeZone = Extract<GameOp, { op: 'zone' }>;

/** `cond` tient-elle sur `c`, `caster` le poseur de la zone ? */
const tientSur = (cond: Condition | undefined, c: Combatant, caster: Combatant | undefined, cat: Catalogue): boolean =>
  !cond || evalCondition(cond, combatConditionCtx(c, { caster, catalogue: cat }), cat);

/** La zone `z`, posée par `caster`, concerne-t-elle `c` (`qui`) ? Tout le monde sans `qui`, hors son `indemne`. SEUL lecteur de la barrière, de
 *  la traversée, du Round et des passifs. LDB 48 l.385-391 ; EDOC 103 l.64 */
export const zoneTargets = (z: Pick<BattleZone, 'qui' | 'indemne'>, c: Combatant, caster: Combatant | undefined, cat: Catalogue): boolean => z.indemne !== c.id && tientSur(z.qui, c, caster, cat);

/** Le poseur de la zone `z` parmi `combatants`. */
export const poseurDeLaZone = (z: Pick<BattleZone, 'casterId'>, combatants: readonly Combatant[]): Combatant | undefined =>
  z.casterId === undefined ? undefined : combatants.find((c) => c.id === z.casterId);

/** Pourquoi la zone est sans effet sur `c` : posée par un Sort auquel il est immunisé (`immuniseAuSort`) ; `null` sinon.
 *  SEUL prédicat de la traversée, du Test de traversée et du Round. VDM 80 l.16, l.53 ; ZI 35 l.27 ; RM 06 l.119-121 */
export const zoneSansEffetSur = (z: BattleZone, c: Combatant, cat: Catalogue = catalogueDuProcessus()): Extract<RaisonSansObjet, { motif: 'immuniteAuxSorts' }> | null =>
  z.source?.kind === 'sort' && immuniseAuSort(c, { famille: entreeDe('spells', z.source.id, cat)?.famille, domaine: z.domain?.id }, cat)
    ? { motif: 'immuniteAuxSorts', sort: z.source.id } : null;

/** Ce dont l'appartenance d'un corps à une zone se lit : son ancre, son empreinte ou son rayon, et son altitude. */
export type CorpsDeZone = Pick<Combatant, 'pos' | 'size' | 'footprint' | 'altitude'>;

/** `tiles` couvrent-elles le corps `c`, à son étage : une case au moins de son empreinte, ou, à une échelle continue, une
 *  forme à son débord près (`debordDuCorps`), au même niveau de `scene` (`memeNiveau`) ? SEULE appartenance d'un corps à des
 *  cases. LDB 47 l.28 ; VDM 10 l.79 */
export function casesCouvrent(tiles: readonly PartDeZone[], c: CorpsDeZone, scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus()): boolean {
  const { pos } = c;
  if (!pos) return false;
  const cote = footprintN(c, cat), debord = debordDuCorps(scene, c, cat);
  return tiles.some((t) => t.forme
    ? dansLaForme(t, pos, debord) && memeNiveau(scene, t, pos, cat)
    : (t.z ?? 0) === (pos.z ?? 0) && occupiesTile(pos, cote, t.x, t.y));
}

/** `tiles` contiennent-elles le point `p`, à son étage : sa case, ou une forme au même niveau de `scene` ? */
export const casesContiennent = (tiles: readonly PartDeZone[], p: PiedPose, scene: Scene | null, cat: Catalogue): boolean =>
  tiles.some((t) => (t.forme ? dansLaForme(t, p) && memeNiveau(scene, t, p, cat) : (t.z ?? 0) === (p.z ?? 0) && t.x === p.x && t.y === p.y));

/** La zone couvre-t-elle le corps `c` (`casesCouvrent`), à son altitude ? LDB 85 l.437 */
export const zoneCovers = (z: Pick<BattleZone, 'tiles' | 'altitude'>, c: CorpsDeZone, scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus()): boolean =>
  (z.altitude ?? 0) === (c.altitude ?? 0) && casesCouvrent(z.tiles, c, scene, cat);

/** Le corps `c`, qui parcourt `path`, passe-t-il dans la zone `z`, à son altitude : à l'un de ses points, ou par un trajet
 *  entre deux d'entre eux qui en coupe une forme, à son débord près ? LDB 48 l.284 ; LDB 85 l.437 */
export function zoneTraversee(z: Pick<BattleZone, 'tiles' | 'altitude'>, c: CorpsDeZone, path: readonly PiedPose[], scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus()): boolean {
  if ((z.altitude ?? 0) !== (c.altitude ?? 0)) return false;
  const debord = debordDuCorps(scene, c, cat);
  return path.some((pos) => zoneCovers(z, { ...c, pos }, scene, cat)) || path.slice(1).some((b, i) => z.tiles.some((t) =>
    t.forme && coupeLaPart(t, path[i], b, debord) && [path[i], b].some((p) => memeNiveau(scene, t, p, cat))));
}

/** Où s'ancre une part de forme exacte posée en `p`, à l'étage `z`. */
export const ancreDePart = (p: PiedPose, z = p.z): PiedPose => ({ x: p.x, y: p.y, ...(z ? { z } : {}), ...(p.h !== undefined && { h: p.h }) });

/** Le contour de la forme de la part `t`, un disque en `CAPS_D_UN_DISQUE` sommets ; aucun sans forme. */
export function contourDeLaPart(t: PartDeZone): Pt[] {
  if (t.forme?.kind === 'disque') {
    const { rayon } = t.forme;
    return Array.from({ length: CAPS_D_UN_DISQUE }, (_, i) => ({ x: t.x + rayon * Math.cos(2 * Math.PI * i / CAPS_D_UN_DISQUE), y: t.y + rayon * Math.sin(2 * Math.PI * i / CAPS_D_UN_DISQUE) }));
  }
  const l = t.vers ? Math.hypot(t.vers.x - t.x, t.vers.y - t.y) : 0;
  return t.forme?.kind === 'ligne' && l ? bande(t, entrePoints(t, t.vers!, t.forme.longueur / l), t.forme.largeur / 2) : [];
}
const CAPS_D_UN_DISQUE = 64;

/** Les points de la part `t` à une unité l'un de l'autre, depuis son ancre et le long de sa ligne ; elle-même sans forme. */
export function semisDeLaPart(t: PartDeZone): PiedPose[] {
  if (!t.forme) return [t];
  const l = t.vers ? Math.hypot(t.vers.x - t.x, t.vers.y - t.y) : 0;
  const u = t.vers && l ? { x: (t.vers.x - t.x) / l, y: (t.vers.y - t.y) / l } : { x: 1, y: 0 };
  const n = Math.floor(t.forme.kind === 'disque' ? t.forme.rayon : Math.max(t.forme.longueur, t.forme.largeur));
  const pas = Array.from({ length: 2 * n + 1 }, (_, i) => i - n);
  return pas.flatMap((i) => pas.map((j) => ({ ...ancreDePart(t), x: t.x + u.x * i - u.y * j, y: t.y + u.y * i + u.x * j })))
    .filter((p) => dansLaForme(t, p));
}

/** Où un segment du plan passe dans la part `t`. */
function cordesDeLaPart(t: PartDeZone): Cordes {
  if (t.forme?.kind === 'disque') { const { rayon } = t.forme; return (a, b) => cordeDuDisque(t, rayon, a, b); }
  const contour = contourDeLaPart(t);
  return (a, b) => (contour.length ? cordesDuContour(contour, a, b) : []);
}

/** Le trajet `a`–`b` passe-t-il dans la part `t`, ou à `marge` d'elle ? */
function coupeLaPart(t: PartDeZone, a: Pt, b: Pt, marge: number): boolean {
  if (t.forme?.kind === 'disque') return cordeDuDisque(t, t.forme.rayon + marge, a, b).length > 0;
  return cordesDeLaPart(t)(a, b).length > 0
    || (marge > 0 && cotesDe(contourDeLaPart(t)).some((cote) => carreDeLEcart({ a, b }, cote) <= marge ** 2));
}

/** De quoi voir la part `t` d'un œil qui n'y est pas : son milieu, et des points à `marge` hors de son bord. */
export function abordsDeLaPart(t: PartDeZone, marge: number): PiedPose[] {
  const { forme, vers } = t, ici = ancreDePart(t);
  if (forme?.kind === 'disque') return [ici, ...Array.from({ length: 8 }, (_, i) => {
    const r = forme.rayon + marge, a = i * Math.PI / 4;
    return { ...ici, x: t.x + r * Math.cos(a), y: t.y + r * Math.sin(a) };
  })];
  const l = vers ? Math.hypot(vers.x - t.x, vers.y - t.y) : 0;
  if (!forme || !vers || !l) return [ici];
  const u = { x: (vers.x - t.x) / l, y: (vers.y - t.y) / l }, r = forme.largeur / 2 + marge;
  return [0, 0.5, 1].flatMap((k) => [0, -r, r].map((e) => ({ ...ici, x: t.x + u.x * forme.longueur * k - u.y * e, y: t.y + u.y * forme.longueur * k + u.x * e })));
}

/** Les parts d'une fumée telles que le regard les rencontre (`Espace.regard`), sur la hauteur d'un étage. LDB 85 l.331 */
export const voilesDe = (scene: Scene, parts: readonly PartDeZone[], cat: Catalogue): Voile[] => parts.map((t) => {
  const bas = coteDuPied(scene, t, cat);
  return { cordes: cordesDeLaPart(t), bas, haut: bas + METRES_PER_LEVEL };
});

/** Le regard qui perce les vapeurs `percees` voit-il au travers de la zone `z` ? MDG 29 l.130 ; DPG 34 l.183 */
const percee = (z: BattleZone, percees: VapeursPercees | null): boolean =>
  !!z.vapeur && (percees === 'toutes' || (percees === 'naturelles' && z.source?.kind !== 'sort'));

/** Ce qui bloque la Ligne de Vue d'un regard qui perce les vapeurs `percees` : les cases des zones opaques, et celles d'une brume
 *  à sa distance (`vueMaxM`), chacune à l'altitude de sa zone. LDB 85 l.437 */
export const losBlockingTiles = (zones: readonly BattleZone[] | undefined, percees: VapeursPercees | null): PartDeZone[] =>
  (zones ?? []).filter((z) => (z.blocksLoS || z.vueMaxM !== undefined) && !percee(z, percees)).flatMap(({ tiles, altitude, blocksLoS, vueMaxM }) => {
    const propre = { ...(altitude ? { altitude } : {}), ...(blocksLoS ? {} : { vueMaxM }) };
    return Object.keys(propre).length ? tiles.map((t) => ({ ...t, ...propre })) : tiles;
  });

/** Celles des `parts` qui arrêtent un regard long de `metres`. Lustria 35 l.127-135 */
export const partsOpaquesA = (parts: readonly PartDeZone[], metres: number): readonly PartDeZone[] =>
  parts.some((p) => p.vueMaxM !== undefined) ? parts.filter((p) => p.vueMaxM === undefined || metres > p.vueMaxM) : parts;

/** Disque de Chebyshev de `radiusTiles` cases (`porteeEnCases` d'un rayon en mètres). `z` propagé
 *  sur chaque case (défaut absent/0, byte-identique sans lui) — un disque posé à l'étage `z` ne
 *  couvre pas les cases de même (x,y) au rez (`zoneCovers` compare `t.z ?? 0`) ; ses cases hors de la carte `dims` ne sont pas
 *  énumérées. À une échelle continue, le disque. */
export function discTiles(center: PiedPose, radiusTiles: number, z?: number, echelle?: Echelle, dims?: MapDims): PartDeZone[] {
  if (estContinue(echelle)) return [{ ...ancreDePart(center, z), forme: { kind: 'disque', rayon: radiusTiles } }];
  const [x0, x1] = bornes(center.x, radiusTiles, dims?.w), [y0, y1] = bornes(center.y, radiusTiles, dims?.h);
  const out: Pt[] = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) out.push(z ? { x, y, z } : { x, y });
  return out;
}

/** Les coordonnées à `rayon` cases au plus de `centre`, sur une carte de `cote` cases quand elle est connue. */
const bornes = (centre: number, rayon: number, cote?: number): [number, number] =>
  (cote === undefined ? [centre - rayon, centre + rayon] : [Math.max(0, centre - rayon), Math.min(cote - 1, centre + rayon)]);

/** Marge des comparaisons flottantes de `dansLaLigne` et de `dansLaForme`. */
const EPSILON = 1e-9;

/** Où tombe `c` sur l'axe d'`origine` vers `visee` : son avancée et son écart ; `null` sans axe. */
function surLAxe(c: Pt, origine: Pt, visee: Pt): { projection: number; distanceALAxe: number } | null {
  const vx = visee.x - origine.x, vy = visee.y - origine.y, norme = Math.hypot(vx, vy);
  const dx = c.x - origine.x, dy = c.y - origine.y;
  return norme ? { projection: (dx * vx + dy * vy) / norme, distanceALAxe: Math.abs(dx * vy - dy * vx) / norme } : null;
}

/** Le point `p` est-il dans la forme de `t`, bords compris, ou à `marge` d'elle ? La ligne commence devant son origine, et ne
 *  prend pas qui s'y tient. */
function dansLaForme(t: PartDeZone, p: Pt, marge = 0): boolean {
  if (t.forme?.kind === 'disque') return Math.hypot(p.x - t.x, p.y - t.y) <= t.forme.rayon + marge + EPSILON;
  const { forme } = t, axe = t.vers && surLAxe(p, t, t.vers);
  if (!axe || !forme || Math.max(Math.abs(axe.projection), axe.distanceALAxe) <= EPSILON) return false;
  return axe.projection + marge > EPSILON
    && Math.hypot(Math.max(0, -axe.projection, axe.projection - forme.longueur), Math.max(0, axe.distanceALAxe - forme.largeur / 2)) <= marge + EPSILON;
}

/** La case `c` est-elle dans la ligne `ligne` partie d'`origine` vers `visee` ? Le centre de la case est à au plus une
 *  demi-largeur plus une demi-case de l'axe, devant l'origine, et à au plus `longueur` cases de Chebyshev d'elle : la
 *  bande n'a aucun trou et toute visée à portée est dans la ligne. LRCC 23 l.191, l.379 */
export function dansLaLigne(c: Pt, origine: Pt, visee: Pt, ligne: Extract<FormeDeZdE, { kind: 'ligne' }>): boolean {
  const axe = surLAxe(c, origine, visee);
  return !!axe && axe.distanceALAxe <= (ligne.largeur - 1) / 2 + 0.5 + EPSILON && axe.projection > EPSILON && chebyshev(origine, c) <= ligne.longueur;
}

/** Cases de la ZdE `forme` : le disque centré sur `visee`, le mur en travers d'elle, ou la ligne partie d'`origine` vers `visee`. `z` propagé sur
 *  chaque case, comme `discTiles`, celles de la carte de `scene` seules. À une échelle continue, et pour un disque hors de toute carte, la forme même. */
export function casesDeLaZdE(forme: FormeDeZdE, origine: PiedPose, visee: PiedPose, z?: number, scene?: Pick<Scene, 'dimensions' | 'metresPerTile' | 'deplacement'> | null): PartDeZone[] {
  const echelle = echelleDe(scene), dims = scene?.dimensions;
  if (forme.kind === 'disque') return dims ? discTiles(visee, forme.rayon, z, echelle, dims) : [{ ...ancreDePart(visee, z), forme }];
  if (forme.kind === 'mur') return clampZoneTiles(wallTiles(origine, visee, forme.longueur, z, echelle, forme), dims);
  if (estContinue(echelle)) return [{ ...ancreDePart(origine, z), forme, vers: { x: visee.x, y: visee.y } }];
  return discTiles(origine, forme.longueur, z, undefined, dims).filter((p) => dansLaLigne(p, origine, visee, forme));
}

/** Le corps `c` se tient-il au départ `origine` de la ligne `forme`, qui commence devant lui ? LDB 47 l.28 */
export const auDepartDeLaLigne = (forme: FormeDeZdE, origine: Pt, c: CorpsDeZone): boolean =>
  forme.kind === 'ligne' && c.pos?.x === origine.x && c.pos.y === origine.y;

/** Dimensions de la carte (`Scene.dimensions`) — porteuses de la BORNE des zones. */
export type MapDims = { w: number; h: number };

/** La case est-elle DANS la carte ? Prédicat in-bounds partagé (les sites `scene.ts`/`combatManeuvers.ts`
 *  l'inlinaient chacun de leur côté). Dimensions inconnues (`undefined`) → aucune borne connue : vrai. */
export const inMapBounds = (dims: MapDims | undefined, p: Pt): boolean =>
  !dims || (p.x >= 0 && p.y >= 0 && p.x < dims.w && p.y < dims.h);

/** Le point `p` ramené au bord de la carte quand il en sort. */
export const surLaCarte = <P extends Pt>(p: P, dims: MapDims | undefined): P =>
  (dims ? { ...p, x: Math.min(Math.max(p.x, 0), dims.w - 1), y: Math.min(Math.max(p.y, 0), dims.h - 1) } : p);

/** INVARIANT d'ÉCRITURE de `battle.zones[].tiles` : une zone ne stocke QUE des cases de la carte.
 *  Une géométrie de pose sans carte (`discTiles`/`wallTiles`/`smokeZone`) n'est pas bornée —
 *  un disque posé au coin déborde en coordonnées négatives, et les lecteurs (surbrillances, LdV,
 *  barrières) propagent alors des cases hors carte. Se pose au SITE D'ÉCRITURE, jamais chez les lecteurs. Une forme exacte
 *  reste entière. */
export const clampZoneTiles = (tiles: PartDeZone[], dims: MapDims | undefined): PartDeZone[] =>
  tiles.filter((t) => t.forme || inMapBounds(dims, t));

/** Cases couvertes par une aire authorée (rectangle plein ou disque de Chebyshev) — `z` propagé sur
 *  chaque case (défaut 0, cf. `SceneEffectZone.z`, #782/#799) : une zone d'étage 1 ne couvre pas les
 *  cases de même (x,y) au rez. */
export function zoneAreaTiles(area: ZoneArea, z?: number): Pt[] {
  const tiles = area.kind === 'disc'
    ? discTiles({ x: area.cx, y: area.cy }, Math.max(0, area.radius))
    : (() => {
        const out: Pt[] = [];
        for (let y = area.y; y < area.y + area.h; y++)
          for (let x = area.x; x < area.x + area.w; x++) out.push({ x, y });
        return out;
      })();
  return z ? tiles.map((t) => ({ ...t, z })) : tiles;
}

/** Les parts du rectangle `rect` de `scene` : ses cases, ou, au déplacement libre, sa forme exacte. */
export const partsDuRectangle = ({ z, ...rect }: Trigger['rect'], scene: Pick<Scene, 'metresPerTile' | 'deplacement'>): PartDeZone[] => (estContinue(echelleDe(scene))
  ? [{ ...ancreDePart({ x: rect.x - 0.5, y: rect.y + (rect.h - 1) / 2 }, z), forme: { kind: 'ligne', longueur: rect.w, largeur: rect.h }, vers: { x: rect.x + rect.w - 0.5, y: rect.y + (rect.h - 1) / 2 } }]
  : zoneAreaTiles({ kind: 'rect', ...rect }, z));

/** Cases d'une zone AUTHORÉE : son EMPRISE EXACTE (`tiles`, pièce en L découpée) si elle en porte une,
 *  sinon toute son aire (`rect`/`disc`) portée à son étage. */
export function sceneZoneTiles(zone: SceneEffectZone): Pt[] {
  return zone.tiles ?? zoneAreaTiles(zone.area, zone.z);
}

type SceneAuxZones = Pick<SceneDeLaPartie, 'zonesPosees' | 'effectZones' | 'dimensions'>;

const memoDuDocument = memoParIdentiteEtDeps<SceneEffectZone[], BattleZone[]>();

/** Les zones que pose le document de `scene` hors du combat (`sceneZonesToBattle`), les mêmes tant qu'il ne change pas. */
const zonesDuDocument = ({ effectZones, dimensions }: Pick<Scene, 'effectZones' | 'dimensions'>): BattleZone[] =>
  (effectZones?.length ? memoDuDocument(effectZones, [dimensions], () => sceneZonesToBattle(effectZones.filter((z) => !z.auCombat), dimensions)) : []);

/** Les zones en jeu à l'ouverture d'un combat dans `scene` : les siennes (`zonesEnJeu`), et celles que son document n'y pose qu'au combat. */
export const zonesALOuverture = (scene: SceneDeLaPartie): BattleZone[] =>
  [...structuredClone(zonesEnJeu({ scene })), ...sceneZonesToBattle(scene.effectZones?.filter((z) => z.auCombat), scene.dimensions)];

/** Les zones en jeu : celles du combat, sinon celles du document de la scène et celles qu'elle garde posées. SEUL lecteur des
 *  zones. #6255 */
export function zonesEnJeu(s: { battle?: { zones?: BattleZone[] } | null; scene?: SceneAuxZones | null }): BattleZone[] {
  if (s.battle?.zones) return sansLesVapeursChassees(s.battle.zones);
  if (!s.scene) return [];
  const duDocument = zonesDuDocument(s.scene), posees = s.scene.zonesPosees ?? [];
  return sansLesVapeursChassees(duDocument.length ? [...duDocument, ...posees] : posees);
}

/** `zones` sans les vapeurs que touche une zone qui les chasse ; `zones` même quand il n'en est rien. ISS 12 l.21 */
export function sansLesVapeursChassees(zones: BattleZone[]): BattleZone[] {
  const vents = zones.filter((z) => z.chasse === 'vapeurs');
  if (!vents.length) return zones;
  const touche = (a: BattleZone, b: BattleZone): boolean => b.tiles.some((t) => casesContiennent(a.tiles, t, null, catalogueDuProcessus()));
  const restent = zones.filter((z) => !z.vapeur || !vents.some((v) => touche(v, z) || touche(z, v)));
  return restent.length === zones.length ? zones : restent;
}

/** `combatants` où chaque porte de `scene` vaut la sienne, ou celle qui la renforce dans une zone aux portes renforcées, ses
 *  Blessures perdues gardées ; `combatants` même quand rien ne change. HEPG 45 l.217 */
function portesDesZones(combatants: Combatant[], zones: readonly BattleZone[], scene: Scene | null, cat: Catalogue): Combatant[] {
  const renforcees = zones.filter((z) => z.portes);
  let change = false;
  const portes = combatants.map((c) => {
    const e = c.structureEdge, posee = scene && e && entreeDe('structures', structureAt(scene, e.x, e.y, e.side, e.z)?.structure, cat);
    if (posee?.kind !== 'porte' || c.wounds.current <= 0) return c;
    const tenue = structureFaceCells(c).some((f) => renforcees.some((z) => z.tiles.some((t) => t.x === f.x && t.y === f.y && (t.z ?? 0) === (e!.z ?? 0))));
    const voulue = (tenue && entreeDe('structures', posee.renforcee?.id, cat)) || posee;
    if (voulue.id === c.creatureId) return c;
    change = true;
    const neuve = structureCombatant(voulue, c.id, cat);
    return { ...neuve, ...(c.pos ? { pos: c.pos } : {}), structureEdge: e, wounds: { ...neuve.wounds, current: Math.max(1, neuve.wounds.max - (c.wounds.max - c.wounds.current)) } };
  });
  return change ? portes : combatants;
}

/** `combatants` avec la Structure de chaque zone de `zones` qui en vaut une, sous l'id de sa zone et à son milieu, et sans celle
 *  d'une zone finie, les portes de `scene` accordées (`portesDesZones`) ; `combatants` même quand rien ne change. VDM 27 l.112 ; VDM 39 l.94 */
export function structuresDesZones(presents: Combatant[], zones: readonly BattleZone[], scene: Scene | null, cat: Catalogue): Combatant[] {
  const combatants = portesDesZones(presents, zones, scene, cat);
  const neuves = zones.flatMap((z) => {
    const pos = milieuDeLaZone(z);
    if (!z.structure || z.id === undefined || !pos || combatants.some((c) => c.id === z.id)) return [];
    const c = structureCombatant(garanti(entreeDe('structures', z.structure.id, cat), z.structure.id, 'structure de la zone'), z.id, cat);
    if (z.structure.blessures !== undefined) poserLesBlessures(c, { ...c.wounds, current: z.structure.blessures });
    c.pos = { x: pos.x, y: pos.y, ...(pos.z ? { z: pos.z } : {}) };
    return [c];
  });
  const debout = combatants.filter((c) => !c.zoneTenue || zones.some((z) => z.id === c.id));
  return neuves.length || debout.length < combatants.length ? [...debout, ...neuves.map((c) => ({ ...c, zoneTenue: true as const }))] : combatants;
}

/** `scene` aux zones posées `enJeu`, hors de celles que son document pose (`sceneZonesToBattle`) ; elle-même quand rien ne change. */
export function avecLesZonesPosees(scene: SceneDeLaPartie, enJeu: BattleZone[]): SceneDeLaPartie {
  const authorees = new Set((scene.effectZones ?? []).map((z) => z.id)), zones = enJeu.filter((z) => z.id === undefined || !authorees.has(z.id));
  if (!zones.length && !scene.zonesPosees) return scene;
  const { zonesPosees: _, ...nue } = scene;
  return zones.length ? { ...nue, zonesPosees: zones } : nue;
}

/** La durée `d` d'une zone hors combat, à l'heure `now` : ses Rounds en minutes ; `null` : elle finit avec le combat. LDB 47 l.15 */
const dureeHorsCombat = (d: Duration, now: number): Duration | null =>
  d.scale === 'rounds' ? { scale: 'clock', until: now + d.left * TIME_COST.combatRound } : d.scale === 'tours' ? null : d;

/** La zone `z` telle que la scène la garde posée à l'heure `now`, aucune pour un vortex, un impact, un engin ou une arrivée en attente, ni à une
 *  durée échue. */
export function zoneHorsCombat(z: BattleZone, now: number): BattleZone[] {
  const duration = z.vortex || z.impact || z.engin || z.arrivee ? null : dureeHorsCombat(z.duration, now);
  return !duration || zoneEpuisee({ duration }, now) ? [] : [{ ...z, duration }];
}

/** `scene` qui garde les zones du combat `battle` à sa fin. */
export function sceneApresLeCombat(scene: Scene, battle: { zones?: BattleZone[]; combatants: Combatant[] } | null, now: number): Scene {
  const zones = battle?.zones?.map((z) => {
    const structure = z.structure && z.id !== undefined ? inBattleId(battle, z.id) : undefined;
    return z.structure && structure ? { ...z, structure: { ...z.structure, blessures: structure.wounds.current } } : z;
  });
  return avecLesZonesPosees(scene, (zones ?? []).flatMap((z) => zoneHorsCombat(z, now)));
}

/** Les zones où ceux de `presents` qui y sont pris (`BattleZone.pris`) sont tous encore ; `zones` même quand aucun n'en est sorti. LDB 49 l.31 */
export function sansLesSortis(zones: BattleZone[], presents: readonly Combatant[], scene: Scene | null, cat: Catalogue): BattleZone[] {
  let change = false;
  const suivies = zones.map((z) => {
    const pris = z.pris?.filter((id) => presents.some((c) => c.id === id && zoneCovers(z, c, scene, cat)));
    if (!pris || pris.length === z.pris!.length) return z;
    change = true;
    return { ...z, pris };
  });
  return change ? suivies : zones;
}

/** Le Flow des ops `ops` d'une zone de scène, sur qui elle prend. */
const surLOccupant = (ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });

/** Le Flow d'une prise de zone de scène, à la traversée ou au Round : ses ops, à l'échec de son Test quand elle en a un. LDB 48 l.745 ;
 *  EDO 32 l.89 */
const priseDeScene = (ops: GameOp[] | undefined, test: SceneEffectZone['crossTest']): Flow | undefined => {
  const effet = ops && surLOccupant(ops);
  return test ? { kind: 'test', test, reussite: EMPTY_FLOW, echec: effet ?? EMPTY_FLOW } : effet;
};

/** La barrière d'une zone de scène, ses ops de réussite et d'échec en Flows. VDM 27 l.122-129 */
const barriereDeLaScene = ({ barriere }: SceneEffectZone): BattleZone['barriere'] => {
  if (!barriere) return undefined;
  const { reussite, echec, ...bord } = barriere;
  return { ...bord, ...(reussite ? { reussite: surLOccupant(reussite) } : {}), ...(echec ? { echec: surLOccupant(echec) } : {}) };
};

/** Convertit les zones d'effet AUTHORÉES d'une scène en `BattleZone` PERMANENTES (semées dans
 *  `battle.zones` au début du combat) — réutilise le runtime des zones de Sort (priseDeLaTraversee/
 *  prisesDuRound/losBlockingTiles).
 *  Les zones DESCRIPTIVES (`isDescriptiveZone`, nom de pièce sans champ mécanique) sont IGNORÉES —
 *  jamais peintes comme un pavé de danger en combat (#782). `dims` borne les cases à la carte (même
 *  invariant d'écriture que les zones posées au runtime — une aire authorée peut déborder du cadre). */
export function sceneZonesToBattle(zones: SceneEffectZone[] | undefined, dims?: MapDims): BattleZone[] {
  return structuredClone((zones ?? []).filter((z) => !isDescriptiveZone(z))).map((z) => ({ // #2097
    id: z.id,
    label: z.label,
    tiles: clampZoneTiles(sceneZoneTiles(z), dims),
    duration: { scale: 'permanent' as const },
    blocksLoS: z.blocksLoS,
    onCross: priseDeScene(z.onCross, z.crossTest),
    franchit: z.franchit,
    perRound: priseDeScene(z.perRound, z.roundTest),
    barriere: barriereDeLaScene(z),
    qui: z.who,
    ...(z.etat ? { source: { kind: 'etat' as const, id: z.etat.id } } : {}),
    rendu: z.rendu,
  }));
}

/** `c` se tient-il au moins aussi haut que la zone `z` ? VDM 27 l.108 ; VDM 45 l.25 ; VDM 63 l.277 */
const survole = (z: Pick<BattleZone, 'hauteurM'>, c: Combatant, cat: Catalogue): boolean => z.hauteurM !== undefined && altitudeDe(c, cat) >= z.hauteurM;

/** La barrière de `z` arrête-t-elle `mover` sans Test, et de quel côté de son bord se tient-il ? `null` : elle le laisse passer,
 *  un Test l'éprouve (`barriereFranchie`), ou il est dedans et n'y entre donc pas. Un mover inconnu est dehors. VDM 63 l.269 */
export function coteDeLaBarriere(z: BattleZone, mover: Combatant | undefined, combatants: readonly Combatant[], scene: Scene | null, cat: Catalogue): 'dehors' | 'dedans' | null {
  if (!z.barriere || z.barriere.test) return null;
  if (!mover) return 'dehors';
  if (survole(z, mover, cat)) return null;
  if (zoneSansEffetSur(z, mover, cat) || !barriereConcerne(z, mover, poseurDeLaZone(z, combatants), cat)) return null;
  if (!mover.pos || !enDecaDuBord(z, mover, mover.pos, scene, cat)) return 'dehors';
  return z.barriere.deuxSens ? 'dedans' : null;
}

/** Poser `mover` en `to` lui fait-il passer une barrière des `zones` qui l'arrête (`coteDeLaBarriere`) ? */
export const barrierePassee = (zones: readonly BattleZone[], mover: Combatant, to: Pt, combatants: readonly Combatant[], scene: Scene | null, cat: Catalogue): boolean =>
  zones.some((z) => {
    const cote = coteDeLaBarriere(z, mover, combatants, scene, cat);
    return !!cote && (cote === 'dehors') === enDecaDuBord(z, mover, to, scene, cat);
  });

/** Les `zones` dont le Test retiendrait `mover` au bord, fermées comme s'il l'avait raté, et ces Tests avec leur poseur. VDM 27 l.122-129 */
export function barrieresATest(zones: readonly BattleZone[], mover: Combatant, combatants: readonly Combatant[], cat: Catalogue): { fermees: BattleZone[]; tests: { test: FlowTest; caster?: Combatant }[] } {
  const tests: { test: FlowTest; caster?: Combatant }[] = [];
  const fermees = zones.map((z) => {
    const caster = poseurDeLaZone(z, combatants);
    if (!z.barriere?.test || zoneSansEffetSur(z, mover, cat) || !barriereConcerne(z, mover, caster, cat)) return z;
    const { test, ...bord } = z.barriere;
    tests.push({ test, ...(caster ? { caster } : {}) });
    return { ...z, barriere: bord };
  });
  return { fermees, tests };
}

/** Le corps `c` posé en `pos` a-t-il passé le bord de `z` : une case de son empreinte y est, ou, à une échelle continue, son centre ? */
export const enDecaDuBord = (z: Pick<BattleZone, 'tiles'>, c: CorpsDeZone, pos: Pt, scene: Scene | null, cat: Catalogue): boolean =>
  z.tiles.some((t) => (t.forme ? dansLaForme(t, pos, t.forme.kind === 'disque' ? -MARGE_DU_BORD : 0) && memeNiveau(scene, t, pos, cat) : casesCouvrent([t], { ...c, pos }, scene, cat)));
/** Ce dont un centre arrêté au bord d'un disque le dépasse au plus (unité du plan). */
const MARGE_DU_BORD = 1e-3;

/** La barrière de `z` tient-elle `c` : à son altitude, la zone le concerne, et la Condition `when` de sa barrière tient ? LDB 50 l.57 ; LDB 85 l.437 */
const barriereConcerne = (z: BattleZone, c: Combatant, caster: Combatant | undefined, cat: Catalogue): boolean =>
  (z.altitude ?? 0) === (c.altitude ?? 0) && zoneTargets(z, c, caster, cat) && tientSur(z.barriere?.when, c, caster, cat);

/** Les cases que les barrières de `zones` ferment à `mover` : celles de la zone à qui est dehors, toutes les autres du plan de
 *  `scene` à qui y est retenu. Injectées dans `occupied()` : marche, saut, vol, poussée et téléport les respectent.
 *  LDB 48 l.385-391, l.556 */
export function casesBarrees(zones: readonly BattleZone[] | undefined, mover: Combatant | undefined, combatants: readonly Combatant[], scene: Scene | null, cat: Catalogue = catalogueDuProcessus()): PartDeZone[] {
  return (zones ?? []).flatMap((z) => {
    const cote = coteDeLaBarriere(z, mover, combatants, scene, cat);
    if (!cote) return [];
    if (cote === 'dehors') return z.tiles;
    if (!scene) return [];
    const { w, h } = scene.dimensions;
    return scene.layers.flatMap((l) => Array.from({ length: w * h }, (_, i): PartDeZone => ({ x: i % w, y: Math.floor(i / w), ...(l.z ? { z: l.z } : {}) })))
      .filter((p) => !z.tiles.some((t) => t.x === p.x && t.y === p.y && (t.z ?? 0) === (p.z ?? 0)));
  });
}

/** Le premier pas de `trajet` (départ compris) qui franchit le bord de `z` dans le sens `sens` (les deux sans lui, ou « bord ») : l'indice du
 *  point d'arrivée, `undefined` si aucun ; un segment qui coupe la zone sans s'y arrêter y entre et en sort. */
export function bordFranchi(z: Pick<BattleZone, 'tiles'>, corps: CorpsDeZone, trajet: readonly PiedPose[], sens: OpDeZone['franchit'], scene: Scene | null, cat: Catalogue): number | undefined {
  const dedans = trajet.map((pos) => zoneCovers(z, { ...corps, pos }, scene, cat));
  const i = trajet.findIndex((p, n) => {
    if (!n) return false;
    if (dedans[n - 1] !== dedans[n]) return sens === undefined || sens === 'bord' || (sens === 'entree') === dedans[n];
    return !dedans[n] && zoneTraversee(z, corps, [trajet[n - 1], p], scene, cat);
  });
  return i < 0 ? undefined : i;
}

/** Le Test qu'un pas de `trajet` (départ compris) doit à la barrière de `z` : son Flow, à la réussite `barriere.reussite` et à l'échec `barriere.echec`, et
 *  l'indice du point où l'échec arrête `mover`, le dernier avant le bord. VDM 27 l.122-129 ; LDB 42 l.116 ; VDM 33 l.63 ; VDM 12 l.219-223 */
export function barriereFranchie(
  z: BattleZone, mover: Combatant, trajet: readonly Pt[], caster: Combatant | undefined, scene: Scene | null, cat: Catalogue, corps: CorpsDeZone = mover,
): { prise: PriseDeZone; arret: number } | null {
  const { barriere } = z;
  if (!barriere?.test || mover.dead || isOutOfAction(mover, cat) || zoneSansEffetSur(z, mover, cat) || !barriereConcerne(z, mover, caster, cat)) return null;
  const pas = bordFranchi(z, corps, trajet, barriere.deuxSens ? undefined : 'entree', scene, cat);
  if (pas === undefined) return null;
  const flow: Flow = { kind: 'test', test: barriere.test, reussite: barriere.reussite ?? EMPTY_FLOW, echec: barriere.echec ?? EMPTY_FLOW };
  return { arret: pas - 1, prise: { zone: z, cible: mover, ...(caster ? { caster } : {}), flow, ctx: ctxDuPoseur(z, mover, [mover], cat) } };
}

/** L'épaisseur (m) d'un mur de zone. LDB 48 l.284 */
const EPAISSEUR_D_UN_MUR_M = 1;

/** Cases d'un MUR (Mur de feu, LDB 47 : « épais de 1 mètre ») : segment PERPENDICULAIRE à l'axe
 *  lanceur→centre, centré sur `center`, de `lengthTiles` cases (épaisseur 1 case). Lanceur sur
 *  le centre (axe nul) : mur horizontal par défaut. `z` propagé sur chaque case (défaut absent/0,
 *  byte-identique sans lui) — même patron que `discTiles`/`zoneAreaTiles`. À une échelle continue, la bande d'un mètre
 *  d'épaisseur, droite au plus juste sur l'axe. Courbé ou percé, `murPerce`. LDB 48 l.284 ; VDM 27 l.108 */
export function wallTiles(from: PiedPose, center: PiedPose, lengthTiles: number, z?: number, echelle?: Echelle, { largeur, dansLAxe, courbeDeg = 0, ouvertures = 0 }: Omit<Extract<FormeDeZdE, { kind: 'mur' }>, 'kind' | 'longueur'> = {}): PartDeZone[] {
  const dx = center.x - from.x, dy = center.y - from.y, l = Math.hypot(dx, dy);
  const u = !l ? { x: 1, y: 0 } : dansLAxe ? { x: dx / l, y: dy / l } : { x: -dy / l, y: dx / l };
  if (courbeDeg || ouvertures) return murPerce(center, u, lengthTiles, { courbeDeg, ouvertures }, z, echelle);
  if (estContinue(echelle)) {
    const bout = (s: number) => ({ x: center.x + s * u.x * lengthTiles / 2, y: center.y + s * u.y * lengthTiles / 2 });
    return [{ ...ancreDePart({ ...center, ...bout(-1) }, z), forme: { kind: 'ligne', longueur: lengthTiles, largeur: largeur ?? porteeEnCases(EPAISSEUR_D_UN_MUR_M, echelle) }, vers: bout(1) }];
  }
  if (largeur !== undefined || dansLAxe) {
    const dans = (n: number, taille: number): boolean => n > -taille / 2 + EPSILON && n <= taille / 2 + EPSILON;
    return discTiles(center, Math.ceil(Math.hypot(lengthTiles, largeur ?? 1) / 2), z)
      .filter((p) => dans((p.x - center.x) * u.x + (p.y - center.y) * u.y, lengthTiles) && dans((p.y - center.y) * u.x - (p.x - center.x) * u.y, largeur ?? 1));
  }
  const ax = Math.sign(center.x - from.x);
  const ay = Math.sign(center.y - from.y);
  const perp = ax === 0 && ay === 0 ? { x: 1, y: 0 } : { x: -ay, y: ax };
  const out: Pt[] = [];
  const back = Math.floor((lengthTiles - 1) / 2);
  const fwd = Math.ceil((lengthTiles - 1) / 2);
  for (let k = -back; k <= fwd; k++) {
    const p = { x: center.x + k * perp.x, y: center.y + k * perp.y };
    out.push(z ? { ...p, z } : p);
  }
  return out;
}

/** Les cases du mur d'axe `u` centré sur `center`, long de `longueur`, qui décrit un arc de `courbeDeg` degrés autour de ce qui le regarde de face, moins
 *  ses `ouvertures`, larges d'une case (un mètre à une échelle continue) et également réparties. VDM 27 l.108 */
function murPerce(center: PiedPose, u: Pt, longueur: number, { courbeDeg, ouvertures }: { courbeDeg: number; ouvertures: number }, z?: number, echelle?: Echelle): PartDeZone[] {
  const arc = courbeDeg * Math.PI / 180, continu = estContinue(echelle), baie = continu ? porteeEnCases(EPAISSEUR_D_UN_MUR_M, echelle) : 1;
  const en = (s: number): Pt => {
    const [long, creux] = arc ? [Math.sin(s * arc / longueur) * longueur / arc, (1 - Math.cos(s * arc / longueur)) * longueur / arc] : [s, 0];
    return { x: center.x + long * u.x - creux * u.y, y: center.y + long * u.y + creux * u.x };
  };
  const jours = Array.from({ length: ouvertures }, (_, i) => ((i + 1) / (ouvertures + 1) - 0.5) * longueur);
  const plein = (s: number): boolean => !jours.some((j) => Math.abs(s - j) < baie / 2 - EPSILON);
  if (!continu) {
    const cle = (p: Pt): string => `${Math.round(p.x)},${Math.round(p.y)}`, percees = new Set(jours.map((j) => cle(en(j))));
    const avant = Math.floor((longueur - 1) / 2), pas = 4 * (avant + Math.ceil((longueur - 1) / 2));
    const cases = new Map(Array.from({ length: pas + 1 }, (_, i) => en(i / 4 - avant)).map((p) => [cle(p), { x: Math.round(p.x), y: Math.round(p.y), ...(z ? { z } : {}) }]));
    return [...cases].flatMap(([k, p]) => (percees.has(k) ? [] : [p]));
  }
  const pans = Math.max(1, Math.ceil(Math.abs(courbeDeg) / 30));
  const bornes = [...Array.from({ length: pans + 1 }, (_, i) => (i / pans - 0.5) * longueur), ...jours.flatMap((j) => [j - baie / 2, j + baie / 2])].sort((a, b) => a - b);
  return bornes.slice(1).flatMap((fin, i): PartDeZone[] => {
    const debut = bornes[i];
    if (fin - debut < EPSILON || !plein((debut + fin) / 2)) return [];
    const [de, vers] = [en(debut), en(fin)];
    return [{ ...ancreDePart({ ...center, ...de }, z), forme: { kind: 'ligne', longueur: Math.hypot(vers.x - de.x, vers.y - de.y), largeur: baie }, vers }];
  });
}

/** Une bande droite large de `metres`, d'un bord à l'autre de `scene` le long de `cap`, un cap cardinal, centrée sur `centre` :
 *  des murs de zone jointifs (`wallTiles`). ADE II 29 l.210 */
export function bandeDeTerrain(scene: Pick<Scene, 'dimensions' | 'metresPerTile' | 'deplacement'>, centre: Pt, cap: { gx: number; gy: number }, metres: number): PartDeZone[] {
  const echelle = echelleDe(scene);
  const pas = estContinue(echelle) ? porteeEnCases(EPAISSEUR_D_UN_MUR_M, echelle) : 1;
  const rangs = Math.max(1, Math.round(porteeEnCases(metres, echelle) / pas));
  const { w, h } = scene.dimensions;
  const milieu = estContinue(echelle) ? { x: w / 2, y: h / 2 } : { x: Math.floor(w / 2), y: Math.floor(h / 2) };
  const travers = { gx: Math.abs(cap.gy), gy: Math.abs(cap.gx) };
  const tiles = Array.from({ length: rangs }, (_, i) => {
    const ecart = (i - (rangs - 1) / 2) * pas;
    const coord = (axe: number, travers: number, bord: number) => (travers ? axe + ecart : bord);
    const c = { x: coord(centre.x, travers.gx, milieu.x), y: coord(centre.y, travers.gy, milieu.y) };
    const ancre = estContinue(echelle) ? c : { x: Math.round(c.x), y: Math.round(c.y) };
    return wallTiles({ x: ancre.x - travers.gx, y: ancre.y - travers.gy }, ancre, 2 * Math.max(w, h), undefined, echelle);
  }).flat();
  return clampZoneTiles(tiles, scene.dimensions);
}

/** L'entrée du journal du déplacement de la zone `z`, de `metres` vers `cap`, `null` sur place. VDM 10 l.79-97 */
export const entreeDeDeplacement = (z: BattleZone, cap: Dir8 | null, metres: number): EntreeDuJournal =>
  ({ sorte: 'zone', zone: sourceDuLot(z), issue: 'deplacee', deplacement: cap && { cap, metres } });

/** L'entrée du journal de la zone `z` posée à l'heure `now`, dissipée ou tombée. */
export const entreeDeZone = (z: BattleZone, ...[issue, now]: ['dissipee' | 'tombee'] | ['posee', number]): EntreeDuJournal => {
  if (issue !== 'posee') return { sorte: 'zone', zone: sourceDuLot(z), issue };
  const { duration: d } = z;
  return {
    sorte: 'zone', zone: sourceDuLot(z), issue,
    ...(d.scale === 'rounds' ? { duree: { rounds: d.left } } : d.scale === 'clock' ? { duree: { minutes: d.until - now } } : {}), ...(z.blocksLoS ? { bloqueLaVue: true } : {}),
  };
};

/** La pose de sol de l'élévation et du terrain `sol` sous les cases `tiles`, tenue par la zone `zone`. VDM 27 l.11, l.78 */
export const solPose = ({ terrain, hauteurM, sur }: SolDeZone, tiles: readonly PartDeZone[], zone?: string): SolPose => ({
  cases: tiles.map(({ x, y, z }) => ({ x, y, ...(z ? { z } : {}) })), ...(terrain ? { terrain: terrain.id } : {}), ...(sur ? { sur: sur.map((x) => x.id) } : {}), ...(hauteurM ? { hauteurM } : {}), ...(zone ? { zone } : {}),
});

/** `scene` aux sols que tiennent les zones `zones`, ceux d'aucune zone gardés, hors de celui qu'une zone réserve à ceux qu'elle concerne (`moveEnv`) ; la même scène si rien ne change. PUR. */
export function solsDesZones<S extends Pick<SceneDeLaPartie, 'dimensions' | 'layers' | 'solsPoses'>>(scene: S, zones: readonly BattleZone[] | undefined): S {
  const posees = scene.solsPoses?.poses ?? [];
  const poses = [...posees.filter((p) => p.zone === undefined), ...(zones ?? []).flatMap((z) => (z.sol && !z.qui ? [solPose(z.sol, z.tiles, z.id)] : []))];
  return memeJsonCanonique(posees, poses) ? scene : poserLesSols(scene, poses);
}

/** La zone `z` est-elle épuisée à l'heure `now` ? */
export const zoneEpuisee = ({ duration: d }: Pick<BattleZone, 'duration'>, now: number): boolean =>
  d.scale === 'rounds' ? d.left <= 0 : d.scale === 'clock' && d.until <= now;

/** La zone `z`, épuisée à l'heure `now`, attend-elle que son lanceur la prolonge : celle d'un Sort « + ». LDB 47 l.309 */
export const aProlonger = (z: Pick<BattleZone, 'duration' | 'source'>, now: number, cat: Catalogue): boolean => {
  const duree = z.source?.kind === 'sort' && z.source.lancer && zoneEpuisee(z, now) ? entreeDe('spells', z.source.id, cat)?.duration : undefined;
  return (duree?.kind === 'rounds' || duree?.kind === 'clock') && duree.plus !== undefined;
};

/** Une frontière de Round, à l'heure `now` : les zones épuisées se dissipent, dont `journal` dit la fin, hors celles dont l'impact, l'éclat,
 *  l'arrivée ou la prolongation (`aProlonger`) est dû ; `sols`, ceux qui viennent de prendre (`BattleZone.solAVenir`). LDB 47 l.15 ; VDM 45 l.167 */
export function decayZones(zones: BattleZone[] | undefined, now: number, cat: Catalogue = catalogueDuProcessus()): { zones: BattleZone[]; finies: BattleZone[]; sols: SolPose[]; journal: EntreeDuJournal[] } {
  const next = (zones ?? []).map(({ apaise, ...z }) => {
    const calme = apaise && tickRound(apaise);
    return { ...z, duration: tickRound(z.duration), ...(z.solAVenir ? { solAVenir: { ...z.solAVenir, tenus: z.solAVenir.tenus + 1 } } : {}), ...(calme && !zoneEpuisee({ duration: calme }, now) ? { apaise: calme } : {}) };
  });
  const finie = (z: BattleZone): boolean => zoneEpuisee(z, now) && !z.impact && !z.engin && !z.arrivee && !aProlonger(z, now, cat);
  const finies = next.filter(finie);
  const sols = next.flatMap((z) => (z.solAVenir?.tenus === z.solAVenir?.apresRounds && z.solAVenir ? [solPose(z.solAVenir.sol, z.tiles)] : []));
  return { zones: next.filter((z) => !finie(z)), finies, sols, journal: finies.map((z) => entreeDeZone(z, 'dissipee')) };
}

/** Ce que la zone `z` dit d'elle à ses effets sur `vise`, l'un des `presents` : son libellé, son entité, et le DR du
 *  lancer qui l'a posée tel que `vise` le subit, et sa Localisation. LDB 46 l.104 ; LDB 85 l.302 ; LDB 10 l.1022 ; LDB 48 l.284 */
export const ctxDuPoseur = (z: BattleZone, vise: Combatant, presents: Combatant[], cat: Catalogue): Pick<OpsCtx, 'label' | 'source' | 'drDIncantation' | 'drDOption' | 'location'> => {
  const subi = { domain: z.domain, famille: z.source?.kind === 'sort' ? entreeDe('spells', z.source.id, cat)?.famille : undefined };
  return {
    label: z.label, ...(z.source ? { source: z.source } : {}), ...(z.location ? { location: z.location } : {}), ...(z.drDOption !== undefined ? { drDOption: z.drDOption } : {}),
    ...(z.drDIncantation === undefined ? {} : { drDIncantation: spellSLFor(z.drDIncantation, vise, zoneTalentSpellDRMod(presents, cat, subi), cat, subi) }),
  };
};

/** Ce que la zone `z` pose sur qui la traverse ou la tient dure ce qu'elle dure, au nom de son Sort. VDM 63 l.198-204 */
const dureeEtSortDeLaZone = (z: BattleZone): Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime' | 'defaultDuree' | 'sourceSpellId'> =>
  ({ ...ctxDeLaDuree(z.duration), ...(z.source?.kind === 'sort' ? { sourceSpellId: z.source.id } : {}) });

/** Ce qu'une zone fait à `cible` : le Flow à jouer dans le contexte de son poseur (`jouerLaPriseDeZone`,
 *  `noyau/combat/testsSubis.ts`), ou la raison qui l'en laisse indemne. */
export type PriseDeZone = {
  zone: BattleZone; cible: Combatant; caster?: Combatant; flow: Flow;
  ctx: ReturnType<typeof ctxDuPoseur> & Pick<OpsCtx, 'drDOption' | 'centreDeZone' | 'casesDeZone' | 'defaultDurationRounds' | 'defaultUntilTime' | 'defaultDuree' | 'sourceSpellId' | 'franchissement'>;
  sansEffet?: Extract<RaisonSansObjet, { motif: 'immuniteAuxSorts' }>;
};

/** La zone `z` est-elle un piège que connaît le camp `camp` : il s'en garde. CRB 027 l.134 */
export const piegeConnuDe = (z: Pick<BattleZone, 'piege'>, camp: Camp): boolean => !!z.piege?.connus.includes(camp);

/** Traversée : ce que la zone `z` fait à `mover` dont le `corps` la traverse par son CHEMIN (`zoneTraversee`), ou en franchit le bord
 *  dans le sens `franchit` depuis `depart`, une fois par déplacement ; `null` : elle ne le prend pas. PUR. LDB 48 l.284, l.745 */
export function priseDeLaTraversee(
  z: BattleZone, mover: Combatant, path: Pt[], resolveCaster: (id: string) => Combatant | undefined, scene: Scene | null = null,
  cat: Catalogue = catalogueDuProcessus(), corps: CorpsDeZone = mover, depart: Pt = path[0],
): PriseDeZone | null {
  if (mover.dead || isOutOfAction(mover, cat) || !z.onCross || piegeConnuDe(z, campOf(mover))) return null;
  const caster = z.casterId ? resolveCaster(z.casterId) : undefined;
  if (survole(z, mover, cat) || !zoneTargets(z, mover, caster, cat)) return null;
  if (z.franchit ? bordFranchi(z, corps, [depart, ...path], z.franchit, scene, cat) === undefined : !zoneTraversee(z, corps, path, scene, cat)) return null;
  const sansEffet = zoneSansEffetSur(z, mover, cat);
  const franchissement = (z.passiveDesPris || z.piege) && z.id ? { franchissement: { entrant: mover.id, zone: z.id } } : {};
  return { zone: z, cible: mover, ...(caster ? { caster } : {}), ctx: { ...ctxDuPoseur(z, mover, [mover], cat), ...dureeEtSortDeLaZone(z), ...franchissement }, flow: z.onCross, ...(sansEffet ? { sansEffet } : {}) };
}

/** La traversée de `z` ouvre-t-elle un Test ? Elle se joue alors après celles qui n'en ouvrent pas. LDB 48 l.745 */
export const traverseeATest = (z: BattleZone): boolean => !!z.onCross && flowHasTest(z.onCross);
/** L'étiquette du Sort lancé qui a posé la zone `z` ; `undefined` pour toute autre. VDM 51 l.136 ; VDM 57 l.66 */
export const etiquetteDeLaZone = ({ source }: Pick<BattleZone, 'source'>): string | undefined =>
  (source?.kind === 'sort' && source.lancer ? idDEtiquetteDeSort(source.lancer.parId, source.id) : undefined);

/** Le milieu de la zone `z`, à son altitude : sa case la plus proche du centre de ses cases, ou l'ancre de sa forme ; `undefined` sans case. */
export function milieuDeLaZone(z: Pick<BattleZone, 'tiles' | 'altitude'>): PoseDeZone['centre'] | undefined {
  const n = z.tiles.length;
  const [mx, my] = [z.tiles.reduce((s, t) => s + t.x, 0) / n, z.tiles.reduce((s, t) => s + t.y, 0) / n];
  const ecart = (t: Pt): number => Math.hypot(t.x - mx, t.y - my);
  const milieu = z.tiles.reduce<PartDeZone | undefined>((a, t) => (a && ecart(a) <= ecart(t) ? a : t), undefined);
  return milieu && { ...ancreDePart(milieu), ...(z.altitude ? { altitude: z.altitude } : {}) };
}

/** Franchissement de Round : ce que la zone `z` fait à son lanceur (`duLanceur`), à chaque combattant qui s'y trouve
 *  (`perRound`) et à chacun de ceux qui en voient le milieu (`quiLaVoit`, `voit`) ou l'entendent (`quiLEntend`), hors de qui en est à couvert total (`abri`, `aCouvert`). PUR.
 *  VDM 63 l.31 ; LDB 85 l.302 ; LDB 10 l.1022 ; VDM 63 l.29 ; EDOC 103 l.60-64 ; VDM 51 l.136 ; VDM 57 l.66 */
export function prisesDuRound(
  z: BattleZone, combatants: Combatant[], scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus(),
  voit: (c: Combatant, p: PoseDeZone['centre']) => boolean = () => false, aCouvert: (c: Combatant, p: PiedPose) => boolean = () => false,
): PriseDeZone[] {
  const { perRound, duLanceur, quiLaVoit, quiLEntend, entendueAM = 0 } = z;
  const caster = poseurDeLaZone(z, combatants);
  const milieu = duLanceur || quiLaVoit || quiLEntend || z.abri ? milieuDeLaZone(z) : undefined;
  const prises = (flow: Flow, vises: Combatant[], plus: Partial<PriseDeZone['ctx']> = {}): PriseDeZone[] =>
    vises.map((cible) => ({ zone: z, cible, caster, flow, ctx: { ...ctxDuPoseur(z, cible, vises, cat), ...plus } }));
  const concernes = (dedans: (c: Combatant) => boolean): Combatant[] => combatants.filter((c) =>
    !c.dead && !isOutOfAction(c, cat) && !tempsSuspendu(c) && dedans(c) && zoneTargets(z, c, caster, cat) && !zoneSansEffetSur(z, c, cat));
  return [
    ...(duLanceur && caster ? prises(duLanceur, [caster], {
      ...(milieu ? { centreDeZone: milieu, casesDeZone: z.tiles } : {}), ...dureeEtSortDeLaZone(z),
    }) : []),
    ...(perRound ? prises(perRound, concernes((c) => zoneCovers(z, c, scene, cat) && !(z.abri && milieu && aCouvert(c, milieu)))) : []),
    ...(quiLaVoit && milieu ? prises(quiLaVoit, concernes((c) => !isStructure(c) && voit(c, milieu))) : []),
    ...(quiLEntend && milieu ? prises(quiLEntend, concernes((c) => !isStructure(c) && !!c.pos && distanceEntre(echelleDe(scene), c.pos, milieu) <= porteeEnCases(entendueAM, echelleDe(scene)))) : []),
  ];
}

/** Le rayon, en cases, du disque `zone` posé en `centre`. */
const rayonDeLaPorte = (zone: Pick<BattleZone, 'tiles'>, centre: Pt): number =>
  Math.max(...zone.tiles.map((t) => (t.forme?.kind === 'disque' ? t.forme.rayon : chebyshev(t, centre))));

/** La zone posée en `centre`, et sa jumelle devant `lanceur` du côté du centre, chacune la porte de l'autre pour qui n'y est pas déjà. TOS 28 l.31-33 */
export function portesJumelles(zone: BattleZone, centre: Pt, lanceur: Pt, idNeuf: () => string, combatants: readonly Combatant[], scene: Scene | null, cat: Catalogue): [BattleZone, BattleZone] {
  const rayon = rayonDeLaPorte(zone, centre);
  const ecart = Math.hypot(centre.x - lanceur.x, centre.y - lanceur.y), part = ecart ? Math.min(1, (rayon + 1) / ecart) : 0;
  const pas = (de: number, vers: number): number => (estContinue(echelleDe(scene)) ? de + (vers - de) * part : Math.round(de + (vers - de) * part));
  const pres = { ...lanceur, x: pas(lanceur.x, centre.x), y: pas(lanceur.y, centre.y) };
  const [dx, dy] = [pres.x - centre.x, pres.y - centre.y];
  const [loin, proche] = [idNeuf(), idNeuf()];
  const tuiles = clampZoneTiles(zone.tiles.map((t) => ({ ...ancreDePart({ ...t, x: t.x + dx, y: t.y + dy }, lanceur.z), ...(t.forme ? { forme: t.forme } : {}) })), scene?.dimensions);
  const porte = (z: BattleZone, id: string, la: Pt, sortie: string): BattleZone =>
    ({ ...z, id, porte: { centre: { ...la }, sortie, dedans: combatants.filter((c) => zoneCovers(z, c, scene, cat)).map((c) => c.id) } });
  return [porte(zone, loin, centre, proche), porte({ ...zone, tiles: tuiles }, proche, pres, loin)];
}

/** Une porte magique, la zone jumelle d'où ressort qui la traverse, et si le passant s'y tient déjà (`dedans`) : elle ne l'emporte
 *  alors qu'une fois quittée. TOS 28 l.31 */
export interface PorteMagique { entree: BattleZone; sortie: BattleZone; arrivee: Pt; dedans: boolean }
/** Les portes de `zones`, comme `c` les trouve. */
export const portesMagiquesPour = (zones: readonly BattleZone[], c: Pick<Combatant, 'id'>): PorteMagique[] => zones.flatMap((entree) => {
  const sortie = entree.porte && zones.find((z) => z.id === entree.porte!.sortie);
  return sortie?.porte ? [{ entree, sortie, arrivee: sortie.porte.centre, dedans: entree.porte!.dedans.includes(c.id) }] : [];
});
/** Les places au bord de la porte `entree`, hors d'elle, d'où un corps de `rayonM` mètres y entre d'un pas. */
export function abordsDeLaPorte(scene: Scene, entree: BattleZone, rayonM = 0): Pt[] {
  if (!entree.porte) return [];
  const { centre } = entree.porte, rayon = rayonDeLaPorte(entree, centre), z = centre.z ?? 0, echelle = echelleDe(scene);
  if (!estContinue(echelle)) return discTiles(centre, rayon + 1, z, undefined, scene.dimensions).filter((p) => chebyshev(p, centre) > rayon);
  const loin = rayon + Math.max(1, porteeEnCases(rayonM, echelle));
  return Array.from({ length: 16 }, (_, i) => ({ x: centre.x + loin * Math.cos(i * Math.PI / 8), y: centre.y + loin * Math.sin(i * Math.PI / 8), z }));
}

/** Longueur d'un mur en mètres : base + extension « +X m par +N DR » (Mur de feu, LDB 47). */
export function resolveZoneMeters(
  base: FormuleSansTirage,
  parDR: FormuleParDR | undefined,
  ref: Combatant,
  drs: DrsDuCtx,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  return Math.max(0, valeurSansTirage(base, ref, cat)) + quantiteParDR(parDR, drs, ref, cat);
}
