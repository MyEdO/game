import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { activeDRDuBras, drDesTestsBruts, sourcesDAvantage } from '../engine/conditions';
import { evalCondition, type Condition } from '../engine/flowCore';
import { talentTestSLBonus } from '../engine/magic';
import { isEngaged } from '../engine/engagement';
import { charDRBonusOf, skillDRBonus } from '../engine/ops';
import { soldeDuTest } from '../engine/reverseToken';
import { sequellesDuTest } from '../engine/sequellesDuTest';
import { effetsAgissants } from '../engine/suspension';
import { effectiveSkillCharKey, type TestDesigne } from '../engine/skills';
import type { SujetDeLaLigneTests } from '../engine/talentsPossedes';
import {
  avecSource,
  contexteDuJet,
  probabiliteDeReussite,
  seuilModule,
  type CadreDuTest,
  type Cible,
  type JetDeTest,
  type ModulationDuJet,
  drCompte,
} from '../engine/tests';
import { sommeDesModificateursDR, type Combatant, type ReverseQuery } from '../engine/types';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { EtatDeJeu } from './etat';
import { drDeTouteIssue } from './ligneDeJet';
import { milieuxDuTest } from './milieuxDeLaCarte';
import { voileDuLieu } from './meteoDuLieu';
import { drDuChefDeGuerreEnVue } from './monde/commandTeam';
import { porteurParId } from './monde/combatants';
import { requeteDuTesteur } from './voyageursDuTrajet';
import { estUnEspaceClos } from './monde/path';
import { sourcesDeMonture } from './mount';

export type PartieLue = EtatDeJeu & Partial<CatalogueDeLaPartie>;

/** Les Conditions `when` de la ligne « Tests » d'un Talent, jugées sur la partie `s`, le cadre `cadre` du Test et son porteur :
 *  engagé ou non (`isEngaged`), et sa case (`estUnEspaceClos`), lus aux seules Conditions qui les demandent. LDB 10 l.19 */
export function conditionsTenues(
  s: Pick<EtatDeJeu, 'flags' | 'gameTime' | 'battle' | 'scene' | 'partyPos'> & Partial<CatalogueDeLaPartie>, cadre?: CadreDuTest,
): (cond: Condition, porteur: Combatant) => boolean {
  const cat = catalogueDu(s);
  return (cond, porteur) => evalCondition(cond, {
    flags: s.flags, gameTime: s.gameTime, roundDeCombat: !!s.battle, activiteDuTest: cadre?.activite, actionDuTest: cadre?.action, crewTest: cadre?.equipage,
    get engaged() { return !!s.battle && isEngaged(porteur, s.battle.combatants, cat); },
    get enEspaceClos() { return !!s.scene && estUnEspaceClos(s.scene, porteur.pos ?? s.partyPos, cat); },
  }, cat);
}

/** Le DR que `actor` n'ajoute qu'au Test `test` réussi, sous le cadre `cadre` : ses Talents liés (`talentTestSLBonus`,
 *  LDB 10 l.19), ses bonus de DR `surReussite` par Compétence (`skillDRBonus`, MDG 09 l.232) et par Caractéristique
 *  (`charDRBonusOf`), et le Niveau du Chef de guerre en vue (`drDuChefDeGuerreEnVue`, LDB 10 l.1085). Lu par la porte des
 *  jets (`lireLePorteur`). */
export function drDeReussiteDuTest(s: PartieLue, actor: Combatant, test: SujetDeLaLigneTests & Pick<JetDeTest, 'domaine'>, cadre?: CadreDuTest): number {
  const cat = catalogueDu(s);
  return talentTestSLBonus(actor, test, conditionsTenues(s, cadre), cat)
    + (test.skill ? skillDRBonus(actor, test.skill, { domaine: test.domaine, milieux: milieuxDuTest(s, actor.id, test, cadre?.activite), surReussite: true }, cat) : 0)
    + sommeDesModificateursDR(charDRBonusOf(actor, test.characteristic ?? (test.skill ? effectiveSkillCharKey(actor, test, undefined, cat) : undefined), cat, true))
    + (s.battle ? drDuChefDeGuerreEnVue(s.battle, s.scene, voileDuLieu(s), actor, test, cat) : 0);
}

/** Un jet de Test de porteur désigné (`JetDeTest`), hors de la Puissance d'une armée. */
type JetDUneFiche = JetDeTest & { readonly teste: TestDesigne };

/** Le porteur du jet `jet` dans `s`, `null` sans fiche. */
export const porteurDuJet = (s: PartieLue, jet: JetDeTest): Combatant | null =>
  (jet.porteur === null ? null : porteurParId(s, jet.porteur) ?? null);

/** L'Activité d'interlude que le héros `heroId` jette : celle du porteur de son jet d'Activité ou du Flow qu'il porte. */
const activiteJetee = (s: EtatDeJeu, heroId: string): string | undefined =>
  [{ heroId: s.pendingActivity?.heroId, activite: s.pendingActivity?.activityId }, s.pendingTest?.porteur].find((p) => p?.heroId === heroId)?.activite;

/** Le cadre du jet `jet` de `c` : le sien, l'Activité dont le Test de scène ouvert est celui à défaut. LDB 10 l.306 */
const cadreDuJet = (s: EtatDeJeu, jet: JetDeTest, c: Combatant): CadreDuTest => ({
  ...(s.pendingTest?.actorId === c.id && s.pendingTest.porteur?.activiteDuTest ? { activite: s.pendingTest.porteur.activiteDuTest } : {}), ...jet.cadre,
});

/** Ce que le porteur `c` ajoute à la cible `cible` de son jet neuf `jet` : ses sources d'Avantage et de Désavantage hors
 *  jetons, États et privations (sa monture, `sourcesDeMonture` ; ses séquelles ; ses Traits et ses Talents,
 *  `sourcesDAvantage`), le Test que lisent ses jetons (`q`, entre deux aventures tant qu'un intermède est ouvert), et les
 *  DR de toute issue que sa composition ne range pas : séquelles, bras, et ce que nomme `drDeTouteIssue`. Lue par le dé
 *  (`modulerLeJet`, `lireLePorteur`) et par ses chances (`chancesDuJet`). CRB 024 l.50-54, l.140 ; CRB 032 l.55 ; CRB 042 l.13 ;
 *  CRB 087 l.85 ; CRB 021 l.5 ; `malus` : la part négative de ces DR, que la levée ôte (`drCompte`), CRB 021 l.652 */
export function apportsDuPorteur(s: PartieLue, jet: JetDUneFiche, c: Combatant | null, cible: Cible): { cible: Cible; q: ReverseQuery; dr: number; malus: number; echec: boolean } {
  const cat = catalogueDu(s);
  if (!c) return { cible, q: { ...jet.teste }, dr: 0, malus: 0, echec: false };
  const { teste, contexte, psych, menace } = jet;
  const cadre = cadreDuJet(s, jet, c);
  const carac = effectiveSkillCharKey(c, teste, undefined, cat);
  const atteintes = c.traumas?.some((t) => t.crb) || effetsAgissants(c).some((e) => e.testModHand && e.testModDR);
  const effets = atteintes ? sequellesDuTest(c, entreeDe('skills', teste.skill?.id, cat), carac, cible.combat) : undefined;
  const sources = [...sourcesDeMonture(s, c, cat), ...(effets?.sources ?? []), ...sourcesDAvantage(c, { ...teste, contexte, psych, menace }, conditionsTenues(s, cadre), cat)];
  const activite = activiteJetee(s, c.id);
  const q: ReverseQuery = { ...teste, ...(s.interlude ? { horsAventure: true as const } : {}), ...(activite ? { activite } : {}), ...(contexte ? { contexte } : {}), ...requeteDuTesteur(s, c.id, contexte) };
  const bras = effets?.prise;
  const drs = [drDesTestsBruts(c, q), effets?.dr ?? 0,
    bras?.weaponHand || bras?.deuxMains ? activeDRDuBras(c, bras) : 0,
    ...drDeTouteIssue(c, { ...jet, combat: cible.combat }, milieuxDuTest(s, c.id, teste, cadre.activite), cat).map((l) => l.dr)];
  return {
    cible: sources.reduce(avecSource, cible), q, echec: !!effets?.echec,
    dr: drs.reduce((n, dr) => n + drCompte(cible, dr), 0), malus: drs.reduce((n, dr) => n + Math.min(0, dr), 0),
  };
}

/** Les DR que le porteur de `jet` ajoute à `cible` (`LectureDuPorteur`) : à toute issue (`apportsDuPorteur`), et à la
 *  réussite (`drDeReussiteDuTest`), sauf d'un jet qui les compose. LDB 10 l.19 ; MDG 16 l.17 */
export function lireLePorteur(s: PartieLue, jet: JetDeTest, cible: Cible): { toute: number; reussite: number } {
  const { teste } = jet;
  const c = 'puissance' in teste ? null : porteurDuJet(s, jet);
  if ('puissance' in teste || !c) return { toute: 0, reussite: 0 };
  return {
    toute: apportsDuPorteur(s, { ...jet, teste }, c, cible).dr,
    reussite: jet.composeSonDR ? 0 : drCompte(cible, drDeReussiteDuTest(s, c, { ...teste, ...contexteDuJet(jet) }, cadreDuJet(s, jet, c))),
  };
}

/** Le jet neuf `jet` contre `cible`, ce que son porteur y apporte compris (`apportsDuPorteur`) : sa cible et sa
 *  modulation. CRB 024 l.50-54 */
function jetModule(s: PartieLue, jet: JetDUneFiche, cible: Cible): { cible: Cible; modulation: ModulationDuJet; echec: boolean } {
  const c = porteurDuJet(s, jet);
  const a = apportsDuPorteur(s, jet, c, cible);
  return { cible: a.cible, modulation: { solde: soldeDuTest(c, a.q, a.cible, catalogueDu(s)).net, dr: a.dr }, echec: a.echec };
}

/** Le solde net d'Avantage du jet neuf `jet` contre `cible` (`jetModule`), avant son dé. CRB 024 l.50-54 */
export const soldeAttendu = (s: PartieLue, jet: JetDUneFiche, cible: Cible): number => jetModule(s, jet, cible).modulation.solde;

/** La probabilité (0 à 1) de réussite du jet neuf `jet` contre `cible` (`jetModule`) : la fréquence que rendrait le dé.
 *  CRB 024 l.50-54 */
export function chancesDuJet(s: PartieLue, jet: JetDUneFiche, cible: Cible): number {
  const j = jetModule(s, jet, cible);
  return j.echec ? 0 : probabiliteDeReussite(j.cible, undefined, catalogueDu(s), j.modulation);
}

/** Le seuil que le jet neuf `jet` contre `cible` (`jetModule`) annoncera : son plus haut dé qui réussit. CRB 024 l.24-27, l.50-54 */
export function seuilDuJet(s: PartieLue, jet: JetDUneFiche, cible: Cible): number {
  const j = jetModule(s, jet, cible);
  return seuilModule(j.cible, j.modulation, undefined, catalogueDu(s));
}
