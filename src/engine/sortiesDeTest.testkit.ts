/**
 * LES SORTIES D'ÉTAT D'UNE FIXTURE (#4993) : le test déclare `EtatData.aLaSortie` de chaque État ; aucun État ne garde
 * la sortie que la donnée livrée lui déclare.
 */
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

type PoseDeSortie = Extract<GameOp, { op: 'condition' }>;

/** Déclarer avant le `beforeEach` qui ouvre le banc : la composition y projette les variantes.
 * Chacune porte la seule sortie de la fixture, quelle que soit la règle active. */
export function declarerLesSorties(sorties: Readonly<Record<string, readonly PoseDeSortie[]>>): void {
  poserLeDataset('etats', (livre) => livre.map(({ aLaSortie: _, variants, ...e }) => ({
    ...e,
    ...(variants && { variants: variants.map((variante) => ({ ...variante, aLaSortie: sorties[e.id] ? [...sorties[e.id]] : null })) }),
    ...(sorties[e.id] && { aLaSortie: [...sorties[e.id]] }),
  })));
}
