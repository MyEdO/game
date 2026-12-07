/**
 * LA GARDE-ROBE DES ÉLÉMENTS 3D (#2972 v4, D6(b) ; #3116) : les ids de pièce de `garde-robe.json` de l'ensemble qui
 * habille une chose, et les emplacements de la garde-robe, que la validation d'un élément 3D lit.
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { ensembleDe, varianteDePiece } from '../../data/schemas/catalogue/garde-robe';
import type { CorpsId, EmplacementId, HabilleDEnsemble } from '../../data/schemas/defs/garde-robe';
import { garanti } from '../../lib/garanti';

type EntreeDeGardeRobe = EntreeDuDataset<'gardeRobe'>;
type NatureDeGardeRobe = EntreeDeGardeRobe['kind'];
export type LigneDeGardeRobe<K extends NatureDeGardeRobe = NatureDeGardeRobe> = Extract<EntreeDeGardeRobe, { kind: K }>;

/** La ligne `id` de la garde-robe de `cat` si elle est de la nature demandée. */
export function ligneDeGardeRobe<K extends NatureDeGardeRobe>(
  kind: K,
  id: string | null | undefined,
  cat: Catalogue,
): LigneDeGardeRobe<K> | undefined {
  const ligne = entreeDe('gardeRobe', id, cat);
  return ligne?.kind === kind ? (ligne as LigneDeGardeRobe<K>) : undefined;
}

/** Les pièces de l'ensemble qui habille `habille`, aucune si la garde-robe n'en déclare pas. */
export const piecesDEnsemble = (habille: HabilleDEnsemble, cat: Catalogue = catalogueDuProcessus()): LigneDeGardeRobe<'ensemble'>['pieces'] =>
  ensembleDe(habille, cat)?.pieces ?? [];

/** `id` est-il un emplacement de la garde-robe (`kind: emplacement`) ? */
export const estEmplacement = (id: string, cat: Catalogue = catalogueDuProcessus()): id is EmplacementId =>
  ligneDeGardeRobe('emplacement', id, cat) !== undefined;

/** La pièce `id`, ou la pièce dont la variante `id` est une autre apparence (#3446) ; `undefined` pour un id inconnu. */
export const pieceRacine = (id: string, cat: Catalogue = catalogueDuProcessus()): LigneDeGardeRobe<'piece'> | undefined =>
  ligneDeGardeRobe('piece', id, cat) ?? ligneDeGardeRobe('piece', varianteDePiece(id, cat)?.piece.id, cat);

/** La pièce ou la variante `id`, au libellé de la variante et à la catégorie de sa pièce (#3446). */
export const pieceOuVariante = (
  id: string,
  cat: Catalogue = catalogueDuProcessus(),
): Pick<LigneDeGardeRobe<'piece'>, 'label' | 'categorie'> | undefined => {
  const racine = pieceRacine(id, cat);
  return racine && { label: (varianteDePiece(id, cat) ?? racine).label, categorie: racine.categorie };
};

/** L'emplacement de la pièce d'accessoire `id` (ou de la pièce de la variante `id`), `undefined` pour toute autre pièce ou un
 *  id inconnu. */
export function emplacementDePiece(id: string, cat: Catalogue = catalogueDuProcessus()): EmplacementId | undefined {
  const piece = pieceRacine(id, cat);
  return piece?.categorie === 'accessoire' ? piece.emplacement.id : undefined;
}

export type EmblemeResolu = Pick<LigneDeGardeRobe<'embleme'>, 'id'>;

/** Le dessin de l'emblème `embleme` : son document SVG (`svg`), que l'hôte peint. MyEdO/game#6427 */
export const dessinDeLEmbleme = ({ id }: EmblemeResolu, cat: Catalogue = catalogueDuProcessus()): string | undefined =>
  ligneDeGardeRobe('embleme', id, cat)?.svg;

/** Le dessin d'un corps : son document SVG, au repère de la figurine, et le point où se tient sa tête. */
export type DessinDuCorps = Pick<LigneDeGardeRobe<'corps'>, 'svg' | 'pointDeTete'>;

/** Le dessin du corps `corps` de la garde-robe. MyEdO/game#6433 */
export function dessinDuCorps({ id }: { id: CorpsId }, cat: Catalogue = catalogueDuProcessus()): DessinDuCorps {
  const { svg, pointDeTete } = garanti(ligneDeGardeRobe('corps', id, cat), id, 'corps de la garde-robe');
  return { svg, pointDeTete };
}

/** Le dessin d'une tête : son document SVG, au repère de son visage. */
export type DessinDeLaTete = { svg: string };

/** Le dessin de la tête de race `id`, si sa ligne de la garde-robe en porte un. MyEdO/game#6432 */
export function dessinDeLaTete(id: string, cat: Catalogue = catalogueDuProcessus()): DessinDeLaTete | undefined {
  const svg = ligneDeGardeRobe('tete', id, cat)?.svg;
  return svg === undefined ? undefined : { svg };
}

export function emblemeDuPorteur(
  reference: { id: string } | null | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): EmblemeResolu | undefined {
  const embleme = ligneDeGardeRobe('embleme', reference?.id, cat);
  return embleme ? { id: embleme.id } : undefined;
}
