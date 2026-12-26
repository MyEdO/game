/** Les Critiques qu'un navire garde au registre (`Combatant.critEntriesSuffered`), par leur clé : la rangée, et ses marques. MDG 13 l.694-766 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { rangeesDeCritiqueDeCoque, type ShipCritEntry } from '../data/schemas/catalogue/shipCriticals';
import { garanti } from '../lib/garanti';

/** La marque d'un Critique de voilure sous voile improvisée, après l'id de sa rangée. MDG 13 l.718 */
const VOILE_IMPROVISEE = '/voile-improvisee';

/** La marque d'un Critique rafistolé, après sa clé : il reste au registre, sans effet. DPG 28 l.25 */
const RAFISTOLE = '/rafistole';

/** Le Critique `cle` est-il rafistolé ? DPG 28 l.25 */
export const estRafistole = (cle: string): boolean => cle.endsWith(RAFISTOLE);

/** Le Critique `cle` rafistolé. DPG 28 l.25 */
export const rafistoler = (cle: string): string => `${cle}${RAFISTOLE}`;

/** Le Critique `cle` revenu, la marque ôtée. DPG 28 l.25 */
export const defaireLeRafistolage = (cle: string): string => (estRafistole(cle) ? cle.slice(0, -RAFISTOLE.length) : cle);

/** Ceux des Critiques `cles` qui font effet. DPG 28 l.25 */
export const critiquesEnVigueur = (cles: readonly string[] | undefined): string[] => (cles ?? []).filter((cle) => !estRafistole(cle));

/** La rangée d'un Critique mémorisé (`Combatant.critEntriesSuffered`), sa localisation, et la voile improvisée. */
export function entreeDuCritiqueDeNavire(cle: string, cat: Catalogue): { entree: ShipCritEntry; localisation: string; improvisee: boolean } {
  const tenue = defaireLeRafistolage(cle);
  const improvisee = tenue.endsWith(VOILE_IMPROVISEE);
  const id = improvisee ? tenue.slice(0, -VOILE_IMPROVISEE.length) : tenue;
  const { document, rangee } = garanti(rangeesDeCritiqueDeCoque(cat).find((r) => r.rangee.id === id), id, 'rangée de Critique de coque');
  return { entree: rangee, localisation: document.localisation.id, improvisee };
}

/** Les Traits et Améliorations dont les Critiques `cles` privent leur navire. MDG 13 l.713, l.726, l.764, l.766. PUR. */
export const traitsPrives = (cles: readonly string[] | undefined, cat: Catalogue): ReadonlySet<string> =>
  new Set(critiquesEnVigueur(cles).flatMap((cle) => entreeDuCritiqueDeNavire(cle, cat).entree.prive ?? []));

/** MDG 13 l.718 */
export function marquerLaVoileImprovisee(cle: string): string {
  return `${cle}${VOILE_IMPROVISEE}`;
}
