/** Le Round naturel de Focalisation d'une suite : le d100 de `rng`, puis les coutures du jeu (`withCastTestDRMods`,
 *  `drDuJetDeFocalisation`, `critiqueEtMaladresseDeFocalisation`). LDB 46 l.130-140 ; MDG 02 l.180-186 */
import type { RNG } from './dice';
import type { WindContext } from './domainAttributes';
import { auDomaineDuLancement } from './grimoire';
import {
  critiqueEtMaladresseDeFocalisation, drDuJetDeFocalisation, focalisationTestee, focalisationValue, withCastTestDRMods, type FocusResult, type SpellLike,
} from './magic';
import type { MagicEnvironment } from './magicEnvironment';
import { getTestPolicy } from './testPolicy';
import { cibleMesuree, rollTest } from './tests';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

export function resolveFocus(
  caster: Combatant, spell: SpellLike, rng: RNG, difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT, atSea = false, extraMod = 0,
  wind: WindContext = {}, env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus(),
): FocusResult {
  const skill = focalisationTestee(caster, spell);
  if (skill === null) return { dr: 0, success: false, isCritical: false, isFumble: false, roll: 0 };
  const jet = rollTest({ porteur: caster.id, teste: { skill } }, focalisationValue(caster, skill, cat) + extraMod, difficulty, rng, 0, getTestPolicy(cat));
  const adj = withCastTestDRMods(caster, 'focalisation', jet, { spell, sea: { atSea }, wind, env }, cat);
  const { dr } = drDuJetDeFocalisation(caster, spell, adj, atSea, cat);
  return { dr, success: adj.success, ...critiqueEtMaladresseDeFocalisation(adj, auDomaineDuLancement(caster, spell, cat), atSea, cat), roll: jet.roll, ...cibleMesuree(jet), sl: adj.sl };
}
