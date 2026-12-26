/**
 * Brouillard de guerre — couche NOYAU : assemble les `Viewer`/sources de lumière depuis l'état (groupe
 * en exploration, alliés vivants en combat) et délègue au moteur PUR `vision.ts`. `visible` est DÉRIVÉ,
 * jamais stocké : `computeStateVisibleAndLight`, mémoïsé sur ses entrées (`memoByRefDeps`), sert le
 * rendu comme le noyau. L'EXPLORÉ par scène (`explored[sceneId]`, persistant) en est l'union, que la
 * transition du jeu accumule (`transitionDuJeu.ts`, `exploreAvec`).
 */
import { Scene } from './monde/scene';
import { sceneMetresPerTile } from '../geometry/grid';
import { Pt } from './monde/path';
import {
  computeVisible,
  computeLightField,
  ambientScalar,
  baseSightTiles,
  mapLights,
  rayonEnCases,
  combatantLights,
  eclairageDeLaCase,
  enPleineLumiere,
  reunirLesVues,
  type LightSource,
  type Viewer,
  type LightField,
} from './monde/vision';
import { traitSeesInDark } from '../engine/traits/dispatch';
import { talentPassiveMods } from '../engine/talentsPossedes';
import { passiveMods } from '../engine/trauma';
import { memoByRef, memoByRefDeps } from './monde/sceneMemo';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import { versionDesDatasets } from '../data/versionDataset';
import { corpsDuCouple, meneurDuMonde } from './monde/combatants';
import { pointDeVueDe, type PointVu, type VoileDeVue } from './monde/lineOfSight';
import { voileDuLieu } from './meteoDuLieu';
import { isOutOfAction } from '../engine/conditions';
import { campOf, type Camp } from '../engine/relations';
import { isStructure } from '../engine/structures';
import { combatGeomOfList } from './mount';
import { pointsDuCorps } from './monde/footprint';
import type { Combatant } from '../engine/types';
import type { BattleState, EtatDeJeu } from './etat';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { effetsAgissants } from '../engine/suspension';

/** Tranche d'état nécessaire au calcul de visibilité : ses champs sont les dépendances du mémo `vuesDeLaScene`. */
export interface VisionInput extends Pick<EtatDeJeu, 'travelPlan' | 'tourDeCampagne' | 'compagnieDuGroupe'> {
  catalogue?: Catalogue;
  scene: Scene | null;
  battle: (Pick<BattleState, 'zones' | 'lumieres'> & { combatants: Combatant[] }) | null;
  party?: Combatant[];
  meneurChoisi: EtatDeJeu['meneurChoisi'];
  partyPos: Pt;
  gameTime: number;
  lightLevel: number | null;
}

/** Sources de lumière PONCTUELLES de la scène : lumières posées (carte) + lumières portées (les deux
 *  camps en combat, le groupe en exploration — une torche révèle son porteur). SOURCE UNIQUE : le champ
 *  mécanique (`sceneLightField`) et le rendu (les lampes du monde volumique) lisent la MÊME liste, donc
 *  le même gate de port et les mêmes rayons. PUR. */
export function sceneLightSources(s: Pick<VisionInput, 'scene' | 'battle' | 'party' | 'meneurChoisi' | 'partyPos' | 'catalogue'>, cat: Catalogue = s.catalogue ?? catalogueDuProcessus()): LightSource[] {
  const mpt = sceneMetresPerTile(s.scene!);
  const sources = [...mapLights(s.scene!, cat)];
  if (s.battle) {
    sources.push(...(s.battle.lumieres ?? []));
    for (const c of s.battle.combatants) sources.push(...combatantLights(c, mpt, cat));
    return sources;
  }
  // Combattant SYNTHÉTIQUE du groupe : items + armes tenues + effets actifs agrégés → `combatantLights`
  // applique LE MÊME gate de port qu'en combat (un objet rangé n'éclaire pas ; une lanterne portée /
  // un sort Lumière oui). Le gate vit en UN seul endroit (combatantLights), pas redupliqué ici.
  // UNE source pour tout le groupe (les émetteurs de TOUS les héros à la case du groupe, jamais
  // additionnés), PORTÉE par le MENEUR : c'est son jeton, et lui seul, qui marche à l'écran — sans ce
  // porteur nommé, la lampe du groupe reste clouée à la case logique pendant que le quad la traverse.
  const party = s.party ?? [];
  sources.push(...combatantLights({
    id: meneurDuMonde({ party, meneurChoisi: s.meneurChoisi })?.id,
    pos: s.partyPos,
    items: party.flatMap((p) => p.items ?? []),
    weapons: party.flatMap((p) => p.weapons ?? []),
    activeEffects: party.flatMap((p) => effetsAgissants(p).map(({ light }) => ({ light }))),
  }, mpt, cat));
  return sources;
}

type EntreesDeLaVue = { ambient: number; sources: LightSource[]; voile: VoileDeVue };

/** Les champs de lumière d'une scène, un par extension des rayons, retenus sur leurs entrées écrites en JSON et le
 *  catalogue : le survol de chaque cible, chaque perception de l'IA et la vue du groupe lisent le même calcul. */
const champsDeLaScene = memoByRefDeps<Scene, Map<number, LightField>>();

/** Le champ de lumière de `scene` sous ses `entrees`, chaque rayon majoré de `extensionTiles` (`Viewer.extensionTiles`). */
function champDeLumiere(scene: Scene, entrees: EntreesDeLaVue, cat: Catalogue, extensionTiles: number): LightField {
  const { ambient, sources, voile: { fumee } } = entrees;
  const champs = champsDeLaScene(scene, [JSON.stringify([ambient, sources, fumee]), cat], () => new Map());
  const connu = champs.get(extensionTiles);
  if (connu) return connu;
  const champ = computeLightField(scene, ambient, sources, fumee, undefined, cat, extensionTiles);
  champs.set(extensionTiles, champ);
  return champ;
}

/** Champ de lumière de la scène (SOURCE UNIQUE pour la vue du groupe, la perception ennemie et l'éclairage du
 *  combat) : plancher ambiant + `sceneLightSources`, chaque rayon majoré de `extensionTiles` (`Viewer.extensionTiles`). */
export function sceneLightField(s: VisionInput, cat: Catalogue = s.catalogue ?? catalogueDuProcessus(), extensionTiles = 0): { light: LightField } {
  return { light: champDeLumiere(s.scene!, entreesDeLaVue(s, cat), cat, extensionTiles) };
}

/** Les entrées de la vue de `s` : plancher ambiant, `sceneLightSources` et voile du lieu (`voileDuLieu`). */
export function entreesDeLaVue(s: VisionInput, cat: Catalogue): EntreesDeLaVue {
  return {
    ambient: ambientScalar(s.scene!, s.gameTime, s.lightLevel, cat),
    sources: sceneLightSources(s, cat),
    voile: voileDuLieu({ ...s, catalogue: cat }, null),
  };
}

/** Triche de recette (`__wfrp.fog`) : révèle TOUTE la carte (brouillard OFF) pour diagnostiquer le RENDU
 *  sans la vision. Drapeau de module (hors state) basculé par le devtool, qui force un re-render. */
let REVEAL_ALL = false;
export const setRevealAll = (v: boolean): void => { REVEAL_ALL = v; };

/** Champ de lumière PLAT (plein jour) : le repli pour REVEAL_ALL / `!scene`, où aucune occlusion iso n'a
 *  de sens mais un consommateur attend un `LightField` valide. */
const FLAT_LIGHT = Object.freeze({ at: () => 1, ambient: 1 }); // #2097

/** Les lumières que portent `porteurs` et qui éclairent une case que le groupe de `s` voit, sans dire qui les porte
 *  (`BattleState.lumieres`). PUR. MyEdO/game#6358 */
export function lumieresDe(s: VisionInput, porteurs: readonly Combatant[]): LightSource[] {
  const { scene } = s;
  if (!scene) return [];
  const cat = s.catalogue ?? catalogueDuProcessus();
  const cases = [...computeStateVisible(s)].map((k) => k.split(',').map(Number));
  return porteurs.flatMap((c) => combatantLights(c, sceneMetresPerTile(scene))).map(({ srcId: _porteur, ...source }) => source).filter((source) => {
    const champ = computeLightField(scene, 0, [source], [], undefined, cat);
    return cases.some(([x, y, z]) => champ.at(x, y, z) > 0);
  });
}

/** Le camp par les yeux de qui la bataille se voit : celui des combattants de `party`, `groupe` sans eux. PUR. MyEdO/game#6358 */
export function campDuGroupe({ battle, party }: Pick<VisionInput, 'battle' | 'party'>): Camp {
  const engage = battle?.combatants.find((c) => party?.some((h) => h.id === c.id));
  return engage ? campOf(engage) : 'groupe';
}

/** `c` est-il du camp du groupe (`campDuGroupe`) : lui, ou l'autre corps de son couple monté (`corpsDuCouple`). */
export function duCampDuGroupe(s: Pick<VisionInput, 'battle' | 'party'>, c: Combatant): boolean {
  const camp = campDuGroupe(s);
  return corpsDuCouple(s.battle, c).some((x) => campOf(x) === camp);
}

/** Les cases (`x,y,z`) sous le corps (`combatGeomOfList`) de chaque combattant posé du camp du groupe (`duCampDuGroupe`),
 *  hors structure : le groupe sait où se tiennent les siens et ce qu'ils foulent. */
function casesDuCampDuGroupe(s: VisionInput, cat: Catalogue): string[] {
  const combattants = s.battle?.combatants ?? [];
  return combattants.filter((c) => !isStructure(c) && duCampDuGroupe(s, c)).flatMap((c) => {
    const corps = combatGeomOfList(combattants, c);
    const pos = corps.pos;
    return pos ? pointsDuCorps(s.scene, corps, pos, cat).map((p) => `${p.x},${p.y},${p.z ?? 0}`) : [];
  });
}

/**
 * Le spectateur que forment `porteurs`, posés à `pos` : le rayon de vue du niveau de lumière de la scène, celui du
 * niveau `jour` pour qui voit dans l'obscurité (`traitSeesInDark`), la portée claire et l'extension des sources de la
 * Vision nocturne (op `visionNocturne` des Talents possédés, répétée par Niveau, `talentPassiveMods`) converties à
 * l'échelle de la scène, et en pleine lumière ambiante sa plus longue op `visionLointaine`. Plusieurs porteurs (le groupe en exploration) gardent le meilleur de chacun. SOURCE UNIQUE du
 * regard : vue du groupe, perception de l'IA, éclairage du combat. PUR. `LDB 11 l.176` ; `LDB 85 l.191` ; `LDB 85 l.429`
 */
export function spectateurDe(scene: Scene, gameTime: number, porteurs: readonly Combatant[], pos: PointVu, cat: Catalogue): Viewer {
  const mpt = sceneMetresPerTile(scene);
  const seesInDark = porteurs.some((c) => traitSeesInDark(c.traits, cat));
  let porteeM = 0;
  let extensionM = 0;
  for (const c of porteurs) {
    let p = 0, e = 0;
    for (const { op } of talentPassiveMods(c, cat)) if (op.op === 'visionNocturne') { p += op.porteeM; e += op.extensionM; }
    porteeM = Math.max(porteeM, p);
    extensionM = Math.max(extensionM, e);
  }
  // MDG 06 l.265 ; DPG 34 l.195
  const auLoinM = ambientScalar(scene, gameTime, null, cat) < regle('eclairage-seuil-pleine-lumiere', cat) ? 0
    : Math.max(0, ...porteurs.flatMap((c) => passiveMods(c, cat).map(({ op }) => (op.op === 'visionLointaine' ? op.porteeM : 0))));
  const base = Math.max(baseSightTiles(scene, gameTime, cat), rayonEnCases(auLoinM, mpt));
  return {
    pos, z: pos.z,
    radiusTiles: seesInDark ? Math.max(base, entreeDe('lightLevels', 'jour', cat)?.baseSightTiles ?? 0) : base,
    darkTiles: rayonEnCases(porteeM, mpt),
    extensionTiles: rayonEnCases(extensionM, mpt),
    seesInDark,
  };
}

/** La case d'où `c` regarde : la sienne en combat, sous son corps (`pointDeVueDe`), celle du groupe hors combat ; aucune
 *  en combat sans case. PUR. */
export function caseDuRegard(s: Pick<VisionInput, 'battle' | 'partyPos'>, c: Pick<Combatant, 'pos' | 'size' | 'footprint' | 'altitude'>): PointVu | undefined {
  return s.battle ? c.pos && pointDeVueDe(c, c.pos) : s.partyPos;
}

/** L'éclairage de la case `vise` pour `porteur` qui regarde depuis `depuis` (`spectateurDe`), sous le champ de lumière de
 *  `s` étendu par sa Vision nocturne (`sceneLightField`, `eclairageDeLaCase`). SOURCE UNIQUE de l'éclairage d'une case pour
 *  un porteur : cible d'une attaque, attaquant d'une parade, cases d'un Test à la vue. PUR. CRB 024 l.31 */
export function eclairagePourLePorteur(s: VisionInput, porteur: Combatant, depuis: PointVu, vise: Pt, cat: Catalogue): 'plein' | 'penombre' | 'noir' {
  const regard = spectateurDe(s.scene!, s.gameTime, [porteur], depuis, cat);
  return eclairageDeLaCase(vise, sceneLightField(s, cat, regard.extensionTiles).light, regard, cat, s.scene);
}

/** `porteur` se tient-il sur une case en pleine lumière (`enPleineLumiere`), sous le champ de lumière de `s` sans
 *  extension de regard ? Faux sans scène ni case. PUR. ADE II 04 l.367 */
export function tenuEnPleineLumiere(s: VisionInput, porteur: Combatant, cat: Catalogue): boolean {
  const pos = s.scene && caseDuRegard(s, porteur);
  return !!pos && enPleineLumiere(pos, sceneLightField(s, cat).light, cat);
}

/** Les yeux du groupe : les alliés vivants en combat, sinon la position du groupe. PUR. */
export function regardsDuGroupe(scene: Scene, s: VisionInput, cat: Catalogue): Viewer[] {
  const { battle } = s;
  if (!battle) return [{ ...spectateurDe(scene, s.gameTime, s.party ?? [], s.partyPos, cat), voile: voileDuLieu({ ...s, catalogue: cat }, null) }];
  // Brouillard PARTY-ONLY : seuls les combattants du camp du GROUPE (`campDuGroupe` : manuels, ou héros coop d'autres joueurs)
  // révèlent la carte. Un PNJ allié piloté par l'IA (`aiControlled` : défenseur de siège, équipage
  // d'une pièce) ne contribue PAS à la vue du groupe — sinon il dévoilerait tout le champ adverse.
  // Une pièce INERTE (affût de baliste/canon, côté allié `kind:'heros'` mais SANS IA) n'a pas d'yeux :
  // postée sur le rempart (z=1), elle dévoilerait sinon tout le champ d'en contrebas par-dessus le parapet.
  // `z` du viewer = ÉTAGE du combattant (vision cross-niveau : un défenseur sur le rempart z=1 voit en contrebas z=0).
  const camp = campDuGroupe(s);
  return battle.combatants
    .filter((c) => campOf(c) === camp && !c.aiControlled && !c.inert && !isOutOfAction(c, cat))
    .flatMap((c) => {
      const pos = caseDuRegard(s, c);
      return pos ? [{ ...spectateurDe(scene, s.gameTime, [c], pos, cat), voile: voileDuLieu({ ...s, catalogue: cat }, c) }] : [];
    });
}

/** Toutes les cases construites (tous les étages) — repli REVEAL_ALL (recette : brouillard OFF).
 *  Mémoïsé par IDENTITÉ de `scene` (`memoByRef`, patron unique) : ne lit que `dimensions`/`layers`,
 *  dont toute mutation renvoie une NOUVELLE réf de scène. L'identité STABLE du Set compte autant que
 *  son contenu — c'est elle que les memos du rendu (`buildFloors`/`buildWalls`… via `visible`)
 *  observent : réallouer un Set identique à chaque pas leur fait reprojeter toute la carte. */
const allTiles = memoByRef((scene: Scene): Set<string> => {
  const all = new Set<string>();
  const { w, h } = scene.dimensions;
  for (const lvl of scene.layers) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) all.add(`${x},${y},${lvl.z}`);
  return all;
});

/** Ensemble des cases (`"x,y,z"`) où le groupe voit actuellement un corps à `altitude`, le sol d'office : union des alliés vivants en
 *  combat, sinon depuis la position du groupe en exploration. PUR (dérivé de l'état). */
export function computeStateVisible(s: VisionInput, altitude?: number): Set<string> {
  return computeStateVisibleAndLight(s, altitude).visible;
}

type VueEtLumiere = { visible: Set<string>; light: LightField };

/** Les vues d'une scène, une par altitude des corps cherchés, mémoïsées sur les entrées de `VisionInput` et le drapeau `REVEAL_ALL` : la transition du
 *  jeu et le rendu lisent le MÊME calcul. */
const vuesDeLaScene = memoByRefDeps<Scene, Map<number, VueEtLumiere>>();

/** Les vues d'une scène, une par altitude, mémoïsées sur ses entrées écrites en JSON (celles de `computeLightField` et de `computeVisible`,
 *  et les cases du camp du groupe, `casesDuCampDuGroupe`) et le catalogue : un pas qui ne change ni lumière, ni fumée,
 *  ni regard ni case du groupe la retrouve. */
const vuesDesEntrees = memoByRefDeps<Scene, Map<number, VueEtLumiere>>();

/** `computeStateVisible` + champ de LUMIÈRE en UN calcul : le champ de lumière (potentiellement lourd) ne
 *  tourne qu'UNE fois par entrées (l'iso a besoin des deux — vue ET voile d'éclairage des sols). REVEAL_ALL /
 *  `!scene` retournent un champ PLAT (plein jour) valide pour ne jamais casser le consommateur. */
export function computeStateVisibleAndLight(s: VisionInput, altitude = 0): VueEtLumiere {
  const scene = s.scene;
  if (!scene) return { visible: new Set(), light: FLAT_LIGHT };
  const cat = s.catalogue ?? catalogueDuProcessus();
  const calculer = (): VueEtLumiere => {
    if (REVEAL_ALL) return { visible: allTiles(scene), light: FLAT_LIGHT };
    const entrees = entreesDeLaVue(s, cat);
    const { ambient, sources, voile } = entrees, vise = voile.fumee.length ? altitude : 0;
    const viewers = regardsDuGroupe(scene, s, cat);
    const siens = casesDuCampDuGroupe(s, cat);
    const vues = vuesDesEntrees(scene, [JSON.stringify([ambient, sources, voile, viewers, siens]), cat], () => new Map());
    const connue = vues.get(vise);
    if (connue) return connue;
    const light = champDeLumiere(scene, entrees, cat, 0);
    // Chaque regard sous le champ de ses sources étendues par sa Vision nocturne (`extensionTiles`).
    const parExtension = [...new Set(viewers.map((v) => v.extensionTiles ?? 0))].map((ext) => computeVisible(
      scene, viewers.filter((v) => (v.extensionTiles ?? 0) === ext), champDeLumiere(scene, entrees, cat, ext), undefined, cat, vise));
    const vue = { visible: reunirLesVues(parExtension, siens), light };
    vues.set(vise, vue);
    return vue;
  };
  const vues = vuesDeLaScene(scene, [s.battle, s.party, s.meneurChoisi, s.partyPos, s.gameTime, s.lightLevel, s.travelPlan, s.tourDeCampagne, s.compagnieDuGroupe, cat, REVEAL_ALL], () => new Map());
  const vue = vues.get(altitude) ?? calculer();
  vues.set(altitude, vue);
  return vue;
}

/** La perception d'un combattant, mémoïsée par son IDENTITÉ (combattant muté en place, jamais gelé : `memoByRef` ne
 *  convient pas) sur la scène, le catalogue, la version des datasets et les entrées écrites en JSON (celles de
 *  `computeLightField` et son regard) : un tour d'IA qui ne change ni lumière, ni fumée, ni regard la retrouve. */
const perceptionDuCombattant = memoParIdentiteEtDeps<Combatant, ReadonlySet<string>>();

/** Cases où un combattant donné PERÇOIT un corps à `altitude` (Ligne de Vue + lumière, vision nocturne incluse), avec le MÊME
 *  champ de lumière que le groupe → vision réciproque de l'IA. PUR. */
export function perceivedTiles(s: VisionInput, viewer: Combatant, altitude = 0): ReadonlySet<string> {
  const scene = s.scene;
  if (!scene || !viewer.pos) return new Set();
  const cat = s.catalogue ?? catalogueDuProcessus();
  const entrees = entreesDeLaVue(s, cat);
  const { ambient, sources, voile } = entrees;
  const regard = { ...spectateurDe(scene, s.gameTime, [viewer], pointDeVueDe(viewer, viewer.pos), cat), voile: voileDuLieu({ ...s, catalogue: cat }, viewer) };
  const vise = regard.voile.fumee.length ? altitude : 0;
  return perceptionDuCombattant(viewer, [scene, cat, versionDesDatasets(), JSON.stringify([ambient, sources, voile.fumee, regard, vise])], () =>
    computeVisible(scene, [regard], champDeLumiere(scene, entrees, cat, regard.extensionTiles ?? 0), undefined, cat, vise));
}

/** L'exploré de `s` où les cases `keys` sont fondues dans celui de la scène courante (union persistante, ne perd
 *  jamais l'ancien) ; `null` sans scène, sans case neuve, ou au déplacement libre, où tout lieu est connu. PUR. */
export function exploreAvec(s: Pick<EtatDeJeu, 'scene' | 'explored'>, keys: Iterable<string>): EtatDeJeu['explored'] | null {
  const { scene, explored } = s;
  if (!scene || scene.deplacement === 'libre') return null;
  const prev = explored[scene.id];
  const merged = new Set(prev);
  for (const k of keys) merged.add(k);
  return merged.size === (prev?.length ?? 0) ? null : { ...explored, [scene.id]: [...merged] };
}
