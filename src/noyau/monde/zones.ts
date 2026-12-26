/**
 * Zones persistantes de bataille (Jalon 2.6 L11) : une zone = des cases + un TTL en Rounds + des effets optionnels :
 *  - `blocksLoS`   : bloque la Ligne de Vue (fumée du Souffle (Fumée), RAW LDB 85) ;
 *  - `onCross`     : appliqué à quiconque TRAVERSE une case de la zone en se déplaçant
 *                    (Mur de feu, LDB 47 : « Quiconque traverse le mur de feu ») ;
 *  - `perRound`    : Flow joué sur quiconque est DANS la zone au franchissement de Round (VDM 10 l.278).
 * Le TTL est décrémenté à chaque frontière de Round (dissipation à 0). La TÉLÉPORTATION ne « traverse » pas
 * (apparition — exempte d'onCross).
 */
import type { VortexDeclare } from '../../engine/spellRange';
import { DIR8_DELTA, type Dir8 } from '../../geometry/dir8';
import type { LancerDuSort } from '../pendings';
import { debordDuCorps, footprintChebyshev, footprintN, occupiesTile, rayonDuCorps, type Corps } from './footprint';
import type { Pt } from './path';
import { type Echelle, echelleDe, estContinue, sceneMetresPerTile } from '../../geometry/grid';
import { carreDeLEcart, cordeDuDisque, cordesDuContour } from '../../geometry/contour';
import { bande, cotesDe, entrePoints } from './batiment/plan';
import { coteDuPied, memeNiveau, type PiedPose } from './espaceDeLaScene';
import { METRES_PER_LEVEL } from './relief';
import type { Cordes, Voile } from './regard';
import { spellSLFor, zoneTalentSpellDRMod, type FormeDeZdE } from '../../engine/magic';
import { chebyshev, porteeEnCases } from '../../engine/grid';
import { isStructure, structureFaceCells } from '../../engine/structures';
import type {
  AireDEffet,
  Combatant,
  EffectSource,
  HitLocation,
} from '../../engine/types';
import type { FormuleSansTirage, GameOp, OpPassive, OpsCtx, RaisonSansObjet } from '../../engine/ops';
import type { FormuleParDR } from '../../data/schemas/grammaire/mecanique';
import { quantiteParDR, valeurSansTirage, type DrsDuCtx } from '../../engine/formule';
import { EMPTY_FLOW, type Flow, type FlowTest } from '../../engine/flowCore';
import { isDescriptiveZone, type Scene, type ZoneArea, type SceneEffectZone } from './scene';
import { isOutOfAction } from '../../engine/conditions';
import { effectivelyHostile } from '../../engine/relations';
import { isProfane } from '../../engine/corruption';
import { groupMatch, groupesDe } from '../../engine/groups';
import { immuniseAuSort } from '../../engine/traits/dispatch';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { VapeursPercees } from '../../engine/vapeurs';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { EntreeDuJournal } from '../../engine/journal';
import { sourceDuLot } from '../../engine/faits';
import { idDEtiquetteDeSort } from '../../lib/entityId';

/** Une part de zone : une case, ou la forme exacte qu'une échelle continue donne à la zone, ancrée au centre de son disque
 *  ou au départ de sa ligne, qui va `vers` un point ; une fumée y joint l'`altitude` de sa pose (`losBlockingTiles`). */
export type PartDeZone = PoseDeZone['centre'] & { forme?: Exclude<FormeDeZdE, { kind: 'mur' }>; vers?: Pt };

/** La pose d'une ZdE : sa visée, à l'altitude du corps qui la tient (LDB 85 l.437), et, quand sa forme est chiffrée, ses
 *  cases (`casesDeLaZdE`). */
export type PoseDeZone = { centre: PiedPose & Pick<AireDEffet, 'altitude'>; cases?: PartDeZone[] };

export interface BattleZone {
  /** id STABLE de la zone authoree (`SceneEffectZone.id`), propage par `sceneZonesToBattle` — identite
   *  de la zone la ou `label` est de l'AFFICHAGE (#598). Absent = zone creee au RUNTIME (op `zone`
   *  d'un sort), sauf un vortex et un impact differe, que leurs etapes designent : les consommateurs retombent sur la position dans `battle.zones`, jamais sur le libelle. */
  id?: string;
  label: string;
  tiles: PartDeZone[];
  /** L'altitude de sa pose, en pieds ; absente : au sol. LDB 85 l.437 */
  altitude?: number;
  /** Rounds restants (décrément à la frontière de Round, dissipation à 0). */
  rounds: number;
  /** Zone PERMANENTE (piège/hasard authoré dans la scène) : ignore le TTL — ne se dissipe jamais. */
  permanent?: boolean;
  blocksLoS?: boolean;
  /** Une vapeur, qu'un regard peut percer (`vapeursPercees`) ; magique si un Sort l'a posée. MDG 06 l.261 ; DPG 34 l.183 */
  vapeur?: boolean;
  /** Le temps qu'elle change à la ronde (`cielAlentour`, `noyau/meteoDuLieu.ts`). HEPG 46 l.135 */
  cielAlentour?: Extract<GameOp, { op: 'zone' }>['cielAlentour'];
  /** `onCross` : ops appliquées à la traversée ; `perRound` : Flow joué sur chaque occupant à chaque fin de Round
   *  (cf. `op:'zone'`). VDM 10 l.278 */
  onCross?: GameOp[];
  perRound?: Flow;
  /** GATE de Test à la TRAVERSÉE (Forêt d'épines, LDB 48 l.749 : « quiconque tente de traverser… sans
   *  posséder le Talent Magie des Arcanes (Vie) doit réussir un Test d'Agilité Difficile »). Résolu
   *  CADENCE-AWARE (`jouerLaPriseDeZone`) AVANT `onCross` : succès → `onCross`
   *  sauté ; `gate` de `FlowTest` porte l'exemption (Condition `not/has talent`) ; absent → `onCross`
   *  inconditionnel (Mur de feu). */
  crossTest?: Omit<FlowTest, 'ou'> & { ou?: never };
  /** Flow joué une fois par Round au nom du lanceur, autour de la zone ; Flow joué par Round sur chaque combattant qui la voit.
   *  EDOC 13 l.321-325 */
  duLanceur?: Flow;
  quiLaVoit?: Flow;
  /** BARRIÈRE : les cases sont infranchissables pour les créatures gatées (cf. `SceneEffectZone.barrier`) —
   *  injectées dans `occupied()`, donc respectées par TOUT déplacement (joueur, IA, poussée, téléport). */
  barrier?: { blockGroups?: string[] };
  /** Les seuls que la zone concerne : barrière, traversée, Round. LDB 48 l.387-393 ; EDOC 13 l.325 ; TOS 28 l.89 */
  gate?: GateDeZone;
  /** Aucun gain de Corruption pour les occupants tant que la zone est active (Protection de Phâ). */
  noCorruption?: boolean;
  /** Ce que la zone projette sur ceux qu'elle couvre (`aurasDuCombat`). VDM 02 l.349-351 */
  passive?: OpPassive[];
  /** Référent des formules de l'effet (« votre BFM » = le lanceur) — résolu à l'application. */
  casterId?: string;
  /** DR obtenu au Test d'Incantation qui a posé la zone, que `perRound` et `onCross` lisent réduit pour chaque visé (`spellSLFor`) ;
   *  absent d'une zone de scène. VDM 10 l.278 ; LDB 48 l.286 ; LDB 85 l.302 */
  drDIncantation?: DrsDuCtx['drDIncantation'];
  /** DR que son lancer a alloués à l'option du Sort, que lisent `duLanceur` et `quiLaVoit`. EDOC 13 l.323 ; VDM 08 l.374 ; VDM 09 l.303 */
  drDOption?: DrsDuCtx['drDOption'];
  /** Localisation du Test d'Incantation inversé qui a posé la zone, la même pour chaque visé. LDB 46 l.101 ; LDB 48 l.286 */
  location?: HitLocation;
  /** ENTITÉ qui a POSÉ la zone (ids stables, `EffectSource`) — le sort/trait dont elle est l'œuvre.
   *  Le Test de traversée (`crossTest`) en DÉRIVE son enjeu et son renvoi Codex (#1262 V2 L6d) :
   *  sans elle, la fenêtre demanderait un jet sans dire ce qui barre le passage. */
  source?: EffectSource;
  /** Le Domaine où son lanceur a lancé le sort qui la pose (`domaineDuLancement`), figé à la pose : elle survit à son
   *  lanceur. LDB 47 l.309 */
  domainId?: { id: string };
  /** Le rendu qui la montre tant qu'elle dure (#3834) : celui de la zone de scène, de la fumée d'un Souffle ; une
   *  zone de sort prend celui de son sort (`source`). Aucun des deux : elle ne se voit pas. */
  rendu?: { id: string };
  /** Le sens où son eau emporte qui s'y tient (`push`, `direction: 'courant'`). ADE II 08 l.319 */
  courant?: Dir8;
  /** Ce qui déplace la zone et ce qu'elle fait à ce qu'elle balaie. VDM 02 l.70-97 */
  vortex?: VortexDeZone;
  /** Le Projectile magique qui tombe quand la zone s'épuise : elle demeure jusqu'à lui. LDB 48 l.147-149 ; CRB 071 l.237-239 */
  impact?: ImpactEnAttente;
  /** Qui surgit à la case de la zone quand elle s'épuise. LDB 48 l.725 ; CRB 071 l.319 */
  arrivee?: Teleportation;
  /** La porte que la zone ouvre : on y entre pour ressortir au `centre` de la zone `sortie`. `dedans` : qui s'y tient sans y être entré. TOS 28 l.31 */
  porte?: { centre: Pt; sortie: string; dedans: readonly string[] };
}

/** La téléportation du combattant `id` par l'op `op`, que nomme `label`. LDB 47 l.517 ; LDB 48 l.679, l.725 ; CRB 071 l.319, l.563 */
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
 *  aucun, et `touchesAuCoeur` ceux que son cœur a touchés ; `ephemere` : il disparaît après un déplacement. VDM 02 l.70-97 ; VDM 10 l.542 */
export interface VortexDeZone {
  centre: Pt;
  rayon: number;
  deplaceAu: number;
  mouvement: VortexDeclare;
  lancer: LancerDuSort;
  touches?: string[];
  touchesAuCoeur?: string[];
  ephemere?: true;
}

/** Le point à `n` unités de `depart` vers `cap`, à son étage : des pas sur une grille, la distance réelle à une échelle continue. */
export const aPasVers = (depart: Pt, cap: Dir8, n: number, echelle: Echelle): Pt => {
  const { gx, gy } = DIR8_DELTA[cap];
  const pas = estContinue(echelle) ? n / Math.hypot(gx, gy) : n;
  return { ...ancreDePart(depart), x: depart.x + pas * gx, y: depart.y + pas * gy };
};

/** Le centre d'un vortex de `rayon` au contact du corps `lanceur`, vers `cap`, sans le couvrir. VDM 02 l.78 */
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
 *  à une échelle continue, la bande qui mène d'un point du trajet au suivant comprise. VDM 02 l.79 */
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
 *  franchit l'arête. VDM 09 l.301 */
export function auCoeur(scene: Scene | null, presents: readonly Combatant[], trajet: readonly Pt[], rayon: number, cat: Catalogue): Combatant[] {
  const [structures, autres] = [presents.filter(isStructure), presents.filter((c) => !isStructure(c))];
  return [...balayes(scene, autres, trajet, rayon, cat), ...structures.filter((s) =>
    trajet.some((p) => (p.z ?? 0) === (s.structureEdge?.z ?? 0) && structureFaceCells(s).some((f) => chebyshev(p, f) <= rayon)))];
}

type GateDeZone = NonNullable<Extract<GameOp, { op: 'zone' }>['gate']>;
/** Qui passe chaque `gate`. LDB 48 l.387-393 ; EDOC 13 l.325 ; LDB 85 ; TOS 28 l.89 */
const GATES: Record<GateDeZone, (c: Combatant, cat: Catalogue, lanceur?: Combatant) => boolean> = {
  profane: isProfane,
  vivant: (c, cat) => !isStructure(c) && groupMatch('vivant', groupesDe(c, cat), cat),
  adversaire: (c, _cat, lanceur) => !!lanceur && effectivelyHostile(c, lanceur),
};

/** La zone `z` de `caster` concerne-t-elle `mover` (`gate`) ? Tout le monde sans gate. */
const zoneTargets = (z: BattleZone, mover: Combatant, cat: Catalogue, caster?: Combatant): boolean => !z.gate || GATES[z.gate](mover, cat, caster);

/** Pourquoi la zone est sans effet sur `c` : posée par un Sort auquel il est immunisé (`immuniseAuSort`) ; `null` sinon.
 *  SEUL prédicat de la traversée, du Test de traversée et du Round. VDM 13 l.24, l.61 ; ZI 08 l.28 ; RM 06 l.119-121 */
export const zoneSansEffetSur = (z: BattleZone, c: Combatant, cat: Catalogue = catalogueDuProcessus()): Extract<RaisonSansObjet, { motif: 'immuniteAuxSorts' }> | null =>
  z.source?.kind === 'sort' && immuniseAuSort(c.traits, { family: entreeDe('spells', z.source.id, cat)?.family, domaine: z.domainId?.id }, cat)
    ? { motif: 'immuniteAuxSorts', sort: z.source.id } : null;

/** Ce dont l'appartenance d'un corps à une zone se lit : son ancre, son empreinte ou son rayon, et son altitude. */
export type CorpsDeZone = Pick<Combatant, 'pos' | 'size' | 'footprint' | 'altitude'>;

/** `tiles` couvrent-elles le corps `c`, à son étage : une case au moins de son empreinte, ou, à une échelle continue, une
 *  forme à son débord près (`debordDuCorps`), au même niveau de `scene` (`memeNiveau`) ? SEULE appartenance d'un corps à des
 *  cases. LDB 47 l.28 ; VDM 02 l.79 */
export function casesCouvrent(tiles: readonly PartDeZone[], c: CorpsDeZone, scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus()): boolean {
  const { pos } = c;
  if (!pos) return false;
  const cote = footprintN(c, cat), debord = debordDuCorps(scene, c, cat);
  return tiles.some((t) => t.forme
    ? dansLaForme(t, pos, debord) && memeNiveau(scene, t, pos, cat)
    : (t.z ?? 0) === (pos.z ?? 0) && occupiesTile(pos, cote, t.x, t.y));
}

/** La zone couvre-t-elle le corps `c` (`casesCouvrent`), à son altitude ? LDB 85 l.437 */
export const zoneCovers = (z: Pick<BattleZone, 'tiles' | 'altitude'>, c: CorpsDeZone, scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus()): boolean =>
  (z.altitude ?? 0) === (c.altitude ?? 0) && casesCouvrent(z.tiles, c, scene, cat);

/** Le corps `c`, qui parcourt `path`, passe-t-il dans la zone `z`, à son altitude : à l'un de ses points, ou par un trajet
 *  entre deux d'entre eux qui en coupe une forme, à son débord près ? LDB 48 l.286 ; LDB 85 l.437 */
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

/** Le regard qui perce les vapeurs `percees` voit-il au travers de la zone `z` ? MDG 06 l.261 ; DPG 34 l.183 */
const percee = (z: BattleZone, percees: VapeursPercees | null): boolean =>
  !!z.vapeur && (percees === 'toutes' || (percees === 'naturelles' && z.source?.kind !== 'sort'));

/** Ce qui bloque la Ligne de Vue (toutes zones opaques confondues) d'un regard qui perce les vapeurs `percees`, chaque case à
 *  l'altitude de sa zone. LDB 85 l.437 */
export const losBlockingTiles = (zones: BattleZone[] | undefined, percees: VapeursPercees | null): PartDeZone[] =>
  (zones ?? []).filter((z) => z.blocksLoS && !percee(z, percees)).flatMap(({ tiles, altitude }) => (altitude ? tiles.map((t) => ({ ...t, altitude })) : tiles));

/** Disque de Chebyshev de `radiusTiles` cases (`porteeEnCases` d'un rayon en mètres). `z` propagé
 *  sur chaque case (défaut absent/0, byte-identique sans lui) — un disque posé à l'étage `z` ne
 *  couvre pas les cases de même (x,y) au rez (`zoneCovers` compare `t.z ?? 0`). À une échelle continue, le disque. */
export function discTiles(center: PiedPose, radiusTiles: number, z?: number, echelle?: Echelle): PartDeZone[] {
  if (estContinue(echelle)) return [{ ...ancreDePart(center, z), forme: { kind: 'disque', rayon: radiusTiles } }];
  const out: Pt[] = [];
  for (let dy = -radiusTiles; dy <= radiusTiles; dy++)
    for (let dx = -radiusTiles; dx <= radiusTiles; dx++)
      out.push(z ? { x: center.x + dx, y: center.y + dy, z } : { x: center.x + dx, y: center.y + dy });
  return out;
}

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
 *  bande n'a aucun trou et toute visée à portée est dans la ligne. LRCC 23 l.191, l.381 */
export function dansLaLigne(c: Pt, origine: Pt, visee: Pt, ligne: Extract<FormeDeZdE, { kind: 'ligne' }>): boolean {
  const axe = surLAxe(c, origine, visee);
  return !!axe && axe.distanceALAxe <= (ligne.largeur - 1) / 2 + 0.5 + EPSILON && axe.projection > EPSILON && chebyshev(origine, c) <= ligne.longueur;
}

/** Cases de la ZdE `forme` : le disque centré sur `visee`, le mur en travers d'elle, ou la ligne partie d'`origine` vers `visee`. `z` propagé sur
 *  chaque case, comme `discTiles`. À une échelle continue, la forme même. */
export function casesDeLaZdE(forme: FormeDeZdE, origine: PiedPose, visee: PiedPose, z?: number, echelle?: Echelle): PartDeZone[] {
  if (forme.kind === 'disque') return discTiles(visee, forme.rayon, z, echelle);
  if (forme.kind === 'mur') return wallTiles(origine, visee, forme.longueur, z, echelle);
  if (estContinue(echelle)) return [{ ...ancreDePart(origine, z), forme, vers: { x: visee.x, y: visee.y } }];
  const out: Pt[] = [];
  for (let dy = -forme.longueur; dy <= forme.longueur; dy++)
    for (let dx = -forme.longueur; dx <= forme.longueur; dx++) {
      const p = { x: origine.x + dx, y: origine.y + dy };
      if (dansLaLigne(p, origine, visee, forme)) out.push(z ? { ...p, z } : p);
    }
  return out;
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

/** INVARIANT d'ÉCRITURE de `battle.zones[].tiles` : une zone ne stocke QUE des cases de la carte.
 *  Toute géométrie de pose (`discTiles`/`wallTiles`/`smokeZone`) est non bornée par construction —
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

/** Cases d'une zone AUTHORÉE : son EMPRISE EXACTE (`tiles`, pièce en L découpée) si elle en porte une,
 *  sinon toute son aire (`rect`/`disc`) portée à son étage. */
export function sceneZoneTiles(zone: SceneEffectZone): Pt[] {
  return zone.tiles ?? zoneAreaTiles(zone.area, zone.z);
}

/** Convertit les zones d'effet AUTHORÉES d'une scène en `BattleZone` PERMANENTES (semées dans
 *  `battle.zones` au début du combat) — réutilise le runtime des zones de Sort (priseDeLaTraversee/
 *  prisesDuRound/losBlockingTiles). `rounds` est ignoré (permanent) mais posé à 1 pour le typage.
 *  Les zones DESCRIPTIVES (`isDescriptiveZone`, nom de pièce sans champ mécanique) sont IGNORÉES —
 *  jamais peintes comme un pavé de danger en combat (#782). `dims` borne les cases à la carte (même
 *  invariant d'écriture que les zones posées au runtime — une aire authorée peut déborder du cadre). */
export function sceneZonesToBattle(zones: SceneEffectZone[] | undefined, dims?: MapDims): BattleZone[] {
  return structuredClone((zones ?? []).filter((z) => !isDescriptiveZone(z))).map((z) => ({ // #2097
    id: z.id,
    label: z.label,
    tiles: clampZoneTiles(sceneZoneTiles(z), dims),
    rounds: 1,
    permanent: true,
    blocksLoS: z.blocksLoS,
    onCross: z.onCross,
    perRound: z.perRound && { kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops: z.perRound } },
    barrier: z.barrier,
    crossTest: z.crossTest,
    rendu: z.rendu,
  }));
}

/** Cases d'un combattant `mover` BLOQUÉES par les barrières actives (`battle.zones[].barrier`) :
 *  une barrière sans `blockGroups` bloque tout le monde ; sinon seulement les Groupes correspondants
 *  (groupMatch), lus en direct par `groupesDe` ; un mover inconnu est bloqué par prudence quand un
 *  filtre existe, et celui qui n'est pas à l'altitude de la zone n'est pas bloqué (LDB 85 l.437). Injecté dans `occupied()` → respecté par TOUT déplacement. */
export function barrierTilesFor(zones: BattleZone[] | undefined, mover: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): PartDeZone[] {
  const out: PartDeZone[] = [];
  for (const z of zones ?? []) {
    if (!z.barrier || (mover && (z.altitude ?? 0) !== (mover.altitude ?? 0))) continue;
    if (z.gate && (!mover || !zoneTargets(z, mover, cat))) continue;
    if (mover && zoneSansEffetSur(z, mover, cat)) continue; // VDM 10 l.520
    const filter = z.barrier.blockGroups;
    const blocks = !filter?.length || !mover || filter.some((g) => groupMatch(g, groupesDe(mover)));
    if (blocks) out.push(...z.tiles);
  }
  return out;
}

/** L'épaisseur (m) d'un mur de zone. LDB 48 l.286 */
const EPAISSEUR_D_UN_MUR_M = 1;

/** Cases d'un MUR (Mur de feu, LDB 47 : « épais de 1 mètre ») : segment PERPENDICULAIRE à l'axe
 *  lanceur→centre, centré sur `center`, de `lengthTiles` cases (épaisseur 1 case). Lanceur sur
 *  le centre (axe nul) : mur horizontal par défaut. `z` propagé sur chaque case (défaut absent/0,
 *  byte-identique sans lui) — même patron que `discTiles`/`zoneAreaTiles`. À une échelle continue, la bande d'un mètre
 *  d'épaisseur, droite au plus juste sur l'axe. LDB 48 l.286 */
export function wallTiles(from: PiedPose, center: PiedPose, lengthTiles: number, z?: number, echelle?: Echelle): PartDeZone[] {
  if (estContinue(echelle)) {
    const dx = center.x - from.x, dy = center.y - from.y, l = Math.hypot(dx, dy), u = l ? { x: -dy / l, y: dx / l } : { x: 1, y: 0 };
    const bout = (s: number) => ({ x: center.x + s * u.x * lengthTiles / 2, y: center.y + s * u.y * lengthTiles / 2 });
    return [{ ...ancreDePart({ ...center, ...bout(-1) }, z), forme: { kind: 'ligne', longueur: lengthTiles, largeur: porteeEnCases(EPAISSEUR_D_UN_MUR_M, echelle) }, vers: bout(1) }];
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

/** Une bande droite large de `metres`, d'un bord à l'autre de `scene` le long de `cap`, un cap cardinal, centrée sur `centre` :
 *  des murs de zone jointifs (`wallTiles`). ADE II 08 l.319 */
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

/** L'entrée du journal du déplacement de la zone `z`, de `metres` vers `cap`, `null` sur place. VDM 02 l.79-97 */
export const entreeDeDeplacement = (z: BattleZone, cap: Dir8 | null, metres: number): EntreeDuJournal =>
  ({ sorte: 'zone', zone: sourceDuLot(z), issue: 'deplacee', deplacement: cap && { cap, metres } });

/** L'entrée du journal de la zone `z` posée, dissipée ou tombée. */
export const entreeDeZone = (z: BattleZone, issue: 'posee' | 'dissipee' | 'tombee'): EntreeDuJournal =>
  issue !== 'posee'
    ? { sorte: 'zone', zone: sourceDuLot(z), issue }
    : { sorte: 'zone', zone: sourceDuLot(z), issue, rounds: z.rounds, ...(z.blocksLoS ? { bloqueLaVue: true } : {}) };

/** TTL : décrémente les zones temporaires d'un Round, dissipe celles à 0, dont `journal` dit la fin. Les zones PERMANENTES
 *  (pièges authorés) sont conservées telles quelles — pas de décompte, pas de dissipation. */
export function decayZones(zones: BattleZone[] | undefined): { zones: BattleZone[]; journal: EntreeDuJournal[] } {
  const next = (zones ?? []).map((z) => (z.permanent ? z : { ...z, rounds: z.rounds - 1 }));
  const journal = next.filter((z) => !z.permanent && !z.impact && !z.arrivee && z.rounds <= 0).map((z) => entreeDeZone(z, 'dissipee'));
  return { zones: next.filter((z) => z.permanent || z.impact || z.arrivee || z.rounds > 0), journal };
}

/** Ce que la zone `z` dit d'elle à ses effets sur `vise`, l'un des `presents` : son libellé, son entité, et le DR du
 *  lancer qui l'a posée tel que `vise` le subit, et sa Localisation. LDB 46 l.101 ; LDB 85 l.302 ; LDB 10 l.1026 ; LDB 48 l.286 */
export const ctxDuPoseur = (z: BattleZone, vise: Combatant, presents: Combatant[], cat: Catalogue): Pick<OpsCtx, 'label' | 'source' | 'drDIncantation' | 'location'> => {
  const subi = { domainId: z.domainId, family: z.source?.kind === 'sort' ? entreeDe('spells', z.source.id, cat)?.family : undefined };
  return {
    label: z.label, ...(z.source ? { source: z.source } : {}), ...(z.location ? { location: z.location } : {}),
    ...(z.drDIncantation === undefined ? {} : { drDIncantation: spellSLFor(z.drDIncantation, vise, zoneTalentSpellDRMod(presents, cat, subi), cat, subi) }),
  };
};

/** Ce qu'une zone fait à `cible` : le Flow à jouer dans le contexte de son poseur (`jouerLaPriseDeZone`,
 *  `noyau/combat/triggeredTest.ts`), ou la raison qui l'en laisse indemne. */
export type PriseDeZone = {
  zone: BattleZone; cible: Combatant; caster?: Combatant; flow: Flow;
  ctx: ReturnType<typeof ctxDuPoseur> & Pick<OpsCtx, 'drDOption' | 'centreDeZone' | 'defaultDurationRounds' | 'sourceSpellId'>;
  sansEffet?: Extract<RaisonSansObjet, { motif: 'immuniteAuxSorts' }>;
};

/** Traversée : ce que la zone `z` fait à `mover` dont le `corps` la traverse par son CHEMIN (`zoneTraversee`), une fois par
 *  déplacement (« quiconque traverse le mur »), le Test qui la garde d'abord ; `null` : elle ne le prend pas. PUR. LDB 48 l.286, l.749 */
export function priseDeLaTraversee(
  z: BattleZone, mover: Combatant, path: Pt[], resolveCaster: (id: string) => Combatant | undefined, scene: Scene | null = null,
  cat: Catalogue = catalogueDuProcessus(), corps: CorpsDeZone = mover,
): PriseDeZone | null {
  if (mover.dead || isOutOfAction(mover, cat) || (!z.onCross?.length && !z.crossTest) || !zoneTargets(z, mover, cat) || !zoneTraversee(z, corps, path, scene, cat)) return null;
  const sansEffet = zoneSansEffetSur(z, mover, cat);
  const effet: Flow = z.onCross?.length ? { kind: 'effet', effet: { type: 'ops', ops: z.onCross, on: 'target' } } : EMPTY_FLOW;
  return {
    zone: z, cible: mover, ...(z.casterId ? { caster: resolveCaster(z.casterId) } : {}), ctx: ctxDuPoseur(z, mover, [mover], cat),
    flow: z.crossTest ? { kind: 'test', test: z.crossTest, reussite: EMPTY_FLOW, echec: effet } : effet, ...(sansEffet ? { sansEffet } : {}),
  };
}

/** L'étiquette du Sort lancé qui a posé la zone `z` ; `undefined` pour toute autre. VDM 08 l.374 ; VDM 09 l.303 */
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
 *  (`perRound`) et à chacun de ceux qui en voient le milieu (`quiLaVoit`, `voit`). PUR.
 *  LDB 85 l.302 ; LDB 10 l.1026 ; VDM 10 l.278 ; EDOC 13 l.321-325 ; VDM 08 l.374 ; VDM 09 l.303 */
export function prisesDuRound(
  z: BattleZone, combatants: Combatant[], scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus(),
  voit: (c: Combatant, p: PoseDeZone['centre']) => boolean = () => false,
): PriseDeZone[] {
  const { perRound, duLanceur, quiLaVoit } = z;
  const option = z.drDOption !== undefined ? { drDOption: z.drDOption } : {};
  const caster = z.casterId ? combatants.find((c) => c.id === z.casterId) : undefined;
  const milieu = duLanceur || quiLaVoit ? milieuDeLaZone(z) : undefined;
  const prises = (flow: Flow, vises: Combatant[], plus: Partial<PriseDeZone['ctx']> = {}): PriseDeZone[] =>
    vises.map((cible) => ({ zone: z, cible, caster, flow, ctx: { ...ctxDuPoseur(z, cible, vises, cat), ...plus } }));
  const concernes = (dedans: (c: Combatant) => boolean): Combatant[] => combatants.filter((c) =>
    !c.dead && !isOutOfAction(c, cat) && dedans(c) && zoneTargets(z, c, cat, caster) && !zoneSansEffetSur(z, c, cat));
  return [
    ...(duLanceur && caster ? prises(duLanceur, [caster], {
      ...(milieu ? { centreDeZone: milieu } : {}), defaultDurationRounds: z.rounds, ...option,
      ...(z.source?.kind === 'sort' ? { sourceSpellId: z.source.id } : {}),
    }) : []),
    ...(perRound ? prises(perRound, concernes((c) => zoneCovers(z, c, scene, cat))) : []),
    ...(quiLaVoit && milieu ? prises(quiLaVoit, concernes((c) => voit(c, milieu)), option) : []),
  ];
}

/** La zone posée en `centre`, et sa jumelle devant `lanceur` du côté du centre, chacune la porte de l'autre pour qui n'y est pas déjà. TOS 28 l.31-33 */
export function portesJumelles(zone: BattleZone, centre: Pt, lanceur: Pt, idNeuf: () => string, combatants: readonly Combatant[], scene: Scene | null, cat: Catalogue): [BattleZone, BattleZone] {
  const rayon = Math.max(...zone.tiles.map((t) => (t.forme?.kind === 'disque' ? t.forme.rayon : chebyshev(t, centre))));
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

/** Longueur d'un mur en mètres : base + extension « +X m par +N DR » (Mur de feu, LDB 47). */
export function resolveZoneMeters(
  base: FormuleSansTirage,
  perSL: FormuleParDR | undefined,
  ref: Combatant,
  drs: DrsDuCtx,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  return Math.max(0, valeurSansTirage(base, ref, cat)) + quantiteParDR(perSL, drs, ref, cat);
}
