// LIVRES FORGÉS sous tmpdir pour les bancs des gardes du Source (#5573, design B2, option (ii)) : chaque dossier
// est celui que le registre déclare pour un livre réel (`books.json`, `dir`), ses fichiers sont inventés, et le
// banc lit ce corpus par le lecteur du disque sous sa racine jetable (`lecteurDuDisque`, `lieux.mjs`) — un
// paramètre, jamais une passe. Aucune prose du Source n'y est recopiée.
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { lecteurDuDisque } from '../../source/lieux.mjs'

/**
 * Pose `livres` (dossier du registre → nom de fichier → texte) sous une racine jetable : la racine (celle qu'un CLI
 * reçoit), son lecteur, et `effacer` qui la retire. Pour un corpus que tout un fichier de banc partage ; un seul cas prend `avecLivresForges`.
 * @param {Record<string, Record<string, string>>} livres
 * @returns {{ racine: string, lecteur: ReturnType<typeof lecteurDuDisque>, effacer: () => void }}
 */
export function livresForges(livres) {
  const racine = mkdtempSync(join(tmpdir(), 'livres-forges-'))
  const effacer = () => rmSync(racine, { recursive: true, force: true })
  try {
    for (const [dir, fichiers] of Object.entries(livres)) {
      mkdirSync(join(racine, dir), { recursive: true })
      for (const [nom, texte] of Object.entries(fichiers)) writeFileSync(join(racine, dir, nom), texte, 'utf8')
    }
  } catch (e) { effacer(); throw e }
  return { racine, lecteur: lecteurDuDisque(racine), effacer }
}

/**
 * Pose `livres` (`livresForges`), joue `fn` au lecteur de leur racine, puis l'efface.
 * @template T
 * @param {Record<string, Record<string, string>>} livres
 * @param {(lecteur: ReturnType<typeof lecteurDuDisque>) => T} fn
 * @returns {T}
 */
export function avecLivresForges(livres, fn) {
  const { lecteur, effacer } = livresForges(livres)
  try {
    return fn(lecteur)
  } finally {
    effacer()
  }
}
