// Détecteur de consommateurs PAR CHAMP (#903 — « qui lit le champ `spec` sur une référence de
// dotation ? ») : la question porte sur un CHAMP d'un TYPE de donnée structuré (`TrappingRef.spec`),
// pas sur un id de catalogue.
//
// Le détecteur travaille au VÉRIFICATEUR DE TYPES (`ts.Program`/`TypeChecker`, #1620) — pas au
// texte des annotations. IDENTITÉ PAR SYMBOLE de bout en bout, AUCUN nom n'entre dans un crédit :
// la cible est la DÉCLARATION de type `T` trouvée dans son `home` (cibles de `build-field-consumers.mts`), et
// un homonyme d'un autre module n'est jamais la même déclaration.
//
// DÉFINITION D'UNE LECTURE — un champ `F` du type `T` est LU en un site (`a.F`, `a['F']`, ou un
// élément `{ F }` d'une déstructuration) si les DEUX conditions tiennent :
//   (1) le symbole de propriété résolu au site déclare la MÊME propriété que `T.F` — la déclaration
//       du symbole (unions/intersections/arguments d'alias traversés) est
//       l'une de celles que porte le type déclaré de `T`. Un type ANONYME de même forme
//       (`{ id: string; hidden?: boolean }`) porte SES propres déclarations : il ne crédite rien ;
//   (2) ET la propriété est PROPRE à `T` — déclarée dans le SOUS-ARBRE de la déclaration de `T`, ou
//       dans le shape d'un schéma dont `T` INFÈRE son corps (`type SourceRef =
//       z.infer<typeof sourceRefSchema>` : le `typeof` de la déclaration donne le SYMBOLE du
//       schéma, comparé au SYMBOLE du `const` qui porte le shape — deux symboles, jamais deux noms),
//       ou dans le MODULE d'un def dont `T` dérive son entrée (`type StakeEntry = EntreeDe<typeof
//       stakesDef>`, porte `datasetDe` : le `typeof` d'un import d'espace de noms donne le module)
//       — OU le PORTEUR est un `T` : son type DÉCLARÉ (celui de son symbole à SA déclaration, le
//       narrowing du site ignoré) porte la déclaration de `T`, ou l'annotation de sa déclaration
//       RÉFÉRENCE `T` (`Extract<T, …>`, `T[]`, `Record<string, T>` — références résolues par
//       symbole, alias d'import traversés).
// La condition (2) sépare un champ HÉRITÉ de son déclarant : `TrappingRef` compose `Ref`, donc
// `TrappingRef.spec` ne compte QUE les porteurs déclarés `TrappingRef` (2 sites), tandis que
// `Ref.spec` compte toute lecture de la propriété qu'il DÉCLARE (18 sites — c'est ce que casserait
// son renommage). Corollaire : un « 0 » sur un champ HÉRITÉ est tautologique et ne se lit pas comme
// une absence de lecteur — d'où `fieldOwnership` (plus bas), qui donne l'ÉTAT du champ.
//
// ANGLES MORTS, MESURÉS sur le corpus (1 952 fichiers de `src/`, 2026-09-01, sur les 23 cibles d'alors) :
//   - REDÉCLARATION STRUCTURELLE du type cible à un site : un paramètre annoté d'un littéral de
//     même forme que `T` (`(r: { id: string; spec?: string }) => r.spec` face à un `Ref` de même
//     forme) porte SES déclarations de propriété et ne crédite RIEN — condition (1). C'est un défaut
//     de la SOURCE (le site n'annonce pas le type qu'il consomme), pas du détecteur, et c'est aussi
//     ce qui interdit tout faux positif de forme : les deux versants sont mordus sur fixtures dans
//     `src/data/field-consumers.test.ts` ;
//   - population de cette classe, avec sa DÉFINITION : sur 93 185 accès de propriété du code de
//     production, 22 046 sont CANDIDATS (nom ∈ les 126 champs des 23 cibles) et 5 205 d'entre eux
//     ont un porteur dont le type AU SITE est un littéral anonyme (`symbol.name === '__type'`) —
//     ceux dont la forme ne vient d'aucun type nommé n'entrent dans aucune ligne du rapport ;
//   - champ du SCHÉMA ABSENT du type TS : il n'y a rien à lire, et ce n'est pas une mesure de
//     lecture — état `absent` de `fieldOwnership`, jamais un « 0 lecteur » ;
//   - un spread (`{ ...ref }`) ne cite aucun champ nommé et ne compte AUCUNE lecture — correct pour
//     ce détecteur, mais un tel site peut légitimement consommer tous les champs en aval ;
//   - un accès par clé DYNAMIQUE (`ref[k]`, `Object.entries(ref)`) n'a pas de symbole de propriété
//     et ne crédite rien.
import * as ts from 'typescript/ast'
import { readFileSync } from 'node:fs'
import { SymbolFlags } from 'typescript/sync'
import { join, relative, resolve, sep } from 'node:path'
import { estModule } from './importGraph.mjs'
import { englobanteDe } from './canonUnique.mjs'
import { listerArbre, parUnitesDeCode } from './lister.mjs'
import { estFichierVitest, estKitDeTest } from './fichierVitest.mjs'
import { repoProgram, libererSessions, membresDe } from './tsProgram.mjs'

/** Scripts de PRODUCTION sous `dir`, hors instruments et kits de test (`fichierVitest.mjs`), en ORDRE TOTAL (`listerArbre`).
 *  L'ordre des RACINES décide de celui de `program.getSourceFileNames().map((file) => program.getSourceFile(file))`, donc de l'index des accès,
 *  donc du site cité en exemple par le rapport : sans ordre total, le même dépôt rend deux `.md`
 *  différents selon la machine. */
export function listProdFiles(dir) {
  return listerArbre(dir, { filtre: (rel) => estModule(rel) && !estFichierVitest(rel) && !estKitDeTest(rel) })
    .map((rel) => join(dir, rel))
}

/** Ouvre le vérificateur sur les scripts listés, y compris les lecteurs JavaScript typés par JSDoc ou import. `porte` : la
 *  passe de la porte des projets qu'exigent des scripts sous `projets/` (`repoProgram`). */
export function programmeDesChamps(root, fichiers, { porte } = {}) {
  return repoProgram(root, () => fichiers.map((f) => resolve(f)), {}, { allowJs: true, checkJs: false }, { porte })
}

/** Chemin en séparateurs `/`. La CASSE n'est pas repliée : les deux côtés de toute comparaison
 *  viennent du MÊME Program (racines `resolve`ées depuis la même racine que le `home` visé), et une
 *  divergence de casse ne se perdrait pas en silence — `cibleDe` ne trouverait pas le fichier du
 *  `home` et lèverait « cible non résoluble » (mordu sur fixtures). */
const norm = (p) => p.replace(/\\/g, '/')

/** Constituants d'un type : lui-même, les membres d'une union/intersection, les arguments d'alias. */
function constituants(type, out = new Set()) {
  if (!type || out.has(type)) return out
  out.add(type)
  if (type.isUnionType() || type.isIntersectionType()) for (const t of membresDe(type)) constituants(t, out)
  for (const a of type.getAliasTypeArguments()) constituants(a, out)
  return out
}

/** Déclarations de la propriété `nom` sur `type` (constituants déroulés). */
function declarationsDeProp(checker, type, nom, out = new Set()) {
  for (const part of constituants(type)) for (const d of checker.getPropertyOfType(part, nom)?.declarations ?? []) out.add(d.resolve())
  return out
}

const dansSousArbre = (node, racine) => {
  for (let n = node; n; n = n.parent) if (n === racine) return true
  return false
}

/** DÉCLARATION `const` dont le shape porte cette déclaration de propriété (`z.strictObject({ … })`) —
 *  chaînes `.optional()`/`.array()`/`.extend()`/`.superRefine()` et spreads traversés. */
function declarationDuShape(decl) {
  const shape = decl.parent
  if (!shape || !ts.isObjectLiteralExpression(shape)) return undefined
  let n = shape.parent
  while (n && (ts.isCallExpression(n) || ts.isPropertyAccessExpression(n) || ts.isSpreadAssignment(n) || ts.isObjectLiteralExpression(n))) n = n.parent
  return n && ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) ? n : undefined
}

/** SYMBOLE du `const` dont le shape porte cette déclaration de propriété. Un `const` d'un autre module
 *  n'est pas le même symbole : c'est ce qui remplace toute comparaison de nom. */
function constDuShape(checker, decl) {
  const n = declarationDuShape(decl)
  return n && checker.getSymbolAtLocation(n.name)
}

/** Symboles des schémas dont la déclaration de la cible INFÈRE son corps : les `typeof S` que porte
 *  le nœud de type d'un alias (`type SourceRef = z.infer<typeof sourceRefSchema>`), alias d'import
 *  traversés. Vide pour une `interface`/`class` — leurs membres sont dans leur propre sous-arbre. */
function schemasInferes(checker, decl) {
  const out = new Set()
  if (!ts.isTypeAliasDeclaration(decl) || !decl.type) return out
  const visit = (n) => {
    if (ts.isTypeQueryNode(n) && ts.isIdentifier(n.exprName)) {
      let s = checker.getSymbolAtLocation(n.exprName)
      if (s && s.flags & SymbolFlags.Alias) {
        try {
          s = checker.getAliasedSymbol(s)
        } catch {
          s = undefined
        }
      }
      if (s) out.add(s)
    }
    n.forEachChild(visit)
  }
  visit(decl.type)
  return out
}

/** Fichiers des MODULES de def dont la déclaration de la cible DÉRIVE son entrée : les `typeof d` d'un
 *  import d'espace de noms que porte le nœud de type d'un alias (`type StakeEntry = EntreeDe<typeof
 *  stakesDef>`, `src/data/schemas/datasets.ts`). Vide pour une `interface`/`class`. */
function modulesDerives(checker, decl) {
  const out = new Set()
  if (!ts.isTypeAliasDeclaration(decl) || !decl.type) return out
  const visit = (n) => {
    if (ts.isTypeQueryNode(n) && ts.isIdentifier(n.exprName)) {
      const s = checker.getSymbolAtLocation(n.exprName)
      const module = s && s.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(s) : undefined
      const d = module && module.flags & SymbolFlags.ValueModule ? module.declarations?.[0]?.resolve() : undefined
      if (d && ts.isSourceFile(d)) out.add(norm(d.fileName))
    }
    n.forEachChild(visit)
  }
  visit(decl.type)
  return out
}

/** ORDRE TOTAL sur un ensemble de déclarations : le MINIMUM de (fichier en unités de code, position
 *  dans le fichier). L'ordre d'un `Set` peuplé depuis le `TypeChecker` suit le parcours du Program,
 *  donc celui du système de fichiers — un `[0]` pris dessus ferait varier la sortie d'une machine à
 *  l'autre (le nom du déclarant IMPRIMÉ par `fieldOwnership` en dépend). */
function premiereDeclaration(declarations) {
  let min
  let cleMin
  for (const d of declarations) {
    const cle = [norm(d.getSourceFile().fileName), d.getStart()]
    if (!min || cle[0] < cleMin[0] || (cle[0] === cleMin[0] && cle[1] < cleMin[1])) {
      min = d
      cleMin = cle
    }
  }
  return min
}

/** Nom du DÉCLARANT d'une propriété, pour l'AFFICHAGE seul (jamais pour créditer) : le type ou le
 *  schéma qui la porte. */
function nomDuDeclarant(decl) {
  for (let n = decl.parent; n; n = n.parent) {
    if (ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isClassDeclaration(n)) return n.name?.text
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) return n.name.text
  }
  return undefined
}

/** Déclaration du type nommé `nom` dans `sf` (interface, alias, classe). */
function declarationDeType(sf, nom) {
  let trouvee
  const visit = (n) => {
    if ((ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isClassDeclaration(n)) && n.name?.text === nom) trouvee ??= n
    n.forEachChild(visit)
  }
  visit(sf)
  return trouvee
}

/**
 * CONTEXTE de scan (Program, checker, index des accès par nom de champ) porté par la MAP fournie
 * par l'APPELANT — patron de `closureOf`/`importGraph.mjs` : il naît et meurt avec son appel, rien
 * n'est retenu par le module. Un rapport complet mesure toutes ses cibles sur le MÊME corpus : le
 * Program et l'index des accès sont donc bâtis UNE fois pour toutes, et libérés au retour de
 * l'appelant. `seuls` : les champs que lira l'appel d'un cache à lui ; un fichier du disque dont le texte n'en nomme
 * aucun ne s'indexe pas.
 */
function contexteDe(cache, files, rootDir, programme = null, seuls = null) {
  // CLÉ = le Program lui-même quand il est INJECTÉ (fixtures de `virtualProgram`) : deux Programs
  // qui partagent un `cache` sont deux contextes, et le second n'obtient jamais l'index du premier.
  // Sans injection, le Program est bâti sur `files` et le contexte est unique par cache — un
  // rapport, un corpus (toutes ses cibles le partagent, c'est son objet).
  const cle = programme ?? '#contexte'
  let ctx = cache.get(cle)
  if (ctx) return ctx
  const racines = files.map((f) => resolve(f))
  const session = programme ?? programmeDesChamps(rootDir, racines)
  try {
    const { program, checker } = session
    const nomme = (abs) => { const texte = readFileSync(abs, 'utf8'); return seuls.some((nom) => texte.includes(nom)) }
    const retenus = new Set((programme || !seuls ? racines : racines.filter(nomme)).map(norm))
    // Index des accès CANDIDATS par nom de champ — un seul parcours d'AST pour tous les types.
    const index = new Map()
    const poser = (nom, sf, node) => {
      if (!nom) return
      let a = index.get(nom)
      if (!a) index.set(nom, (a = []))
      a.push({ sf, node })
    }
    for (const fichier of program.getSourceFileNames()) {
      if (!retenus.has(norm(fichier))) continue
      const sf = program.getSourceFile(fichier)
      if (sf.isDeclarationFile) continue
      const visit = (n) => {
        if (ts.isPropertyAccessExpression(n)) poser(n.name.text, sf, n)
        else if (ts.isElementAccessExpression(n) && n.argumentExpression && ts.isStringLiteralLikeNode(n.argumentExpression)) poser(n.argumentExpression.text, sf, n)
        else if (ts.isBindingElement(n) && ts.isObjectBindingPattern(n.parent) && !n.dotDotDotToken) {
          poser(n.propertyName ? n.propertyName.getText(sf) : (ts.isIdentifier(n.name) ? n.name.text : ''), sf, n)
        }
        n.forEachChild(visit)
      }
      visit(sf)
    }
    ctx = { program, checker, index, sites: new Map(), cibles: new Map(), rootDir, sessionPropre: programme ? null : session }
    cache.set(cle, ctx)
    return ctx
  } catch (erreur) {
    libererSessions(programme ? [] : [session], [erreur])
  }
}

/** Le nœud qui nomme le champ lu par un accès `x.nom` ou `x['nom']`. */
const nomLu = (acces) => (ts.isPropertyAccessExpression(acces) ? acces.name : acces.argumentExpression)

/** Sites candidats d'un nom de champ, avec leur symbole de propriété résolu, demandé en un lot (mémoïsé par nom). */
function sitesDe(ctx, nom) {
  let sites = ctx.sites.get(nom)
  if (sites) return sites
  const { checker } = ctx
  const candidats = ctx.index.get(nom) ?? []
  const nommes = candidats.filter(({ node }) => !ts.isBindingElement(node))
  const symboles = new Map(checker.getSymbolAtLocation(nommes.map(({ node }) => nomLu(node))).map((sym, i) => [nommes[i].node, sym]))
  sites = candidats.map(({ sf, node }) => {
    const props = new Set()
    if (ts.isBindingElement(node)) {
      declarationsDeProp(checker, checker.getTypeAtLocation(node.parent), nom, props)
    } else {
      for (const d of symboles.get(node)?.declarations ?? []) props.add(d.resolve())
    }
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
    return {
      node,
      props,
      file: relative(ctx.rootDir, sf.fileName).split(sep).join('/'),
      line: line + 1,
      porteur: null,
    }
  })
  ctx.sites.set(nom, sites)
  return sites
}

/** Déclarations de type que le PORTEUR d'un accès désigne : celle de son type DÉCLARÉ (narrowing du
 *  site ignoré) et celles que RÉFÉRENCE l'annotation de sa déclaration. Calculé À LA DEMANDE — un
 *  site dont la propriété n'appartient à aucune cible ne le paie jamais. */
function porteurDe(ctx, site) {
  if (site.porteur) return site.porteur
  const { checker } = ctx
  const out = new Set()
  const expr = ts.isBindingElement(site.node) ? site.node.parent : site.node.expression
  const sym = checker.getSymbolAtLocation(expr)
  const decl = (sym?.valueDeclaration ?? sym?.declarations?.[0])?.resolve()
  let type
  if (sym && decl) {
    try {
      type = checker.getTypeOfSymbolAtLocation(sym, decl)
    } catch {
      type = undefined
    }
  }
  type ??= checker.getTypeAtLocation(expr)
  for (const t of [type, type && checker.getNonNullableType(type)]) {
    for (const part of constituants(t)) for (const s of [part.getAliasSymbol(), part.getSymbol()]) for (const d of s?.declarations ?? []) out.add(d.resolve())
  }
  const hote = ts.isBindingElement(site.node) ? site.node.parent.parent : decl
  const annotation = hote && (ts.isVariableDeclaration(hote) || ts.isParameterDeclaration(hote) || ts.isPropertySignatureDeclaration(hote) || ts.isPropertyDeclaration(hote)) ? hote.type : undefined
  if (annotation) {
    const visit = (n) => {
      if (ts.isTypeReferenceNode(n) && ts.isIdentifier(n.typeName)) {
        let s = checker.getSymbolAtLocation(n.typeName)
         if (s && s.flags & SymbolFlags.Alias) {
          try {
            s = checker.getAliasedSymbol(s)
          } catch {
            s = undefined
          }
        }
        for (const d of s?.declarations ?? []) out.add(d.resolve())
      }
      n.forEachChild(visit)
    }
    visit(annotation)
  }
  site.porteur = out
  return out
}

/** La cible résolue : déclaration du type à son `home`, et par champ ses déclarations de propriété
 *  (toutes, héritage compris) et celles qui lui sont PROPRES — sous-arbre de la déclaration, ou
 *  shape d'un schéma dont la cible infère son corps (identité par SYMBOLE des deux côtés), ou module du
 *  def dont elle dérive son entrée. */
function cibleDe(ctx, type, home, fields) {
  const cle = `${home}#${type}`
  let cible = ctx.cibles.get(cle)
  if (cible) return cible
  const { program, checker } = ctx
  const vise = norm(resolve(ctx.rootDir, home))
  const sf = program.getSourceFileNames().map((file) => program.getSourceFile(file)).find((s) => norm(s.fileName) === vise)
  const decl = sf && declarationDeType(sf, type)
  if (!decl) throw new Error(`fieldConsumers : type \`${type}\` introuvable dans ${home} — cible non résoluble`)
  const declare = checker.getDeclaredTypeOfSymbol(checker.getSymbolAtLocation(decl.name))
  const schemas = schemasInferes(checker, decl)
  const modules = modulesDerives(checker, decl)
  const toutes = new Map()
  const propres = new Map()
  for (const f of fields) {
    const a = declarationsDeProp(checker, declare, f)
    toutes.set(f, a)
    propres.set(f, new Set([...a].filter((d) => dansSousArbre(d, decl) || schemas.has(constDuShape(checker, d)) || modules.has(norm(d.getSourceFile().fileName)))))
  }
  cible = { decl, toutes, propres }
  ctx.cibles.set(cle, cible)
  return cible
}

/**
 * Nom du symbole PORTEUR d'un site : la première déclaration NOMMÉE qui l'englobe (fonction, méthode,
 * classe, variable, propriété), `'(module)'` à défaut.
 * @returns {string}
 */
function symboleEnglobant(node) {
  for (let n = node; n; n = n.parent) {
    if (ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isMethodDeclaration(n)
      || ts.isVariableDeclaration(n) || ts.isPropertyDeclaration(n) || ts.isPropertyAssignment(n)) {
      if (n.name && ts.isIdentifier(n.name)) return n.name.text
    }
  }
  return '(module)'
}

/** Les champs de `fields` que le PORTEUR du site porte, typé AU SITE (narrowing compris, `null`/`undefined`
 *  ôtés) : ceux dont une déclaration de la cible est celle de la propriété du porteur. Un `Pick<T, 'a'>`
 *  ne porte que `a` ; un `T` les porte tous. Mémoïsé sur le site. */
function champsDuPorteur(ctx, site, fields, toutes) {
  if (site.champs) return site.champs
  const { checker } = ctx
  const expr = ts.isBindingElement(site.node) ? site.node.parent : site.node.expression
  const type = checker.getNonNullableType(checker.getTypeAtLocation(expr))
  // Membres d'union seuls : les arguments d'un alias (`Pick<T, 'a'>` → `T`) ne sont pas portés.
  const membres = type.isUnionType() ? membresDe(type) : [type]
  site.champs = fields.filter((f) => {
    const attendues = toutes.get(f) ?? new Set()
    return membres.some((m) => (checker.getPropertyOfType(m, f)?.declarations ?? []).some((d) => attendues.has(d.resolve())))
  })
  return site.champs
}

/**
 * Sites de lecture de `fields` sur la cible `{ type, home }` (cibles de `build-field-consumers.mts`), à travers
 * `files` (chemins absolus, `listProdFiles`). Rend `[{ field, file, line, symbole, englobante, auDeclarant, champsDuPorteur }]` — `file`
 * relatif à `rootDir` ; `auDeclarant` : le site est DANS la déclaration qui déclare la propriété (le
 * `superRefine` du schéma qui valide son propre champ, identité par nœud). Le `cache` porte le Program et l'index : le fournir une fois pour toutes les cibles
 * d'un rapport, et le laisser mourir avec l'appel. `programme` INJECTE le Program (fixtures en
 * mémoire de `virtualProgram`) — absent, il est bâti sur `files`.
 */
export function scanFieldReads(cibleVisee, fields, files, rootDir, cache, programme = null, seuls = null) {
  if (!cache) {
    const local = new Map()
    const erreurs = []
    try { return scanFieldReads(cibleVisee, fields, files, rootDir, local, programme, fields) }
    catch (erreur) { erreurs.push(erreur) }
    finally { libererCache(local, erreurs) }
  }
  const ctx = contexteDe(cache, files, rootDir, programme, seuls)
  const { toutes, propres, decl } = cibleDe(ctx, cibleVisee.type, cibleVisee.home, fields)
  const hits = []
  for (const field of fields) {
    const attendues = toutes.get(field)
    if (!attendues?.size) continue
    const propre = propres.get(field)
    for (const site of sitesDe(ctx, field)) {
      // Un champ peut avoir PLUSIEURS déclarations attendues (branches d'union, interface fusionnée).
      // Le verdict porte sur l'EXISTENCE d'une déclaration PROPRE parmi celles résolues au site —
      // jamais sur celle qu'un `Set` d'ordre TS rendrait la première.
      let resolue = false
      let propreAuSite = false
      let auDeclarant = false
      for (const d of attendues) {
        if (!site.props.has(d)) continue
        resolue = true
        auDeclarant ||= dansSousArbre(site.node, declarationDuShape(d) ?? d.parent)
        if (propre.has(d)) propreAuSite = true
      }
      if (!resolue) continue
      if (!propreAuSite && !porteurDe(ctx, site).has(decl)) continue
      hits.push({
        field,
        file: site.file,
        line: site.line,
        symbole: symboleEnglobant(site.node),
        englobante: englobanteDe(site.node),
        auDeclarant,
        champsDuPorteur: champsDuPorteur(ctx, site, fields, toutes),
      })
    }
  }
  // ORDRE TOTAL du résultat : (fichier en unités de code, ligne NUMÉRIQUE). L'ordre de récolte est
  // celui de `program.getSourceFileNames().map((file) => program.getSourceFile(file))` — racines puis dépendances, donc dépendant du parcours du
  // système de fichiers ET du graphe d'imports. Trier ICI rend le « premier site » d'un champ
  // (l'exemple publié par le rapport) égal au MINIMUM de cet ordre, sur toute machine.
  hits.sort((a, b) => parUnitesDeCode(a.file, b.file) || a.line - b.line)
  return hits
}

/**
 * ÉTAT de chaque champ VIS-À-VIS DU TYPE, indépendamment de toute lecture — un « 0 » ne dit pas la
 * même chose selon l'état, et deux d'entre eux ne sont pas des mesures de lecture :
 *   - `absent` : le champ du SCHÉMA n'existe pas sur le type TS (divergence schéma↔type — ni lu ni
 *     lisible) ;
 *   - `herite` : la propriété est déclarée par un ANCÊTRE (`declarant`), pas par la cible — un « 0 »
 *     y est TAUTOLOGIQUE (aucun porteur déclaré de la cible), le champ vit sous son déclarant ;
 *   - `propre` : la cible la déclare — un « 0 » y est une vraie absence de lecteur.
 * Même `cache` (donc même Program) que `scanFieldReads`.
 */
export function fieldOwnership(cibleVisee, fields, files, rootDir, cache, programme = null) {
  if (!cache) {
    const local = new Map()
    const erreurs = []
    try { return fieldOwnership(cibleVisee, fields, files, rootDir, local, programme) }
    catch (erreur) { erreurs.push(erreur) }
    finally { libererCache(local, erreurs) }
  }
  const ctx = contexteDe(cache, files, rootDir, programme)
  const { toutes, propres } = cibleDe(ctx, cibleVisee.type, cibleVisee.home, fields)
  const etats = new Map()
  for (const field of fields) {
    const attendues = toutes.get(field)
    if (!attendues?.size) {
      etats.set(field, { etat: 'absent' })
      continue
    }
    if (propres.get(field).size) {
      etats.set(field, { etat: 'propre' })
      continue
    }
    etats.set(field, { etat: 'herite', declarant: nomDuDeclarant(premiereDeclaration(attendues)) })
  }
  return etats
}

/** Regroupe des hits `[{field,file,line}]` en `Map<field, hit[]>`, ordre stable = `fields`. */
export function groupByField(fields, hits) {
  const byField = new Map(fields.map((f) => [f, []]))
  for (const h of hits) byField.get(h.field)?.push(h)
  return byField
}

export function libererCache(cache, erreursInitiales = []) {
  try {
    libererSessions([...cache.values()].map((ctx) => ctx.sessionPropre).filter(Boolean), erreursInitiales)
  } finally {
    cache.clear()
  }
}
