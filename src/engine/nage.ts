/** La nage, lue de la fiche `nage` de `regles.json`. LDB 09 l.372-376 ; CRB 032 l.45-49 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { isOutOfAction } from './conditions';
import { memoParIdentite } from '../lib/memoParIdentite';
import { isVehicle } from './coque';
import { requiredTerrains } from './ops';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique';
import { augmentationsDe } from './skills';
import type { Combatant } from './types';

export const regleDeNage = (cat: Catalogue) => entreeDe('regles', 'nage', cat)?.nage;

/** Les terrains d'eau profonde, `undefined` sans règle de nage. LDB 09 l.374 ; CRB 032 l.47 */
export const eauxProfondes = memoParIdentite((cat: Catalogue): ReadonlySet<string> | undefined => {
  const nage = regleDeNage(cat);
  return nage && new Set<string>(nage.eauxProfondes);
});

/** `c` tient à flot sans Test : une Augmentation suffit. LDB 09 l.374 ; CRB 032 l.47 */
export function saitNager(c: Combatant, cat: Catalogue): boolean {
  const nage = regleDeNage(cat);
  return !!nage && augmentationsDe(c, nage.competence, cat) > 0;
}

/** Les eaux qu'ouvre la nage à un corps, hors de ses terrains d'élection `elus`, et ce que coûte d'y entrer ; `undefined`
 *  sans règle, ou sans eau qu'il n'ait déjà. LDB 09 l.374-376 ; CRB 032 l.47 */
export function eauxOuvertes(elus: readonly string[], cat: Catalogue): { terrains: ReadonlySet<string>; cout: number } | undefined {
  const nage = regleDeNage(cat);
  const terrains = new Set<string>(nage?.eauxProfondes.filter((id) => !elus.includes(id)));
  return nage && terrains.size ? { terrains, cout: nage.coutDuPas } : undefined;
}

/** Le terrain `terrain` porte-t-il une eau où `c` nage ? Jamais celui de son élection, qui est le sien. LDB 09 l.374 ; CRB 032 l.47 */
export const estEauProfonde = (c: Combatant, terrain: string, cat: Catalogue): boolean =>
  !!eauxProfondes(cat)?.has(terrain) && !isVehicle(c) && !requiredTerrains(c, cat).includes(terrain);

/** `c` se noie : dans l'eau profonde (`Combatant.dansLEau`), il ne sait pas nager ou est hors de combat. LDB 09 l.374 ; LDB 18 l.344-346 ; CRB 032 l.47 */
export const seNoie = (c: Combatant, cat: Catalogue): boolean => !!c.dansLEau && (!saitNager(c, cat) || isOutOfAction(c, cat));

/** Le sujet `sujet` d'un Test de `c`, la nage à la place des Compétences qu'elle remplace dans l'eau. LDB 09 l.376 ; CRB 032 l.47 */
export function sujetDansLEau<T extends SujetDuJet>(c: Combatant, sujet: T, cat: Catalogue): T {
  const nage = c.dansLEau ? regleDeNage(cat) : undefined;
  return nage?.remplace.some((id) => id === sujet.skill?.id) ? { ...sujet, skill: { id: nage.competence.id }, characteristic: undefined } : sujet;
}
