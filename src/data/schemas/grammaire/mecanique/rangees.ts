import { z } from 'zod';
import { collectionDuCatalogue, type Catalogue } from '../../catalogue/catalogue';
import { listeSansCle } from '../liste-sans-cle';
import { affinerAvecCatalogues } from '../raffinement';

/** Refuse la rangée `rangee` d'aucune table d'effets (`tables.json`). */
export function refuserLaRangeeInconnue(rangee: string, cat: Catalogue, ctx: z.RefinementCtx, path: (string | number)[] = ['rangee']): void {
  if (collectionDuCatalogue('effectTables', cat).some((table) => table.entries.some((r) => r.id === rangee))) return;
  ctx.addIssue({ code: 'custom', path, message: `« ${rangee} » n’est la rangée d’aucune table.` });
}

/** Les Marques arcaniques que porte un profil : des rangées des tables d'effets (`porterLesMarques`, `noyau/monde/spawn.ts`). VDM 10 l.239 */
export const marquesPorteesSchema = affinerAvecCatalogues(listeSansCle(z.array(z.string().min(1)).min(1)), (lire) => {
  const catalogue = lire.catalogueLu('table');
  return (marques, ctx) => marques.forEach((id, rang) => refuserLaRangeeInconnue(id, catalogue(), ctx, [rang]));
});
export const META_DES_MARQUES = { label: 'Marques arcaniques', hint: 'Les rangées des tables de Marques qu’il porte', texte: { regime: 'technique' } } as const;
