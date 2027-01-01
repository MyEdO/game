/** La nage, lue de la fiche `nage` de `regles.json`. LDB 09 l.370-374 ; CRB 032 l.45-49 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { memoParIdentite } from '../lib/memoParIdentite';
import { isVehicle } from './coque';
import { requiredTerrains } from './ops/passifs';
import { augmentationsDe } from './skills';
import type { Combatant } from './types';
import { isOutOfAction } from './poseDesEtats';

/** La règle de nage du cœur de `cat`. LDB 15 l.80-82 ; CRB 032 l.45-49 */
export const regleDeNage = (cat: Catalogue) => entreeDe('regles', 'nage', cat)?.nage;

/** Les terrains d'eau où nul n'a pied, `undefined` sans règle de nage. LDB 09 l.372 ; CRB 032 l.47 */
export const eauxProfondes = memoParIdentite((cat: Catalogue): ReadonlySet<string> | undefined =>
  regleDeNage(cat) && new Set(collectionDuCatalogue('terrains', cat).flatMap((t) => (t.eau && !t.walkable ? [t.id] : []))));

/** `c` tient à flot sans Test : une Augmentation suffit. LDB 09 l.372 ; CRB 032 l.47 */
export function saitNager(c: Combatant, cat: Catalogue): boolean {
  const nage = regleDeNage(cat);
  return !!nage && augmentationsDe(c, nage.skill, cat) > 0;
}

/** Les eaux qu'ouvre la nage à un corps, hors des `sols` qui lui sont ouverts, et ce que coûte d'y entrer ; `undefined` sans
 *  règle, ou sans eau qu'il n'ait déjà. LDB 09 l.372-374 ; CRB 032 l.47 */
export function eauxOuvertes(sols: Iterable<string>, cat: Catalogue): { terrains: ReadonlySet<string>; cout: number } | undefined {
  const nage = regleDeNage(cat), siens = new Set(sols);
  const terrains = new Set([...eauxProfondes(cat) ?? []].filter((id) => !siens.has(id)));
  return nage && terrains.size ? { terrains, cout: nage.coutDuPas } : undefined;
}

/** Les eaux qu'ouvre la nage à `c`, hors des `sols` qui lui sont ouverts (`eauxOuvertes`) : qui sait nager entre dans l'eau, qui y est
 *  en sort. LDB 09 l.372 ; CRB 032 l.47 */
export const eauxOuvertesA = (c: Combatant, sols: Iterable<string>, cat: Catalogue): ReturnType<typeof eauxOuvertes> =>
  (saitNager(c, cat) || c.dansLEau ? eauxOuvertes(sols, cat) : undefined);

/** Sur le terrain `terrain`, `c` nage-t-il ou se noie-t-il de lui-même : une eau profonde qui n'est pas son élément, ni en l'air,
 *  ni en selle, ni à bord ? LDB 09 l.372 ; CRB 032 l.47 */
export const estEauProfonde = (c: Combatant, terrain: string, cat: Catalogue): boolean =>
  !!eauxProfondes(cat)?.has(terrain) && !c.altitude && !c.mountId && !c.station && !isVehicle(c) && !requiredTerrains(c, cat).includes(terrain);

/** `c` se noie : dans l'eau profonde (`Combatant.dansLEau`), il ne sait pas nager ou est hors de combat. LDB 09 l.372 ; LDB 18 l.342-344 ; CRB 032 l.47 */
export const seNoie = (c: Combatant, cat: Catalogue): boolean => !!c.dansLEau && (!saitNager(c, cat) || isOutOfAction(c, cat));

/** Le sujet `sujet` d'un Test de `c`, la nage à la place des Compétences qu'elle remplace dans l'eau. LDB 09 l.374 ; CRB 032 l.47 */
export function sujetDansLEau<T extends SujetDuJet>(c: Combatant, sujet: T, cat: Catalogue): T {
  const nage = c.dansLEau ? regleDeNage(cat) : undefined;
  return nage?.remplace.some((id) => id === sujet.skill?.id) ? { ...sujet, skill: { id: nage.skill.id }, characteristic: undefined } : sujet;
}
