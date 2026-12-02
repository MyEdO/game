/**
 * LE CATALOGUE QUE L'HÔTE COMPOSE (#5081, `docs/plans/2026-11-25-composition-d-un-jeu.md` § 5.1, points 1 et 4) : la
 * bibliothèque de l'hôte sous les règles maison d'un jeu, remis à la partie par ses entrées
 * (`EntreesDeLaPartie.catalogue`) ou par `Partie.recomposer`. L'hôte remplace sa bibliothèque à la confirmation disque
 * d'une écriture du Compendium (`confirmerLaTransaction`, `src/hote/compendium.ts`).
 */
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { versionDeLaBibliotheque } from '../data/versionDataset';
import { composer, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import { memoByDeps } from '../lib/memoParIdentite';

/** La bibliothèque de l'hôte du processus : `BIBLIOTHEQUE` au départ. */
let bibliotheque: Readonly<Record<string, unknown>> = BIBLIOTHEQUE;

/** La bibliothèque de l'hôte. */
export const bibliothequeDeLHote = (): Readonly<Record<string, unknown>> => bibliotheque;

/** Remplace la bibliothèque de l'hôte par `b`. */
export function remplacerLaBibliotheque(b: Readonly<Record<string, unknown>>): void {
  bibliotheque = b;
}

const retenu = memoByDeps<Catalogue>();

/** L'empreinte d'un jeu de règles, indépendante de l'ordre de ses ids. */
const empreinte = (regles: Composition['regles']): string => JSON.stringify(Object.entries(regles).sort(([a], [b]) => (a < b ? -1 : 1)));

/** Le catalogue de la bibliothèque de l'hôte (`bibliothequeDeLHote`) sous `composition`, mémoïsé par la bibliothèque,
 *  la version de la base vivante (#5068) et l'empreinte de ses règles. */
export const composerLeJeu = (composition: Composition): Catalogue =>
  retenu([bibliotheque, versionDeLaBibliotheque(), empreinte(composition.regles)], () => composer(bibliotheque, composition));
