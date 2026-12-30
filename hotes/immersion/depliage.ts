/** Un fichier du relevé d'une ville, compressé par `scripts/web/releves-du-bati.mjs`. MyEdO/game#7374 */

/** Le contenu déplié de `reponse` ; une visite ensachée (`scripts/web/sac.js`) le rend déjà tel. */
export const deplier = (reponse: Response): Response => (reponse.headers.has('X-Deplie') ? reponse : new Response(reponse.body!.pipeThrough(new DecompressionStream('gzip'))));
