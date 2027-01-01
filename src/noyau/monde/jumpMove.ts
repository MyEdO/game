import { Scene, heightAt, isWalkable } from './scene';
import { surfaceDAtterrissage, type Atterrissage } from './escalade';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { flowFromEffects } from './flow';
import { EMPTY_FLOW, testFlow } from '../../engine/flowCore';
import {
  atterrissagesDeSaut,
  footFits,
  pointDeCase,
  type MoveEnv,
  type Pt,
  coteEn,
  coteTenu,
} from './path';
import { difficulteDuSaut, drDuSaut, porteesDuSaut, rattrapageDuSaut } from '../../engine/movement';
import { peutTenter, skillBaseValue } from '../../engine/skills';
import type { Combatant } from '../../engine/types';
import { maxBy } from '../../engine/pick';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { chebyshev } from '../../engine/grid';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { footprintTiles } from './footprint';
import { memoByRefDeps } from './sceneMemo';

export type JumpPlan =
  | { kind: 'free' }
  | { kind: 'test'; flow: Extract<Flow, { kind: 'test' }> }
  | { kind: 'none'; raison: 'aucune-surface' }; // un échec tomberait sur rien (`receptionDuSaut`)

/** Qui saute, quand ce n'est pas le groupe : l'empreinte du corps, ceux qui tombent à l'échec, et les appuis où il peut
 *  tomber. */
export interface SauteurDuCombat extends Pick<MoveEnv, 'foot' | 'footSerre'> {
  tombants: readonly string[];
  appuiAdmissible: (appui: Pt) => boolean;
}

/** Le compagnon le plus sûr pour rattraper le sauteur, parmi `aPortee`. CRB 032 l.21 */
export function rattrapeurDuSaut(aPortee: readonly Combatant[], cat: Catalogue): string | undefined {
  const test = rattrapageDuSaut(cat);
  return test && maxBy(aPortee.filter((c) => peutTenter(c, test, cat)), (c) => skillBaseValue(c, test, cat))?.item.id;
}

/** Où tombe qui manque son saut `takeoff`→`landing` : sous la première case du gouffre (`surfaceDAtterrissage`), l'empreinte
 *  du sauteur ancrée à la première case du saut où elle y tient (`coteTenu`). */
function receptionDuSaut(scene: Scene, takeoff: Pt, landing: Pt, sauteur: SauteurDuCombat | undefined, cat: Catalogue): Atterrissage {
  const dx = Math.sign(landing.x - takeoff.x), dy = Math.sign(landing.y - takeoff.y);
  const corps = sauteur ?? {}, z = takeoff.z ?? 0, foot = coteEn(scene, { ...takeoff, z }, corps, cat);
  const admis = sauteur?.appuiAdmissible;
  for (let k = 1; k < chebyshev(landing, takeoff); k++) {
    const ancre = { x: takeoff.x + dx * k, y: takeoff.y + dy * k };
    const cases = footprintTiles(ancre, foot);
    const vide = cases.find((c) => !isWalkable(scene, c.x, c.y, z, undefined, cat));
    if (!vide) continue;
    const sol = surfaceDAtterrissage(scene, vide.x, vide.y, heightAt(scene, takeoff.x, takeoff.y, z), undefined, admis, cat);
    if (sol.kind === 'aucune-surface') return sol;
    const zSol = sol.to.z ?? 0;
    const cote = coteTenu(scene, { ...ancre, z: zSol }, corps, cat);
    if (cote !== null && footprintTiles(ancre, cote).every((c) => !admis || admis({ ...c, z: zSol }))) return { ...sol, to: { ...ancre, z: zSol } };
  }
  return { kind: 'aucune-surface' };
}

/**
 * Traduit un pas de SAUT (`takeoff`→`landing`, en cases cardinales) en plan jouable, SANS flux dédié :
 *  - dans la portée libre (`porteesDuSaut`) → franchissement d'office (`free`) ;
 *  - au-delà → l'Effet `test` existant (Test de la fiche `saut`, au DR que demande la distance, `drDuSaut`) dont l'ÉCHEC
 *    déclenche `fall` sur la réception du gouffre (`receptionDuSaut`) ; sans surface → refus `aucune-surface`.
 * `runUpCases` = élan en ligne droite avant décollage, mesuré en mètres à l'échelle de la scène et comparé à `M` mètres :
 * Test `avec-elan` ou `sans-elan` de la fiche `saut`. `sauteur` absent : le groupe. `rattrapeur` : qui le retient sur un
 * échec à 0 DR (`rattrapageDuSaut`). LDB 15 l.76 ; CRB 032 l.21-23, l.39
 */
export function planJump(scene: Scene, takeoff: Pt, landing: Pt, movement: number, runUpCases: number, cat: Catalogue, sauteur?: SauteurDuCombat, rattrapeur?: string): JumpPlan {
  const dist = chebyshev(landing, takeoff);
  if (dist <= porteesDuSaut(movement, echelleDe(scene), cat).libre) return { kind: 'free' };
  const sol = receptionDuSaut(scene, takeoff, landing, sauteur, cat);
  if (sol.kind === 'aucune-surface') return { kind: 'none', raison: 'aucune-surface' };
  // Chute = hauteur métrique entre la surface de décollage et celle d'atterrissage (LDB 15 l.80).
  const metres = Math.max(0, heightAt(scene, takeoff.x, takeoff.y, takeoff.z ?? 0) - sol.hauteur);
  const test = testDeRegle('saut', runUpCases * sceneMetresPerTile(scene) >= movement ? 'avec-elan' : 'sans-elan', cat);
  const requireSL = drDuSaut(movement, dist * sceneMetresPerTile(scene), cat);
  const chutes: Effect[] = sauteur
    ? sauteur.tombants.map((heroId) => ({ type: 'fall', target: 'heros', heroId, metres, to: sol.to }))
    : [{ type: 'fall', target: 'groupe', metres, to: sol.to }];
  // La réussite ne fait rien (on a déjà franchi, optimiste) ; l'échec déclenche `fall` dans le gouffre.
  const stake = combatStakeRef('saut-test', { values: { metres } }, cat);
  const jete = { ...test, difficulty: difficulteDuSaut(test.difficulty, movement, cat), ...(requireSL ? { drRequis: requireSL } : {}), stake };
  const chute = flowFromEffects(chutes), rattrapage = rattrapeur ? rattrapageDuSaut(cat) : undefined;
  const echec: Flow = rattrapage ? {
    kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: 0 },
    alors: testFlow<Effect>({ ...rattrapage, testeur: rattrapeur, stake: combatStakeRef('saut-rattrapage', { values: { metres } }, cat) }, EMPTY_FLOW, chute), sinon: chute,
  } : chute;
  return { kind: 'test', flow: testFlow<Effect>(jete, EMPTY_FLOW, echec) as Extract<Flow, { kind: 'test' }> };
}

/** Un saut de la scène : de la case `de` à la case `arrivee`, en `cases`. */
export interface SautDeLaScene {
  de: Pt;
  arrivee: Pt;
  cases: number;
}

const sautsParScene = memoByRefDeps<Scene, Map<string, readonly SautDeLaScene[]>>();

/** Les sauts de `scene` que la réussite du Test couvre (`porteesDuSaut`) pour un corps de Mouvement de saut `movement` et
 *  d'empreinte `foot`, `footSerre` et de traversée `traverse` (`traverseeDuSaut`), de toute case où il se tient, occupants à
 *  part. Calculés une fois par scène et par corps. PUR. LDB 15 l.76 ; CRB 032 l.39 ; CRB 115 l.37 */
export function sautsDeLaScene(scene: Scene, movement: number, { foot = 1, footSerre = foot, traverse }: Pick<MoveEnv, 'foot' | 'footSerre' | 'traverse'>, cat: Catalogue): readonly SautDeLaScene[] {
  const jump = porteesDuSaut(movement, echelleDe(scene), cat).reussi;
  if (jump < 2) return [];
  const parCorps = sautsParScene(scene, [cat], () => new Map());
  const cle = `${movement}|${foot}|${footSerre}|${traverse?.airs ?? ''}`;
  const connus = parCorps.get(cle);
  if (connus) return connus;
  const env = { foot, footSerre, traverse, blocked: new Set<string>() };
  const sauteur: SauteurDuCombat = { foot, footSerre, tombants: [], appuiAdmissible: () => true };
  const trouves: SautDeLaScene[] = [];
  for (const { z } of scene.layers)
    for (let y = 0; y < scene.dimensions.h; y++)
      for (let x = 0; x < scene.dimensions.w; x++) {
        if (!footFits(scene, x, y, z, env, cat)) continue;
        const de = pointDeCase(x, y, z);
        for (const arrivee of atterrissagesDeSaut(scene, de, { ...env, jump }, cat))
          if (planJump(scene, de, arrivee, movement, 0, cat, sauteur).kind !== 'none') trouves.push({ de, arrivee, cases: chebyshev(arrivee, de) });
      }
  parCorps.set(cle, trouves);
  return trouves;
}
