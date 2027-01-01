/**
 * Brouillard de guerre — couche NOYAU : assemble les `Viewer`/sources de lumière depuis l'état (groupe
 * en exploration, alliés vivants en combat) et délègue au moteur PUR `vision.ts`. `visible` est DÉRIVÉ,
 * jamais stocké : `computeStateVisibleAndLight`, mémoïsé sur ses entrées (`memoByRefDeps`), sert le
 * rendu comme le noyau. L'EXPLORÉ par scène (`explored[sceneId]`, persistant) en est l'union, que la
 * transition du jeu accumule (`transitionDuJeu.ts`, `exploreAvec`).
 */
import type { Scene, SceneDeLaPartie } from './monde/scene';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { distanceEntre } from '../engine/grid';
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
  reunirLesVues,
  sousLesTenebres,
  type LightSource,
  type Viewer,
  type LightField,
} from './monde/vision';
import { traitSeesInDark } from '../engine/traits/dispatch';
import { lancerDe } from '../engine/dispel';
import { passiveMods } from '../engine/trauma';
import { cleDuRegard, type CleDuRegard } from './monde/cleDuRegard';
import { memoByRef, memoByRefDeps } from './monde/sceneMemo';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import { versionDesDatasets } from '../data/versionDataset';
import { capDuGroupe, corpsDuCouple, meneurDuMonde } from './monde/combatants';
import { losClear, pointDeVueDe, type PointVu, type VoileDeVue } from './monde/lineOfSight';
import { voileDuLieu } from './meteoDuLieu';
import { isOutOfAction } from '../engine/conditions';
import { campOf } from '../engine/relations';
import { blocDuGroupe, campDuGroupe } from './blocs';
import { opsDuPorteur } from '../engine/trauma';
import { isStructure } from '../engine/structures';
import { combatGeomOfList } from './mount';
import { pointsDuCorps } from './monde/footprint';
import { zonesEnJeu, type BattleZone, type PartDeZone } from './monde/zones';
import { tenebresAPercer } from '../engine/perception';
import type { Combatant } from '../engine/types';
import type { BattleState, EtatDeJeu, EtatObserve } from './etat';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { effetsAgissants } from '../engine/suspension';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

/** Tranche d'état nécessaire au calcul de visibilité : ses champs sont les dépendances du mémo `vuesDeLaScene`. */
export interface VisionInput extends Pick<EtatObserve, 'travelPlan' | 'tourDeCampagne' | 'compagnieDuGroupe' | 'facing'> {
  catalogue?: Catalogue;
  scene: SceneDeLaPartie | null;
  battle: (Pick<BattleState, 'zones' | 'lumieres'> & Partial<Pick<BattleState, 'camps'>> & { combatants: Combatant[] }) | null;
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
export function sceneLightSources(s: Pick<VisionInput, 'scene' | 'battle' | 'party' | 'meneurChoisi' | 'partyPos' | 'catalogue' | 'facing'>, cat: Catalogue = s.catalogue ?? catalogueDuProcessus()): LightSource[] {
  const amplis = (s.battle ? s.battle.combatants : (s.party ?? []).map((p) => ({ ...p, pos: s.partyPos })))
    .flatMap((c) => (c.pos && !c.dead ? opsDuPorteur(c, 'amplifieLesLumieres', cat).map((o) => ({ ...o, radiusM: (c.activeEffects?.some((e) => e.light) ? o.radiusEnLumiereM : undefined) ?? o.radiusM, pos: c.pos! })) : []));
  if (!amplis.length) return sourcesPosees(s, cat);
  const echelle = echelleDe(s.scene), mpt = sceneMetresPerTile(s.scene!);
  return sourcesPosees(s, cat).map((l) => {
    const plusM = Math.max(0, ...amplis.filter((a) => distanceEntre(echelle, a.pos, l.pos) * mpt <= a.radiusM).map((a) => a.plusM));
    return plusM ? { ...l, radiusTiles: l.radiusTiles + rayonEnCases(plusM, mpt) } : l;
  });
}

/** Les sources de `sceneLightSources`, avant ce qui les amplifie (`amplifieLesLumieres`). VDM 25 l.22 */
function sourcesPosees(s: Pick<VisionInput, 'scene' | 'battle' | 'party' | 'meneurChoisi' | 'partyPos' | 'facing'>, cat: Catalogue): LightSource[] {
  const mpt = sceneMetresPerTile(s.scene!);
  const sources = [...mapLights(s.scene!, cat)];
  for (const { lumiere, vortex } of zonesEnJeu(s)) {
    if (!lumiere || lumiere === 'tenebres') continue;
    const pos = vortex?.centre ?? lumiere.centre;
    sources.push({ pos, z: pos.z, radiusTiles: rayonEnCases(lumiere.radiusM, mpt), ...(vortex ? { carried: true } : {}), ...(lumiere.tone ? { tone: lumiere.tone } : {}) });
  }
  if (s.battle) {
    sources.push(...(s.battle.lumieres ?? []));
    for (const c of s.battle.combatants) sources.push(...combatantLights(c, mpt, cat, s.facing[c.id]));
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
    passifsProjetes: party.flatMap((p) => p.passifsProjetes ?? []),
    mutations: party.flatMap((p) => p.mutations ?? []),
  }, mpt, cat, capDuGroupe(s)));
  return sources;
}

type EntreesDeLaVue = { ambient: number; sources: LightSource[]; voile: VoileDeVue; tenebres: readonly PartDeZone[] };

/** Les champs de lumière d'un lieu (`cleDuRegard`), un par extension des rayons, retenus sur leurs entrées écrites en JSON et le
 *  catalogue : le survol de chaque cible, chaque perception de l'IA et la vue du groupe lisent le même calcul. */
const champsDeLaScene = memoByRefDeps<CleDuRegard, Map<number, LightField>>();

/** Le champ de lumière du lieu `scene` sous ses `entrees`, chaque rayon majoré de `extensionTiles` (`Viewer.extensionTiles`). */
function champDeLumiere(scene: Scene, entrees: EntreesDeLaVue, cat: Catalogue, extensionTiles: number): LightField {
  const { ambient, sources, voile: { fumee }, tenebres } = entrees;
  const champs = champsDeLaScene(cleDuRegard(scene, cat), [JSON.stringify([ambient, sources, fumee, tenebres]), cat], () => new Map());
  const connu = champs.get(extensionTiles);
  if (connu) return connu;
  const champ = sousLesTenebres(scene, computeLightField(scene, ambient, sources, fumee, undefined, cat, extensionTiles), tenebres, sources, cat);
  champs.set(extensionTiles, champ);
  return champ;
}

/** Champ de lumière de la scène (SOURCE UNIQUE pour la vue du groupe, la perception ennemie et l'éclairage du
 *  combat) : plancher ambiant + `sceneLightSources`, chaque rayon majoré de `extensionTiles` (`Viewer.extensionTiles`). */
export function sceneLightField(s: VisionInput, cat: Catalogue = s.catalogue ?? catalogueDuProcessus(), extensionTiles = 0): { light: LightField } {
  return { light: champDeLumiere(s.scene!, entreesDeLaVue(s, cat), cat, extensionTiles) };
}

/** Les entrées de la vue de `s` : plancher ambiant, `sceneLightSources`, voile du lieu (`voileDuLieu`) et cases
 *  noires des zones en jeu. VDM 51 l.127-136 */
export function entreesDeLaVue(s: VisionInput, cat: Catalogue): EntreesDeLaVue {
  return {
    ambient: ambientScalar(s.scene!, s.gameTime, s.lightLevel, cat),
    sources: sceneLightSources(s, cat),
    voile: voileDuLieu({ ...s, catalogue: cat }, null),
    tenebres: zonesEnJeu(s).flatMap((z) => (z.lumiere === 'tenebres' ? z.tiles : [])),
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
  return porteurs.flatMap((c) => combatantLights(c, sceneMetresPerTile(scene), s.catalogue, s.facing[c.id])).map(({ srcId: _porteur, ...source }) => source).filter((source) => {
    const champ = computeLightField(scene, 0, [source], [], undefined, cat);
    return cases.some(([x, y, z]) => champ.at(x, y, z) > 0);
  });
}

/** `c` est-il du bloc du groupe (`blocDuGroupe`) : lui, ou l'autre corps de son couple monté (`corpsDuCouple`). */
export function duCampDuGroupe(s: Pick<VisionInput, 'battle' | 'party'>, c: Combatant): boolean {
  const bloc = blocDuGroupe(s);
  return corpsDuCouple(s.battle, c).some((x) => campOf(x) === bloc);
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
 * Vision nocturne (op `visionNocturne` de ses passifs, celle d'un Talent répétée par Niveau) converties à
 * l'échelle de la scène, et en pleine lumière ambiante sa plus longue op `visionLointaine`. Plusieurs porteurs (le groupe en exploration) gardent le meilleur de chacun. SOURCE UNIQUE du
 * regard : vue du groupe, perception de l'IA, éclairage du combat. PUR. `LDB 11 l.176` ; `LDB 85 l.191` ; `LDB 85 l.429` ; MSRC 61 l.27
 */
export function spectateurDe(scene: Scene, gameTime: number, porteurs: readonly Combatant[], pos: PointVu, cat: Catalogue): Viewer {
  const mpt = sceneMetresPerTile(scene);
  const seesInDark = porteurs.some((c) => traitSeesInDark(c.traits, cat));
  let porteeM = 0;
  let extensionM = 0;
  for (const c of porteurs) {
    let p = 0, e = 0, facteur = 1;
    for (const o of opsDuPorteur(c, 'visionNocturne', cat)) { p += o.rangeM ?? 0; e += o.extensionM ?? 0; facteur *= o.facteur ?? 1; }
    porteeM = Math.max(porteeM, p * facteur);
    extensionM = Math.max(extensionM, e * facteur);
  }
  // MDG 29 l.134 ; DPG 34 l.195
  const auLoinM = ambientScalar(scene, gameTime, null, cat) < regle('eclairage-seuil-pleine-lumiere', cat) ? 0
    : Math.max(0, ...porteurs.flatMap((c) => passiveMods(c, cat).map(({ op }) => (op.op === 'visionLointaine' ? op.rangeM : 0))));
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

/** La case où se tient `c` : la sienne en combat, celle du groupe hors combat. */
export const caseOuSeTient = (s: Pick<VisionInput, 'battle' | 'partyPos'>, c: Pick<Combatant, 'pos'>): Pt | undefined => (s.battle ? c.pos : s.partyPos);

/** L'éclairage de la case `vise` pour `porteur` qui regarde depuis `depuis` (`spectateurDe`), sous le champ de lumière de
 *  `s` étendu par sa Vision nocturne (`sceneLightField`, `eclairageDeLaCase`). SOURCE UNIQUE de l'éclairage d'une case pour
 *  un porteur : cible d'une attaque, attaquant d'une parade, cases d'un Test à la vue. PUR. CRB 024 l.31 */
export function eclairagePourLePorteur(s: VisionInput, porteur: Combatant, depuis: PointVu, vise: Pt, cat: Catalogue): 'plein' | 'penombre' | 'noir' {
  const regard = { ...spectateurDe(s.scene!, s.gameTime, [porteur], depuis, cat), ...tenebresTenues(s, porteur, cat) };
  return eclairageDeLaCase(vise, sceneLightField(s, cat, regard.extensionTiles).light, regard, cat, s.scene);
}

const DIRECTIONS_ALENTOUR = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]] as const;

/** Les points d'où un corps en `pos` regarde par-dessus et autour des obstacles (op `regardDepuis` de `corps` `alentour`) : à la
 *  distance de l'op tout autour, là où rien ne l'en sépare, et au-dessus de lui. EDOC 084 l.39 */
function pointsAlentour<P extends PointVu>(scene: Scene | null, porteurs: readonly Combatant[], pos: P, cat: Catalogue): P[] {
  const metres = Math.max(0, ...porteurs.flatMap((c) => opsDuPorteur(c, 'regardDepuis', cat)).map((o) => o.metres ?? 0));
  if (!scene || !metres) return [];
  const pas = metres / sceneMetresPerTile(scene);
  const autour = DIRECTIONS_ALENTOUR.map(([dx, dy]): P => ({ ...pos, x: pos.x + dx * pas, y: pos.y + dy * pas }));
  return [...autour.filter((p) => losClear(scene, pos, p, undefined, cat)), { ...pos, altitude: (pos.altitude ?? 0) + metres }];
}

/** `c` posé en chacun de ses `pointsAlentour`. */
const yeuxAlentour = (scene: Scene | null, c: Combatant, cat: Catalogue): Combatant[] =>
  (c.pos ? pointsAlentour(scene, [c], { ...c.pos, altitude: c.altitude }, cat).map(({ altitude, ...pos }) => ({ ...c, pos, altitude })) : []);

/** Les corps en jeu par les yeux desquels `c` regarde : le sien, et ceux que lui prête un effet (op `regardDepuis`), le lanceur, ce
 *  que son sort a invoqué ou ceux qu'il atteint, le sien porté alentour (`yeuxAlentour`) et fermé sous `exclusif` ; sous un `tantQue`, tant qu'il est tenu (`passifsProjetes`). VDM 69 l.285-295 ; LDB 42 l.148-155, l.215-226 ; ADE3 64 l.39 */
export function yeuxDe(s: Pick<VisionInput, 'battle' | 'scene'>, c: Combatant, cat: Catalogue): Combatant[] {
  const enJeu = (): Combatant[] => (s.battle?.combatants ?? []).filter((x) => x.id !== c.id && x.pos && !isOutOfAction(x, cat));
  let tenus: ReadonlySet<string> | undefined;
  const tenu = (o: GameOp): boolean => (tenus ??= new Set((c.passifsProjetes ?? []).map(({ op }) => JSON.stringify(op)))).has(JSON.stringify(o));
  const prets = effetsAgissants(c).flatMap((e) => (e.passive ?? []).flatMap((o) => (o.op !== 'tantQue' ? [o] : o.passive.some((p) => p.op === 'regardDepuis') && tenu(o) ? o.passive : [])).flatMap((o) => {
    if (o.op !== 'regardDepuis' || o.corps === 'zone' || o.corps === 'alentour') return [];
    const lancer = lancerDe(e);
    const corps = enJeu().filter((x) => (o.corps === 'lanceur' ? x.id === lancer?.casterId : o.corps === 'cibles' ? !!lancer && effetsAgissants(x).some((f) => { const l = lancerDe(f); return l?.casterId === lancer.casterId && l.spellId === lancer.spellId; }) : x.summon?.byId === c.id && x.summon.spellId === lancer?.spellId));
    return corps.length ? [{ corps, exclusif: o.exclusif }] : [];
  }));
  return [...(prets.some((p) => p.exclusif) ? [] : [c, ...yeuxAlentour(s.scene, c, cat)]), ...new Set(prets.flatMap((p) => p.corps))];
}

/** Les zones de ses Sorts que `c` voit où qu'il soit (op `regardDepuis` de `corps` `zone`), celles où ses Sorts visent seules sous `viser`. HEPG 45 l.149-155 */
export const zonesVues = (s: Pick<VisionInput, 'battle' | 'scene'>, c: Combatant, viser = false): BattleZone[] => {
  const lancers = effetsAgissants(c).flatMap((e) => ((e.passive ?? []).some((o) => o.op === 'regardDepuis' && o.corps === 'zone' && (!viser || o.viser)) ? lancerDe(e) ?? [] : []));
  return lancers.length ? zonesEnJeu(s).filter((z) => lancers.some((l) => l.casterId === z.casterId && l.spellId === z.source?.id)) : [];
};

/** Les cases (`x,y,z`) des zones que voient `yeux` (`zonesVues`). */
const casesVuesParUneZone = (s: VisionInput, yeux: readonly Combatant[]): string[] =>
  yeux.flatMap((c) => zonesVues(s, c)).flatMap((z) => z.tiles.map((p) => `${p.x},${p.y},${p.z ?? 0}`));

/** Ceux du camp du groupe qui voient pour lui en combat : jamais un allié mené par l'IA ni une pièce inerte. PUR. */
export function yeuxDuGroupe(s: Pick<VisionInput, 'battle' | 'party'>, cat: Catalogue): Combatant[] {
  const camp = campDuGroupe(s);
  return (s.battle?.combatants ?? []).filter((c) => c.camp === camp && !c.aiControlled && !c.inert && !isOutOfAction(c, cat));
}

/** Les yeux du groupe : les alliés vivants en combat, sinon la position du groupe. PUR. */
export function regardsDuGroupe(scene: Scene, s: VisionInput, cat: Catalogue): Viewer[] {
  const { battle } = s;
  if (!battle) return [s.partyPos, ...pointsAlentour(scene, s.party ?? [], s.partyPos, cat)].map((pos) => ({ ...spectateurDe(scene, s.gameTime, s.party ?? [], pos, cat), voile: voileDuLieu({ ...s, catalogue: cat }, null) }));
  // Brouillard PARTY-ONLY : seuls les combattants du camp du GROUPE (`campDuGroupe` : manuels, ou héros coop d'autres joueurs)
  // révèlent la carte. Un PNJ allié piloté par l'IA (`aiControlled` : défenseur de siège, équipage
  // d'une pièce) ne contribue PAS à la vue du groupe — sinon il dévoilerait tout le champ adverse.
  // Une pièce INERTE (affût de baliste/canon, côté allié `camp: 'groupe'` mais SANS IA) n'a pas d'yeux :
  // postée sur le rempart (z=1), elle dévoilerait sinon tout le champ d'en contrebas par-dessus le parapet.
  // `z` du viewer = ÉTAGE du combattant (vision cross-niveau : un défenseur sur le rempart z=1 voit en contrebas z=0).
  return yeuxDuGroupe(s, cat).flatMap((c) => regardsDe(scene, s, c, cat));
}

/** Les ténèbres des zones en jeu que `c` a encore à percer (`tenebresAPercer`). VDM 27 l.185 */
const tenebresTenues = (s: VisionInput, c: Combatant, cat: Catalogue): { tenebres?: PartDeZone[] } => {
  const parts = zonesEnJeu(s).flatMap((z) => (z.lumiere === 'tenebres' && tenebresAPercer(c, z.casterId, cat) ? z.tiles : []));
  return parts.length ? { tenebres: parts } : {};
};

/** Les regards de `c` en jeu, un par corps qui lui prête ses yeux (`yeuxDe`). */
const regardsDe = (scene: Scene, s: VisionInput, c: Combatant, cat: Catalogue): Viewer[] =>
  yeuxDe(s, c, cat).flatMap((x) => (x.pos ? [{ ...spectateurDe(scene, s.gameTime, [x], pointDeVueDe(x, x.pos), cat), ...tenebresTenues(s, x, cat), voile: voileDuLieu({ ...s, catalogue: cat }, x) }] : []));

/** Ce que voient les `regards`, chacun sous le champ de ses sources étendues par sa Vision nocturne (`extensionTiles`), et les
 *  cases `siens`, un corps cherché à `vise`. */
function vueDesRegards(scene: Scene, entrees: EntreesDeLaVue, regards: readonly Viewer[], siens: Iterable<string>, cat: Catalogue, vise: number): Set<string> {
  const vues = [...new Set(regards.map((v) => v.extensionTiles ?? 0))].map((ext) => computeVisible(
    scene, regards.filter((v) => (v.extensionTiles ?? 0) === ext), champDeLumiere(scene, entrees, cat, ext), undefined, cat, vise));
  return reunirLesVues(vues, siens);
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

/** Les vues d'un lieu (`cleDuRegard`), une par altitude, mémoïsées sur leurs entrées écrites en JSON (celles de `computeLightField` et de `computeVisible`,
 *  et les cases du camp du groupe, `casesDuCampDuGroupe`) et le catalogue : un pas qui ne change ni lumière, ni fumée,
 *  ni regard ni case du groupe la retrouve. */
const vuesDesEntrees = memoByRefDeps<CleDuRegard, Map<number, VueEtLumiere>>();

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
    const { ambient, sources, voile, tenebres } = entrees, vise = voile.fumee.length ? altitude : 0;
    const viewers = regardsDuGroupe(scene, s, cat);
    const siens = [...casesDuCampDuGroupe(s, cat), ...casesVuesParUneZone(s, s.battle ? yeuxDuGroupe(s, cat) : s.party ?? [])];
    const vues = vuesDesEntrees(cleDuRegard(scene, cat), [JSON.stringify([ambient, sources, voile, tenebres, viewers, siens]), cat], () => new Map());
    const connue = vues.get(vise);
    if (connue) return connue;
    const vue = { visible: vueDesRegards(scene, entrees, viewers, siens, cat, vise), light: champDeLumiere(scene, entrees, cat, 0) };
    vues.set(vise, vue);
    return vue;
  };
  const vues = vuesDeLaScene(scene, [s.battle, s.party, s.meneurChoisi, s.partyPos, s.gameTime, s.lightLevel, s.travelPlan, s.tourDeCampagne?.trajets, s.compagnieDuGroupe, s.facing, cat, REVEAL_ALL], () => new Map());
  const vue = vues.get(altitude) ?? calculer();
  vues.set(altitude, vue);
  return vue;
}

/** La perception d'un combattant, mémoïsée par son IDENTITÉ (combattant muté en place, jamais gelé : `memoByRef` ne
 *  convient pas) sur le lieu (`cleDuRegard`), le catalogue, la version des datasets et les entrées écrites en JSON (celles de
 *  `computeLightField` et son regard) : un tour d'IA qui ne change ni lumière, ni fumée, ni regard la retrouve. */
const perceptionDuCombattant = memoParIdentiteEtDeps<Combatant, ReadonlySet<string>>();

/** Cases où un combattant donné PERÇOIT un corps à `altitude` (Ligne de Vue + lumière, vision nocturne incluse), avec le MÊME
 *  champ de lumière que le groupe → vision réciproque de l'IA. PUR. */
export function perceivedTiles(s: VisionInput, viewer: Combatant, altitude = 0): ReadonlySet<string> {
  const scene = s.scene;
  if (!scene || !viewer.pos) return new Set();
  const cat = s.catalogue ?? catalogueDuProcessus();
  const entrees = entreesDeLaVue(s, cat);
  const { ambient, sources, voile, tenebres } = entrees;
  const regards = regardsDe(scene, s, viewer, cat);
  const vise = regards.some((r) => r.voile?.fumee.length) ? altitude : 0;
  const siens = casesVuesParUneZone(s, [viewer]);
  return perceptionDuCombattant(viewer, [cleDuRegard(scene, cat), cat, versionDesDatasets(), JSON.stringify([ambient, sources, voile.fumee, tenebres, regards, siens, vise])], () =>
    vueDesRegards(scene, entrees, regards, siens, cat, vise));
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
