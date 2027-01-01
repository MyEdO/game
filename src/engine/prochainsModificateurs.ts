/** Les modificateurs qui ne servent qu'au prochain Test de leur portée (`testMod.usage` : `prochain`). VDM 19 l.22 ; VDM 45 l.208 */
import { Combatant, ActiveEffect } from './types';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import { contexteDuJetDe, etatScopeApplies } from './porteeDUnTest';
import { effetsAgissants } from './suspension';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { type JetDeTest } from './tests';

/** Les effets de `c` dont un `testMod` ne sert qu'au prochain Test de sa portée, et que le jet `jet` éteint. VDM 45 l.208 */
export function prochainsConsommes(c: Combatant, jet: JetDeTest, cat: Catalogue): ActiveEffect[] {
  const ctx = contexteDuJetDe(c, jet, cat);
  return ctx ? effetsAgissants(c).filter((e) => e.passive?.some((o) => estUnProchain(o) && etatScopeApplies(c, o, ctx, cat))) : [];
}

const estUnProchain = (o: OpPassive): o is Extract<OpPassive, { op: 'testMod' }> => o.op === 'testMod' && o.usage === 'prochain';

/** Éteint les modificateurs que le jet `jet` consomme (`prochainsConsommes`), et rend les effets qui n'en gardent aucun autre à jouer.
 *  VDM 19 l.22 */
export function consommerLesProchains(c: Combatant, jet: JetDeTest, cat: Catalogue): ActiveEffect[] {
  const ctx = contexteDuJetDe(c, jet, cat);
  return prochainsConsommes(c, jet, cat).filter((e) => {
    const restent = e.passive!.filter((o) => !(estUnProchain(o) && etatScopeApplies(c, o, ctx!, cat)));
    if (!restent.some(estUnProchain)) return true;
    e.passive = restent;
    return false;
  });
}
