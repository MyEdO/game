/**
 * Les ids de lieu, d'établissement et de région d'une fixture (MyEdO/game#5473, MyEdO/game#5490) : parsés par les feuilles qui les déclarent
 * (`idDeLieuSchema`, `idDEtablissementSchema`, `idDeRegionSchema`, `src/data/schemas/grammaire/lieu.ts`), jamais forgés par cast au site. Une
 * carte entière s'écrit par `carteEcrite` (`src/noyau/worldMap.ts`).
 */
import { idDeLieuSchema, idDEtablissementSchema, idDeRegionSchema } from '../data/schemas/grammaire/lieu';
import type { IdDeLieu, IdDEtablissement, IdDeRegion } from '../lib/idDeLieu';

/** L'id de lieu `id` d'une fixture. */
export const lieuDeTest = (id: string): IdDeLieu => idDeLieuSchema.parse(id);

/** L'id d'établissement `id` d'une fixture. */
export const etablissementDeTest = (id: string): IdDEtablissement => idDEtablissementSchema.parse(id);

/** L'id de région `id` d'une fixture. */
export const regionDeTest = (id: string): IdDeRegion => idDeRegionSchema.parse(id);
