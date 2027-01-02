/**
 * Génère docs/ajouter-une-mecanique.md — le choix du CANAL (passif continu / effet déclenché /
 * capacité irréductible) pour toute mécanique d'entité, et le dispatcher unique des déclenchés.
 *
 * Part FACTUELLE, DÉRIVÉE à chaque génération :
 *  - les trois canaux avec le SITE RÉEL de leur lecteur (`passiveMods`, `fireTriggers`,
 *    `hasCapability`) — le manuscrit figeait des numéros de ligne dans `trauma.ts`,
 *    `declenchement.ts` et `dispatch.ts`, tous faux depuis longtemps ;
 *  - l'union `EffectTrigger` et les formes d'`EffectTargeting` (`src/engine/flowCore.ts`), plus les
 *    champs de `TriggeredEffect`, lus à son schéma (`effetDeclencheSur`, `src/data/schemas/grammaire/mecanique/fabrique.ts`) ;
 *  - les KINDS de source réunis par `effectSourcesOf` — lus dans son corps, dans l'ordre du code ;
 *  - les types de capacités (`src/data/index.ts`, interface ou inférence d'un schéma) et leur nombre de drapeaux ;
 *  - les documents PORTEURS de chaque canal, lus au def zod, avec leur population réelle ;
 *  - le site de l'annulation `suppressesCapabilities` (cherchée DANS le corps de `traitALaCapacite`, d'où `traitCapability` dérive)
 *    et ses porteurs en donnée ;
 *  - les sites de l'Indice de qualité (type d'instance, dispatcher runtime, parseur d'authoring) ;
 *  - le site de `CombatHook`, la forme sous laquelle la machinerie se déclare (table `crochetsDeCombat`).
 * La part ÉDITORIALE (critère de décision, frontière donnée/machinerie, recettes) vit ICI.
 *
 * Le lanceur des dérivés applique le mode `--check` en CLI et depuis `build-all.mjs`.
 *
 *   node scripts/docs/build-mecanique.mjs
 */
import { readFileSync, existsSync } from 'node:fs'
import { modulesDeDefs } from '../gen-registry.mjs'
import * as ts from 'typescript/ast'
import { loadSource, firstSentence, jsdocBody, readSchemaUnionMembers } from './lib/jsdocUnion.mjs'
import { lancerDepuisCLI } from './lib/ecriture-derives.mjs'
import { champsDuSchemaObjet, schemaInfere } from './lib/canauxMecaniques.mjs'
import { tableauMarkdown } from './lib/tableauMarkdown.mjs'

/** Le corps rendu et les messages du lanceur, sans rien écrire. */
function rendu() {
  const OUTIL = 'build-mecanique'
  const FLOWCORE = 'src/engine/flowCore.ts'
  const CHARGES = 'src/data/schemas/grammaire/mecanique/declarationsDOps.ts'
  const CONSTANTES = 'src/data/schemas/grammaire/mecanique/constantes/constanteDOp.ts'
  const DECLENCHEURS = 'src/data/schemas/grammaire/mecanique/declencheurs.ts'
  const FABRIQUE = 'src/data/schemas/grammaire/mecanique/fabrique.ts'
  const TRIGGERS = 'src/noyau/declenchement.ts'
  const TRAUMA = 'src/engine/trauma.ts'
  const CAPS = 'src/engine/capabilities.ts'
  const OBJETS = 'src/data/schemas/grammaire/valeurs/armes.ts'
  const DEFS = 'src/data/schemas/defs'
  const TRAITS = `${DEFS}/creatures/traits.ts`
  const QUALITES = `${DEFS}/objets/qualities.ts`
  const SYMPTOMES = `${DEFS}/sante/symptoms.ts`
  const DATA = 'src/data'

  function abandon(msg) {
    console.error(`${OUTIL} — ${msg}`)
    process.exit(1)
  }
  const ancre = (p, quoi) => {
    if (!existsSync(p)) abandon(`${quoi} : \`${p}\` introuvable (renommé/supprimé ?)`)
    return p
  }
  const plat = (s) => s.replace(/\s+/g, ' ').trim().replaceAll('|', '\\|')
  for (const p of [FLOWCORE, CHARGES, CONSTANTES, DECLENCHEURS, FABRIQUE, TRIGGERS, TRAUMA, CAPS, OBJETS, DEFS, TRAITS, QUALITES]) ancre(p, 'source du générateur')

  const ligne = (sf, pos) => sf.getLineAndCharacterOfPosition(pos).line + 1

  /** Déclaration NOMMÉE d'un fichier : son site (`fichier:ligne`) et la 1re phrase de son JSDoc. */
  function declaration(fichier, nom) {
    const { text, sf } = loadSource(fichier)
    let noeud
    const visite = (n) => {
      if ((ts.isFunctionDeclaration(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isVariableDeclaration(n)) && n.name && ts.isIdentifier(n.name) && n.name.text === nom) noeud = n
      n.forEachChild(visite)
    }
    sf.forEachChild(visite)
    if (!noeud) abandon(`\`${nom}\` introuvable dans \`${fichier}\` (renommé/déplacé ?)`)
    const porteur = ts.isVariableDeclaration(noeud) ? noeud.parent.parent : noeud
    const doc = jsdocBody(text.slice(porteur.getFullStart(), porteur.getStart(sf)))
    return { nom, fichier, l: ligne(sf, noeud.name.getStart(sf)), site: `${fichier}:${ligne(sf, noeud.name.getStart(sf))}`, role: doc ? plat(firstSentence(doc)) : null, noeud, sf, text }
  }

  // ── Les trois canaux : leur LECTEUR réel ─────────────────────────────────────────────────────────

  const PASSIF = declaration(TRAUMA, 'passiveMods')
  const DECLENCHE = declaration(TRIGGERS, 'fireTriggers')
  const CAPACITE = declaration(CAPS, 'hasCapability')
  const CAP_ITEM = declaration(CAPS, 'itemCapability')
  const CAP_TRAIT = declaration('src/engine/traits/dispatch.ts', 'traitCapability')
  const TRAIT_PORTEUR = declaration('src/engine/traits/dispatch.ts', 'traitALaCapacite')
  const HOOKS = declaration('src/noyau/combatHooks.ts', 'CombatHook')

  // ── ANNULATION d'une capacité par un AUTRE trait porté (`suppressesCapabilities`) ─────────────────
  // Le site de lecture est cherché DANS le corps de `traitALaCapacite` : si la clause disparaît, le
  // générateur abandonne plutôt que d'affirmer une annulation qui n'existe plus.
  const SUPPRESSION = (() => {
    const corps = TRAIT_PORTEUR.noeud.body?.getText(TRAIT_PORTEUR.sf)
    if (!corps) abandon(`\`${TRAIT_PORTEUR.nom}\` sans corps dans ${TRAIT_PORTEUR.fichier}`)
    const at = corps.indexOf('suppressesCapabilities')
    if (at < 0) abandon(`\`suppressesCapabilities\` n'est plus lu dans \`${TRAIT_PORTEUR.nom}\` (${TRAIT_PORTEUR.fichier})`)
    const json = ancre(`${DATA}/traits.json`, 'donnée porteuse de `suppressesCapabilities`')
    const data = JSON.parse(readFileSync(json, 'utf8'))
    const entrees = Array.isArray(data) ? data : (data?.entries ?? [])
    const porteurs = entrees.filter((e) => Array.isArray(e?.suppressesCapabilities) && e.suppressesCapabilities.length)
    if (!porteurs.length) abandon(`aucune entrée de \`${json}\` ne porte \`suppressesCapabilities\` — le canal n'est plus exercé`)
    return {
      site: `${TRAIT_PORTEUR.fichier}:${ligne(TRAIT_PORTEUR.sf, TRAIT_PORTEUR.noeud.body.getStart(TRAIT_PORTEUR.sf) + at)}`,
      json,
      n: porteurs.length,
      exemple: porteurs[0],
    }
  })()

  // ── INDICE numérique d'une qualité : porté par l'INSTANCE, pas par la capacité ────────────────────
  const INDICE_RUNTIME = declaration('src/engine/qualities/dispatch.ts', 'resolveQualities')
  const INDICE_TYPE = declaration('src/engine/objetPossede.ts', 'QualityInstance')
  if (!INDICE_RUNTIME.noeud.body?.getText(INDICE_RUNTIME.sf).includes('indice: q.value'))
    abandon(`\`${INDICE_RUNTIME.nom}\` ne dérive plus l'Indice de \`QualityInstance.value\` (${INDICE_RUNTIME.fichier})`)
  /** Les variantes littérales de `QualityInstance` (union exclusive Indice | majoration), le membre `nom` typé autrement que `never`. */
  const variantes = (ts.isUnionTypeNode(INDICE_TYPE.noeud.type) ? INDICE_TYPE.noeud.type.types : [INDICE_TYPE.noeud.type]).filter(ts.isTypeLiteralNode)
  const champ = (nom) => variantes.flatMap((v) => v.members).find((m) => m.name?.getText(INDICE_TYPE.sf) === nom && m.type?.kind !== ts.SyntaxKind.NeverKeyword)
  if (!champ('value')) abandon(`\`QualityInstance\` n'a plus de champ \`value\` (${INDICE_TYPE.fichier})`)
  const MAJORATION = champ('majoration')
  if (!MAJORATION) abandon(`\`QualityInstance\` n'a plus de variante \`majoration\` (${INDICE_TYPE.fichier})`)
  const MAJORATION_SITE = `${INDICE_TYPE.fichier}:${ligne(INDICE_TYPE.sf, MAJORATION.name.getStart(INDICE_TYPE.sf))}`
  const FUSION_MUNITION = declaration('src/engine/items/munitions.ts', 'weaponWithAmmo')
  if (!FUSION_MUNITION.noeud.body?.getText(FUSION_MUNITION.sf).includes('q.majoration'))
    abandon(`\`${FUSION_MUNITION.nom}\` ne lit plus \`majoration\` (${FUSION_MUNITION.fichier})`)

  // ── `EffectTrigger` / `EffectTargeting` / `TriggeredEffect` ──────────────────────────────────────

  const { text: MC_SRC, sf: MC_SF } = loadSource(DECLENCHEURS)

  const TRIGGER_U = readSchemaUnionMembers(MC_SF, MC_SRC, 'effectTriggerSchema', OUTIL)
  const TRIGGERS_LIST = TRIGGER_U.rows.map((m) => ({ nom: m.name, note: m.role ? plat(m.role) : null }))
  if (TRIGGERS_LIST.length < 10) abandon(`moins de 10 déclencheurs lus dans \`effectTriggerSchema\` — l'énumération a dérivé`)
  const LIGNE_TRIGGER = ligne(MC_SF, TRIGGER_U.decl.name.getStart(MC_SF))

  const CIBLAGE_U = readSchemaUnionMembers(MC_SF, MC_SRC, 'effectTargetingSchema', OUTIL)
  const CIBLAGES = CIBLAGE_U.rows.map((m) => plat(m.texte))
  const LIGNE_CIBLAGE = ligne(MC_SF, CIBLAGE_U.decl.name.getStart(MC_SF))

  const EFFET = (() => {
    const d = declaration(FLOWCORE, 'TriggeredEffect')
    const fabrique = declaration(FABRIQUE, 'effetDeclencheSur')
    const champs = []
    /** Les membres d'une liste de nœuds (`props`), leur JSDoc lue entre le membre précédent et lui. */
    const lire = (props, sf, text, nomDe, typeDe) => {
      let prevEnd = props.pos
      for (const m of props) {
        const nom = nomDe(m)
        if (nom) {
          const doc = jsdocBody(text.slice(prevEnd, m.getStart(sf)))
          champs.push({ nom, type: typeDe(m), role: doc ? plat(firstSentence(doc)) : null })
        }
        prevEnd = m.getEnd()
      }
    }
    let objet
    const cherche = (n) => {
      if (objet) return
      if (ts.isCallExpression(n) && n.expression.getText(fabrique.sf) === 'z.strictObject' && n.arguments[0] && ts.isObjectLiteralExpression(n.arguments[0])) objet = n.arguments[0]
      else n.forEachChild(cherche)
    }
    cherche(fabrique.noeud)
    if (!objet) abandon(`\`effetDeclencheSur\` ne déclare plus son \`z.strictObject\` dans ${FABRIQUE}`)
    lire(objet.properties, fabrique.sf, fabrique.text,
      (m) => (ts.isPropertyAssignment(m) || ts.isShorthandPropertyAssignment(m)) && m.name ? m.name.getText(fabrique.sf) + (m.getText(fabrique.sf).endsWith('.optional()') ? '?' : '') : null,
      (m) => plat(ts.isPropertyAssignment(m) ? m.initializer.getText(fabrique.sf) : m.name.getText(fabrique.sf)))
    const ajoutes = ts.isIntersectionTypeNode(d.noeud.type) ? d.noeud.type.types.filter(ts.isTypeLiteralNode) : []
    for (const t of ajoutes) {
      lire(t.members, d.sf, d.text,
        (m) => ts.isPropertySignatureDeclaration(m) ? m.name.getText(d.sf) + (m.postfixToken?.kind === ts.SyntaxKind.QuestionToken ? '?' : '') : null,
        (m) => (m.type ? plat(m.type.getText(d.sf)) : '—'))
    }
    if (!champs.length) abandon(`\`TriggeredEffect\` sans champ lisible (${FABRIQUE}, ${FLOWCORE})`)
    return { ...d, champs }
  })()

  // ── Les KINDS réunis par `effectSourcesOf` — lus dans l'ORDRE du code ────────────────────────────

  const SOURCES = (() => {
    const d = declaration('src/noyau/triggeredEffects.ts', 'effectSourcesOf')
    const corps = d.noeud.body?.getText(d.sf)
    if (!corps) abandon(`\`effectSourcesOf\` sans corps dans ${TRIGGERS}`)
    const kinds = []
    for (const m of corps.matchAll(/\{\s*kind:\s*'([a-z]+)'/g)) if (!kinds.includes(m[1])) kinds.push(m[1])
    if (kinds.length < 4) abandon(`moins de 4 kinds de source lus dans \`effectSourcesOf\` (${TRIGGERS}) — l'énumérateur a changé de forme`)
    return { ...d, kinds }
  })()

  // ── Interfaces de CAPACITÉS : nombre de drapeaux, mesuré ─────────────────────────────────────────

  const CAPACITES = [
    ['TraitCapabilities', TRAITS],
    ['QualityCapabilities', QUALITES],
    ['ItemCapabilities', OBJETS],
    ['SymptomCapabilities', SYMPTOMES],
  ].map(([n, fichier]) => {
    const d = declaration(fichier, n)
    if (ts.isInterfaceDeclaration(d.noeud)) return { ...d, drapeaux: d.noeud.members.filter(ts.isPropertySignatureDeclaration).length }
    const schema = schemaInfere(d.noeud, d.sf)
    const champs = schema && champsDuSchemaObjet(d.sf, schema)
    if (!champs) abandon(`\`${n}\` n'est ni une interface ni l'inférence d'un schéma objet de \`${fichier}\``)
    return { ...d, drapeaux: champs.length }
  })

  // ── Documents PORTEURS, par canal — def zod + population réelle ──────────────────────────────────

  const CANAUX = [
    // « contient passive », pas « finit par » : le canal peut être INDEXÉ (`passiveBySeverity`, une liste
    // par palier de sévérité — LDB 20 l.151/164).
    { cle: 'passive', libelle: '`passive`', test: (k) => /passive/i.test(k) },
    { cle: 'effects', libelle: '`effects`', test: (k) => k === 'effects' || k === 'onHitEffects' },
    { cle: 'capabilities', libelle: '`capabilities`', test: (k) => k === 'capabilities' },
  ]

  const PORTEURS = (() => {
    const out = new Map(CANAUX.map((c) => [c.cle, []]))
    for (const f of modulesDeDefs(DEFS)) {
      const chemin = `${DEFS}/${f}`
      const { sf, text } = loadSource(chemin)
      const fichierJson = text.match(/export const file = '([^']+)'/)?.[1]
      if (!fichierJson) continue
      let appel
      const visite = (n) => {
        if (ts.isCallExpression(n) && n.expression.getText(sf) === 'document') appel = n
        n.forEachChild(visite)
      }
      sf.forEachChild(visite)
      if (!appel) continue
      let champs = appel.arguments[2]
      if (champs && ts.isIdentifier(champs)) {
        const nom = champs.text
        sf.forEachChild((n) => {
          if (!ts.isVariableStatement(n)) return
          for (const d of n.declarationList.declarations) {
            if (ts.isIdentifier(d.name) && d.name.text === nom && d.initializer && ts.isObjectLiteralExpression(d.initializer)) champs = d.initializer
          }
        })
      }
      if (!champs || !ts.isObjectLiteralExpression(champs)) continue
      const cles = champs.properties.filter(ts.isPropertyAssignment).map((p) => p.name.getText(sf).replace(/^['"]|['"]$/g, ''))
      for (const c of CANAUX) {
        const miennes = cles.filter(c.test)
        if (miennes.length) out.get(c.cle).push({ def: chemin, json: `${DATA}/${fichierJson}`, cles: miennes })
      }
    }
    return out
  })()

  /** Entrées d'un dataset qui exercent RÉELLEMENT l'un des champs (tableau non vide, ou objet peuplé). */
  function population(json, cles) {
    if (!existsSync(json)) return null
    const data = JSON.parse(readFileSync(json, 'utf8'))
    const entrees = Array.isArray(data) ? data : Array.isArray(data?.entries) ? data.entries : []
    const exerce = (v) => (Array.isArray(v) ? v.length > 0 : v != null && typeof v === 'object' && Object.keys(v).length > 0)
    return { total: entrees.length, n: entrees.filter((e) => cles.some((k) => exerce(e?.[k]))).length }
  }
  const PORTEURS_MESURES = new Map(
    CANAUX.map((c) => [c.cle, PORTEURS.get(c.cle).map((p) => ({ ...p, pop: population(p.json, p.cles) })).filter((p) => p.pop)]),
  )
  for (const c of CANAUX) {
    if (!PORTEURS_MESURES.get(c.cle).length) abandon(`aucun document porteur mesuré pour le canal ${c.cle} — le scan des defs a dérivé`)
  }

  // ── Gardes ───────────────────────────────────────────────────────────────────────────────────────

  function intituleGarde(p) {
    const m = readFileSync(p, 'utf8').match(/describe\(\s*(['"`])([\s\S]*?)\1/)
    if (!m) abandon(`\`${p}\` n'expose plus de \`describe('…')\``)
    return plat(m[2])
  }
  const GARDES = [
    'src/data/defs-migrated.test.ts',
    'src/data/data-wellformed.test.ts',
    'src/engine/trauma.test.ts',
    'src/noyau/triggered-effects.hors-store.test.ts',
    'src/combat-hardcode-guard.test.ts',
  ].map((p) => ancre(p, 'garde citée par le doc — corriger la liste plutôt que la laisser mentir'))
  const GARDES_MESUREES = GARDES.map((p) => ({ p, quoi: intituleGarde(p) }))

  // ── Rendu ────────────────────────────────────────────────────────────────────────────────────────

  const tablePorteurs = (cle) =>
    tableauMarkdown(['Document', 'Champ(s)', 'Def', 'Entrées porteuses'], PORTEURS_MESURES.get(cle).map((p) => [`\`${p.json}\``, `${p.cles.map((k) => `\`${k}\``).join(', ')}`, `\`${p.def}\``, `${p.pop.n} / ${p.pop.total}`]))

  const out = `# Ajouter une mécanique à une entité (trait, talent, qualité, mutation, maladie, atout…)

> ⚠️ Fichier GÉNÉRÉ par \`node scripts/docs/build-mecanique.mjs\` (\`npm run docs:mecanique\`) — NE PAS ÉDITER À LA MAIN.

**Périmètre mesuré / angles morts** — sont DÉRIVÉS à chaque génération : le SITE réel du lecteur de
chaque canal (\`${PASSIF.site}\`, \`${DECLENCHE.site}\`, \`${CAPACITE.site}\`), les
${TRIGGERS_LIST.length} membres d'\`EffectTrigger\` et les ${CIBLAGES.length} formes d'\`EffectTargeting\`
(lus à leurs schémas, \`${DECLENCHEURS}\`), les ${EFFET.champs.length} champs de \`TriggeredEffect\`, les ${SOURCES.kinds.length} kinds
de source réunis par \`effectSourcesOf\`, les ${CAPACITES.length} types de capacités et leur nombre de
drapeaux, les documents PORTEURS de chaque canal (def zod + population réelle du \`.json\`), le site
de l'annulation \`suppressesCapabilities\` avec ses porteurs, les trois sites de l'Indice de qualité,
et le site de \`${HOOKS.nom}\`.
**Angles morts** : le catalogue des \`GameOp\` et des \`Condition\` n'est pas repris ici — source
unique \`docs/vocabulaire-mecanique.md\` ; le détail du canal PASSIF (annulation, combinaison,
collecteur) vit dans \`docs/systeme-passifs.md\` ; le scan des defs ne voit qu'un champ déclaré au
PREMIER niveau du document (un champ niché dans un sous-objet lui échappe) ; le critère de décision,
la frontière donnée/machinerie et les recettes sont de l'ÉDITORIAL fixé dans le script.

Toute mécanique — trait de créature, talent, atout d'arme/armure, mutation, symptôme de maladie,
État — s'exprime dans **UN des 3 canaux** ci-dessous, jamais un type ad hoc.

## 0. Les 3 canaux

${tableauMarkdown(['Canal', 'Ce qu’il porte', 'Lu par'], [
      { c: '`passive: OpPassive[]`', porte: 'modificateur CONTINU, sans déclencheur', lu: PASSIF },
      { c: '`effects: TriggeredEffect[]`', porte: 'effet sur ÉVÉNEMENT (à la touche, en fin de Round…)', lu: DECLENCHE },
      { c: '`capabilities`', porte: 'capacité IRRÉDUCTIBLE que le moteur INTERROGE (un drapeau, ou le paramètre fixe de la règle ; jamais de formule ni d’Indice)', lu: CAPACITE },
    ].map((r) => [`${r.c}`, `${r.porte}`, `\`${r.lu.nom}\` (\`${r.lu.site}\`)`]))}

Chaque champ est du **\`GameOp[]\`** ou du **\`TriggeredEffect[]\`** — jamais un type propre à
l'entité. Si un besoin ne rentre dans aucune op existante, on **étend le vocabulaire**, on n'invente
jamais un champ parallèle ni un chemin de code par nom d'entité. Le catalogue des ops et des
Conditions qui EXISTENT est \`docs/vocabulaire-mecanique.md\` : le lire AVANT de conclure à un manque.

## 1. Choisir le canal

> « Un designer pourrait-il vouloir une version DIFFÉRENTE de ça, attachée à un monstre / un objet /
> un sort / un État précis, éditable au Codex ? » — OUI → **donnée** (\`passive\`/\`effects\`/
> \`capabilities\`). NON, même règle universelle pour tous → **machinerie** (hooks de Round, qui ne
> nomment AUCUNE entité).

Une fois qu'on sait que c'est de la donnée :

- **un déclencheur nommé** (« à la touche », « en fin de Round », « quand elle tue ») → \`effects\` ;
- **continu, sans déclencheur** (bonus de Caractéristique, malus de Test, modif de Mouvement, PA) →
  \`passive\` ;
- **un drapeau que le moteur doit pouvoir INTERROGER**, sans valeur numérique, qui pilote une branche
  de résolution / d'IA / de build → \`capabilities\`.

« Difficile à exprimer » n'autorise **jamais** un repli en machinerie ni un champ ad hoc — c'est le
signal qu'il faut étendre le vocabulaire.

## 2. Canal \`passive\` — le continu

Le même vocabulaire d'ops que les sorts. Le collecteur UNIQUE est \`${PASSIF.nom}\`
(\`${PASSIF.site}\`) ; **ne jamais lire un champ typé d'origine** dans un consommateur — toujours
passer par ses helpers d'extraction. Détail complet (profils d'annulation, combinaison, branches du
collecteur) : \`docs/systeme-passifs.md\`.

Documents porteurs :

${tablePorteurs('passive')}

## 3. Canal \`effects\` — le déclenché

Un \`TriggeredEffect\` (\`${EFFET.site}\`) est un Flow d'ops appliqué à \`on\` quand \`trigger\` se
produit — le MÊME Flow que les sorts, jamais un handler en dur par nom d'entité.

${tableauMarkdown(['Champ', 'Schéma ou type', 'Rôle (JSDoc)'], EFFET.champs.map((c) => [`\`${c.nom}\``, `\`${c.type}\``, `${c.role ?? '—'}`]))}

### Les ${TRIGGERS_LIST.length} déclencheurs (\`EffectTrigger\`, \`effectTriggerSchema\`, \`${DECLENCHEURS}:${LIGNE_TRIGGER}\`)

${TRIGGERS_LIST.map((t) => `\`${t.nom}\``).join(' · ')}

${TRIGGERS_LIST.filter((t) => t.note).length ? `${tableauMarkdown(['Déclencheur', 'Ce que le JSDoc en dit'], TRIGGERS_LIST.filter((t) => t.note).map((t) => [`\`${t.nom}\``, `${t.note}`]))}\n` : ''}
### Les ${CIBLAGES.length} formes de ciblage (\`EffectTargeting\`, \`effectTargetingSchema\`, \`${DECLENCHEURS}:${LIGNE_CIBLAGE}\`)

${CIBLAGES.map((c) => `- \`${c}\``).join('\n')}

### Le dispatcher unique — \`${DECLENCHE.nom}\`

\`${DECLENCHE.nom}\` (\`${DECLENCHE.site}\`) est le **SEUL** point d'entrée pour jouer les effets
déclenchés d'un combattant. Il réunit ses sources via \`${SOURCES.nom}\` (\`${SOURCES.site}\`), qui
énumère aujourd'hui **${SOURCES.kinds.length} kinds** dans un ordre FIGÉ (déroulé RNG déterministe) :
${SOURCES.kinds.map((k) => `\`${k}\``).join(' → ')}.

**Ajouter une source de déclenché = l'ajouter dans \`${SOURCES.nom}\`**, jamais un chemin de dispatch
parallèle. C'est là, et nulle part ailleurs, que se lit la liste des porteurs reconnus.

Documents porteurs :

${tablePorteurs('effects')}

## 4. Canal \`capabilities\` — l'irréductible

Réservé à ce que le moteur **interroge** (résolution, IA, psychologie, build, artisanat), SANS
formule ni déclencheur : un booléen qui ouvre une branche de code, ou le paramètre typé que cette
branche lit (voir ci-dessous).

${tableauMarkdown(['Type', 'Site', 'Capacités déclarées'], CAPACITES.map((c) => [`\`${c.nom}\``, `\`${c.site}\``, `${c.drapeaux}`]))}

Lecture — un seul point d'entrée par portée, chaque canal restant disjoint par nom de capacité :

${tableauMarkdown(['Lecteur', 'Site', 'Portée'], [CAP_TRAIT, CAP_ITEM, CAPACITE].map((c) => [`\`${c.nom}\``, `\`${c.site}\``, `${c === CAP_TRAIT ? 'par trait' : c === CAP_ITEM ? 'par objet' : 'agrégat cross-source, par personnage'}`]))}

### Une capacité peut être ANNULÉE par un autre trait porté

\`suppressesCapabilities\` (lu par \`${TRAIT_PORTEUR.nom}\`, \`${SUPPRESSION.site}\`) : un trait déclare
les capacités qu'il annule chez **les autres traits du même porteur** — la résolution rend \`false\`
même si un second trait la déclare. C'est de la DONNÉE, jamais un chemin de code par nom de trait :
${SUPPRESSION.n} entrée(s) de \`${SUPPRESSION.json}\` l'exercent, dont \`${SUPPRESSION.exemple.id}\`
(« ${plat(SUPPRESSION.exemple.label)} ») qui annule \`${SUPPRESSION.exemple.suppressesCapabilities.join('`, `')}\`.

### Une capacité porte le paramètre FIXE de sa règle, jamais l'Indice

Une capacité dit qu'une mécanique s'applique et, quand la règle fixe un paramètre qui vaut pour tout
porteur (une liste d'États, un malus, un dé), elle le porte sous le type que son schéma déclare. Ce qui
varie d'un porteur à l'autre, l'INDICE (Salve N, Protectrice N, Solide N…), vit sur l'INSTANCE portée par l'objet — \`${INDICE_TYPE.nom}.value\` (\`${INDICE_TYPE.site}\`), que le
dispatcher runtime expose sous \`indice\` (\`${INDICE_RUNTIME.nom}\`, \`${INDICE_RUNTIME.site}\`).
Une qualité de munition peut porter, au lieu d'un Indice, une \`majoration\` (« +N »,
\`${MAJORATION_SITE}\`) : la fusion \`${FUSION_MUNITION.nom}\` (\`${FUSION_MUNITION.site}\`) rend
alors à l'arme tirée une instance dont la \`value\` vaut l'Indice de la même qualité de l'arme + N
(N si l'arme ne la porte pas).
Le runtime ne parse jamais un libellé (« Solide 3 »). N'ajoute donc **jamais** un drapeau numéroté
(\`salve3\`) : la capacité dit la règle, l'Indice se lit sur l'instance.

Au Codex, \`capabilities\` n'a **pas** de widget dédié : il retombe dans le formulaire générique
inféré, qui projette l'objet en sous-champs (une case à cocher par booléen).

Documents porteurs :

${tablePorteurs('capabilities')}

## 5. Éditer dans le Compendium

Le formulaire d’atelier lit le schéma du document. Pour \`passive\` et les opérations au sein d’un
\`effects[].flow\`, le sélecteur propose les charges déclarées au nœud \`gameOpSchema\`. Les champs
de la variante choisie et les choix de références proviennent des mêmes nœuds qui valident la saisie.
\`capabilities\` s’édite par les cases du formulaire générique.

Pour étendre le vocabulaire, déclare la charge stricte dans \`${CHARGES}\` et compose ses
références avec les primitives de la grammaire. \`OP_DEFS\` rassemble les charges et alimente
\`docs/vocabulaire-mecanique.md\`. Le moteur et le formulaire lisent ce contrat. Le libellé, la famille, la
polarité et la mesure de l’op se déclarent ensemble dans le module de son domaine, à côté de
\`${CONSTANTES}\` : une op sans constantes ne compile pas. Sa
phrase au joueur est le texte \`codex.op.<op>\`, ses trous au nom des champs de l’op, ou, quand un champ est une référence, un choix ou
une formule à rédiger, une fonction de \`src/noyau/codex/mots/ops/\` : une op sans phrase ne compile pas.

## 6. Frontière donnée / machinerie

- **Donnée** = tout ce qu'un designer voudrait pouvoir varier par entité, éditable au Codex →
  \`passive\` / \`effects\` / \`capabilities\`.
- **Machinerie** = les règles UNIVERSELLES de l'arène, qui ne nomment AUCUNE entité (décrément des
  durées, ré-ordonnancement d'initiative, purge des invocations…) — elles se déclarent en
  \`${HOOKS.nom}\` (\`${HOOKS.site}\`) dans la table \`crochetsDeCombat\`, la forme unique des hooks de combat.
- Un hook qui teste un id d'entité en dur est une **dette démasquée** : il doit migrer vers les
  \`effects\`/\`passive\` de l'entité nommée et disparaître de la table des hooks. La garde qui le fait
  rougir est listée ci-dessous.
- La doctrine complète (et ses cas jugés) vit dans \`docs/combat-events-coherence.md\`.

## 7. Recettes

- **Modificateur de profil sur un trait** : Codex → le trait → \`passive\` → \`+\` une op de
  modificateur. Le formulaire propose ses champs d’après la charge déclarée.
- **Effet « à la touche » sur un Atout d'arme** : Codex → la qualité → \`effects\` → une entrée dont
  le \`trigger\` est le déclencheur voulu et le \`flow\` la conséquence.
- **Capacité irréductible sur un trait** : Codex → le trait → \`capabilities\` → la case ; puis
  ajouter la LECTURE (\`${CAP_TRAIT.nom}\`) au site qui en a besoin.

## Gardes

${tableauMarkdown(['Garde', 'Ce qu’elle verrouille (son propre `describe`)'], GARDES_MESUREES.map((g) => [`\`${g.p}\``, `${g.quoi}`]))}
`
  return {
    out,
    path: 'docs/ajouter-une-mecanique.md',
    staleMsg:
      'docs:mecanique — docs/ajouter-une-mecanique.md est PÉRIMÉ (diverge de src/engine/flowCore.ts, src/noyau/declenchement.ts, src/engine/trauma.ts, src/engine/capabilities.ts, des defs, ou du script).',
    rerunMsg: '  → relancer `npm run docs:mecanique` (dérivé jamais commité, #2203).',
    okMsg: 'docs:mecanique — OK (docs/ajouter-une-mecanique.md à jour)',
    writeMsg: `docs/ajouter-une-mecanique.md — ${TRIGGERS_LIST.length} déclencheurs, ${SOURCES.kinds.length} kinds de source, ${CAPACITES.length} types de capacités, ${GARDES_MESUREES.length} gardes.`,
  }
}

/** Contrat `rendre()` de `GENERATORS` (scripts/docs/build-all.mjs) : cible → texte, sans écrire. */
export function rendre() {
  const { path, out } = rendu()
  return new Map([[path, out]])
}

export function* produire() {
  yield rendu()
}

if (import.meta.main) await lancerDepuisCLI(import.meta, produire)
