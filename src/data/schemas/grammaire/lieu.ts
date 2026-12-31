/**
 * LA DÉSIGNATION D'UN LIEU (MyEdO/game#5473, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.1) : l'id d'un lieu de la
 * carte (`IdDeLieu`), celui d'un établissement de ce lieu (`IdDEtablissement`), et leur composé `RefDeLieu`. Ce module
 * MINTE les deux marques au parse : l'id d'un `MapPlace` et celui d'un `PlaceService` (`defs-scenes/worldmap.ts`) ;
 * l'autre porte est la sortie d'une référence de la portée des lieux (`ref(LIEUX_DE_LA_CARTE)`, `grammaire/ref.ts`).
 */
import { z } from 'zod';
import '../../../lib/zodEnFrancais';
import type { IdDeLieu, IdDEtablissement, IdDeRegion } from '../../../lib/idDeLieu';
import { nommerChamps } from './meta';
import { ref } from './ref';
import { controlerSousPortee } from './collection-cle';
import { LIEUX_DU_PROJET } from './route';

/** L'id d'un lieu, à sa déclaration (`mapPlaceSchema.id`). */
// eslint-disable-next-line murs/marques -- #5473 : l'unique cast de la marque de lieu — le parse de la carte forge l'id du lieu qu'il déclare.
export const idDeLieuSchema = z.string() as z.ZodType<string, string> as z.ZodType<IdDeLieu, string>;

/** L'id d'un établissement, à sa déclaration (`placeServiceSchema.id`). */
// eslint-disable-next-line murs/marques -- #5473 : l'unique cast de la marque d'établissement — le parse du lieu forge l'id de l'établissement qu'il déclare.
export const idDEtablissementSchema = z.string() as z.ZodType<string, string> as z.ZodType<IdDEtablissement, string>;

/** L'id d'une région, à sa déclaration (`regionSchema.id`). */
// eslint-disable-next-line murs/marques -- #5490 : l'unique cast de la marque de région — le parse de la carte forge l'id de la région qu'il déclare.
export const idDeRegionSchema = z.string() as z.ZodType<string, string> as z.ZodType<IdDeRegion, string>;

/** Ce qui désigne un lieu de la carte, ou l'un de ses établissements. */
export type RefDeLieu = { lieu: IdDeLieu; etablissement?: IdDEtablissement };

/** Une `RefDeLieu` sous sa forme d'état, à la frontière de la save. */
export const refDeLieuEtatSchema: z.ZodType<RefDeLieu> = z.strictObject({ lieu: idDeLieuSchema, etablissement: idDEtablissementSchema.optional() });

/** Le lieu vide d'une référence neuve, que refuse la portée qui la juge : l'auteur y désigne un lieu de la carte. */
export const LIEU_NEUF = idDeLieuSchema.parse('');

/** Ce qu'un Effet ou une Condition de campagne écrit pour désigner un lieu de la carte du projet, ou l'un de ses
 *  établissements ; l'établissement, désigné hors de son lieu, est jugé contre les établissements du lieu désigné. */
export const refDeLieuSchema = controlerSousPortee(nommerChamps(z.strictObject({
  lieu: ref(LIEUX_DU_PROJET),
  etablissement: ref(idDEtablissementSchema).optional(),
}), { lieu: { label: 'lieu', texte: { regime: 'technique' } }, etablissement: { label: 'établissement', texte: { regime: 'technique' } } }), LIEUX_DU_PROJET, (valeur, entree) => {
  const v: { lieu?: { id?: string }; etablissement?: { id?: string } } = valeur;
  if (v.etablissement?.id === undefined || v.lieu?.id === undefined) return [];
  const lieu = entree(v.lieu.id) as { services?: readonly { id: string }[] } | undefined;
  if (lieu === undefined || (lieu.services ?? []).some((s) => s.id === v.etablissement!.id)) return [];
  return [{ path: ['etablissement', 'id'], message: `« ${v.etablissement.id} » n’est aucun établissement du lieu « ${v.lieu.id} ».` }];
});
export type RefDeLieuEcrite = z.output<typeof refDeLieuSchema>;

/** La `RefDeLieu` que désigne la référence écrite `r`. */
export const refDeLieuDe = (r: RefDeLieuEcrite): RefDeLieu => ({ lieu: r.lieu.id, ...(r.etablissement ? { etablissement: r.etablissement.id } : {}) });

/** La clé du nœud que désigne `ref` (le lieu, ou l'établissement de ce lieu) : celle d'un registre de l'état keyé par
 *  nœud de la carte (`EtatDeJeu.tenants`). */
export const cleDuNoeud = (ref: RefDeLieu): string => (ref.etablissement === undefined ? ref.lieu : `${ref.lieu}/${ref.etablissement}`);

/** Indice de Taille d'un lieu (`LIBELLES_DE_TAILLE`, `defs-scenes/worldmap.ts`), MSRC 40 l.43-49 : un nœud pour ses trois porteurs, le port
 *  (`portProfileSchema`), le lieu sans port (`mapPlaceSchema`) et le lieu du Codex (`defs/lieux/locations.ts`). Le MDG n'imprime AUCUNE échelle : son Index des ports
 *  emploie celle-ci — mesuré 2026-09-01, 39/39 ports de `naval-ports.json` dans 1..4 ; `MDG 79 l.168`. */
export const tailleDuLieuSchema = z.number().int().min(1).max(4);
