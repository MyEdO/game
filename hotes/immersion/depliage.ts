/** Un fichier du relevé d'une ville, compressé par `scripts/web/releves-du-bati.mjs`. MyEdO/game#7374 */

/** Le contenu déplié de `reponse`. */
export const deplier = ({ body }: Response): Response => new Response(body!.pipeThrough(new DecompressionStream('gzip')));
