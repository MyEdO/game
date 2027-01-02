/** Les programmes qui en portent un autre : shells, PowerShell, env, npx, lanceur local. */
import { Buffer } from 'node:buffer'
import { separerInvocation } from './invocation.mjs'

// ── Enrobeurs : voir DERRIÈRE les sous-shells et les préfixes de tête ───────────────────────────
// Une commande réelle voyage souvent enveloppée : soit passée en ARGUMENT-CHAÎNE à un interpréteur
// (`sh -c "…"`, `powershell -Command "…"`, `eval "…"`), soit précédée d'un PRÉFIXE qui ne fait que
// l'exécuter (`env FOO=1 …`, `timeout 30 …`, `xargs -I{} …`). `segmentsProfonds` rend la liste PLATE
// des segments RÉELLEMENT exécutés, et c'est là que toutes les gardes de commande itèrent. La
// reconnaissance reste STRUCTURELLE de bout en bout : l'argument-chaîne est RE-TOKENISÉ par
// `tokenizeCommand`, jamais grepé (invariant du parseur ci-dessus, #591 défaut 3).
//
// `npm run <x>` est VU : son corps vit dans `package.json`, un fichier LISIBLE que le socle lit — le script est
// re-tokenisé et récursé, si bien qu'un `npm run <x>` porteur d'un `gh issue create` est vu comme
// la création qu'il exécute.
//
// HORS PORTÉE : tout ce que ne reconnaît pas le paragraphe LECTURE DE LA COMMANDE de l'en-tête.

/** Nom d'exécutable d'un token : basename, sans extension d'`EXTENSIONS_EXECUTABLES`, en minuscules. */
export function basenameExecutable(token) {
  const texte = typeof token === 'string' ? token : String(token ?? '')
  const connu = NOMS_EXECUTABLES.get(texte)
  if (connu !== undefined) return connu
  const base = texte.slice(Math.max(texte.lastIndexOf('/'), texte.lastIndexOf('\\')) + 1).toLowerCase()
  const nom = base.length >= 4 && base[base.length - 4] === '.' && EXTENSIONS_EXECUTABLES.has(base.slice(-3)) ? base.slice(0, -4) : base
  if (NOMS_EXECUTABLES.size >= 4096) NOMS_EXECUTABLES.clear()
  NOMS_EXECUTABLES.set(texte, nom)
  return nom
}
const EXTENSIONS_EXECUTABLES = new Set(['exe', 'cmd', 'bat'])
const NOMS_EXECUTABLES = new Map() // mémo-pur : jeton → son nom d'exécutable

/** `true` si `c` est un tiret de PowerShell : `-`, U+2013, U+2014 ou U+2015 (`IsDash`, `CharTraits.cs:255-261`,
 *  PowerShell v7.5.5). Le lieur de cmdlet (`valeurParametre`) et l'analyseur de l'hôte (`cleDeParametreHote`)
 *  le partagent. */
function estTiretPowerShell(c) {
  return c === '-' || c === '\u2013' || c === '\u2014' || c === '\u2015'
}

/** Valeur d'un paramètre nommé d'une CMDLET (`''` si absent), selon le LIEUR DE CMDLET : le paramètre
 *  s'ouvre par un tiret (`estTiretPowerShell`) et se nomme par son nom EXACT ou par un PRÉFIXE NON AMBIGU,
 *  insensible à la casse — `-Command` s'écrit aussi bien `-com`, `-Comm`… : tout préfixe qu'aucun AUTRE
 *  paramètre de la commande ne partage, le nom exact lié en priorité (`-Query` à côté de `QueryDialect`).
 *  `noms` = tous ses paramètres. L'HÔTE `pwsh`/`powershell` suit une autre grammaire (`lireHotePowerShell`). */
export function valeurParametre(args, nom, noms = [nom]) {
  const cible = nom.toLowerCase()
  const autres = noms.map((n) => n.toLowerCase()).filter((n) => n !== cible)
  const i = args.findIndex((a) => {
    if (!estTiretPowerShell(a[0])) return false
    const p = a.slice(1).toLowerCase()
    return p !== '' && cible.startsWith(p) && (p === cible || !autres.some((n) => n.startsWith(p)))
  })
  return i !== -1 ? (args[i + 1] ?? '') : ''
}

// `-o` (isolé ou en fin de groupe court : `-euo pipefail`) et `--rcfile`/`--init-file` prennent le
// token SUIVANT pour valeur : sans ce saut, `pipefail` passait pour la commande à exécuter.
const FAMILLE_SH = {
  porteurs: ['-c', '-lc'],
  estFlag: (t) => t.startsWith('-'),
  aValeur: (t) => /^-[a-zA-Z]*o$/.test(t) || t === '--rcfile' || t === '--init-file',
}
// `suite` = ce que l'hôte lit APRÈS l'argument porteur : `reste` = toute la ligne, jointe par des
// espaces (`cmd /c`, `powershell -Command`, `eval`) ; `jetons` = les arguments restants passés tels
// quels à la commande découpée (`env -S`), ajoutés comme JETONS, provenance comprise ; absente = rien
// (`sh -c 'cmd' arg0` : ses positionnels).
// `//c` et `//k` : graphie Git Bash (MSYS) de `/c` et `/k`, l'argument à double barre que MSYS rend à
// une seule (#2173). Hors Git Bash, `cmd //c x` n'exécute rien : la lecture sur-approxime, et aucun
// consommateur d'`argumentChaine` n'accorde de droit sur ce qu'elle déplie.
const FAMILLE_CMD = {
  porteurs: ['/c', '/k', '//c', '//k'],
  porteurInsensible: true,
  estFlag: (t) => t.startsWith('/'),
  aValeur: () => false,
  suite: 'reste',
}

// ── Analyseur de l'HÔTE PowerShell (#2292) ───────────────────────────────────────────────────────
// `pwsh` et `powershell` ne lient pas leurs paramètres comme une cmdlet : ils les essaient dans l'ORDRE de
// leur table, et le PREMIER couple `[nom, préfixe minimal]` qui correspond l'emporte (`MatchSwitch`,
// `CLPP.cs:793-802` ; ordre de `ParseHelper`, `CLPP.cs:897-1257`). `CLPP.cs` =
// `Microsoft.PowerShell.ConsoleHost/host/msh/CommandLineParameterParser.cs` du dépôt PowerShell, v7.5.5. La table de
// `powershell` 5.1.26100.9444, sans source publique, est MESURÉE (`scripts/ops/sondes/hote-powershell.mjs`).
// `lecture` : `commande` = la valeur et tout le reste de la ligne (`-CommandWithArgs` compris : ses `$args`
// sont joints, car la commande peut les exécuter) ; `encodee` = la valeur, base64 d'UTF-16LE ; `valeur` = la
// valeur est sautée ; `drapeau` = rien n'est sauté ; `fichier` = un script `.ps1` (ou stdin pour `-`), hors
// portée ; `fin` = l'hôte n'exécute rien ; `commandeIncluse` = ce jeton et tout le reste de la ligne.
// `nonReconnu` = la lecture d'un jeton qu'aucune entrée ne reconnaît, positionnel compris.
const HOTE_PWSH = {
  parametres: [
    { alias: [['version', 'v']], lecture: 'fin' }, // CLPP.cs:897
    { alias: [['help', 'h'], ['?', '?']], lecture: 'fin' }, // :908
    { alias: [['login', 'l']], lecture: 'drapeau' }, // :915
    { alias: [['noexit', 'noe']], lecture: 'drapeau' }, // :921
    { alias: [['noprofile', 'nop']], lecture: 'drapeau' }, // :927
    { alias: [['nologo', 'nol']], lecture: 'drapeau' }, // :932
    { alias: [['noninteractive', 'noni']], lecture: 'drapeau' }, // :937
    { alias: [['socketservermode', 'so']], lecture: 'drapeau' }, // :942
    { alias: [['v2socketservermode', 'v2so']], lecture: 'drapeau' }, // :949
    { alias: [['servermode', 's']], lecture: 'drapeau' }, // :956
    { alias: [['namedpipeservermode', 'nam']], lecture: 'drapeau' }, // :962
    { alias: [['sshservermode', 'sshs']], lecture: 'drapeau' }, // :968
    { alias: [['noprofileloadtime', 'noprofileloadtime']], lecture: 'drapeau' }, // :974
    { alias: [['interactive', 'i']], lecture: 'drapeau' }, // :979
    { alias: [['configurationfile', 'configurationfile']], lecture: 'valeur' }, // :984
    { alias: [['configurationname', 'config']], lecture: 'valeur' }, // :997
    { alias: [['custompipename', 'cus']], lecture: 'valeur' }, // :1010
    { alias: [['commandwithargs', 'commandwithargs'], ['cwa', 'cwa']], lecture: 'commande' }, // :1037
    { alias: [['command', 'c']], lecture: 'commande' }, // :1050
    { alias: [['windowstyle', 'w']], lecture: 'valeur' }, // :1059
    { alias: [['file', 'f']], lecture: 'fichier' }, // :1088
    { alias: [['outputformat', 'o'], ['of', 'o']], lecture: 'valeur' }, // :1103
    { alias: [['inputformat', 'inp'], ['if', 'if']], lecture: 'valeur' }, // :1109
    { alias: [['executionpolicy', 'ex'], ['ep', 'ep']], lecture: 'valeur' }, // :1114
    { alias: [['encodedcommand', 'e'], ['ec', 'e']], lecture: 'encodee' }, // :1129
    { alias: [['encodedarguments', 'encodeda'], ['ea', 'ea']], lecture: 'valeur' }, // :1139
    { alias: [['settingsfile', 'settings']], lecture: 'valeur' }, // :1148
    { alias: [['sta', 'sta']], lecture: 'drapeau' }, // :1158
    { alias: [['mta', 'mta']], lecture: 'drapeau' }, // :1178
    { alias: [['workingdirectory', 'wo'], ['wd', 'wd']], lecture: 'valeur' }, // :1198
    { alias: [['removeworkingdirectorytrailingcharacter', 'removeworkingdirectorytrailingcharacter']], lecture: 'drapeau' }, // :1212
    { alias: [['token', 'to']], lecture: 'valeur' }, // :1216
    { alias: [['utctimestamp', 'utc']], lecture: 'valeur' }, // :1230
  ],
  nonReconnu: 'fichier', // :713-720, :1246-1253
}
// `powershell` 5.1 : la table de pwsh, à ses écarts MESURÉS (`hote-powershell.mjs`) près — paramètres absents (lus
// comme non reconnus), préfixes minimaux qui diffèrent, jeton blanc sauté ; ce que la table ne reconnaît pas OUVRE
// la commande, lui compris.
const ABSENTS_DE_51 = new Set([
  'version', 'login', 'sshservermode', 'noprofileloadtime', 'interactive', 'configurationfile', 'custompipename',
  'commandwithargs', 'settingsfile', 'removeworkingdirectorytrailingcharacter',
])
const MINIMUMS_51 = { inputformat: 'i', sta: 'st' }
const HOTE_POWERSHELL_51 = {
  parametres: [
    { alias: [['', '']], lecture: 'drapeau' },
    ...HOTE_PWSH.parametres
      .filter(({ alias: [[nom]] }) => !ABSENTS_DE_51.has(nom))
      .map(({ alias: [[nom, min], ...autres], lecture }) => ({ alias: [[nom, MINIMUMS_51[nom] ?? min], ...autres], lecture })),
  ],
  nonReconnu: 'commandeIncluse',
}
/** Grammaire de l'hôte PowerShell, par exécutable. */
export const GRAMMAIRES_HOTE_POWERSHELL = { pwsh: HOTE_PWSH, powershell: HOTE_POWERSHELL_51 }
const FAMILLE_PWSH = { hote: HOTE_PWSH, suite: 'reste' }
const FAMILLE_POWERSHELL_51 = { hote: HOTE_POWERSHELL_51, suite: 'reste' }

/** Blancs de .NET, ceux que retire `String.Trim()` : `Char.IsWhiteSpace` (documentation .NET, « Remarques ») =
 *  U+0009-000D, U+0020, U+0085, U+00A0, U+1680, U+2000-200A, U+2028, U+2029, U+202F, U+205F, U+3000. Le `trim()` de JS
 *  n'est pas cet ensemble : il garde U+0085 et retire U+FEFF. */
const BLANCS_DOTNET = '[\t-\r \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]'
const BLANCS_DOTNET_AUX_BORDS = new RegExp(`^${BLANCS_DOTNET}+|${BLANCS_DOTNET}+$`, 'g')

/** Nom de paramètre que l'hôte lit dans ce jeton, en minuscules (`GetSwitchKey`, `CLPP.cs:705-734`) : le jeton
 *  privé des blancs de .NET à ses bords (`Trim()`, `BLANCS_DOTNET`), ouvert par un tiret (`estTiretPowerShell`) ou
 *  `/`, le second tiret retiré s'il est IDENTIQUE au premier ; `//` est la graphie Git Bash de `/`, comme le `//c`
 *  de `FAMILLE_CMD` (#2173). `''` pour un jeton blanc, `null` pour un positionnel. */
function cleDeParametreHote(jeton) {
  const t = jeton.replace(BLANCS_DOTNET_AUX_BORDS, '').replace(/^\/\//, '/')
  if (t === '') return ''
  if (!estTiretPowerShell(t[0]) && t[0] !== '/') return null
  return (estTiretPowerShell(t[0]) && t[1] === t[0] ? t.slice(2) : t.slice(1)).toLowerCase()
}

/** Lecture de l'hôte qui tranche `jeton` : celle de la PREMIÈRE entrée dont un couple
 *  `[nom, min]` correspond (`MatchSwitch` : au moins `min.length` caractères, préfixe de `nom`), sinon
 *  `nonReconnu`. */
function lectureDuJetonHote(jeton, { parametres, nonReconnu }) {
  const cle = cleDeParametreHote(jeton)
  if (cle === null) return nonReconnu
  const entree = parametres.find(({ alias }) => alias.some(([nom, min]) => cle.length >= min.length && nom.startsWith(cle)))
  return entree?.lecture ?? nonReconnu
}

/** Texte qu'exécute l'hôte PowerShell `famille.hote` sur `args`, lus de gauche à droite comme `ParseHelper`
 *  (`CLPP.cs:877-1257`) — forme de `lecturePorteur` —, `null` quand il n'exécute aucun texte de la ligne. */
function lireHotePowerShell(famille, args) {
  for (let i = 0; i < args.length; i++) {
    const lecture = lectureDuJetonHote(args[i], famille.hote)
    if (lecture === 'valeur') i += 1
    else if (lecture === 'commande') return portee(famille, args[i + 1] ?? null, args, i + 2)
    else if (lecture === 'commandeIncluse') return portee(famille, args[i], args, i + 1)
    else if (lecture === 'encodee') {
      const decodee = decodeCommandeEncodee(args[i + 1])
      return decodee === null ? null : { commande: decodee, suite: null, memeShell: false }
    } else if (lecture !== 'drapeau') return null
  }
  return null
}
const FAMILLE_EVAL = { premierNonFlag: true, suite: 'reste', memeShell: true }
const FAMILLE_INVOKE_EXPRESSION = { premierNonFlag: true, memeShell: true }
// `npx` est à la fois un enrobeur de TÊTE (`npx gh issue create`) et, avec `-c`/`--call`, un
// interpréteur à argument-chaîne : `epluchageTete` interroge la table A à chaque cran, la forme
// `-c` part donc en récursion au lieu d'être AVALÉE comme la valeur d'un flag (contournement mesuré).
const FAMILLE_NPX = {
  porteurs: ['-c', '--call'],
  estFlag: (t) => t.startsWith('-'),
  aValeur: (t) => t === '-p' || t === '--package',
}

// `env -S <chaîne>` / `--split-string=<chaîne>` (coreutils) : la chaîne est découpée en commande.
// Lettres courtes à la getopt (`env --help`) : `-S` groupé (`-iS '…'`) ou collé (`-S'…'`) ; `-u`
// et `-C` prennent eux aussi une valeur.
const FAMILLE_ENV = {
  porteurs: ['--split-string'],
  groupeCourt: { porteur: 'S', aValeur: 'uC' },
  estFlag: (t) => t.startsWith('-'),
  aValeur: (t) => t === '--unset' || t === '--chdir',
  suite: 'jetons',
}

/** Lecture getopt d'un groupe de lettres courtes (`-iS…`) : `porteur` = la chaîne portée (résidu
 *  du jeton, sinon `suivant`), `null` si le groupe ne porte pas la lettre ; `valeurSuivante` = la
 *  lettre porteuse ou à valeur prend le jeton suivant. */
function groupeCourt(t, suivant, { porteur, aValeur }) {
  for (let l = 1; l < t.length; l++) {
    if (t[l] === porteur) {
      const residu = t.slice(l + 1)
      return residu ? { porteur: residu, valeurSuivante: false } : { porteur: suivant ?? null, valeurSuivante: true }
    }
    if (aValeur.includes(t[l])) return { porteur: null, valeurSuivante: l === t.length - 1 }
  }
  return { porteur: null, valeurSuivante: false }
}

/** Lecture portée : `chaine`, et ce que l'hôte lit après elle (`suite` de la famille) à partir de
 *  `args[debut]` — joint au texte pour `reste`, index de segment des jetons ajoutés pour `jetons`.
 *  `memeShell` : la famille exécute la chaîne dans le shell de l'hôte (`eval`, `Invoke-Expression`), pas dans un
 *  processus neuf. `null` sans chaîne. */
function portee(famille, chaine, args, debut) {
  if (chaine === null) return null
  const memeShell = famille.memeShell === true
  if (famille.suite === 'reste') return { commande: [chaine, ...args.slice(debut)].join(' '), suite: null, memeShell }
  return { commande: chaine, suite: famille.suite === 'jetons' ? debut + 1 : null, memeShell }
}

/** Commande portée par un `-EncodedCommand` PowerShell : base64 d'UTF-16LE (contrat de l'hôte).
 *  `null` si absente ou indécodable — un hook ne lève jamais. */
function decodeCommandeEncodee(valeur) {
  if (!valeur) return null
  try { return Buffer.from(valeur, 'base64').toString('utf16le') || null } catch { return null }
}

/** Enrobeurs à ARGUMENT-CHAÎNE : l'exécutable reçoit la commande réelle comme UNE chaîne. Ajouter un
 *  interpréteur = une ligne de plus ici, jamais un chemin de reconnaissance parallèle. */
export const ENROBEURS_ARGUMENT = new Map([
  ['sh', FAMILLE_SH], ['bash', FAMILLE_SH], ['dash', FAMILLE_SH], ['zsh', FAMILLE_SH],
  ['powershell', FAMILLE_POWERSHELL_51], ['pwsh', FAMILLE_PWSH],
  ['cmd', FAMILLE_CMD],
  ['eval', FAMILLE_EVAL], ['invoke-expression', FAMILLE_INVOKE_EXPRESSION],
  ['npx', FAMILLE_NPX],
  ['env', FAMILLE_ENV],
])

/** Texte que ce segment porte (à ré-analyser), ou `null` : l'argument-chaîne, séparé du flag porteur
 *  ou collé par `=` (`--split-string=…`), suivi du reste de la ligne pour une famille `reste`. Les
 *  arguments qui suivent la chaîne d'une famille `jetons` (`env -S`) n'y sont pas : ce sont des
 *  jetons, que `pipelinesDeJetons` lui ajoute (`lecturePorteur`). Lecture PARTAGÉE avec
 *  `commande-piege-guard` (`cmd /c mklink`). */
export function argumentChaine(segment) {
  return lecturePorteur(segment)?.commande ?? null
}

/** Lecture d'un segment porteur : `{ commande, suite }`, `commande` = le texte d'`argumentChaine`,
 *  `suite` = index, dans le segment, du premier jeton qui suit la chaîne d'une famille `jetons`
 *  (sinon `null`) ; `null` si le segment ne porte rien. Le flag porteur est cherché PARMI LES FLAGS
 *  DE TÊTE, jamais à une position fixe : `bash -euo pipefail -c "…"`, `sh -ex -c "…"`,
 *  `powershell -NoProfile -Command "…"` sont des formes courantes. */
export function lecturePorteur(segment, jetons) {
  const famille = ENROBEURS_ARGUMENT.get(basenameExecutable(segment[0]))
  if (!famille) return null
  const args = segment.slice(1)
  if (famille.premierNonFlag) {
    let k = 0
    while (k < args.length && args[k].startsWith('-') && args[k] !== '--') k += 1
    if (args[k] === '--') k += 1
    return portee(famille, args[k] ?? null, args, k + 1)
  }
  if (famille.hote) return lireHotePowerShell(famille, args)
  const memeFlag = famille.porteurInsensible
    ? (a, b) => a.toLowerCase() === b.toLowerCase()
    : (a, b) => a === b
  for (let k = 0; k < args.length && famille.estFlag(args[k]); k++) {
    if (famille.groupeCourt && /^-[^-]/.test(args[k])) {
      const groupe = groupeCourt(args[k], args[k + 1], famille.groupeCourt)
      if (groupe.porteur !== null) return portee(famille, groupe.porteur, args, k + (groupe.valeurSuivante ? 2 : 1))
      if (groupe.valeurSuivante) k += 1
      continue
    }
    if (famille.porteurs.some((f) => memeFlag(f, args[k]))) {
      const fideles = famille === FAMILLE_CMD && jetons ? args.map((a, i) => i >= k + 2 ? jetons[i + 1].raw ?? a : a) : args
      return portee(famille, args[k + 1] ?? null, fideles, k + 2)
    }
    const colle = famille.porteurs.find((f) => args[k].startsWith(`${f}=`))
    if (colle) return portee(famille, args[k].slice(colle.length + 1), args, k + 1)
    if (famille.aValeur(args[k])) k += 1
  }
  return null
}

/** Enrobeurs de TÊTE : préfixes qui ne font qu'exécuter la suite de la ligne. `flags` = les flags à
 *  VALEUR SÉPARÉE de cet enrobeur (les autres flags sont sautés seuls ; sans clef `flags`, aucun flag
 *  n'est sauté — `command -v git` n'exécute rien) ; `affectations` = `VAR=val` admis parmi eux ;
 *  `positionnels` = arguments propres avant la commande (la durée de `timeout`) ;
 *  `citeSous` = les flags sous lesquels il n'exécute rien et reste la tête (`command -v`). */
export const ENROBEURS_TETE = new Map([
  ['env', { flags: ['-u', '--unset'], affectations: true }],
  ['nohup', {}],
  ['exec', { flags: ['-a'] }],
  ['command', { citeSous: ['-v', '-V'] }],
  ['builtin', {}],
  ['winpty', {}],
  ['time', {}],
  ['npx', { flags: ['-p', '--package', '--prefix'] }],
  ['sudo', { flags: ['-u', '--user', '-g', '--group', '-p', '--prompt'] }],
  ['setsid', { flags: [] }],
  ['timeout', { flags: ['-k', '--kill-after', '-s', '--signal'], positionnels: 1 }],
  ['xargs', { flags: ['-I', '-i', '-n', '-P', '-d', '-E', '-e', '-s', '-a', '-L'] }],
  ['stdbuf', { flags: ['-i', '-o', '-e', '--input', '--output', '--error'] }],
  ['nice', { flags: ['-n', '--adjustment'] }],
  ['corepack', {}],
])

/** Le lanceur d'un outil de cet arbre, `node scripts/lancer-local.mjs <paquet> [--cwd <dossier>] -- <cmd>` (`separerInvocation`) :
 *  il ne fait qu'exécuter `<cmd>`, comme un enrobeur de tête. */
const LANCEUR_LOCAL = /(?:^|[\\/])scripts[\\/]lancer-local\.mjs$/
/** L'index de la commande que lance le lanceur local en `segment[i]`, `null` s'il n'en est pas un. */
export function apresLanceurLocal(segment, i) {
  if (basenameExecutable(segment[i]) !== 'node' || !LANCEUR_LOCAL.test(segment[i + 1] ?? '')) return null
  const suite = segment.slice(i + 2)
  return separerInvocation(suite, { options: ['--cwd'] }) === null ? null : i + 3 + suite.indexOf('--')
}
/** `true` si l'`enTete` qu'épluche `pipelinesDeJetons` devant les `jetons` qu'il lance passe par le lanceur local
 *  (`apresLanceurLocal`). PURE.
 *  @param {{ text: string, quote?: string }[]} enTete @param {{ text: string }[]} jetons @returns {boolean} */
export function passeParLeLanceurLocal(enTete, jetons) {
  const textes = [...enTete, ...jetons].map((j) => j.text)
  return enTete.some((j, i) => jetonNu(j) && apresLanceurLocal(textes, i) !== null)
}

/** Un jeton NU : ni quoté, ni mêlé de quotes. */
export const jetonNu = (j) => j.quote === undefined
