/** L'énergie d'un Domaine que manie qui n'est pas des siens (`contrecoup.etranger`, `TrappingData.energie`). TT 11 l.114-120 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { objetAgissant } from './passifsDObjet';
import { groupesDe, groupMatch } from './groups';
import type { Combatant, ItemInstance } from './types';

/** Le Domaine dont l'objet `it` tire son énergie, `undefined` s'il n'en tire d'aucun. */
export const energieDe = (it: Pick<ItemInstance, 'trappingId'>, cat: Catalogue): string | undefined => entreeDe('trappings', it.trappingId, cat)?.energie?.id;

/** Les Domaines dont les objets que `c` porte ou tient tirent leur énergie. */
export const energiesManiees = (c: Combatant, cat: Catalogue): string[] =>
  (c.items ?? []).flatMap((it) => (objetAgissant(c, it) ? energieDe(it, cat) ?? [] : []));

/** Ce que risque `c` à l'énergie de chacun des Domaines `domaines` dont il n'est pas, un seul risque par Domaine. */
export const energiesEtrangeres = (c: Combatant, domaines: readonly (string | undefined)[], cat: Catalogue) =>
  [...new Set(domaines)].flatMap((id) => {
    const etranger = entreeDe('domains', id, cat)?.contrecoup?.etranger;
    return id !== undefined && etranger && !etranger.sauf.some((g) => groupMatch(g, groupesDe(c, cat), cat)) ? [{ id, exposition: etranger.exposition }] : [];
  });
