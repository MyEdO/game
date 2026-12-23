// REGISTRE DES WORKFLOWS DU DÉPÔT (#1779). Module FEUILLE : `node:*` et le lecteur à ordre total —
// c'est lui qu'on importe, jamais lui qui importe une gate (`gatesDeCi.mjs` ne le connaît pas).
//
// La question : « comment un rouge de `main` hors `ci.yml` est-il vu ? ». Chaque workflow est dans UN
// des trois états d'`ETATS`, et chaque état DÉCLARÉ ici est MESURÉ sur le YAML par `mesurerEtat` :
// une déclaration sans mesure ne prouve rien. Un workflow neuf = une entrée ICI, ET son état se
// mesure : sans l'un ou sans l'autre, `verdict` rougit (scripts/gates/workflowsDuDepot.test.mjs).
//
// Le YAML est lu par regex ligne à ligne, comme `gatesDeCi.mjs` lit `ci.yml` : le contrat porte sur
// des lignes. Le dossier se liste par `listerDossier` — le lecteur à ORDRE TOTAL du dépôt
// (scripts/guards/lib/lister.mjs), dont la clôture est gardée par le test « CLÔTURE » de `lister.test.mjs`.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { listerDossier } from '../guards/lib/lister.mjs'

/** Le workflow qui EST la porte de `main` : le ruleset n'exige que SES jobs (scripts/ops/ruleset-main.mjs,
 *  par `contextesRequis`), et `coursesCi` le consulte par défaut. */
export const PORTE = 'ci.yml'

/** Le workflow qui joue la suite sur la tête d'une PR hors brouillon (#5041), sous les noms de check que le
 *  ruleset exige du job `suite` de PORTE : `coursesCi` le consulte avec elle pour juger un commit. */
export const SUITE = 'suite.yml'

/** Le seul signaleur : un workflow se nomme lui-même en appelant CE script, jamais par un
 *  `gh issue create` écrit en ligne dans un YAML. */
export const SIGNALEUR = 'scripts/ops/signaler-rouge.mjs'

/** Ce que chaque état MESURE sur le YAML. Un état sans mesure n'existe pas. */
export const ETATS = Object.freeze({
  porte:
    'le workflow EST la porte (PORTE, ou SUITE sur la tête d’une PR) : le ruleset `main` exige ses jobs, ' +
    'et l’étape `file` du train (scripts/ops/etapesDuTrain.mjs) nomme sa course rouge (`coursesCi`, dont le défaut est PORTE)',
  autosignale:
    `le workflow se nomme lui-même en rougissant : un step qui joue MÊME sur rouge (\`if\` portant ` +
    `\`always()\`, \`!cancelled()\` ou \`failure()\` non nié, jamais sous \`success()\`) EXÉCUTE ` +
    `\`${SIGNALEUR}\`, qui commente ou ouvre l'issue survivante`,
  manuel:
    'le workflow est lancé à la main sur demande explicite et regardé par celui qui le lance : son ' +
    'bloc `on:` ne porte que `workflow_dispatch`',
})

/**
 * L'état de CHAQUE workflow de `.github/workflows/`, avec la raison qui cite le fait.
 * @type {Readonly<Record<string, { etat: keyof ETATS, raison: string }>>}
 */
export const WORKFLOWS = Object.freeze({
  'ci.yml': {
    etat: 'porte',
    raison:
      'le ruleset `main` (scripts/ops/ruleset-main.mjs) fait de ses jobs les checks requis de la file de fusion, ' +
      'joués sur `merge_group` ; l’étape `file` du train lit ses courses par `coursesCi` ' +
      '(scripts/guards/lib/coursesCi.mjs), dont le workflow par défaut EST PORTE',
  },
  'suite.yml': {
    etat: 'porte',
    raison:
      'ses checks portent les noms que le ruleset `main` exige du job `suite` de `ci.yml` : rouges ou absents sur la tête ' +
      'd’une PR, ils l’empêchent d’entrer en file ; `coursesCi` lit ses courses avec celles de PORTE',
  },
  'reprise-file.yml': {
    etat: 'autosignale',
    raison: `le step sous !cancelled() exécute ${SIGNALEUR} avec job.status ; les refus de fusion sont visibles sur la PR et ses tickets par reprendre-file.mjs`,
  },
  'file-ejectee.yml': {
    etat: 'autosignale',
    raison:
      'le step « Se nommer en rougissant » (`if: ${{ !cancelled() }}`) nomme le run, la PR sortie de file et son ' +
      `\`job.status\` par \`${SIGNALEUR}\` : une course de file éjectée qui ne s’annule plus a son canal`,
  },
  'chevauchements.yml': {
    etat: 'autosignale',
    raison:
      'le step « Se nommer en rougissant » (`if: ${{ !cancelled() }}`) nomme le run, la PR relevée et son ' +
      `\`job.status\` par \`${SIGNALEUR}\` : un relevé ou un courrier refusé a son canal`,
  },
  'facteur.yml': {
    etat: 'autosignale',
    raison: `le step sous !cancelled() && (failure() || relais posé) exécute ${SIGNALEUR} avec job.status ; un relais refusé fait sortir facteur.mjs en code non nul, un run sans relais ne rend aucun verdict`,
  },
  'fermetures.yml': {
    etat: 'autosignale',
    raison:
      'le step « Se nommer en rougissant » (`if: ${{ !cancelled() }}`) nomme le run, son sha et son ' +
      `\`job.status\` par \`${SIGNALEUR}\` : des checks requis non verts ou une fermeture ratée ont leur canal`,
  },
  'canari.yml': {
    etat: 'autosignale',
    raison:
      'le step « Résumé du canari » (`if: ${{ !cancelled() }}`) poste son rapport dans l’issue ' +
      `survivante par \`${SIGNALEUR}\`, puis \`exit 1\` si une mesure est rouge`,
  },
  'deps-report.yml': {
    etat: 'autosignale',
    raison:
      'le step « Se nommer en rougissant » (`if: ${{ !cancelled() }}`) nomme le run et son ' +
      `\`job.status\` par \`${SIGNALEUR}\` : un rouge AVANT \`npm run deps:report\` a son canal`,
  },
  'caches.yml': {
    etat: 'autosignale',
    raison:
      'le step « Se nommer en rougissant » (`if: ${{ !cancelled() }}`) nomme le run et son ' +
      `\`job.status\` par \`${SIGNALEUR}\` : un cache de \`main\` qui ne se remplit plus a son canal`,
  },
  'transfert.yml': {
    etat: 'autosignale',
    raison:
      'le step « Se nommer en rougissant » (`if: ${{ !cancelled() }}`) nomme le run, sa branche et son ' +
      `\`job.status\` par \`${SIGNALEUR}\` : un versement à la Release refusé a son canal`,
  },
  'filet-de-main.yml': {
    etat: 'autosignale',
    raison:
      'le step « Se nommer en rougissant » (`if: ${{ !cancelled() }}`) nomme le run, son sha et les résultats des jobs ' +
      `\`zone\` et \`suite\` par \`${SIGNALEUR}\` : un raté de la sélection d’une zone (#5037 L2) a son canal`,
  },
  'pages.yml': {
    etat: 'autosignale',
    raison:
      'le step « Se nommer en rougissant » (`if: ${{ !cancelled() }}`) nomme le run et son ' +
      `\`job.status\` par \`${SIGNALEUR}\` : un site des pages des projets qui ne se publie plus a son canal`,
  },
  'deploy.yml': {
    etat: 'manuel',
    raison:
      '`on: workflow_dispatch:` seul : lancé et regardé par une main humaine (AGENTS.md § Pile et ' +
      'commandes : cible `jeu`, « prod — sur demande explicite SEULEMENT » ; cible `dev`, le test de l’hôte Godot)',
  },
  'bureau.yml': {
    etat: 'manuel',
    raison:
      '`on: workflow_dispatch:` seul : lancé par celui qui veut l’exécutable de bureau (#3951), qui lit son run et ' +
      'en télécharge l’artefact ; `npm run godot:bureau` y rougit si l’exécutable ne joue pas sa partie',
  },
})

/** Dossier des workflows, relatif à la racine du dépôt. */
export const DOSSIER = '.github/workflows'

/** Dossier des actions composites, relatif à la racine du dépôt (`<action>/action.yml`). */
export const DOSSIER_ACTIONS = '.github/actions'

/** Valeur d'un scalaire YAML d'une ligne, guillemets retirés. */
const scalaire = (v) => v.trim().replace(/^(['"])(.*)\1$/, '$2')

/**
 * Steps d'un workflow, un bloc par tiret de `indent` espaces : 6 pour un workflow (la forme de CE
 * dépôt : `jobs:` → job → `steps:`), 4 pour une action composite (`runs:` → `steps:`).
 * PUR. Source unique : `scripts/ops/canari.test.mjs` l'importe d'ici.
 * @param {string} texte @param {{ indent?: number }} [p]
 * @returns {Array<{ bloc: string, nom: string|null, id: string|null, tolerant: boolean,
 *   commande: boolean, run: boolean, si: string|null, shell: string|null }>}
 */
export function stepsDu(texte, { indent = 6 } = {}) {
  const lignes = texte.split(/\r?\n/)
  const tiret = new RegExp(`^ {${indent}}- `)
  const cleShell = new RegExp(`^ {${indent}}(?:- | {2})shell:\\s*([^#\\s][^#]*?)\\s*(?:#.*)?$`, 'm')
  const steps = []
  let courant = null
  for (const ligne of lignes) {
    if (tiret.test(ligne)) {
      if (courant) steps.push(courant)
      courant = { lignes: [] }
    }
    if (courant) courant.lignes.push(ligne)
  }
  if (courant) steps.push(courant)
  return steps.map((s) => {
    const bloc = s.lignes.join('\n')
    return {
      bloc,
      nom: /^\s*-?\s*name:\s*(.+)$/m.exec(bloc)?.[1]?.trim() ?? null,
      id: /^\s*-?\s*id:\s*([A-Za-z0-9_-]+)\s*$/m.exec(bloc)?.[1] ?? null,
      tolerant: /^\s*continue-on-error:\s*true\s*$/m.test(bloc),
      commande: /^\s*-?\s*(run|uses):/m.test(bloc),
      run: /^\s*-?\s*run:/m.test(bloc),
      si: /^\s*-?\s*if:\s*(.+)$/m.exec(bloc)?.[1]?.trim() ?? null,
      shell: ((v) => (v === undefined ? null : scalaire(v)))(cleShell.exec(bloc)?.[1]),
    }
  })
}

/**
 * `defaults.run.shell` posé à l'indentation `base` : 0 pour le workflow, 4 pour un job (texte d'un
 * bloc de job, indentation d'origine conservée). `null` sans cette clé. PUR.
 * @param {string} texte @param {number} [base] @returns {string|null}
 */
export function shellParDefaut(texte, base = 0) {
  const lignes = texte.split(/\r?\n/)
  const a = (n, cle) => new RegExp(`^ {${n}}${cle}:\\s*(.*?)\\s*(?:#.*)?$`)
  const i = lignes.findIndex((l) => a(base, 'defaults').test(l))
  if (i === -1) return null
  let dansRun = false
  for (const l of lignes.slice(i + 1)) {
    if (l.trim() === '' || /^\s*#/.test(l)) continue
    if (l.length - l.trimStart().length <= base) break
    if (a(base + 2, '[A-Za-z_-]+').test(l)) dansRun = a(base + 2, 'run').test(l)
    const shell = dansRun ? a(base + 4, 'shell').exec(l) : null
    if (shell) return scalaire(shell[1])
  }
  return null
}

/** `true` si le shell lancé arrête un pipeline sur l'échec de N'IMPORTE QUEL maillon : `bash` (que
 *  GitHub lance en `bash --noprofile --norc -eo pipefail {0}`) ou un gabarit qui pose `pipefail`. PUR.
 *  @param {string|null} shell @returns {boolean} */
export const shellAPipefail = (shell) => shell === 'bash' || /\bpipefail\b/.test(shell ?? '')

/**
 * `true` si un corps shell (`corpsRun`) porte un PIPE : `|` ou `|&`, jamais `||`. Hors du shell :
 * les expressions `${{ … }}`, les chaînes entre apostrophes et les commentaires. Une chaîne entre
 * guillemets n'est lue que dans ses substitutions (`$( … )`, accents graves), qui sont du shell. PUR.
 * @param {string[]} corps @returns {boolean}
 */
export function portePipe(corps) {
  const s = corps.join('\n').replace(/\$\{\{[\s\S]*?\}\}/g, '')
  const pile = [{ mode: 'code', fin: null, parens: 0 }]
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i]
    const cadre = pile.at(-1)
    if (cadre.mode === 'apostrophe') {
      if (c === "'") pile.pop()
      continue
    }
    if (c === '\\') {
      i += 1
      continue
    }
    const substitution = c === '$' && s[i + 1] === '('
    if (cadre.mode === 'guillemets') {
      if (c === '"') pile.pop()
      else if (substitution) {
        pile.push({ mode: 'code', fin: ')', parens: 0 })
        i += 1
      } else if (c === '`') pile.push({ mode: 'code', fin: '`', parens: 0 })
      continue
    }
    if (c === "'") pile.push({ mode: 'apostrophe' })
    else if (c === '"') pile.push({ mode: 'guillemets' })
    else if (c === '#' && (i === 0 || /[\s;&|(]/.test(s[i - 1]))) i = s.indexOf('\n', i) === -1 ? s.length : s.indexOf('\n', i)
    else if (substitution) {
      pile.push({ mode: 'code', fin: ')', parens: 0 })
      i += 1
    } else if (c === '`') {
      if (cadre.fin === '`') pile.pop()
      else pile.push({ mode: 'code', fin: '`', parens: 0 })
    } else if (c === '(') cadre.parens += 1
    else if (c === ')') {
      if (cadre.parens > 0) cadre.parens -= 1
      else if (cadre.fin === ')') pile.pop()
    } else if (c === '|') {
      if (s[i + 1] !== '|') return true
      i += 1
    }
  }
  return false
}

/**
 * Le bloc `on:` d'un workflow : chaque déclencheur de premier niveau et ses sous-lignes, dans l'ordre.
 * PUR. SEUL lecteur du bloc `on:` du dépôt (`declencheursDe`, `branchesDePush`). Forme lue : `on:` en
 * tête de ligne, sans valeur, puis une clé `  <nom>:` par ligne à 2 espaces (sous-clés plus indentées).
 * LÈVE sur toute autre forme (valeur en ligne, clé citée, élément de liste, indentation inconnue, bloc
 * absent ou vide) : un `[]` muet ferait lire « aucun déclencheur ».
 * @param {string} texte @param {string} fichier nommé dans l'erreur
 * @returns {{cle:string, lignes:string[]}[]}
 */
function blocOn(texte, fichier) {
  const lignes = texte.split(/\r?\n/)
  const refus = (quoi) => new Error(`${fichier} : bloc \`on:\` illisible — ${quoi}`)
  const cles = lignes.filter((l) => /^["']?on["']?\s*:/.test(l))
  if (cles.length !== 1) throw refus(`${cles.length} clé(s) \`on\` de premier niveau`)
  if (!/^on:\s*(#.*)?$/.test(cles[0])) throw refus(`forme « ${cles[0].trim()} » (seul \`on:\` suivi d'un bloc se lit)`)
  const suite = []
  for (const l of lignes.slice(lignes.indexOf(cles[0]) + 1)) {
    if (l.trim() === '' || /^\s*#/.test(l)) continue
    if (!/^\s/.test(l)) break
    if (/^ {4}/.test(l)) {
      suite.at(-1)?.lignes.push(l)
      continue
    }
    const cle = /^ {2}([A-Za-z_][\w-]*):\s*(#.*)?$/.exec(l)
    if (!cle) throw refus(`ligne « ${l} » (attendu : \`  <déclencheur>:\`)`)
    suite.push({ cle: cle[1], lignes: [] })
  }
  if (!suite.length) throw refus('bloc vide')
  return suite
}

/**
 * Déclencheurs d'un workflow : les clés de premier niveau de son bloc `on:` (`blocOn`). PUR.
 * @param {string} texte @param {string} [fichier] nommé dans l'erreur @returns {string[]}
 */
export const declencheursDe = (texte, fichier = 'workflow') => blocOn(texte, fichier).map((d) => d.cle)

/**
 * Filtres `branches` du déclencheur `push` (`blocOn`). PUR. `[]` sans déclencheur `push` ; `null` pour
 * un `push` sans filtre de branche. Formes lues : liste en ligne (`    branches: ['a/**', b]`) ou liste
 * en bloc (`      - a/**`). LÈVE sur toute autre forme, et sur `branches-ignore`, que ce lecteur ne
 * juge pas.
 * @param {string} texte @param {string} [fichier] nommé dans l'erreur @returns {string[]|null}
 */
export function branchesDePush(texte, fichier = 'workflow') {
  const push = blocOn(texte, fichier).find((d) => d.cle === 'push')
  if (!push) return []
  const refus = (quoi) => new Error(`${fichier} : filtre \`push.branches\` illisible — ${quoi}`)
  if (push.lignes.some((l) => /^ {4}branches-ignore:/.test(l))) throw refus('`branches-ignore` non lu')
  const i = push.lignes.findIndex((l) => /^ {4}branches:/.test(l))
  if (i === -1) return null
  const nu = (m) => m.trim().replace(/^(['"])(.*)\1$/, '$2')
  const enLigne = /^ {4}branches:\s*\[(.*)\]\s*(#.*)?$/.exec(push.lignes[i])
  if (!enLigne && !/^ {4}branches:\s*(#.*)?$/.test(push.lignes[i])) throw refus(`ligne « ${push.lignes[i]} »`)
  const filtres = []
  if (enLigne) filtres.push(...enLigne[1].split(',').map(nu).filter(Boolean))
  else
    for (const l of push.lignes.slice(i + 1)) {
      const element = /^ {6}-\s+(.+?)\s*(#.*)?$/.exec(l)
      if (!element) break
      filtres.push(nu(element[1]))
    }
  if (!filtres.length) throw refus('liste vide')
  return filtres
}

/** Les filtres `push.branches` (`branchesDePush`) de la PORTE sur le disque de l'arbre `cwd`. LÈVE comme elle,
 *  et sur une PORTE illisible. @param {string} cwd @returns {string[]|null} */
export const filtresDePushDe = (cwd) => branchesDePush(readFileSync(join(cwd, DOSSIER, PORTE), 'utf8'), `${DOSSIER}/${PORTE}`)

/**
 * Corps SHELL de chaque `run:` d'un texte de workflow (valeur inline OU bloc scalaire `run: |`),
 * lignes EXÉCUTÉES seulement — une ligne de commentaire est de la prose, jamais une commande
 * (même mesure que `scripts/ops/canari.test.mjs`, « la mesure porte sur ce qui s'EXÉCUTE »). PUR.
 * Source unique : `scripts/docs/build-reprise.mjs` l'importe d'ici pour compter ses portes npm.
 * @param {string} texte @returns {string[]}
 */
export function corpsRun(texte) {
  const lignes = texte.split(/\r?\n/)
  const corps = []
  for (let i = 0; i < lignes.length; i += 1) {
    const m = lignes[i].match(/^(\s*)(-\s+)?run:(.*)$/)
    if (!m) continue
    const indentCle = m[1].length + (m[2] ? m[2].length : 0)
    const valeur = m[3].trim()
    if (valeur && !/^[|>][-+\d]*$/.test(valeur)) {
      corps.push(valeur)
      continue
    }
    for (let j = i + 1; j < lignes.length; j += 1) {
      if (lignes[j].trim() === '') continue
      const indent = lignes[j].length - lignes[j].trimStart().length
      if (indent <= indentCle) break
      corps.push(lignes[j].trim())
    }
  }
  return corps.filter((l) => !l.startsWith('#'))
}

/**
 * `true` si la condition `if` d'un step le fait jouer MÊME quand une mesure précédente est rouge :
 * `always()`, `!cancelled()`, ou `failure()` NON nié — et jamais sous un `success()`, qui exige au
 * contraire que tout soit vert. PUR.
 * @param {string|null} si @returns {boolean}
 */
function joueSurRouge(si) {
  if (!si) return false
  if (/(^|[^!\w])success\s*\(\)/.test(si)) return false
  return /(^|[^!\w])always\s*\(\)/.test(si) || /!\s*cancelled\s*\(\)/.test(si) || /(^|[^!\w])failure\s*\(\)/.test(si)
}

/**
 * L'état MESURÉ d'un workflow, depuis son seul texte. PUR.
 * @param {string} fichier nom de fichier (`ci.yml`)
 * @param {string} texte contenu YAML
 * @returns {{ porte: boolean, autosignale: boolean, manuel: boolean, motifs: string[] }}
 */
export function mesurerEtat(fichier, texte) {
  const motifs = []

  const porte = fichier === PORTE || fichier === SUITE
  if (porte) motifs.push(`porte : ce fichier EST PORTE (${PORTE}) ou SUITE (${SUITE})`)

  const declencheurs = declencheursDe(texte, fichier)
  const manuel = declencheurs.length === 1 && declencheurs[0] === 'workflow_dispatch'
  motifs.push(`déclencheurs : ${declencheurs.join(', ')}`)

  // Le signaleur doit être EXÉCUTÉ (corps d'un `run:`, commentaires ôtés) sous un `if` qui joue sur
  // rouge : un chemin cité dans de la prose ne signale rien.
  const signaleurs = stepsDu(texte).filter(
    (s) => joueSurRouge(s.si) && corpsRun(s.bloc).some((l) => l.includes(SIGNALEUR)),
  )
  const autosignale = signaleurs.length > 0
  motifs.push(
    autosignale
      ? `autosignale : step(s) ${signaleurs.map((s) => `« ${s.nom ?? s.id ?? '(sans nom)'} »`).join(', ')} EXÉCUTENT ${SIGNALEUR} sous un \`if\` qui joue sur rouge`
      : `aucun step n’EXÉCUTE ${SIGNALEUR} sous un \`if\` qui joue sur rouge (always(), !cancelled() ou failure() non nié, hors success())`,
  )

  return { porte, autosignale, manuel, motifs }
}

/**
 * Les workflows PRÉSENTS sur disque, triés par nom de fichier.
 * @param {{ cwd?: string }} [p] @returns {Array<{ fichier: string, texte: string }>}
 */
export function lireWorkflows({ cwd = process.cwd() } = {}) {
  const dossier = join(cwd, DOSSIER)
  return listerDossier(dossier)
    .filter((f) => f.endsWith('.yml'))
    .map((fichier) => ({ fichier, texte: readFileSync(join(dossier, fichier), 'utf8') }))
}

/**
 * Les actions composites PRÉSENTES sur disque (`<action>/action.yml` ou `.yaml`), triées par chemin.
 * @param {{ cwd?: string }} [p] @returns {Array<{ fichier: string, texte: string }>}
 */
export function lireActions({ cwd = process.cwd() } = {}) {
  const dossier = join(cwd, DOSSIER_ACTIONS)
  return listerDossier(dossier, { absent: 'vide' }).flatMap((action) =>
    listerDossier(join(dossier, action), { absent: 'vide' })
      .filter((f) => f === 'action.yml' || f === 'action.yaml')
      .map((f) => ({ fichier: `${action}/${f}`, texte: readFileSync(join(dossier, action, f), 'utf8') })),
  )
}

/**
 * Les CONSTATS du registre confronté au disque — liste vide = vert.
 * @param {{ cwd?: string }} [p] @returns {string[]}
 */
export function verdict({ cwd = process.cwd() } = {}) {
  const constats = []
  const presents = lireWorkflows({ cwd })
  const declares = new Set(Object.keys(WORKFLOWS))

  if (!declares.has(PORTE))
    constats.push(`PORTE (${PORTE}) n’est pas déclarée dans WORKFLOWS — la porte de \`main\` n’a pas d’état`)
  else if (WORKFLOWS[PORTE].etat !== 'porte')
    constats.push(`PORTE (${PORTE}) est déclarée « ${WORKFLOWS[PORTE].etat} » : la porte se déclare « porte »`)

  for (const fichier of declares)
    if (!presents.some((w) => w.fichier === fichier))
      constats.push(`${DOSSIER}/${fichier} est déclaré mais ABSENT du disque (renommé/supprimé ?)`)

  for (const { fichier, texte } of presents) {
    const declare = WORKFLOWS[fichier]
    const mesure = mesurerEtat(fichier, texte)
    if (!declare) {
      constats.push(
        `${DOSSIER}/${fichier} n’est déclaré dans AUCUN état : ajoute une entrée à WORKFLOWS ` +
          `(scripts/gates/workflowsDuDepot.mjs) — états possibles : ${Object.keys(ETATS).join(', ')}`,
      )
      continue
    }
    if (!(declare.etat in ETATS)) {
      constats.push(`${DOSSIER}/${fichier} déclare l’état inconnu « ${declare.etat} »`)
      continue
    }
    if (!mesure[declare.etat])
      constats.push(
        `${DOSSIER}/${fichier} est déclaré « ${declare.etat} » mais le YAML ne le mesure PAS — ` +
          `${mesure.motifs.join(' ; ')}`,
      )
    for (const etat of Object.keys(ETATS))
      if (etat !== declare.etat && mesure[etat])
        constats.push(
          `${DOSSIER}/${fichier} est déclaré « ${declare.etat} » mais le YAML mesure AUSSI « ${etat} » — ` +
            `${mesure.motifs.join(' ; ')}`,
        )
  }
  return constats
}
