declare const marqueDuHerosDuRoster: unique symbol;

/** L'id d'un héros de roster (#2907) : forgé par l'entropie de la plateforme (`FabriqueDuRoster`,
 *  `src/engine/fabriqueDId.ts`). Le roster traverse parties, sessions et sièges : son id ne vient d'aucun compteur, ni
 *  de la donnée (`idDuPretire`). */
export type IdDeHerosDuRoster = string & { readonly [marqueDuHerosDuRoster]: true };

/** Le préfixe d'un id du genre `genre` : la forme des ids que forgent les fabriques du monde (`idDuGenre`,
 *  `src/engine/fabriqueDId.ts`) et de l'hôte (`idDEntropie`, `src/hote/entropie.ts`). */
export const prefixeDId = (genre: string): string => `${genre}-`;

/** Le genre d'id d'un héros, forgé par la partie (`idDuGenre`) ou par l'entropie du roster (`idDEntropie`). */
export const GENRE_DU_HEROS = 'hero';

/** Le préfixe de l'id d'un pré-tiré (`idDuPretire`). */
export const PREFIXE_DU_PRETIRE = prefixeDId('pretire');

/** L'id STABLE du héros du prétiré `id`. */
export const idDuPretire = (id: string): string => `${PREFIXE_DU_PRETIRE}${id}`;

/** Les préfixes d'un id de héros, qu'aucun personnage de scène ne prend (`projetSchema`). #5350 */
export const PREFIXES_D_ID_DE_HEROS = [prefixeDId(GENRE_DU_HEROS), PREFIXE_DU_PRETIRE] as const;
