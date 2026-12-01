/** Les lecteurs de test d'une entrée du journal (#4574). */
import { expect } from 'vitest';
import type { EntreeDuJournal } from './journal';
import type { FaitApplique } from './faits';
import type { CodexTarget } from './ruleRefs';

/** La prose d'une entrée : le texte d'une `ligne`, la chaîne vide pour un `fait`, qui n'en a pas ; `undefined` sans
 *  entrée. Un fait s'asserte sur sa donnée (`donneeDe`). */
export function texteDe(e: EntreeDuJournal): string;
export function texteDe(e: EntreeDuJournal | undefined): string | undefined;
export function texteDe(e: EntreeDuJournal | undefined): string | undefined {
  if (e === undefined) return undefined;
  return e.sorte === 'ligne' ? e.texte : '';
}

/** Ce qu'une entrée porte : le texte d'une `ligne`, le fait d'une entrée `fait`, la cible d'une entrée `donnee`. */
export const donneeDe = (e: EntreeDuJournal): string | FaitApplique | CodexTarget => (e.sorte === 'ligne' ? e.texte : e.sorte === 'fait' ? e.fait : e.cible);

/** Le motif d'un fait d'État `id` sur `cible`, de `valeur` pions (une pose, par défaut). */
export const faitDEtat = (cible: string, id: string, valeur = 1) => expect.objectContaining({ genre: 'etat', cible, id, valeur });

/** Ce qu'une entrée écrit en clair, pour une garde d'absence (un nom, un mot) : le texte d'une `ligne`, le nom que porte
 *  un `fait`, l'id de la donnée d'une entrée `donnee` ; jamais vide, la garde le voit. */
export const texteOuNomDe = (e: EntreeDuJournal): string => (e.sorte === 'ligne' ? e.texte : e.sorte === 'fait' ? e.nom : e.cible.id);
