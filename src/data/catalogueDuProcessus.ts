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

/** Le catalogue de la partie branchée ; hors partie, celui de la base vivante (`BIBLIOTHEQUE`, les objets que mute
 *  `overrides.ts`) sous les règles posées hors partie, mémoïsé par `versionDesDatasets`. */
export const catalogueDuProcessus = (): Catalogue =>
  catalogueBranche() ?? retenu([versionDesDatasets()], () => composer(BIBLIOTHEQUE, { regles: surchargesHorsPartie() }));
