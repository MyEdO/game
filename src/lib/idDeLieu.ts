declare const marqueDuLieu: unique symbol;
declare const marqueDeLEtablissement: unique symbol;

/** L'id d'un lieu de la carte du monde (`MapPlace.id`), mintée au parse de la carte (`idDeLieuSchema`,
 *  `src/data/schemas/grammaire/lieu.ts`) et par la sortie d'une référence de la portée des lieux (`ref(LIEUX_DE_LA_CARTE)`).
 *  MyEdO/game#5473 */
export type IdDeLieu = string & { readonly [marqueDuLieu]: true };

/** L'id d'un établissement d'un lieu (`PlaceService.id`), unique dans son lieu, minté au parse du lieu
 *  (`idDEtablissementSchema`, `src/data/schemas/grammaire/lieu.ts`). MyEdO/game#5473 */
export type IdDEtablissement = string & { readonly [marqueDeLEtablissement]: true };
