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
import { Scene, type SceneDuVolume, type SceneEntity, heightAt, hauteurDe, edgeOf, areteOcculte, tileAt, wallOnSight } from './scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { estAbsent } from './terrain';
import {
  caseDansGrille,
  colonnesDuRayon,
  grilleDesMasses,
  grilleDesPlanchers,
  masseOcculte,
  plancherFranchi,
  solDuRegard,
  type GrilleDesMasses,
  type GrilleDesPlanchers,
} from './opacite';
import { oeilDeLaCase } from './iso';
import {
  SANS_VOILE,
  distanceDeVue,
  hauteursVisees,
  porteeDuVoile,
  regardCache,
  type PointVu,
  type VoileDeVue,
  losClear,
} from './lineOfSight';
import { coteDuPied, espaceDeLaScene } from './espaceDeLaScene';
import { type PartDeZone, voilesDe } from './zones';
import { etendueDeLArete } from './aretes';
import { sceneIsDark } from './sceneRules';
import { ancreDuDecor, footprintChebyshev, footprintN } from './footprint';
import { piedDuDecor } from './poseDuDecor';
import { Pt } from './path';
import { chebyshev, distanceEntre } from '../../engine/grid';
import { eventail, type Sommet } from '../../geometry/contour';
import { isHeld } from '../../engine/weaponLoad';
import { passifsDeLaFiche } from '../../engine/qualities/dispatch';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { rotatePropLocal, type PropData } from '../../data/schemas/props.types';
import { memoByRef, memoByRefDeps } from './sceneMemo';
import { effetsAgissants, type EffetSuspendable } from '../../engine/suspension';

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
  /** La lumière est-elle dirigée loin de son porteur (op `light`) ? LSS 38 l.76 */
  dirigee?: true;
  /** TON de la source (#1245, L4) : id d'un `lightTones` — APPARENCE seule (couleur, part d'intensité,
   *  vacillement). Le champ de lumière mécanique l'IGNORE : il ne connaît que le rayon (LDB 74) ; seul
   *  le rendu le résout. Absent = `flamme`. */
  tone?: string;
  /** FOYER de la source, RELATIF à `pos` : depuis l'ancre du décor (`ancreDuDecor`, calage compris), le centre de
   *  la primitive que sa recette déclare émettrice (`PropPrimitive.emet`, `data/schemas/props.types.ts`), sinon l'ancre à la
   *  hauteur par défaut (`FLAME_LIFT_M`), surélevée de son appui (`piedDuDecor`). `x`/`y` en CASES, `h` en MÈTRES
   *  au-dessus du sol de la case — les mêmes unités que le MONDE, et il subit ICI la MÊME transformation rigide
   *  que la géométrie (division du plan par le `metresPerTile` de la scène, puis `rotatePropLocal` au cap
   *  de l'instance) : la lampe et le volume qu'elle éclaire tournent donc ensemble, et un déplacement de
   *  l'ancre les déplace tous deux.
   *
   *  Comme le `tone`, le champ de lumière MÉCANIQUE l'ignore : le couvert et la portée se comptent en
   *  cases depuis `pos`, et un décalage sous-métrique dans la case n'y change rien. Seul le RENDU le
   *  lit. Absent = la source n'est pas un décor résolu (lampe portée, type inconnu) : le rendu la pose à
   *  l'aplomb de `pos`, à la hauteur par défaut (`FLAME_LIFT_M`). */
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
}

/** `walls` : arêtes occultantes cardinales du sol. `aretes` : par arête cardinale (`edgeOf`), les hauteurs (m)
 *  `[pied, pied + hauteurM]` (`etendueDeLArete`) de ses arêtes occultantes de toute couche. */
export interface Occ extends GrilleDesMasses {
  walls: Set<string>;
  aretes: Map<string, (readonly [number, number])[]>;
  planchers: GrilleDesPlanchers;
}

function compilerLOpacite(scene: Scene, cat: Catalogue): Occ {
  // Arêtes occultantes, selon le même verdict que wallOnSight.
  const walls = new Set<string>();
  const aretes = new Map<string, (readonly [number, number])[]>();
  for (const seg of scene.walls ?? []) {
    if ((seg.side !== 'N' && seg.side !== 'E') || !areteOcculte(scene, seg, cat)) continue;
    const cle = `${seg.x},${seg.y},${seg.side}`;
    const { pied, hauteurM } = etendueDeLArete(scene, seg, cat);
    aretes.set(cle, [...aretes.get(cle) ?? [], [pied, pied + hauteurM]]);
    if ((seg.z ?? 0) === 0) walls.add(cle);
  }
  return { ...grilleDesMasses(scene, cat), walls, aretes, planchers: grilleDesPlanchers(scene, cat) };
}

const opaciteRetenue = memoByRefDeps<Scene, Occ>();

export function buildOpaque(scene: Scene, cat: Catalogue = catalogueDuProcessus()): Occ {
  return opaciteRetenue(scene, [cat], () => compilerLOpacite(scene, cat));
}

/** Prédicat d'arête O(1) de la grille d'opacité, bâti UNE fois par `Occ` (`memoByRef`) et non par
 *  rayon : c'est le même pour tous les rayons d'une scène, et il en part un par case regardée. Les arêtes de
 *  `occ.walls` y sont cuites en tableau indexé par case et côté, lu à chaque pas sans clé de chaîne ; hors grille, l'arête se lit au Set. */
const edgeBlockerOf = memoByRef((occ: Occ) => {
  const murs = new Uint8Array(occ.w * occ.h * 2);
  const indice = (x: number, y: number, side: 'N' | 'E') => (y * occ.w + x) * 2 + (side === 'E' ? 1 : 0);
  for (const cle of occ.walls) {
    const [x, y, side] = cle.split(',');
    if (caseDansGrille(occ, +x, +y)) murs[indice(+x, +y, side as 'N' | 'E')] = 1;
  }
  return (ax: number, ay: number, bx: number, by: number): boolean => {
    const e = edgeOf(ax, ay, bx, by);
    return !!e && (caseDansGrille(occ, e.x, e.y) ? murs[indice(e.x, e.y, e.side)] === 1 : occ.walls.has(`${e.x},${e.y},${e.side}`));
  };
});

/** Une arête occultante de `occ` entre les cases adjacentes `a` et `b` se dresse-t-elle à la hauteur `h` (m) ? */
function areteA(occ: Occ, ax: number, ay: number, bx: number, by: number, h: number): boolean {
  const e = edgeOf(ax, ay, bx, by);
  return !!e && !!occ.aretes.get(`${e.x},${e.y},${e.side}`)?.some(([pied, sommet]) => pied < h && h < sommet);
}

/** Le rayon passe-t-il de la case `p` à la case `c` à la hauteur `h` (m) à travers une arête occultante ? Au coin
 *  franchi en diagonale, comme `wallOnSight` : seulement si ses deux contournements sont murés. */
function areteFranchie(occ: Occ, px: number, py: number, x: number, y: number, h: number): boolean {
  if (px === x || py === y) return areteA(occ, px, py, x, y, h);
  return (areteA(occ, px, py, x, py, h) || areteA(occ, x, py, x, y, h)) && (areteA(occ, px, py, px, y, h) || areteA(occ, px, y, x, y, h));
}

/** La vue `from`→`to` est-elle OCCULTÉE par la scène, hors fumée ? RAPIDE : grille d'opacité O(1) + murs d'arête.
 *  Plus strict que le combat : TOUTE case opaque sur la ligne (même collée à la cible) cache — on ne
 *  voit pas à travers un mur. Les couverts PARTIELS (haie, tonneau…) ne sont pas opaques → laissent voir.
 *  `autreEtage` : vue vers un AUTRE étage (cf. `computeVisible`) — une arête n'y coupe le segment que là où elle se
 *  dresse à sa hauteur (`areteFranchie`).
 *  `sol` : la hauteur (m) que juge une masse opaque (`masseOcculte`), le plus haut des sols du spectateur et de la case
 *  visée (`solDuRegard`).
 *  `regard` : hauteur (m) de l'œil du spectateur et hauteurs visées sur la case (`hauteursVisees`) ; les planchers
 *  (`plancherFranchi`) et, d'un étage à l'autre, les arêtes qui coupent les segments vers l'œil et vers les pieds
 *  cachent la case (`regardCache`), comme au tir. */
function rayBlocked(
  scene: Scene, cat: Catalogue, occ: Occ, from: Pt, to: Pt, autreEtage = false, sol = 0,
  regard?: { oeil: number; cible: { oeil: number; pieds: number } },
): boolean {
  if (!autreEtage && occ.walls.size) {
    if (wallOnSight(scene, from, to, 0, edgeBlockerOf(occ), cat)) return true;
  }
  const cache = regard && regardCache(regard.cible);
  let px = NaN, py = NaN;
  return colonnesDuRayon(occ, from, to, (x, y, index, tIn, tOut, extremite) => {
    const ax = px, ay = py;
    px = x; py = y;
    if (!extremite && masseOcculte(occ, index, sol)) return true;
    if (!regard || !cache) return false;
    const { oeil } = regard;
    return cache((vise) => plancherFranchi(occ.planchers, index, tIn, tOut, oeil, vise)
      || (autreEtage && !Number.isNaN(ax) && areteFranchie(occ, ax, ay, x, y, oeil + tIn * (vise - oeil))));
  });
}

/** Les rayons déjà jugés d'une scène : par case de l'œil, un octet par case visée (1 : la scène la cache, 2 : non). Un
 *  spectateur qui n'a pas bougé, ou qui revient sur ses pas, relit les siens. */
const rayonsJuges = memoByRefDeps<Scene, Map<string, Uint8Array>>();

/** Ce que l'œil posé en `de` ne voit pas : la case `vers` cachée par la scène (`rayBlocked`) ou par la fumée. */
function regardDepuis(scene: Scene, cat: Catalogue, occ: Occ, smoke: Set<string>, de: Required<Pt>): (vers: Required<Pt>) => boolean {
  const oeil = hauteurDe(scene, de) + oeilDeLaCase(scene, de, cat);
  const parOeil = rayonsJuges(scene, [cat, occ], () => new Map());
  const cle = `${de.x},${de.y},${de.z}`;
  let juges = parOeil.get(cle);
  if (!juges) parOeil.set(cle, juges = new Uint8Array(occ.w * occ.h * (1 + Math.max(0, ...scene.layers.map((l) => l.z)))));
  const cache = juges;
  return (vers) => {
    const i = (vers.z * occ.h + vers.y) * occ.w + vers.x;
    const juge = cache[i] || (cache[i] = rayBlocked(scene, cat, occ, de, vers, vers.z !== de.z, solDuRegard(scene, de, vers),
      { oeil, cible: hauteursVisees(scene, vers, cat) }) ? 1 : 2);
    return juge === 1 || fumeeSurLeRayon(occ, smoke, de, vers);
  };
}

const ECHANTILLONS_PAR_CASE = 4;

function fumeeSurLeRayon(occ: Occ, smoke: Set<string>, from: Pt, to: Pt): boolean {
  if (!smoke.size) return false;
  if (smoke.has(`${from.x},${from.y}`) || smoke.has(`${to.x},${to.y}`)) return true;
  const dx = to.x - from.x, dy = to.y - from.y;
  const n = Math.ceil(Math.hypot(dx, dy) * ECHANTILLONS_PAR_CASE);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = Math.round(from.x + dx * t), y = Math.round(from.y + dy * t);
    if ((x === from.x && y === from.y) || (x === to.x && y === to.y)) continue;
    if (caseDansGrille(occ, x, y) && smoke.has(`${x},${y}`)) return true;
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
    if (rM && rM > 0) out.push({ pos: e.pos, z: e.z, radiusTiles: rayonEnCases(rM, mpt), srcId: e.id, tone: inst?.tone ?? type?.tone, ...foyerDe(scene, e, prop, mpt, cat) });
  }
  return out;
}

/** Hauteur (m) par DÉFAUT d'une flamme au-dessus du sol de sa case — le foyer d'un émetteur qui n'a
 *  AUCUNE primitive déclarée : un billboard (dont le dessin n'a pas de volume monde où pointer) ou une
 *  lampe PORTÉE (dont le foyer est une main, pas une recette). Un décor VOLUMIQUE, lui, déclare sa
 *  primitive émettrice (`PropPrimitive.emet`) et sa source est posée à SON centre (`LightSource.foyer`,
 *  `foyerDe`) : ce sont deux valeurs d'UN paramètre, pas deux régimes. Apparence, aucune règle. */
export const FLAME_LIFT_M = 1;

/**
 * FOYER d'un décor qui éclaire : le centre de sa primitive émettrice (`emet`), sinon `FLAME_LIFT_M` au-dessus de son
 * ancre, exprimé RELATIVEMENT à `pos` et au sol de sa case comme le veut `LightSource.foyer`.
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
  const ancre = ancreDuDecor(ent, mpt, cat);
  const [x, y] = emettrice ? rotatePropLocal(emettrice.center.xM / mpt, emettrice.center.yM / mpt, ent) : [0, 0];
  const surleve = piedDuDecor(scene, ent, cat) - heightAt(scene, ent.pos.x, ent.pos.y, ent.z ?? 0);
  return { foyer: { x: ancre.x - ent.pos.x + x, y: ancre.y - ent.pos.y + y, h: surleve + (emettrice?.center.hM ?? FLAME_LIFT_M) } };
}

/** La hauteur (m) de la flamme de `s` : son foyer au-dessus du sol de sa case, là où son décor se dessine
 *  (`piedDuDecor`), sinon `FLAME_LIFT_M` au-dessus du pied de son porteur. PUR. */
export function hauteurDeLaFlamme(scene: Scene, s: Pick<LightSource, 'pos' | 'z' | 'foyer'>, cat: Catalogue): number {
  const pied = { ...s.pos, z: s.z };
  if (s.foyer) return heightAt(scene, pied.x, pied.y, pied.z ?? 0) + s.foyer.h;
  return (scene.deplacement === 'libre' ? coteDuPied(scene, pied, cat) : hauteurDe(scene, pied)) + FLAME_LIFT_M;
}

/** Source de lumière PORTÉE par un combattant/groupe : le plus grand rayon parmi ses émetteurs, émis depuis
 *  `pos`. PUR. Deux canaux UNIFIÉS (op `light`) : (1) un OBJET portant un `passive` `op:'light'`, GATÉ sur
 *  le port (`isHeld`) — porté (`it.equipped`) ou tenu dans le loadout actif (`c.weapons`) ; un objet RANGÉ dans le sac
 *  n'éclaire pas (RAW : on s'éclaire avec une lanterne en main, pas au fond du sac). (2) un SORT actif
 *  (`ActiveEffect.light`, ex. Lumière) pendant sa durée. */
export function combatantLights(c: {
  id?: string;
  pos?: Pt;
  items?: ({ uid?: string; trappingId?: string; equipped?: boolean } & Parameters<typeof passifsDeLaFiche>[0])[];
  weapons?: { uid?: string }[];
  activeEffects?: readonly (EffetSuspendable & { light?: { radiusM: number; tone?: string } })[];
}, mpt: number): LightSource[] {
  if (!c.pos) return [];
  // Le TON suit l'émetteur RETENU, jamais le dernier vu : c'est le plus grand rayon qui fait la source,
   // donc c'est SON apparence qu'elle porte — une bougie au sac ne déteindrait pas sur la lanterne en main.
  let rM = 0;
  let tone: string | undefined;
  let dirigee: true | undefined;
  for (const it of c.items ?? []) {
    if (!isHeld(c, it)) continue;
    for (const op of passifsDeLaFiche(it)) {
      if (op.op === 'light' && op.radiusM > rM) { rM = op.radiusM; tone = op.tone?.id; dirigee = op.dirigee; }
    }
  }
  for (const e of effetsAgissants(c)) {
    const lr = e.light?.radiusM;
    if (lr && lr > rM) { rM = lr; tone = e.light?.tone; dirigee = undefined; }
  }
  // `z` = l'ÉTAGE du porteur : le champ de lumière indexe ses cases par `"x,y,z"` (`computeLightField`
  // lit `s.z ?? 0`), donc une source sans `z` inscrit son halo au SOL — une lanterne portée sur le
  // chemin de ronde éclairait la cour en contrebas et laissait le rempart noir.
  return rM > 0 ? [{ pos: c.pos, z: c.pos.z, radiusTiles: rayonEnCases(rM, mpt), srcId: c.id, carried: true, ...(dirigee ? { dirigee } : {}), tone }] : [];
}

/** La case `c` est-elle en pleine lumière sous le champ `light`, quel que soit le regard : dans le rayon d'une source
 *  (`sourceLit`), ou sous un ambiant au seuil. PUR. `ADE II 04 l.367` ; `CRB 024 l.31` */
export const enPleineLumiere = (c: Pt, light: LightField, cat: Catalogue): boolean =>
  !!light.sourceLit?.has(`${c.x},${c.y},${c.z ?? 0}`) || light.ambient >= regle('eclairage-seuil-pleine-lumiere', cat);

/**
 * L'éclairage de la case `c` pour `spectateur` sous le champ `light` (celui de ses sources étendues, `extensionTiles`) :
 * `plein` en pleine lumière (`enPleineLumiere`), pour qui voit dans
 * l'obscurité, ou dans la portée claire de sa Vision nocturne sous une lumière non nulle ; `penombre` sous un ambiant non
 * nul ; `noir` sinon. Le rayon de vue n'y entre pas. PUR. `LDB 74 l.58` ; `LDB 11 l.176` ; `LDB 85 l.191` ;
 * `CRB 024 l.31` ; `CRB 036 l.160` ; `CRB 021 l.432`
 */
export function eclairageDeLaCase(c: Pt, light: LightField, spectateur: Viewer, cat: Catalogue, scene: Scene | null = null): 'plein' | 'penombre' | 'noir' {
  const z = c.z ?? 0;
  if (enPleineLumiere(c, light, cat) || spectateur.seesInDark) return 'plein';
  if (distanceDeVue(scene, spectateur.pos, c, cat) <= spectateur.darkTiles && light.at(c.x, c.y, z) > 0) return 'plein';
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
      { x: s.pos.x + (s.foyer?.x ?? 0), y: s.pos.y + (s.foyer?.y ?? 0), h: hauteurDeLaFlamme(scene, s, cat), rayon: s.radiusTiles + extension })),
  });
  let lieu: ReturnType<typeof lireLeLieu> | undefined;
  const parts = new Map<string, number>();
  /** L'éclat de la flamme la plus vive au point, 0 au bord de son rayon, -1 hors de toutes. */
  function eclat(p: Required<Pt>): number {
    const cle = `${p.x},${p.y},${p.z}`, deja = parts.get(cle);
    if (deja !== undefined) return deja;
    const { espace, voiles, flammes } = lieu ??= lireLeLieu(), { oeil, milieu, pieds } = hauteursVisees(scene, p, cat);
    const part = flammes.map((f) => ({ f, d: Math.hypot(f.x - p.x, f.y - p.y, rayonEnCases(f.h - milieu, sceneMetresPerTile(scene))) })).filter(({ f, d }) => d <= f.rayon)
      .map(({ f, d }) => ({ f, eclat: falloff(d, f.rayon) })).sort((a, b) => b.eclat - a.eclat)
      .find(({ f }) => !espace.regard(f, { ...p, cotes: [oeil, milieu, pieds] }, { voiles }).blocked)?.eclat ?? -1;
    parts.set(cle, part);
    return part;
  }
  return { at: (x, y, z = 0) => Math.max(ambient, eclat({ x, y, z })), ambient, sourceLit: new PointsJuges((p) => eclat(p) >= 0) };
}

/** Ce que voient les `viewers` d'une scène sans cases : un point qu'ils regardent, éclairé pour l'un d'eux. */
function vueAuPoint(scene: Scene, viewers: readonly Viewer[], light: LightField, voile: VoileDeVue, cat: Catalogue): Set<string> {
  const echelle = echelleDe(scene), seuilDeVue = regle('eclairage-seuil-de-vue', cat);
  return new PointsJuges((p, cle) => viewers.some((v) => {
    const ici: PointVu = { ...v.pos, z: v.z }, d = distanceEntre(echelle, v.pos, p);
    if (!d && (v.z ?? 0) === p.z) return true;
    const aPortee = d <= Math.max(v.radiusTiles, v.darkTiles);
    const eclaire = () => (aPortee && ((d <= v.radiusTiles && light.at(p.x, p.y, p.z) >= seuilDeVue) || eclairageDeLaCase(p, light, v, cat, scene) === 'plein')) || !!light.sourceLit?.has(cle);
    return losClear(scene, ici, p, voile, cat) && eclaire();
  }));
}

/** L'écart (radians) de deux caps d'un regard, les caps d'une part du tour, et l'écart (unités du plan) auquel elle suit ce
 *  qui l'arrête. */
const PAS_DU_REGARD = Math.PI / 60, CAPS_D_UNE_PART = 5, FINESSE_DU_REGARD = 0.05;

/** Le sol que voient les `viewers` d'une scène au déplacement libre (`vueAuPoint`), à l'étage `z` et sous lui là où il n'a
 *  pas de sol, part après part. */
export function* solEnVue(
  scene: Scene, viewers: readonly Viewer[], { ambient, sources }: { ambient: number; sources: readonly LightSource[] }, voile: VoileDeVue, z: number, cat: Catalogue,
): Generator<PartVue, void> {
  const espace = espaceDeLaScene(scene, cat), pleine = ambient >= regle('eclairage-seuil-pleine-lumiere', cat), assez = ambient >= regle('eclairage-seuil-de-vue', cat);
  const auSol = (p: Sommet): Required<Pt> => ({ ...p, z: espace.coteDe({ ...p, z }) === null ? 0 : z });
  function* tour(centre: Sommet, portee: (cap: number) => number, voit: (p: Required<Pt>) => boolean) {
    for (let c = -Math.PI; c < Math.PI - 1e-9; c += CAPS_D_UNE_PART * PAS_DU_REGARD) {
      const caps = Array.from({ length: CAPS_D_UNE_PART + 1 }, (_, i) => c + i * PAS_DU_REGARD);
      yield eventail(centre, caps, portee, (p) => voit(auSol(p)), FINESSE_DU_REGARD);
    }
  }
  const eclaires = new Map<number, Sommet[][]>();
  for (const v of viewers) {
    const { x, y } = v.pos, extension = v.extensionTiles ?? 0;
    const rayon = pleine || v.seesInDark ? Math.max(v.radiusTiles, v.darkTiles) : Math.max(assez ? v.radiusTiles : 0, ambient > 0 ? v.darkTiles : 0);
    const voit = (p: Required<Pt>) => losClear(scene, { ...v.pos, z: v.z }, p, voile, cat);
    for (const contour of tour({ x, y }, () => rayon, voit)) yield { contour };
    const auLoin = sources.filter((s) => Math.hypot(s.pos.x - x, s.pos.y - y) + s.radiusTiles + extension > rayon);
    if (!auLoin.length) continue;
    if (!eclaires.has(extension)) {
      const flaques: Sommet[][] = [];
      for (const s of sources) {
        const { sourceLit } = computeLightField(scene, 0, [s], voile.fumee, undefined, cat, extension);
        for (const flaque of tour({ x: s.pos.x, y: s.pos.y }, () => s.radiusTiles + extension, (p) => sourceLit!.has(`${p.x},${p.y},${p.z}`))) {
          flaques.push(flaque);
          yield { contour: [] };
        }
      }
      eclaires.set(extension, flaques);
    }
    const jusquAuBout = Math.max(...auLoin.map((s) => Math.hypot(s.pos.x - x, s.pos.y - y) + s.radiusTiles + extension));
    for (const contour of tour({ x, y }, () => jusquAuBout, voit)) yield { contour, eclaire: eclaires.get(extension)! };
  }
}

/**
 * Champ de lumière de la scène : plancher `ambient` (0..1) partout, rehaussé par chaque source
 * (dégradé `falloff`, combinaison par max) — une source n'éclaire une case que si la Ligne de Vue
 * source→case est dégagée (la lumière ne traverse pas les murs). Le dégradé est le rendu ; la règle est le rayon entier
 * de la donnée (`sourceLit`), majoré de `extensionTiles` pour un spectateur à Vision nocturne. Au déplacement libre,
 * `lumiereAuPoint`. PUR. `LDB 74 l.58` ; `LDB 11 l.176`
 */
export function computeLightField(
  scene: Scene, ambient: number, sources: readonly LightSource[], smoke: readonly PartDeZone[] = [],
  occ?: Occ, cat: Catalogue = catalogueDuProcessus(), extensionTiles = 0,
): LightField {
  if (scene.deplacement === 'libre') return lumiereAuPoint(scene, ambient, sources, smoke, cat, extensionTiles);
  const opacite = occ ?? buildOpaque(scene, cat);
  const { w, h } = scene.dimensions;
  const smokeSet = new Set(smoke.map((s) => `${s.x},${s.y}`));
  const grid = new Map<string, number>(); // "x,y,z" → contribution des sources (> ambient seulement)
  const sourceLit = new Set<string>();
  for (const s of sources) {
    const z = s.z ?? 0;
    const R = s.radiusTiles + extensionTiles;
    const [x0, x1] = bornes(s.pos.x, R, w - 1);
    const [y0, y1] = bornes(s.pos.y, R, h - 1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const d = chebyshev(s.pos, { x, y });
        if (d > 0 && (rayBlocked(scene, cat, opacite, s.pos, { x, y }) || fumeeSurLeRayon(opacite, smokeSet, s.pos, { x, y }))) continue;
        const k = `${x},${y},${z}`;
        sourceLit.add(k);
        const c = falloff(d, R);
        if (c > (grid.get(k) ?? 0)) grid.set(k, c);
      }
  }
  return { at: (x, y, z = 0) => Math.max(ambient, grid.get(`${x},${y},${z}`) ?? 0), ambient, sourceLit };
}

/**
 * Ensemble des cases (`"x,y,z"`) visibles par AU MOINS UN viewer. Une case est visible si la Ligne
 * de Vue est dégagée ET (en pleine lumière pour le viewer, `eclairageDeLaCase`, OU dans son rayon de vue ET
 * éclairée au seuil de vue), à tout étage, au-dessus comme au-dessous du viewer : un plancher ne cache que ce que
 * `rayBlocked` lui fait couvrir. Une masse opaque se voit à son pied (`piedDeMasse`). Une case d'AIR (`estAbsent`) n'a pas
 * de surface à viser : elle se voit par sa colonne, au-dessus d'une case vue, jusqu'au premier sol (`airDeLaColonne`). Au
 * déplacement libre, `vueAuPoint`. PUR.
 */
export function computeVisible(
  scene: Scene, viewers: Viewer[], light: LightField, voile: VoileDeVue = SANS_VOILE,
  occ?: Occ, cat: Catalogue = catalogueDuProcessus(),
): Set<string> {
  if (scene.deplacement === 'libre') return vueAuPoint(scene, viewers, light, voile, cat);
  const opacite = occ ?? buildOpaque(scene, cat);
  const { w, h } = scene.dimensions;
  const plafond = porteeDuVoile(voile, echelleDe(scene));
  const cotes = new Map(viewers.map((v) => [v, footprintN(v.pos, cat)]));
  const smokeSet = new Set(voile.fumee.map((s) => `${s.x},${s.y}`));
  const maxZ = scene.layers.reduce((m, l) => Math.max(m, l.z), 0);
  const vis = new Set<string>();
  const seuilDeVue = regle('eclairage-seuil-de-vue', cat);
  /** Les cases vues au pied d'une masse (`piedDeMasse`), chacune avec le premier spectateur (son rang dans `viewers`) dont le
   *  regard l'a prouvée. */
  const pieds: (PiedDeMasse & { rang: number })[] = [];
  const cachees = viewers.map((v) => regardDepuis(scene, cat, opacite, smokeSet, { ...v.pos, z: v.z ?? 0 }));
  for (const [rang, v] of viewers.entries()) {
    const z = v.z ?? 0;
    const R = Math.min(plafond, Math.max(v.radiusTiles, v.darkTiles));
    const debord = cotes.get(v)! - 1;
    const [x0, x1] = bornes(v.pos.x, R + debord, w - 1);
    const [y0, y1] = bornes(v.pos.y, R + debord, h - 1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const d = footprintChebyshev(v.pos, cotes.get(v)!, { x, y }, 1);
        if (d > R) continue;
        for (let zr = Math.max(z, maxZ); zr >= 0; zr--) {
          const k = `${x},${y},${zr}`;
          if (vis.has(k) || estAbsent(tileAt(scene, x, y, zr, cat), cat)) continue;
          const lit = d <= v.radiusTiles && light.at(x, y, zr) >= seuilDeVue;
          if (d > 0 && !lit && eclairageDeLaCase({ x, y, z: zr }, light, v, cat) !== 'plein') continue;
          // Même étage : LdV 2D pleine (murs d'arête compris). Autre étage : une arête ne coupe qu'à sa hauteur (`autreEtage`).
          if ((d > 0 || zr !== z) && cachees[rang]({ x, y, z: zr })) continue;
          vis.add(k);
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
        if (d > plafond) continue;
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
    const R = Math.min(plafond, Math.max(v.radiusTiles, v.darkTiles));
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
 *  massives dont le sommet n'est pas sous son sol, chacune avec le sens (`dx`, `dy`) qui va de la masse au pied ; `null`
 *  sans elles. On voit la face d'une masse quand on voit le sol à son pied et qu'on se tient au-delà de son plan, du côté
 *  du pied, comme un bâtiment (`etatDuPied`, `visionDuGroupe.ts`) ; son dessus se voit par le regard (`rayBlocked`). */
function piedDeMasse(scene: Scene, occ: Occ, x: number, y: number, z: number): PiedDeMasse | null {
  if (!caseDansGrille(occ, x, y) || occ.g[y * occ.w + x]) return null;
  let masses: PiedDeMasse['masses'] | null = null;
  let sol: number | undefined;
  for (const [dx, dy] of CARDINAUX) {
    const mx = x - dx, my = y - dy;
    if (!caseDansGrille(occ, mx, my) || !occ.g[my * occ.w + mx]) continue;
    sol ??= hauteurDe(scene, { x, y, z });
    if (sol <= occ.topH[my * occ.w + mx]) (masses ??= []).push({ x: mx, y: my, dx, dy });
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
