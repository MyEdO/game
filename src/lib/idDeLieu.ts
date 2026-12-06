declare const marqueDuLieu: unique symbol;
declare const marqueDeLEtablissement: unique symbol;
declare const marqueDeLaRegion: unique symbol;

/** L'id d'un lieu de la carte du monde (`MapPlace.id`), mintée au parse de la carte (`idDeLieuSchema`,
 *  `src/data/schemas/grammaire/lieu.ts`) et par la sortie d'une référence de la portée des lieux (`ref(LIEUX_DE_LA_CARTE)`).
 *  MyEdO/game#5473 */
export type IdDeLieu = string & { readonly [marqueDuLieu]: true };

/** L'id d'un établissement d'un lieu (`PlaceService.id`), unique dans son lieu, minté au parse du lieu
 *  (`idDEtablissementSchema`, `src/data/schemas/grammaire/lieu.ts`). MyEdO/game#5473 */
export type IdDEtablissement = string & { readonly [marqueDeLEtablissement]: true };

/** L'id d'une région de la carte du monde (`Region.id`), minté au parse de la carte (`idDeRegionSchema`,
 *  `src/data/schemas/grammaire/lieu.ts`) et par la sortie d'une référence de la portée des régions
 *  (`ref(REGIONS_DE_LA_CARTE)`). MyEdO/game#5490 */
export type IdDeRegion = string & { readonly [marqueDeLaRegion]: true };
