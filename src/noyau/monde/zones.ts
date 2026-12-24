/**
 * Zones persistantes de bataille (Jalon 2.6 L11) : une zone = des cases + un TTL en Rounds + des effets optionnels :
 *  - `blocksLoS`   : bloque la Ligne de Vue (fumée du Souffle (Fumée), RAW LDB 85) ;
 *  - `onCross`     : appliqué à quiconque TRAVERSE une case de la zone en se déplaçant
 *                    (Mur de feu, LDB 47 : « Quiconque traverse le mur de feu ») ;
 *  - `perRound`    : appliqué à quiconque est DANS la zone au franchissement de Round
 *                    (Grands feux d'U'Zhul, LDB 47 : « au début d'un Round »).
 * Le TTL est décrémenté à chaque frontière de Round (dissipation à 0). La TÉLÉPORTATION ne « traverse » pas
 * (apparition — exempte d'onCross).
 */
import type { Pt } from './path';
import { type Echelle, echelleDe, estContinue, sceneMetresPerTile } from '../../geometry/grid';
import { cordeDuDisque, cordesDuContour } from '../../geometry/contour';
import { bande, entrePoints } from './batiment/plan';
import { coteDuPied, memeNiveau, type CorpsEnPlace, type PiedPose } from './espaceDeLaScene';
import { METRES_PER_LEVEL } from './relief';
import type { Cordes, Voile } from './regard';
import { spellSLFor, zoneTalentSpellDRMod, type FormeDeZdE } from '../../engine/magic';
import type { CastResult } from '../../engine/magic';
import type { SpellData } from '../../data';
import { chebyshev, porteeEnCases } from '../../engine/grid';
import type { AireDEffet, Combatant, EffectSource } from '../../engine/types';
import type { FormuleSansTirage, GameOp, PerSL, RaisonSansObjet } from '../../engine/ops';
import { type OpsCtx } from '../../engine/ops';
import { slBonus, valeurSansTirage, type DrsDuCtx } from '../../engine/formule';
import { evalCondition, type Condition, type Flow, type FlowTest } from '../../engine/flowCore';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { garanti } from '../../lib/garanti';
import { combatConditionCtx } from '../combat/flowEval';
import { isDescriptiveZone, type Scene, type ZoneArea, type SceneEffectZone } from './scene';
import { isOutOfAction } from '../../engine/conditions';
import { groupMatch, groupesDe } from '../../engine/groups';
import { immuneToSpellDomain } from '../../engine/traits/dispatch';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { EntreeDuJournal } from '../../engine/journal';
import { sourceDuLot } from '../../engine/faits';

/** Une part de zone : une case, ou la forme exacte qu'une échelle continue donne à la zone, ancrée au centre de son disque
 *  ou au départ de sa ligne, qui va `vers` un point. */
export type PartDeZone = PiedPose & { forme?: Exclude<FormeDeZdE, { kind: 'mur' }>; vers?: Pt };

export interface BattleZone {
  /** id STABLE de la zone authoree (`SceneEffectZone.id`), propage par `sceneZonesToBattle` — identite
   *  de la zone la ou `label` est de l'AFFICHAGE (#598). Une zone d'impact differe porte le sien. Absent = zone creee au RUNTIME (op `zone`
   *  d'un sort) : les consommateurs retombent sur la position dans `battle.zones`, jamais sur le libelle. */
  id?: string;
  label: string;
  tiles: PartDeZone[];
  /** Rounds restants (décrément à la frontière de Round, dissipation à 0). */
  rounds: number;
  /** Zone PERMANENTE (piège/hasard authoré dans la scène) : ignore le TTL — ne se dissipe jamais. */
  permanent?: boolean;
  blocksLoS?: boolean;
  /** Effets appliqués par `applyOps` (vocabulaire unique) : `onCross` à la traversée, `perRound` au
   *  franchissement de Round pour les occupants. Mitigation/État/soin = des `GameOp` (cf. `op:'zone'`). */
  onCross?: GameOp[];
  perRound?: GameOp[];
  /** GATE de Test à la TRAVERSÉE (Forêt d'épines, LDB 48 l.749 : « quiconque tente de traverser… sans
   *  posséder le Talent Magie des Arcanes (Vie) doit réussir un Test d'Agilité Difficile »). Résolu
   *  CADENCE-AWARE (`jouerLaPriseDeZone`) AVANT `onCross` : succès → `onCross`
   *  sauté ; `gate` de `FlowTest` porte l'exemption (Condition `not/has talent`) ; absent → `onCross`
   *  inconditionnel (Mur de feu). */
  crossTest?: Omit<FlowTest, 'ou'> & { ou?: never };
  /** L'échec au `crossTest` arrête devant la zone : le Test précède le Mouvement voulu (`retenuParUnTest`), et une zone
   *  non franchie barre la route (`barre`). LDB 42 l.116 ; CRB 067 l.101 */
  arrete?: true;
  /** BARRIÈRE : les cases sont infranchissables pour les créatures gatées (cf. `SceneEffectZone.barrier`) —
   *  injectées dans `occupied()`, donc respectées par TOUT déplacement (joueur, IA, poussée, téléport). `enferme` : qui
   *  s'y trouve n'en sort pas. CRB 071 l.111 ; CRB 073 l.41 */
  barrier?: { blockGroups?: string[]; enferme?: true };
  /** Qui la barrière arrête, à défaut tous. LDB 48 l.387-393 ; CRB 071 l.422 */
  gate?: Condition;
  /** Qui la zone touche de `perRound` et de `dedans`, à défaut `gate`. CRB 072 l.146 */
  affects?: Condition;
  /** Ce qu'elle joue sur qui s'y trouve à sa pose ou y entre, et de nouveau à chaque Round, ou à sa fin seule,
   *  avec `chaqueRound` (`suivreLesZones`, `rejouerLesZones`). CRB 070 l.565 ; CRB 072 l.19, l.146 ; CRB 074 l.27 */
  dedans?: Extract<GameOp, { op: 'zone' }>['dedans'];
  /** L'aire de `dedans`, hors de laquelle finit ce qu'elle a posé (`OpsCtx.aire`). */
  aire?: AireDEffet;
  /** Les corps que `dedans` tient pour présents, par id. */
  presents?: string[];
  /** Le dernier Round où `dedans` a joué sur chaque corps, par id : une fois par Round. CRB 074 l.27 */
  touches?: Record<string, number>;
  /** Le Sort qui la pose, pour la Dissipation. LDB 46 l.158-162 */
  sourceSpell?: OpsCtx['sourceSpell'];
  /** Aucun gain de Corruption pour les occupants tant que la zone est active (Protection de Phâ). */
  noCorruption?: boolean;
  /** Référent des formules de l'effet (« votre BFM » = le lanceur) — résolu à l'application. */
  casterId?: string;
  /** DR obtenu au Test d'Incantation qui a posé la zone, que son `perRound` lit réduit pour chaque occupant (`spellSLFor`) ;
   *  absent d'une zone de scène. VDM 10 l.278 ; LDB 85 l.302 */
  drDIncantation?: DrsDuCtx['drDIncantation'];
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
  /** Le Projectile magique qui tombe quand la zone s'épuise : elle demeure jusqu'à lui. LDB 48 l.147-149 ; CRB 071 l.237-239 */
  impact?: ImpactEnAttente;
  /** Qui surgit à la case de la zone quand elle s'épuise. LDB 48 l.725 ; CRB 071 l.319 */
  arrivee?: Teleportation;
}

/** La téléportation du combattant `id` par l'op `op`, que nomme `label`. LDB 47 l.517 ; LDB 48 l.679, l.725 ; CRB 071 l.319, l.563 */
export interface Teleportation {
  id: string;
  op: Extract<GameOp, { op: 'teleport' }>;
  label: string;
  source?: EffectSource;
}

/** Un Projectile magique à impact différé, en donnée : le point visé, le sort et son lancer figé, la forme de sa Zone et
 *  ce que la Surincantation lui a versé. CRB 071 l.237-239 */
export interface ImpactEnAttente {
  centre: Pt;
  forme: FormeDeZdE;
  spell: SpellData;
  res: CastResult;
  critWound: boolean;
  overcastDamageSteps: number;
  overcastDurationSteps: number;
  drDOption: number;
  sourceSpell?: OpsCtx['sourceSpell'];
}

/** `cond` de la zone `z` tient-elle pour `c`, devant son lanceur ? Absente, elle tient. LDB 50 l.57 */
const tientPour = (cond: Condition | undefined, z: BattleZone, c: Combatant, combatants: readonly Combatant[], cat: Catalogue): boolean =>
  !cond || evalCondition(cond, combatConditionCtx(c, { caster: combatants.find((x) => x.id === z.casterId), catalogue: cat }), cat);

/** La zone `z` touche-t-elle `c` de ses effets (`affects`, à défaut `gate`) ? LDB 48 l.387-393 ; CRB 072 l.146 */
export const zoneTouche = (z: BattleZone, c: Combatant, combatants: readonly Combatant[], cat: Catalogue): boolean =>
  !c.dead && !isOutOfAction(c, cat) && tientPour(z.affects ?? z.gate, z, c, combatants, cat) && !zoneSansEffetSur(z, c, cat);

/** Pourquoi la zone est sans effet sur `c` : posée par un Sort d'un Domaine auquel il est immunisé
 *  (`immuneToSpellDomain`) ; `null` sinon. SEUL prédicat de la traversée, du Test de traversée et du Round.
 *  VDM 13 l.24, l.61 ; ZI 08 l.28 */
export const zoneSansEffetSur = (z: BattleZone, c: Combatant, cat: Catalogue = catalogueDuProcessus()): Extract<RaisonSansObjet, { motif: 'immuniteAuDomaine' }> | null =>
  z.source?.kind === 'sort' && immuneToSpellDomain(c.traits, z.domainId?.id, cat)
    ? { motif: 'immuniteAuDomaine', sort: z.source.id } : null;

/** `tiles` couvrent-elles le point `p`, à son étage : la case de `p`, ou une forme où tombe `p`, au même niveau de `scene`
 *  (`memeNiveau`) ? */
export const casesCouvrent = (tiles: readonly PartDeZone[], p: PiedPose, scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus()): boolean =>
  tiles.some((t) => t.forme ? dansLaForme(t, p) && memeNiveau(scene, t, p, cat) : t.x === p.x && t.y === p.y && (t.z ?? 0) === (p.z ?? 0));

export const zoneCovers = (z: BattleZone, p: PiedPose, scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus()): boolean => casesCouvrent(z.tiles, p, scene, cat);

/** Le chemin `path` passe-t-il dans la zone : par l'un de ses points, ou par un trajet entre deux d'entre eux qui en coupe
 *  une forme ? LDB 48 l.286 */
export const zoneTraversee = (z: BattleZone, path: readonly PiedPose[], scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus()): boolean =>
  path.some((p) => zoneCovers(z, p, scene, cat)) || path.slice(1).some((b, i) => z.tiles.some((t) =>
    t.forme && cordesDeLaPart(t)(path[i], b).length > 0 && [path[i], b].some((p) => memeNiveau(scene, t, p, cat))));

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

/** Cases bloquant la Ligne de Vue (toutes zones opaques confondues). */
export const losBlockingTiles = (zones: BattleZone[] | undefined): PartDeZone[] =>
  (zones ?? []).filter((z) => z.blocksLoS).flatMap((z) => z.tiles);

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

/** Le point `p` est-il dans la forme de `t`, bords compris ? La ligne commence devant son origine. */
function dansLaForme(t: PartDeZone, p: Pt): boolean {
  if (t.forme?.kind === 'disque') return Math.hypot(p.x - t.x, p.y - t.y) <= t.forme.rayon + EPSILON;
  const axe = t.forme && t.vers && surLAxe(p, t, t.vers);
  return !!axe && axe.projection > EPSILON && axe.projection <= t.forme!.longueur + EPSILON && axe.distanceALAxe <= t.forme!.largeur / 2 + EPSILON;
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
    perRound: z.perRound,
    barrier: z.barrier,
    crossTest: z.crossTest,
    rendu: z.rendu,
  }));
}

/** Ce que les barrières lisent du combat : la scène, ses corps, et les Tests de traversée réussis ou ratés à ce Tour. */
export interface MondeDesBarrieres {
  scene?: Scene | null;
  combatants?: readonly Combatant[];
  mouvementsEprouves?: MouvementsEprouves;
  /** Le déplacement est subi, ou ne demande aucun Test : une zone qui `arrete` y barre la route. */
  sansTest?: boolean;
}

/** Par Test du Mouvement déjà jeté à ce Tour (`cleDeTraversee`), son issue. LDB 42 l.116 ; CRB 067 l.55, l.101 ; CRB 071 l.547 */
export type MouvementsEprouves = Readonly<Record<string, 'passe' | 'rate'>>;

/** La clé du Test de traversée de `z` par `c`. */
export function cleDeTraversee(z: BattleZone, c: Combatant): string {
  const id = garanti(z.id, c.id, 'id de la zone qui arrête');
  return `zone:${id}@${c.id}`;
}

/** Le Test de traversée de `z` s'impose-t-il à `c` (`resoudreFlowTest`) ? LDB 48 l.749 ; LDB 42 l.116 */
export const traverseeATester = (z: BattleZone, c: Combatant, combatants: readonly Combatant[], cat: Catalogue): boolean =>
  !!z.crossTest && !zoneSansEffetSur(z, c, cat)
  && resoudreFlowTest(z.crossTest, { cc: combatConditionCtx(c, { caster: combatants.find((x) => x.id === z.casterId), catalogue: cat }), catalogue: cat, sujet: c }).joue;

/** La zone `z` barre-t-elle la route à `c` : sa barrière l'arrête, ou il n'a pas réussi le Test qui l'ouvre ? */
function barre(z: BattleZone, c: Combatant, { combatants = [], mouvementsEprouves, sansTest }: MondeDesBarrieres, cat: Catalogue): boolean {
  if (z.barrier && tientPour(z.gate, z, c, combatants, cat)) {
    const filtre = z.barrier.blockGroups;
    if (!filtre?.length || filtre.some((g) => groupMatch(g, groupesDe(c)))) return true;
  }
  if (!z.arrete) return false;
  const issue = mouvementsEprouves?.[cleDeTraversee(z, c)];
  return issue !== 'passe' && (issue === 'rate' || !!sansTest) && traverseeATester(z, c, combatants, cat);
}

/** Les barrières que rencontre `mover`, et de quel côté : il est dehors, ou dedans une zone qui `enferme`. Une monture porte
 *  son cavalier : ce qui arrête l'un arrête les deux. Qui se tient dans une zone qui n'enferme pas en sort. Sans `mover`
 *  connu, les barrières sans `gate`, par prudence. LDB 48 l.387 ; LDB 50 l.57 ; CRB 071 l.111, l.422 */
export function barrieresDevant(zones: BattleZone[] | undefined, mover: Combatant | undefined, monde: MondeDesBarrieres = {}, cat: Catalogue = catalogueDuProcessus()): { zone: BattleZone; cote: 'dehors' | 'dedans' }[] {
  const couple = mover ? [mover, ...(monde.combatants ?? []).filter((c) => c.id === mover.riderId || c.id === mover.mountId)] : [];
  return (zones ?? []).flatMap((zone): { zone: BattleZone; cote: 'dehors' | 'dedans' }[] => {
    if (!zone.barrier && !zone.arrete) return [];
    if (!mover) return zone.barrier && !zone.gate ? [{ zone, cote: 'dehors' }] : [];
    if (!couple.some((c) => barre(zone, c, monde, cat))) return [];
    if (!mover.pos || !zoneCovers(zone, mover.pos, monde.scene, cat)) return [{ zone, cote: 'dehors' }];
    return zone.barrier?.enferme ? [{ zone, cote: 'dedans' }] : [];
  });
}

/** Les cases que les barrières (`barrieresDevant`) ferment à `mover`. Injectées dans `occupied()` : tout déplacement les
 *  respecte. Enfermé, toute case de la scène hors de la zone lui est fermée. */
export function barrierTilesFor(zones: BattleZone[] | undefined, mover: Combatant | undefined, cat: Catalogue = catalogueDuProcessus(), monde: MondeDesBarrieres = {}): PartDeZone[] {
  const { scene } = monde;
  return barrieresDevant(zones, mover, monde, cat).flatMap(({ zone, cote }) => {
    if (cote === 'dehors') return zone.tiles;
    if (!scene || estContinue(echelleDe(scene))) return [];
    return scene.layers.flatMap(({ z }) => Array.from({ length: scene.dimensions.w * scene.dimensions.h }, (_, i): PartDeZone => ({ x: i % scene.dimensions.w, y: Math.floor(i / scene.dimensions.w), ...(z ? { z } : {}) })))
      .filter((p) => !zoneCovers(zone, p, scene, cat));
  });
}

/** Le rayon d'arrêt (m) d'un jalon de barrière et l'écart entre deux, plus court que son diamètre : nul centre ne passe entre. */
const JALON_M = 0.5;
const ECART_DES_JALONS_M = 0.6;

/** Au déplacement libre, les corps que les barrières (`barrieresDevant`) opposent au centre d'un corps de rayon `rayonM` : un
 *  disque plein à qui est dehors, un cercle de jalons à qui il enferme, une rangée le long d'un mur. LDB 48 l.387 ;
 *  CRB 067 l.101 ; CRB 071 l.111 */
export function corpsDesBarrieres(zones: BattleZone[] | undefined, mover: Combatant, rayonM: number, monde: MondeDesBarrieres & { scene: Scene }, cat: Catalogue): CorpsEnPlace[] {
  const mpt = sceneMetresPerTile(monde.scene);
  const jalon = (t: PartDeZone, x: number, y: number): CorpsEnPlace => ({ p: { ...ancreDePart(t), x, y }, rayonM: JALON_M - rayonM });
  return barrieresDevant(zones, mover, monde, cat).flatMap(({ zone, cote }) => zone.tiles.flatMap((t): CorpsEnPlace[] => {
    if (t.forme?.kind === 'disque') {
      if (cote === 'dehors') return [{ p: t, rayonM: t.forme.rayon * mpt - rayonM }];
      const rayon = t.forme.rayon + JALON_M / mpt, n = Math.ceil(2 * Math.PI * rayon * mpt / ECART_DES_JALONS_M);
      return Array.from({ length: n }, (_, i) => jalon(t, t.x + rayon * Math.cos(2 * Math.PI * i / n), t.y + rayon * Math.sin(2 * Math.PI * i / n)));
    }
    const { forme, vers } = t, l = vers ? Math.hypot(vers.x - t.x, vers.y - t.y) : 0;
    if (forme?.kind !== 'ligne' || !vers || !l) return [];
    const n = Math.ceil(forme.longueur * mpt / ECART_DES_JALONS_M), pas = forme.longueur / n / l;
    return Array.from({ length: n + 1 }, (_, i) => jalon(t, t.x + (vers.x - t.x) * pas * i, t.y + (vers.y - t.y) * pas * i));
  }));
}

/** `mover` posé en `p` a-t-il passé une barrière qui l'arrête (`barrieresDevant`) sans la traverser, comme on se téléporte ?
 *  LDB 48 l.387 ; CRB 071 l.111 */
export const passeUneBarriere = (zones: BattleZone[] | undefined, mover: Combatant, p: Pt, monde: MondeDesBarrieres, cat: Catalogue): boolean =>
  barrieresDevant(zones, mover, monde, cat).some(({ zone, cote }) => zoneCovers(zone, p, monde.scene, cat) === (cote === 'dehors'));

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

/** L'entrée du journal de la zone `z` posée ou dissipée. */
export const entreeDeZone = (z: BattleZone, issue: 'posee' | 'dissipee'): EntreeDuJournal =>
  issue === 'dissipee'
    ? { sorte: 'zone', zone: sourceDuLot(z), issue }
    : { sorte: 'zone', zone: sourceDuLot(z), issue, rounds: z.rounds, ...(z.blocksLoS ? { bloqueLaVue: true } : {}) };

/** TTL : décrémente les zones temporaires d'un Round, dissipe celles à 0, dont `journal` dit la fin. Les zones PERMANENTES
 *  (pièges authorés) sont conservées telles quelles — pas de décompte, pas de dissipation. */
export function decayZones(zones: BattleZone[] | undefined): { zones: BattleZone[]; journal: EntreeDuJournal[] } {
  const next = (zones ?? []).map((z) => (z.permanent ? z : { ...z, rounds: z.rounds - 1 }));
  const journal = next.filter((z) => !z.permanent && !z.impact && !z.arrivee && z.rounds <= 0).map((z) => entreeDeZone(z, 'dissipee'));
  return { zones: next.filter((z) => z.permanent || z.impact || z.arrivee || z.rounds > 0), journal };
}

/** Ce qu'une zone fait à `cible` : ses ops, à jouer (`jouerLaPriseDeZone`, `noyau/combat/triggeredTest.ts`), ou la raison
 *  qui l'en laisse indemne. */
export type PriseDeZone = {
  zone: BattleZone; cible: Combatant; caster?: Combatant;
  ops: GameOp[]; test?: BattleZone['crossTest']; drDIncantation?: DrsDuCtx['drDIncantation'];
  /** Le Flow de `dedans`, et combien dure ce qu'il pose, absent d'une zone permanente. */
  dedans?: { flow: Flow; duree?: Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'> };
  sansEffet?: Extract<RaisonSansObjet, { motif: 'immuniteAuDomaine' }>;
};

/** Traversée : ce que la zone `z` fait à `mover` dont le CHEMIN la traverse (`zoneTraversee`), une fois par déplacement
 *  (« quiconque traverse le mur ») ; `null` : elle ne le prend pas. PUR. */
export function priseDeLaTraversee(
  z: BattleZone, mover: Combatant, path: Pt[], resolveCaster: (id: string) => Combatant | undefined, scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus(),
): PriseDeZone | null {
  if (mover.dead || isOutOfAction(mover, cat) || z.arrete || (!z.onCross?.length && !z.crossTest) || !zoneTraversee(z, path, scene, cat)) return null;
  const sansEffet = zoneSansEffetSur(z, mover, cat);
  return {
    zone: z, cible: mover, ops: z.onCross ?? [], ...(z.casterId ? { caster: resolveCaster(z.casterId) } : {}),
    ...(z.crossTest ? { test: z.crossTest } : {}), ...(sansEffet ? { sansEffet } : {}),
  };
}

/** Franchissement de Round : ce que le `perRound` de la zone `z` fait à chaque combattant qui s'y trouve (« Quiconque se
 *  trouve dans la Zone d'Effet au début d'un Round »). PUR. LDB 85 l.302 ; LDB 10 l.1026 */
export function prisesDuRound(z: BattleZone, combatants: Combatant[], scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus()): PriseDeZone[] {
  const ops = z.perRound;
  if (!ops?.length) return [];
  const caster = z.casterId ? combatants.find((c) => c.id === z.casterId) : undefined;
  const occupants = combatants.filter((c) =>
    c.pos && zoneCovers(z, c.pos, scene, cat) && zoneTouche(z, c, combatants, cat));
  const zoneTalentMod = zoneTalentSpellDRMod(occupants, cat);
  return occupants.map((cible) => ({
    zone: z, cible, caster, ops, ...(z.drDIncantation === undefined ? {} : { drDIncantation: spellSLFor(z.drDIncantation, cible, zoneTalentMod, cat) }),
  }));
}

/** Longueur d'un mur en mètres : base + extension « +X m par +N DR » (Mur de feu, LDB 47). */
export function resolveZoneMeters(
  base: FormuleSansTirage,
  perSL: { every: number; metersFormula: FormuleSansTirage; de?: PerSL['de'] } | undefined,
  ref: Combatant,
  drs: DrsDuCtx,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const m = Math.max(0, valeurSansTirage(base, ref, cat));
  return perSL ? m + slBonus(drs, { every: perSL.every, amount: 1, de: perSL.de }) * Math.max(0, valeurSansTirage(perSL.metersFormula, ref, cat)) : m;
}
