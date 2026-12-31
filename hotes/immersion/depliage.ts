/** Un fichier du relevé d'une ville, compressé par `scripts/web/releves-du-bati.mjs`. MyEdO/game#7374 */

/** `reponse` reste à déplier : une visite ensachée (`scripts/web/sac.js`) en rend de déjà dépliées. */
export const estPlie = (reponse: Response): boolean => !reponse.headers.has('X-Deplie');
/** Le contenu déplié de `reponse`. */
export const deplier = (reponse: Response): Response => (estPlie(reponse) ? new Response(reponse.body!.pipeThrough(new DecompressionStream('gzip'))) : reponse);
