/**
 * Les ids de lieu et d'établissement d'une fixture (MyEdO/game#5473) : parsés par les feuilles qui les déclarent
 * (`idDeLieuSchema`, `idDEtablissementSchema`, `src/data/schemas/grammaire/lieu.ts`), jamais forgés par cast au site. Une
 * carte entière s'écrit par `carteEcrite` (`src/noyau/worldMap.ts`).
 */
import { idDeLieuSchema, idDEtablissementSchema } from '../data/schemas/grammaire/lieu';
import type { IdDeLieu, IdDEtablissement } from '../lib/idDeLieu';

/** L'id de lieu `id` d'une fixture. */
export const lieuDeTest = (id: string): IdDeLieu => idDeLieuSchema.parse(id);

/** L'id d'établissement `id` d'une fixture. */
export const etablissementDeTest = (id: string): IdDEtablissement => idDEtablissementSchema.parse(id);
