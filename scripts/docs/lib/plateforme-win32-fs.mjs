import fs from 'node:fs'
import path from 'node:path'
import { serverFS } from 'typescript/fs'
import { cheminAbsent, listerDossier } from '../../guards/lib/lister.mjs'
import { porteDeTousLesProjets } from '../../guards/lib/porteDesProjets.mjs'
import { versPosix, versWindows } from './plateforme-win32-hooks.mjs'

const lireOuAbsent = (lire, valeurAbsente) => {
  try { return lire() }
  catch (erreur) {
    if (cheminAbsent(erreur)) return valeurAbsente
    throw erreur
  }
}

// microsoft/typescript-go@2bd066d87f5bafd315be9f40889d0a60b9e58e0b internal/vfs/internal/internal.go decodeBytes
function decoderDisque(octets) {
  if (octets.length >= 2 && ((octets[0] === 0xff && octets[1] === 0xfe) || (octets[0] === 0xfe && octets[1] === 0xff))) {
    const contenu = octets.subarray(2)
    return new TextDecoder(octets[0] === 0xff ? 'utf-16le' : 'utf-16be', { ignoreBOM: true })
      .decode(contenu.subarray(0, contenu.length - contenu.length % 2))
  }
  const debut = octets.length >= 3 && octets[0] === 0xef && octets[1] === 0xbb && octets[2] === 0xbf ? 3 : 0
  return octets.subarray(debut).toString('utf8')
}

const existe = (nature) => (nom) => lireOuAbsent(() => fs.statSync(nom)[nature](), false)

const disqueHote = {
  readFile: (nom) => lireOuAbsent(() => decoderDisque(fs.readFileSync(nom)), undefined),
  fileExists: existe('isFile'),
  directoryExists: existe('isDirectory'),
  // L'énumération de l'`include` du tsconfig descend dans `projets/` : l'hôte lit tous les projets (#5037).
  getAccessibleEntries: (nom) => lireOuAbsent(() => {
    const files = []
    const directories = []
    for (const enfant of listerDossier(nom, { porte: porteDeTousLesProjets })) {
      const stat = lireOuAbsent(() => fs.statSync(path.join(nom, enfant)), null)
      if (stat?.isFile()) files.push(enfant)
      else if (stat?.isDirectory()) directories.push(enfant)
    }
    return { files, directories }
  }, { files: [], directories: [] }),
  realpath: (nom) => lireOuAbsent(() => fs.realpathSync(nom), nom),
  stat: (nom) => lireOuAbsent(() => {
    const { mode, size, mtime } = fs.statSync(nom)
    return { mode, size, mtime }
  }, undefined),
}

/** Les callbacks de fichiers (`FileSystemCallbacks`, `typescript/dist/api/fs.d.ts`) d'une API ouverte sous win32 simulé :
 *  le disque de l'hôte, lu au chemin POSIX ; une écriture est une erreur. */
export function fsSousWin32(disque = disqueHote) {
  const resultat = { writeFile: serverFS.error, removeFile: serverFS.error }
  for (const [nom, lire] of Object.entries(disque)) {
    resultat[nom] = (chemin) => {
      const lue = lire(versPosix(chemin))
      return nom === 'realpath' ? versWindows(lue) : lue
    }
  }
  return resultat
}

export const CONTRATS_DE_DERIVATION = [{ fonction: fsSousWin32, lectures: 'corpus' }]
