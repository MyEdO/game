/** Ce que valent à l’IA les gestes qui influencent un adversaire : l’intimider, le charmer, lui donner un ordre. #5042 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { fearsBy } from '../engine/skillCombatApps';
import { FUITE_DE_QUI_OBEIT } from '../engine/influence';
import { memoParIdentite } from '../lib/memoParIdentite';
import { armeADesarmer } from '../engine/combat';
import { PSY } from '../engine/psych/registry';
import { sousPeur } from '../engine/psychology';
import { testValue, type TestDesigne } from '../engine/skills';
import { DIFFICULTE_PAR_DEFAUT, type Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { immuniseALaPeurDe } from './combat/psychologie';
import {
  adversairesAIntimider,
  adversairesAuxOrdres,
  difficulteDIntimider,
  animauxADresser,
  animauxAInfluencer,
  ciblesGagnees,
  dressageContre,
  sensiblesACharmer,
} from './influenceAuCombat';
import type { IdDIntimidation } from './designations';
import { malusDeLaLigne } from './ligneDeJet';
import { voileDuLieu } from './meteoDuLieu';
import { harmOfOps} from './monde/aiSpellValue';
import { chanceDeLOppose, chanceDuTest, drsMedians } from './monde/chanceDuTest';
import { auContact } from './monde/footprint';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { Evaluation, Plateau, ValeurDuGeste } from './noteDeLIA';
import { CALME, gainDuClone, unDesSiensAgit, gainDUnPas, sansLArme } from './plateauDeLIA';
import { HORIZON_DE_BENEFICE } from './monde/pesees';

/** Les Rounds de l'horizon où la Peur tient `c`, un Test de Calme à la fin de chacun. LDB 21 l.25 */
function roundsDePeur(c: Combatant, cat: Catalogue): number {
  const reste = 1 - chanceDuTest(CALME, c, c, DIFFICULTE_PAR_DEFAUT, cat);
  return Array.from({ length: HORIZON_DE_BENEFICE }, (_, i) => reste ** i).reduce((n, p) => n + p, 0);
}

/** La Peur que l'acteur inspire : au plus Bonus de Force + DR adversaires.
 *  LDB 09 l.273 ; CRB 037 l.33 */
export const intimider: ValeurDuGeste = (x) => {
  const { s, battle, moi, cat } = x;
  const libres = adversairesAIntimider(battle, s.scene, voileDuLieu(s, moi), moi, cat)
    .filter((c) => !(c.psychState ?? []).some((p) => sousPeur(p) && p.sourceId === moi.id) && !immuniseALaPeurDe(battle, c, moi, cat));
  return parLInfluence(x, 'intimider', { skill: { id: 'intimidation' } }, CALME, libres, perteDePeur(x), { malus: malusDeLaLigne({ difficulty: difficulteDIntimider(moi, libres, cat) }, cat)?.difficulte });
};

const FORCE_MENTALE: TestDesigne = { characteristic: 'force-mentale' };

/** Ce que perdent, à leurs coups échangés avec l'acteur, les adversaires que sa Peur tient ; seul, son premier Round n'est qu'un
 *  sursis (`unDesSiensAgit`). LDB 21 l.27 */
const perteDePeur = (x: Plateau): ((gagnees: readonly Combatant[]) => number) => {
  const perteDe = memoParIdentite((c: Combatant): number => (auContact(x.s.scene, x.moi, c, x.cat) || c.weapons.some((w) => w.type === 'distance') ? -gainDuClone(x, c, roundsDePeur(c, x.cat) - (unDesSiensAgit(x) ? 0 : 1), (clone) => { clone.psychState = [...(clone.psychState ?? []), { type: PSY.peur, sourceId: x.moi.id }]; }) : 0));
  return (gagnees) => gagnees.reduce((n, c) => n + perteDe(c), 0);
};

/** Le Test opposé `test` de l'acteur contre `contre`, sur chacune des `cibles` : le `gain` de l'emporter sur elle et sur celles
 *  qu'il gagne avec elle (`ciblesGagnees`), moins ce que coûte de le rater ; `malus` pèse sur son Test. */
function parLInfluence({ moi, cat }: Plateau, action: IdDIntimidation, test: TestDesigne, contre: TestDesigne, cibles: readonly Combatant[], gain: (gagnees: readonly Combatant[]) => number, { malus = 0, perte = 0 }: { malus?: number; perte?: number } = {}): Evaluation[] {
  const { drDOption } = drsMedians(cat);
  return cibles.map((c) => {
    const chance = chanceDeLOppose(testValue(moi, test, undefined, cat) + malus, testValue(c, contre, undefined, cat));
    return {
      cible: c, geste: { verbe: 'tenterDIntimider', args: [action, c.id] },
      valeur: chance * gain(ciblesGagnees(action, [c, ...cibles.filter((d) => d !== c)], moi, drDOption, cat)) - (1 - chance) * perte,
    };
  });
}

/** LDB 09 l.204 */
export const dresser: ValeurDuGeste = (x) => animauxADresser(x.battle, x.s.scene, voileDuLieu(x.s, x.moi), x.moi, x.cat)
  .filter((c) => !immuniseALaPeurDe(x.battle, c, x.moi, x.cat))
  .flatMap((c) => parLInfluence(x, 'dresser', { skill: { id: 'dressage', spec: dressageContre(x.moi, c, x.cat) } }, FORCE_MENTALE, [c], perteDePeur(x)));

/** LDB 09 l.217-219 */
export const influencerLesAnimaux: ValeurDuGeste = (x) => parLInfluence(x, 'emprise-sur-les-animaux', { skill: { id: 'emprise-sur-les-animaux' } }, FORCE_MENTALE,
  animauxAInfluencer(x.battle, x.s.scene, voileDuLieu(x.s, x.moi), x.moi, x.cat), () => gainDUnPas(x));

/** LDB 09 l.101-108 */
export const charmer: ValeurDuGeste = (x) => parLInfluence(x, 'charmer', { skill: { id: 'charme' } }, CALME,
  sensiblesACharmer(x.battle, x.s.scene, voileDuLieu(x.s, x.moi), x.moi, x.cat), () => gainDUnPas(x)).slice(0, 1);

/** Ce que regagnent, à leurs coups échangés avec l'acteur, ceux que son Intimidation effraie, à ne plus le craindre. LDB 09 l.287 */
const peurPerdue = (x: Plateau): number => x.battle.combatants.filter((c) => fearsBy(c, x.moi, 'intimider'))
  .reduce((n, c) => n + Math.max(0, gainDuClone(x, c, roundsDePeur(c, x.cat), (clone) => { clone.psychState = clone.psychState?.filter((p) => p.sourceId !== x.moi.id || p.cause !== 'intimider'); })), 0);

/** L'ordre à ceux qui le craignent : l'arme qu'ils lâchent, ou leur fuite, contre la Peur qu'un raté lève. LDB 09 l.207, l.287 */
export const ordonner: ValeurDuGeste = (x, { def }) => {
  const { s, battle, moi, cat } = x;
  const resoudre = objetDuNarratif(s.campaignNarratif, cat);
  const cibles = adversairesAuxOrdres(battle, s.scene, voileDuLieu(s, moi), moi, def.id, resoudre, cat);
  const { skill, aUnAnimal, effet } = garanti(entreeDe('regles', garanti(def.rule, def.id, 'règle de l’action').id, cat)?.ordre, def.id, 'ordre de l’action');
  const mal = memoParIdentite((c: Combatant): number => (effet === 'lacherLArme'
    ? -gainDuClone(x, c, HORIZON_DE_BENEFICE, sansLArme(armeADesarmer(c, resoudre, cat)?.uid))
    : harmOfOps(moi, c, [FUITE_DE_QUI_OBEIT], cat, x.input.lieu)));
  const gain = (gagnees: readonly Combatant[]): number => gagnees.reduce((n, c) => n + Math.max(0, mal(c)), 0);
  if (aUnAnimal) return cibles.flatMap((c) => parLInfluence(x, def.id, { skill: { id: skill.id, spec: dressageContre(moi, c, cat) } }, FORCE_MENTALE, [c], gain));
  return parLInfluence(x, def.id, { skill }, CALME, cibles, gain, { perte: peurPerdue(x) });
};
