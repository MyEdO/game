/**
 * LA DÉSIGNATION D'UN LIEU (MyEdO/game#5473, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.1) : l'id d'un lieu de la
 * carte (`IdDeLieu`), celui d'un établissement de ce lieu (`IdDEtablissement`), et leur composé `RefDeLieu`. Ce module
 * MINTE les deux marques au parse : l'id d'un `MapPlace` et celui d'un `PlaceService` (`defs-scenes/worldmap.ts`) ;
 * l'autre porte est la sortie d'une référence de la portée des lieux (`ref(LIEUX_DE_LA_CARTE)`, `grammaire/ref.ts`).
 */
import { z } from 'zod';
import '../../../lib/zodEnFrancais';
import type { IdDeLieu, IdDEtablissement } from '../../../lib/idDeLieu';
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

/** Ce qui désigne un lieu de la carte, ou l'un de ses établissements. */
export type RefDeLieu = { lieu: IdDeLieu; etablissement?: IdDEtablissement };

/** Le lieu vide d'une référence neuve, que refuse la portée qui la juge : l'auteur y désigne un lieu de la carte. */
export const LIEU_NEUF = idDeLieuSchema.parse('');

/** L'id d'un établissement désigné hors de son lieu, que le contrôle de `refDeLieuSchema` juge contre les établissements
 *  du lieu désigné. */
// eslint-disable-next-line murs/marques -- #5473 : la désignation d'un établissement hors de son lieu, jugée sous la portée des lieux (`controlerSousPortee`).
const etablissementDesigneSchema = z.string() as z.ZodType<string, string> as z.ZodType<IdDEtablissement, string>;

/** Ce qu'un Effet ou une Condition de campagne écrit pour désigner un lieu de la carte du projet, ou l'un de ses
 *  établissements ; un établissement absent du lieu désigné est refusé. */
export const refDeLieuSchema = controlerSousPortee(nommerChamps(z.strictObject({
  lieu: ref(LIEUX_DU_PROJET),
  etablissement: ref(etablissementDesigneSchema).optional(),
}), { lieu: { label: 'lieu', texte: { regime: 'technique' } }, etablissement: { label: 'établissement', texte: { regime: 'technique' } } }), LIEUX_DU_PROJET, (valeur, entree) => {
  const v = valeur as { lieu?: { id?: string }; etablissement?: { id?: string } };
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
