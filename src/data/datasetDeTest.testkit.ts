/**
 * UN DATASET DE FIXTURE pour les tests d'un fichier ou d'un `describe` : le contenu que `suivant` tire du dataset livré,
 * posé par le seam d'écriture (`setDataset`, #1692) avant le premier, et le dataset livré restauré après le dernier. Une
 * écriture fait rejuger toute composition (`composerLeJeu`) : une seule par bloc.
 */
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { afterAll, beforeAll } from 'vitest';
import { setDataset, type DatasetKey } from './overrides';

type Entrees<K extends DatasetKey> = Parameters<typeof setDataset<K>>[1];

/** Pose `suivant(livré)` dans le dataset `cle` pour les tests du bloc qui l'appelle. */
export function poserLeDataset<K extends DatasetKey>(cle: K, suivant: (livre: Entrees<K>) => Entrees<K>): void {
  // `as never` : TypeScript ne corrèle pas `collectionDuCatalogue(cle, catalogueDuProcessus())` et `setDataset(cle, …)` sur une clé générique.
  let avant: Entrees<K>;
  beforeAll(() => {
    avant = collectionDuCatalogue(cle, catalogueDuProcessus()).slice() as unknown as Entrees<K>;
    setDataset(cle, suivant(avant) as never);
  });
  afterAll(() => { setDataset(cle, avant as never); });
}
