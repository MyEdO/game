/**
 * LA CROISSANCE D'UN LIEU (MyEdO/game#5480, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.3) : la Taille et la Richesse
 * que l'auteur écrit sur un lieu de la carte, la croissance qui vaut pour lui (`croissances.json`), ses établissements
 * bâtis et son ravitaillement, que lisent les Conditions `etablissements`, `croissance` et `ravitaillement` et la valeur
 * en jeu (`tailleDuLieu`, `richesseDuLieu`, `src/noyau/worldMap.ts`). PURES. Lustria 86 l.5, l.30, l.64, l.98
 */
import { collectionDuCatalogue, entreeDe, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';

/** Un établissement d'un lieu, tel qu'une lecture de croissance le compte : sa sorte et son niveau atteint. */
export interface EtablissementCompte { readonly kind: { readonly id: string }; readonly niveau?: number }

/** Ce qu'une lecture de croissance lit d'un lieu de la carte : sa valeur écrite (son port, sinon sa Taille et sa
 *  Richesse), la croissance qu'il déclare et ses établissements. */
export interface LieuQuiCroit {
  readonly id: IdDeLieu;
  readonly port?: { readonly taille: number; readonly richesse: number };
  readonly taille?: number;
  readonly richesse?: number;
  readonly croissance?: { readonly id: Id<'croissance'> };
  readonly services?: readonly EtablissementCompte[];
}

/** Une croissance du catalogue. */
export type Croissance = EntreeDuDataset<'croissances'>;

/** La Taille que l'auteur écrit sur le lieu `place`, MSRC 13 l.44-50 : celle de son port résolu, sinon la sienne ;
 *  `undefined` hors agglomération. SEULE lecture de la valeur écrite. */
export const tailleEcrite = (place: Pick<LieuQuiCroit, 'port' | 'taille'>): number | undefined => place.port?.taille ?? place.taille;

/** La Richesse que l'auteur écrit sur le lieu `place`, MSRC 13 l.52-60 : celle de son port résolu, sinon la sienne. SEULE
 *  lecture de la valeur écrite. */
export const richesseEcrite = (place: Pick<LieuQuiCroit, 'port' | 'richesse'>): number | undefined => place.port?.richesse ?? place.richesse;

/** Le lieu `place` est-il une agglomération : il porte une Taille écrite (`tailleEcrite`). */
export const estUneAgglomeration = (place: Pick<LieuQuiCroit, 'port' | 'taille'>): boolean => tailleEcrite(place) !== undefined;

/** La croissance du lieu `place` sous `cat` : celle qu'il déclare, sinon, pour une agglomération, la première du catalogue
 *  dont la règle `partoutSous` est active ; `undefined` : aucune. Lustria 86 l.5 */
export function croissanceDuLieu(place: Pick<LieuQuiCroit, 'port' | 'taille' | 'croissance'>, cat: Catalogue): Croissance | undefined {
  if (place.croissance) return entreeDe('croissances', place.croissance.id, cat);
  if (!estUneAgglomeration(place)) return undefined;
  return collectionDuCatalogue('croissances', cat).find((c) => c.partoutSous !== undefined && regleActive(c.partoutSous.id, cat) === true);
}

/** Le nombre d'établissements bâtis du lieu `place` dont la sorte est l'une de `sortes`, doublons compris : de niveau 1 au
 *  moins quand leur sorte déclare des `niveaux`, tous sinon. Lustria 86 l.64, l.98 */
export function etablissementsBatis(place: Pick<LieuQuiCroit, 'services'>, sortes: readonly string[], cat: Catalogue): number {
  return (place.services ?? []).filter((s) => sortes.includes(s.kind.id)
    && (entreeDe('lieuxServices', s.kind.id, cat)?.niveaux === undefined || (s.niveau ?? 0) >= 1)).length;
}

/** Le ravitaillement du lieu `place` : la somme, sur ses établissements bâtis, de l'apport que fixe le plus haut niveau
 *  atteint qui en déclare un (`apporte.ravitaillement`). Lustria 86 l.30 */
export function ravitaillementDuLieu(place: Pick<LieuQuiCroit, 'services'>, cat: Catalogue): number {
  return (place.services ?? []).reduce((somme, s) => {
    const niveaux = entreeDe('lieuxServices', s.kind.id, cat)?.niveaux ?? [];
    return somme + niveaux.slice(0, s.niveau ?? 0).reduce((apport, n) => n.apporte?.ravitaillement ?? apport, 0);
  }, 0);
}
