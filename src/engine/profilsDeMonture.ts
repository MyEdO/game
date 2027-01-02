/** LE PROFIL DE MONTURE d'une bête, sa ligne de `montures.json`. EDOC 041 l.99-122 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';

/** Une ligne de la table EDOC (M + Endurance + « trotte ou pas ») liée aux créatures possédables (Possession
 *  `nature: 'bete'`, SOCLE POSSESSIONS #617/#618). */
export type MountProfile = EntreeDuDataset<'montures'>;

const montureParCreature = memoParIdentite((cat: Catalogue) =>
  new Map<string, MountProfile>(collectionDuCatalogue('montures', cat).flatMap((p) => p.creatureIds.map((c) => [c, p] as const))),
);

export function mountProfileById(id: string, cat: Catalogue = catalogueDuProcessus()): MountProfile | undefined {
  return entreeDe('montures', id, cat);
}
export function mountProfileForCreature(creatureId: string, cat: Catalogue = catalogueDuProcessus()): MountProfile | undefined {
  return montureParCreature(cat).get(creatureId);
}
