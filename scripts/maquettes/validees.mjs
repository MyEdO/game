/** Les maquettes validées par Clément (#6286) : par état rendu (`<écran>-<état>`, le PNG de `rendre.mjs`), la `date` de la
 *  version validée, l'`empreinte` SHA-256 de son rendu 16:9 sous le navigateur épinglé et l'`accord`, le lien de sa décision
 *  datée. Seule une validation de Clément l'écrit ; la passe des maquettes refuse tout état qui s'en écarte. */
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

export const MAQUETTES_VALIDEES = fileURLToPath(new URL('../../hotes/godot/cibles/validees.json', import.meta.url))
/** L'empreinte SHA-256 d'un PNG. PURE. */
export const empreinte = (png) => createHash('sha256').update(png).digest('hex')
/** Les états de `validees` dont le rendu manque (`empreinteDe` rend `undefined`) ou diffère de l'empreinte validée. PURE. */
export const ecartsAuxValidees = (validees, empreinteDe) =>
  Object.keys(validees).filter((nom) => empreinteDe(nom) !== validees[nom].empreinte)
