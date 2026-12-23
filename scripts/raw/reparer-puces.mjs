// RÉPARATION des PUCES d'un livre extrait (#7590) : l'ornement qui ouvre un item, rendu par le CODE de son glyphe,
// quitte la ligne. Le jeton et l'item se lisent par la garde (`check-source-puces.mjs#jetonDeLigne`).
//  — item marqué (`- 0 Texte`) : le jeton part, le marqueur reste ;
//  — item sans marqueur (`0 Texte`) : le marqueur `- ` se pose en tête de ligne, devant l'ancre de page s'il y en a une ;
//  — titre dont le jeton reste HORS de l'emphase (`#### 0 **Titre**`) : le jeton part ; `### 0 CI` est un prix, il reste.
// ATTESTATION : le livre porte au moins un SITE du jeton (deux items de suite, `sitesDuChapitre`). Alors, et alors
// seulement, ses items isolés se réparent aussi. Un jeton autre que `0` se nomme (`--jeton Y`), une fois jugé à la page.
// NON VU, à trancher à la page : la puce INTERNE à une ligne, et l'item isolé d'un livre sans site.
// Aucune ligne n'est ajoutée ni retirée : aucun numéro de ligne ne bouge.
//
// Usage : node scripts/raw/reparer-puces.mjs <clé du livre> [--jeton <c>] [--apply]
// Sans `--apply`, rend chaque ligne qu'il changerait. Idempotent : rejoué sur un livre réparé, il n'écrit rien.
import { writeFileSync } from 'node:fs'
import { livreExtraitDe } from './_lib.mjs'
import { cheminDe, lireDossier } from './check-source-format.mjs'
import { jetonDeLigne, sitesDuChapitre } from './check-source-puces.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

const LIGNE = /^([ \t]*)(#{1,6} |- )?((?:<span [^>]*><\/span>)*)(- )?(.*)$/

/** La ligne sans son jeton de puce, ou `null` si `jeton` n'y ouvre pas un item. PURE. */
export function sansPuce(ligne, jeton) {
  const [, retrait, bloc = '', ancres, marque = '', reste] = LIGNE.exec(ligne)
  if (jetonDeLigne(reste)?.jeton !== jeton) return null
  const contenu = reste.slice(jeton.length + 1)
  if (bloc.startsWith('#') && !/^[*_]/.test(contenu)) return null
  return `${retrait}${bloc || marque ? bloc : '- '}${ancres}${marque}${contenu}`
}

/** Les textes ont-ils un SITE de ce jeton ? PURE. @param {string[]} textes */
export const estAtteste = (textes, jeton) =>
  textes.some((t) => sitesDuChapitre(t, '').some((s) => s.ref.startsWith(`« ${jeton} » ::`)))

/** Le texte réparé d'un fichier et ses lignes changées. PURE.
 *  @returns {{ texte: string, changees: { ligne: number, avant: string, apres: string }[] }} */
export function reparer(texte, jeton) {
  const changees = []
  const lignes = texte.split('\n').map((avant, i) => {
    const apres = sansPuce(avant, jeton)
    if (apres === null) return avant
    changees.push({ ligne: i + 1, avant, apres })
    return apres
  })
  return { texte: lignes.join('\n'), changees }
}

function main() {
  const args = process.argv.slice(2)
  const iJeton = args.indexOf('--jeton')
  const jeton = iJeton < 0 ? '0' : args[iJeton + 1]
  const id = args.find((a, i) => !a.startsWith('--') && (iJeton < 0 || i !== iJeton + 1))
  if (!id || [...(jeton ?? '')].length !== 1) {
    console.error('usage : node scripts/raw/reparer-puces.mjs <clé du livre> [--jeton <c>] [--apply]')
    process.exitCode = 2
    return
  }
  const livre = livreExtraitDe(id)
  if (!livre) { console.error(`reparer-puces : « ${id} » n'est pas un livre extrait`); process.exitCode = 2; return }
  const dir = cheminDe(livre.dir)
  const fichiers = lireDossier(dir)
  if (!estAtteste(fichiers.map((f) => f.texte), jeton)) {
    console.log(`« ${jeton} » n'ouvre jamais deux items de suite dans ce livre : rien à réparer`)
    return
  }
  const apply = args.includes('--apply')
  let lignes = 0
  let touches = 0
  for (const { nom, texte } of fichiers) {
    const r = reparer(texte, jeton)
    if (!r.changees.length) continue
    lignes += r.changees.length
    touches += 1
    if (apply) writeFileSync(`${dir}/${nom}`, r.texte)
    else for (const c of r.changees) console.log(`${nom}:${c.ligne} : ${c.avant.slice(0, 90)}`)
  }
  console.log(`${touches} fichier(s), ${lignes} ligne(s) ${apply ? 'réparée(s)' : 'à réparer — --apply pour écrire'}`)
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
