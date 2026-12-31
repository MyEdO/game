/** Les voies d'un Test « de X ou de Y » (`ou`) : leur dépliage depuis la donnée, et celle que le jeu propose. LDB 12 l.195 */
import { probabiliteDeReussite } from './probabilitesDeTest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { TestAuChoix } from '../data/schemas/grammaire/mecanique/tests';
import { garanti } from '../lib/garanti';
import { modulationDeLaFiche, type JetDUneFiche, type PartieDuPorteur } from './apportsDeLaFiche';
import type { FlowTest } from './flowCore';
import { maxBy } from './pick';
import type { TestDesigne } from './skills';
import { type Cible } from './tests';
import type { Combatant, Difficulty } from './types';

/** Une voie d'un Test de flux : le sujet complet de son jet, et sa Difficulté propre s'il en a une. */
export type VoieDeFlux = SujetDuJet & Pick<FlowTest, 'difficulty'>;

/** Les voies du Test `test` : sa Compétence ou sa Caractéristique, puis chacune de ses voies au choix (`ou`), le Savoir
 *  du lieu (`duLieu`) déplié en un Savoir par spécialisation `savoirs` du lieu ou de la route (`MondeEnLecture.savoirs`),
 *  chacune le sujet complet de son jet, à sa Difficulté quand elle en déclare une. LDB 08 l.140 ; EDOC 050 l.9, EDOC 053 l.37 ; CRB 040 l.5 ; Lustria 83 l.117 */
export function voiesDuTestDeFlux(test: Pick<FlowTest, 'skill' | 'characteristic' | 'ou' | 'duLieu'>, savoirs: readonly string[] = []): VoieDeFlux[] {
  const { skill, characteristic, duLieu } = test;
  return [{ skill, characteristic, duLieu, difficulty: undefined }, ...(test.ou ?? [])].flatMap(({ duLieu: ici, difficulty, ...voie }) => (ici
    ? savoirs.map((spec): VoieDeFlux => ({ skill: { id: garanti(voie.skill, 'duLieu', 'Compétence de la voie du lieu').id, spec }, characteristic: undefined }))
    : [{ skill: voie.skill, characteristic: voie.characteristic }]).map((v) => (difficulty ? { ...v, difficulty } : v)));
}

/** Les voies du Test au choix `test`, chacune désignée, à sa Difficulté ou à celle du Test. PUR. LDB 12 l.195 */
export const voiesDuTestAuChoix = (test: TestAuChoix): { test: TestDesigne; difficulty: Difficulty }[] =>
  voiesDuTestDeFlux(test).map(({ skill, characteristic, difficulty }) => ({
    test: skill ? { skill } : { characteristic: garanti(characteristic, 'test', 'sujet de la voie du Test') }, difficulty: difficulty ?? test.difficulty,
  }));

/** Le jet que ferait `acteur` sur une voie : sa cible, la chance que sa valeur y a, et ce que la partie dit de lui. */
export interface JetSurSaVoie { acteur: Combatant; jet: JetDUneFiche; cible: Cible; chance: number; partie?: PartieDuPorteur }

/** Des `voies` d'un Test, la plus sûre pour qui la jette (`probabiliteDeReussite`), puis celle de plus forte chance, puis la
 *  première ; `undefined` sans voie. PUR. LDB 12 l.195 */
export function voieLaPlusSure<T>(voies: readonly T[], jetDe: (voie: T) => JetSurSaVoie, cat: Catalogue): T | undefined {
  const parChance = voies.map((voie) => ({ voie, ...jetDe(voie) })).sort((a, b) => b.chance - a.chance);
  return maxBy(parChance, ({ acteur, jet, cible, partie }) => {
    const modulation = modulationDeLaFiche(acteur, jet, cible, cat, partie);
    return modulation ? probabiliteDeReussite(cible, undefined, cat, modulation) : 0;
  })?.item.voie;
}
