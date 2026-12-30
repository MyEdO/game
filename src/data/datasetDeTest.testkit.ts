/**
 * UN DATASET DE FIXTURE pour les tests d'un fichier ou d'un `describe` : le contenu que `suivant` tire du dataset livré,
 * posé par le seam d'écriture (`setDataset`, #1692) avant le premier, et le dataset livré restauré après le dernier. Une
 * écriture fait rejuger toute composition (`composerLeJeu`) : une seule par bloc.
 */
import { afterAll, beforeAll } from 'vitest';
import { datasetArray, setDataset, type DatasetKey } from './overrides';
import type { EntreeVivante } from './schemas/datasets';

type Entrees<K extends DatasetKey> = ReturnType<typeof datasetArray<K>>;

/** Pose `suivant(livré)` dans le dataset `cle` pour les tests du bloc qui l'appelle. */
export function poserLeDataset<K extends DatasetKey>(cle: K, suivant: (livre: Entrees<K>) => readonly EntreeVivante<Entrees<K>[number]>[]): void {
  // `as never` : TypeScript ne corrèle pas `datasetArray(cle)` et `setDataset(cle, …)` sur une clé générique.
  let avant: Entrees<K>;
  beforeAll(() => {
    avant = datasetArray(cle).slice() as Entrees<K>;
    setDataset(cle, suivant(avant) as never);
  });
  afterAll(() => { setDataset(cle, avant as never); });
}
