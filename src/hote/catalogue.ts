/**
 * LE CATALOGUE QUE L'HÔTE COMPOSE (#5081, `docs/plans/2026-11-25-composition-d-un-jeu.md` § 5.1, point 1) : la
 * bibliothèque vivante sous les règles maison d'un jeu, remis à la partie par ses entrées (`EntreesDeLaPartie.catalogue`)
 * ou par `Partie.recomposer`.
 */
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { versionDeLaBibliotheque } from '../data/versionDataset';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoByDeps } from '../lib/memoParIdentite';

const retenu = memoByDeps<Catalogue>();

/** L'empreinte d'un jeu de règles, indépendante de l'ordre de ses ids. */
const empreinte = (regles: Catalogue['regles']): string => JSON.stringify(Object.entries(regles).sort(([a], [b]) => (a < b ? -1 : 1)));

/** Le catalogue de la bibliothèque vivante (`BIBLIOTHEQUE`) sous les règles `regles`, mémoïsé par la version de la
 *  bibliothèque et l'empreinte des règles. */
export const composerLeJeu = (regles: Catalogue['regles']): Catalogue =>
  retenu([versionDeLaBibliotheque(), empreinte(regles)], () => composer(BIBLIOTHEQUE, { regles }));
