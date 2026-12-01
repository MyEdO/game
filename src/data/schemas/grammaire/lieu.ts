/**
 * LA DÉSIGNATION D'UN LIEU (MyEdO/game#5473, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.1) : l'id d'un lieu de la
 * carte (`IdDeLieu`), celui d'un établissement de ce lieu (`IdDEtablissement`), et leur composé `RefDeLieu`. Ce module
 * MINTE les deux marques au parse : l'id d'un `MapPlace` et celui d'un `PlaceService` (`defs-scenes/worldmap.ts`) ;
 * l'autre porte est la sortie d'une référence de la portée des lieux (`ref(LIEUX_DE_LA_CARTE)`, `grammaire/ref.ts`).
 */
import { z } from 'zod';
import '../../../lib/zodEnFrancais';
import type { IdDeLieu, IdDEtablissement } from '../../../lib/idDeLieu';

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
