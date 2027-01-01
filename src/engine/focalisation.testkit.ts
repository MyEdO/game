/** Un Round de Focalisation JOUÉ pour les tests du moteur : le noyau le joue par son étape de séquence (`etapeDeFocalisation`). */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RNG } from './dice';
import type { WindContext } from './domainAttributes';
import { auVentDuLieu, focalisationTestee } from './magic';
import { critiqueEtMaladresseDeFocalisation, type FocusResult, withCastTestDRMods, drDuJetDeFocalisation } from './testDeMagie';
import { focalisationValue, type SpellLike, castingCharKey } from './canauxDeMagie';
import type { MagicEnvironment } from './magicEnvironment';
import { getTestPolicy } from './testPolicy';
import { cibleMesuree, rollTest } from './tests';
import { drDesEffets } from './porteeDUnTest';
import { DIFFICULTE_PAR_DEFAUT, sommeDesModificateursDR, type Combatant, type Difficulty } from './types';

/** Un Round de Test étendu de Focalisation (FM + spécialisation PAR VENT — le
 *  Domaine du sort exige la Focalisation correspondante, LDB 46 l.131-135).
 *  `atSea` = Magie des mers (MDG 11 l.7-15, `DomainData.seaModifier`) : contexte navigation
 *  fourni par l'appelant (état — hors du moteur pur). */
export function resolveFocus(
  caster: Combatant,
  spell: SpellLike,
  rng: RNG,
  difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT,
  atSea = false,
  /** Vents Tourbillonnants (LDB 46 l.182-192, option `vents-tourbillonnants`) : modificateur de la
   *  force des Vents CE Round, calculé par l'ÉTAT (`ventsSubis`, hors du moteur pur). */
  extraMod = 0,
  /** Rubrique de VENT du Domaine (`VDM 23 l.25-33` et ses 7 homologues) : circonstances du monde
   *  courant, fournies par l'appelant (état). */
  windCtx: WindContext = {},
  /** Magie ENVIRONNEMENTALE (`VDM 84-93` ; EER 040 l.15) : état magique du LIEU,
   *  fourni par l'appelant (état). */
  env: MagicEnvironment,
  cat: Catalogue = catalogueDuProcessus(),
): FocusResult {
  const skill = focalisationTestee(caster, spell, cat);
  if (skill == null) {
    return { dr: 0, success: false, isCritical: false, isFumble: false, roll: 0 };
  }
  const value = focalisationValue(caster, skill, cat) + extraMod;
  const jet = rollTest({ porteur: caster.id, teste: { skill, characteristic: castingCharKey(caster, { skill }, cat) }, composeSonDR: true }, value, difficulty, rng, 0, getTestPolicy(cat), cat, [], sommeDesModificateursDR(drDesEffets(caster, { skill }, cat)));
  const adj = withCastTestDRMods(caster, 'focalisation', jet, { spell, sea: { atSea }, wind: windCtx, env }, cat);
  const { dr, malepierreConsumed } = drDuJetDeFocalisation(caster, spell, { success: adj.success, sl: adj.sl }, atSea, env, cat);
  return { dr, success: adj.success, ...critiqueEtMaladresseDeFocalisation(adj, auVentDuLieu(caster, spell, env, cat), atSea, cat), roll: jet.roll, ...cibleMesuree(jet), sl: adj.sl, ...(malepierreConsumed ? { malepierreConsumed } : {}) };
}
