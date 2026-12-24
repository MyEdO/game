import { climbEdgeBetween, heightAt, metresDEscalade, piedDEscalade, surfaceDAtterrissage, type Scene } from './scene';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { EMPTY_FLOW } from '../../engine/flowCore';
import type { Pt } from './path';
import { metresDeBaseGrimpes, surfaceClimbImpossible, type TestDEscalade } from '../../engine/movement';
import { effectiveMovement } from '../../engine/encumbrance';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { placeCombatant } from './spawn';
import { regle, regleActive, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { isDoubleRoll } from '../../engine/tests';
import { fingersLost } from '../../engine/trauma';
import type { Combatant, Difficulty } from '../../engine/types';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';

const SEUIL_CHUTE = -4;

/** Le Test `test` ne fait-il gagner ses mètres qu'à la réussite ? LDB 15 l.55, l.57 ; CRB 032 l.13, l.15 */
export const exigeLaReussite = (test: TestDEscalade): boolean => test === 'paroi';

type ChuteDEscalade = Extract<Effect, { type: 'fall' }>;

/** Un Test d'escalade en combat : ce qu'il fait gagner (`test`) sur l'arête franchie vers `vers`, haute de `hauteur` m, dans
 *  le sens de la montée entamée ou `retour` vers sa case. */
export interface PriseEnAttente {
  test: TestDEscalade;
  vers: Pt;
  hauteur: number;
  retour?: true;
}

export interface EscaladeEnAttente {
  arrivee: Pt;
  chute?: ChuteDEscalade;
  prise?: PriseEnAttente;
}

type TestDEscaladePrepare = { flow: Extract<Flow, { kind: 'test' }>; escalade: EscaladeEnAttente };

export type ClimbPlan =
  | { kind: 'free'; auto?: boolean }
  | { kind: 'impossible' }
  | ({ kind: 'test' } & TestDEscaladePrepare);

interface OptionsDEscalade {
  fallerId?: string;
  autoSucceed?: boolean;
  appuiAdmissible?: (appui: Pt) => boolean;
  /** En combat, le grimpeur : son Mouvement et les mètres déjà grimpés vers `to`. */
  grimpeur?: { movement: number; metres: number; retour?: true };
}

/** LDB 15 l.53-57 · LDB 85 l.160-162 · CRB 032 l.13-17 · #4188 */
export function planClimb(
  scene: Scene, from: Pt, to: Pt, hasGrimpeur: boolean, opts: OptionsDEscalade, cat: Catalogue,
): ClimbPlan | null {
  const climb = climbEdgeBetween(scene, from, to, cat)?.climb;
  if (!climb) return null;
  if (climb.kind === 'ladder') return { kind: 'free' };
  if (opts.autoSucceed) return { kind: 'free', auto: true };
  if (surfaceClimbImpossible(!!climb.requiresGrimpeur, hasGrimpeur)) return { kind: 'impossible' };
  return { kind: 'test', ...testDEscalade(scene, from, to, 'paroi', opts, cat, climb.difficulty) };
}

/** Le Test `id` de la fiche `escalade` sur l'arête de `from` à `to`, à la Difficulté de l'arête quand elle la porte, avec
 *  la chute de l'échec d'une paroi. LDB 15 l.55-57 ; CRB 032 l.13-17 */
export function testDEscalade(
  scene: Scene, from: Pt, to: Pt, id: TestDEscalade, { fallerId, appuiAdmissible, grimpeur }: OptionsDEscalade, cat: Catalogue, difficulty?: Difficulty,
): TestDEscaladePrepare {
  const deja = grimpeur?.metres ?? 0, hauteur = metresDEscalade(scene, from, to);
  const chute = exigeLaReussite(id) && regle('escalade-chute-sur-echec', cat) ? chuteDEscalade(scene, from, to, deja, fallerId, appuiAdmissible, cat) : undefined;
  const enCombat = grimpeur && { base: metresDeBaseGrimpes(id, grimpeur.movement), reste: grimpeur.retour ? deja : hauteur - deja };
  const stake = enCombat && !exigeLaReussite(id) ? combatStakeRef('escalade-combat-vite', { values: enCombat }, cat) : chute
    ? combatStakeRef(enCombat ? 'escalade-combat' : 'escalade-test', { values: { metres: chute.metres, ...enCombat } }, cat)
    : enCombat ? combatStakeRef('escalade-combat-sans-chute', { values: enCombat }, cat) : combatStakeRef('escalade-test-sans-chute', undefined, cat);
  const test = testDeRegle('escalade', id, cat);
  return {
    flow: { kind: 'test', test: { ...test, difficulty: difficulty ?? test.difficulty, label: 'Escalade', stake }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW },
    escalade: {
      arrivee: to, ...(chute ? { chute } : {}),
      ...(grimpeur ? { prise: { test: id, vers: to, hauteur, ...(grimpeur.retour ? { retour: true as const } : {}) } } : {}),
    },
  };
}

/** Pose `c` à `metres` de sa case sur les `hauteur` m qui montent ou descendent vers `vers` : au bout il y est placé, au
 *  départ il a lâché l'arête. SEULE écriture de `Combatant.escalade` en combat, avec `placeCombatant`. LDB 15 l.55-57 ; CRB 032 l.13-15 */
export function avancerLEscalade(c: Combatant, scene: Scene | null, { vers, hauteur }: Pick<PriseEnAttente, 'vers' | 'hauteur'>, metres: number, cat: Catalogue): void {
  if (metres > hauteur - EPSILON_M) placeCombatant(c, scene, vers, cat);
  else if (metres < EPSILON_M) delete c.escalade;
  else c.escalade = { vers, metres };
}
const EPSILON_M = 1e-6;

/** Les mètres où un Test joué au DR `sl` mène `c` sur sa `prise`, comptés de sa case. LDB 15 l.55-57 ; CRB 032 l.13-15 */
export const metresApresLeTest = (c: Combatant, { test, retour }: PriseEnAttente, sl: number, cat: Catalogue): number =>
  (c.escalade?.metres ?? 0) + (retour ? -1 : 1) * Math.max(0, metresDeBaseGrimpes(test, effectiveMovement(c, cat)) + sl);

/** #4188 · LDB 15 l.80-84 */
function chuteDEscalade(
  scene: Scene, from: Pt, to: Pt, deja: number, fallerId: string | undefined,
  appuiAdmissible: ((appui: Pt) => boolean) | undefined, cat: Catalogue,
): ChuteDEscalade | undefined {
  const pied = piedDEscalade(scene, from, to);
  const depart = heightAt(scene, from.x, from.y, from.z ?? 0) + (pied === from ? deja : -deja);
  const appui = surfaceDAtterrissage(scene, pied.x, pied.y, depart, 'chute', appuiAdmissible, cat);
  if (appui.kind !== 'surface') return undefined;
  const metres = depart - appui.hauteur;
  return fallerId
    ? { type: 'fall', target: 'heros', heroId: fallerId, metres, to: appui.to }
    : { type: 'fall', target: 'groupe', metres, to: appui.to };
}

/** Où tombe `c` qui lâche l'arête, et de combien de mètres (`Combatant.escalade`). LDB 15 l.80 ; CRB 037 l.45 */
export function chuteDuGrimpeur(scene: Scene, c: Combatant, cat: Catalogue): { metres: number; to: Pt } | undefined {
  if (!c.escalade || !c.pos) return undefined;
  const chute = chuteDEscalade(scene, c.pos, c.escalade.vers, c.escalade.metres, c.id, undefined, cat);
  return { metres: chute?.metres ?? c.escalade.metres, to: chute?.to ?? c.pos };
}

/** #4188 · LDB 12 l.111-127 · LDB 18 l.251 · CRB 024 l.43-46 */
export function chuteSurEchecDEscalade(escalade: EscaladeEnAttente, sl: number, roll: number, acteur: Combatant | undefined, cat: Catalogue): ChuteDEscalade | undefined {
  if (!escalade.chute) return undefined;
  if (sl <= SEUIL_CHUTE || (regleActive('test-critiques-doubles', cat) && isDoubleRoll(roll))) return escalade.chute;
  if (!acteur) return undefined;
  const doigtsPerdus = Math.max(fingersLost(acteur, 'brasG'), fingersLost(acteur, 'brasD'));
  const unites = roll % 10;
  return unites > 0 && unites <= doigtsPerdus ? escalade.chute : undefined;
}
