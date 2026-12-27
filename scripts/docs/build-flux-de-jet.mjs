/**
 * Génère docs/ajouter-un-flux-de-jet.md — la recette d'ajout d'un flux de jet différé
 * (« une situation = une modale »).
 *
 * Part FACTUELLE, DÉRIVÉE à chaque génération :
 *  - le CYCLE : les membres de `VERBES_DE_JET`, d'où `RollVerb` se dérive (`src/noyau/flowVerbs.ts`) ;
 *  - le REGISTRE : chaque entrée de `FLOW_VERBS` (kind, verbes, porteur du jet ou `pidIsActor`,
 *    actions de résolution), confrontée à `FLOWS` (`src/noyau/rollFlowSpecs.ts`) et au
 *    registre des modales (`src/noyau/modalArbiter.ts`) ;
 *  - les FABRIQUES et LENTILLES partagées à réutiliser, avec leur site réel ;
 *  - les ATOMES obligatoires, lus dans la garde anti-dérive elle-même ;
 *  - les GARDES : chemin ancré + intitulé de leur `describe(...)`.
 * La part ÉDITORIALE (étapes de la recette, interdits) vit ICI, en dur.
 *
 * Le lanceur des dérivés applique le mode `--check` en CLI et depuis `build-all.mjs`.
 *
 *   node scripts/docs/build-flux-de-jet.mjs
 */
import { readFileSync, existsSync } from 'node:fs'
import * as ts from 'typescript/ast'
import { loadSource, firstSentence, jsdocBody } from './lib/jsdocUnion.mjs'
import { lancerDepuisCLI } from './lib/ecriture-derives.mjs'
import { tableauMarkdown } from './lib/tableauMarkdown.mjs'

/** Le corps rendu et les messages du lanceur, sans rien écrire. */
function rendu() {
  const OUTIL = 'build-flux-de-jet'
  const VERBS = 'src/noyau/flowVerbs.ts'
  const SPECS = 'src/noyau/rollFlowSpecs.ts'
  const FACTORY = 'src/noyau/rollFlowFactory.ts'
  const ARBITER = 'src/noyau/modalArbiter.ts'
  const DRIFT = 'src/rollflow-no-drift.test.ts'

  function abandon(msg) {
    console.error(`${OUTIL} — ${msg}`)
    process.exit(1)
  }
  const ancre = (p, quoi) => {
    if (!existsSync(p)) abandon(`${quoi} : \`${p}\` introuvable (renommé/supprimé ?)`)
    return p
  }
  const plat = (s) => s.replace(/\s+/g, ' ').trim().replaceAll('|', '\\|')
  for (const p of [VERBS, SPECS, FACTORY, ARBITER, DRIFT]) ancre(p, 'source du générateur')

  const ligne = (sf, pos) => sf.getLineAndCharacterOfPosition(pos).line + 1

  const { text: V_SRC, sf: V_SF } = loadSource(VERBS)
  const { sf: S_SF } = loadSource(SPECS)

  // ── Le CYCLE : `VERBES_DE_JET` (d'où `RollVerb` se dérive) + son JSDoc ─────────────────────────────

  const CYCLE = (() => {
    let decl
    V_SF.forEachChild((n) => {
      if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations) if (ts.isIdentifier(d.name) && d.name.text === 'VERBES_DE_JET') decl = { n, d }
    })
    const init = decl?.d.initializer
    const tuple = init && ts.isAsExpression(init) ? init.expression : init
    if (!tuple || !ts.isArrayLiteralExpression(tuple)) abandon(`\`VERBES_DE_JET\` n'est plus un tuple littéral dans ${VERBS}`)
    const doc = jsdocBody(V_SRC.slice(decl.n.getFullStart(), decl.n.getStart(V_SF)))
    return {
      verbes: tuple.elements.filter(ts.isStringLiteral).map((t) => t.text),
      note: doc ? plat(firstSentence(doc)) : null,
      l: ligne(V_SF, decl.d.name.getStart(V_SF)),
    }
  })()
  if (CYCLE.verbes.length < 5) abandon(`moins de 5 verbes lus dans \`VERBES_DE_JET\` — le cycle a dérivé`)

  // ── Le REGISTRE : `FLOW_VERBS`, entrée par entrée ────────────────────────────────────────────────

  /** Objet littéral d'un `export const NOM = { … }` (avec ou sans `as const`/`satisfies`), ou passé seul à une
   *  fabrique (`paresseux({ … })`, src/noyau/rollFlowSpecs.ts). */
  function objetExporte(sf, nom, chemin) {
    let init
    sf.forEachChild((n) => {
      if (!ts.isVariableStatement(n)) return
      for (const d of n.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || d.name.text !== nom) continue
        const deballer = (x) => {
          while (x && (ts.isAsExpression(x) || ts.isSatisfiesExpression?.(x) || ts.isParenthesizedExpression(x))) x = x.expression
          return x
        }
        let e = deballer(d.initializer)
        if (e && ts.isCallExpression(e) && e.arguments.length === 1) e = deballer(e.arguments[0])
        init = e
      }
    })
    if (!init || !ts.isObjectLiteralExpression(init)) abandon(`\`${nom}\` n'est plus un objet littéral dans ${chemin}`)
    return init
  }

  const FLUX = objetExporte(V_SF, 'FLOW_VERBS', VERBS).properties.filter(ts.isPropertyAssignment).map((p) => {
    const src = p.initializer.getText(V_SF)
    const lire = (re) => src.match(re)?.[1] ?? null
    const liste = (cle) => {
      const m = src.match(new RegExp(`${cle}:\\s*\\[([^\\]]*)\\]`))
      return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : []
    }
    return {
      cle: p.name.getText(V_SF).replace(/^['"]|['"]$/g, ''),
      kind: lire(/kind:\s*'(\w+)'/),
      verbes: liste('verbs'),
      porteur: (() => {
        const pend = lire(/pending:\s*'(\w+)'/)
        const champ = lire(/field:\s*'(\w+)'/)
        return pend && champ ? `\`${pend}.${champ}\`` : null
      })(),
      pidIsActor: lire(/pidIsActor:\s*(\w+)/),
      l: ligne(V_SF, p.getStart(V_SF)),
    }
  })
  if (FLUX.length < 10) abandon(`moins de 10 flux lus dans \`FLOW_VERBS\` (${VERBS}) — le registre a dérivé`)

  const CLES_FLOWS = new Set(objetExporte(S_SF, 'FLOWS', SPECS).properties.filter((p) => p.name).map((p) => p.name.getText(S_SF).replace(/^['"]|['"]$/g, '')))
  const manquants = FLUX.filter((f) => !CLES_FLOWS.has(f.cle)).map((f) => f.cle)
  if (manquants.length) abandon(`flux sans handler dans \`FLOWS\` : ${manquants.join(', ')} — la garde d'exhaustivité a-t-elle sauté ?`)

  // ── Registre des MODALES : quelles clés y sont déclarées, et sous quelle politique de Cadence ─────

  const { sf: A_SF } = loadSource(ARBITER)
  const MODAL_KEYS = (() => {
    let arr
    A_SF.forEachChild((n) => {
      if (!ts.isVariableStatement(n)) return
      for (const d of n.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || d.name.text !== 'MODAL_DEFS') continue
        let e = d.initializer
        while (e && (ts.isAsExpression(e) || ts.isSatisfiesExpression?.(e) || ts.isParenthesizedExpression(e))) e = e.expression
        if (e && ts.isArrayLiteralExpression(e)) arr = e
      }
    })
    if (!arr) abandon(`\`MODAL_DEFS\` n'est plus un tableau littéral dans ${ARBITER}`)
    const m = new Map()
    for (const el of arr.elements) {
      if (!ts.isObjectLiteralExpression(el)) continue
      const src = el.getText(A_SF)
      const cle = src.match(/key:\s*'([^']+)'/)?.[1]
      if (!cle) continue
      m.set(cle, src.match(/mode:\s*'(\w+)'/)?.[1] ?? null)
    }
    if (!m.size) abandon(`aucune modale lisible dans \`MODAL_DEFS\` (${ARBITER})`)
    return m
  })()

  // ── Fabriques et LENTILLES partagées : leur site réel ─────────────────────────────────────────────

  /** Déclaration nommée d'un fichier (exportée ou non ; fonction, variable, interface, type, à défaut propriété d'un
   *  objet littéral) : site + 1re phrase de JSDoc. Un nom introuvable arrête la génération : le doc ne nomme aucun fantôme. */
  function site(chemin, nom) {
    const { text, sf } = loadSource(ancre(chemin, `site de \`${nom}\``))
    let decl, prop
    const visite = (n) => {
      if (n.name && ts.isIdentifier(n.name) && n.name.text === nom) {
        if (ts.isFunctionDeclaration(n) || ts.isVariableDeclaration(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) decl ??= n
        else if (ts.isPropertyAssignment(n)) prop ??= n
      }
      n.forEachChild(visite)
    }
    sf.forEachChild(visite)
    const noeud = decl ?? prop ?? abandon(`\`${nom}\` introuvable dans ${chemin} — renommé ou déplacé ?`)
    const porteur = ts.isVariableDeclaration(noeud) ? noeud.parent.parent : noeud
    const doc = jsdocBody(text.slice(porteur.getFullStart(), porteur.getStart(sf)))
    return { nom, site: `${chemin}:${ligne(sf, noeud.name.getStart(sf))}`, role: doc ? plat(firstSentence(doc)) : null }
  }

  const PARTAGES = [
    ['makeRollFlow', FACTORY],
    ['testOutcome', SPECS],
    ['cleanRollOutcome', SPECS],
    ['flatRollLens', SPECS],
    ['resultRollLens', SPECS],
    ['opposedBinaryFlow', SPECS],
    ['creerVerbesDeJet', SPECS],
  ].map(([nom, chemin]) => site(chemin, nom))

  // ── ATOMES obligatoires : lus DANS la garde anti-dérive, pas recopiés ─────────────────────────────

  const ATOMES = (() => {
    const src = readFileSync(DRIFT, 'utf8')
    const m = src.match(/for \(const atom of \[([^\]]*)\]\)/)
    if (!m) abandon(`la liste d'atomes n'est plus lisible dans ${DRIFT} — l'ancrage de ce doc sur sa garde est rompu`)
    const noms = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])
    if (!noms.length) abandon(`liste d'atomes VIDE dans ${DRIFT}`)
    // Chaque atome doit exister dans le module de Tests du moteur — sinon le doc nommerait un fantôme.
    return noms.map((nom) => site('src/engine/tests.ts', nom))
  })()

  // ── Gardes ───────────────────────────────────────────────────────────────────────────────────────

  function intituleGarde(p) {
    const m = readFileSync(p, 'utf8').match(/describe\(\s*(['"`])([\s\S]*?)\1/)
    if (!m) abandon(`\`${p}\` n'expose plus de \`describe('…')\``)
    return plat(m[2])
  }
  const GARDES = [
    'src/noyau/rollFlowWiring.test.ts',
    DRIFT,
    'src/noyau/maneuver-defense-cascade.hors-store.test.ts',
    'src/noyau/jet-owner-vs-spec.test.ts',
    'src/roll-action-label-guard.test.ts',
    'hotes/godot/pont/cascade.hors-store.test.ts',
  ].map((p) => ancre(p, 'garde citée par le doc — corriger la liste plutôt que la laisser mentir'))
  const GARDES_MESUREES = GARDES.map((p) => ({ p, quoi: intituleGarde(p) }))

  // ── Rendu ────────────────────────────────────────────────────────────────────────────────────────

  const MONO = FLUX.filter((f) => f.kind === 'mono')
  const MULTI = FLUX.filter((f) => f.kind === 'multi')
  const SANS_MODALE = FLUX.filter((f) => !MODAL_KEYS.has(f.cle)).map((f) => f.cle)

  const out = `# Ajouter un flux de jet (« une situation = une modale »)

> ⚠️ Fichier GÉNÉRÉ par \`node scripts/docs/build-flux-de-jet.mjs\` (\`npm run docs:flux-de-jet\`) — NE PAS ÉDITER À LA MAIN.

**Périmètre mesuré / angles morts** — sont DÉRIVÉS à chaque génération : les ${CYCLE.verbes.length} membres de
\`VERBES_DE_JET\` (\`${VERBS}:${CYCLE.l}\`), les ${FLUX.length} entrées de \`FLOW_VERBS\` avec leur ligne,
leur type, leurs verbes et leur porteur de jet, la confrontation au
registre des modales (\`${ARBITER}\`, ${MODAL_KEYS.size} clés déclarées), les ${PARTAGES.length}
fabriques/lentilles partagées et les ${ATOMES.length} atomes obligatoires (lus dans la garde
anti-dérive, jamais recopiés), et les ${GARDES_MESUREES.length} gardes avec l'intitulé de leur
\`describe(...)\`. **Angles morts** : ce doc dit COMMENT poser un jet, pas d'où partent les jets
existants (\`docs/registre-jets.md\`). Le contenu d’un résolveur métier (ce que \`jetValider(flux)\` applique) n'est
dérivable d'aucun registre — c'est la règle du jeu ; les interdits et l'ordre des étapes sont de
l'ÉDITORIAL fixé dans le script.

Tout jet différé passe par les verbes du noyau. **La fabrique commune porte la mécanique d'influence**
(Chance, Pacte, Résilience, Résistance) ; chaque flux déclare la forme et la résolution de ses jets.

## 0. Le cycle de vie

Les verbes du cycle sont ceux de \`VERBES_DE_JET\` (\`${VERBS}:${CYCLE.l}\`), d'où se dérive l'union \`RollVerb\` :

${CYCLE.verbes.map((v) => `\`${v}\``).join(' · ')}

${CYCLE.note ? `> ${CYCLE.note}\n` : ''}
Source unique de la plomberie : \`makeRollFlow\` (\`${PARTAGES.find((p) => p.nom === 'makeRollFlow').site}\`).
Elle centralise gardes, dépense de points et re-rendu ; le flux ne fournit que sa forme.
**Le corps de la clôture reste écrit à la main** — ses effets sont la règle métier, pas de la plomberie ;
le geste, lui, est le verbe de jet \`jetValider(flux)\`, jugé sur la fenêtre comme les autres.

## 1. Le registre des flux — \`FLOW_VERBS\`

\`FLOW_VERBS\` (\`${VERBS}\`) est la **SOURCE UNIQUE** du câblage : elle porte, par flux, son type et
le sous-ensemble de verbes qu'il accepte. Un geste de jet est UN verbe du noyau par verbe du cycle,
\`jet<Verbe>(flux, …)\` (\`NOM_DU_VERBE_DE_JET\`, type \`VerbesDeJet\`, qu'\`ActionsDuNoyau\` étend) : le type
de son premier argument se DÉRIVE de la table (\`FluxDuVerbe\`) — ajouter ou retirer un verbe d'un flux est
**bidirectionnel** : un appel qui l'oublie casse \`tsc\`, une frontière (JSON d'un hôte, intention d'un siège) se
le voit refuser, et le dit (\`creerVerbesDeJet\`).
\`FLOWS\` (\`${SPECS}\`) y associe le handler, clé pour clé, avec exhaustivité garantie
(${CLES_FLOWS.size} entrées).

### Flux MONO (${MONO.length})

Un flux mono déclare son **porteur du jet** (\`jetOwner\`) : l'acteur dont les verbes DÉPENSENT les
ressources. C'est obligatoire — aucun repli silencieux sur le propriétaire de la fenêtre.

${tableauMarkdown(['Flux', 'Déclaré', 'Porteur du jet', 'Verbes', 'Modale (`auto`)'], MONO.map((f) => [`\`${f.cle}\``, `\`${VERBS}:${f.l}\``, `${f.porteur ?? '—'}`, `${f.verbes.map((v) => `\`${v}\``).join(', ')}`, `${MODAL_KEYS.has(f.cle) ? `\`${MODAL_KEYS.get(f.cle) ?? '?'}\`` : '—'}`]))}

### Flux MULTI (${MULTI.length})

Un flux multi déclare \`pidIsActor\` (à qui appartient la rangée \`pid\` que vise un geste de jet).

${tableauMarkdown(['Flux', 'Déclaré', '`pidIsActor`', 'Verbes', 'Modale (`auto`)'], MULTI.map((f) => [`\`${f.cle}\``, `\`${VERBS}:${f.l}\``, `${f.pidIsActor ?? '—'}`, `${f.verbes.map((v) => `\`${v}\``).join(', ')}`, `${MODAL_KEYS.has(f.cle) ? `\`${MODAL_KEYS.get(f.cle) ?? '?'}\`` : '—'}`]))}

${SANS_MODALE.length ? `Flux sans clé du même nom dans \`MODAL_DEFS\` : ${SANS_MODALE.map((k) => `\`${k}\``).join(', ')}. Cette comparaison de clés ne dit pas quelle fenêtre héberge un flux.` : 'Tous les flux ont une clé du même nom dans `MODAL_DEFS`.'}

## 2. Réutiliser le flux de la situation

Commencer par la fenêtre et la cascade qui portent la situation. Un Test s'ouvre de deux façons, selon qui le jette :

- **Le groupe choisit qui tente** : un nœud \`test\` de Flow en donnée, joué par \`runFlow\`
  (\`src/noyau/effets/testDuFlux.ts\`), qui ouvre le Test de scène (\`openSkillTest\`) : candidats du groupe, Soutien,
  meilleur proposé, participants réglés par le réglage \`test.participants\`, voie d'un Test « de X ou de Y » par le
  réglage \`test.voie\`. Une étape de cascade qui doit le jouer appelle
  \`runFlow\` depuis son applier (patron : l'applier \`etapeOrientation\` de \`src/noyau/travelPostes.ts\`).
- **L'acteur est déjà fixé** (le héros à son poste, le combattant qui agit) : une étape de la cascade, ci-dessous.

Pour ajouter une étape de Test, un choix ou une conséquence :

1. **L'étape mono à porteur fixé** se construit par \`monoStep\` (\`${site('src/noyau/rollSeam.ts', 'monoStep').site}\`), qui monte
   la ligne par \`rollStep\` ou reçoit celle de \`rollLine\` (\`src/noyau/ligneDeJet.ts\`). \`stake\` déclare l'enjeu,
   \`annulable\` rend l'étape annulable, \`meta.source\` porte l'entité du geste que lit le journal (#5876) et
   \`requireSL\` le seuil de DR exigé. Modèles : \`etapeDeFrenesie\` (\`${site('src/noyau/combat/etapes.ts', 'etapeDeFrenesie').site}\`) et l'étape
   \`liberation\` du verbe \`seRemettre\` (\`${site('src/noyau/combatSlice.ts', 'seRemettre').site}\`).
2. **L'opposition** se fige à l'ouverture dans \`meta.opposed\` (\`OpposedFreeze\`, \`${site('src/noyau/pendings/gels.ts', 'OpposedFreeze').site}\`),
   \`defenderMustWin\` compris quand le jeteur doit l'emporter. \`oppositionDeLEtape\` (\`${site('src/noyau/cascade.ts', 'oppositionDeLEtape').site}\`) la
   résout contre le jet de l'étape par \`resoudreOppositionDeCascade\` (\`${site('src/noyau/cascade.ts', 'resoudreOppositionDeCascade').site}\`). Modèle :
   l'étape \`liberation\` de \`seRemettre\`.
3. **Un Test « de X ou de Y »** est une étape de groupe : \`monoStep\` avec \`groupe\` et \`test\` à plusieurs voies
   (\`VoieDuTest\`, \`${site('src/engine/skills.ts', 'VoieDuTest').site}\`). Les joueurs en règlent la voie par le réglage \`cascade.voie\`
   (\`REGLAGES_DU_JET\`, \`${site('src/noyau/reglagesDuJet.ts', 'REGLAGES_DU_JET').site}\`). Précédent : \`reparateurDuGroupe\` (\`${site('src/noyau/voyageEnMer/reparationDuGroupe.ts', 'reparateurDuGroupe').site}\`).
4. **Un choix avant le Test** est une étape \`choiceStep\` (\`${site('src/noyau/rollSeam.ts', 'choiceStep').site}\`). Précédent :
   \`etapeDeConclusion\` (\`${site('src/noyau/negoceDeCargaison.ts', 'etapeDeConclusion').site}\`).
5. **Le geste ouvre l'étape** par \`ouvrirLEtape\` (\`${site('src/noyau/rollSeam.ts', 'ouvrirLEtape').site}\`), qui tranche seule la surface d'après
   les porteurs de l'étape, pilote immédiat ou fenêtre : le site d'ouverture ne teste aucune surface. Une étape en
   bande ouverte par un geste passe par \`openBand\` (\`${site('src/noyau/rollSeam.ts', 'openBand').site}\`), qui en monte les rangées.
   \`pushMono\`, \`pushChoice\` et \`pushBand\` (\`${site('src/noyau/rollSeam.ts', 'pushBand').site}\`) posent le but \`combat\` en dur : ils
   servent seulement à ajouter une étape à une cascade de combat en cours.
6. **La conséquence** est un applier keyé par le genre de l'étape : le genre se déclare à \`GENRES_D_ETAPE\`
   (\`${site('src/noyau/combat/registre.ts', 'GENRES_D_ETAPE').site}\`) et son corps à \`TABLES.appliers\` (\`${site('src/noyau/combat/registre.ts', 'TABLES').site}\`) du module ; la cascade
   l'appelle par genre (\`applierDe\`, \`${site('src/noyau/cascade.ts', 'applierDe').site}\`). Modèle : \`appliquerLaFrenesie\`
   (\`${site('src/noyau/combat/etapes.ts', 'appliquerLaFrenesie').site}\`).
7. **Un réglage de l'étape** (la voie, les participants, l'issue…) se déclare à plat sous \`REGLAGES_DU_JET.cascade\`,
   une clé par concept, avec sa phase, sa portée et son offre, et se joue par le seul verbe
   \`jetRegler('cascade', reglage, valeur)\`.
8. \`cascade\` porte le jet mono et la validation de l'étape. Les flux \`cascadeEnBande\` et
   \`cascadeTirage\` portent les gestes des rangées et des tirages, respectivement. Ils se valident eux aussi
   par \`jetValider('cascade')\`. Si l'étape héberge déjà un flux dédié, sa clôture passe par
   \`sortirDeLHote\` pour libérer le pending et jouer la suite.

Un flux dédié neuf est refusé (\`.claude/rules/contrat-hote.md\`, fiche \`user-doctrine-un-hote-jamais-duplique\`) ; modifier un flux \`pending…\` existant le
migre sur la cascade (#6639).

## 3. Fabriques et lentilles PARTAGÉES — à réutiliser avant d'écrire une branche

${tableauMarkdown(['Primitive', 'Site', 'Rôle (JSDoc)'], PARTAGES.map((p) => [`\`${p.nom}\``, `\`${p.site}\``, `${p.role ?? '—'}`]))}

Le résolveur d'un flux est **UN SEUL** \`resolve\` pour tous les cas : jet normal (RNG), réussite
forcée par défaut, dé CHOISI par le joueur, et DR imposé par la Résistance. Un flux qui n'expose pas
la capacité correspondante n'offre simplement pas l'influence — les branches sont alors inertes.
La Résilience avant le jet (« au lieu de lancer les dés », LDB 17 l.68) est UN geste du verbe de jet \`jetForcerLaReussite\`
(\`auJetDu\`) : le résolveur forcé se passe du dé quand il le sait, sinon le
jet du flux tombe d'abord puis il est forcé ; aucune modale ne compose ce geste. Un Test opposé déclare
\`perdu\` : sa Résilience reste ouverte sur un jet propre réussi dont l'opposition est perdue.

Un Test opposé résout l'opposition entre les deux jets. Vérifier au Source quelles influences sont ouvertes,
puis laisser le flux exposer les côtés surfaçables. Dans un flux à opposant préjeté, conserver son jet figé
et réévaluer l'opposition après chaque influence sur le jet actif : \`opposedBinaryFlow\` pour le flux
dédié, \`opposedCascadeRoll\` et \`drDuJetDeCascade\` (\`src/noyau/cascade.ts\`) pour la cascade.

## 4. Projection et gestes des hôtes

Le noyau fournit l'ouverture et le refus des gestes par \`fermeturesDeLaFenetre\`
(\`src/noyau/verbesOuverts.ts\`). \`fenetreADessiner\` (\`src/hote/gestes.ts\`) projette les gestes que
transmet le pont Godot. \`hotes/godot/projet/cadres/fenetre_de_jet.tscn\` rend \`fenetre.gestes\` :
la disponibilité des verbes reste dans le noyau. Pour une évolution du contrat, vérifier le parcours
par les gestes du pont. Pour une recette d'écran, suivre la
[règle des étalons Godot](../.claude/rules/ecrans-godot.md).

### Libellés

- Le titre donne le nom de l’action. \`composeRollLabel\` compose « Acteur — Action (Compétence) »
  lorsque le contexte le demande, avec la compétence issue des données du jet. Le nom d’action
  reste un groupe nominal capitalisé, sans tiret long ni parenthèse réservés à la composition.
- La ligne nomme la compétence lancée et affiche la difficulté, choisie ou composée par le noyau.
  \`RollBreakdown.decided\` porte la raison du départage si les DR affichés des deux camps sont
  égaux. Le résolveur fournit la raison avec le verdict.
- Une bande de table précède les bornes par le libellé du dé \`bandeAuDe\`. Le tiret
  demi-cadratin « – » sépare les bornes de table.
- Les références au livre restent dans la source structurée. Le libellé et la consigne du joueur
  ne portent aucune marque de livre.

## 5. Les atomes OBLIGATOIRES

La garde anti-dérive (\`${DRIFT}\`) exige la présence de ces atomes dans le registre des flux — cette
liste est LUE dans la garde, jamais recopiée ici :

${tableauMarkdown(['Atome', 'Site', 'Rôle (JSDoc)'], ATOMES.map((a) => [`\`${a.nom}\``, `\`${a.site}\``, `${a.role ?? '—'}`]))}

## 6. Interdits

- **Aucun \`rollTest\` inline pour un jet que \`surfaceOf\` ouvre au joueur.** Passer par les verbes et
  leurs influences. La cadence automatique ou un porteur sans siège humain suivent la voie automatique
  de la même couture.
- **Aucune 2ᵉ fenêtre de conséquences.** Un jet et sa conséquence immédiate (Coup Critique,
  Maladresse…) vivent dans LA MÊME modale, par la cascade — jamais une fenêtre « Résultat » qui
  s'ouvre après la fermeture de la modale de jet.
- **Aucune mécanique d'influence recodée localement** (dé forcé en dur, « +1 DR » qui force le
  succès, littéral de résultat recopié) : passer par les atomes du §5.

## Gardes

${tableauMarkdown(['Garde', 'Ce qu’elle verrouille (son propre `describe`)'], GARDES_MESUREES.map((g) => [`\`${g.p}\``, `${g.quoi}`]))}

\`npm run typecheck\` après tout ajout : le type dérivé de \`FLOW_VERBS\` casse immédiatement si le
registre et les handlers divergent.
`
  return {
    out,
    path: 'docs/ajouter-un-flux-de-jet.md',
    staleMsg:
      'docs:flux-de-jet — docs/ajouter-un-flux-de-jet.md est PÉRIMÉ (diverge de src/noyau/flowVerbs.ts, rollFlowSpecs.ts, rollFlowFactory.ts, modalArbiter.ts, de la garde anti-dérive, ou du script).',
    rerunMsg: '  → relancer `npm run docs:flux-de-jet` (dérivé jamais commité, #2203).',
    okMsg: 'docs:flux-de-jet — OK (docs/ajouter-un-flux-de-jet.md à jour)',
    writeMsg: `docs/ajouter-un-flux-de-jet.md — ${FLUX.length} flux (${MONO.length} mono, ${MULTI.length} multi), ${PARTAGES.length} primitives partagées, ${ATOMES.length} atomes, ${GARDES_MESUREES.length} gardes.`,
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
