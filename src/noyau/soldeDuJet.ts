import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { activeDRDuBras, drDesEffets, drDesTestsBruts, drDuPorteur, sourcesDAvantage } from '../engine/conditions';
import { evalCondition, type ActiviteDuTest, type Condition } from '../engine/flowCore';
import { drDesReussites } from '../engine/ops';
import { soldeDuTest } from '../engine/reverseToken';
import { sequellesDuTest } from '../engine/sequellesDuTest';
import { effetsAgissants } from '../engine/suspension';
import { effectiveSkillCharKey, type TestDesigne } from '../engine/skills';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique';
import {
  avecLesApports,
  avecSource,
  probabiliteDeReussite,
  seuilModule,
  type Cible,
  type JetDeTest,
  drCompte,
} from '../engine/tests';
import { sommeDesModificateursDR, type Combatant, type ReverseQuery } from '../engine/types';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { EtatDeJeu } from './etat';
import { porteurParId } from './monde/combatants';
import { milieuxDuTest } from './milieuxDeLaCarte';
import { sourcesDeMonture } from './mount';

export type PartieLue = EtatDeJeu & Partial<CatalogueDeLaPartie>;

/** Les Conditions `when` de la ligne « Tests » d'un Talent, jugées sur la partie `s` et l'Activité `activiteDuTest` dont le Test est celui. */
export function conditionsTenues(s: Pick<EtatDeJeu, 'flags' | 'gameTime' | 'battle'> & Partial<CatalogueDeLaPartie>, activiteDuTest?: ActiviteDuTest): (cond: Condition) => boolean {
  return (cond) => evalCondition(cond, { flags: s.flags, gameTime: s.gameTime, roundDeCombat: !!s.battle, activiteDuTest }, catalogueDu(s));
}

/** Ce que la ligne d'un Test lit de la partie `s` : les Conditions tenues (`conditionsTenues`) et les milieux où `acteur` le
 *  fait (`milieuxDuTest`). CRB 021 l.340 ; LDB 85 l.29 */
export const lectureDuTest = (s: Parameters<typeof conditionsTenues>[0] & Parameters<typeof milieuxDuTest>[0]) => (acteur: Combatant, sujet: SujetDuJet) =>
  ({ whenHolds: conditionsTenues(s), milieux: milieuxDuTest(s, acteur.id, sujet) });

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
 *  DR que sa composition ne range pas, dont la cible rendue se charge (`avecLesApports`) : séquelles, bras, hors attaque et
 *  parade États et passifs (`drDuPorteur`), et ses DR d'effet, de toute issue (`drDesEffets`) ou de réussite
 *  (`drDesReussites`), que le montage n'a pas comptés (`Cible.siReussite`). Lue par le dé (`modulerLeJet`), par le dé relu
 *  (`cibleRelue`) et par ses chances (`chancesDuJet`). CRB 024 l.50-54, l.140 ; CRB 032 l.55 ; CRB 042 l.13 ;
 *  CRB 087 l.85 ; CRB 021 l.5 ; `malus` : la part négative de ces DR, que la levée ôte (`drCompte`), CRB 021 l.652 */
export function apportsDuPorteur(s: PartieLue, jet: JetDUneFiche, c: Combatant | null, cible: Cible): { cible: Cible; q: ReverseQuery; malus: number; echec: boolean } {
  const cat = catalogueDu(s);
  if (!c) return { cible: avecLesApports(cible, undefined), q: { ...jet.teste }, malus: 0, echec: false };
  const { teste, contexte, psych, domaine, menace } = jet;
  const carac = effectiveSkillCharKey(c, teste, undefined, cat);
  const atteintes = c.traumas?.some((t) => t.crb) || effetsAgissants(c).some((e) => e.testModHand && e.testModDR);
  const effets = atteintes ? sequellesDuTest(c, entreeDe('skills', teste.skill?.id, cat), carac, cible.combat) : undefined;
  const sources = [...sourcesDeMonture(s, c, cat), ...(effets?.sources ?? []), ...sourcesDAvantage(c, { ...teste, contexte, psych, menace }, conditionsTenues(s), cat)];
  const activite = activiteJetee(s, c.id);
  const q: ReverseQuery = { ...teste, ...(s.interlude ? { horsAventure: true as const } : {}), ...(activite ? { activite } : {}) };
  const bras = effets?.prise;
  const nonMonte = !cible.combat && cible.siReussite === undefined;
  const drs = [drDesTestsBruts(c, q), effets?.dr ?? 0,
    bras?.weaponHand || bras?.deuxMains ? activeDRDuBras(c, bras) : 0,
    ...(cible.combat ? [] : drDuPorteur(c, { teste, contexte, psych, domaine }, cat).map((l) => l.dr)),
    ...(nonMonte ? drDesEffets(c, { contexte, psych, domaine }, cat).map((l) => l.dr) : [])];
  const siReussite = nonMonte ? sommeDesModificateursDR(drDesReussites(c, teste, { domaine, milieux: milieuxDuTest(s, c.id, teste, s.pendingTest?.porteur?.heroId === c.id ? s.pendingTest.porteur.activiteDuTest : undefined) }, cat)) : 0;
  return {
    cible: avecLesApports(sources.reduce(avecSource, cible), { dr: drs.reduce((n, dr) => n + drCompte(cible, dr), 0), siReussite }), q, echec: !!effets?.echec,
    malus: drs.reduce((n, dr) => n + Math.min(0, dr), 0),
  };
}

/** Le jet neuf `jet` contre `cible`, ce que son porteur y apporte compris (`apportsDuPorteur`) : sa cible et son
 *  solde net d'Avantage. CRB 024 l.50-54 */
function jetModule(s: PartieLue, jet: JetDUneFiche, cible: Cible): { cible: Cible; solde: number; echec: boolean } {
  const c = porteurDuJet(s, jet);
  const a = apportsDuPorteur(s, jet, c, cible);
  return { cible: a.cible, solde: soldeDuTest(c, a.q, a.cible, catalogueDu(s)).net, echec: a.echec };
}

/** Le solde net d'Avantage du jet neuf `jet` contre `cible` (`jetModule`), avant son dé. CRB 024 l.50-54 */
export const soldeAttendu = (s: PartieLue, jet: JetDUneFiche, cible: Cible): number => jetModule(s, jet, cible).solde;

/** La probabilité (0 à 1) de réussite du jet neuf `jet` contre `cible` (`jetModule`) : la fréquence que rendrait le dé.
 *  CRB 024 l.50-54 */
export function chancesDuJet(s: PartieLue, jet: JetDUneFiche, cible: Cible): number {
  const j = jetModule(s, jet, cible);
  return j.echec ? 0 : probabiliteDeReussite(j.cible, undefined, catalogueDu(s), j.solde);
}

/** Le seuil que le jet neuf `jet` contre `cible` (`jetModule`) annoncera : son plus haut dé qui réussit. CRB 024 l.24-27, l.50-54 */
export function seuilDuJet(s: PartieLue, jet: JetDUneFiche, cible: Cible): number {
  const j = jetModule(s, jet, cible);
  return seuilModule(j.cible, j.solde, undefined, catalogueDu(s));
}
