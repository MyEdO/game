/** L'approche d'un combattant vers sa cible et la frappe qui la suit : les deux temps d'une attaque de mêlée hors d'atteinte. LDB 15 l.35-41 */
import { isHelplessTarget } from '../../engine/modificateursDAttaque';
import type { Combatant } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { armerLaSuite } from './tourDeLIA';
import { emettreLApproche, journaliserLEscalade } from './tourPilote';
import { applyZoneCrossings, displaceSmaller } from '../combatPlacement';
import { apresLaMarche } from './etrier';
import { eprouverLeSeuil } from '../entree';
import type { Get, Set } from '../flowTypes';
import { corpsEntraines } from '../monde/combatants';
import type { Pt } from '../monde/path';
import { placerLeCouple } from '../monde/spawn';
import { mountOf } from '../mount';
import { pilotedByHuman } from '../netOwnership';
import type { AttaqueDue } from '../pendings/attaque';

/** Mène `mobile` et les corps qu'il emmène au bout de `chemin` : les plus petits dégagés, les corps orientés, les zones traversées, le seuil d'un bâtiment passé (`eprouverLeSeuil`). Rend les corps
 *  dont le glissé est à attendre, et si ses traversées l'empêchent de s'annuler. LDB 14 l.177 ; LDB 85 l.373-374 */
export function menerAuBout(get: Get, set: Set, mobile: Combatant, dest: Pt, chemin: Pt[], allure?: 'charge'): { glisses?: readonly string[]; definitif: boolean } {
  const { battle, scene, catalogue: cat } = get();
  if (!battle) return { definitif: false };
  const depart = { ...garanti(mobile.pos, mobile.id, 'case du mobile') };
  placerLeCouple(battle, scene, mobile, dest, cat);
  displaceSmaller(get, set, mountOf(battle, mobile) ?? mobile);
  apresLaMarche(get, mobile, chemin);
  for (const c of corpsEntraines(battle, mobile)) get().orienterSelonLeChemin(c.id, chemin);
  const glisses = emettreLApproche(battle, mobile, chemin, allure);
  const auxZones = applyZoneCrossings(get, set, mobile, depart, chemin);
  const definitif = (!!scene && eprouverLeSeuil(get, set, scene, [depart, ...chemin], corpsEntraines(battle, mobile))) || auxZones;
  journaliserLEscalade(get, mobile, chemin);
  return { glisses, definitif };
}

/** La frappe `pa` de `attaquant` sur `cible`, une fois l'approche glissée (`armerLaSuite`) : la Localisation d'une cible sans défense au
 *  joueur qui pilote, le prix payé, et la Charge déclarée ce tour. LDB 15 l.35 ; LDB 16 l.113 ; LDB 17 l.68 ; CRB 036 l.183 */
export function frapperAuBout(
  get: Get, set: Set, attaquant: Combatant, cible: Combatant, pa: AttaqueDue, coutPaye: AttaqueDue['coutPaye'], glisses: readonly string[] | undefined,
): void {
  armerLaSuite(get, set, attaquant, {
    kind: 'frappePilotee',
    pa: {
      ...pa,
      ...(isHelplessTarget(cible, get().catalogue) && pilotedByHuman(get(), attaquant) ? { forcee: true } : {}),
      ...(coutPaye ? { coutPaye } : {}),
      ...(attaquant.chargedThisTurn ? { fromCharge: true } : {}),
    },
  }, 0, glisses);
}
