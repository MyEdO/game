/**
 * LES ABATTUS D'UN COMBAT : les adversaires que le camp du groupe a tués, ou laissés à terre au combat qu'il gagne, et ceux
 * que vise une Cible. DPG 22 l.53 ; DPG 21 l.47
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { isOutOfAction } from './conditions';
import { groupesDe, groupMatch } from './groups';
import { selonCible, type CiblePsy } from './psych/ciblage';
import { campDeNature } from './relations';
import type { Combatant } from './types';

/** Un abattu : son id et ses Groupes. */
export interface Abattu { readonly id: string; readonly groupes: readonly string[] }

/** Les adversaires de `combattants` que quelqu'un du camp du groupe, debout ou tombé depuis, a mis hors de combat
 *  (`misHorsDeCombatPar`) ou achevés (`misHorsDeCombat`), et qui en sont
 *  morts ou, au combat `gagne`, sont restés à terre, hors de ceux qui en sont sortis vivants (`exitReason`). */
export function abattusParLeGroupe(combattants: readonly Combatant[], gagne: boolean, cat: Catalogue): Abattu[] {
  const camp = combattants.filter((c) => campDeNature(c) === 'groupe');
  const auteurs = new Set(camp.map((c) => c.id));
  const mis = new Set(camp.flatMap((c) => c.misHorsDeCombat ?? []));
  return combattants.filter((c) => campDeNature(c) === 'hostile' && !c.exitReason && (mis.has(c.id) || (!!c.misHorsDeCombatPar && auteurs.has(c.misHorsDeCombatPar))) && (c.dead || (gagne && isOutOfAction(c, cat))))
    .map((c) => ({ id: c.id, groupes: groupesDe(c, cat) }));
}

/** Ceux des `abattus` que vise la Cible `cible`. */
export const abattusVises = (abattus: readonly Abattu[], cible: CiblePsy, cat: Catalogue): Abattu[] =>
  abattus.filter(({ id, groupes }) => selonCible(cible, { groupe: (g) => groupMatch(g, groupes, cat), individu: (i) => i === id }));
