/**
 * Vision — moteur PUR de visibilité & champ de lumière (brouillard de guerre). Vit au noyau
 * (couplé à `Scene`, comme `lineOfSight.ts`) ; aucune dépendance au store/RNG → testable.
 *
 * L'éclairage d'une case (`eclairageDeLaCase`) est une propriété de la case et du spectateur, sans le rayon de vue : le
 * combat le lit pour la cible, la vue pour chaque case. Un viewer voit une case si la Ligne de Vue passe les murs, les
 * masses opaques, les planchers et la fumée ET (elle est en pleine lumière pour lui, OU elle est dans son rayon de vue ET
 * éclairée au seuil de vue). L'ensemble visible = UNION de tous les viewers.
 *
 * La portée de vue de base et les seuils d'éclairement sont des réglages MAISON (`lightLevels.json`,
 * `reglesOptionnelles.json`) ; les rayons de lumière (`LDB 74 l.43`, `LDB 74 l.58`) et la Vision nocturne (`LDB 11 l.176` ;
 * `CRB 021 l.432`) sont en mètres dans la DONNÉE, et `rayonEnCases` les convertit à l'échelle de la scène
 * (`Scene.metresPerTile`, défaut `LDB 15 l.12`).
 */
import { Scene, type SceneDuVolume, type SceneEntity, hauteurDe, layerTiles, leFeuBrule, tileAt } from './scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { estAbsent } from './terrain';
import { caseDansGrille, regardSurLaGrille, type Occ, sommetAuSol } from './opacite';
import { oeilDeLaCase } from './iso';
import {
  SANS_VOILE,
  distanceDeVue,
  hauteursVisees,
  porteeDuVoile,
  type PointVu,
  type VoileDeVue,
  losClear,
  buildOpaque,
} from './lineOfSight';
import {
  coteDuSol,
  espaceDeLaScene,
  memeNiveau,
} from './espaceDeLaScene';
import { casesContiennent, contourDeLaPart, partsOpaquesA, type PartDeZone, type PoseDeZone, voilesDe } from './zones';
import { sceneIsDark } from './sceneRules';
import { ancreDuDecor, footprintChebyshev, footprintN } from './footprint';
import { piedDuDecor } from './poseDuDecor';
import { tileKey, type Pt } from './path';
import { chebyshev, distanceEntre } from '../../engine/grid';
import { eventail, resteSansConvexes, type Sommet } from '../../geometry/contour';
import { isHeld } from '../../engine/weaponLoad';
import { passifsDeLaFiche, resolveQualities, type QualityCarrier } from '../../engine/qualities/dispatch';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { rotatePropLocal, type PropData } from '../../data/schemas/props.types';
import { memoByRefDeps } from './sceneMemo';
import type { ActiveEffect, Combatant, ItemInstance } from '../../engine/types';
import { effetsAgissants, passifsSousCondition, type EffetSuspendable } from '../../engine/suspension';
import { DIR8_DELTA, type Dir8 } from '../../geometry/dir8';
import { cleDuRegard, type CleDuRegard } from './cleDuRegard';

/** Un observateur : sa case et son corps (`PointVu`), son rayon de vue (cases éclairées qu'il distingue), sa portée claire de Vision nocturne
 *  (cases qu'il voit en pleine lumière sous une lumière non nulle), l'extension que sa Vision nocturne donne au rayon de
 *  chaque source, et s'il voit dans l'obscurité comme en plein jour. `LDB 11 l.176` ; `LDB 85 l.191` ; `CRB 115 l.80-82` */
export interface Viewer {
  pos: PointVu;
  z?: number;
  radiusTiles: number;
  darkTiles: number;
  extensionTiles?: number;
  seesInDark?: boolean;
  /** L'obscurité magique à percer, où il ne voit rien (`tenebresAPercer`). VDM 27 l.185 */
  tenebres?: readonly PartDeZone[];
  /** Le voile de sa vue (`voileDuLieu`), aucun absent. */
  voile?: VoileDeVue;
}

/** Une source de lumière ponctuelle (torche portée, brasero posé…). */
export interface LightSource {
  pos: Pt;
  z?: number;
  radiusTiles: number;
  /** Id de CE QUI PORTE la source — `SceneEntity.id` pour une source posée, `Combatant.id` pour une
   *  source portée. C'est la couture par laquelle un consommateur (le rendu) retrouve le sujet qui la
   *  déplace. L'agrégat du groupe en exploration réunit les émetteurs de tous les héros en UNE source,
   *  et nomme le MENEUR (`noyau/visionState.ts` : le seul héros qui marche à l'écran). */
  srcId?: string;
  /** La source est-elle PORTÉE par un sujet qui se déplace (lanterne, sort de Lumière) plutôt que POSÉE
   *  sur la carte (brasero, torche murale) ? Le rendu s'en sert pour arbitrer un budget de lampes
   *  saturé : le décor de la scène garde ses flaques, les porteurs remplissent le reste.
   *  Absent = posée. */
  carried?: boolean;
  /** L'arc qu'éclaire la source dirigée, autour du cap de son porteur ; absent, elle éclaire à la ronde. LDB 74 l.56 ; CRB 100 l.60 */
  faisceau?: { cap: Dir8; arcDeg: number };
  /** Dans son rayon, aucunes ténèbres (`sousLesTenebres`). VDM 45 l.106-119 */
  perceLesTenebres?: true;
  /** TON de la source (#1245, L4) : id d'un `lightTones` — APPARENCE seule (couleur, part d'intensité,
   *  vacillement). Le champ de lumière mécanique l'IGNORE : il ne connaît que le rayon (LDB 74) ; seul
   *  le rendu le résout. Absent = `flamme`. */
  tone?: string;
  /** FOYER de la source, `x` et `y` RELATIFS à `pos` : depuis l'ancre du décor (`ancreDuDecor`, calage compris), le centre de
   *  la primitive que sa recette déclare émettrice (`PropPrimitive.emet`, `data/schemas/props.types.ts`), sinon l'ancre à la
   *  hauteur par défaut (`FLAME_LIFT_M`), depuis son pied (`piedDuDecor`). `x`/`y` en CASES, `h` en MÈTRES
   *  dans la scène — les mêmes unités que le MONDE, et il subit ICI la MÊME transformation rigide
   *  que la géométrie (division du plan par le `metresPerTile` de la scène, puis `rotatePropLocal` au cap
   *  de l'instance) : la lampe et le volume qu'elle éclaire tournent donc ensemble, et un déplacement de
   *  l'ancre les déplace tous deux.
   *
   *  Le champ de lumière part de sa flamme : sur une grille il en lit la hauteur `h` (`hauteurDeLaFlamme`), la portée et le
   *  trajet se comptant en cases depuis `pos` ; au déplacement libre, `x`, `y` et `h` (`lumiereAuPoint`). Absent = la source
   *  n'est pas un décor résolu (lampe portée, type inconnu) : sa flamme est à l'aplomb de `pos`, à la hauteur par défaut
   *  (`FLAME_LIFT_M`). */
  foyer?: { x: number; y: number; h: number };
}

/** Une part du sol qu'un spectateur voit : son contour, `eclaire` par l'un de ces contours s'il ne le voit qu'à leur lumière. */
export interface PartVue { contour: Sommet[]; eclaire?: Sommet[][] }

/** Champ de lumière : niveau d'éclairement 0..1 d'une case, et le plancher `ambient` du niveau de la scène. `sourceLit` =
 *  cases dans le rayon d'une SOURCE ponctuelle avec la Ligne de Vue depuis elle (hors plancher ambiant), visibles si on y
 *  a la Ligne de Vue, même au-delà du rayon ambiant (on voit un feu dans le noir). `LDB 74 l.58` */
export interface LightField {
  at(x: number, y: number, z?: number): number;
  ambient: number;
  sourceLit?: Set<string>;
  /** Les cases que des ténèbres noircissent, quelle que soit la lumière. VDM 51 l.127-136 */
  tenebres?: ReadonlySet<string>;
}

/** Les rayons déjà jugés d'une scène : par case et hauteur de l'œil ou de la flamme, un octet par case visée (1 : la scène la
 *  cache, 2 : non). Un spectateur ou une lampe qui n'a pas bougé, ou qui revient sur ses pas, relit les siens. */
const rayonsJuges = memoByRefDeps<CleDuRegard, Map<string, Uint8Array>>();

/** La scène cache-t-elle la case `vers` à l'œil ou à la flamme posé en `de`, à la hauteur `hauteur` (m) (`regardSurLaGrille`) ? */
function cacheeDepuis(scene: Scene, cat: Catalogue, occ: Occ, de: Required<Pt>, hauteur: number): (vers: Required<Pt>) => boolean {
  const parOeil = rayonsJuges(cleDuRegard(scene, cat), [cat, occ], () => new Map());
  const cle = `${de.x},${de.y},${de.z},${hauteur}`;
  let juges = parOeil.get(cle);
  if (!juges) parOeil.set(cle, juges = new Uint8Array(occ.w * occ.h * (1 + Math.max(0, ...scene.layers.map((l) => l.z)))));
  const cache = juges;
  return (vers) => {
    const i = (vers.z * occ.h + vers.y) * occ.w + vers.x;
    return (cache[i] ||= regardSurLaGrille(scene, cat, occ, de, vers, hauteur, hauteursVisees(scene, vers, cat)).cache ? 1 : 2) === 1;
  };
}

/** Ce que l'œil posé en `de` ne voit pas : la case `vers` dont la scène cache toutes les hauteurs (`regardSurLaGrille`), ou la
 *  fumée, pour un corps à `altitude`. */
function regardDepuis(scene: Scene, cat: Catalogue, occ: Occ, smoke: (d: number) => Set<string>, de: Required<Pt> & PoseDeZone['centre'], altitude: number): (vers: Required<Pt>) => boolean {
  const cachee = cacheeDepuis(scene, cat, occ, de, hauteurDe(scene, de) + oeilDeLaCase(scene, de, cat));
  return (vers) => cachee(vers) || fumeeSurLeRayon(occ, smoke(chebyshev(de, vers)), de, { ...vers, altitude });
}

/** Les cases de `fumees`, clé `tileKey` à l'altitude, qui arrêtent un regard long de `d` cases (`partsOpaquesA`). */
function casesDeFumee(scene: Scene, fumees: readonly PartDeZone[]): (d: number) => Set<string> {
  const cles = (metres: number): Set<string> => new Set(partsOpaquesA(fumees, metres).map((s) => tileKey(s.x, s.y, s.altitude)));
  if (fumees.every((p) => p.vueMaxM === undefined)) { const toutes = cles(0); return () => toutes; }
  const parDistance = new Map<number, Set<string>>();
  return (d) => {
    const vues = parDistance.get(d) ?? cles(d * sceneMetresPerTile(scene));
    parDistance.set(d, vues);
    return vues;
  };
}

const ECHANTILLONS_PAR_CASE = 4;

/** Une fumée de `smoke` (clés `tileKey`, l'altitude au rang de l'étage) arrête-t-elle le rayon : elle couvre le bout qui est à son altitude, ou passe entre deux bouts à la sienne.
 *  LDB 85 l.437 */
function fumeeSurLeRayon(occ: Occ, smoke: Set<string>, from: PoseDeZone['centre'], to: PoseDeZone['centre']): boolean {
  if (!smoke.size) return false;
  if (smoke.has(tileKey(from.x, from.y, from.altitude)) || smoke.has(tileKey(to.x, to.y, to.altitude))) return true;
  if ((from.altitude ?? 0) !== (to.altitude ?? 0)) return false;
  const dx = to.x - from.x, dy = to.y - from.y;
  const n = Math.ceil(Math.hypot(dx, dy) * ECHANTILLONS_PAR_CASE);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = Math.round(from.x + dx * t), y = Math.round(from.y + dy * t);
    if ((x === from.x && y === from.y) || (x === to.x && y === to.y)) continue;
    if (caseDansGrille(occ, x, y) && smoke.has(tileKey(x, y, from.altitude))) return true;
  }
  return false;
}

/** Niveau de lumière effectif d'une scène : `Scene.ambientLight` explicite, sinon `auto`/absent →
 *  dérivé de l'horloge (`sceneIsDark` : extérieur de nuit = sombre). */
function levelOf(scene: Scene, gameTime: number, cat: Catalogue) {
  const id = scene.ambientLight && scene.ambientLight !== 'auto' ? scene.ambientLight : sceneIsDark(scene, gameTime) ? 'nuit' : 'jour';
  return entreeDe('lightLevels', id, cat) ?? entreeDe('lightLevels', 'jour', cat);
}

/** Scalaire d'éclairement 0..1 de la scène (assombrissement du rendu + plancher du champ de lumière).
 *  `override` = `setLight` runtime (prime sur le niveau authored). */
export function ambientScalar(scene: Scene, gameTime: number, override: number | null = null, cat: Catalogue = catalogueDuProcessus()): number {
  if (override != null) return Math.max(0, Math.min(1, override));
  return levelOf(scene, gameTime, cat)?.scalar ?? 0;
}

/** Rayon de vue de base (cases) du niveau de lumière — réglage MAISON (data, éditable au Codex). */
export function baseSightTiles(scene: Scene, gameTime: number, cat: Catalogue = catalogueDuProcessus()): number {
  return levelOf(scene, gameTime, cat)?.baseSightTiles ?? 0;
}

/**
 * Rayon d'une source de lumière : des MÈTRES que porte la donnée (la valeur RAW telle qu'elle est
 * écrite — Bougie 10 m `LDB 74 l.43`, Lanterne 20 m `LDB 74 l.58`) aux CASES du champ mécanique.
 * UNIQUE définition de cette conversion : les DEUX fabriques de `LightSource` (posée `mapLights`,
 * portée `combatantLights`) la partagent — un second calcul divergerait dès qu'une scène change
 * d'échelle, et c'est exactement le défaut que #1507 supprime. PURE.
 */
export const rayonEnCases = (radiusM: number, mpt: number): number => radiusM / mpt;

/** Sources de lumière POSÉES sur la carte : props dont le TYPE (`props.json` `light`) émet, ou
 *  override d'instance `SceneEntity.light`. Retenues par la scène et le catalogue. */
const lumieresPosees = memoByRefDeps<SceneDuVolume, readonly LightSource[]>();

export const mapLights = (scene: SceneDuVolume, cat: Catalogue = catalogueDuProcessus()): readonly LightSource[] =>
  lumieresPosees(scene, [cat], () => placerLesLumieres(scene, cat));

function placerLesLumieres(scene: SceneDuVolume, cat: Catalogue): readonly LightSource[] {
  const out: LightSource[] = [];
  const mpt = sceneMetresPerTile(scene);
  for (const e of scene.entities) {
    if (e.kind !== 'prop') continue;
    // Rayon et TON se surchargent CHAMP PAR CHAMP : une instance qui ne pose qu'un rayon garde le ton
    // de son type de prop, et réciproquement — un override d'instance ne déshabille pas le reste.
    const inst = e.light;
    const prop = entreeDe('props', e.decor?.id, cat);
    const type = prop?.light;
    const rM = inst?.radiusM ?? type?.radiusM;
    if (type?.feu && !leFeuBrule(scene, e.id)) continue;
    if (rM && rM > 0) out.push({ pos: e.pos, z: e.z, radiusTiles: rayonEnCases(rM, mpt), srcId: e.id, tone: (inst?.tone ?? type?.tone)?.id, ...foyerDe(scene, e, prop, mpt, cat) });
  }
  return out;
}

/** Hauteur (m) par DÉFAUT d'une flamme au-dessus du sol de sa case — le foyer d'un émetteur qui n'a
 *  AUCUNE primitive déclarée : un billboard (dont le dessin n'a pas de volume monde où pointer) ou une
 *  lampe PORTÉE (dont le foyer est une main, pas une recette). Un décor VOLUMIQUE, lui, déclare sa
 *  primitive émettrice (`PropPrimitive.emet`) et sa source est posée à SON centre (`LightSource.foyer`,
 *  `foyerDe`) : ce sont deux valeurs d'UN paramètre, pas deux régimes. Le champ de lumière et le rendu partent
 *  de cette hauteur (`hauteurDeLaFlamme`). */
export const FLAME_LIFT_M = 1;

/**
 * FOYER d'un décor qui éclaire : le centre de sa primitive émettrice (`emet`), sinon `FLAME_LIFT_M` au-dessus de son
 * ancre, en `x` et `y` RELATIFS à `pos`, et à sa hauteur dans la scène.
 *
 * Il se compose EXACTEMENT comme la géométrie, et depuis les MÊMES sources qu'elle :
 *  - l'ANCRE du décor (`ancreDuDecor`, `noyau/monde/footprint.ts`) — le centre de son empreinte EFFECTIVE
 *    (`empreinteDuProp`, corps tourné depuis #1509) décalé par son calage, que le rendu lit pour poser la recette ;
 *    une empreinte 2×2 la décale d'une demi-case sur chaque axe, et une lampe calée sur `pos` seul s'en détacherait
 *    de 1,414 m ;
 *  - son PIED (`piedDuDecor`) : une lampe posée sur une table éclaire depuis le dessus de la table ;
 *  - la ROTATION au cap de l'instance (`rotatePropLocal`, `data/schemas/props.types.ts`), l'unique définition
 *    de ce que son cap et son biais font subir à une géométrie de décor.
 * Aucun n'est recalculé ici : un second calcul d'offset divergerait au premier changement d'ancrage, et c'est
 * précisément ce que ce foyer ne doit pas pouvoir faire.
 *
 * Rien à rendre sans type résolu : la source garde alors le défaut du rendu. PUR.
 */
function foyerDe(scene: SceneDuVolume, ent: SceneEntity, prop: PropData | undefined, mpt: number, cat: Catalogue): { foyer?: LightSource['foyer'] } {
  if (!prop) return {};
  const emettrice = prop.volume.primitives.find((p) => p.emet);
  const ancre = ancreDuDecor(ent, mpt, cat), { echelle = 1 } = ent;
  const [x, y] = emettrice ? rotatePropLocal(echelle * emettrice.center.xM / mpt, echelle * emettrice.center.yM / mpt, ent) : [0, 0];
  return { foyer: { x: ancre.x - ent.pos.x + x, y: ancre.y - ent.pos.y + y, h: piedDuDecor(scene, ent, cat) + (emettrice ? echelle * emettrice.center.hM : FLAME_LIFT_M) } };
}

/** La hauteur (m) de la flamme de `s` : celle de son foyer, sinon `FLAME_LIFT_M` au-dessus du pied de son porteur. PUR. */
export function hauteurDeLaFlamme(scene: Scene, s: Pick<LightSource, 'pos' | 'z' | 'foyer'>, cat: Catalogue): number {
  if (s.foyer) return s.foyer.h;
  const pied = { ...s.pos, z: s.z };
  return coteDuSol(scene, pied, cat) + FLAME_LIFT_M;
}

/** L'état de l'objet `it` éteint-il sa flamme (`etatsDObjet.sansFlamme`) ? DPG 25 l.83 ; LDB 47 l.107 */
const flammeEteinte = (it: { etat?: ItemInstance['etat'] }, cat: Catalogue): boolean => !!entreeDe('etatsDObjet', it.etat?.id, cat)?.sansFlamme;

/** Les flammes nues de `c` qui portent à `max` mètres au plus (op `light`, `feu`) : les objets qu'il tient ou porte, allumés, et ses effets. ISS 12 l.10-28 */
export const flammesNuesDe = (c: Combatant, cat: Catalogue, max = Infinity, abritees = false): { objets: ItemInstance[]; effets: ActiveEffect[] } => ({
  objets: (c.items ?? []).filter((it) => isHeld(c, it) && !flammeEteinte(it, cat) && passifsDeLaFiche(it).some((op) => op.op === 'light' && (op.feu || (abritees && op.abritee)) && op.radiusM <= max)),
  effets: (c.activeEffects ?? []).filter((e) => e.light?.feu && e.light.radiusM <= max),
});

/** `c` porte-t-il une flamme nue ? */
export const porteUneFlamme = (c: Combatant, cat: Catalogue): boolean => Object.values(flammesNuesDe(c, cat)).some((l) => l.length > 0);

/** Source de lumière PORTÉE par un combattant/groupe : le plus grand rayon parmi ses émetteurs, émis depuis
 *  `pos`. PUR. Trois canaux UNIFIÉS (op `light`) : (1) un OBJET portant un `passive` `op:'light'`, GATÉ sur
 *  le port (`isHeld`) — porté (`it.equipped`) ou tenu dans le loadout actif (`c.weapons`) ; un objet RANGÉ dans le sac
 *  n'éclaire pas (RAW : on s'éclaire avec une lanterne en main, pas au fond du sac). (2) un SORT actif
 *  (`ActiveEffect.light`, ex. Lumière) pendant sa durée, ou un `tantQue` tenu (`passifsSousCondition`, VDM 25 l.23). (3) une MUTATION du porteur, à demeure. Sa lumière dirigée va où regarde le porteur, `cap`,
 *  le sud sans lui. EDOC 084 l.50 */
export function combatantLights(c: {
  id?: string;
  pos?: Pt;
  items?: readonly ({ uid?: string; trappingId?: string; equipped?: boolean; etat?: ItemInstance['etat']; reglageDeLampe?: ItemInstance['reglageDeLampe'] } & Partial<QualityCarrier> & Parameters<typeof passifsDeLaFiche>[0])[];
  weapons?: { uid?: string }[];
  activeEffects?: readonly (EffetSuspendable & { light?: ActiveEffect['light'] })[];
  passifsProjetes?: Combatant['passifsProjetes'];
  mutations?: Combatant['mutations'];
}, mpt: number, cat: Catalogue = catalogueDuProcessus(), cap?: Dir8 | null): LightSource[] {
  if (!c.pos) return [];
  // Le TON suit l'émetteur RETENU, jamais le dernier vu : c'est le plus grand rayon qui fait la source,
   // donc c'est SON apparence qu'elle porte — une bougie au sac ne déteindrait pas sur la lanterne en main.
  let rM = 0;
  let tone: string | undefined;
  let faisceau: { radiusM: number; arcDeg: number } | undefined;
  let tonDuFaisceau: string | undefined;
  let perceM = 0;
  for (const it of c.items ?? []) {
    if (!isHeld(c, it) || flammeEteinte(it, cat)) continue;
    for (const op of [...passifsDeLaFiche(it), ...(it.qualities?.length ? resolveQualities({ ...it, qualities: it.qualities }, cat).flatMap((q) => q.passive) : [])]) { // DPG 34 l.39
      if (op.op !== 'light' || (op.faisceau && it.reglageDeLampe === 'obscurcie')) continue;
      if (op.faisceau && it.reglageDeLampe === 'dirigee') {
        if (op.faisceau.radiusM > (faisceau?.radiusM ?? 0)) { faisceau = op.faisceau; tonDuFaisceau = op.tone?.id; }
        continue;
      }
      if (op.perceLesTenebres) perceM = Math.max(perceM, op.radiusM);
      if (op.radiusM > rM) { rM = op.radiusM; tone = op.tone?.id; }
    }
  }
  for (const op of (c.mutations ?? []).flatMap((m) => m.passive ?? [])) {
    if (op.op === 'light' && op.radiusM > rM) { rM = op.radiusM; tone = op.tone?.id; }
  }
  const lueurs = passifsSousCondition(c).flatMap(({ op }) => (op.op === 'light' ? [{ ...op, tone: op.tone?.id }] : []));
  for (const light of [...effetsAgissants(c).flatMap((e) => e.light ?? []), ...lueurs]) {
    if (light.perceLesTenebres) perceM = Math.max(perceM, light.radiusM);
    if (light.radiusM > rM) { rM = light.radiusM; tone = light.tone; }
  }
  // `z` = l'ÉTAGE du porteur : le champ de lumière indexe ses cases par `"x,y,z"` (`computeLightField`
  // lit `s.z ?? 0`), donc une source sans `z` inscrit son halo au SOL — une lanterne portée sur le
  // chemin de ronde éclairait la cour en contrebas et laissait le rempart noir.
  const { pos } = c, portee = (m: number): LightSource => ({ pos, z: pos.z, radiusTiles: rayonEnCases(m, mpt), srcId: c.id, carried: true, ...(perceM >= m ? { perceLesTenebres: true } : {}) });
  return [
    ...(rM > 0 ? [{ ...portee(rM), tone }, ...(perceM > 0 && perceM < rM ? [portee(perceM)] : [])] : []),
    ...(faisceau && faisceau.radiusM > rM ? [{ ...portee(faisceau.radiusM), faisceau: { cap: cap ?? 'S', arcDeg: faisceau.arcDeg }, tone: tonDuFaisceau } satisfies LightSource] : []),
  ];
}

/**
 * L'éclairage de la case `c` pour `spectateur`, ou quel que soit le regard s'il est `null`, sous le champ `light` (celui de
 * ses sources étendues, `extensionTiles`) : `plein` dans le rayon d'une source (`sourceLit`) ou sous un ambiant au seuil, pour qui voit dans
 * l'obscurité, ou dans la portée claire de sa Vision nocturne sous une lumière non nulle ; `penombre` sous un ambiant non
 * nul ; `noir` sinon. Le rayon de vue n'y entre pas. PUR. `LDB 74 l.58` ; `LDB 11 l.176` ; `LDB 85 l.191` ;
 * `CRB 024 l.31` ; `CRB 036 l.160` ; `CRB 021 l.432` ; `ADE II 21 l.365`
 */
export function eclairageDeLaCase(c: Pt, light: LightField, spectateur: Viewer | null, cat: Catalogue, scene: Scene | null = null): 'plein' | 'penombre' | 'noir' {
  const z = c.z ?? 0;
  if (light.tenebres?.has(`${c.x},${c.y},${z}`)) return spectateur?.seesInDark && !(spectateur.tenebres && casesContiennent(spectateur.tenebres, { ...c, z }, scene, cat)) ? 'plein' : 'noir';
  if (light.sourceLit?.has(`${c.x},${c.y},${z}`) || light.ambient >= regle('eclairage-seuil-pleine-lumiere', cat) || spectateur?.seesInDark) return 'plein';
  if (spectateur && distanceDeVue(scene, spectateur.pos, c, cat) <= spectateur.darkTiles && light.at(c.x, c.y, z) > 0) return 'plein';
  return light.ambient > 0 ? 'penombre' : 'noir';
}

/**
 * BORNES ENTIÈRES d'un balayage de grille autour d'un point, pour un rayon RÉEL. Le rayon d'une
 * source ou d'un viewer n'est pas entier (#1507 : `rayonEnCases` rend des mètres divisés par
 * l'échelle : une bougie de 10 m vaut 1 case en mer, un brasero de 8 m en vaut 0,8) ; une borne
 * fractionnaire ferait démarrer la boucle sur un x fractionnaire et n'écrirait que des clés de grille
 * impossibles (`"5.2,5.2,0"`), c'est-à-dire AUCUNE case éclairée. Les bornes s'arrondissent donc vers
 * l'extérieur, et c'est la DISTANCE (réelle) qui décide ensuite — la case de la source, à distance 0,
 * reste éclairée quel que soit le rayon. PURE.
 */
const bornes = (centre: number, rayon: number, max: number): [number, number] =>
  [Math.max(0, Math.ceil(centre - rayon)), Math.min(max, Math.floor(centre + rayon))];

/** Le point `p` est-il dans l'arc qu'éclaire la source `s`, le sien compris ? LDB 74 l.56 ; CRB 100 l.60 */
function dansSonFaisceau({ pos, faisceau }: Pick<LightSource, 'pos' | 'faisceau'>, p: { x: number; y: number }): boolean {
  if (!faisceau) return true;
  const x = p.x - pos.x, y = p.y - pos.y, { gx, gy } = DIR8_DELTA[faisceau.cap];
  return (!x && !y) || (x * gx + y * gy) / (Math.hypot(x, y) * Math.hypot(gx, gy)) >= Math.cos((faisceau.arcDeg * Math.PI) / 360) - 1e-9;
}

/** Contribution d'une source à une case à distance `d` (dégradé linéaire, 1 au centre → 0 au bord). */
function falloff(d: number, radius: number): number {
  // Un rayon INFÉRIEUR à la case (bougie de 10 m sur une scène MER, 1 case = 10 m) éclaire sa propre
  // case et rien d'autre : la source y est à distance 0, donc à pleine intensité (`1 − 0/radius` = 1
  // quel que soit le rayon), et la case suivante tombe déjà sous le dégradé.
  if (radius <= 0) return d === 0 ? 1 : 0;
  return Math.max(0, 1 - d / radius);
}

/** Les points du plan que `juge` retient, clé `x,y,z`, chacun jugé une fois, quand on le demande ; les clés ajoutées en sont
 *  aussi, et sont les seules qu'on énumère. */
class PointsJuges extends Set<string> {
  readonly #juges = new Map<string, boolean>();
  constructor(private readonly juge: (p: Required<Pt>, cle: string) => boolean) { super(); }
  override has(cle: string): boolean {
    if (super.has(cle)) return true;
    const deja = this.#juges.get(cle);
    if (deja !== undefined) return deja;
    const [x, y, z] = cle.split(',').map(Number), vaut = this.juge({ x, y, z }, cle);
    this.#juges.set(cle, vaut);
    return vaut;
  }
}

/** L'union de `vues` et des clés `siens`. */
export function reunirLesVues(vues: readonly Set<string>[], siens: Iterable<string>): Set<string> {
  const vue = vues.some((v) => v instanceof PointsJuges) ? new PointsJuges((_, cle) => vues.some((v) => v.has(cle))) : new Set<string>();
  for (const v of vues) for (const k of v) vue.add(k);
  for (const k of siens) vue.add(k);
  return vue;
}

/** Le champ de lumière d'une scène sans cases : l'éclat des sources au point demandé, là où leur flamme se voit. */
function lumiereAuPoint(scene: Scene, ambient: number, sources: readonly LightSource[], smoke: readonly PartDeZone[], cat: Catalogue, extension: number): LightField {
  /** Au premier point demandé : le bâti d'une ville est long à lire. */
  const lireLeLieu = () => ({
    espace: espaceDeLaScene(scene, cat), voiles: voilesDe(scene, smoke, cat),
    flammes: sources.map((s) => (
      { x: s.pos.x + (s.foyer?.x ?? 0), y: s.pos.y + (s.foyer?.y ?? 0), h: hauteurDeLaFlamme(scene, s, cat), rayon: s.radiusTiles + extension, source: s })),
  });
  let lieu: ReturnType<typeof lireLeLieu> | undefined;
  const parts = new Map<string, number>();
  /** L'éclat de la flamme la plus vive au point, 0 au bord de son rayon, -1 hors de toutes. */
  function eclat(p: Required<Pt>): number {
    const cle = `${p.x},${p.y},${p.z}`, deja = parts.get(cle);
    if (deja !== undefined) return deja;
    const { espace, voiles, flammes } = lieu ??= lireLeLieu(), cotes = hauteursVisees(scene, p, cat);
    const part = flammes.map((f) => ({ f, d: Math.hypot(f.x - p.x, f.y - p.y, rayonEnCases(f.h - cotes[1], sceneMetresPerTile(scene))) })).filter(({ f, d }) => d <= f.rayon && dansSonFaisceau(f.source, p))
      .map(({ f, d }) => ({ f, eclat: falloff(d, f.rayon) })).sort((a, b) => b.eclat - a.eclat)
      .find(({ f }) => !espace.regard(f, { ...p, cotes }, { voiles }).blocked)?.eclat ?? -1;
    parts.set(cle, part);
    return part;
  }
  return { at: (x, y, z = 0) => Math.max(ambient, eclat({ x, y, z })), ambient, sourceLit: new PointsJuges((p) => eclat(p) >= 0) };
}

/** Le point `p` est-il dans le rayon de l'une des `sources` qui perce les ténèbres ? VDM 45 l.106-119 */
const horsDesTenebres = (scene: Scene, sources: readonly LightSource[], p: Required<Pt>, cat: Catalogue): boolean => sources.some((s) =>
  s.perceLesTenebres && distanceEntre(echelleDe(scene), s.pos, p) <= s.radiusTiles
  && (scene.deplacement === 'libre' ? memeNiveau(scene, { ...s.pos, z: s.z }, p, cat) : (s.z ?? 0) === p.z));

/** Le champ `light` de `scene` où les cases `tenebres` sont noires, quelle que soit la lumière, hors du rayon de celles des `sources`
 *  qui les percent. VDM 51 l.127-136 ; VDM 45 l.106-119 */
export function sousLesTenebres(scene: Scene, light: LightField, tenebres: readonly PartDeZone[], sources: readonly LightSource[], cat: Catalogue): LightField {
  if (!tenebres.length) return light;
  const noires = new PointsJuges((p) => casesContiennent(tenebres, p, scene, cat) && !horsDesTenebres(scene, sources, p, cat));
  const { sourceLit } = light;
  return {
    at: (x, y, z = 0) => (noires.has(`${x},${y},${z}`) ? 0 : light.at(x, y, z)), ambient: light.ambient, tenebres: noires,
    ...(sourceLit ? { sourceLit: sourceLit instanceof PointsJuges ? new PointsJuges((_, cle) => sourceLit.has(cle) && !noires.has(cle)) : new Set([...sourceLit].filter((cle) => !noires.has(cle))) } : {}),
  };
}

/** Ce que voient les `viewers` d'une scène sans cases : un point qu'ils regardent, éclairé pour l'un d'eux. */
function vueAuPoint(scene: Scene, viewers: readonly Viewer[], light: LightField, cat: Catalogue, altitude: number): Set<string> {
  const echelle = echelleDe(scene), seuilDeVue = regle('eclairage-seuil-de-vue', cat);
  return new PointsJuges((p, cle) => viewers.some((v) => {
    const ici: PointVu = { ...v.pos, z: v.z }, d = distanceEntre(echelle, v.pos, p);
    if (!d && (v.z ?? 0) === p.z) return true;
    const aPortee = d <= Math.max(v.radiusTiles, v.darkTiles);
    const eclaire = () => (aPortee && ((d <= v.radiusTiles && light.at(p.x, p.y, p.z) >= seuilDeVue) || eclairageDeLaCase(p, light, v, cat, scene) === 'plein')) || !!light.sourceLit?.has(cle);
    return losClear(scene, ici, { ...p, altitude }, v.voile, cat) && eclaire();
  }));
}

/** L'écart (radians) de deux caps d'un regard, les caps d'une part du tour, et l'écart (unités du plan) auquel elle suit ce
 *  qui l'arrête. */
const PAS_DU_REGARD = Math.PI / 60, CAPS_D_UNE_PART = 5, FINESSE_DU_REGARD = 0.05;

/** L'éventail `part` autour de son premier sommet, percé des `trous` convexes : lui-même quand aucun ne l'entame. */
function perceDe(part: Sommet[], trous: readonly (readonly Sommet[])[]): Sommet[][] {
  const [centre, ...bord] = part;
  const triangles = trous.length ? bord.slice(1).map((q, i) => [centre, bord[i], q]) : [];
  const restes = triangles.map((t) => resteSansConvexes(t.map(({ x, y }) => [x, y]), trous));
  if (restes.every((r, i) => r.length === 1 && r[0].length === 3 && r[0].every(([x, y], k) => x === triangles[i][k].x && y === triangles[i][k].y))) return [part];
  return restes.flat().map((r) => r.map(([x, y]) => ({ x, y })));
}

/** Le sol que voient les `viewers` d'une scène au déplacement libre (`vueAuPoint`), à l'étage `z` et sous lui là où il n'a
 *  pas de sol, part après part, percé des parts `tenebres` que chacun n'y voit pas (`sousLesTenebres`). VDM 51 l.127-136 */
export function* solEnVue(
  scene: Scene, viewers: readonly Viewer[], { ambient, sources, tenebres }: { ambient: number; sources: readonly LightSource[]; tenebres: readonly PartDeZone[] }, fumee: readonly PartDeZone[], z: number, cat: Catalogue,
): Generator<PartVue, void> {
  const espace = espaceDeLaScene(scene, cat), pleine = ambient >= regle('eclairage-seuil-pleine-lumiere', cat), assez = ambient >= regle('eclairage-seuil-de-vue', cat);
  const auSol = (p: Sommet): Required<Pt> => ({ ...p, z: espace.coteDe({ ...p, z }) === null ? 0 : z });
  function* tour(centre: Sommet, portee: (cap: number) => number, voit: (p: Required<Pt>) => boolean) {
    for (let c = -Math.PI; c < Math.PI - 1e-9; c += CAPS_D_UNE_PART * PAS_DU_REGARD) {
      const caps = Array.from({ length: CAPS_D_UNE_PART + 1 }, (_, i) => c + i * PAS_DU_REGARD);
      yield eventail(centre, caps, portee, (p) => voit(auSol(p)), FINESSE_DU_REGARD);
    }
  }
  const percees = sources.filter((s) => s.perceLesTenebres);
  const noircies = (parts: readonly PartDeZone[]) => parts.filter((t) => (t.z ?? 0) === auSol(t).z).flatMap((t) => {
    const trous = percees.filter((s) => memeNiveau(scene, { ...s.pos, z: s.z }, t, cat)).map((s) => contourDeLaPart({ ...s.pos, forme: { kind: 'disque', rayon: s.radiusTiles } }));
    return perceDe(contourDeLaPart(t), trous);
  });
  const noires = noircies(tenebres);
  const eclaires = new Map<number, Sommet[][]>();
  for (const v of viewers) {
    const { x, y } = v.pos, extension = v.extensionTiles ?? 0;
    const rayon = pleine || v.seesInDark ? Math.max(v.radiusTiles, v.darkTiles) : Math.max(assez ? v.radiusTiles : 0, ambient > 0 ? v.darkTiles : 0);
    const voit = (p: Required<Pt>) => losClear(scene, { ...v.pos, z: v.z }, p, v.voile, cat);
    for (const part of tour({ x, y }, () => rayon, voit)) for (const contour of perceDe(part, v.seesInDark ? noircies(v.tenebres ?? []) : noires)) yield { contour };
    const auLoin = sources.filter((s) => Math.hypot(s.pos.x - x, s.pos.y - y) + s.radiusTiles + extension > rayon);
    if (!auLoin.length) continue;
    if (!eclaires.has(extension)) {
      const flaques: Sommet[][] = [];
      for (const s of sources) {
        const { sourceLit } = computeLightField(scene, 0, [s], fumee, undefined, cat, extension);
        for (const flaque of tour({ x: s.pos.x, y: s.pos.y }, () => s.radiusTiles + extension, (p) => sourceLit!.has(`${p.x},${p.y},${p.z}`))) {
          flaques.push(flaque);
          yield { contour: [] };
        }
      }
      eclaires.set(extension, flaques);
    }
    const jusquAuBout = Math.max(...auLoin.map((s) => Math.hypot(s.pos.x - x, s.pos.y - y) + s.radiusTiles + extension));
    for (const part of tour({ x, y }, () => jusquAuBout, voit)) for (const contour of perceDe(part, noires)) yield { contour, eclaire: eclaires.get(extension)! };
  }
}

/**
 * Champ de lumière de la scène : plancher `ambient` (0..1) partout, rehaussé par chaque source
 * (dégradé `falloff`, combinaison par max) — une source n'éclaire une case que si sa flamme (`hauteurDeLaFlamme`) en voit une
 * hauteur (`regardSurLaGrille`). Le dégradé est le rendu ; la règle est le rayon entier
 * de la donnée (`sourceLit`), lu des seules `fumees` au sol, majoré de `extensionTiles` pour un spectateur à Vision nocturne. Au déplacement libre,
 * `lumiereAuPoint`. PUR. `LDB 74 l.58` ; `LDB 11 l.176`
 */
export function computeLightField(
  scene: Scene, ambient: number, sources: readonly LightSource[], fumees: readonly PartDeZone[] = [],
  occ?: Occ, cat: Catalogue = catalogueDuProcessus(), extensionTiles = 0,
): LightField {
  const smoke = partsOpaquesA(fumees, 0).filter((s) => !s.altitude);
  if (scene.deplacement === 'libre') return lumiereAuPoint(scene, ambient, sources, smoke, cat, extensionTiles);
  const opacite = occ ?? buildOpaque(scene, cat);
  const { w, h } = scene.dimensions;
  const smokeSet = new Set(smoke.map((s) => tileKey(s.x, s.y, s.altitude)));
  const grid = new Map<string, number>(); // "x,y,z" → contribution des sources (> ambient seulement)
  const sourceLit = new Set<string>();
  for (const s of sources) {
    const z = s.z ?? 0;
    const R = s.radiusTiles + extensionTiles;
    const [x0, x1] = bornes(s.pos.x, R, w - 1);
    const [y0, y1] = bornes(s.pos.y, R, h - 1);
    const de = { ...s.pos, z }, cachee = cacheeDepuis(scene, cat, opacite, de, hauteurDeLaFlamme(scene, s, cat));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const d = chebyshev(s.pos, { x, y });
        const vers = { x, y, z };
        if (!dansSonFaisceau(s, vers)) continue;
        if (d > 0 && (fumeeSurLeRayon(opacite, smokeSet, de, vers) || cachee(vers))) continue;
        const k = `${x},${y},${z}`;
        sourceLit.add(k);
        const c = falloff(d, R);
        if (c > (grid.get(k) ?? 0)) grid.set(k, c);
      }
  }
  return { at: (x, y, z = 0) => Math.max(ambient, grid.get(`${x},${y},${z}`) ?? 0), ambient, sourceLit };
}

/**
 * Ensemble des cases (`"x,y,z"`) où AU MOINS UN viewer voit un corps à `altitude`, le sol d'office. Une case est visible si la Ligne
 * de Vue est dégagée ET (en pleine lumière pour le viewer, `eclairageDeLaCase`, OU dans son rayon de vue ET
 * éclairée au seuil de vue), à tout étage, au-dessus comme au-dessous du viewer : un plancher ne cache que ce que
 * `regardSurLaGrille` lui fait couvrir. Une masse opaque se voit à son pied (`piedDeMasse`). Une case d'AIR (`estAbsent`) n'a pas
 * de surface à viser : elle se voit par sa colonne, au-dessus d'une case vue, jusqu'au premier sol (`airDeLaColonne`). Au
 * déplacement libre, `vueAuPoint`. PUR.
 */
export function computeVisible(
  scene: Scene, viewers: Viewer[], light: LightField,
  occ?: Occ, cat: Catalogue = catalogueDuProcessus(), altitude = 0,
): Set<string> {
  if (scene.deplacement === 'libre') return vueAuPoint(scene, viewers, light, cat, altitude);
  const opacite = occ ?? buildOpaque(scene, cat);
  const { w, h } = scene.dimensions;
  const plafonds = new Map(viewers.map((v) => [v, porteeDuVoile(v.voile ?? SANS_VOILE, echelleDe(scene))]));
  const cotes = new Map(viewers.map((v) => [v, footprintN({ ...v.pos, pos: v.pos }, cat)]));
  const maxZ = scene.layers.reduce((m, l) => Math.max(m, l.z), 0);
  const vis = new Set<string>();
  const couches = Array.from({ length: Math.max(maxZ, ...viewers.map((v) => v.z ?? 0)) + 1 }, (_, zr) => ({ sols: layerTiles(scene, zr), vues: new Uint8Array(w * h) }));
  const seuilDeVue = regle('eclairage-seuil-de-vue', cat);
  /** Les cases vues au pied d'une masse (`piedDeMasse`), chacune avec le premier spectateur (son rang dans `viewers`) dont le
   *  regard l'a prouvée. */
  const pieds: (PiedDeMasse & { rang: number })[] = [];
  const cachees = viewers.map((v) => regardDepuis(scene, cat, opacite, casesDeFumee(scene, (v.voile ?? SANS_VOILE).fumee), { ...v.pos, z: v.z ?? 0 }, altitude));
  for (const [rang, v] of viewers.entries()) {
    const z = v.z ?? 0;
    const R = Math.min(plafonds.get(v)!, Math.max(v.radiusTiles, v.darkTiles));
    const debord = cotes.get(v)! - 1;
    const [x0, x1] = bornes(v.pos.x, R + debord, w - 1);
    const [y0, y1] = bornes(v.pos.y, R + debord, h - 1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const d = footprintChebyshev(v.pos, cotes.get(v)!, { x, y }, 1);
        if (d > R) continue;
        for (let zr = Math.max(z, maxZ); zr >= 0; zr--) {
          const { sols, vues } = couches[zr];
          if (vues[y * w + x] || estAbsent(sols[y * w + x], cat)) continue;
          const lit = d <= v.radiusTiles && light.at(x, y, zr) >= seuilDeVue;
          if (d > 0 && !lit && eclairageDeLaCase({ x, y, z: zr }, light, v, cat) !== 'plein') continue;
          if ((d > 0 || zr !== z) && cachees[rang]({ x, y, z: zr })) continue;
          vues[y * w + x] = 1;
          vis.add(`${x},${y},${zr}`);
          const pied = piedDeMasse(scene, opacite, x, y, zr);
          if (pied) pieds.push({ ...pied, rang });
        }
      }
  }
  // Cases éclairées par une SOURCE (torche/brasero) : visibles dès qu'un viewer y a la Ligne de Vue,
  // même hors du rayon ambiant (on voit un feu dans le noir, ou la bulle de sa propre lanterne).
  if (light.sourceLit)
    for (const k of light.sourceLit) {
      const c = k.split(',');
      const x = +c[0], y = +c[1], z = +c[2];
      if (vis.has(k) || estAbsent(tileAt(scene, x, y, z, cat), cat)) continue;
      for (const [rang, v] of viewers.entries()) {
        const d = footprintChebyshev(v.pos, cotes.get(v)!, { x, y }, 1);
        if (d > plafonds.get(v)!) continue;
        if ((d === 0 && (v.z ?? 0) === z) || !cachees[rang]({ x, y, z })) {
          vis.add(k);
          const pied = piedDeMasse(scene, opacite, x, y, z);
          if (pied) pieds.push({ ...pied, rang: -1 });
          break;
        }
      }
    }
  for (const [rang, v] of viewers.entries()) {
    const z = v.z ?? 0;
    const R = Math.min(plafonds.get(v)!, Math.max(v.radiusTiles, v.darkTiles));
    for (const pied of pieds) {
      const d = footprintChebyshev(v.pos, cotes.get(v)!, pied, 1);
      if (d > R) continue;
      const faces = pied.masses.filter(({ x, y, dx, dy }) => (v.pos.x - x) * dx + (v.pos.y - y) * dy >= 1);
      if (!faces.length) continue;
      const voit = pied.rang === rang || (d === 0 && pied.z === z)
        || !cachees[rang](pied);
      if (voit) for (const { x, y } of faces) vis.add(`${x},${y},0`);
    }
  }
  for (const k of [...vis]) for (const air of airDeLaColonne(scene, k, cat)) vis.add(air);
  return vis;
}

type PiedDeMasse = Required<Pt> & { masses: { x: number; y: number; dx: number; dy: number }[] };

/** La case (x,y,z), hors de toute masse, au pied d'une masse opaque (`GrilleDesMasses`, couche 0) : ses voisines cardinales
 *  massives au sol dont le sommet n'est pas sous le sien, chacune avec le sens (`dx`, `dy`) qui va de la masse au pied ; `null`
 *  sans elles. On voit la face d'une masse quand on voit le sol à son pied et qu'on se tient au-delà de son plan, du côté
 *  du pied, comme un bâtiment (`etatDuPied`, `visionDuGroupe.ts`) ; son dessus se voit par le regard (`regardSurLaGrille`). */
function piedDeMasse(scene: Scene, occ: Occ, x: number, y: number, z: number): PiedDeMasse | null {
  if (!caseDansGrille(occ, x, y) || sommetAuSol(occ, y * occ.w + x) > -Infinity) return null;
  let masses: PiedDeMasse['masses'] | null = null;
  let sol: number | undefined;
  for (const [dx, dy] of CARDINAUX) {
    const mx = x - dx, my = y - dy;
    if (!caseDansGrille(occ, mx, my)) continue;
    const sommet = sommetAuSol(occ, my * occ.w + mx);
    if (sommet === -Infinity) continue;
    sol ??= hauteurDe(scene, { x, y, z });
    if (sol <= sommet) (masses ??= []).push({ x: mx, y: my, dx, dy });
  }
  return masses && { x, y, z, masses };
}

const CARDINAUX = [[0, 1], [-1, 0], [0, -1], [1, 0]] as const;

/** Les cases d'AIR (`estAbsent`) au-dessus de la case `cle` (`"x,y,z"`), couche après couche, jusqu'au premier sol
 *  exclu : ce qu'on voit d'une case vue en levant les yeux à ciel ouvert. Une case non vide arrête la colonne, si
 *  bien qu'aucun plancher ni rien de ce qu'il porte ne se voit d'en dessous. */
function airDeLaColonne(scene: Scene, cle: string, cat: Catalogue): string[] {
  const [x, y, z] = cle.split(',').map(Number);
  const air: string[] = [];
  for (const zc of scene.layers.map((l) => l.z).filter((zc) => zc > z).sort((a, b) => a - b)) {
    if (!estAbsent(tileAt(scene, x, y, zc, cat), cat)) break;
    air.push(`${x},${y},${zc}`);
  }
  return air;
}
