/**
 * FOSSILE 1 du catalogue en valeur (#5069, `docs/plans/2026-11-25-composition-d-un-jeu.md` § 5.1, point 5) : le
 * catalogue de la partie branchée (`catalogueBranche`), et hors partie celui de la base vivante du processus sous les
 * règles posées hors partie (`surchargesHorsPartie`, fossile 4), recomposé à chaque écriture au seam ou de ces règles.
 */
import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import { versionDesDatasets } from './versionDataset';
import { composer, type Catalogue } from './schemas/catalogue/catalogue';
import { catalogueBranche, surchargesHorsPartie } from '../engine/policy';
import { memoByDeps } from '../lib/memoParIdentite';

const retenu = memoByDeps<Catalogue>();

/** Le catalogue de la partie branchée, puis celui de la base vivante sous les règles hors partie.
 *  Le mode `bibliotheque` sert aux lectures historiques d'État qui valident le registre vivant même
 *  lorsqu'une partie au catalogue partiel est branchée (#5073). */
export const catalogueDuProcessus = (origine: 'partie' | 'bibliotheque' = 'partie'): Catalogue =>
  (origine === 'partie' ? catalogueBranche() : null)
  ?? retenu([versionDesDatasets()], () => composer(BIBLIOTHEQUE, { regles: surchargesHorsPartie() }));
