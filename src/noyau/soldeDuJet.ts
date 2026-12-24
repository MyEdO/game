import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { activeDRDuBras, drDesTestsBruts, drDuPorteur, sourcesDAvantage } from '../engine/conditions';
import { evalCondition, type ActiviteDuTest, type Condition } from '../engine/flowCore';
import { apportsAuProchainTest, soldeDuTest } from '../engine/reverseToken';
import { sequellesDuTest } from '../engine/sequellesDuTest';
import { effetsAgissants } from '../engine/suspension';
import { effectiveSkillCharKey, type TestDesigne } from '../engine/skills';
import {
  avecSource,
  probabiliteDeReussite,
  seuilModule,
  type Cible,
  type JetDeTest,
  type ModulationDuJet,
  drCompte,
} from '../engine/tests';
import { type ActiveEffect, type Combatant, type ReverseQuery } from '../engine/types';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { EtatDeJeu } from './etat';
import { porteurParId } from './monde/combatants';
import { sourcesDeMonture } from './mount';

export type PartieLue = EtatDeJeu & Partial<CatalogueDeLaPartie>;

/** Les Conditions `when` de la ligne « Tests » d'un Talent, jugées sur la partie `s` et l'Activité `activiteDuTest` dont le Test est celui. */
export function conditionsTenues(s: Pick<EtatDeJeu, 'flags' | 'gameTime' | 'battle'> & Partial<CatalogueDeLaPartie>, activiteDuTest?: ActiviteDuTest): (cond: Condition) => boolean {
  return (cond) => evalCondition(cond, { flags: s.flags, gameTime: s.gameTime, roundDeCombat: !!s.battle, activiteDuTest }, catalogueDu(s));
}

/** Un jet de Test de porteur désigné (`JetDeTest`), hors de la Puissance d'une armée. */
type JetDUneFiche = JetDeTest & { readonly teste: TestDesigne };

/** Le porteur du jet `jet` dans `s`, `null` sans fiche. */
export const porteurDuJet = (s: PartieLue, jet: JetDeTest): Combatant | null =>
  (jet.porteur === null ? null : porteurParId(s, jet.porteur) ?? null);

/** L'Activité d'interlude que le héros `heroId` jette : celle du porteur de son jet d'Activité ou du Flow qu'il porte. */
const activiteJetee = (s: EtatDeJeu, heroId: string): string | undefined =>
  [{ heroId: s.pendingActivity?.heroId, activite: s.pendingActivity?.activityId }, s.pendingTest?.porteur].find((p) => p?.heroId === heroId)?.activite;

/** Ce que le porteur `c` ajoute à la cible `cible` de son jet neuf `jet` : ses sources d'Avantage et de Désavantage hors
 *  jetons, États et privations (sa monture, `sourcesDeMonture` ; ses séquelles ; ses Traits et ses Talents,
 *  `sourcesDAvantage`), le Test que lisent ses jetons (`q`, entre deux aventures tant qu'un intermède est ouvert), et les
 *  DR que sa composition ne range pas : séquelles, bras, et hors attaque et parade États et passifs (`drDuPorteur`). Lue par le dé
 *  (`modulerLeJet`) et par ses chances (`chancesDuJet`). CRB 024 l.50-54, l.140 ; CRB 032 l.55 ; CRB 042 l.13 ;
 *  CRB 087 l.85 ; CRB 021 l.5 ; `prochains` : les effets qui valent à ce seul Test ou à sa `relance` (`apportsAuProchainTest`), `de`, leurs points de d100, VDM 05 l.435 ; `malus` : la part négative de ces DR, que la levée ôte (`drCompte`), CRB 021 l.652 */
export function apportsDuPorteur(s: PartieLue, jet: JetDUneFiche, c: Combatant | null, cible: Cible, relance = false): { cible: Cible; q: ReverseQuery; dr: number; malus: number; echec: boolean; prochains: ActiveEffect[]; de: number } {
  const cat = catalogueDu(s);
  if (!c) return { cible, q: { ...jet.teste }, dr: 0, malus: 0, echec: false, prochains: [], de: 0 };
  const { teste, contexte, psych, domaine, menace } = jet;
  const carac = effectiveSkillCharKey(c, teste, undefined, cat);
  const atteintes = c.traumas?.some((t) => t.crb) || effetsAgissants(c).some((e) => e.testModHand && e.testModDR);
  const effets = atteintes ? sequellesDuTest(c, entreeDe('skills', teste.skill?.id, cat), carac, cible.combat) : undefined;
  const sources = [...sourcesDeMonture(s, c, cat), ...(effets?.sources ?? []), ...sourcesDAvantage(c, { ...teste, contexte, psych, menace }, conditionsTenues(s), cat)];
  const activite = activiteJetee(s, c.id);
  const q: ReverseQuery = { ...teste, ...(contexte ? { contexte } : {}), ...(domaine ? { domaine } : {}), ...(s.interlude ? { horsAventure: true as const } : {}), ...(activite ? { activite } : {}) };
  const bras = effets?.prise;
  const prochains = apportsAuProchainTest(c, q, relance, cat);
  const drs = [drDesTestsBruts(c, q), effets?.dr ?? 0, ...prochains.map((e) => e.reverseToken?.dr ?? 0),
    bras?.weaponHand || bras?.deuxMains ? activeDRDuBras(c, bras) : 0,
    ...(cible.combat ? [] : drDuPorteur(c, { teste, contexte, psych, domaine }, cat).map((l) => l.dr))];
  return {
    cible: sources.reduce(avecSource, cible), q, echec: !!effets?.echec, prochains, de: prochains.reduce((n, e) => n + (e.reverseToken?.de ?? 0), 0),
    dr: drs.reduce((n, dr) => n + drCompte(cible, dr), 0), malus: drs.reduce((n, dr) => n + Math.min(0, dr), 0),
  };
}

/** Le jet neuf `jet` contre `cible`, ce que son porteur y apporte compris (`apportsDuPorteur`) : sa cible et sa
 *  modulation. CRB 024 l.50-54 */
function jetModule(s: PartieLue, jet: JetDUneFiche, cible: Cible): { cible: Cible; modulation: ModulationDuJet; echec: boolean } {
  const c = porteurDuJet(s, jet);
  const a = apportsDuPorteur(s, jet, c, cible);
  return { cible: a.de ? { ...a.cible, valeur: a.cible.valeur - a.de } : a.cible, modulation: { solde: soldeDuTest(c, a.q, a.cible, catalogueDu(s)).net, dr: a.dr }, echec: a.echec };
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
