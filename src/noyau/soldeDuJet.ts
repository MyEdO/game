import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { plafondDeDR } from '../engine/magic';
import { drDesEffetsDuTest } from '../engine/ops';
import { activeDRDuBras, drDesEtats, drDesTestsBruts, drPassifs, sourcesDAvantage } from '../engine/conditions';
import { evalCondition, type Condition } from '../engine/flowCore';
import { soldeDuTest } from '../engine/reverseToken';
import { sequellesDuTest } from '../engine/sequellesDuTest';
import { effectiveSkillCharKey, type TestDesigne } from '../engine/skills';
import { avecPlafond, avecSource, probabiliteDeReussite, type Cible, type JetDeTest, type ModulationDuJet } from '../engine/tests';
import { sommeDesModificateursDR, type Combatant, type ReverseQuery } from '../engine/types';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { EtatDeJeu } from './etat';
import { porteurParId } from './monde/combatants';
import { sourcesDeMonture } from './mount';

type PartieLue = EtatDeJeu & Partial<CatalogueDeLaPartie>;

/** Les Conditions `when` de la ligne « Tests » d'un Talent, jugées sur la partie `s`. */
export function conditionsTenues(s: Pick<EtatDeJeu, 'flags' | 'gameTime' | 'battle'> & Partial<CatalogueDeLaPartie>): (cond: Condition) => boolean {
  return (cond) => evalCondition(cond, { flags: s.flags, gameTime: s.gameTime, roundDeCombat: !!s.battle }, catalogueDu(s));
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
 *  DR que sa composition ne range pas : effets (`drDesEffetsDuTest`), séquelles, bras, et hors attaque et parade États et
 *  passifs ; la cible prend aussi son plafond de DR (`plafondDeDR`). Lue par le dé (`modulerLeJet`) et par ses chances
 *  (`modulationDuJet`). CRB 024 l.50-63, l.140 ; CRB 032 l.55 ; CRB 042 l.13 ; CRB 087 l.85 ; CRB 021 l.5 ; LDB 40 l.57 */
export function apportsDuPorteur(s: PartieLue, jet: JetDUneFiche, c: Combatant | null, cible: Cible): { cible: Cible; q: ReverseQuery; dr: number; echec: boolean } {
  const cat = catalogueDu(s);
  if (!c) return { cible, q: { ...jet.teste }, dr: 0, echec: false };
  const { teste, contexte, psych, menace } = jet;
  const carac = effectiveSkillCharKey(c, teste, undefined, cat);
  const atteintes = c.traumas?.some((t) => t.crb) || c.activeEffects?.some((e) => e.testModHand && e.testModDR);
  const effets = atteintes ? sequellesDuTest(c, entreeDe('skills', teste.skill?.id, cat), carac, cible.combat) : undefined;
  const sources = [...sourcesDeMonture(s, c, cat), ...(effets?.sources ?? []), ...sourcesDAvantage(c, { ...teste, contexte, psych, menace }, conditionsTenues(s), cat)];
  const activite = activiteJetee(s, c.id);
  const q: ReverseQuery = { ...teste, ...(s.interlude ? { horsAventure: true as const } : {}), ...(activite ? { activite } : {}) };
  const bras = effets?.prise;
  const ctxEtat = { skill: teste.skill?.id, characteristic: carac, contexte, psych };
  const dr = drDesTestsBruts(c, q) + (effets?.dr ?? 0) + drDesEffetsDuTest(c, { ...teste, contexte, menace }, carac, cible.combat, cat)
    + (bras?.weaponHand || bras?.deuxMains ? activeDRDuBras(c, bras) : 0)
    + (cible.combat ? 0 : sommeDesModificateursDR([...drDesEtats(c, ctxEtat, cat), ...drPassifs(c, ctxEtat, cat)]));
  const plafond = plafondDeDR(c, teste.skill, cat);
  const sourcee = sources.reduce(avecSource, cible);
  return { cible: plafond === undefined ? sourcee : avecPlafond(sourcee, plafond), q, dr, echec: !!effets?.echec };
}

/** Ce que le jet neuf `jet` reçoit de son porteur contre `cible` (`apportsDuPorteur`), tel que son dé le prend ; `null`
 *  quand son porteur échoue d'office. CRB 024 l.50-63 */
export function modulationDuJet(s: PartieLue, jet: JetDUneFiche, cible: Cible): ModulationDuJet | null {
  const c = porteurDuJet(s, jet);
  const a = apportsDuPorteur(s, jet, c, cible);
  return a.echec ? null : { solde: soldeDuTest(c, a.q, a.cible, catalogueDu(s)).net, dr: a.dr };
}

/** La probabilité (0 à 1) de réussite du jet neuf `jet` contre `cible`, ce que son porteur y apporte compris
 *  (`modulationDuJet`) : la fréquence que rendrait le dé. CRB 024 l.50-54 */
export function chancesDuJet(s: PartieLue, jet: JetDUneFiche, cible: Cible): number {
  const modulation = modulationDuJet(s, jet, cible);
  return modulation ? probabiliteDeReussite(cible, undefined, catalogueDu(s), modulation) : 0;
}
