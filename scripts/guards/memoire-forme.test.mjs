// La forme du stock permanent : une RÈGLE, pas un RÉCIT ; la forme FERMÉE d'une fiche `user-*` et son
// LIEN à double sens avec ses porteurs. Volet PUR (fixtures), plus la mesure de l'arbre réel.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CONTEXTE_MAX, PLAFONDS_DE_L_INDEX, REGLE_TAILLE_MAX, corpsDe, defautsDeForme, defautsDeLien, defautsDuTexteAssistant,
  descriptionAttendue, estNomDeMemoireAdmis, familleDe, porteursDe, raisonDeRefusDeForme,
} from './memoire-forme.mjs'
import { estCheminGenere } from './lib/cheminGenere.mjs'
import { gitDeLArbreReel } from '../test/gitDeBanc.mjs'

const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const entete = '---\nname: user-x\ndescription: "d"\n---\n'
const fiche = (corps) => `${entete}\n${corps}\n`

test('le périmètre est NOMMÉ : fiches user-*, index, intrus, règles, skills, agents, credo', () => {
  assert.equal(familleDe('.claude/memory/user-x.md'), 'fiche')
  assert.equal(familleDe('.claude/memory/MEMORY.md'), 'index')
  assert.equal(familleDe('.claude/memory/regle-x.md'), 'intrus')
  assert.equal(familleDe('.claude/rules/tests.md'), 'regle')
  assert.equal(familleDe('.claude/rules/sous/x.md'), null)
  assert.equal(familleDe('.claude/skills/creer-une-map/SKILL.md'), 'prose')
  assert.equal(familleDe('.claude/agents/codeur.md'), 'prose')
  assert.equal(familleDe('.claude/credo.md'), 'prose')
  assert.equal(familleDe('docs/architecture.md'), null)
  assert.equal(familleDe('.claude/memory/sous/dossier.md'), null)
})

test('sous `.claude/memory/`, seuls MEMORY.md et une fiche `user-*` sont admis : tout autre nom est refusé, sans liste', () => {
  assert.ok(estNomDeMemoireAdmis('MEMORY.md'))
  assert.ok(estNomDeMemoireAdmis('user-doctrine-x.md'))
  for (const nom of ['consigne-x.md', 'memory.md', 'user.md', 'x-user-y.md']) {
    assert.equal(estNomDeMemoireAdmis(nom), false, nom)
    const [d] = defautsDeForme(`.claude/memory/${nom}`, fiche('règle'))
    assert.equal(d?.quoi, 'fiche hors user-*', nom)
    assert.match(d.detail, /\.claude\/rules\/contexte-agents\.md/)
  }
})

test('le corps exclut le frontmatter, et la ligne rendue est celle du FICHIER', () => {
  const { corps, premiereLigne } = corpsDe(`${entete}\nrègle\n`)
  assert.equal(corps, '\nrègle\n')
  assert.equal(premiereLigne, 5)
  assert.equal(corpsDe('sans frontmatter\n').premiereLigne, 1)
})

// ── Forme FERMÉE d'une fiche `user-*` ────────────────────────────────────────────────────────────
const CHEMIN = '.claude/memory/user-x.md'
const formeFermee = ({
  frontmatter = ['name: user-x', 'description: "Arbitrage utilisateur ; porteur : .claude/rules/tests.md, docs/architecture.md"', 'metadata:', '  type: user'],
  corps = ['*Question posée (non-verbatim utilisateur) : Combien de lots en parallèle ?*', '**Verbatim (2026-10-25)** : « deux, pas plus »', '**Verbatim (2026-10-26)**, à l’orchestrateur, #12 : « réponds à « pourquoi ? » avant de coder »'],
  porteur = 'Porteur : `.claude/rules/tests.md`, `docs/architecture.md`',
} = {}) => ['---', ...frontmatter, '---', '', ...corps, '', ...(porteur ? [porteur] : []), ''].join('\n')
const quois = (texte, chemin = CHEMIN) => defautsDeForme(chemin, texte).map((d) => d.quoi)

test('la forme FERMÉE est admise : frontmatter exact, verbatims datés, question posée suivie de sa réponse, porteur en dernier', () => {
  assert.deepEqual(defautsDeForme(CHEMIN, formeFermee()), [])
  assert.deepEqual(defautsDeForme(CHEMIN, formeFermee().replace(/\n/g, '\r\n')), [])
  assert.deepEqual(porteursDe(formeFermee()), { ligne: 12, chemins: ['.claude/rules/tests.md', 'docs/architecture.md'] })
})

test('refus NOMMÉS : paragraphe **Why** / **How to apply**, puce, titre, prose libre', () => {
  for (const [ligne, quoi] of [
    ['**How to apply:** toujours relire.', 'Why / How to apply'],
    ['**Why :** parce que.', 'Why / How to apply'],
    ['- une consigne en puce', 'puce'],
    ['1. une consigne numérotée', 'puce'],
    ['## Règle', 'titre'],
    ['Toute garde se prouve par mutation.', 'prose libre'],
  ]) {
    const corps = ['**Verbatim (2026-10-25)** : « deux »', ligne]
    const defauts = defautsDeForme(CHEMIN, formeFermee({ corps }))
    assert.deepEqual(defauts.map((d) => d.quoi), [quoi], ligne)
    assert.equal(defauts[0].ligne, 9, ligne)
    assert.match(defauts[0].detail, /\.claude\/rules\/contexte-agents\.md|un verbatim par ligne/, ligne)
  }
})

test('une consigne logée dans le CONTEXTE d’un verbatim, au-delà de CONTEXTE_MAX octets hors « », est refusée ; la citation ne compte pas', () => {
  const prefixe = '**Verbatim (2026-10-25)**, '
  const pile = `${prefixe}${'a'.repeat(CONTEXTE_MAX - Buffer.byteLength(`${prefixe} : `, 'utf8'))} : « ${'mot '.repeat(200)}»`
  assert.deepEqual(quois(formeFermee({ corps: [pile] })), [], 'le plafond est inclus, et la citation longue ne compte pas')
  const [d] = defautsDeForme(CHEMIN, formeFermee({ corps: [pile.replace(prefixe, `${prefixe}a`)] }))
  assert.equal(d?.quoi, 'contexte trop long')
  assert.match(d.detail, new RegExp(`^${CONTEXTE_MAX + 1} octets hors « » pour un plafond de ${CONTEXTE_MAX}`))
  const consigne = `**Verbatim (2026-10-25)** : « oui » — donc toute garde se prouve par mutation, et ${'jamais sans test '.repeat(8)}`
  assert.deepEqual(quois(formeFermee({ corps: [consigne] })), ['contexte trop long'])
})

test('une ligne de verbatim sans citation fermée, ou sans date lisible, est refusée', () => {
  assert.deepEqual(quois(formeFermee({ corps: ['**Verbatim (2026-10-25)** : deux'] })), ['verbatim sans citation'])
  assert.deepEqual(quois(formeFermee({ corps: ['**Verbatim (2026-10-25)** : « deux'] })), ['verbatim sans citation'])
  assert.deepEqual(quois(formeFermee({ corps: ['**Verbatim (2026-10-25)** : deux » « trois »'] })), ['verbatim sans citation'])
  assert.deepEqual(quois(formeFermee({ corps: ['**Verbatim (octobre)** : « deux »'] })), ['verbatim hors forme', 'sans verbatim'])
  assert.deepEqual(quois(formeFermee({ corps: ['**Verbatim** (2026-10-25) : « deux »'] })), ['verbatim hors forme', 'sans verbatim'])
})

test('une question posée avec « », ou sans verbatim qui la suit, est refusée', () => {
  const avecGuillemets = '*Question posée (non-verbatim utilisateur) : « Combien de lots ? »*'
  assert.deepEqual(quois(formeFermee({ corps: [avecGuillemets, '**Verbatim (2026-10-25)** : « deux »'] })), ['question guillemetée'])
  assert.deepEqual(quois(formeFermee({ corps: ['**Verbatim (2026-10-25)** : « deux »', '*Question posée (non-verbatim utilisateur) : Combien ?*'] })), ['question sans réponse'])
  const longue = `*Question posée (non-verbatim utilisateur) : ${'a'.repeat(CONTEXTE_MAX)} ?*`
  assert.deepEqual(quois(formeFermee({ corps: [longue, '**Verbatim (2026-10-25)** : « deux »'] })), ['question trop longue'])
})

test('une évaluation « non-verbatim » qui n’est pas une question posée est refusée', () => {
  for (const ligne of ["*Évaluation d'ingénierie (non-verbatim utilisateur) : la garde suffit.*", '*Option non retenue (non-verbatim utilisateur) : tout en 5e*']) {
    assert.deepEqual(quois(formeFermee({ corps: [ligne, '**Verbatim (2026-10-25)** : « deux »'] })), ['évaluation non-verbatim'], ligne)
  }
})

test('une fiche sans ligne `Porteur :`, avec deux, ou dont le porteur n’est pas en dernier, est refusée', () => {
  assert.ok(quois(formeFermee({ porteur: '' })).includes('sans porteur'))
  assert.deepEqual(quois(formeFermee({ porteur: 'Porteur : .claude/rules/tests.md' })).slice(0, 1), ['porteur hors forme'])
  const deux = formeFermee({ corps: ['**Verbatim (2026-10-25)** : « deux »', 'Porteur : `.claude/rules/tests.md`, `docs/architecture.md`'] })
  assert.deepEqual(quois(deux), ['porteur en double', 'porteur en double'])
  const milieu = formeFermee({ corps: ['Porteur : `.claude/rules/tests.md`, `docs/architecture.md`', '**Verbatim (2026-10-25)** : « deux »'], porteur: '' })
  assert.deepEqual(quois(milieu), ['porteur pas en dernier'])
})

test('une `description` qui dérive de la ligne `Porteur :` est refusée, la valeur attendue NOMMÉE', () => {
  const inverse = 'description: "Arbitrage utilisateur ; porteur : docs/architecture.md, .claude/rules/tests.md"'
  const [d] = defautsDeForme(CHEMIN, formeFermee({ frontmatter: ['name: user-x', inverse, 'metadata:', '  type: user'] }))
  assert.equal(d?.quoi, 'description qui dérive')
  assert.equal(d.ligne, 3)
  assert.ok(d.detail.includes(descriptionAttendue(['.claude/rules/tests.md', 'docs/architecture.md'])))
  const libre = formeFermee({ frontmatter: ['name: user-x', 'description: "Doctrine : toujours relire"', 'metadata:', '  type: user'] })
  assert.deepEqual(quois(libre), ['description qui dérive'])
})

test('le frontmatter est FERMÉ : clé en trop, clé manquante, `name` qui n’est pas le fichier, `type` autre que user', () => {
  const base = ['name: user-x', 'description: "Arbitrage utilisateur ; porteur : .claude/rules/tests.md, docs/architecture.md"', 'metadata:', '  type: user']
  assert.deepEqual(quois(formeFermee({ frontmatter: [...base, 'originSessionId: abc'] })), ['clé de frontmatter en trop'])
  assert.deepEqual(quois(formeFermee({ frontmatter: [...base, '  modified: 2026-10-25'] })), ['clé de frontmatter en trop'])
  assert.deepEqual(quois(formeFermee({ frontmatter: base.with(3, '  type: feedback') })), ['clé de frontmatter en trop'])
  assert.deepEqual(quois(formeFermee({ frontmatter: base.with(0, 'name: user-y') })), ['name ≠ fichier'])
  assert.deepEqual(quois(formeFermee({ frontmatter: base.slice(1) })), ['clé de frontmatter manquante'])
  assert.deepEqual(quois('**Verbatim (2026-10-25)** : « deux »\nPorteur : `a.md`\n'), ['frontmatter absent'])
})

// Le texte de l'assistant : une question citée en « » sur une ligne de verbatim passerait pour la
// parole de l'utilisateur.
const QUESTION_SANS_LE_MOT = "Jusqu'où le jeu doit-il toujours s'écarter des FAITS du livre, au-delà du choix de média pour chaque beat ?"
const REPONSE = 'Adaptation libre, pour profiter du contenu des compagnons, et le MJ fait le reste'
const OPTION = 'Le verbatim d abord, partout où il existe ; toute réplique absente du livre devient une donnée maison'

test('assistant — une question citée en « » sur une ligne de verbatim est refusée : elle va sur sa ligne de question posée', () => {
  for (const ligne of [
    '**Verbatim (2026-10-25)**, à « Combien de Codex en parallèle ? » : « 2 au plus »',
    '**Verbatim (2026-10-25)**, en réponse au « Combien de lots ? » : « un seul »',
    '**Verbatim (2026-10-25)** : « Combien de lots ? » → « un seul »',
    '**Verbatim (2026-10-25)**, l’option « Règles à la carte » est écartée : « Édition sélectionnable »',
  ]) {
    assert.deepEqual(quois(formeFermee({ corps: [ligne] })), ["texte de l'assistant"], ligne)
  }
  assert.deepEqual(quois(formeFermee({ corps: ['**Verbatim (2026-10-25)** : « je lance combien de sessions à la fois ? deux, pas plus »'] })), [])
  assert.deepEqual(quois(formeFermee({ corps: [`**Verbatim (2026-09-26)**, option choisie : « ${REPONSE} »`] })), [])
})

test('assistant — une ligne marquée porteuse de « » est REFUSÉE, nommée fichier:ligne (question comme option non retenue)', () => {
  for (const [marque, entre] of [['Question posée', QUESTION_SANS_LE_MOT], ['Option non retenue', OPTION]]) {
    const texte = `a\n*${marque} (AskUserQuestion, non-verbatim utilisateur) : « ${entre} »*\nb`
    const defauts = defautsDuTexteAssistant(CHEMIN, texte)
    assert.equal(defauts.length, 1, marque)
    assert.match(defauts[0], /^\.claude\/memory\/user-x\.md:2 — texte de l'assistant/, marque)
    assert.deepEqual(defautsDuTexteAssistant(CHEMIN, texte.replace(`« ${entre} »`, entre)), [], marque)
  }
})

test('assistant — une annonce SANS le marqueur est REFUSÉE, nommée fichier:ligne ; parole de l’utilisateur, mention de l’outil et prose ne le sont pas', () => {
  const annonces = [
    '*Question posée (AskUserQuestion) : x', '  *Question posée : x', 'Question posée : x', '**Question posée** : x',
    '- *Question posée : x', '> *Question posée : x', '_Question posée_ : x', 'Arbitrage 1 — *question posée* (AskUserQuestion) : x',
    `*Option non retenue à laquelle elle renvoie (AskUserQuestion) : « ${OPTION} »*`, '- Option écartée : x',
    '*Options proposées : x', "- Évaluation d'ingénierie révisable, pas l'arbitrage : x",
    '- option écartée : x', '- Proposition non retenue : x', '- Évaluation d’ingénierie révisable : x',
    '**Option** écartée : x', '- OPTION NON RETENUE : x', 'Arbitrage 2 — option **écartée** : x',
  ]
  for (const v of annonces) {
    const defauts = defautsDuTexteAssistant(CHEMIN, `a\n${v}\nb`)
    assert.equal(defauts.length, 1, v)
    assert.match(defauts[0], /^\.claude\/memory\/user-x\.md:2 — texte de l'assistant .* sans le marqueur `non-verbatim utilisateur`/, v)
  }
  const permises = [
    '*Question posée (AskUserQuestion, non-verbatim utilisateur) : x',
    "- Évaluation d'ingénierie révisable, non-verbatim utilisateur : x",
    `**Verbatim —** option retenue (2026-09-26) : « ${REPONSE} »`,
    `*Option retenue (2026-09-26) : « ${REPONSE} »*`,
    "qu'aucune décision ne remonte est une évaluation d'ingénierie révisable",
    `- Option choisie (2026-09-26) : « ${REPONSE} »`,
    `- Option **retenue** (2026-09-26) : « ${REPONSE} »`,
    'Posée par AskUserQuestion : x',
    'Voir la Question posée plus haut.',
  ]
  for (const p of permises) assert.deepEqual(defautsDuTexteAssistant(CHEMIN, p), [], p)
})

test('assistant — les FORMES de la classe : questions posées, question citée introduite ou suivie de sa réponse, option titrée puis écartée', () => {
  const annonces = [
    '- Place (2026-09-18, réponse à « Quelle place ? ») : « x »',
    '- Question : « Quelle place la 5e prend-elle ? »',
    '- L’option « Règles à la carte » est écartée.',
    '- La proposition « Tout en 5e » non retenue.',
    '- Les options « A » et « B » ont été écartées.',
    '**Choix (2026-10-25)**, à « Combien de Codex en parallèle ? » : « 2 au plus »',
    '*Questions posées (AskUserQuestion) : A ? B ?*',
    '- Lot (2026-10-25), sur « Combien de lots ? » : « un seul »',
    '- « Combien de lots ? » → « un seul »',
  ]
  for (const v of annonces) assert.equal(defautsDuTexteAssistant(CHEMIN, `a\n${v}\nb`).length, 1, v)
  const permises = [
    '- Place de la 5e (2026-09-18) : « Tu veux dire quoi par « carte » ? »',
    `- L’option « ${REPONSE} » est retenue.`,
    '**Verbatim (2026-10-25)** : « réponds à « pourquoi ? » avant de coder »',
  ]
  for (const p of permises) assert.deepEqual(defautsDuTexteAssistant(CHEMIN, p), [], p)
})

// ── Le LIEN à double sens fiche ↔ porteur ───────────────────────────────────────────────────────
const lien = (textes, { suivis = Object.keys(textes), genere = [] } = {}) => defautsDeLien(
  [{ chemin: CHEMIN, texte: formeFermee() }],
  { suivis, estGenere: (c) => genere.includes(c), lire: (c) => textes[c] ?? null },
).flatMap(({ defauts }) => defauts.map((d) => `${d.ligne} ${d.quoi} ${d.detail.split(' ')[0]}`))
const CITE = 'Une consigne. `user-x`\n'

test('lien — chaque porteur suivi, manuscrit et qui NOMME la fiche : aucun défaut', () => {
  assert.deepEqual(lien({ '.claude/rules/tests.md': CITE, 'docs/architecture.md': 'voir user-x.' }), [])
})

test('lien — un porteur absent de git, généré, miroir `.agents/`, ou qui ne cite pas la fiche est refusé, à la ligne `Porteur :`', () => {
  assert.deepEqual(lien({ '.claude/rules/tests.md': CITE }, { suivis: ['.claude/rules/tests.md'] }), ['12 porteur non suivi `docs/architecture.md`'])
  assert.deepEqual(lien({ '.claude/rules/tests.md': CITE, 'docs/architecture.md': CITE }, { genere: ['docs/architecture.md'] }), ['12 porteur généré `docs/architecture.md`'])
  assert.deepEqual(lien({ '.claude/rules/tests.md': CITE, 'docs/architecture.md': 'rien' }), ['12 porteur muet `docs/architecture.md`'])
  const miroir = '.agents/skills/a/SKILL.md'
  const fiche = formeFermee({
    frontmatter: ['name: user-x', `description: "Arbitrage utilisateur ; porteur : ${miroir}"`, 'metadata:', '  type: user'],
    porteur: `Porteur : \`${miroir}\``,
  })
  assert.deepEqual(defautsDeForme(CHEMIN, fiche), [])
  const [{ defauts: [d] }] = defautsDeLien([{ chemin: CHEMIN, texte: fiche }], { suivis: [miroir], estGenere: estCheminGenere, lire: () => CITE })
  assert.equal(d?.quoi, 'porteur généré')
  assert.equal(estCheminGenere('docs/registre-jets.md'), true, 'cible d’un générateur de docs')
  assert.equal(estCheminGenere('.claude/rules/tests.md'), false)
})

test('lien — un NOM PRÉFIXE d’une autre fiche ne cite pas la fiche', () => {
  for (const texte of ['voir user-x-bis', 'voir user-xy', 'voir auser-x', 'voir pre-user-x']) {
    assert.deepEqual(lien({ '.claude/rules/tests.md': CITE, 'docs/architecture.md': texte }), ['12 porteur muet `docs/architecture.md`'], texte)
  }
  for (const texte of ['`user-x`', 'user-x.md', '(user-x)', 'user-x, et']) {
    assert.deepEqual(lien({ '.claude/rules/tests.md': CITE, 'docs/architecture.md': texte }), [], texte)
  }
})

const regle = (corps) => `---\npaths:\n  - "scripts/**"\n---\n\n${corps}\n`

test('une règle .claude/rules/*.md au présent, sous le plafond, avec un verbatim daté, passe', () => {
  const corps = '- Une garde se teste par mutation.\n- Verbatim (2026-09-06) : « une garde se prouve »'
  const texte = regle(corps)
  assert.ok(Buffer.byteLength(texte, 'utf8') <= REGLE_TAILLE_MAX)
  assert.deepEqual(defautsDeForme('.claude/rules/tests.md', texte), [])
  const pile = regle('a'.repeat(REGLE_TAILLE_MAX - Buffer.byteLength(regle(''), 'utf8')))
  assert.equal(Buffer.byteLength(pile, 'utf8'), REGLE_TAILLE_MAX)
  assert.deepEqual(defautsDeForme('.claude/rules/tests.md', pile), [], 'le plafond est inclus')
})

test('une règle dont le FICHIER ENTIER dépasse REGLE_TAILLE_MAX octets est refusée, taille et plafond NOMMÉS', () => {
  const texte = regle('a'.repeat(REGLE_TAILLE_MAX - Buffer.byteLength(regle(''), 'utf8') + 1))
  const [d] = defautsDeForme('.claude/rules/tests.md', texte)
  assert.equal(d?.quoi, 'règle trop longue')
  assert.equal(d.ligne, 1)
  assert.match(d.detail, new RegExp(`${REGLE_TAILLE_MAX + 1} octets pour un plafond de ${REGLE_TAILLE_MAX}`))
})

test('une règle portant une date HORS ligne de citation est refusée, à la ligne du FICHIER', () => {
  const [d] = defautsDeForme('.claude/rules/tests.md', regle('- règle.\n- mesure du 2026-09-08 : 12 s'))
  assert.equal(d?.quoi, 'date hors citation')
  assert.equal(d.ligne, 7)
})

test('une règle qui cite l’utilisateur sans date est refusée ; datée, ou citation sans attribution, elle passe', () => {
  for (const ligne of ['Verbatim utilisateur : « fais-le »', '**Verbatims** : « a » ; « b »', 'Utilisateur, #12 : « non »']) {
    const [d] = defautsDeForme('.claude/rules/tests.md', regle(ligne))
    assert.equal(d?.quoi, 'citation sans date', ligne)
    assert.equal(d.ligne, 6)
  }
  assert.deepEqual(defautsDeForme('.claude/rules/tests.md', regle('Verbatim utilisateur (2026-09-01) : « fais-le »')), [])
  assert.deepEqual(defautsDeForme('.claude/rules/tests.md', regle('Le livre dit : « Test opposé »')), [])
  assert.deepEqual(defautsDeForme('.claude/rules/tests.md', regle('un « arbitrage utilisateur » se cite')), [])
})

test('l’index est jugé à ses PLAFONDS DE CHARGEMENT, chacun nommé avec sa mesure', () => {
  const ligne = '- [quand](fiche.md)\n'
  assert.equal(PLAFONDS_DE_L_INDEX.lignes, 10, 'MEMORY.md est un en-tête de ROUTAGE')
  assert.deepEqual(defautsDeForme('.claude/memory/MEMORY.md', ligne.repeat(PLAFONDS_DE_L_INDEX.lignes)), [])
  assert.deepEqual(defautsDeForme('.claude/memory/MEMORY.md', ligne.repeat(PLAFONDS_DE_L_INDEX.lignes).replace(/\n/g, '\r\n')), [])
  const [lignes] = defautsDeForme('.claude/memory/MEMORY.md', ligne.repeat(PLAFONDS_DE_L_INDEX.lignes + 1))
  assert.equal(lignes.quoi, 'index hors plafond')
  assert.match(lignes.detail, new RegExp(`^${PLAFONDS_DE_L_INDEX.lignes + 1} lignes pour un plafond de ${PLAFONDS_DE_L_INDEX.lignes}`))
  const [caracteres] = defautsDeForme('.claude/memory/MEMORY.md', `${'é'.repeat(PLAFONDS_DE_L_INDEX.caracteres + 1)}\n`)
  assert.match(caracteres.detail, / caracteres pour un plafond de /)
  const unites = defautsDeForme('.claude/memory/MEMORY.md', `${'é'.repeat(PLAFONDS_DE_L_INDEX.octets)}\n`).map((d) => d.detail.split(' ')[1])
  assert.deepEqual(unites, ['octets', 'caracteres'], 'un é compte deux octets et un caractère')
})

test('chaque motif de RÉCIT est refusé, dans une fiche comme dans un skill, un agent ou le credo', () => {
  const cas = ['vécu #254', 'mesuré le 8 septembre', 'précédent : la fausse piste', 'audit 2026-07', 'session du 3 août']
  for (const phrase of cas) {
    for (const chemin of ['.claude/memory/user-x.md', '.claude/rules/tests.md', '.claude/skills/a/SKILL.md', '.claude/agents/codeur.md', '.claude/credo.md']) {
      const defauts = defautsDeForme(chemin, fiche(phrase)).filter((d) => d.quoi === 'motif de récit')
      assert.equal(defauts.length, 1, `${chemin} — ${phrase}`)
    }
  }
})

test('le refus NOMME chaque site en fichier:ligne, et se tait quand il n’y a rien', () => {
  assert.equal(raisonDeRefusDeForme([]), null)
  assert.equal(raisonDeRefusDeForme([{ chemin: 'a.md', defauts: [] }]), null)
  const msg = raisonDeRefusDeForme([{ chemin: '.claude/memory/user-x.md', defauts: [{ ligne: 7, quoi: 'motif de récit', detail: 'd' }] }])
  assert.match(msg, /\.claude\/memory\/user-x\.md:7 \[motif de récit\]/)
})

test('AUCUN motif de récit ne subsiste dans le stock permanent de cet arbre', () => {
  const fichiers = gitDeLArbreReel(RACINE)('ls-files', '.claude/')
    .split('\n').filter(Boolean).filter(familleDe)
  assert.ok(fichiers.length > 0, `périmètre vide ou illisible : ${fichiers.length} fichier(s)`)
  const recits = fichiers.flatMap((c) => defautsDeForme(c, readFileSync(join(RACINE, c), 'utf8'))
    .filter((d) => d.quoi === 'motif de récit')
    .map((d) => `${c}:${d.ligne} ${d.detail}`))
  assert.deepEqual(recits, [])
})

test('ARBRE RÉEL : `.claude/memory/` ne porte que MEMORY.md, de routage, et des fiches `user-*`', () => {
  const chemins = gitDeLArbreReel(RACINE)('ls-files', '--cached', '--others', '--exclude-standard', '.claude/memory')
    .split('\n').filter(Boolean)
  assert.ok(chemins.includes('.claude/memory/MEMORY.md'), `index absent : ${chemins.length} chemin(s)`)
  const defauts = chemins.filter((c) => ['intrus', 'index'].includes(familleDe(c)))
    .flatMap((c) => defautsDeForme(c, readFileSync(join(RACINE, c), 'utf8')).map((d) => `${c}:${d.ligne} [${d.quoi}]`))
  assert.deepEqual(defauts, [])
})

test('AUCUNE date hors citation ne subsiste dans les règles de cet arbre', () => {
  const fichiers = gitDeLArbreReel(RACINE)('ls-files', '.claude/rules')
    .split('\n').filter(Boolean).filter((c) => familleDe(c) === 'regle')
  assert.ok(fichiers.length > 0, `périmètre vide ou illisible : ${fichiers.length} fichier(s)`)
  const dates = fichiers.flatMap((c) => defautsDeForme(c, readFileSync(join(RACINE, c), 'utf8'))
    .filter((d) => d.quoi === 'date hors citation')
    .map((d) => `${c}:${d.ligne}`))
  assert.deepEqual(dates, [])
})

test('ARBRE RÉEL : chaque fiche `user-*` suivie a la forme FERMÉE et un LIEN valide vers chacun de ses porteurs', () => {
  const git = gitDeLArbreReel(RACINE)
  const suivis = git('ls-files').split('\n').filter(Boolean)
  const fiches = suivis.filter((c) => familleDe(c) === 'fiche').map((chemin) => ({ chemin, texte: readFileSync(join(RACINE, chemin), 'utf8') }))
  assert.ok(fiches.length > 0, `aucune fiche suivie : ${fiches.length}`)
  const lire = (c) => readFileSync(join(RACINE, c), 'utf8')
  const parFichier = [
    ...fiches.map(({ chemin, texte }) => ({ chemin, defauts: defautsDeForme(chemin, texte) })),
    ...defautsDeLien(fiches, { suivis, estGenere: estCheminGenere, lire }),
  ]
  assert.equal(raisonDeRefusDeForme(parFichier), null)
})

test('AUCUNE règle .claude/rules/*.md ne dépasse REGLE_TAILLE_MAX octets dans cet arbre', () => {
  const fichiers = gitDeLArbreReel(RACINE)('ls-files', '.claude/rules')
    .split('\n').filter(Boolean).filter((c) => familleDe(c) === 'regle')
  assert.ok(fichiers.length > 0, `périmètre vide ou illisible : ${fichiers.length} fichier(s)`)
  const trop = fichiers.flatMap((c) => defautsDeForme(c, readFileSync(join(RACINE, c), 'utf8'))
    .filter((d) => d.quoi === 'règle trop longue')
    .map((d) => `${c}:${d.ligne} ${d.detail}`))
  assert.deepEqual(trop, [])
})

test('AUCUNE ligne CITATION_DE_L_UTILISATEUR sans date dans les règles de cet arbre', () => {
  const fichiers = gitDeLArbreReel(RACINE)('ls-files', '.claude/rules')
    .split('\n').filter(Boolean).filter((c) => familleDe(c) === 'regle')
  assert.ok(fichiers.length > 0, `périmètre vide ou illisible : ${fichiers.length} fichier(s)`)
  const sansDate = fichiers.flatMap((c) => defautsDeForme(c, readFileSync(join(RACINE, c), 'utf8'))
    .filter((d) => d.quoi === 'citation sans date')
    .map((d) => `${c}:${d.ligne}`))
  assert.deepEqual(sansDate, [])
})

test('l’index de cet arbre tient dans ses plafonds de chargement', () => {
  const index = '.claude/memory/MEMORY.md'
  assert.deepEqual(defautsDeForme(index, readFileSync(join(RACINE, index), 'utf8')).map((d) => d.detail), [])
})
