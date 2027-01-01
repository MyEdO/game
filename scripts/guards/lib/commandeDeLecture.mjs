/** Une commande qui ne fait que lire. */
import { LECTEURS } from './appelsRunners.mjs'
import { basenameExecutable } from './enrobeursDeCommande.mjs'
import { segmentsLus } from './commandeShell.mjs'
import { gitSubcommand } from './commandeGit.mjs'

const SOUS_COMMANDES_GIT_DE_LECTURE = new Set(['grep', 'log', 'show', 'diff', 'blame'])

/** Options de `uniq` qui prennent la valeur suivante (`uniq --help`). */
const OPTIONS_A_VALEUR_D_UNIQ = new Set(['-f', '-s', '-w', '--skip-fields', '--skip-chars', '--check-chars'])

const SUBSTITUTION_SED_RE = /(?:^|[;\n{}\d$/])\s*s([^\n\\])(?:\\.|(?!\1)[^\\])*\1(?:\\.|(?!\1)[^\\])*\1([gpiIme0-9]*w\s+\S)/

/** Un segment qui ÉCRIT malgré une tête de lecture, hors redirection (`redirigeVersUnFichier`) : sortie
 *  `-o`/`--output[=]` (`sort -of` compris), `uniq <entrée> <sortie>`, `tail -f`/`-F`/`--follow` (qui
 *  ne rend pas la main), `sed -i`/`--in-place` et commande `w` de sed (`info sed`, « w filename »),
 *  `print >` d'awk (`info gawk`, « Redirecting Output of print and printf »). */
export function ecritMalgreLaTete(segment) {
  const tete = basenameExecutable(segment[0])
  const args = segment.slice(1)
  if (args.some((t) => t === '-o' || /^--output(=|$)/.test(t))) return true
  if (tete === 'sort') return args.some((t) => /^-[a-zA-Z]*o/.test(t))
  if (tete === 'uniq') return args.filter((t, k) => !t.startsWith('-') && !OPTIONS_A_VALEUR_D_UNIQ.has(args[k - 1])).length >= 2
  if (tete === 'tail') return args.some((t) => t === '-f' || t === '-F' || t === '--follow')
  if (tete === 'sed') return args.some((t) => /^-[a-zA-Z]*i/.test(t) || t.startsWith('--in-place') || (!t.startsWith('-') && (SUBSTITUTION_SED_RE.test(t) || /(?:^|[;\n{}/\d$])\s*[wW]\s+\S/.test(t))))
  if (tete === 'awk' || tete === 'gawk') return args.some((t) => /\bprintf?\b[^;}]*>/.test(t))
  return false
}

/** Puits qui n'écrivent rien : `/dev/null`, `$null` (PowerShell), `nul` (cmd). */
const PUITS_RE = /^(?:\/dev\/null|\$null|nul)$/i

/** `true` si la commande redirige vers un fichier hors guillemets — `>`, `>>`, `1>`, `2>`, `&>`,
 *  collée (`x>f`) ou non ; `N>&M` (duplication) et les puits (`PUITS_RE`) exceptés. */
function redirigeVersUnFichier(command) {
  const nu = command.replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, (m) => ' '.repeat(m.length))
  return [...nu.matchAll(/>>?(?!&)\s*([^\s;&|)]*)/g)].some((m) => !PUITS_RE.test(m[1]))
}

/** `true` si chaque segment exécuté de la commande ne fait que LIRE : tête de `LECTEURS`
 *  (`appelsRunners.mjs`) ou sous-commande de `SOUS_COMMANDES_GIT_DE_LECTURE`, sans écriture
 *  (`ecritMalgreLaTete`, `redirigeVersUnFichier`). */
export function commandeDeLecture(command) {
  if (redirigeVersUnFichier(command)) return false
  const segments = segmentsLus(command)
  return segments.length > 0 && segments.every((segment) => {
    const git = gitSubcommand(segment)
    const lit = git ? SOUS_COMMANDES_GIT_DE_LECTURE.has(git.sub) : LECTEURS.test(basenameExecutable(segment[0]))
    return lit && !ecritMalgreLaTete(segment)
  })
}
