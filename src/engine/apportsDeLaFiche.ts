/** Ce que la fiche d'un porteur ajoute à son jet neuf, sans l'état de la partie. CRB 024 l.50-63 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { activeDRDuBras, drDesEtats, drDesTestsBruts, drPassifs, sourcesDAvantage } from './conditions';
import { plafondDeDR } from './magic';
import { drDesEffetsDuTest } from './ops';
import { soldeDuTest } from './reverseToken';
import { sequellesDuTest } from './sequellesDuTest';
import { effectiveSkillCharKey, type TestDesigne } from './skills';
import type { JugeDesConditions } from './talentsPossedes';
import { avecPlafond, avecSource, type Cible, type JetDeTest, type ModulationDuJet } from './tests';
import { sommeDesModificateursDR, type Combatant, type LigneDeSource, type ReverseQuery } from './types';

/** Un jet de Test de porteur désigné (`JetDeTest`), hors de la Puissance d'une armée. */
export type JetDUneFiche = Omit<JetDeTest, 'teste' | 'porteur'> & { readonly teste: TestDesigne };

/** Ce que la partie seule dit du porteur : les sources que sa monture lui donne, les Conditions de ses Talents, et où il
 *  en est entre deux aventures. */
export interface PartieDuPorteur {
  readonly monture?: readonly LigneDeSource[];
  readonly whenHolds?: JugeDesConditions;
  readonly interlude?: Pick<ReverseQuery, 'horsAventure' | 'activite'>;
}

/** Ce que le porteur `c` ajoute à la cible `cible` de son jet neuf `jet` : ses sources d'Avantage et de Désavantage hors
 *  jetons, États et privations (sa monture ; ses séquelles ; ses Traits et ses Talents, `sourcesDAvantage`), le Test que
 *  lisent ses jetons (`q`), et les DR que sa composition ne range pas : effets (`drDesEffetsDuTest`), séquelles, bras, et
 *  hors attaque et parade États et passifs ; la cible prend aussi son plafond de DR (`plafondDeDR`).
 *  CRB 024 l.50-63, l.140 ; CRB 032 l.55 ; CRB 042 l.13 ; CRB 087 l.85 ; CRB 021 l.5 ; LDB 40 l.57 */
export function apportsDeLaFiche(c: Combatant, jet: JetDUneFiche, cible: Cible, cat: Catalogue, partie: PartieDuPorteur = {}): { cible: Cible; q: ReverseQuery; dr: number; echec: boolean } {
  const { teste, contexte, psych, menace } = jet;
  const { monture = [], whenHolds = () => false, interlude } = partie;
  const carac = effectiveSkillCharKey(c, teste, undefined, cat);
  const atteintes = c.traumas?.some((t) => t.crb) || c.activeEffects?.some((e) => e.testModHand && e.testModDR);
  const effets = atteintes ? sequellesDuTest(c, entreeDe('skills', teste.skill?.id, cat), carac, cible.combat) : undefined;
  const sources = [...monture, ...(effets?.sources ?? []), ...sourcesDAvantage(c, { ...teste, contexte, psych, menace }, whenHolds, cat)];
  const q: ReverseQuery = { ...teste, ...interlude };
  const bras = effets?.prise;
  const ctxEtat = { skill: teste.skill?.id, characteristic: carac, contexte, psych };
  const dr = drDesTestsBruts(c, q) + (effets?.dr ?? 0) + drDesEffetsDuTest(c, { ...teste, contexte, menace }, carac, cible.combat, whenHolds, cat)
    + (bras?.weaponHand || bras?.deuxMains ? activeDRDuBras(c, bras) : 0)
    + (cible.combat ? 0 : sommeDesModificateursDR([...drDesEtats(c, ctxEtat, cat), ...drPassifs(c, ctxEtat, cat)]));
  const plafond = plafondDeDR(c, teste.skill, cat);
  const sourcee = sources.reduce(avecSource, cible);
  return { cible: plafond === undefined ? sourcee : avecPlafond(sourcee, plafond), q, dr, echec: !!effets?.echec };
}

/** Ce que le jet neuf `jet` reçoit de la fiche de `c` contre `cible` (`apportsDeLaFiche`), tel que son dé le prend ;
 *  `null` quand elle l'impose raté. CRB 024 l.50-63 */
export function modulationDeLaFiche(c: Combatant, jet: JetDUneFiche, cible: Cible, cat: Catalogue, partie?: PartieDuPorteur): ModulationDuJet | null {
  const a = apportsDeLaFiche(c, jet, cible, cat, partie);
  return a.echec ? null : { solde: soldeDuTest(c, a.q, a.cible, cat).net, dr: a.dr };
}
