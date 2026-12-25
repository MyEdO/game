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
import { type Echelle, echelleDe, estContinue } from '../../geometry/grid';
import { cordeDuDisque, cordesDuContour } from '../../geometry/contour';
import { bande, entrePoints } from './batiment/plan';
import { coteDuPied, memeNiveau, type PiedPose } from './espaceDeLaScene';
import { METRES_PER_LEVEL } from './relief';
import type { Cordes, Voile } from './regard';
import { spellSLFor, zoneTalentSpellDRMod, type FormeDeZdE } from '../../engine/magic';
import type { CastResult } from '../../engine/magic';
import type { SpellData } from '../../data';
import { chebyshev, porteeEnCases } from '../../engine/grid';
import type { Combatant, EffectSource } from '../../engine/types';
import type { FormuleSansTirage, GameOp, PerSL, RaisonSansObjet } from '../../engine/ops';
import { type OpsCtx } from '../../engine/ops';
import { slBonus, valeurSansTirage, type DrsDuCtx } from '../../engine/formule';
import type { FlowTest } from '../../engine/flowCore';
import { isDescriptiveZone, type Scene, type ZoneArea, type SceneEffectZone } from './scene';
import { isOutOfAction } from '../../engine/conditions';
import { effectivelyHostile } from '../../engine/relations';
import { isProfane } from '../../engine/corruption';
import { groupMatch, groupesDe } from '../../engine/groups';
import { immuniseAuSort } from '../../engine/traits/dispatch';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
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
  /** BARRIÈRE : les cases sont infranchissables pour les créatures gatées (cf. `SceneEffectZone.barrier`) —
   *  injectées dans `occupied()`, donc respectées par TOUT déplacement (joueur, IA, poussée, téléport). */
  barrier?: { blockGroups?: string[] };
  /** GATE de la zone : les seuls profanes (barrière et `perRound`, LDB 48 l.387/393), ou les seuls adversaires de son
   *  lanceur (`perRound`, TOS 28 l.89). */
  gate?: Extract<GameOp, { op: 'zone' }>['gate'];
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
  /** Le Sort qui frappe tout ce que la zone balaie quand elle se déplace. VDM 02 l.76-97 */
  errance?: SortErrant;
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
}

/** Un Projectile magique à impact différé, en donnée : le point visé, le sort et son lancer figé, la forme de sa Zone et
 *  ce que la Surincantation lui a versé. CRB 071 l.237-239 */
export interface ImpactEnAttente extends SortEnAttente {
  forme: FormeDeZdE;
}

/** Un Sort lancé qui frappera depuis `centre`, son lancer figé en donnée. CRB 071 l.237-239 ; VDM 02 l.76-97 */
export interface SortEnAttente {
  centre: Pt;
  spell: SpellData;
  res: CastResult;
  margeSurLeNi: number;
  critWound: boolean;
  overcastDamageSteps: number;
  overcastDurationSteps: number;
  drDOption: number;
  sourceSpell?: OpsCtx['sourceSpell'];
}

/** Le Sort d'une zone qui se déplace : le rayon de son disque en cases, l'id de la table de ses mouvements, et le Round du
 *  lancer, où sa trajectoire l'a déjà déplacée. VDM 02 l.78, l.82 */
export interface SortErrant extends SortEnAttente {
  rayon: number;
  table: string;
  roundDeTrajectoire?: number;
}

/** Le combattant `mover` est-il GATÉ par la zone `z` de `caster` (ciblé par sa barrière / son `perRound`, `gate`) ? Sans
 *  gate → tout le monde. LDB 48 l.387/393 ; TOS 28 l.89 */
const zoneTargets = (z: BattleZone, mover: Combatant, cat: Catalogue, caster?: Combatant): boolean =>
  z.gate === 'adversaire' ? !!caster && effectivelyHostile(mover, caster) : z.gate !== 'profane' || isProfane(mover, cat);

/** Pourquoi la zone est sans effet sur `c` : posée par un Sort auquel il est immunisé (`immuniseAuSort`) ; `null` sinon.
 *  SEUL prédicat de la traversée, du Test de traversée et du Round. VDM 13 l.24, l.61 ; ZI 08 l.28 ; RM 06 l.119-121 */
export const zoneSansEffetSur = (z: BattleZone, c: Combatant, cat: Catalogue = catalogueDuProcessus()): Extract<RaisonSansObjet, { motif: 'immuniteAuxSorts' }> | null =>
  z.source?.kind === 'sort' && immuniseAuSort(c.traits, { family: entreeDe('spells', z.source.id, cat)?.family, domaine: z.domainId?.id }, cat)
    ? { motif: 'immuniteAuxSorts', sort: z.source.id } : null;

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

/** Cases d'un combattant `mover` BLOQUÉES par les barrières actives (`battle.zones[].barrier`) :
 *  une barrière sans `blockGroups` bloque tout le monde ; sinon seulement les Groupes correspondants
 *  (groupMatch), lus en direct par `groupesDe` ; un mover inconnu est bloqué par prudence quand un
 *  filtre existe. Injecté dans `occupied()` → respecté par TOUT déplacement. */
export function barrierTilesFor(zones: BattleZone[] | undefined, mover: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): PartDeZone[] {
  const out: PartDeZone[] = [];
  for (const z of zones ?? []) {
    if (!z.barrier) continue;
    if (z.gate && (!mover || !zoneTargets(z, mover, cat))) continue;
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
  sansEffet?: Extract<RaisonSansObjet, { motif: 'immuniteAuxSorts' }>;
};

/** Traversée : ce que la zone `z` fait à `mover` dont le CHEMIN la traverse (`zoneTraversee`), une fois par déplacement
 *  (« quiconque traverse le mur ») ; `null` : elle ne le prend pas. PUR. */
export function priseDeLaTraversee(
  z: BattleZone, mover: Combatant, path: Pt[], resolveCaster: (id: string) => Combatant | undefined, scene: Scene | null = null, cat: Catalogue = catalogueDuProcessus(),
): PriseDeZone | null {
  if (mover.dead || isOutOfAction(mover, cat) || (!z.onCross?.length && !z.crossTest) || !zoneTraversee(z, path, scene, cat)) return null;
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
    c.pos && !c.dead && !isOutOfAction(c, cat) && zoneCovers(z, c.pos, scene, cat) && zoneTargets(z, c, cat, caster) && !zoneSansEffetSur(z, c, cat));
  const zoneTalentMod = zoneTalentSpellDRMod(occupants, cat);
  return occupants.map((cible) => ({
    zone: z, cible, caster, ops, ...(z.drDIncantation === undefined ? {} : { drDIncantation: spellSLFor(z.drDIncantation, cible, zoneTalentMod, cat) }),
  }));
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
    ({ ...z, id, porte: { centre: { ...la }, sortie, dedans: combatants.filter((c) => c.pos && zoneCovers(z, c.pos, scene, cat)).map((c) => c.id) } });
  return [porte(zone, loin, centre, proche), porte({ ...zone, tiles: tuiles }, proche, pres, loin)];
}

/** Ce que balaie le disque de `rayon` cases qui va de `de` à `vers` (`delta`, un cap, `pas` fois). VDM 02 l.79 */
export function casesBalayees(de: Pt, delta: Pt, pas: number, rayon: number, echelle: Echelle): PartDeZone[] {
  const vers = { ...de, x: de.x + delta.x * pas, y: de.y + delta.y * pas };
  if (estContinue(echelle)) {
    const longueur = Math.hypot(vers.x - de.x, vers.y - de.y);
    return [...discTiles(de, rayon, de.z, echelle), ...(longueur ? [{ ...ancreDePart(de), forme: { kind: 'ligne' as const, longueur, largeur: 2 * rayon }, vers }] : []), ...discTiles(vers, rayon, de.z, echelle)];
  }
  const cases = Array.from({ length: pas + 1 }, (_, i) => discTiles({ ...de, x: de.x + delta.x * i, y: de.y + delta.y * i }, rayon, de.z, echelle)).flat();
  return [...new Map(cases.map((c) => [`${c.x},${c.y}`, c])).values()];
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
