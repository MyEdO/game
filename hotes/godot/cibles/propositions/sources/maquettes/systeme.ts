/**
 * LE SYSTÈME (#4411) : l'instant de la partie en cours, commun aux écrans posés hors du jeu (accueil, menu de la partie,
 * sauvegardes).
 */
import { entite, ligne } from './elements.ts';
import type { Instant } from './maquette.ts';

/** L'instant `i` en entité `id`, nommée de son lieu : sa date impériale, son heure. */
export const instantEnEntite = (id: string, i: Instant) => ({ ...entite(id, i.lieu, []), elements: [ligne('date', `${i.jour} ${i.mois} ${i.annee} CI`), ligne('heure', i.heure)] });

/** L'instant de la partie en cours. */
export const MAINTENANT: Instant = { lieu: 'Steinbruck', jour: 14, mois: 'Pflugzeit', annee: 2512, heure: '18:20' };
