import { catalogueDu } from '../engine/catalogueDu';
import { apportsDeLaFiche, type JetDUneFiche, type PartieDuPorteur } from '../engine/apportsDeLaFiche';
import { isEngaged } from '../engine/engagement';
import { talentTestSLBonus } from '../engine/magic';
import { charDRBonusOf, offTerrainTestDR, skillDRBonus } from '../engine/ops';
import {
  evalCondition,
  type ActiviteDuTest,
} from '../engine/flowCore';
import { soldeDuTest } from '../engine/reverseToken';
import { effectiveSkillCharKey, possesses, type TestDesigne } from '../engine/skills';
import type { JugeDesConditions } from '../engine/talentsPossedes';
import { probabiliteDeReussite, seuilModule, type Cible, type JetDeTest, type ModulationDuJet } from '../engine/tests';
import type { Combatant, ReverseQuery } from '../engine/types';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique';
import type { EtatDeJeu } from './etat';
import { drDuChefDeGuerreEnVue } from './monde/commandTeam';
import { milieuxDuTest } from './milieuxDeLaCarte';
import { porteurParId } from './monde/combatants';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import type { CascadeSecondRead } from './pendings';
import { sourcesDeMonture } from './mount';
import { savoirsDuLieu } from './worldMap';
import { shipOfCrew } from './monde/shipPostes';
import { milieuDeLaCoque, milieuNavalDeclare } from '../engine/coque';
import type { MilieuDeNavigation } from '../engine/shipBuild';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

export type PartieLue = EtatDeJeu & Partial<CatalogueDeLaPartie>;

/** L'état que lit le juge des Conditions d'une ligne « Tests ». */
type EtatDuJuge = Pick<EtatDeJeu, 'flags' | 'gameTime' | 'battle' | 'compagnies' | 'compagnieDuGroupe' | 'tourDeCampagne'>
  & Partial<Pick<EtatDeJeu, 'travelPlan' | 'worldMap'>> & Partial<CatalogueDeLaPartie>;

/** Les eaux où navigue `porteur` : celles de la coque dont il est de l'équipage au combat, sinon de son voyage, et s'il a
 *  le Savoir d'une région de son lieu ou de sa route (`savoirsDuLieu`) ; `undefined` : aucune. CRB 021 l.452, l.530, l.732 */
function eauxDuPorteur(s: EtatDuJuge, porteur: Combatant, cat: Catalogue): { milieu: MilieuDeNavigation; connues: boolean } | undefined {
  const coque = shipOfCrew(s.battle?.combatants ?? [], porteur.id);
  const milieu = coque ? milieuDeLaCoque(coque, s.travelPlan, cat) : milieuNavalDeclare({}, s.travelPlan);
  if (!milieu) return undefined;
  const savoirs = savoirsDuLieu(s);
  return { milieu, connues: savoirs.some((spec) => possesses(porteur, { id: 'savoir', spec }, cat)) };
}

/** Les Conditions `when` de la ligne « Tests » d'un Talent, jugées sur la partie `s`, l'Engagement de son porteur et
 *  l'Activité `activiteDuTest` dont le Test est celui. */
export function conditionsTenues(s: EtatDuJuge, activiteDuTest?: ActiviteDuTest): JugeDesConditions {
  const cat = catalogueDu(s);
  return (cond, porteur) => evalCondition(cond, {
    eaux: () => eauxDuPorteur(s, porteur, cat),
    flags: s.flags, gameTime: s.gameTime, roundDeCombat: !!s.battle, engaged: !!s.battle && isEngaged(porteur, s.battle.combatants, cat), activiteDuTest,
  }, cat);
}

/** Le porteur du jet `jet` dans `s`, acteur en jeu ou PNJ de scène à sa fiche (`ficheDuPnjDeScene`), `null` sans fiche. */
export const porteurDuJet = (s: PartieLue, { porteur }: Pick<JetDeTest, 'porteur'>): Combatant | null =>
  (porteur === null ? null : porteurParId(s, porteur) ?? ficheDuPnjDeScene(s, porteur) ?? null);

/** L'Activité d'interlude que le héros `heroId` jette : celle du porteur de son jet d'Activité ou du Flow qu'il porte. */
const activiteJetee = (s: EtatDeJeu, heroId: string): string | undefined =>
  [{ heroId: s.pendingActivity?.heroId, activite: s.pendingActivity?.activityId }, s.pendingTest?.porteur].find((p) => p?.heroId === heroId)?.activite;

/** Ce que la partie `s` dit du porteur `c` d'un jet neuf ; entre deux aventures tant qu'un intermède est ouvert. */
export function partieDuPorteur(s: PartieLue, c: Combatant, teste: TestDesigne): PartieDuPorteur {
  const activite = activiteJetee(s, c.id);
  return {
    monture: sourcesDeMonture(s.battle?.combatants, c, catalogueDu(s)), whenHolds: conditionsTenues(s),
    milieux: () => milieuxDuTest(s, c.id, teste, s.pendingTest?.porteur?.heroId === c.id ? s.pendingTest.porteur.activiteDuTest : undefined),
    interlude: { ...(s.interlude ? { horsAventure: true as const } : {}), ...(activite ? { activite } : {}) },
  };
}

/** Ce que le porteur `c` ajoute à la cible `cible` de son jet neuf `jet` dans la partie `s` (`apportsDeLaFiche`), rien sans
 *  fiche. Lu par le dé (`modulerLeJet`) et par ses chances (`jetModule`). */
export function apportsDuPorteur(s: PartieLue, jet: JetDUneFiche, c: Combatant | null, cible: Cible): { cible: Cible; q: ReverseQuery; dr: number; malus: number; echec: boolean } {
  return c ? apportsDeLaFiche(c, jet, cible, catalogueDu(s), partieDuPorteur(s, c, jet.teste)) : { cible, q: { ...jet.teste }, dr: 0, malus: 0, echec: false };
}

type JetDuPorteur = JetDUneFiche & Pick<JetDeTest, 'porteur'>;

/** Le jet neuf `jet` contre `cible`, ce que son porteur y apporte compris (`apportsDuPorteur`) : sa cible et sa
 *  modulation. CRB 024 l.50-63 */
function jetModule(s: PartieLue, jet: JetDuPorteur, cible: Cible): { cible: Cible; modulation: ModulationDuJet; echec: boolean } {
  const c = porteurDuJet(s, jet);
  const a = apportsDuPorteur(s, jet, c, cible);
  return { cible: a.cible, modulation: { solde: soldeDuTest(c, a.q, a.cible, catalogueDu(s)).net, dr: a.dr }, echec: a.echec };
}

/** La modulation du jet neuf `jet` contre `cible` (`jetModule`), `null` quand son porteur échoue d'office. CRB 024 l.50-63 */
export function modulationDuJet(s: PartieLue, jet: JetDuPorteur, cible: Cible): ModulationDuJet | null {
  const j = jetModule(s, jet, cible);
  return j.echec ? null : j.modulation;
}

/** Le solde net d'Avantage du jet neuf `jet` contre `cible` (`jetModule`), avant son dé. CRB 024 l.50-54 */
export const soldeAttendu = (s: PartieLue, jet: JetDuPorteur, cible: Cible): number => jetModule(s, jet, cible).modulation.solde;

/** La probabilité (0 à 1) de réussite du jet neuf `jet` contre `cible` (`jetModule`) : la fréquence que rendrait le dé.
 *  CRB 024 l.50-54 */
export function chancesDuJet(s: PartieLue, jet: JetDuPorteur, cible: Cible): number {
  const j = jetModule(s, jet, cible);
  return j.echec ? 0 : probabiliteDeReussite(j.cible, undefined, catalogueDu(s), j.modulation);
}

/** Le seuil que le jet neuf `jet` contre `cible` (`jetModule`) annoncera : son plus haut dé qui réussit. CRB 024 l.24-27, l.50-54 */
export function seuilDuJet(s: PartieLue, jet: JetDuPorteur, cible: Cible): number {
  const j = jetModule(s, jet, cible);
  return seuilModule(j.cible, j.modulation, undefined, catalogueDu(s));
}

/** +DR d'un Test de Compétence/Caractéristique RÉUSSI (LDB 10) — règle UNIVERSELLE `talentTestSLBonus`
 *  (matcher STRUCTURÉ `test.matches`, par id ; son contexte `when` évalué sur l'état : Round de combat,
 *  Condition `roundDeCombat`), PLUS les +DR d'effet actif/trait par Compétence (`skillDRBonus`,
 *  MDG 09 l.232) et par Caractéristique (`charDRBonusOf`, MDG 09 l.236), le −DR hors de son terrain
 *  (MDG 16 l.17), et le Niveau du Chef de guerre en vue (`drDuChefDeGuerreEnVue`, LDB 10 l.1085). Lu par le Test de scène,
 *  le soin et les deux lectures d'un Test combiné (`lecturesDuTestCombine`). */
export function drDeReussiteDuTest(s: PartieLue, actor: Combatant, test: SujetDuJet, activiteDuTest?: ActiviteDuTest): number {
  const cat = catalogueDu(s);
  return talentTestSLBonus(actor, test, conditionsTenues(s, activiteDuTest), cat)
    + (test.skill ? skillDRBonus(actor, test.skill, { milieux: milieuxDuTest(s, actor.id, test, activiteDuTest) }, cat) : 0)
    + charDRBonusOf(actor, test.characteristic ?? (test.skill ? effectiveSkillCharKey(actor, test, undefined, cat) : undefined), cat)
    + offTerrainTestDR(actor, cat)
    + (s.battle ? drDuChefDeGuerreEnVue(s.battle, s.scene, actor, test, cat) : 0);
}

/** Les deux lectures d'un Test combiné de `acteur`, `teste` puis `second`, chacune portant le DR de réussite de sa propre
 *  Compétence (`drDeReussiteDuTest`), à étaler sur l'étape ou la rangée ; sans `acteur`, aucun. LDB 10 l.19 ; LDB 12 l.202-208 */
export function lecturesDuTestCombine(s: PartieLue, acteur: Combatant | undefined, teste: TestDesigne, second: CascadeSecondRead): { bonusSlOnSuccess?: number; second: CascadeSecondRead } {
  const deReussite = (test: TestDesigne): { bonusSlOnSuccess?: number } => {
    const dr = acteur ? drDeReussiteDuTest(s, acteur, test) : 0;
    return dr ? { bonusSlOnSuccess: dr } : {};
  };
  return { ...deReussite(teste), second: { ...second, ...deReussite(second.teste) } };
}
