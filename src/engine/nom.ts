/**
 * LE NOM D'UN COMBATTANT dans un texte du moteur (#4017) : ce que le groupe en connaît au moment où le texte se
 * compose. Le moteur ne connaît pas la vision du groupe (règle 3 d'AGENTS.md) : le noyau pose le nommeur
 * (`brancherLeJeu`, sur `nomEnVue`). Absent ⇒ le `label` (création de perso, tests purs).
 */
import type { Combatant } from './types';
import type { NomDeDonnee } from '../i18n/playerText';
import { libelleOuAbsence, type NatureAbsente } from '../data/schemas/catalogue/libelles';

/** Le nom du combattant `id` tel que le groupe le connaît ; `null` quand il ne le porte pas. */
export type Nommeur = (id: string) => NomDeDonnee | null;

let nommeur: Nommeur | undefined;

/** Pose le nommeur et REND le précédent, au patron de `setConditionGainedHook` (`engine/conditions.ts`). */
export function poserLeNommeur(fn: Nommeur | undefined): Nommeur | undefined {
  const precedent = nommeur;
  nommeur = fn;
  return precedent;
}

/** Le nom de `c` dans un texte joueur : la réponse du nommeur posé, sinon son `label`. */
export function nomDe(c: Pick<Combatant, 'id' | 'label'>): NomDeDonnee {
  // eslint-disable-next-line murs/marques -- #4017 #6853 : minteur de `NomDeDonnee` — sans nommeur posé, le `label` du combattant.
  return nommeur?.(c.id) ?? (c.label as NomDeDonnee);
}

/** Le nom de `c` quand il est là, sinon l'absence du catalogue (`libelleOuAbsence`) pour l'`id` cherché. */
export function nomOuAbsence(c: Combatant | undefined, nature: NatureAbsente, id: string): NomDeDonnee {
  return c ? nomDe(c) : libelleOuAbsence(undefined, nature, id);
}
