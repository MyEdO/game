/**
 * LE NOM D'UN LIEU DE LA CARTE DU MONDE dans un texte du moteur : une route ou une région, sujet d'un objet dont le
 * trapping déclare une source de lieux (`SourceDeLieux`, `grammaire/sourcesDeSpecs.ts`). Le moteur ne voit pas la carte
 * du monde : le noyau pose le nommeur (`brancherLeJeu`, sur la carte de l'état). Absent ou muet ⇒ `null`.
 * EDOC 08 l.161, l.163 ; MDG 15 l.290
 */
import type { PlayerText } from '../i18n/playerText';

/** Le nom du lieu `id` de la carte du monde ; `null` quand la carte ne le porte pas. */
export type NommeurDeLieu = (id: string) => PlayerText | null;

let nommeur: NommeurDeLieu | undefined;

/** Pose le nommeur de lieu et REND le précédent, au patron de `poserLeNommeur` (`engine/nom.ts`). */
export function poserLeNommeurDeLieu(fn: NommeurDeLieu | undefined): NommeurDeLieu | undefined {
  const precedent = nommeur;
  nommeur = fn;
  return precedent;
}

/** Le nom du lieu `id`, `null` sans nommeur posé ou quand il se tait. */
export const nomDeLieu = (id: string): PlayerText | null => nommeur?.(id) ?? null;
