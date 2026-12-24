/** Un Round de Focalisation JOUÉ pour les tests du moteur : le noyau le joue par son étape de séquence (`etapeDeFocalisation`). */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RNG } from './dice';
import type { WindContext } from './domainAttributes';
import { auDomaineDuLancement } from './grimoire';
import {
  castingCharKey,
  critiqueEtMaladresseDeFocalisation,
  focalisationTestee,
  focalisationValue,
  focusDROf,
  type FocusResult,
  type SpellLike,
} from './magic';
import type { MagicEnvironment } from './magicEnvironment';
import { getTestPolicy } from './testPolicy';
import { cibleMesuree, rollTest } from './tests';
import { drDesEffets } from './conditions';
import { DIFFICULTE_PAR_DEFAUT, sommeDesModificateursDR, type Combatant, type Difficulty } from './types';

/** Un Round de Test étendu de Focalisation (FM + spécialisation PAR VENT — le
 *  Domaine du sort exige la Focalisation correspondante, LDB 46 l.128-132).
 *  `atSea` = Magie des mers (MDG 02 l.178-186, `DomainData.seaModifier`) : contexte navigation
 *  fourni par l'appelant (état — hors du moteur pur). */
export function resolveFocus(
  caster: Combatant,
  spell: SpellLike,
  rng: RNG,
  difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT,
  atSea = false,
  /** Vents Tourbillonnants (LDB 46 l.179-190, option `vents-tourbillonnants`) : modificateur de la
   *  force des Vents CE Round, calculé par l'ÉTAT (`windsMagicModOf`, hors du moteur pur). */
  extraMod = 0,
  /** Rubrique de VENT du Domaine (`VDM 04 l.48-56` et ses 7 homologues) : circonstances du monde
   *  courant, fournies par l'appelant (état). */
  windCtx: WindContext = {},
  /** Magie ENVIRONNEMENTALE (`VDM 14` ; EER 040 l.15) : état magique du LIEU,
   *  fourni par l'appelant (état). */
  env: MagicEnvironment,
  cat: Catalogue = catalogueDuProcessus(),
): FocusResult {
  const skill = focalisationTestee(caster, spell, cat);
  if (skill == null) {
    return { dr: 0, success: false, isCritical: false, isFumble: false, roll: 0 };
  }
  const value = focalisationValue(caster, skill, cat) + extraMod;
  const jet = rollTest({ porteur: caster.id, teste: { skill, characteristic: castingCharKey(caster, { skill }, cat) }, composeSonDR: true }, value, difficulty, rng, 0, getTestPolicy(cat), cat, [], sommeDesModificateursDR(drDesEffets(caster, {}, cat)));
  const { adj, dr, malepierreConsumed } = focusDROf(caster, spell, jet, atSea, windCtx, env, cat);
  return { dr, success: adj.success, ...critiqueEtMaladresseDeFocalisation(adj, auDomaineDuLancement(caster, spell, cat), atSea, cat), roll: jet.roll, ...cibleMesuree(jet), sl: adj.sl, ...(malepierreConsumed ? { malepierreConsumed } : {}) };
}
