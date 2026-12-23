/** Ce que la fiche d'un porteur ajoute à son jet neuf, sans l'état de la partie. CRB 024 l.50-63 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { activeDRDuBras, drDesEtats, drDesTestsBruts, drPassifs, sourcesDAvantage } from './conditions';
import { plafondDeDR } from './magic';
import { drDesEffetsDuTest } from './ops';
import { soldeDuTest } from './reverseToken';
import { sequellesDuTest } from './sequellesDuTest';
import { effectiveSkillCharKey, type TestDesigne } from './skills';
import { effetsAgissants } from './suspension';
import type { JugeDesConditions } from './talentsPossedes';
import { avecPlafond, avecSource, drCompte, type Cible, type JetDeTest, type ModulationDuJet } from './tests';
import type { Combatant, LigneDeDR, LigneDeSource, ReverseQuery } from './types';

/** Un jet de Test de porteur désigné (`JetDeTest`), hors de la Puissance d'une armée. */
export type JetDUneFiche = Omit<JetDeTest, 'teste' | 'porteur'> & { readonly teste: TestDesigne };

/** Ce que la partie seule dit du porteur : les sources que sa monture lui donne, les Conditions de ses Talents, et où il
 *  en est entre deux aventures. */
export interface PartieDuPorteur {
  readonly monture?: readonly LigneDeSource[];
  readonly whenHolds?: JugeDesConditions;
  readonly interlude?: Pick<ReverseQuery, 'horsAventure' | 'activite'>;
}

/** Les lignes de DR que les États et les passifs du porteur `c` donnent à son jet `teste`, hors attaque et parade, que
 *  leur composition range. CRB 024 l.58-63 */
export function drDuPorteur(c: Combatant, { teste, contexte, psych }: Pick<JetDUneFiche, 'teste' | 'contexte' | 'psych'>, cat: Catalogue): LigneDeDR[] {
  const ctx = { skill: teste.skill?.id, characteristic: effectiveSkillCharKey(c, teste, undefined, cat), contexte, psych };
  return [...drDesEtats(c, ctx, cat), ...drPassifs(c, ctx, cat)];
}

/** Ce que le porteur `c` ajoute à la cible `cible` de son jet neuf `jet` : ses sources d'Avantage et de Désavantage hors
 *  jetons, États et privations (sa monture ; ses séquelles ; ses Traits et ses Talents, `sourcesDAvantage`), le Test que
 *  lisent ses jetons (`q`), et les DR que sa composition ne range pas : effets (`drDesEffetsDuTest`), séquelles, bras, et
 *  hors attaque et parade États et passifs (`drDuPorteur`) ; `malus` : la part négative de ces DR, que la levée ôte
 *  (`drCompte`) ; la cible prend aussi son plafond de DR (`plafondDeDR`).
 *  CRB 024 l.50-63, l.140 ; CRB 032 l.55 ; CRB 042 l.13 ; CRB 087 l.85 ; CRB 021 l.5, l.652 ; LDB 40 l.57 */
export function apportsDeLaFiche(c: Combatant, jet: JetDUneFiche, cible: Cible, cat: Catalogue, partie: PartieDuPorteur = {}): { cible: Cible; q: ReverseQuery; dr: number; malus: number; echec: boolean } {
  const { teste, contexte, psych, menace, elanEngage } = jet;
  const { monture = [], whenHolds = () => false, interlude } = partie;
  const carac = effectiveSkillCharKey(c, teste, undefined, cat);
  const atteintes = c.traumas?.some((t) => t.crb) || effetsAgissants(c).some((e) => e.testModHand && e.testModDR);
  const effets = atteintes ? sequellesDuTest(c, entreeDe('skills', teste.skill?.id, cat), carac, cible.combat) : undefined;
  const sources = [...monture, ...(effets?.sources ?? []), ...sourcesDAvantage(c, { ...teste, contexte, psych, menace }, whenHolds, cat)];
  const q: ReverseQuery = { ...teste, ...interlude, ...(elanEngage ? { elanEngage } : {}) };
  const bras = effets?.prise;
  const drs = [drDesTestsBruts(c, q), effets?.dr ?? 0, drDesEffetsDuTest(c, { ...teste, contexte, menace }, carac, cible.combat, whenHolds, cat),
    bras?.weaponHand || bras?.deuxMains ? activeDRDuBras(c, bras) : 0,
    ...(cible.combat ? [] : drDuPorteur(c, jet, cat).map((l) => l.dr))];
  const plafond = plafondDeDR(c, teste.skill, cat);
  const sourcee = sources.reduce(avecSource, cible);
  return {
    cible: plafond === undefined ? sourcee : avecPlafond(sourcee, plafond), q, echec: !!effets?.echec,
    dr: drs.reduce((n, dr) => n + drCompte(cible, dr), 0), malus: drs.reduce((n, dr) => n + Math.min(0, dr), 0),
  };
}

/** Ce que le jet neuf `jet` reçoit de la fiche de `c` contre `cible` (`apportsDeLaFiche`), tel que son dé le prend ;
 *  `null` quand elle l'impose raté. CRB 024 l.50-63 */
export function modulationDeLaFiche(c: Combatant, jet: JetDUneFiche, cible: Cible, cat: Catalogue, partie?: PartieDuPorteur): ModulationDuJet | null {
  const a = apportsDeLaFiche(c, jet, cible, cat, partie);
  return a.echec ? null : { solde: soldeDuTest(c, a.q, a.cible, cat).net, dr: a.dr };
}
