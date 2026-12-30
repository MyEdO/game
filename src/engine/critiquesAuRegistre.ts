/** Les Critiques qu'un navire garde au registre (`Combatant.critEntriesSuffered`), par leur clé : la rangée, et ses marques. MDG 13 l.692-764 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { rangeesDeCritiqueDeCoque, type ShipCritEntry } from '../data/schemas/catalogue/shipCriticals';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from './types';
import { garanti } from '../lib/garanti';

/** La marque d'un Critique réparé de fortune, après l'id de sa rangée. MDG 13 l.716, l.737 ; MSRC 07 l.82 */
const DE_FORTUNE = '/voile-improvisee';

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

/** La rangée d'un Critique mémorisé (`Combatant.critEntriesSuffered`), sa localisation, et s'il est réparé de fortune. */
export function entreeDuCritiqueDeNavire(cle: string, cat: Catalogue): { entree: ShipCritEntry; localisation: string; deFortune: boolean } {
  const tenue = defaireLeRafistolage(cle);
  const deFortune = tenue.endsWith(DE_FORTUNE);
  const id = deFortune ? tenue.slice(0, -DE_FORTUNE.length) : tenue;
  const { document, rangee } = garanti(rangeesDeCritiqueDeCoque(cat).find((r) => r.rangee.id === id), id, 'rangée de Critique de coque');
  return { entree: rangee, localisation: document.localisation.id, deFortune };
}

/** La ligne « Réparation » que la rangée d'un Critique écrit en Tests. MDG 13 l.690-764 */
export type ReparationDeCritique = Exclude<NonNullable<ShipCritEntry['reparation']>, string>;
/** Un des Tests au choix d'une réparation. MDG 13 l.760 */
export type EssaiDeReparation = ReparationDeCritique['essais'][number];

/** Les Tests qui réparent le Critique `cle` ; `undefined` : il est à remplacer, réparé de fortune, rafistolé, ou se rend autrement.
 *  MDG 13 l.690-764. PUR. */
export function reparationDuCritique(cle: string, cat: Catalogue): ReparationDeCritique | undefined {
  if (estRafistole(cle)) return undefined;
  const { entree: { reparation }, deFortune } = entreeDuCritiqueDeNavire(cle, cat);
  return deFortune || reparation === undefined || typeof reparation === 'string' ? undefined : reparation;
}

/** La ligne `ligne` se joue-t-elle au combat : ni en cale sèche, ni en `minutes` de travail. MDG 13 l.690 ; EDOC 07 l.353. PUR. */
export const seRepareAuCombat = ({ lieu, minutes }: Pick<ReparationDeCritique, 'lieu' | 'minutes'>): boolean => lieu !== 'caleSeche' && minutes === undefined;

/** Les Critiques du véhicule `coque` que leur ligne répare au combat, chacun une fois. MDG 13 l.690. PUR. */
export const critiquesReparables = (coque: Pick<Combatant, 'bodyShape' | 'critEntriesSuffered'>, cat: Catalogue): string[] =>
  (coque.bodyShape !== 'vehicule' ? [] : [...new Set(coque.critEntriesSuffered)].filter((cle) => { const ligne = reparationDuCritique(cle, cat); return ligne !== undefined && seRepareAuCombat(ligne); }));

/** Ce que le Critique `cle` a emporté se remplace-t-il au lieu de se réparer ? MDG 13 l.762-764. PUR. */
export const aRemplacer = (cle: string, cat: Catalogue): boolean => entreeDuCritiqueDeNavire(cle, cat).entree.reparation === 'remplacer';

/** Les heures que demande la réparation du Critique `cle` : le chiffre de sa rangée. MDG 13 l.690. PUR. */
export const heuresDeReparation = (cle: string, cat: Catalogue): number => garanti(entreeDuCritiqueDeNavire(cle, cat).entree.min, cle, 'heures de la réparation');

/** Les passifs des Critiques `cles` : ceux de leur rangée, ou, réparée de fortune, ceux de la réparation, une seule fois par rangée.
 *  MDG 13 l.708-754 ; MSRC 07 l.82. PUR. */
export function passifsDesCritiques(cles: readonly string[] | undefined, cat: Catalogue): { op: OpPassive; entree: ShipCritEntry; deFortune: boolean }[] {
  const fortunes = new Set((cles ?? []).flatMap((cle) => { const { entree, deFortune } = entreeDuCritiqueDeNavire(cle, cat); return deFortune ? [entree.id] : []; }));
  const jouees = new Set<string>();
  return critiquesEnVigueur(cles).flatMap((cle): { op: OpPassive; entree: ShipCritEntry; deFortune: boolean }[] => {
    const { entree, entree: { reparation } } = entreeDuCritiqueDeNavire(cle, cat);
    if (!fortunes.has(entree.id)) return (entree.passive ?? []).map((op) => ({ op, entree, deFortune: false }));
    if (jouees.has(entree.id) || typeof reparation !== 'object') return [];
    jouees.add(entree.id);
    return (reparation.fortune ?? []).map((op) => ({ op, entree, deFortune: true }));
  });
}

/** Les Traits et Améliorations dont les Critiques `cles` privent leur navire. MDG 13 l.711, l.724, l.762, l.764. PUR. */
export const traitsPrives = (cles: readonly string[] | undefined, cat: Catalogue): ReadonlySet<string> =>
  new Set(critiquesEnVigueur(cles).flatMap((cle) => entreeDuCritiqueDeNavire(cle, cat).entree.prive ?? []));

/** Le Critique `cle` réparé de fortune. MDG 13 l.716, l.737 ; MSRC 07 l.82 */
export const reparerDeFortune = (cle: string): string => (cle.endsWith(DE_FORTUNE) ? cle : `${cle}${DE_FORTUNE}`);

/** Un Critique de la rangée `rangee` est-il réparé de fortune parmi `cles` ? MDG 13 l.716. PUR. */
export const tientDeFortune = (cles: readonly string[] | undefined, rangee: string): boolean => (cles ?? []).includes(reparerDeFortune(rangee));

/** Les Critiques `cles` après la réparation de `cle` : levé, ou réparé de fortune avec tous ceux de sa rangée. MDG 13 l.690-764. PUR. */
export function apresLaReparation(cles: readonly string[], cle: string, cat: Catalogue): string[] {
  if (reparationDuCritique(cle, cat)?.fortune) return cles.map((c) => (c === cle ? reparerDeFortune(c) : c));
  const rang = cles.indexOf(cle);
  return cles.filter((_, i) => i !== rang);
}
