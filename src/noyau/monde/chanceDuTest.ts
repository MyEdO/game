/**
 * LA CHANCE D'UN TEST, à l'espérance : sa cible et ce que la fiche du testeur y apporte, simple ou opposé, et les DR médians d'une
 * réussite. PUR, sans dé : lu par l'évaluateur de l'IA (`aiSpellValue.ts`) et les gestes qu'elle pèse.
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { modulationDeLaFiche } from '../../engine/apportsDeLaFiche';
import { effectiveChar } from '../../engine/characteristics';
import { elanDuTestDeCombat } from '../../engine/modificateursDAttaque';
import { cibleDuTesteur, combatTestPenalty } from '../../engine/porteeDUnTest';
import { contexteDeQuiSOppose } from '../../engine/decisionDuTest';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { valeurAuDR } from '../../engine/formule';
import { issueDeMarge } from '../../engine/issueDeTest';
import type { OpsCtx } from '../../engine/ops/contexte';
import { contexteDesEtats, rawCombatTestBase, type SujetContextualise } from '../../engine/skills';
import { getTestPolicy } from '../../engine/testPolicy';
import { bumpSL, cibleDuTest, contexteDuJet, evaluateTest, type Cible } from '../../engine/tests';
import { probabiliteDeReussite, type ModulationDuJet } from '../../engine/probabilitesDeTest';
import type { Combatant, Difficulty } from '../../engine/types';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { combatConditionCtx } from '../combat/flowEval';
import { designeGaranti } from '../ligneDeJet';
import type { TestAJauger } from './mesureDesOps';

/** DR MÉDIAN supposé pour l'échelle « +N DR » d'une op de sort scorée hors jet (PerSL), quel que soit le Test qu'elle lit. */
export const MED_DR = 2;
/** Les DR que reçoit `applyOps`, celui de l'auteur compris (`OpsCtx.jetDeLAuteur`). */
export type DrsDesOps = Pick<OpsCtx, 'issue' | 'drDIncantation' | 'drDOption' | 'jetDeLAuteur'>;
/** Les DR médians d'une réussite, sous la politique de Test de `cat`. */
export const drsMedians = memoParIdentite((cat: Catalogue) => {
  const policy = getTestPolicy(cat);
  const jet = evaluateTest(50 - 10 * MED_DR, cibleDuTest(50, undefined, 0, policy), undefined, policy, cat);
  return { issue: issueDeMarge(MED_DR), drDIncantation: MED_DR, drDOption: MED_DR, jetDeLAuteur: { ...bumpSL(jet, MED_DR - jet.sl, policy, cat), teste: { characteristic: 'capacite-de-combat' } } } satisfies DrsDesOps;
});

/** Chance estimée de gagner un Test opposé, sur les deux valeurs testées. */
export const chanceDeLOppose = (attaque: number, defense: number): number =>
  !Number.isFinite(attaque) || !Number.isFinite(defense) ? 0.5 : Math.max(0.1, Math.min(0.95, 0.5 + (attaque - defense) / 200));

/** La chance approchée qu'un contact de `auteur`, sans arme, passe la meilleure défense de `cible`. LDB 46 l.106-108 */
export const chanceAuContact = (auteur: Combatant, cible: Combatant, cat: Catalogue): number =>
  chanceDeLOppose(effectiveChar(auteur, 'capacite-de-combat', cat), Math.max(effectiveChar(cible, 'capacite-de-combat', cat), effectiveChar(cible, 'agilite', cat)));

/** Le Test `sujet` de `c` à `difficulty`, tel que son jet le lit : sa cible, ses États, ses effets et `plus` compris, et ce que sa
 *  fiche y apporte (`modulationDeLaFiche`, `null` si elle l'impose raté). */
export function testAttendu(c: Combatant, sujet: SujetContextualise, difficulty: Difficulty, cat: Catalogue, plus: { points?: number; dr?: number } = {}): { cible: Cible; modulation: ModulationDuJet | null } {
  const teste = designeGaranti(sujet, c.id);
  const etats = contexteDesEtats(c, sujet, undefined, cat);
  const cible = cibleDuTesteur(c, sujet, difficulty, cat, { ...plus, valeur: rawCombatTestBase(c, sujet, undefined, cat) + combatTestPenalty(c, etats, cat) });
  return { cible, modulation: modulationDeLaFiche(c, { teste, ...contexteDuJet(sujet) }, cible, cat) };
}

/** L'aisance d'un Test attendu, en part de réussite, chaque DR et chaque Avantage au jet comptés pour dix points ; aucune à celui
 *  que la fiche impose raté. */
export const aisance = ({ cible, modulation }: ReturnType<typeof testAttendu>): number =>
  (modulation ? cible.valeur / 100 + (cible.dr + modulation.dr + (modulation.reussite ?? 0) + modulation.solde) / 10 : 0);

/** La chance que le Test `ft` de `jeteur`, sous l'auteur du Flow, soit réussi (`testAttendu`) : au DR exigé
 *  (`probabiliteDeReussite`), ou, opposé à l'auteur, approchée (`chanceDeLOppose`). */
export function chanceDuTest(ft: TestAJauger, jeteur: Combatant, auteur: Combatant, difficulty: Difficulty, cat: Catalogue): number {
  if (ft.opposed) {
    const { attacker, attackerSkill, drDeLAttaquant, value: valeur } = ft.opposed;
    const contre = { characteristic: attacker, skill: attackerSkill };
    const accorde = drDeLAttaquant === undefined ? 0 : valeurAuDR(drDeLAttaquant, auteur, drsMedians(cat), cat);
    const face = (c: Combatant, sujet: SujetContextualise, autre: SujetContextualise, dr?: number): number =>
      100 * aisance(testAttendu(c, { ...sujet, contexte: sujet.contexte ?? contexteDeQuiSOppose(autre, cat).contexte ?? 'oppose' }, difficulty, cat, { dr }));
    return chanceDeLOppose(face(jeteur, ft, contre), valeur === undefined ? face(auteur, contre, ft, accorde) : valeur + 10 * accorde);
  }
  const accordes = (ft.drAjoutes ?? []).filter(({ when }) => !when || evalCondition(when, combatConditionCtx(jeteur, { caster: auteur, catalogue: cat }), cat)).reduce((n, { dr }) => n + dr, 0);
  const { cible, modulation } = testAttendu(jeteur, ft, difficulty, cat, { points: elanDuTestDeCombat(jeteur, ft, cat).reduce((n, l) => n + l.value, 0), dr: accordes });
  return modulation ? probabiliteDeReussite(cible, getTestPolicy(cat), cat, modulation, ft.drRequis ?? 0) : 0;
}
