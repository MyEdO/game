import { memoParIdentite } from '../../../lib/memoParIdentite';
import { dansLaSousListe } from '../grammaire/lectures-d-ids';
import { INSTANCIABLE_PAR_ID } from '../grammaire/sousListes';
import { collectionDuCatalogue, type Catalogue } from './catalogue';

/** La vue des fiches qui peuvent être instanciées par id. */
function filtrerTrappingsInstanciables<T extends object>(fiches: readonly T[]): T[] {
  return fiches.filter((fiche) => dansLaSousListe(INSTANCIABLE_PAR_ID, fiche));
}

export const trappingsInstanciables = memoParIdentite((cat: Catalogue) =>
  filtrerTrappingsInstanciables(collectionDuCatalogue('trappings', cat)));
