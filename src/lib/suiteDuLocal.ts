/** Ce qui suit `maison` dans l'id `local` d'un de ses locaux, tel que l'écrit `logementsDe` : rien si elle n'en a qu'un, `|logement-N` sinon ; `undefined` s'il est d'une autre maison. MyEdO/game#8170 */
export const suiteDuLocal = (local: string, maison: string): string | undefined =>
  local === maison ? '' : local.startsWith(`${maison}|`) ? local.slice(maison.length) : undefined;
