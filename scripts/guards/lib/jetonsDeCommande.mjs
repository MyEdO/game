/** Une ligne de commande en jetons : heredocs, here-strings, motifs, substitutions. */

// ── Parsing STRUCTUREL de la ligne de commande (#591 défaut 3) ───────────────────────────────────
// La commande se TOKENISE (quotes simples/doubles + here-strings PowerShell `@'…'@`/`@"…"@`), se
// découpe en segments aux enchaînements top-level (`&&`, `;`, `||`, `|`), puis chaque segment rend
// l'exécutable de tête et sa sous-commande (`git [-C <path>|-c <k=v>|...] <sous-commande>`).
// Ouverture d'un HEREDOC (`<<EOF`, `<<-'EOF'`, `<<"EOF"`) : ce qui suit, à partir de la LIGNE
// suivante et jusqu'à la ligne qui répète le mot, est une DONNÉE écrite par la commande, pas des
// commandes, y compris sous un shell qui la lit sur son stdin (`bash <<'EOF'`). #1729 sonde 6.
// Le mot de fin ne peut pas être quoté ici : les quotes de l'ouverture n'appartiennent pas au mot.
const HEREDOC_OUVERTURE_RE = /^<<(-?)\s*(['"]?)([A-Za-z_][\w.-]*)\2/

/** La ligne de fin est le mot SEUL, sans indentation — sauf après `<<-`, où le shell ne retire que
 *  les TABULATIONS de tête. Tolérer une indentation quelconque ferait terminer un corps sur une
 *  ligne de PROSE qui cite le mot, et la suite du texte redeviendrait des commandes. PUR. */
const ferme = (ligne, { mot, tabs }) => (tabs ? ligne.replace(/^\t+/, '') : ligne).replace(/\r$/, '') === mot

/** Index de la fin du CORPS des heredocs ouverts (`{ mot, tabs, jeton }`), `pos` étant le début de la
 *  première ligne de corps. Un mot jamais refermé consomme le reste de la commande, comme le shell.
 *  Le corps LITTÉRAL d'un heredoc va au `corps` de son jeton : mot QUOTÉ (`<<'EOF'`, sans expansion), ou
 *  mot nu dont le corps n'a ni `$`, ni `` ` ``, ni `\` (rien à développer) ; le corps d'un mot nu à développer
 *  va à son `corpsADevelopper` ; après `<<-`, sans les tabulations de tête de ses lignes (`man bash`, Here
 *  Documents). */
function finDesCorpsHeredoc(command, pos, ouverts) {
  let i = pos
  const poser = (ouvert, corps) => {
    ouvert.jeton[!ouvert.litteral && /[$`\\]/.test(corps) ? 'corpsADevelopper' : 'corps'] = ouvert.tabs ? corps.replace(/^\t+/gm, '') : corps
  }
  for (const ouvert of ouverts) {
    const debut = i
    for (;;) {
      if (i >= command.length) {
        poser(ouvert, command.slice(debut))
        return command.length
      }
      const finLigne = command.indexOf('\n', i)
      const ligne = command.slice(i, finLigne === -1 ? command.length : finLigne)
      const debutLigne = i
      i = finLigne === -1 ? command.length : finLigne + 1
      if (ferme(ligne, ouvert)) {
        poser(ouvert, command.slice(debut, debutLigne))
        break
      }
    }
  }
  return i
}

/** Jetons de la commande : `{ text, op, quote }`. `op` nomme un enchaînement (`&&`, `||`, `;`,
 *  `|`) ; `quote` est la PROVENANCE du mot — `'simple'` s'il est ENTIÈREMENT sous quote simple
 *  (`'…'`, `$'…'`, here-string `@'…'@`), `'double'` s'il l'est sous quote double (`"…"`,
 *  `@"…"@`), absente sinon (mot nu, ou mêlant nu et quoté, ou deux sortes de quote). */
export function tokenizeCommand(command, { powershell = false } = {}) {
  const tokens = []
  let i = 0
  const n = command.length
  // Mots de fin des heredocs ouverts sur la ligne EN COURS : leurs corps commencent au prochain
  // saut de ligne, dans l'ordre d'ouverture.
  let heredocs = []
  // Parenthèses ouvertes, la dernière au bout : `(` en TÊTE de commande (début de segment, après `!`, `{`, `(`, un
  // mot réservé ou `time`) ouvre un SOUS-SHELL, que ferme le `)` hors quote correspondant, opérateur ; une `(` DANS
  // un mot (`f()`, `foreach($x`, `.Contains(a b)`, `arr=(a b)`) ouvre une parenthèse de MOT, dont la `)` reste
  // dans le mot qui la porte, même s'il en suit d'autres. `$(` ouvre une SUBSTITUTION, qui reste dans le mot jusqu'à
  // sa parenthèse fermante (`substitutions` du jeton).
  const parens = []
  const sousShellOuvert = () => parens.at(-1) === 'sousShell'
  // Les `case` ouverts (`man bash`, Compound Commands, `case word in`), le dernier au bout, en phase `sujet`, `in`,
  // `motif` ou `liste` : un motif n'est pas rendu, `;;`, `;&` et `;;&` ferment une clause en opérateur `;`.
  const cases = []
  while (i < n) {
    while (i < n && /\s/.test(command[i])) {
      // Un SAUT DE LIGNE hors quote termine la commande comme un `;`, y compris la ligne qui suit le
      // corps d'un heredoc. Les sauts de ligne d'un message vivent DANS un token quoté, jamais ici.
      if (command[i] === '\n') {
        i = heredocs.length > 0 ? finDesCorpsHeredoc(command, i + 1, heredocs) : i + 1
        heredocs = []
        tokens.push({ text: ';', op: ';' })
        continue
      }
      i++
    }
    if (i >= n) break
    if (cases.at(-1)?.phase === 'motif') {
      cases.at(-1).phase = 'liste'
      if (!ESAC_RE.test(command.slice(i))) {
        const { fin, motif, substitutions } = lectureDuMotif(command, i)
        if (substitutions.length > 0) tokens.push({ text: motif, raw: motif, substitutions, op: null, motifDeCase: true }, { text: ';', op: ';' })
        i = fin
        continue
      }
    }
    const ouverture = HEREDOC_OUVERTURE_RE.exec(command.slice(i))
    if (ouverture) {
      // Le marqueur reste un token (`OPERATEUR_SHELL_RE` le lit comme une redirection : rien après
      // lui n'est un pathspec) ; son corps, lui, ne sera jamais tokenisé.
      const jeton = { text: `<<${ouverture[3]}`, op: null }
      heredocs.push({ mot: ouverture[3], tabs: ouverture[1] === '-', litteral: ouverture[2] !== '', jeton })
      tokens.push(jeton)
      i += ouverture[0].length
      continue
    }
    const hereString = finDeHereString(command, i)
    if (hereString !== -1) {
      const corps = command.slice(i + 2, hereString - 2)
      const double = command[i + 1] === '"'
      tokens.push({ text: corps, op: null, quote: double ? 'double' : 'simple', substitutions: double ? substitutionsDeHereString(corps) : [] })
      i = hereString
      continue
    }
    const precedent = tokens.at(-1)
    const condition = powershell && command[i] === '(' && precedent !== undefined && !precedent.op && precedent.quote === undefined && ENTETES_A_CONDITION_RE.test(precedent.text)
    if (condition) precedent.teteDeBloc = true
    if (!condition && command[i] === '(' && (!precedent || precedent.op || (precedent.quote === undefined && (AVANT_SOUS_SHELL.has(precedent.text) || precedent.text.endsWith('()'))))) {
      tokens.push({ text: '(', op: null, sousShell: true })
      parens.push('sousShell')
      i += 1
      continue
    }
    if (command[i] === ')' && sousShellOuvert()) {
      tokens.push({ text: ')', op: ')' })
      parens.pop()
      i += 1
      // PowerShell : `(…).Membre`, `(…).Methode(…)`, `(…)[k]` lisent le résultat du regroupement, sans rien exécuter
      // (about_Properties, about_Methods, about_Arrays).
      for (let m; powershell && (m = /^(?:\.\w+|\[[^\]]*\])/.exec(command.slice(i)));) {
        i += m[0].length
        if (m[0].startsWith('.') && command[i] === '(') i = parentheseFermante(command, i) + 1
      }
      continue
    }
    if (command.startsWith('&&', i)) { tokens.push({ text: '&&', op: '&&' }); i += 2; continue }
    if (command.startsWith('||', i)) { tokens.push({ text: '||', op: '||' }); i += 2; continue }
    const finDeClause = cases.at(-1)?.phase === 'liste' ? /^;(?:;&?|&)/.exec(command.slice(i)) : null
    if (finDeClause) {
      tokens.push({ text: finDeClause[0], op: ';' })
      cases.at(-1).phase = 'motif'
      i += finDeClause[0].length
      continue
    }
    if (command[i] === ';') { tokens.push({ text: ';', op: ';' }); i += 1; continue }
    if (command[i] === '|') { tokens.push({ text: '|', op: '|' }); i += 1; continue }
    const redirection = command.startsWith('>(', i) ? null : /^(?:\d*|&)>[>|]?(?:&\d+)?/.exec(command.slice(i))
    if (redirection) { tokens.push({ text: redirection[0], raw: redirection[0], op: null }); i += redirection[0].length; continue }
    // MOT (bareword ± span(s) quoté(s) EMBARQUÉS) : le comportement shell réel colle une quote
    // rencontrée en PLEIN MILIEU d'un token à ce MÊME token (`-m"a b c"` → un seul token `-ma b c`,
    // `--message="a b c"` → `--message=a b c`) — jamais une coupure qui laisserait les mots du
    // message fuir en tokens séparés (les mots d'un message multi-mots devenaient alors autant de
    // pathspecs parasites, #591 suite : le filtrage par pathspec retombait à néant, JUGE silencieux).
    let buf = ''
    const quotes = new Set()
    let nu = false
    const substitutions = []
    /** Retient la substitution `texte` (son ouvreur compris) au bout du mot, `interne` = la commande qu'elle exécute. */
    const substitue = (texte, interne, expression = false) => {
      substitutions.push({ debut: buf.length, fin: buf.length + texte.length, interne, expression })
      buf += texte
    }
    let j = i
    while (j < n) {
      const c = command[j]
      // CONTINUATION DE LIGNE (`\` POSIX, backtick PowerShell suivi du saut de ligne) : la commande
      // se POURSUIT — les deux caractères disparaissent, et le saut n'est pas la fin d'une commande.
      if ((c === '`' || (!powershell && c === '\\')) && command[j + 1] === '\n') { j += 2; continue }
      // Opérateur échappé hors quote (`find … -exec rm {} \;`) : le caractère reste dans le mot (XCU 2.2.1) ;
      // sous PowerShell, `\` est littéral (about_Special_Characters).
      if (!powershell && c === '\\' && j + 1 < n && ';|&<>()'.includes(command[j + 1])) { buf += command[j + 1]; nu = true; j += 2; continue }
      // Substitution de commande `$(…)`, sous-expression `@(…)`, substitution de processus `<(…)`, `>(…)`.
      if ('$@<>'.includes(c) && command[j + 1] === '(') {
        const fermante = parentheseFermante(command, j + 1)
        substitue(command.slice(j, fermante + 1), command.slice(j + 2, fermante), c === '@')
        nu = true
        j = fermante + 1
        continue
      }
      if (/\s/.test(c) || c === ';' || c === '|' || c === '>' || (c === '&' && (command[j + 1] === '&' || command[j + 1] === '>'))) break
      // ANSI-C quoting `$'…'` (bash) : span QUOTÉ au même titre que `'…'`. Sans lui le `$` restait
      // collé au mot suivant (`bash -c $'gh issue create …'` rendait un token `$gh`) et l'exécutable
      // de tête devenait méconnaissable. Un `\x` y rend son caractère littéral : la reconnaissance
      // porte sur des noms d'exécutable, jamais sur des octets de contrôle.
      if (c === '$' && command[j + 1] === "'") {
        quotes.add('simple')
        j += 2
        while (j < n && command[j] !== "'") {
          if (command[j] === '\\' && j + 1 < n) { buf += command[j + 1]; j += 2; continue }
          buf += command[j]; j++
        }
        j++ // saute la quote fermante (si absente — quote non refermée — j a déjà atteint n)
        continue
      }
      const hereString = finDeHereString(command, j)
      if (hereString !== -1) {
        const corps = command.slice(j + 2, hereString - 2)
        quotes.add(command[j + 1] === "'" ? 'simple' : 'double')
        if (command[j + 1] === '"') substitutions.push(...substitutionsDeHereString(corps, buf.length))
        buf += corps
        j = hereString
        continue
      }
      if (c === '"' || c === "'") {
        const quote = c
        quotes.add(quote === "'" ? 'simple' : 'double')
        j++
        // Sous quote double, `$(` s'ouvre et se ferme au solde de ses parenthèses, sans quitter la quote.
        let ouverte = -1
        let ouverteBuf = 0
        let solde = 0
        while (j < n && command[j] !== quote) {
          // Échappement réel `\"`, `\\`, `` \` `` et `\$` seulement (XCU 2.2.3) — un backslash de chemin
          // Windows (`C:\Program…`) n'est PAS un échappement shell et reste LITTÉRAL (sinon les chemins
          // perdent leurs séparateurs, cassant la reconnaissance de `git.exe` au bout d'un chemin absolu, #591 suite).
          if (!powershell && quote === '"' && command[j] === '\\' && j + 1 < n && '"\\`$'.includes(command[j + 1])) {
            buf += command[j + 1]; j += 2; continue
          }
          if (quote === '"' && ouverte === -1 && command.startsWith('$(', j)) { ouverte = j; ouverteBuf = buf.length; solde = 0 }
          if (ouverte !== -1 && command[j] === '(') solde += 1
          else if (ouverte !== -1 && command[j] === ')' && --solde === 0) {
            buf = buf.slice(0, ouverteBuf)
            substitue(command.slice(ouverte, j + 1), command.slice(ouverte + 2, j))
            ouverte = -1
            j++
            continue
          }
          const fermant = quote === '"' && ouverte === -1 && command[j] === '`' ? command.indexOf('`', j + 1) : -1
          const finDeQuote = fermant === -1 ? -1 : command.indexOf('"', j + 1)
          if (fermant !== -1 && (finDeQuote === -1 || fermant < finDeQuote)) {
            substitue(command.slice(j, fermant + 1), command.slice(j + 1, fermant))
            j = fermant + 1
            continue
          }
          buf += command[j]; j++
        }
        if (ouverte !== -1) {
          buf = buf.slice(0, ouverteBuf)
          substitue(command.slice(ouverte, j), command.slice(ouverte + 2, j))
        }
        j++ // saute la quote fermante (si absente — quote non refermée — j a déjà atteint n)
        continue
      }
      if (c === ')' && sousShellOuvert()) break
      // PowerShell : une `(` qui OUVRE un argument est un regroupement, dont le pipeline s'exécute avant la commande, comme
      // `$(…)` (about_Operators, Grouping operator) ; sauf celle de `foreach (<v> in <expr>)` (about_Foreach).
      if (powershell && c === '(' && buf === '' && quotes.size === 0 && !/^foreach$/i.test(tokens.at(-1)?.text ?? '')) {
        const fermante = parentheseFermante(command, j)
        substitue(command.slice(j, fermante + 1), command.slice(j + 1, fermante), true)
        nu = true
        j = fermante + 1
        continue
      }
      if (c === '(') parens.push('mot')
      else if (c === ')' && parens.length > 0) parens.pop()
      const fermant = c === '`' ? command.indexOf('`', j + 1) : -1
      if (fermant !== -1) {
        substitue(command.slice(j, fermant + 1), command.slice(j + 1, fermant))
        nu = true
        j = fermant + 1
        continue
      }
      buf += c
      nu = true
      j++
    }
    // Un mot fait UNIQUEMENT de continuations n'est pas un token vide : il n'existe pas. Un vrai
    // argument vide (`''`) en reste un — c'est la quote qui le prouve.
    if (buf !== '' || quotes.size > 0) {
      tokens.push({ text: buf, raw: command.slice(i, j), substitutions, op: null, quote: !nu && quotes.size === 1 ? [...quotes][0] : undefined })
      const haut = cases.at(-1)
      if (powershell && quotes.size === 0 && /^do$/i.test(buf)) tokens.at(-1).teteDeBloc = true
      const reserve = !powershell && quotes.size === 0 && substitutions.length === 0
      const enTete = !precedent || Boolean(precedent.op) || (precedent.quote === undefined && (AVANT_SOUS_SHELL.has(precedent.text) || OUVERTURE_DE_FONCTION_RE.test(precedent.text)))
      if (haut?.phase === 'sujet') haut.phase = 'in'
      else if (haut?.phase === 'in' && reserve && buf === 'in') {
        haut.phase = 'motif'
        tokens.push({ text: ';', op: ';' })
      } else if (haut?.phase === 'in') cases.pop()
      else if (reserve && enTete && buf === 'case') cases.push({ phase: 'sujet' })
      else if (haut?.phase === 'liste' && reserve && enTete && buf === 'esac') cases.pop()
    }
    i = j
  }
  return tokens
}

/** Mots PowerShell dont la `( … )` qui suit est une condition, lue comme un regroupement qui s'exécute (about_If,
 *  about_While, about_For, about_Switch) ; `foreach` a sa grammaire (about_Foreach). */
const ENTETES_A_CONDITION_RE = /^(?:if|elseif|while|for|switch)$/i
/** `nom(){` : une définition de fonction dont le `{` ouvre le corps, collés en un mot. */
const OUVERTURE_DE_FONCTION_RE = /^[A-Za-z_][\w.:-]*\(\)\{$/
/** `esac` en tête de `texte`, mot entier. */
const ESAC_RE = /^esac(?=[\s;&|<>)]|$)/
/** Le motif de clause de `case` qui commence en `texte[k]` (`[(]motif[|motif]…)`, `man bash`, Compound Commands) :
 *  `{ fin, motif, substitutions }`, `fin` = l'index qui suit sa `)`, `motif` son texte, `substitutions` ses `$( … )` et
 *  ses substitutions par accents graves (hors quote simple), que le shell développe (forme de `tokenizeCommand`). Quotes, échappements et parenthèses de
 *  motif étendu sautés. */
function lectureDuMotif(texte, k) {
  const debut = texte[k] === '(' ? k + 1 : k
  const substitutions = []
  const substitue = (ouvreur, fermant) => substitutions.push({ debut: ouvreur - debut, fin: fermant + 1 - debut, interne: texte.slice(ouvreur + (texte[ouvreur] === '`' ? 1 : 2), fermant), expression: false })
  let profondeur = 0
  let double = false
  for (let i = debut; i < texte.length; i++) {
    const c = texte[i]
    if (c === '\\') i += 1
    else if (c === '"') double = !double
    else if (c === "'" && !double) {
      const fin = texte.indexOf("'", i + 1)
      if (fin === -1) break
      i = fin
    } else if (c === '$' && texte[i + 1] === '(') {
      const fin = parentheseFermante(texte, i + 1)
      substitue(i, fin)
      i = fin
    } else if (c === '`') {
      const fin = texte.indexOf('`', i + 1)
      if (fin === -1) break
      substitue(i, fin)
      i = fin
    } else if (double) continue
    else if (c === '(') profondeur += 1
    else if (c === ')' && profondeur-- === 0) return { fin: i + 1, motif: texte.slice(debut, i), substitutions }
  }
  return { fin: texte.length, motif: texte.slice(debut), substitutions }
}

/** Index qui suit la here-string ouverte en `texte[k]` (`@'`/`@"` en fin de ligne, fermée par la marque
 *  qui ouvre sa ligne, about_Quoting_Rules), ou `-1` si `texte[k]` n'en ouvre pas une refermée. */
function finDeHereString(texte, k) {
  const quote = texte[k + 1]
  if (texte[k] !== '@' || (quote !== "'" && quote !== '"') || !/^\r?\n/.test(texte.slice(k + 2, k + 4))) return -1
  const fin = texte.indexOf(`\n${quote}@`, k + 2)
  return fin === -1 ? -1 : fin + 3
}

/** Les substitutions `$(…)` du corps d'une here-string `@"…"@` (about_Quoting_Rules), `decalage` = la position
 *  du corps dans le mot ; un `$(` précédé du backtick d'échappement n'en ouvre pas. */
function substitutionsDeHereString(corps, decalage = 0) {
  const substitutions = []
  for (let k = corps.indexOf('$('); k !== -1; k = corps.indexOf('$(', k + 1)) {
    if (corps[k - 1] === '`') continue
    const fermante = parentheseFermante(corps, k + 1)
    substitutions.push({ debut: decalage + k, fin: decalage + Math.min(fermante + 1, corps.length), interne: corps.slice(k + 2, fermante), expression: false })
    k = fermante
  }
  return substitutions
}

/** Index de la parenthèse qui ferme celle de `texte[k]`, hors quotes, ou `texte.length` si elle reste
 *  ouverte. Seule lecture de la fin d'une substitution nue. */
function parentheseFermante(texte, k) {
  let solde = 0
  for (let i = k; i < texte.length; i++) {
    const c = texte[i]
    if (c === "'" || c === '"') {
      const fin = texte.indexOf(c, i + 1)
      if (fin === -1) return texte.length
      i = fin
    } else if (c === '(') solde += 1
    else if (c === ')' && --solde === 0) return i
  }
  return texte.length
}

/** Segments exécutables — leurs JETONS (`tokenizeCommand`, provenance quotée comprise) — AVEC
 *  l'opérateur qui les enchaîne (`&&`/`;`/`||`/`|`, `)` de fin de sous-shell, `null` pour le dernier). Source unique du
 *  découpage : `pipelinesProfonds` en dérive, le tube n'étant un
 *  séparateur QUE pour qui a besoin de le distinguer. `flux` = les jetons d'une commande, opérateurs compris
 *  (`tokenizeCommand`, ou le corps d'un bloc). */
export function segmentsAvecOperateur(flux) {
  const segments = []
  let current = []
  for (const tok of flux) {
    if (tok.op) {
      segments.push({ jetons: current, op: tok.op })
      current = []
    } else {
      current.push(tok)
    }
  }
  segments.push({ jetons: current, op: null })
  return segments
}

/** Tokens de tête sans exécutable propre : call-operator PowerShell, accolades de bloc `& { … }`,
 *  parenthèse ouvrante de sous-shell `( … )`, et les mots réservés POSIX qui précèdent une commande
 *  (`!`, `if`, `then`, `elif`, `else`, `while`, `until`, `do` ; XCU 2.4). */
export const TOKENS_TETE_NUS = new Set(['&', '{', '}', '(', '!', 'if', 'then', 'elif', 'else', 'while', 'until', 'do'])
/** Jetons après lesquels `(` ouvre un sous-shell : ceux de `TOKENS_TETE_NUS` et le mot réservé `time`. */
export const AVANT_SOUS_SHELL = new Set([...TOKENS_TETE_NUS, 'time'])
