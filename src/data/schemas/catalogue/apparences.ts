/**
 * ADMISSION d'une apparence par un objet sous un catalogue (#2948, #5070) : les candidats d'un objet résolu, la liste
 * qu'il admet, celles qu'une référence d'auteur choisit, et le refus commun.
 */
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from './catalogue';
import type { TrappingResolver } from '../trappings.types';
import type { CouleurNommee } from '../materials.types';

/** La couleur du nuancier que l'id désigne sous `cat`. */
export const couleurDe = (id: string, cat: Catalogue): CouleurNommee | undefined =>
  collectionDuCatalogue('materials', cat).find((m): m is CouleurNommee => m.domain === 'couleur' && m.id === id);

/** Candidats de l’objet résolu, hors silhouette imposée et attaque naturelle. */
export function candidatsDApparenceDObjet(trappingId: string | undefined, id: string | undefined, resoudre: TrappingResolver, cat: Catalogue): string[] {
  const objet = trappingId ? resoudre(trappingId) : undefined;
  const apparence = entreeDe('apparences', id, cat);
  const racine = apparence?.forme?.id ?? apparence?.id;
  if (apparence && racine && (racine === objet?.shape?.id || objet?.formChoices?.includes(racine)))
    return apparence.id === racine ? [racine] : [apparence.id, racine];
  return objet?.shape ? [objet.shape.id] : [];
}

/** Liste canonique admise, calculée par la résolution des candidats. */
export function apparencesAdmissiblesDObjet({ trappingId }: { trappingId?: string }, resoudre: TrappingResolver, cat: Catalogue): EntreeDuDataset<'apparences'>[] {
  return collectionDuCatalogue('apparences', cat).filter((a) => candidatsDApparenceDObjet(trappingId, a.id, resoudre, cat)[0] === a.id);
}

/** Apparences admissibles d’un objet autres que sa forme par défaut (`shape`) : celles qu’une référence d’auteur pose. */
export function apparencesChoisissablesDObjet(trappingId: string | undefined, resoudre: TrappingResolver, cat: Catalogue): EntreeDuDataset<'apparences'>[] {
  const forme = trappingId ? resoudre(trappingId)?.shape?.id : undefined;
  return apparencesAdmissiblesDObjet({ trappingId }, resoudre, cat).filter((a) => a.id !== forme);
}

/** Objets des armes `armes` dont l’apparence se choisit (`apparencesChoisissablesDObjet`), chacun une fois. */
export function objetsAApparenceChoisie(armes: readonly { trappingId?: string }[], resoudre: TrappingResolver, cat: Catalogue): string[] {
  return [...new Set(armes.flatMap((w) => (w.trappingId ? [w.trappingId] : [])))].filter((id) => apparencesChoisissablesDObjet(id, resoudre, cat).length);
}

/** Référence d’auteur d’une apparence choisie pour un objet : absente pour la forme par défaut de
 *  l’objet (`shape`) comme pour une apparence qu’il n’admet pas. */
export function referenceDApparenceDObjet(trappingId: string | undefined, id: string | undefined, resoudre: TrappingResolver, cat: Catalogue): { id: string } | undefined {
  return id !== undefined && apparencesChoisissablesDObjet(trappingId, resoudre, cat).some((a) => a.id === id) ? { id } : undefined;
}

/** Refus commun aux références d’auteur, avec les deux identités. */
export function messageDApparenceDObjet(trappingId: string | undefined, id: string, resoudre: TrappingResolver, cat: Catalogue): string | undefined {
  if (apparencesAdmissiblesDObjet({ trappingId }, resoudre, cat).some((a) => a.id === id)) return;
  return `L’objet « ${trappingId ?? 'custom sans trappingId'} » n’admet pas l’apparence « ${id} ».`;
}
