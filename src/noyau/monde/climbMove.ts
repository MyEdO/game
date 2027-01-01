import { climbEdgeBetween, metresDEscalade, piedDEscalade, surfaceDAtterrissage } from './escalade';
import { heightAt, type Scene } from './scene';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { EMPTY_FLOW } from '../../engine/flowCore';
import type { Pt } from './path';
import { surfaceClimbImpossible } from '../../engine/movement';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { entreeDe, regle, regleActive, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import { isDoubleRoll } from '../../engine/tests';
import { fingersLost } from '../../engine/evolutionDesTraumas';
import { DIFFICULTE_PAR_DEFAUT, type Combatant } from '../../engine/types';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';

/** Le DR d'un Test d'Escalade raté qui fait tomber, et en dessous. Valeur maison, MyEdO/game#4188 */
export const drDeChute = (cat: Catalogue): number => garanti(entreeDe('regles', 'escalade', cat)?.drDeChute, 'escalade', 'DR de chute');

type ChuteDEscalade = Extract<Effect, { type: 'fall' }>;

export interface EscaladeEnAttente {
  arrivee: Pt;
  chute?: ChuteDEscalade;
  /** Les mètres que le Test gagne à 0 DR en combat, vers la case de départ en `retour`, réussi ou non quand `sansReussite` : une
   *  échelle. LDB 15 l.55-57 ; CRB 032 l.13-15 */
  tour?: { gain: number; retour?: true; sansReussite?: true };
}

export type ClimbPlan =
  | { kind: 'free'; auto?: boolean }
  | { kind: 'impossible' }
  | { kind: 'test'; flow: Extract<Flow, { kind: 'test' }>; escalade: EscaladeEnAttente };

/** `tour` : un Tour de combat, ses mètres à 0 DR (`gain`) et ceux déjà gravis ; sans lui, l'ascension entière. Une échelle ne demande
 *  de Test que dans ce Tour. LDB 15 l.53-57 · LDB 85 l.160-162 · CRB 032 l.13-15 · #4188 */
export function planClimb(
  scene: Scene, from: Pt, to: Pt, sesMoyens: boolean,
  { fallerId, autoSucceed, appuiAdmissible, tour }: { fallerId?: string; autoSucceed?: boolean; appuiAdmissible?: (appui: Pt) => boolean; tour?: { gain: number; gravis: number; retour?: true } },
  cat: Catalogue,
): ClimbPlan | null {
  const climb = climbEdgeBetween(scene, from, to, cat)?.climb;
  if (!climb) return null;
  const echelle = climb.kind === 'ladder';
  if (echelle && !tour) return { kind: 'free' };
  if (autoSucceed) return { kind: 'free', auto: true };
  if (!echelle && surfaceClimbImpossible(!!climb.requiresGrimpeur, sesMoyens)) return { kind: 'impossible' };

  const chute = regle('escalade-chute-sur-echec', cat) ? chuteDEscalade(scene, from, to, tour?.gravis ?? 0, fallerId, appuiAdmissible, cat) : undefined;
  const duTour = tour && { gain: tour.gain, reste: tour.retour ? tour.gravis : metresDEscalade(scene, from, to) - tour.gravis };
  const stake = chute
    ? combatStakeRef(duTour ? (echelle ? 'echelle-du-tour' : 'escalade-du-tour') : 'escalade-test', { values: { ...duTour, metres: chute.metres } }, cat)
    : combatStakeRef(duTour ? (echelle ? 'echelle-du-tour-sans-chute' : 'escalade-du-tour-sans-chute') : 'escalade-test-sans-chute', duTour && { values: duTour }, cat);

  return {
    kind: 'test',
    flow: {
      kind: 'test',
      test: echelle ? { ...testDeRegle('escalade', 'echelle', cat), stake } : { skill: { id: 'escalade' }, difficulty: climb.difficulty ?? DIFFICULTE_PAR_DEFAUT, label: 'Escalade', stake },
      reussite: EMPTY_FLOW,
      echec: EMPTY_FLOW,
    },
    escalade: { arrivee: to, ...(chute ? { chute } : {}), ...(tour ? { tour: { gain: tour.gain, ...(tour.retour ? { retour: true as const } : {}), ...(echelle ? { sansReussite: true as const } : {}) } } : {}) },
  };
}

/** Le premier appui libre sous qui a gravi `gravis` mètres de `from` vers `to`, et sa hauteur de chute ; `undefined` s'il n'est
 *  au-dessus d'aucun. #4188 · LDB 15 l.80-84 */
export function appuiSousLaParoi(
  scene: Scene, from: Pt, to: Pt, gravis: number, appuiAdmissible: ((appui: Pt) => boolean) | undefined, cat: Catalogue,
): { to: Pt; metres: number } | undefined {
  const pied = piedDEscalade(scene, from, to);
  const hauteur = heightAt(scene, from.x, from.y, from.z ?? 0) + (pied === from ? gravis : -gravis);
  const appui = surfaceDAtterrissage(scene, pied.x, pied.y, hauteur, 'chute', appuiAdmissible, cat);
  return appui.kind === 'surface' ? { to: appui.to, metres: hauteur - appui.hauteur } : undefined;
}

/** #4188 · LDB 15 l.80-84 */
function chuteDEscalade(
  scene: Scene, from: Pt, to: Pt, gravis: number, fallerId: string | undefined,
  appuiAdmissible: ((appui: Pt) => boolean) | undefined, cat: Catalogue,
): ChuteDEscalade | undefined {
  const appui = appuiSousLaParoi(scene, from, to, gravis, appuiAdmissible, cat);
  return appui && (fallerId ? { type: 'fall', target: 'heros', heroId: fallerId, ...appui } : { type: 'fall', target: 'groupe', ...appui });
}

/** #4188 · LDB 12 l.111-127 · LDB 18 l.249 · CRB 024 l.43-46 */
export function chuteSurEchecDEscalade(escalade: EscaladeEnAttente, sl: number, roll: number, acteur: Combatant | undefined, cat: Catalogue): ChuteDEscalade | undefined {
  if (!escalade.chute) return undefined;
  if (sl <= drDeChute(cat) || (regleActive('test-critiques-doubles', cat) && isDoubleRoll(roll))) return escalade.chute;
  if (!acteur) return undefined;
  const doigtsPerdus = Math.max(fingersLost(acteur, 'brasG', cat), fingersLost(acteur, 'brasD', cat));
  const unites = roll % 10;
  return unites > 0 && unites <= doigtsPerdus ? escalade.chute : undefined;
}
