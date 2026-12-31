// RACINES BALAYÉES d'un dépôt (#2400) : les fichiers et dossiers que LISENT ses modules, par évaluation
// INTERPROCÉDURALE des appels.
//   · Cas de base, les LECTURES : les primitives du système de fichiers (`PRIMITIVES`) et les portes git
//     qui listent ou lisent une image (`PORTES_GIT`). Un fichier lu est une racine exacte, un dossier
//     listé une racine sélectionnée par ancêtre.
//   · RELAIS : une fonction de premier niveau dont un PARAMÈTRE alimente la racine d'une lecture. Chacun
//     de ses sites d'appel, dans n'importe quel module, est évalué avec ses arguments (`lecturesDe`).
//   · VALEUR DE RETOUR : l'appel d'une fonction du dépôt s'évalue sur ses `return`, paramètres liés ; un
//     objet rendu s'évalue champ par champ (déstructuration, accès de propriété, défaut d'un champ
//     absent) ; `map`/`flatMap` rendent les valeurs de leur rappel (`PROJECTIONS`) ; une boucle `for…of`,
//     déstructurée ou non, parcourt les valeurs de son tableau ; le champ absent d'un objet étalé se lit
//     dans ses étalements, l'argument absent prend le défaut de son paramètre. L'appel de la primitive du
//     dossier git (`DOSSIER_GIT`) vaut `<racine>/.git`, sans évaluer ses retours.
//   · Une liaison RÉAFFECTÉE vaut sa valeur initiale et le membre droit de chaque `=` (`??=`, `||=`, `&&=`)
//     qui la vise ; une réaffectation illisible rend `<nom> réaffectée`, un membre droit qui revient à la
//     liaison `<nom> réaffectée en récurrence`.
// L'arbre syntaxique se lit une fois par module (`lectureDeModule`, sérialisable, mémoïsable) ;
// l'évaluation attend la résolution des imports (`evaluateurDuDepot`), et `tracer` rend les REQUÊTES dont
// elle dépend (`requeteDe`). Ce qui ne se lit pas ainsi n'est pas deviné : il rend `{ non: raison }`, et
// son site sort au rapport de l'appelant.
// ACQUISITIONS (#3058 B2) : l'argument d'une acquisition calculée se lit à part, en forme FERMÉE (`valeursDAcquisition`) :
// une liste blanche de formes, sans les transparences des lectures, et tout le reste en `non`.
// Le contrat d'acquisition de `rendreCible` (#3400) s'évalue au site d'appel, sur ses cibles et le registre du cliché.
// Il produit des dépendances du consommateur, sans élargir la règle du mur de clôture.
import { posix } from 'node:path'
import { types } from 'node:util'
import { typescript } from './dialecte.mjs'
import { gelerLaConstante } from '../../../src/lib/gelerProfond.ts'
import { clesCanoniques } from './clesCanoniques.mjs'
import { estObjet } from '../../../src/lib/objet.mjs'
import { correspondGlob } from './lister.mjs'

/** Préfiltre des consommateurs de la primitive de rendu. La liaison au contrat se vérifie dans le noyau. */
export const APPEL_D_ACQUISITION = /\brendreCible\b/

/** Les primitives de LECTURE et de LISTAGE du système de fichiers : l'argument 0 est la racine. Une
 *  sonde d'absence (`existsSync`, `statSync`) est une lecture : un fichier qui apparaît change son verdict.
 *  Le contrat `identite` remplace les sondes qui remontent depuis le paramètre indiqué par une dépendance à son chemin.
 *  `dossierPropre` couvre le listage direct et la lecture sur descripteur d'un enfant prouvé du même dossier.
 *  La primitive qui déclare ce contrat vérifie l'identité du dossier et la propriété du fichier avant la lecture. */
const PRIMITIVES = Object.freeze(['readFileSync', 'readFile', 'readdirSync', 'readdir', 'opendirSync', 'existsSync', 'statSync', 'globSync', 'glob'])
const GLOBS = new Set(['globSync', 'glob'])
const MODULE_LISTER = 'scripts/guards/lib/lister.mjs'

/** Les portes de `gitPorte.mjs` qui passent leurs pathspecs à git, seul listeur d'image : le processus
 *  enfant est opaque à l'arbre syntaxique, la porte DÉCLARE donc ce qu'elle lit (`depot` : index du
 *  dépôt ; `depuis` : premier chemin, `reste` ou un tableau en `argument`). */
const PORTES_GIT = Object.freeze({
  listerImage: Object.freeze({ depot: 0, depuis: 2, chemins: 'reste' }),
  lireEnLot: Object.freeze({ depot: 0, depuis: 2, chemins: 'argument' }),
})

/** La primitive canonique du DOSSIER GIT d'une racine (`<module>#<fonction>`) : le modèle la pose en `<x>/.git`, la
 *  valeur réelle d'un worktree lié est `<commun>/worktrees/<nom>` ; dans les deux cas une racine exacte que rien
 *  de suivi n'habite, `git help gitrepository-layout`. */
const DOSSIER_GIT = 'scripts/hooks/barriere-outil.mjs#gitDirDe'

/** Préfiltre textuel : un module sans appel nommé d'une lecture n'a aucun site de base. */
export const APPEL_DE_LECTURE = new RegExp(`\\bCONTRATS_DE_DERIVATION\\b|\\b(?:${[...PRIMITIVES, ...Object.keys(PORTES_GIT)].join('|')})\\s*\\(`)

const CHEMINS = new Set(['join', 'resolve'])
/** Les receveurs d'un `join`/`resolve` de chemin : le module `node:path` et ses variantes. */
const MODULES_DE_CHEMIN = new Set(['path', 'posix', 'win32'])
/** Les modules qui jouent et jugent un test : aucun de leurs exports ne lit un chemin du dépôt. MyEdO/game#5686 */
const MODULES_DE_TEST = new Set(['vitest', 'node:test', 'node:assert', 'node:assert/strict'])
const ITERATEURS = new Set(['map', 'flatMap', 'forEach', 'filter', 'some', 'every', 'find'])
/** La raison d'une VALEUR NULLE (`null`, l'identifiant global `undefined`) : elle ne désigne aucun chemin. */
export const VALEUR_NULLE = 'valeur nulle'
const VALEUR_INDEFINIE = 'valeur indéfinie'
/** Ce qui rend une PARTIE de son receveur : la valeur du receveur la couvre. */
const SOUS_ENSEMBLES = new Set(['filter', 'sort', 'toSorted', 'slice', 'find'])
/** Ce qui rend les valeurs rendues par son rappel, élément du receveur lié à son premier paramètre. */
const PROJECTIONS = new Set(['map', 'flatMap'])
const PROFONDEUR = 24
/** La profondeur d'appels imbriqués d'une évaluation ; au-delà, `non` nommé. */
const PROFONDEUR_D_APPELS = 16
/** Les ré-entrées d'une fonction déjà en cours, à d'autres arguments (`sousPile`) : une enveloppe qui se rappelle
 *  sans son option (`fraicheur-docs.mjs`, `cheminSous`) s'évalue ; une récursion qui creuse est un cycle nommé. */
const REENTREES = 1
/** Les raisons d'une lecture COUPÉE par les bornes de `sousPile` : sans elles, la lecture aurait pu continuer. */
const COUPE = /^(cycle|profondeur) d'appels/

/** Le tableau littéral dans l'argument `[…].map(Object.freeze)` d'un gel, avec le `Object` du site. */
const tableauGeleDe = (ts, n, estObjectFreeze) => ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) &&
  n.expression.name.text === 'map' && ts.isArrayLiteralExpression(n.expression.expression) &&
  n.arguments.length === 1 && estObjectFreeze(n.arguments[0]) ? n.expression.expression : null

/** Les portées qui déclarent leurs paramètres. */
const FONCTIONS = ['isArrowFunction', 'isFunctionExpression', 'isFunctionDeclaration', 'isMethodDeclaration', 'isConstructorDeclaration', 'isGetAccessorDeclaration', 'isSetAccessorDeclaration']

const aUnePorteeDeFonction = (ts, n) => FONCTIONS.some((p) => ts[p](n))

/** Les `var` du corps d'un module ou d'une fonction, hors des fonctions et classes imbriquées. */
const parcourirVarsDePortee = (ts, corps, poser) => {
  const visiter = (n) => {
    if (aUnePorteeDeFonction(ts, n) || ts.isClassDeclaration(n) || ts.isClassExpression(n)) return
    if (ts.isVariableDeclarationList(n) && (n.flags & ts.NodeFlags.BlockScoped) === 0)
      for (const d of n.declarations) poser(d)
    n.forEachChild(visiter)
  }
  corps.forEachChild(visiter)
}

/**
 * Le LECTEUR d'expressions de chemin d'un module : `expr(noeud)` rend son `Expr`, constantes locales et
 * importées comprises (`lier`), paramètres des fonctions de premier niveau (`fonctions`) compris.
 * @param {string} rel chemin POSIX du module, relatif au dépôt
 * @param {import('typescript/ast').SourceFile} arbre
 */
export function lecteurDExpressions(rel, arbre) {
  const ts = typescript()
  const parents = new Map()
  const marquer = (n) => n.forEachChild((e) => { parents.set(e, n); marquer(e) })
  marquer(arbre)
  const dossier = posix.dirname(rel)
  const nomAppele = (appel) => ts.isIdentifier(appel.expression) ? nomExporte(appel.expression)
    : ts.isPropertyAccessExpression(appel.expression) ? appel.expression.name.text : null
  const estImportMeta = (n) => ts.isMetaProperty(n) && n.keywordToken === ts.SyntaxKind.ImportKeyword
  const non = (raison) => ({ k: 'non', raison })
  /** Le texte source de `n`, ses blancs (retours à la ligne compris) repliés en une espace : une raison tient sur une ligne. */
  const texteDe = (n) => n.getText(arbre).replace(/\s+/g, ' ')
  const estFonction = (n) => ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n)
  const ligneDe = (n) => arbre.getLineAndCharacterOfPosition(n.getStart(arbre)).line + 1
  const varObjectParPortee = new Map()
  const objetMasqueParVar = (id) => {
    for (let n = parents.get(id), enfant = id; n; enfant = n, n = parents.get(n)) {
      const corps = ts.isSourceFile(n) ? n : aUnePorteeDeFonction(ts, n) && enfant === n.body ? n.body : null
      if (!corps) continue
      if (!varObjectParPortee.has(corps)) {
        let masque = false
        parcourirVarsDePortee(ts, corps, (d) => { masque ||= lie(d.name, 'Object') })
        varObjectParPortee.set(corps, masque)
      }
      if (varObjectParPortee.get(corps)) return true
    }
    return false
  }
  const methodeDeLObjet = (n, nom) => ts.isPropertyAccessExpression(n) && n.name.text === nom &&
    ts.isIdentifier(n.expression) && n.expression.text === 'Object' && !liaisonDe(n.expression) && !objetMasqueParVar(n.expression)
  /** Les expressions RENDUES par la fonction `n` : son corps d'expression, ou ses `return` hors fonctions imbriquées. */
  const retoursDe = (n) => {
    if (!n.body) return []
    if (!ts.isBlock(n.body)) return [{ expression: n.body, gardes: [] }]
    const retours = []
    const visiter = (x, gardes = []) => {
      if (estFonction(x)) return
      if (ts.isReturnStatement(x)) {
        if (x.expression) retours.push({ expression: x.expression, gardes })
        return true
      }
      if (ts.isBlock(x)) {
        let suite = gardes
        for (const s of x.statements) {
          const termine = visiter(s, suite)
          if (termine === true) return true
          if (Array.isArray(termine)) suite = [...suite, ...termine]
        }
        return false
      }
      if (ts.isIfStatement(x)) {
        const oui = visiter(x.thenStatement, [...gardes, { condition: x.expression, attendu: true }])
        const non = x.elseStatement && visiter(x.elseStatement, [...gardes, { condition: x.expression, attendu: false }])
        if (oui === true && non === true) return true
        if (oui === true) return [{ condition: x.expression, attendu: false }]
        if (non === true) return [{ condition: x.expression, attendu: true }]
        return false
      }
      x.forEachChild((e) => { visiter(e, gardes) })
      return false
    }
    visiter(n.body)
    return retours
  }
  const retoursLus = (n, profondeur = 0) => retoursDe(n).map(({ expression, gardes }) => gardes.reduceRight((de, g) =>
    ({ k: 'garde', de, condition: expr(g.condition, profondeur), attendu: g.attendu }), expr(expression, profondeur)))

  /** Le chemin de champs qui mène à `texte` dans un motif de liaison : `null` s'il n'y est pas, `false`
   *  s'il passe par un reste. */
  const champsVers = (nom, texte) => {
    if (!nom) return null
    if (ts.isIdentifier(nom)) return nom.text === texte ? [] : null
    if (ts.isArrayBindingPattern(nom)) {
      for (const [index, e] of nom.elements.entries()) {
        if (!ts.isBindingElement(e)) continue
        const sous = champsVers(e.name, texte)
        if (sous !== null) return e.dotDotDotToken || sous === false ? false : [index, ...sous]
      }
      return null
    }
    for (const e of nom.elements) {
      const sous = champsVers(e.name, texte)
      if (sous === null) continue
      if (sous === false || e.dotDotDotToken) return false
      const cle = e.propertyName ?? e.name
      if (!ts.isIdentifier(cle) && !ts.isStringLiteralLikeNode(cle)) return false
      return [cle.text, ...sous]
    }
    return null
  }
  const lie = (nom, texte) => champsVers(nom, texte) !== null
  /** La valeur par défaut de l'élément de liaison qui lie `texte` dans le motif `nom`, ou `undefined`. */
  const defautVers = (nom, texte) => {
    if (!nom || ts.isIdentifier(nom)) return undefined
    for (const e of nom.elements) {
      if (!ts.isBindingElement(e) || !e.name) continue
      if (ts.isIdentifier(e.name) && e.name.text === texte) return e.initializer
      const sous = defautVers(e.name, texte)
      if (sous) return sous
    }
    return undefined
  }
  const parChamps = (base, champs, texte, motif, profondeur = 0) => {
    if (champs === false) return non(`déstructuration de tableau ${texte}`)
    const defaut = motif && defautVers(motif, texte)
    return champs.reduce((de, nom, i) => ({ k: typeof nom === 'number' ? 'indice' : 'champ', de, nom, texte,
      ...(defaut && i === champs.length - 1 ? { defaut: expr(defaut, profondeur) } : {}) }), base)
  }

  const elementItere = (de) => ({ k: 'elementItere', de })

  /** Les fonctions de PREMIER NIVEAU : déclarations et `const f = () => …` du module. */
  const idDe = new Map()
  for (const s of arbre.statements) {
    if (ts.isFunctionDeclaration(s) && s.name) idDe.set(s, s.name.text)
    if (ts.isVariableStatement(s))
      for (const d of s.declarationList.declarations) {
        let init = d.initializer
        while (init && (ts.isParenthesizedExpression(init) || ts.isAsExpression(init) || ts.isSatisfiesExpression(init))) init = init.expression
        if (init && ts.isIdentifier(d.name) && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) idDe.set(init, d.name.text)
      }
  }

  /** Les noms qu'un motif de liaison lie. */
  const nomsLies = (nom, vus = []) => {
    if (!nom) return vus
    if (ts.isIdentifier(nom)) vus.push(nom.text)
    else for (const e of nom.elements) if (ts.isBindingElement(e)) nomsLies(e.name, vus)
    return vus
  }
  /** Les noms liés par chaque paramètre d'une fonction, une fois par fonction. */
  const parametres = new Map()
  const parametresDe = (n) => parametres.get(n) ?? parametres.set(n, n.parameters.map((p) => new Set(nomsLies(p.name)))).get(n)
  /** Les DÉCLARATIONS d'un bloc d'instructions, nom → première déclaration, une fois par bloc. */
  const blocs = new Map()
  const declarationsDuBloc = (instructions) => {
    if (blocs.has(instructions)) return blocs.get(instructions)
    const index = new Map()
    const poser = (nom, decl) => { if (!index.has(nom)) index.set(nom, decl) }
    for (const s of instructions) {
      if (ts.isFunctionDeclaration(s) && s.name) poser(s.name.text, { fonction: s })
      if (ts.isClassDeclaration(s) && s.name) poser(s.name.text, { opaque: true })
      if (ts.isVariableStatement(s))
        for (const d of s.declarationList.declarations) for (const nom of nomsLies(d.name)) poser(nom, { variable: d })
      if (ts.isImportDeclaration(s) && ts.isStringLiteralLikeNode(s.moduleSpecifier) && s.importClause) {
        const liaisons = s.importClause.namedBindings
        if (liaisons && ts.isNamedImports(liaisons))
          for (const e of liaisons.elements) poser(e.name.text, { importe: s.moduleSpecifier.text, nom: (e.propertyName ?? e.name).text })
        const spec = s.moduleSpecifier.text
        const builtin = ['node:os', 'os', 'node:fs', 'fs'].includes(spec)
        const importDuModule = (nom) => builtin ? { importe: spec, nom } : { horsNom: true, module: { spec, nom } }
        if (s.importClause.name) poser(s.importClause.name.text, importDuModule('default'))
        if (liaisons && ts.isNamespaceImport(liaisons)) poser(liaisons.name.text, importDuModule('*'))
      }
    }
    blocs.set(instructions, index)
    return index
  }

  /** Le nom d'un identifiant appelé : celui que son module EXPORTE s'il est importé sous un autre nom
   *  (`join as joinPath`), sinon le sien. */
  const nomExporte = (id) => liaisonDe(id)?.decl?.nom ?? id.text
  /** Le nœud qui LIE l'identifiant `id` : la fonction dont il est paramètre (`parametre`), la boucle qui le
   *  déclare (`boucle`), ou la liste d'instructions qui le déclare (`decl`) ; `null` s'il est introuvable. */
  const liaisonDe = (id) => {
    const texte = id.text
    for (let n = parents.get(id), enfant = id; n; enfant = n, n = parents.get(n)) {
      if (estFonction(n) && parametresDe(n).some((noms) => noms.has(texte))) return { n, parametre: true }
      if ((ts.isCatchClause(n) && lie(n.variableDeclaration?.name, texte)) ||
        (ts.isClassExpression(n) && n.name?.text === texte)) return { n, decl: { opaque: true } }
      if ((ts.isForOfStatement(n) || ts.isForInStatement(n)) && enfant !== n.initializer && ts.isVariableDeclarationList(n.initializer) &&
        n.initializer.declarations.some((d) => lie(d.name, texte))) return { n, boucle: true }
      const instructions = ts.isSourceFile(n) || ts.isBlock(n) || ts.isModuleBlock(n) || ts.isCaseClause(n) || ts.isDefaultClause(n) ? n.statements : null
      const decl = instructions && declarationsDuBloc(instructions).get(texte)
      if (decl) return { n, decl }
    }
    return null
  }

  /** Les AFFECTATIONS de chaque nœud liant (`liaisonDe`), nom par nom : `droits`, les membres droits qui se lisent
   *  (`=`, `??=`, `||=`, `&&=` : la valeur devient l'ancienne ou le membre droit) ; `opaque`, une cible qui ne se
   *  lit pas (affectation arithmétique, `++`/`--`, motif d'affectation, boucle `for…of`/`for…in` sans
   *  déclaration). Calculées une fois par module. */
  let affectations = null
  const LISIBLES = new Set([ts.SyntaxKind.EqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.AmpersandAmpersandEqualsToken])
  const ficheDe = (n, nom) => {
    const noms = affectations.get(n) ?? affectations.set(n, new Map()).get(n)
    return noms.get(nom) ?? noms.set(nom, { droits: [], opaque: false, champs: new Set() }).get(nom)
  }
  /** Le champ STATIQUE de l'accès `acces` (`x.a`, `x['a']`), `null` s'il est calculé. */
  const champStatique = (acces) => ts.isPropertyAccessExpression(acces) ? acces.name.text
    : ts.isElementAccessExpression(acces) && ts.isStringLiteralLikeNode(acces.argumentExpression) ? acces.argumentExpression.text : null
  /** La lecture `id` est-elle souillée par `fiche` : liaison opaque, ou champ écrit (`champs`) que `id` lit, ou
   *  que `id` lu nu peut atteindre. */
  const souillee = (fiche, id) => {
    if (fiche.opaque) return true
    if (!fiche.champs.size) return false
    const acces = parents.get(id)
    const champ = acces && (ts.isPropertyAccessExpression(acces) || ts.isElementAccessExpression(acces)) && acces.expression === id ? champStatique(acces) : null
    return champ === null || fiche.champs.has(champ)
  }
  const affectationsDe = () => {
    if (affectations) return affectations
    affectations = new Map()
    const poser = (cible, droit, champ = null) => {
      if (!cible) return
      if (ts.isParenthesizedExpression(cible) || ts.isSpreadElement(cible) || ts.isSpreadAssignment(cible)) return poser(cible.expression, null)
      if (ts.isIdentifier(cible)) {
        const liaison = liaisonDe(cible)
        if (!liaison) return
        const fiche = ficheDe(liaison.n, cible.text)
        if (champ !== null) fiche.champs.add(champ)
        else if (droit) fiche.droits.push(droit)
        else fiche.opaque = true
        return
      }
      if (ts.isPropertyAccessExpression(cible) || ts.isElementAccessExpression(cible))
        return ts.isIdentifier(cible.expression) && champStatique(cible) !== null ? poser(cible.expression, null, champStatique(cible)) : poser(cible.expression, null)
      if (ts.isArrayLiteralExpression(cible)) for (const e of cible.elements) poser(e, null)
      if (ts.isObjectLiteralExpression(cible))
        for (const p of cible.properties) poser(ts.isShorthandPropertyAssignment(p) ? p.name : ts.isPropertyAssignment(p) ? p.initializer : p, null)
    }
    const exposer = (id) => {
      const liaison = liaisonDe(id)
      if (!liaison?.parametre) return
      let x = id, parent = parents.get(x)
      if ((parent.kind === ts.SyntaxKind.Parameter || ts.isVariableDeclaration(parent) || ts.isBindingElement(parent) ||
        ts.isFunctionDeclaration(parent) || ts.isFunctionExpression(parent)) && parent.name === x) return
      if ((ts.isPropertyAccessExpression(parent) || ts.isPropertyAssignment(parent) ||
        ts.isMethodDeclaration(parent) || ts.isGetAccessorDeclaration(parent) || ts.isSetAccessorDeclaration(parent)) && parent.name === x) return
      let capture = false
      for (let n = parent; n && n !== liaison.n; n = parents.get(n)) if (estFonction(n)) capture = true
      while (parent && (((ts.isPropertyAccessExpression(parent) || ts.isElementAccessExpression(parent)) && parent.expression === x) ||
        ts.isParenthesizedExpression(parent) || ts.isAsExpression(parent) || ts.isNonNullExpression(parent) || ts.isSatisfiesExpression(parent) ||
        (ts.isBinaryExpression(parent) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(parent.operatorToken.kind)) ||
        (ts.isConditionalExpression(parent) && parent.condition !== x))) {
        x = parent
        parent = parents.get(x)
      }
      const lecture = parent && (((ts.isIfStatement(parent) || ts.isWhileStatement(parent) ||
        ts.isDoStatement(parent) || ts.isForStatement(parent)) && parent.expression === x) ||
        (ts.isConditionalExpression(parent) && parent.condition === x) ||
        (ts.isPrefixUnaryExpression(parent) && parent.operator === ts.SyntaxKind.ExclamationToken))
      if (!capture && lecture) return
      ficheDe(liaison.n, id.text).echappe = true
    }
    const visiter = (x) => {
      if (ts.isIdentifier(x)) exposer(x)
      if (ts.isBinaryExpression(x) && x.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && x.operatorToken.kind <= ts.SyntaxKind.LastAssignment)
        poser(x.left, LISIBLES.has(x.operatorToken.kind) && ts.isIdentifier(x.left) ? x.right : null)
      if ((ts.isPrefixUnaryExpression(x) || ts.isPostfixUnaryExpression(x)) &&
        (x.operator === ts.SyntaxKind.PlusPlusToken || x.operator === ts.SyntaxKind.MinusMinusToken)) poser(x.operand, null)
      if ((ts.isForOfStatement(x) || ts.isForInStatement(x)) && !ts.isVariableDeclarationList(x.initializer)) poser(x.initializer, null)
      x.forEachChild(visiter)
    }
    visiter(arbre)
    return affectations
  }

  /** La valeur de l'identifiant `id`, lié par `liaison` (`liaisonDe`), à sa liaison seule. */
  const valeurDeLiaison = (id, { n, parametre, boucle, decl }, profondeur) => {
    const texte = id.text
    if (parametre) {
      const index = parametresDe(n).findIndex((noms) => noms.has(texte))
      const appel = parents.get(n)
      if (appel && ts.isCallExpression(appel) && appel.arguments[0] === n && ts.isPropertyAccessExpression(appel.expression) &&
        ITERATEURS.has(appel.expression.name.text) && index === 0)
        return parChamps(elementItere(expr(appel.expression.expression, profondeur)), champsVers(n.parameters[0].name, texte), texte, n.parameters[0].name, profondeur)
      const fiche = affectationsDe().get(n)?.get(texte)
      const mute = !!fiche && (souillee(fiche, id) || !!fiche.echappe)
      if (!idDe.has(n)) return { k: 'paramLambda', fn: `lambda:${n.pos}`, index, nom: texte, mute }
      const motif = n.parameters[index].name
      return parChamps({ k: 'param', fn: idDe.get(n), index, nom: texte, mute }, champsVers(motif, texte), texte, motif, profondeur)
    }
    if (boucle) {
      const [d] = n.initializer.declarations
      return ts.isForOfStatement(n) ? parChamps(elementItere(expr(n.expression, profondeur)), champsVers(d.name, texte), texte, d.name, profondeur)
        : non(`variable de boucle ${texte}`)
    }
    if (decl.fonction) return idDe.has(decl.fonction) ? { k: 'fn', id: texte } : non(`fonction locale ${texte}`)
    if (decl.variable) {
      const d = decl.variable
      return !d.initializer ? non(`${texte} sans valeur initiale`)
        : parChamps(expr(d.initializer, profondeur), champsVers(d.name, texte), texte, d.name, profondeur)
    }
    if (decl.importe) return { k: 'importe', spec: decl.importe, nom: decl.nom }
    if (decl.opaque) return non(`liaison opaque ${texte}`)
    return non(`import par défaut ou espace ${texte}`)
  }

  /** Les liaisons réaffectées dont la lecture est EN COURS : un membre droit qui y revient est une récurrence. */
  const enLecture = []
  /** La valeur de l'identifiant `id` : celle de sa liaison et, s'il est RÉAFFECTÉ (`affectationsDe`), celle de
   *  chaque membre droit qui le vise ; ce qui ne se lit pas rend `<nom> réaffectée`, le membre droit qui
   *  dépend de la liaison elle-même `<nom> réaffectée en récurrence`. */
  const lier = (id, profondeur) => {
    if (id.text === '__dirname') return { k: 'chemin', v: dossier }
    const liaison = liaisonDe(id)
    if (!liaison) {
      if (id.text === 'undefined') return non(VALEUR_INDEFINIE)
      return id.text === 'String' ? { k: 'native', nom: 'String' } : non(`${id.text} introuvable`)
    }
    const fiche = affectationsDe().get(liaison.n)?.get(id.text)
    const opaque = !!fiche && souillee(fiche, id)
    if (!fiche || (!opaque && !fiche.droits.length)) return valeurDeLiaison(id, liaison, profondeur)
    if (enLecture.some(([n, texte]) => n === liaison.n && texte === id.text)) return non(`${id.text} réaffectée en récurrence`)
    enLecture.push([liaison.n, id.text])
    try {
      const sansInitiale = liaison.decl?.variable && !liaison.decl.variable.initializer && fiche.droits.length
      return { k: 'union', v: [
        ...(sansInitiale ? [] : [valeurDeLiaison(id, liaison, profondeur)]),
        ...fiche.droits.map((droit) => expr(droit, profondeur)),
        ...(opaque ? [non(`${id.text} réaffectée`)] : []),
      ] }
    } finally { enLecture.pop() }
  }

  /** Les fonctions anonymes lues (`expr`), une fois par nœud ; `null` pendant leur lecture : une fonction qui se
   *  nomme elle-même dans ses retours est récursive. */
  const lambdas = new Map()
  const lexique = {}
  const expr = (n, profondeur = 0) => {
    if (profondeur > PROFONDEUR) return non('expression trop profonde')
    const p = profondeur + 1
    if (ts.isStringLiteralLikeNode(n)) return { k: 'lit', v: n.text }
    if (n.kind === ts.SyntaxKind.TrueKeyword || n.kind === ts.SyntaxKind.FalseKeyword) return { k: 'booleen', v: n.kind === ts.SyntaxKind.TrueKeyword }
    if (ts.isNumericLiteral(n)) return { k: 'scalaire', v: n.text }
    if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.ExclamationToken) return { k: 'negation', de: expr(n.operand, p) }
    if (n.kind === ts.SyntaxKind.NullKeyword) return non(VALEUR_NULLE)
    if (ts.isSpreadElement(n)) return { k: 'etale', de: expr(n.expression, p) }
    if (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression(n) || ts.isNonNullExpression(n) ||
      ts.isAwaitExpression(n))
      return expr(n.expression, p)
    if (ts.isArrayLiteralExpression(n)) return { k: 'liste', v: n.elements.map((e) => expr(e, p)) }
    if (ts.isIdentifier(n)) return lier(n, p)
    if (idDe.has(n)) return { k: 'fn', id: idDe.get(n) }
    if (ts.isArrowFunction(n) || ts.isFunctionExpression(n)) {
      if (lambdas.has(n)) return lambdas.get(n) ?? non('fonction anonyme récursive')
      lambdas.set(n, null)
      const lue = { k: 'lambda', id: `lambda:${n.pos}`, params: n.parameters.map((prm) => ({ reste: !!prm.dotDotDotToken, ...(prm.initializer ? { defaut: expr(prm.initializer, p) } : {}) })), retours: retoursLus(n, p), sites: [] }
      const sitesDePortee = []
      const visiter = (x) => {
        if (estFonction(x) && x !== n) return
        if (ts.isCallExpression(x)) {
          const nom = nomAppele(x)
          const lecture = PRIMITIVES.includes(nom) || Object.hasOwn(PORTES_GIT, nom)
          const cible = !lecture ? cibleAppele(x) : null
          const rappel = !lecture && rappelItere(x)
          if (rappel) sitesDePortee.push({ rappel: expr(rappel, p) })
          else if (lecture || cible) {
            const site = { appel: nom, args: [...x.arguments].map((a) => expr(a, p)), ...(lecture ? { lecture: nom } : { cible }) }
            sitesDePortee.push(site)
            if (n.parameters.length && (lecture || ts.isIdentifier(x.expression))) lue.sites.push(site)
          } else if (appelDynamique(x)) sitesDePortee.push({ appel: nom, args: [], cible: expr(x.expression, p) })
        }
        x.forEachChild(visiter)
      }
      if (n.body) visiter(n.body)
      if (sitesDePortee.length !== lue.sites.length) lue.sitesDePortee = sitesDePortee
      Object.defineProperty(lexique, lue.id, { value: lue, enumerable: true, configurable: true, writable: true })
      const reference = { k: 'lambda', id: lue.id }
      lambdas.set(n, reference)
      return reference
    }
    if (ts.isTemplateExpression(n))
      return { k: 'concat', v: [{ k: 'lit', v: n.head.text }, ...n.templateSpans.flatMap((s) => [expr(s.expression, p), { k: 'lit', v: s.literal.text }])] }
    if (ts.isConditionalExpression(n)) return { k: 'union', v: [
      { k: 'garde', condition: expr(n.condition, p), attendu: true, de: expr(n.whenTrue, p) },
      { k: 'garde', condition: expr(n.condition, p), attendu: false, de: expr(n.whenFalse, p) },
    ] }
    if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) return { k: 'union', v: [expr(n.left, p), expr(n.right, p)] }
      if (op === ts.SyntaxKind.PlusToken) return { k: 'concat', v: [expr(n.left, p), expr(n.right, p)] }
      return non(`forme ${ts.SyntaxKind[n.kind]}`)
    }
    if (ts.isObjectLiteralExpression(n)) {
      const v = {}
      const etales = []
      const debutDesEtales = {}
      const poser = (nom, valeur) => {
        Object.defineProperty(v, nom, { value: valeur, enumerable: true, configurable: true, writable: true })
        if (etales.length) Object.defineProperty(debutDesEtales, nom, { value: etales.length, enumerable: true, configurable: true })
      }
      for (const prop of n.properties) {
        if (ts.isPropertyAssignment(prop) && (ts.isIdentifier(prop.name) || ts.isStringLiteralLikeNode(prop.name))) {
          if (prop.name.text === '__proto__') etales.push(non(`prototype explicite ${texteDe(prop)}`))
          else poser(prop.name.text, expr(prop.initializer, p))
        }
        else if (ts.isShorthandPropertyAssignment(prop)) poser(prop.name.text, lier(prop.name, p))
        else if ((ts.isGetAccessorDeclaration(prop) || ts.isSetAccessorDeclaration(prop) || ts.isMethodDeclaration(prop)) && (ts.isIdentifier(prop.name) || ts.isStringLiteralLikeNode(prop.name))) poser(prop.name.text, non(`membre opaque ${prop.name.text}`))
        else if (ts.isSpreadAssignment(prop)) etales.push(expr(prop.expression, p))
        else etales.push(non(`membre opaque ${texteDe(prop)}`))
      }
      const parent = parents.get(n)
      const objetDirect = (ts.isCallExpression(parent) && parent.arguments.includes(n)) || (parent?.kind === ts.SyntaxKind.Parameter && parent.initializer === n)
      return { k: 'objet', v, objetDirect, ...(etales.length ? { etales, debutDesEtales } : {}) }
    }
    if (ts.isPropertyAccessExpression(n)) {
      if (estImportMeta(n.expression) && n.name.text === 'dirname') return { k: 'chemin', v: dossier }
      if (estImportMeta(n.expression) && (n.name.text === 'url' || n.name.text === 'filename')) return { k: 'chemin', v: rel }
      if (n.name.text === 'pathname') return sansProvenanceTemporaire(expr(n.expression, p))
      return { k: 'champ', de: expr(n.expression, p), nom: n.name.text, texte: texteDe(n) }
    }
    if (ts.isNewExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'URL') {
      const [cible, depuis] = n.arguments ?? []
      if (cible && ts.isStringLiteralLikeNode(cible) && depuis && ts.isPropertyAccessExpression(depuis) && estImportMeta(depuis.expression) && depuis.name.text === 'url')
        return { k: 'chemin', v: posix.join(dossier, cible.text) }
      return non(`URL ${texteDe(n)}`)
    }
    if (ts.isCallExpression(n)) {
      const nom = nomAppele(n)
      const args = [...n.arguments]
      const receveur = ts.isPropertyAccessExpression(n.expression) ? n.expression.expression : null
      if (nom === 'join' && args.length === 2 && appelleUnePrimitive(n.expression, nom, ['node:path', 'path'], { importDirect: true }))
        return { k: nom, v: args.map((a) => expr(a, p)), jointureNative: true }
      if (CHEMINS.has(nom) && (!receveur || (ts.isIdentifier(receveur) && MODULES_DE_CHEMIN.has(receveur.text)) ||
        (ts.isPropertyAccessExpression(receveur) && MODULES_DE_CHEMIN.has(receveur.name.text))))
        return { k: nom, v: args.map((a) => expr(a, p)) }
      if (nom === 'join' && receveur && ts.isCallExpression(receveur) && nomAppele(receveur) === 'split' && ts.isPropertyAccessExpression(receveur.expression))
        return sansProvenanceTemporaire(expr(receveur.expression.expression, p))
      if (nom === 'dirname' && args[0]) return { k: 'dir', v: expr(args[0], p) }
      if (nom === 'cwd' && ts.isPropertyAccessExpression(n.expression) && texteDe(n.expression.expression) === 'process') return { k: 'chemin', v: '' }
      const receveurLie = receveur && ts.isIdentifier(receveur) ? lier(receveur, p) : null
      const lie = ts.isIdentifier(n.expression) ? lier(n.expression, p)
        : receveurLie?.k === 'importe' && ['*', 'default'].includes(receveurLie.nom) ? { ...receveurLie, nom } : null
      if (lie?.k === 'native' && args[0]) return { k: 'chaine', de: expr(args[0], p) }
      if (lie?.k === 'importe' && ['node:os', 'os'].includes(lie.spec) && lie.nom === 'tmpdir') return { k: 'tmpdir' }
      if (lie?.k === 'importe' && ['node:fs', 'fs'].includes(lie.spec) && lie.nom === 'mkdtempSync' && args[0])
        return { k: 'temporaire', prefixe: expr(args[0], p), ...(args.length === 1 ? { chaine: true } : {}) }
      if (lie?.k === 'importe' && ['node:fs', 'fs'].includes(lie.spec) && lie.nom === 'readdirSync' && args[0]) return { k: 'repertoire', de: expr(args[0], p), options: args[1] ? expr(args[1], p) : null }
      if (methodeDeLObjet(n.expression, 'values') && args.length === 1)
        return { k: 'valeursObjetAcquisition', de: expr(args[0], p), raison: `appel ${texteDe(n.expression)}` }
      if (nom === 'fileURLToPath' && args[0] && appelleUnePrimitive(n.expression, nom, ['node:url', 'url'], { importDirect: true }))
        return sansProvenanceTemporaire(expr(args[0], p))
      if (nom === 'freeze' && args[0] && methodeDeLObjet(n.expression, nom)) {
        const [argument] = args
        const tableau = args.length === 1 && tableauGeleDe(ts, argument, (rappel) => methodeDeLObjet(rappel, 'freeze'))
        const de = expr(argument, p)
        return tableau ? { ...de, registreGele: expr(tableau, p) } : de
      }
      if (nom === 'flat' && receveur) return { k: 'aplatir', de: expr(receveur, p), profondeur: args[0] ? expr(args[0], p) : { k: 'scalaire', v: '1' } }
      if ((nom === 'replace' || nom === 'replaceAll') && ts.isPropertyAccessExpression(n.expression))
        return sansProvenanceTemporaire(expr(receveur, p))
      if (SOUS_ENSEMBLES.has(nom) && receveur) {
        const de = expr(receveur, p)
        return nom === 'slice' ? sansProvenanceTemporaire(de) : de
      }
      const rendus = PROJECTIONS.has(nom) && args[0] && (ts.isArrowFunction(args[0]) || ts.isFunctionExpression(args[0])) ? retoursLus(args[0], p) : []
      if (rendus.length && ts.isPropertyAccessExpression(n.expression)) return { k: 'projection', de: expr(n.expression.expression, p), aplatie: nom === 'flatMap', v: rendus }
      if (PROJECTIONS.has(nom) && args[0] && receveur) return { k: 'projectionRappel', de: expr(receveur, p), cible: expr(args[0], p), texte: texteDe(args[0]), aplatie: nom === 'flatMap' }
      if (ITERATEURS.has(nom) && ts.isPropertyAccessExpression(n.expression))
        return { k: 'transforme', raison: `appel ${texteDe(n.expression)}`, v: expr(n.expression.expression, p) }
      if (ts.isIdentifier(n.expression)) return { k: 'appel', cible: lier(n.expression, p), args: args.map((a) => expr(a, p)), texte: texteDe(n.expression) }
      return non(`appel ${texteDe(n.expression)}`)
    }
    return non(`forme ${ts.SyntaxKind[n.kind]}`)
  }

  /** L'itérateur intrinsèque d'un tableau connu exécute son rappel synchrone sous la même portée. */
  function rappelItere(n) {
    const membre = n.expression
    if (!ts.isPropertyAccessExpression(membre) || !ITERATEURS.has(membre.name.text) || !n.arguments.length) return null
    const base = membre.expression
    return ts.isArrayLiteralExpression(base) || (ts.isIdentifier(base) && lier(base, 0).k === 'liste') ? n.arguments[0] : null
  }

  /** Un appel indirect dont la cible n'est pas liée à une fonction connue. */
  function appelDynamique(n) {
    const cible = n.expression
    if (ts.isIdentifier(cible)) return lier(cible, 0).k === 'non'
    if (!ts.isPropertyAccessExpression(cible) && !ts.isElementAccessExpression(cible)) return false
    let receveur = cible.expression
    while (ts.isPropertyAccessExpression(receveur) || ts.isElementAccessExpression(receveur)) receveur = receveur.expression
    if (!ts.isIdentifier(receveur)) {
      if (ts.isCallExpression(receveur)) return true
      return !ts.isArrayLiteralExpression(receveur) && !ts.isStringLiteralLikeNode(receveur) && !ts.isObjectLiteralExpression(receveur)
    }
    const lie = lier(receveur, 0)
    return ['param', 'paramLambda', 'elementItere', 'appel', 'champ'].includes(lie.k) ||
      (lie.k === 'non' && lie.raison === `${receveur.text} introuvable` &&
        !['Array', 'Boolean', 'JSON', 'Math', 'Number', 'Object', 'Reflect', 'String'].includes(receveur.text))
  }

  /** Paramètres (reste, défaut) et expressions rendues de chaque fonction de premier niveau. */
  const fonctions = Object.fromEntries([...idDe].map(([n, id]) => [id, {
    params: n.parameters.map((prm) => ({ reste: !!prm.dotDotDotToken, ...(prm.initializer ? { defaut: expr(prm.initializer) } : {}) })),
    retours: retoursLus(n),
  }]))

  /** La fonction de premier niveau qui contient `n`, ou `null`. */
  const dansDe = (n) => {
    for (let x = parents.get(n); x; x = parents.get(x)) if (idDe.has(x)) return idDe.get(x)
    return null
  }

  /** La fonction qui transmet entièrement l'exécution à cet appel. */
  const transmetRappel = (n) => {
    let expression = n
    let parent = parents.get(expression)
    while (parent && (ts.isAwaitExpression(parent) || ts.isParenthesizedExpression(parent))) {
      expression = parent
      parent = parents.get(parent)
    }
    if (!parent) return false
    if (idDe.has(parent) && parent.body === expression) return true
    if (!ts.isReturnStatement(parent) && !ts.isExpressionStatement(parent)) return false
    const bloc = parents.get(parent)
    const fonction = bloc && parents.get(bloc)
    return !!fonction && idDe.has(fonction) && fonction.body === bloc && bloc.statements.length === 1
  }

  /** L'initialiseur d'un paramètre ordinaire n'est exécuté que si l'argument vaut undefined. */
  const defautDe = (n) => {
    for (let enfant = n, x = parents.get(n); x; enfant = x, x = parents.get(x)) {
      if (x.kind === ts.SyntaxKind.Parameter) {
        const fonction = parents.get(x)
        if (idDe.has(fonction) && x.initializer === enfant && ts.isIdentifier(x.name)) return fonction.parameters.indexOf(x)
        return undefined
      }
      if (aUnePorteeDeFonction(ts, x)) return undefined
    }
    return undefined
  }

  function objetDeclare(n, vus = new Set()) {
    if (!n || vus.has(n)) return null
    vus.add(n)
    if (ts.isObjectLiteralExpression(n)) return n
    if (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression(n)) return objetDeclare(n.expression, vus)
    if (ts.isCallExpression(n) && nomAppele(n) === 'freeze') return objetDeclare(n.arguments[0], vus)
    if (!ts.isIdentifier(n)) return null
    const liaison = liaisonDe(n)
    if (liaison?.decl?.variable) return objetDeclare(liaison.decl.variable.initializer, vus)
    if (liaison?.parametre) {
      const index = parametresDe(liaison.n).findIndex((noms) => noms.has(n.text))
      return objetDeclare(liaison.n.parameters[index].initializer, vus)
    }
    return null
  }
  function cibleAppele(n) {
    if (ts.isIdentifier(n.expression)) return lier(n.expression, 0)
    if (!ts.isPropertyAccessExpression(n.expression) || !objetDeclare(n.expression.expression)) return null
    return expr(n.expression)
  }
  function appelleUnePrimitive(cible, operation, modules, { importDirect = false } = {}) {
    const membre = ts.isPropertyAccessExpression(cible)
    const ident = membre ? cible.expression : cible
    if (!ts.isIdentifier(ident) || (membre && cible.name.text !== operation)) return false
    const liaison = liaisonDe(ident)
    const decl = liaison?.decl
    if (importDirect && !decl?.importe && !decl?.module) return false
    const lu = lier(ident, 0)
    const fiche = liaison && affectationsDe().get(liaison.n)?.get(ident.text)
    const importe = lu.k === 'importe' ? lu : !fiche ? decl?.module : null
    return importe && modules.includes(importe.spec) &&
      (membre ? ['default', '*'].includes(importe.nom) : importe.nom === operation)
  }
  const appelleFs = (cible, operation) => appelleUnePrimitive(cible, operation, ['node:fs', 'fs'])
  /** La sonde ne résume que le paramètre déclaré, sa résolution et sa remontée par dirname. */
  const partDuParametre = (chemin, portee, index) => {
    const parametre = portee.parameters[index].name
    if (!ts.isIdentifier(parametre)) return false
    const enCours = new Set()
    let partiDuParametre = false
    const suivre = (valeur) => {
      if (ts.isCallExpression(valeur) && valeur.arguments.length === 1)
        return ['resolve', 'dirname'].some((nom) => appelleUnePrimitive(valeur.expression, nom, ['node:path', 'path'])) &&
          suivre(valeur.arguments[0])
      if (!ts.isIdentifier(valeur)) return false
      const liaison = liaisonDe(valeur)
      if (!liaison) return false
      const fiche = affectationsDe().get(liaison.n)?.get(valeur.text)
      if (fiche?.opaque || fiche?.champs.size) return false
      if (liaison.n === portee && liaison.parametre && valeur.text === parametre.text && !fiche?.droits.length) {
        partiDuParametre = true
        return true
      }
      const variable = liaison.decl?.variable
      if (!variable?.initializer) return false
      if (enCours.has(variable)) return true
      enCours.add(variable)
      const valide = suivre(variable.initializer) && (!fiche || fiche.droits.every(suivre))
      enCours.delete(variable)
      return valide
    }
    return suivre(chemin) && partiDuParametre
  }
  const rendLeChemin = (instruction, chemin) => {
    if (!instruction) return false
    const retour = ts.isBlock(instruction) && instruction.statements.length === 1 ? instruction.statements[0] : instruction
    return ts.isReturnStatement(retour) && retour.expression && ts.isIdentifier(retour.expression) &&
      retour.expression.text === chemin.text && liaisonDe(retour.expression)?.n === liaisonDe(chemin)?.n
  }
  const sondeIdentite = (appel, fonction, index) => {
    let portee = parents.get(appel)
    while (portee && !aUnePorteeDeFonction(ts, portee)) portee = parents.get(portee)
    if (idDe.get(portee) !== fonction || appel.arguments.length !== 1) return false
    const cible = appel.expression
    const [chemin] = appel.arguments
    const depuisLeParametre = () => partDuParametre(chemin, portee, index)
    if (ts.isPropertyAccessExpression(cible) && cible.name.text === 'native' && appelleFs(cible.expression, 'realpathSync'))
      return depuisLeParametre()
    if (!ts.isIdentifier(chemin)) return false
    const parent = parents.get(appel)
    if (ts.isIfStatement(parent) && parent.expression === appel && appelleFs(cible, 'existsSync'))
      return rendLeChemin(parent.thenStatement, chemin) && depuisLeParametre()
    if (!ts.isExpressionStatement(parent) || !appelleFs(cible, 'statSync')) return false
    const bloc = parents.get(parent)
    return ts.isBlock(bloc) && rendLeChemin(bloc.statements[bloc.statements.indexOf(parent) + 1], chemin) && depuisLeParametre()
  }
  const initialiseurConstant = (n) => {
    if (!n || !ts.isIdentifier(n)) return n
    const liaison = liaisonDe(n)
    const variable = liaison?.decl?.variable
    if (!variable || (parents.get(variable).flags & ts.NodeFlags.Const) === 0 || affectationsDe().get(liaison.n)?.has(n.text)) return n
    return variable.initializer
  }

  const parametreDeDossier = (n, fonction, index) => {
    if (!ts.isIdentifier(n)) return null
    const liaison = liaisonDe(n)
    if (!liaison?.parametre || idDe.get(liaison.n) !== fonction ||
      liaison.n.parameters[index].name.text !== n.text) return null
    const fiche = affectationsDe().get(liaison.n)?.get(n.text)
    return fiche?.opaque || fiche?.droits.length || fiche?.champs.size ? null : expr(n)
  }

  const listeurDirect = (appel) => {
    if (!ts.isCallExpression(appel) || appel.arguments.length !== 1) return false
    if (appelleFs(appel.expression, 'readdirSync')) return true
    if (!ts.isIdentifier(appel.expression) || nomAppele(appel) !== 'listerDossier') return false
    const cible = lier(appel.expression, 0)
    return cible.k === 'importe' && cible.nom === 'listerDossier' &&
      cible.spec.startsWith('.') && posix.join(dossier, cible.spec) === MODULE_LISTER
  }

  const entreeDuDossier = (n, fonction, index) => {
    if (!ts.isIdentifier(n)) return false
    const liaison = liaisonDe(n)
    if (!liaison?.boucle || !ts.isForOfStatement(liaison.n) || affectationsDe().get(liaison.n)?.has(n.text)) return false
    const decl = liaison.n.initializer.declarations
    if (decl.length !== 1 || !ts.isIdentifier(decl[0].name)) return false
    let liste = liaison.n.expression
    if (ts.isCallExpression(liste) && !liste.arguments.length && ts.isPropertyAccessExpression(liste.expression) &&
      liste.expression.name.text === 'sort') liste = liste.expression.expression
    return listeurDirect(liste) && parametreDeDossier(liste.arguments[0], fonction, index)
  }

  const cheminDuSitePropre = (appel, fonction, index) => {
    const [argument] = appel.arguments
    if (!argument) return null
    if (listeurDirect(appel)) {
      const dossier = parametreDeDossier(argument, fonction, index)
      return dossier ? { dossier } : null
    }
    if (!appelleFs(appel.expression, 'readFileSync')) return null
    const ouverture = initialiseurConstant(argument)
    if (!ouverture || !ts.isCallExpression(ouverture) || !appelleFs(ouverture.expression, 'openSync')) return null
    const chemin = initialiseurConstant(ouverture.arguments[0])
    if (!chemin) return null
    if (ts.isCallExpression(chemin) && chemin.arguments.length === 2 &&
      appelleUnePrimitive(chemin.expression, 'join', ['node:path', 'path']) && entreeDuDossier(chemin.arguments[1], fonction, index)) {
      const dossier = parametreDeDossier(chemin.arguments[0], fonction, index)
      if (dossier) return { dossier }
    }
    return { chemin: expr(chemin) }
  }

  return {
    expr, lambdas: lexique, lier, nomAppele, fonctions, dansDe, defautDe, ligneDe, cibleAppele,
    sondeIdentite, appelleFs, cheminDuSitePropre, appelDynamique, transmetRappel, rappelItere,
  }
}

/**
 * Sites d'appel, fonctions de premier niveau et exports d'un module, en expressions sérialisables
 * (`Expr`) : la mémoïsation par texte reste possible, l'évaluation attend la résolution des imports.
 * Un site est une LECTURE (`lecture` : primitive ou porte git) ou l'appel d'une fonction nommée du
 * dépôt (`cible`), qui peut être un relais.
 * @param {string} rel chemin POSIX du module, relatif au dépôt
 * @param {import('typescript/ast').SourceFile} arbre
 */
export function lectureDeModule(rel, arbre) {
  const ts = typescript()
  const { expr, lambdas, lier, nomAppele, fonctions, dansDe, defautDe, ligneDe, cibleAppele,
    sondeIdentite, appelleFs, cheminDuSitePropre, appelDynamique, transmetRappel, rappelItere } = lecteurDExpressions(rel, arbre)
  const sites = []
  const argumentsDIdentite = new Map()
  const argumentsDeLecture = new Map()
  const argumentsDeDossierPropre = new Map()
  const identitesLues = new Set()
  const estMembreCallable = (cible) => {
    if (cible?.k !== 'champ') return false
    const de = cible.de.k === 'param' ? (Object.hasOwn(fonctions, cible.de.fn) ? fonctions[cible.de.fn]?.params[cible.de.index]?.defaut : null) : cible.de
    return de?.k === 'objet' && Object.hasOwn(de.v, cible.nom) && ['fn', 'lambda'].includes(de.v[cible.nom]?.k)
  }
  const rappelsDuSite = (n) => {
    const captures = []
    for (let a = n.parent; a; a = a.parent) {
      if (!ts.isArrowFunction(a) && !ts.isFunctionExpression(a)) continue
      const appel = a.parent
      if (!ts.isCallExpression(appel) || !appel.arguments.includes(a)) break
      if (rappelItere(appel) === a) continue
      if (!ts.isIdentifier(appel.expression)) break
      const cible = lier(appel.expression, 0)
      if (cible.k !== 'fn' && (cible.k !== 'importe' || !cible.spec.startsWith('.'))) break
      if (a.parameters.length) return captures.length ? { captures } : { dansRappel: true }
      captures.push({ cible, index: appel.arguments.indexOf(a) })
    }
    return { captures }
  }

  const visiter = (n) => {
    if (ts.isCallExpression(n)) {
      const { dansRappel, captures } = rappelsDuSite(n)
      if (!dansRappel) {
        const dans = dansDe(n)
        const argument = argumentsDIdentite.get(dans)
        if (argument !== undefined && sondeIdentite(n, dans, argument.index)) {
          if (!identitesLues.has(dans)) {
            identitesLues.add(dans)
            sites.push({ appel: 'sonde d’identité', ligne: ligneDe(n), dans, lecture: 'identite', args: [argument] })
          }
        } else {
          const nom = nomAppele(n)
          const lecture = PRIMITIVES.includes(nom) || Object.hasOwn(PORTES_GIT, nom)
          const cible = !lecture ? cibleAppele(n) : null
          if (lecture || (cible && (cible.k === 'fn' || cible.k === 'param' || estMembreCallable(cible) || (cible.k === 'importe' && !cible.spec.startsWith('node:'))))) {
            const args = [...n.arguments].map((a) => expr(a))
            const chemin = args[0]
            const indexDossier = argumentsDeDossierPropre.get(dans)
            const propre = indexDossier !== undefined && cheminDuSitePropre(n, dans, indexDossier)
            const lectureExacte = argumentsDeLecture.has(dans) && nom === 'readFileSync' && appelleFs(n.expression, nom) &&
              chemin?.k === 'param' && chemin.fn === dans && chemin.index === argumentsDeLecture.get(dans)
            const defaut = defautDe(n)
            const site = { appel: nom, ligne: ligneDe(n), dans, args, ...(lecture ? { lecture: lectureExacte ? 'fichier' : nom } : { cible }) }
            if (propre?.dossier) site.lecture = 'dossierPropre'
            if (propre) site.args = [propre.dossier ?? propre.chemin]
            if (defaut !== undefined) site.defaut = defaut
            if (captures.length) site.captures = captures
            if (dans && !lecture && transmetRappel(n)) site.transmetRappel = true
            sites.push(site)
          } else if (dans && !captures.length && !fonctions[dans].rappelOpaque && appelDynamique(n)) {
            fonctions[dans].rappelOpaque = true
          }
        }
      }
    }
    n.forEachChild(visiter)
  }
  const exportsLus = new Map()
  const etoiles = []
  for (const s of arbre.statements) {
    const exporte = s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    if (exporte && ts.isFunctionDeclaration(s) && s.name) exportsLus.set(s.name.text, { k: 'fn', id: s.name.text })
    if (exporte && ts.isVariableStatement(s))
      for (const d of s.declarationList.declarations)
        if (ts.isIdentifier(d.name)) exportsLus.set(d.name.text, d.initializer ? expr(d.initializer) : { k: 'non', raison: `${d.name.text} sans valeur initiale` })
    if (ts.isExportDeclaration(s)) {
      const spec = s.moduleSpecifier && ts.isStringLiteralLikeNode(s.moduleSpecifier) ? s.moduleSpecifier.text : null
      if (!s.exportClause) { if (spec) etoiles.push(spec); continue }
      if (!ts.isNamedExports(s.exportClause)) continue
      for (const e of s.exportClause.elements) {
        const origine = (e.propertyName ?? e.name).text
        exportsLus.set(e.name.text, spec ? { k: 'importe', spec, nom: origine } : lier(e.propertyName ?? e.name, 0))
      }
    }
  }
  const exports = Object.fromEntries(exportsLus)
  const declaration = Object.hasOwn(exports, 'CONTRATS_DE_DERIVATION') ? exports.CONTRATS_DE_DERIVATION : null
  const resumeDeRetour = (e, origine, fn) => {
    if (e?.k === 'lit' && e.v === 'corpus') return { k: 'couverture', origine, raison: 'résumé de retour déclaré à la source' }
    if (e?.k !== 'objet' || e.etales?.length || !Object.keys(e.v).length) return null
    const type = e.v.type?.v
    const argument = e.v.argument?.k === 'scalaire' ? Number(e.v.argument.v) : null
    const param = argument === null ? null : { k: 'param', fn, index: argument, nom: 'provenance' }
    if (type === 'portee' && e.v.nom?.k === 'lit' && e.v.repli?.k === 'scalaire') {
      const index = Number(e.v.repli.v)
      if (Number.isSafeInteger(index) && index >= 0 && index < fonctions[fn].params.length)
        return { k: 'portee', nom: e.v.nom.v, repli: { k: 'param', fn, index, nom: 'repli' } }
    }
    if (type === 'argument' && param) {
      const champs = e.v.champs?.k === 'liste' ? e.v.champs.v : []
      if (champs.some((x) => x.k !== 'lit')) return null
      return champs.reduce((de, x) => ({ k: 'champ', de, nom: x.v, texte: `${origine}.${x.v}` }), param)
    }
    if (type === 'reste' && param) return { k: 'reste', fn, index: argument }
    if (type === 'scalaire') return { k: 'non', raison: `scalaire indéterminé : ${origine}` }
    if (type === 'chaine') return { k: 'couverture', origine, raison: 'chaîne sans borne déclarée à la source' }
    if (type === 'null') return { k: 'non', raison: VALEUR_NULLE }
    if (type === 'poignee' && param) return { k: 'poignee', de: param, origine }
    if (type === 'racineGit' && param) return { k: 'racineGit', de: param, origine }
    if (type === 'imageGit' && e.v.porte?.k === 'lit' && Object.hasOwn(PORTES_GIT, e.v.porte.v))
      return { k: 'imageGit', porte: PORTES_GIT[e.v.porte.v], fn, origine }
    if (type === 'collection') {
      const element = resumeDeRetour(e.v.element, `${origine}[]`, fn)
      return element ? { k: 'collection', element } : null
    }
    if (type === 'union' && e.v.variantes?.k === 'liste') {
      const v = e.v.variantes.v.map((x) => resumeDeRetour(x, origine, fn))
      return v.every(Boolean) ? { k: 'union', v } : null
    }
    if (type === 'objetPartiel' && e.v.champs?.k === 'objet') {
      const v = Object.fromEntries(Object.entries(e.v.champs.v).map(([nom, champ]) => [nom, resumeDeRetour(champ, `${origine}.${nom}`, fn)]))
      return Object.values(v).every(Boolean) ? { k: 'objet', v, partiel: true } : null
    }
    const v = Object.fromEntries(Object.entries(e.v).map(([nom, champ]) => [nom, resumeDeRetour(champ, `${origine}.${nom}`, fn)]))
    return Object.values(v).every(Boolean) ? { k: 'objet', v, ferme: true } : null
  }
  if (declaration?.k === 'liste') for (const descriptor of declaration.v) {
    if (descriptor.k !== 'objet') continue
    const { fonction, namespace, champ, lectures, retour, acquisition, identite, portee } = descriptor.v
    if (fonction?.k !== 'fn' || !Object.hasOwn(fonctions, fonction.id)) continue
    if (namespace?.k === 'lit' && typeof namespace.v === 'string' && namespace.v && !namespace.v.split('/').includes('..'))
      fonctions[fonction.id].contrat = { namespace: namespace.v, ...(champ?.k === 'lit' ? { champ: champ.v } : {}) }
    if (lectures?.k === 'lit' && lectures.v === 'corpus') fonctions[fonction.id].contrat = { ...fonctions[fonction.id].contrat, lectures: 'corpus' }
    const arite = fonctions[fonction.id].params.length
    const indiceDe = (e) => {
      const i = e?.k === 'scalaire' ? Number(e.v) : -1
      return Number.isSafeInteger(i) && i >= 0 && i < arite ? i : -1
    }
    const chemin = indiceDe(lectures?.v?.chemin)
    if (chemin >= 0) argumentsDeLecture.set(fonction.id, chemin)
    const dossierPropre = indiceDe(lectures?.v?.dossierPropre)
    if (dossierPropre >= 0) argumentsDeDossierPropre.set(fonction.id, dossierPropre)
    if (portee?.k === 'objet' && portee.v.nom?.k === 'lit') {
      const valeur = indiceDe(portee.v.valeur)
      const rappel = indiceDe(portee.v.rappel)
      if (valeur >= 0 && rappel >= 0 && valeur !== rappel)
        fonctions[fonction.id].contrat = { ...fonctions[fonction.id].contrat, portee: { nom: portee.v.nom.v, valeur, rappel } }
    }
    if (identite?.k === 'scalaire') {
      const index = Number(identite.v)
      if (Number.isSafeInteger(index) && index >= 0 && index < fonctions[fonction.id].params.length)
        argumentsDIdentite.set(fonction.id, { k: 'param', fn: fonction.id, index, nom: 'identite' })
    }
    if (acquisition?.k === 'objet' && acquisition.v.argument?.k === 'scalaire' && acquisition.v.registre) {
      const argument = Number(acquisition.v.argument.v)
      if (Number.isSafeInteger(argument) && argument >= 0 && argument < fonctions[fonction.id].params.length)
        fonctions[fonction.id].contrat = { ...fonctions[fonction.id].contrat, acquisition: { argument, registre: acquisition.v.registre } }
    }
    const resume = resumeDeRetour(retour, `${rel}#${fonction.id}:retour`, fonction.id)
    if (resume) fonctions[fonction.id].contrat = { ...fonctions[fonction.id].contrat, retour: resume }
  }
  visiter(arbre)

  const retenues = {}
  const vus = new Set()
  const retenir = (x) => {
    if (!x || typeof x !== 'object' || vus.has(x)) return
    vus.add(x)
    if (x.k === 'lambda' && !Object.hasOwn(retenues, x.id) && Object.hasOwn(lambdas, x.id)) {
      Object.defineProperty(retenues, x.id, { value: lambdas[x.id], enumerable: true, configurable: true, writable: true })
      retenir(lambdas[x.id])
    }
    for (const v of Object.values(x)) retenir(v)
  }
  retenir({ sites, fonctions, exports })
  return { sites, fonctions, exports, etoiles, lambdas: retenues }
}

/** Le format de l'IR de lecture, vérifié au décodage. */
const FORMAT_LECTURE = 'lecture-ir-1'
const LIMITE_LECTURE = 64 * 1024 * 1024

/**
 * L'IR JSON de `racine` (une lecture de `lectureDeModule`, ou toute valeur du domaine JSON) : un `pool` de nœuds
 * partagés par forme (`[0, primitive]`, `[1, références]`, `[2, [clé, référence][]]`), chaque référence vers un nœud
 * antérieur. Lève `IR_DOMAINE_JSON` hors du domaine (accesseur, proxy, prototype, `toJSON`), `IR_CYCLE` sur un cycle.
 * @param {unknown} racine @returns {string}
 */
export function encoderLecture(racine) {
  if (Object.hasOwn(Object.prototype, 'toJSON') || Object.hasOwn(Array.prototype, 'toJSON')) throw new Error('IR_DOMAINE_JSON')
  const pool = []
  const primitives = new Map()
  const formes = new Map()
  const identites = new WeakMap()
  const actifs = new WeakSet()
  const indexer = (cle, noeud, table) => {
    let reference = table.get(cle)
    if (reference === undefined) { reference = pool.length; table.set(cle, reference); pool.push(noeud) }
    return reference
  }
  const primitive = (v) => {
    if (v !== null && typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean' && v !== undefined) throw new Error('IR_DOMAINE_JSON')
    const p = v === undefined || (typeof v === 'number' && !Number.isFinite(v)) ? null : v
    return indexer(p, [0, p], primitives)
  }
  /** Le cadre d'un objet du domaine JSON : ses valeurs à encoder, dans l'ordre de ses entrées. */
  const ouvrir = (v) => {
    if (types.isProxy(v)) throw new Error('IR_DOMAINE_JSON')
    if (actifs.has(v)) throw new Error('IR_CYCLE')
    const tableau = Array.isArray(v)
    if (!tableau) { const prototype = Object.getPrototypeOf(v); if (prototype !== Object.prototype && prototype !== null) throw new Error('IR_DOMAINE_JSON') }
    const cles = []
    const valeurs = []
    if (tableau) {
      const proprietes = Object.getOwnPropertyDescriptors(v)
      for (const p of Object.values(proprietes)) if (!Object.hasOwn(p, 'value')) throw new Error('IR_DOMAINE_JSON')
      if (Object.hasOwn(proprietes, 'toJSON')) throw new Error('IR_DOMAINE_JSON')
      for (let i = 0; i < v.length; i++) valeurs.push(proprietes[i]?.value)
    } else for (const k of Object.getOwnPropertyNames(v)) {
      const p = Object.getOwnPropertyDescriptor(v, k)
      if (!Object.hasOwn(p, 'value') || (k === 'toJSON' && !p.enumerable)) throw new Error('IR_DOMAINE_JSON')
      if (p.enumerable && p.value !== undefined) { cles.push(k); valeurs.push(p.value) }
    }
    actifs.add(v)
    return { v, tableau, cles, valeurs, references: [] }
  }
  const fermer = (cadre) => {
    const { v, tableau, cles, references } = cadre
    let reference
    if (tableau) reference = indexer(`a${references.join(',')}`, [1, references], formes)
    else {
      let cle = 'o'
      for (let i = 0; i < cles.length; i++) cle += `${i ? ',' : ''}${JSON.stringify(cles[i])}:${references[i]}`
      reference = indexer(cle, [2, cles.map((k, i) => [k, references[i]])], formes)
    }
    identites.set(v, reference)
    actifs.delete(v)
    return reference
  }
  if (racine === null || typeof racine !== 'object') return JSON.stringify({ format: FORMAT_LECTURE, racine: primitive(racine), pool })
  const pile = [ouvrir(racine)]
  let resultat
  while (pile.length) {
    const cadre = pile[pile.length - 1]
    if (cadre.references.length < cadre.valeurs.length) {
      const x = cadre.valeurs[cadre.references.length]
      if (x === null || typeof x !== 'object') cadre.references.push(primitive(x))
      else if (identites.has(x)) cadre.references.push(identites.get(x))
      else pile.push(ouvrir(x))
      continue
    }
    pile.pop()
    const reference = fermer(cadre)
    if (pile.length) pile[pile.length - 1].references.push(reference)
    else resultat = reference
  }
  return JSON.stringify({ format: FORMAT_LECTURE, racine: resultat, pool })
}

function analyserLecture(texte, limite) {
  if (typeof texte !== 'string') throw new Error('IR_TEXTE_ATTENDU')
  if (Buffer.byteLength(texte) > limite) throw new Error(`IR_POOL_HORS_BORNE:${limite}`)
  let lecture
  try { lecture = JSON.parse(texte) } catch (e) { throw new Error('IR_JSON_INVALIDE', { cause: e }) }
  if (!lecture || lecture.format !== FORMAT_LECTURE || !Array.isArray(lecture.pool) ||
    !Number.isSafeInteger(lecture.racine) || lecture.racine < 0 || lecture.racine >= lecture.pool.length) throw new Error('IR_FORMAT_INVALIDE')
  const tailles = []
  const addition = (a, b) => Math.min(limite + 1, a + b)
  for (const [i, noeud] of lecture.pool.entries()) {
    if (!Array.isArray(noeud) || noeud.length !== 2) throw new Error(`IR_NOEUD_INVALIDE:${i}`)
    const [type, contenu] = noeud
    const reference = (r) => {
      if (!Number.isSafeInteger(r) || r < 0 || r >= i) throw new Error(`IR_REFERENCE_INVALIDE:${i}:${r}`)
      return tailles[r]
    }
    let taille = 2
    if (type === 0) {
      if (contenu !== null && !['string', 'number', 'boolean'].includes(typeof contenu) || typeof contenu === 'number' && !Number.isFinite(contenu)) throw new Error(`IR_PRIMITIVE_INVALIDE:${i}`)
      taille = Buffer.byteLength(JSON.stringify(contenu))
    } else if (type === 1 && Array.isArray(contenu)) {
      for (const [j, r] of contenu.entries()) taille = addition(taille, reference(r) + (j ? 1 : 0))
    } else if (type === 2 && Array.isArray(contenu)) {
      const cles = new Set()
      for (const [j, paire] of contenu.entries()) {
        if (!Array.isArray(paire) || paire.length !== 2 || typeof paire[0] !== 'string' || cles.has(paire[0])) throw new Error(`IR_PROPRIETE_INVALIDE:${i}`)
        cles.add(paire[0])
        taille = addition(taille, Buffer.byteLength(JSON.stringify(paire[0])) + 1 + reference(paire[1]) + (j ? 1 : 0))
      }
    } else throw new Error(`IR_NOEUD_INVALIDE:${i}`)
    tailles.push(Math.min(limite + 1, taille))
  }
  return { lecture, taille: tailles[lecture.racine] }
}

/**
 * La taille en octets du JSON DÉVELOPPÉ de l'IR `lecture` (`encoderLecture`), plafonnée à `limite + 1`, sans le développer.
 * Lève `IR_POOL_HORS_BORNE` si l'IR dépasse `limite`, et un `IR_*` nommé sur une IR mal formée.
 * @param {string} lecture @param {number} [limite] @returns {number}
 */
export function mesureLecture(lecture, limite = LIMITE_LECTURE) {
  return analyserLecture(lecture, limite).taille
}

/**
 * La valeur de l'IR `lecture` (`encoderLecture`), nœuds partagés rendus par identité. Lève comme `mesureLecture`, et
 * `IR_JSON_DEVELOPPE_HORS_BORNE` si le JSON développé dépasse `limite`.
 * @param {string} lecture @param {number} [limite] @returns {unknown}
 */
export function decoderLecture(lecture, limite = LIMITE_LECTURE) {
  const analyse = analyserLecture(lecture, limite)
  if (analyse.taille > limite) throw new Error(`IR_JSON_DEVELOPPE_HORS_BORNE:${limite}`)
  const valeurs = []
  for (const [type, contenu] of analyse.lecture.pool) {
    if (type === 0) valeurs.push(contenu)
    else if (type === 1) valeurs.push(contenu.map((r) => valeurs[r]))
    else {
      const objet = {}
      for (const [k, r] of contenu) Object.defineProperty(objet, k, { value: valeurs[r], enumerable: true, writable: true, configurable: true })
      valeurs.push(objet)
    }
  }
  return valeurs[analyse.lecture.racine]
}

/** @typedef {Record<string, unknown> & { k: string }} Expr */
/** @typedef {{ chemin: string, sous?: string } | { identite: string } | { hors: true } | { non: string }} Valeur */
/** @typedef {ReturnType<typeof lectureDeModule>} Lecture */

/** @typedef {Readonly<Record<string, never>>} LectureIllisible */

/** Les lectures CERTIFIÉES par `certifierLecture`, chacune liée au module certifié : les seules qu'accepte le noyau
 *  fermé d'`evaluerLotDuDepot`, et sous ce module seulement. */
const lecturesCertifiees = new WeakMap()

/** Les TÉMOINS d'illisibilité que rend `certifierLecture` pour un module illisible : certifiés comme toute lecture,
 *  lus `null` par le noyau fermé. */
const lecturesIllisibles = new WeakSet()

/** Un module du lot : une chaîne non vide. @param {unknown} v @returns {v is string} */
const estModuleDuLot = (v) => typeof v === 'string' && v !== ''

/** `lu`, ou `null` si c'est un témoin d'illisibilité (`certifierLecture`). @param {unknown} lu */
const lectureOuNull = (lu) => lecturesIllisibles.has(/** @type {object} */ (lu)) ? null : /** @type {Lecture | null} */ (lu)

/**
 * La lecture CERTIFIÉE du module `module` depuis son IR `pool` (`encoderLecture`) : décodée (`decoderLecture`), sans
 * nœud `lie`, gelée en profondeur. Pour un module illisible (`pool` = `null`), un TÉMOIN gelé sans clé, certifié et lié
 * à `module` comme une lecture, que le noyau fermé d'`evaluerLotDuDepot` lit `null`. Lève comme
 * `decoderLecture`, `SNAPSHOT_IR_NON_PRODUCTEUR:<module>` sur un nœud `lie` et `SNAPSHOT_LECTURE_NON_OBJET:<module>` sur
 * une racine qui n'est pas un objet ; un `module` hors domaine (`estModuleDuLot`) lève
 * `SNAPSHOT_CERTIFICATION_MODULE_HORS_DOMAINE`. `stade('décodage', module)` observe chaque décodage.
 * @param {string} module @param {string | null} pool @param {(nom: string, module: string | null) => void} [stade]
 * @returns {Lecture | LectureIllisible}
 */
export function certifierLecture(module, pool, stade = () => {}) {
  if (!estModuleDuLot(module)) throw new Error('SNAPSHOT_CERTIFICATION_MODULE_HORS_DOMAINE')
  if (pool === null) {
    const temoin = /** @type {LectureIllisible} */ (Object.freeze(Object.create(null)))
    lecturesIllisibles.add(temoin)
    lecturesCertifiees.set(temoin, module)
    return temoin
  }
  stade('décodage', module)
  const lu = decoderLecture(pool)
  if (!lu || typeof lu !== 'object') throw new Error(`SNAPSHOT_LECTURE_NON_OBJET:${module}`)
  const vus = new WeakSet()
  const visiter = (v) => {
    if (!v || typeof v !== 'object' || vus.has(v)) return
    vus.add(v)
    if (v.k === 'lie') throw new Error(`SNAPSHOT_IR_NON_PRODUCTEUR:${module}`)
    for (const enfant of Object.values(v)) visiter(enfant)
  }
  visiter(lu)
  gelerLaConstante(lu)
  lecturesCertifiees.set(lu, module)
  return /** @type {Lecture} */ (lu)
}

/** `v` est-il un tableau NU : un `Array` dont les seules clés propres sont `length` et ses indices (ni méthode, ni
 *  itérateur, ni clé symbole propres) ? @param {unknown} v @returns {v is unknown[]} */
const estTableauNu = (v) => Array.isArray(v) && Reflect.ownKeys(v).every((cle) => cle === 'length' ||
  typeof cle === 'string' && Number.isInteger(Number(cle)) && String(Number(cle)) === cle && Number(cle) >= 0 && Number(cle) < v.length)

/**
 * La valeur PROPRE `objet[cle]`, lue une seule fois par son descripteur (`undefined` si absente) ; un accesseur lève
 * `SNAPSHOT_ACCESSEUR:<chemin>`.
 * @param {object} objet @param {PropertyKey} cle @param {string} chemin @returns {unknown}
 */
const valeurPropre = (objet, cle, chemin) => {
  const descripteur = Reflect.getOwnPropertyDescriptor(objet, cle)
  if (descripteur && !('value' in descripteur)) throw new Error(`SNAPSHOT_ACCESSEUR:${chemin}`)
  return descripteur?.value
}

/** La nature `v` dans un message : sa valeur pour une primitive (`String`, qui ne lève sur aucune), son `typeof` pour
 *  un objet, dont aucune méthode n'est appelée. @param {unknown} v */
const natureAffichee = (v) => v !== null && (typeof v === 'object' || typeof v === 'function') ? typeof v : String(v)

/**
 * La COPIE validée du DOMAINE d'un lot hors lectures, seule chose que consomme le noyau fermé : chaque élément lu une
 * fois par son descripteur propre (`valeurPropre`, un accesseur lève `SNAPSHOT_ACCESSEUR:<chemin>`), jamais par une
 * méthode ni un itérateur des entrées ; chaque tableau est NU (`estTableauNu`), sinon il lève l'erreur `*_NON_TABLEAU`
 * ou `*_NON_TRIPLET` de sa place. Refus par forme : `resolutions` (`SNAPSHOT_RESOLUTIONS_NON_TABLEAU`,
 * `SNAPSHOT_RESOLUTION_NON_TRIPLET:<i>`, `SNAPSHOT_RESOLUTION_HORS_DOMAINE:<i>`, `SNAPSHOT_RESOLUTION_DUPLIQUEE:<[f, spec]>`),
 * `lecteurs` (`SNAPSHOT_LECTEURS_NON_TABLEAU`, `SNAPSHOT_LECTEUR_HORS_DOMAINE:<i>`, `SNAPSHOT_LECTEUR_DUPLIQUE:<f>`),
 * `questions` (`SNAPSHOT_QUESTIONS_NON_TABLEAU`, `SNAPSHOT_QUESTION_NON_OBJET:<i>`, `SNAPSHOT_QUESTION_CLES:<i>` dont
 * toute clé symbole, `SNAPSHOT_NATURE_INVALIDE:<nature>` (`natureAffichee`), `SNAPSHOT_QUESTION_F_HORS_DOMAINE:<i>`).
 * Un module est une chaîne non vide (`estModuleDuLot`).
 * @param {unknown} resolutions @param {unknown} lecteurs @param {unknown} questions
 * @returns {{ resolutions: [string, string, string | null][], lecteurs: string[], questions: { nature: 'sitesDe' | 'relaisExportes' | 'acquisitionsDe', f: string }[] }}
 */
function validerDomaineDuLot(resolutions, lecteurs, questions) {
  if (!estTableauNu(resolutions)) throw new Error('SNAPSHOT_RESOLUTIONS_NON_TABLEAU')
  /** @type {[string, string, string | null][]} */
  const copieResolutions = []
  const specs = new Set()
  for (let i = 0, n = resolutions.length; i < n; i++) {
    const resolution = valeurPropre(resolutions, i, `resolutions[${i}]`)
    if (!estTableauNu(resolution) || resolution.length !== 3) throw new Error(`SNAPSHOT_RESOLUTION_NON_TRIPLET:${i}`)
    const [f, spec, cible] = [0, 1, 2].map((j) => valeurPropre(resolution, j, `resolutions[${i}][${j}]`))
    if (!estModuleDuLot(f) || !estModuleDuLot(spec) || !(cible === null || estModuleDuLot(cible))) throw new Error(`SNAPSHOT_RESOLUTION_HORS_DOMAINE:${i}`)
    const cle = JSON.stringify([f, spec])
    if (specs.has(cle)) throw new Error(`SNAPSHOT_RESOLUTION_DUPLIQUEE:${cle}`)
    specs.add(cle)
    copieResolutions.push([/** @type {string} */ (f), /** @type {string} */ (spec), /** @type {string | null} */ (cible)])
  }
  if (!estTableauNu(lecteurs)) throw new Error('SNAPSHOT_LECTEURS_NON_TABLEAU')
  /** @type {string[]} */
  const copieLecteurs = []
  const vus = new Set()
  for (let i = 0, n = lecteurs.length; i < n; i++) {
    const lecteur = valeurPropre(lecteurs, i, `lecteurs[${i}]`)
    if (!estModuleDuLot(lecteur)) throw new Error(`SNAPSHOT_LECTEUR_HORS_DOMAINE:${i}`)
    if (vus.has(lecteur)) throw new Error(`SNAPSHOT_LECTEUR_DUPLIQUE:${lecteur}`)
    vus.add(lecteur)
    copieLecteurs.push(/** @type {string} */ (lecteur))
  }
  if (!estTableauNu(questions)) throw new Error('SNAPSHOT_QUESTIONS_NON_TABLEAU')
  /** @type {{ nature: 'sitesDe' | 'relaisExportes' | 'acquisitionsDe', f: string }[]} */
  const copieQuestions = []
  for (let i = 0, n = questions.length; i < n; i++) {
    const question = valeurPropre(questions, i, `questions[${i}]`)
    if (!estObjet(question)) throw new Error(`SNAPSHOT_QUESTION_NON_OBJET:${i}`)
    const cles = Reflect.ownKeys(question)
    if (cles.some((cle) => typeof cle !== 'string') || cles.sort().join() !== 'f,nature') throw new Error(`SNAPSHOT_QUESTION_CLES:${i}`)
    const nature = valeurPropre(question, 'nature', `questions[${i}].nature`)
    const f = valeurPropre(question, 'f', `questions[${i}].f`)
    if (nature !== 'sitesDe' && nature !== 'relaisExportes' && nature !== 'acquisitionsDe') throw new Error(`SNAPSHOT_NATURE_INVALIDE:${natureAffichee(nature)}`)
    if (!estModuleDuLot(f)) throw new Error(`SNAPSHOT_QUESTION_F_HORS_DOMAINE:${i}`)
    copieQuestions.push({ nature, f: /** @type {string} */ (f) })
  }
  return { resolutions: copieResolutions, lecteurs: copieLecteurs, questions: copieQuestions }
}

/**
 * L'évaluation d'un LOT, sans accès au disque, par un noyau fermé NEUF : `lectures` = les `[module, lecture]`
 * (`certifierLecture`), `resolutions` = les `[module, spécificateur, cible]`, `lecteurs` = les modules qui peuvent porter
 * un relais, `questions` = les `{ nature: 'sitesDe' | 'relaisExportes' | 'acquisitionsDe', f }`. Rend `{ nature, f, resultat, requetes }` par
 * question, détachés du noyau par leur JSON : le résultat sort du noyau sérialisé, et le rendu le reparse. `lectures`
 * se valide comme le reste du domaine (`validerDomaineDuLot`) : tableau NU, sinon `SNAPSHOT_LECTURES_NON_TABLEAU`, lu
 * entrée par entrée à son indice d'entrée `<i>` par son descripteur propre (`valeurPropre`) ; chaque entrée est une
 * paire NUE, sinon `SNAPSHOT_LECTURE_NON_PAIRE:<i>`, dont le module est du domaine (`estModuleDuLot`), sinon
 * `SNAPSHOT_LECTURE_MODULE_HORS_DOMAINE:<i>`, et la lecture, témoin d'illisibilité compris, certifiée
 * (`certifierLecture`), sinon `SNAPSHOT_LECTURE_NON_CERTIFIEE:<module>`, pour son module, sinon
 * `SNAPSHOT_LECTURE_D_UN_AUTRE_MODULE:<module>:<certifié>` ; un module déjà lu lève `SNAPSHOT_LECTURE_DUPLIQUEE:<module>`.
 * Le noyau lit un témoin `null`. Il ne consomme du lot que ces lectures validées et la copie validée de
 * `validerDomaineDuLot`. Une lecture, une cible ou un `peutLire` absent du lot lève `SNAPSHOT_QUESTION_ABSENTE`,
 * enveloppé en `QUESTION_DU_LOT:<nature>:<f>`. `stade(nom, module)` observe le budget du lot : son noyau (`'noyau'`,
 * un par lot, partagé par ses questions), chaque prédicat booléen (`'prédicat'`) et chaque calcul de retour (`'retour'`).
 * @param {{ lectures: [string, Lecture | LectureIllisible][], resolutions: [string, string, string | null][], lecteurs: string[], questions: { nature: string, f: string }[] }} lot
 * @param {(nom: string, module: string | null) => void} [stade]
 * @returns {{ nature: string, f: string, resultat: unknown, requetes: string[] }[]}
 */
export function evaluerLotDuDepot({ lectures, resolutions: resolutionsDuLot, lecteurs: lecteursDuLot, questions: questionsDuLot }, stade = () => {}) {
  /** @type {Map<string, Lecture | null>} */
  const lus = new Map()
  if (!estTableauNu(lectures)) throw new Error('SNAPSHOT_LECTURES_NON_TABLEAU')
  for (let i = 0, n = lectures.length; i < n; i++) {
    const entree = valeurPropre(lectures, i, `lectures[${i}]`)
    if (!estTableauNu(entree) || entree.length !== 2) throw new Error(`SNAPSHOT_LECTURE_NON_PAIRE:${i}`)
    const [module, lu] = [0, 1].map((j) => valeurPropre(entree, j, `lectures[${i}][${j}]`))
    if (!estModuleDuLot(module)) throw new Error(`SNAPSHOT_LECTURE_MODULE_HORS_DOMAINE:${i}`)
    if (!lecturesCertifiees.has(/** @type {object} */ (lu))) throw new Error(`SNAPSHOT_LECTURE_NON_CERTIFIEE:${module}`)
    const certifie = lecturesCertifiees.get(/** @type {object} */ (lu))
    if (certifie !== module) throw new Error(`SNAPSHOT_LECTURE_D_UN_AUTRE_MODULE:${module}:${certifie}`)
    if (lus.has(module)) throw new Error(`SNAPSHOT_LECTURE_DUPLIQUEE:${module}`)
    lus.set(module, lectureOuNull(lu))
  }
  const { resolutions, lecteurs, questions } = validerDomaineDuLot(resolutionsDuLot, lecteursDuLot, questionsDuLot)
  const cibles = new Map(resolutions.map(([f, spec, cible]) => [JSON.stringify([f, spec]), cible]))
  const lisibles = new Set(lecteurs)
  const exiger = (table, cle, nature) => {
    if (!table.has(cle)) throw new Error(`SNAPSHOT_QUESTION_ABSENTE:${nature}:${cle}`)
    return table.get(cle)
  }
  const rendus = []
  const lire = (module) => exiger(lus, module, 'lecture')
  const evaluateur = construireEvaluateur({
    lecture: lire,
    cible: (module, spec) => exiger(cibles, JSON.stringify([module, spec]), 'cible'),
    peutLire: (module) => { exiger(lus, module, 'peutLire'); return lisibles.has(module) },
    stade,
  }, true)
  for (const { nature, f } of questions) {
    try {
      const calculer = (index) => {
        const { resultat, requetes } = evaluateur.tracer(() => index === undefined ? evaluateur[nature](f) : evaluateur.siteDe(f, index))
        return { resultat: JSON.stringify(resultat), requetes: [...requetes] }
      }
      const lu = nature === 'sitesDe' ? lire(f) : null
      const requetes = new Set()
      const sites = []
      let resultat
      if (lu?.sites.length) {
        for (let index = 0; index < lu.sites.length; index++) {
          const rendu = calculer(index)
          if (rendu.resultat !== 'null') sites.push(rendu.resultat)
          for (const requete of rendu.requetes) requetes.add(requete)
        }
        resultat = `[${sites.join(',')}]`
      } else {
        const rendu = calculer()
        resultat = rendu.resultat
        for (const requete of rendu.requetes) requetes.add(requete)
      }
      rendus.push({ nature, f, resultat: JSON.parse(resultat), requetes: [...requetes] })
    } catch (erreur) { throw new Error(`QUESTION_DU_LOT:${nature}:${f}:${erreur.message}`, { cause: erreur }) }
  }
  return rendus
}

/**
 * L'ÉVALUATEUR OUVERT du dépôt, celui d'`evaluer` : les racines lues par chaque site, relais et valeurs de retour
 * résolus d'un module à l'autre, clés textuelles, preuves booléennes mémoïsées.
 * Chaque question posée à `acces` est une REQUÊTE (`requeteDe`) : `tracer` rend celles d'une évaluation,
 * mémos internes compris — son résultat ne dépend que de leurs réponses.
 * @param {{ lecture: (f: string) => Lecture | null, cible: (f: string, spec: string) => string | null, peutLire?: (f: string) => boolean }} acces
 *   `lecture` : la lecture d'un module (null s'il est illisible) ; `cible` : le module qu'un spécificateur désigne ;
 *   `peutLire` : le module peut-il porter un relais (un module sans lecture ni relais appelé n'en porte aucun).
 */
export function evaluateurDuDepot({ lecture, cible, peutLire = () => true }) {
  return construireEvaluateur({ lecture, cible, peutLire }, false)
}

/** Les évaluations d'expression qui ne reçoivent pas le contexte de l'expression : l'expression et l'évaluateur
 *  (`valeurs`) seulement. Seule source de « l'évaluation lit son contexte » : `valeurs` y aiguille, la clé d'un
 *  argument (`clesDeLEvaluateur`) n'en porte pas le contexte. */
const EVALUATIONS_SANS_CONTEXTE = Object.freeze({
  lie: (e, valeurs) => valeurs(e.de, e.ctx),
  booleen: (e) => [{ booleen: e.v }],
  scalaire: (e) => [{ scalaire: e.v }],
  native: (e) => [{ native: e.nom }],
  lit: (e) => [{ texte: e.v }],
  chemin: (e) => [borne(posix.normalize(e.v || '.'))],
  espace: (e) => [{ espace: e.racine, cheminExterne: e.chemin }],
  couverture: (e) => [couverture(e.origine, e.raison)],
  tmpdir: () => [{ ...couverture('node:os#tmpdir', 'répertoire temporaire dépendant de l’environnement'), sousTmpdir: 'base' }],
  non: (e) => [{ non: e.raison }],
  transforme: (e) => [{ non: e.raison }],
})

/** Le contexte que reçoit une évaluation paresseuse (éléments, collections, chaîne, aplatissement, déstructuration)
 *  d'une expression sans contexte (`EVALUATIONS_SANS_CONTEXTE`) : tout accès lève `CONTEXTE_HORS_CLE`, car la clé de
 *  l'argument qui la porte n'en tient pas (`clesDeLEvaluateur`). */
const CONTEXTE_HORS_CLE = new Proxy({}, new Proxy({}, { get: () => () => { throw new Error('CONTEXTE_HORS_CLE') } }))
/** L'évaluation paresseuse `evaluer(e, ctx, ...)`, contexte retiré quand `e` s'évalue sans contexte : même source que
 *  la clé d'argument et `valeurs`. */
const paresseuse = (evaluer, retirer = sansProvenanceTemporaireDe) => {
  const parcourir = (e, ctx, ...reste) => e.k === 'sansProvenanceTemporaire'
    ? parcourir(e.de, ctx, ...reste).map(retirer)
    : evaluer(e, Object.hasOwn(EVALUATIONS_SANS_CONTEXTE, e.k) ? CONTEXTE_HORS_CLE : ctx, ...reste)
  return parcourir
}

/** Les clés canoniques de l'évaluateur du régime `ferme` (`clesCanoniques`) : la forme d'un argument porte son contexte
 *  sauf si son expression a une évaluation sans contexte (`EVALUATIONS_SANS_CONTEXTE`). */
export const clesDeLEvaluateur = (ferme) => clesCanoniques({ ferme, litSonContexte: (e) => !Object.hasOwn(EVALUATIONS_SANS_CONTEXTE, e?.k) })

/** L'évaluateur du régime `ferme` : noyau fermé d'un lot (`evaluerLotDuDepot`), clés structurelles, preuves booléennes
 *  recalculées ; sinon l'évaluateur ouvert (`evaluateurDuDepot`). */
function construireEvaluateur({ lecture: lectureDe, cible: cibleDe, peutLire: peutLireDe, stade = () => {} }, ferme) {
  stade('noyau', null)
  const { cleCanonique, cleDesArgs, cleDe, texteDeCle, composerCle, uniques, formesDesArguments } = clesDeLEvaluateur(ferme)
  /** Les requêtes de chaque évaluation tracée en cours, la plus interne au sommet. */
  const traces = []
  const noter = (requete) => { if (traces.length) traces[traces.length - 1].add(requete) }
  const fusionner = (requetes) => { if (traces.length) for (const r of requetes) traces[traces.length - 1].add(r) }
  const tracer = (faire) => {
    const requetes = new Set()
    traces.push(requetes)
    try { return { resultat: faire(), requetes } } finally {
      traces.pop()
      fusionner(requetes)
    }
  }
  const requetesDeLecture = new Map()
  const observationsDePreuve = []
  const clesDesReponses = new WeakMap()
  const cleDeReponse = (reponse) => cleCanonique(({ referenceDe }) => referenceDe(reponse), reponse,
    reponse && typeof reponse === 'object' ? clesDesReponses : null, 'strict')
  const observerReponse = (nature, args, reponse) => {
    if (!observationsDePreuve.length) return reponse
    const cle = cleDeReponse(reponse)
    for (const observation of observationsDePreuve) {
      if (cle === null) observation.inerte = false
      observation.reponses.push({ nature, args, cle })
    }
    return reponse
  }
  const lecture = (f) => {
    noter(requetesDeLecture.get(f) ?? requetesDeLecture.set(f, requeteDe('lecture', f)).get(f))
    const lu = lectureDe(f)
    return observerReponse('lecture', [f], lu)
  }
  const cible = (f, spec) => { noter(requeteDe('cible', f, spec)); return observerReponse('cible', [f, spec], cibleDe(f, spec)) }
  const peutLire = (f) => { noter(requeteDe('peutLire', f)); return observerReponse('peutLire', [f], peutLireDe(f)) }
  const pile = []
  const porteesDAppel = []
  const libres = new Map()
  const lies = new Map()
  const libresDePortee = new Map()
  /** Les relais en cours d'évaluation (`estRelais`). */
  const enCours = new Set()
  /** Les PORTÉES de mémoïsation ouvertes (`memoisable`) : `hauteur` = la pile à l'ouverture ; `dependante` =
   *  le calcul a lu un appel EN COURS sous cette hauteur, son résultat dépend donc de qui l'appelle. */
  const portees = []
  /** Le calcul en cours a lu l'appel de la pile à l'indice `i` : toute portée ouverte au-dessus en dépend. */
  const dependre = (i) => { for (const p of portees) if (p.hauteur > i) p.dependante = true }
  /** `faire()`, et s'il se mémoïse : aucun résultat calculé pendant un cycle ouvert sous lui ne se garde. */
  const memoisable = (faire) => {
    const portee = { hauteur: pile.length, dependante: false }
    portees.push(portee)
    try { return { resultat: faire(), stable: !portee.dependante } } finally { portees.pop() }
  }
  const relais = new Map()
  const atteintes = new Map()

  const importe = (f, spec, nom, registre, vus = new Set()) => {
    const g = cible(f, spec)
    if (!g) return [{ non: `import ${spec} non résolu` }]
    const cle = `${g}#${nom}`
    if (vus.has(cle)) return [{ non: `cycle de constantes ${cle}` }]
    vus.add(cle)
    const lu = lecture(g)
    if (!lu) return [{ non: `module ${g} illisible` }]
    if (Object.hasOwn(lu.exports, nom)) return valeurs(lu.exports[nom], { f: g, env: null, registre })
    for (const s of lu.etoiles) {
      const h = cible(g, s)
      const vu = h && lecture(h)
      if (vu && (Object.hasOwn(vu.exports, nom) || vu.etoiles.length)) return importe(g, s, nom, registre, vus)
    }
    return [{ non: `${nom} non exporté par ${g}` }]
  }

  const preuvesBooleennes = new Map()
  const clesDesEntreesBooleennes = new WeakMap()
  const booleenDe = (e, ctx) => {
    const calculer = () => {
      stade('prédicat', ctx.f)
      const vs = valeurs(e, { ...ctx, preuveBooleenne: true })
      return vs.length && vs.every((v) => 'booleen' in v && v.booleen === vs[0].booleen) ? vs[0].booleen : null
    }
    if (ferme || porteesDAppel.length) return calculer()
    const entree = { e, ctx, pile: [...pile] }
    const cle = cleCanonique(({ referenceDe }) => referenceDe(entree), entree, clesDesEntreesBooleennes, 'cellules')
    if (cle === null) return calculer()
    const deja = preuvesBooleennes.get(cle)
    if (deja && deja.reponses.every(({ nature, args, cle: avant }) => {
      const reponse = nature === 'lecture' ? lecture(...args) : nature === 'cible' ? cible(...args) : peutLire(...args)
      return cleDeReponse(reponse) === avant
    }) && cleCanonique(({ referenceDe }) => referenceDe(entree), entree, clesDesEntreesBooleennes, 'cellules') === cle) {
      fusionner(deja.requetes)
      return deja.resultat
    }
    const observation = { inerte: true, reponses: [] }
    observationsDePreuve.push(observation)
    let preuve
    try { preuve = tracer(() => memoisable(calculer)) } finally { observationsDePreuve.pop() }
    const { resultat: { resultat, stable }, requetes } = preuve
    if (stable && observation.inerte && (typeof resultat === 'boolean' || resultat === null) &&
      cleCanonique(({ referenceDe }) => referenceDe(entree), entree, clesDesEntreesBooleennes, 'cellules') === cle)
      preuvesBooleennes.set(cle, { resultat, requetes, reponses: observation.reponses })
    return resultat
  }
  const gardePossible = (e, ctx) => {
    const b = booleenDe(e.condition, ctx)
    return b === null || b === e.attendu
  }
  const expressionsLiees = (selectionner, e, ctx) => selectionner(e, ctx).map((de) => ({ k: 'lie', de, ctx }))
  const collectionsDAppel = (e, ctx, selectionner) => {
    const args = e.args.map((a) => argumentDe(a, ctx))
    const selection = (r, contexte) => expressionsLiees(selectionner, r, contexte)
    return valeurs(e.cible, ctx).flatMap((c) => {
      const rendus = 'fn' in c ? retour(c.fn, args, selection) : 'lambda' in c ? rendusDeLambda(c, e.texte, args, selection) : [e]
      return rendus.map((r) => 'non' in r ? { k: 'non', raison: r.non } : r)
    })
  }
  const collectionsDeChamp = (e, ctx, selectionner) => valeurs(e.de, ctx).flatMap((o) => {
    if ('objet' in o && Object.hasOwn(o.objet, e.nom)) return expressionsLiees(selectionner, o.objet[e.nom], o.ctx)
    if ('objet' in o && o.etales) return o.etales.flatMap((de) => collectionsDeChamp({ ...e, de }, o.ctx, selectionner))
    if (('objet' in o || 'absent' in o) && e.defaut) return selectionner(e.defaut, ctx)
    return [{ k: 'non', raison: 'non' in o ? o.non : `collection propriété ${e.texte}` }]
  })
  const formeLiee = (e, ctx) => {
    if (e.k !== 'param' && e.k !== 'paramLambda') return null
    let env = ctx.env
    while (env && env.fn !== e.fn) env = env.parent
    if (!env?.args) return null
    const fonctions = e.k === 'paramLambda' ? null : lecture(ctx.f)?.fonctions
    const decl = e.k === 'paramLambda' ? env.params?.[e.index] : fonctions && Object.hasOwn(fonctions, e.fn) ? fonctions[e.fn]?.params[e.index] : null
    if (decl?.reste) return { e: { k: 'liste', v: env.args.slice(e.index).map((a) => {
      const forme = formesDesArguments.get(a)
      return forme ? { k: 'lie', de: forme.e, ctx: forme.ctx } : { k: 'non', raison: 'forme d’argument restant indéterminée' }
    }) }, ctx }
    const forme = formesDesArguments.get(env.args[e.index])
    if (forme) return forme
    return decl?.defaut ? { e: decl.defaut, ctx: { ...ctx, env } } : null
  }
  const collectionsOpaquesDe = paresseuse((de, ctx) => {
    const forme = formeLiee(de, ctx)
    return forme ? expressionsLiees(collectionsOpaquesDe, forme.e, forme.ctx)
    : de.k === 'collection' || de.k === 'repertoire' ? []
    : de.k === 'aplatir' ? []
    : de.k === 'liste' ? de.v.flatMap((x) => x.k === 'etale' ? collectionsOpaquesDe(x.de, ctx) : [])
    : de.k === 'lie' ? expressionsLiees(collectionsOpaquesDe, de.de, de.ctx)
    : de.k === 'appel' ? collectionsDAppel(de, ctx, collectionsOpaquesDe)
    : de.k === 'champ' ? collectionsDeChamp(de, ctx, collectionsOpaquesDe)
    : de.k === 'garde' ? (gardePossible(de, ctx) ? collectionsOpaquesDe(de.de, ctx) : [])
    : de.k === 'union' ? de.v.flatMap((x) => collectionsOpaquesDe(x, ctx))
    : de.k === 'projection' ? collectionsOpaquesDe(de.de, ctx)
    : [de]
  }, sansProvenanceTemporaire)
  const elementsDe = paresseuse((de, ctx) => {
    const forme = formeLiee(de, ctx)
    return forme ? expressionsLiees(elementsDe, forme.e, forme.ctx)
    : de.k === 'collection' ? [de.element]
    : de.k === 'repertoire' ? elementsDe(repertoireDe(de, ctx), ctx)
    : de.k === 'aplatir' ? aplatirDe(de, ctx)
    : de.k === 'liste' ? de.v.flatMap((x) => x.k === 'etale' ? elementsDe(x.de, ctx) : [x])
    : de.k === 'lie' ? expressionsLiees(elementsDe, de.de, de.ctx)
    : de.k === 'appel' ? collectionsDAppel(de, ctx, elementsDe)
    : de.k === 'champ' ? collectionsDeChamp(de, ctx, elementsDe)
    : de.k === 'garde' ? (gardePossible(de, ctx) ? elementsDe(de.de, ctx) : [])
    : de.k === 'union' ? de.v.flatMap((x) => elementsDe(x, ctx))
    : de.k === 'projection' ? (elementsDe(de.de, ctx).length ? [...(de.aplatie ? de.v.flatMap((x) => elementsDe(x, ctx)) : de.v), ...collectionsOpaquesDe(de.de, ctx)] : [])
    : [de]
  }, sansProvenanceTemporaire)
  const aplatirDe = (e, ctx) => {
    const profondeur = valeurs(e.profondeur, ctx)
    if (profondeur.length !== 1 || profondeur[0].scalaire !== '1') return [{ k: 'non', raison: 'profondeur flat non prouvée' }]
    const descendre = paresseuse((de, c) => {
      const forme = formeLiee(de, c)
      if (forme) return expressionsLiees(descendre, forme.e, forme.ctx)
      if (de.k === 'lie') return expressionsLiees(descendre, de.de, de.ctx)
      if (de.k === 'union') return de.v.some((x) => x.k === 'non' && /réaffectée/.test(x.raison)) ? [{ k: 'non', raison: 'méthode flat mutée' }] : de.v.flatMap((x) => descendre(x, c))
      if (de.k === 'appel') return collectionsDAppel(de, c, (x, contexte) => descendre(x, contexte))
      if (de.k === 'liste' || de.k === 'collection') return elementsDe(de, c).flatMap((x) => niveau(x, c))
      return [{ k: 'non', raison: 'receveur flat non prouvé' }]
    }, sansProvenanceTemporaire)
    const niveau = paresseuse((de, c) => {
      const forme = formeLiee(de, c)
      if (forme) return expressionsLiees(niveau, forme.e, forme.ctx)
      if (de.k === 'lie') return expressionsLiees(niveau, de.de, de.ctx)
      if (de.k === 'union') return de.v.flatMap((x) => niveau(x, c))
      if (de.k === 'appel') return collectionsDAppel(de, c, niveau)
      return de.k === 'liste' || de.k === 'collection' ? elementsDe(de, c) : [de]
    }, sansProvenanceTemporaire)
    return descendre(e.de, ctx)
  }
  const repertoireDe = (e, ctx) => {
    let types = false
    if (e.options) {
      const vs = valeurs(e.options, ctx)
      if (vs.length !== 1) return { k: 'non', raison: 'options readdirSync indéterminées' }
      const o = vs[0]
      if ('texte' in o) {
        if (o.texte === 'buffer') return { k: 'non', raison: 'noms readdirSync Buffer' }
      } else if ('objet' in o) {
        const lire = (nom) => Object.hasOwn(o.objet, nom) ? valeurs(o.objet[nom], o.ctx) : [{ absent: true }]
        const enc = lire('encoding')
        if (enc.some((x) => x.texte === 'buffer')) return { k: 'non', raison: 'noms readdirSync Buffer' }
        if (enc.some((x) => !('texte' in x) && !('absent' in x))) return { k: 'non', raison: 'encodage readdirSync indéterminé' }
        const wt = lire('withFileTypes')
        if (wt.some((x) => !('booleen' in x) && !('absent' in x)) || o.etales?.length) return { k: 'non', raison: 'options readdirSync indéterminées' }
        types = wt.some((x) => x.booleen === true)
      } else return { k: 'non', raison: 'options readdirSync indéterminées' }
    }
    const nom = { k: 'fragment', de: e.de }
    return { k: 'collection', element: types ? { k: 'objet', v: { name: nom }, partiel: true } : nom }
  }
  const basesDuDepot = (depots, origine) => depots.flatMap((d) => {
    if ('poignee' in d && d.options.length) return [couverture(origine, 'options de poignée sans hôte prouvé')]
    return ('poignee' in d ? d.poignee : [d]).map((base) => {
      const b = 'texte' in base ? ancrer(base.texte) : base
      return 'chemin' in b && !b.chemin ? b : couverture(origine, 'dépôt sans racine prouvée')
    })
  })
  const argumentDe = (e, ctx) => {
    const vs = valeurs(e, ctx).map((v) => 'objet' in v ? { ...v, preuveDirecte: e.objetDirect === true && e.k === 'objet' && !e.etales?.length } : v)
    formesDesArguments.set(vs, formeLiee(e, ctx) ?? { e, ctx })
    return vs
  }
  const argumentDElement = (e, ctx) => e.k === 'lie' ? argumentDElement(e.de, e.ctx)
    : e.k === 'liste' ? [{ non: 'élément de rappel non scalaire' }] : argumentDe(e, ctx)
  const chaineDe = paresseuse((e, ctx) => {
    const forme = formeLiee(e, ctx)
    if (forme) return chaineDe(forme.e, forme.ctx)
    if (e.k === 'appel') return valeurs(e.cible, ctx).flatMap((c) => 'fn' in c ? retour(c.fn, e.args.map((a) => argumentDe(a, ctx)), chaineDe)
      : 'lambda' in c ? rendusDeLambda(c, e.texte, e.args.map((a) => argumentDe(a, ctx)), chaineDe) : [{ non: `appel ${e.texte}` }])
    if (e.k === 'champ') return collectionsDeChamp(e, ctx, (de) => [de]).flatMap((de) => chaineDe(de, ctx))
    return e.k === 'liste' || e.k === 'objet' ? [{ non: 'conversion String non scalaire' }]
    : e.k === 'lie' ? chaineDe(e.de, e.ctx)
    : e.k === 'garde' ? (gardePossible(e, ctx) ? chaineDe(e.de, ctx) : [])
    : e.k === 'union' ? uniques(e.v.flatMap((x) => chaineDe(x, ctx)))
    : e.k === 'elementItere' ? uniques(elementsDe(e.de, ctx).flatMap((x) => chaineDe(x, ctx)))
    : valeurs(e, ctx).map((v) => 'texte' in v || 'chemin' in v || 'espace' in v || 'fragment' in v || 'couvertureCorpusEntier' in v ? v
      : 'booleen' in v ? { texte: String(v.booleen) } : 'scalaire' in v ? { texte: v.scalaire }
        : 'non' in v ? [VALEUR_NULLE, VALEUR_INDEFINIE].includes(v.non) ? { non: 'conversion String de valeur nulle' } : v
          : 'relais' in v ? v : { non: 'conversion String non scalaire' })
  })

  const estIndefini = (v) => 'absent' in v || ('non' in v && v.non === VALEUR_INDEFINIE)
  const estNul = (v) => 'non' in v && (v.non === VALEUR_NULLE || v.non === VALEUR_INDEFINIE)

  /** Le dernier étalement qui porte le champ l'emporte. */
  const valeursDuChamp = (o, e, ctx) => {
    if (ctx.preuveBooleenne && 'objet' in o && !o.preuveDirecte) return [{ non: `option ${e.texte} indécidable` }]
    const defaut = () => e.defaut ? valeurs(e.defaut, ctx) : [{ absent: true }]
    if ('absent' in o) return defaut()
    if (!('objet' in o)) return 'non' in o || 'relais' in o || 'hors' in o ? [o] : [{ non: `propriété ${e.texte}` }]

    const propre = Object.hasOwn(o.objet, e.nom)
    const debut = propre && o.debutDesEtales && Object.hasOwn(o.debutDesEtales, e.nom) ? o.debutDesEtales[e.nom] : 0
    const nombre = o.etales?.length ?? 0
    const champInitial = () => propre ? valeurs(o.objet[e.nom], o.ctx)
      : o.ferme || o.partiel ? [{ non: `propriété ${e.texte}` }] : defaut()
    if (debut === nombre) return champInitial()

    const resultats = []
    const champ = { k: 'champ', nom: e.nom, texte: e.texte }
    for (let i = nombre - 1; i >= debut; i--) {
      const etale = valeurs(o.etales[i], o.ctx).flatMap((v) => estNul(v) ? [{ absent: true }] : valeursDuChamp(v, champ, o.ctx))
      resultats.push(...etale.filter((v) => !('absent' in v)))
      if (etale.length && !etale.some((v) => 'absent' in v || ('non' in v && !estNul(v)) || 'relais' in v || 'hors' in v))
        return uniques(resultats)
    }
    return uniques([...resultats, ...champInitial()])
  }

  /** Évalue `e` dans le module `ctx.f`, paramètres de `ctx.env.fn` liés à `ctx.env.args` (null : relais). */
  function valeurs(e, ctx) {
    const k = e.k
    if (Object.hasOwn(EVALUATIONS_SANS_CONTEXTE, k)) return EVALUATIONS_SANS_CONTEXTE[k](e, valeurs)
    if (ctx.registre === 'table') {
      if (e.registreGele) return valeurs(e.registreGele, { ...ctx, registre: 'champ' })
      if (k !== 'importe') return [{ non: 'registre d’acquisition non gelé' }]
    }
    switch (k) {
      case 'negation': {
        const b = booleenDe(e.de, ctx)
        return b === null ? [{ non: 'booléen indécidable' }] : [{ booleen: !b }]
      }
      case 'garde': return gardePossible(e, ctx) ? valeurs(e.de, ctx) : []
      case 'chaine': return chaineDe(e.de, ctx)
      case 'sansProvenanceTemporaire': return valeurs(e.de, ctx).map(sansProvenanceTemporaireDe)
      case 'temporaire': return valeurs(e.prefixe, ctx).map((v) => {
        if (v.sousTmpdir === 'prefixe' && e.chaine) return { ...v, sousTmpdir: 'dossier' }
        if ('sousTmpdir' in v) return sansProvenanceTemporaireDe(v)
        if ('espace' in v) return { ...v, cheminExterne: posix.dirname(v.cheminExterne || '.') }
        const prefixe = 'texte' in v ? ancrer(v.texte) : v
        return 'chemin' in prefixe ? couverture(`corpus:${prefixe.chemin || '.'}`, 'suffixe aléatoire mkdtempSync') : prefixe
      })
      case 'fragment': return valeurs(e.de, ctx).map((base) => ({ fragment: 'texte' in base ? ancrer(base.texte) : base }))
      case 'collection': return valeurs(e.element, ctx)
      case 'reste': return ctx.env?.args?.slice(e.index).flat() ?? [{ non: 'arguments restants inconnus' }]
      case 'repertoire': return valeurs(repertoireDe(e, ctx), ctx)
      case 'aplatir': return uniques(aplatirDe(e, ctx).flatMap((de) => valeurs(de, ctx)))
      case 'portee': {
        const courant = porteesDAppel.findLast((p) => p.libre || p.nom === e.nom)
        if (courant?.libre) return [{ relais: `portée ${e.nom}` }]
        const repli = () => valeurs(e.repli, ctx)
        return courant ? courant.valeurs.flatMap((v) => {
          if ('absent' in v || ('non' in v && [VALEUR_NULLE, VALEUR_INDEFINIE].includes(v.non)) || ('texte' in v && !v.texte) ||
            ('booleen' in v && !v.booleen) || ('scalaire' in v && Number(v.scalaire) === 0)) return repli()
          return [v]
        }) : repli()
      }
      case 'poignee': return [{ poignee: argumentDe(e.de, ctx), options: ctx.env?.args?.slice(1) ?? [], origine: e.origine }]
      case 'racineGit': return valeurs(e.de, ctx).map((v) => couverture(e.origine, `racine contenant le dépôt : ${texteDeCle(cleDe(v))}`))
      case 'imageGit': {
        const args = ctx.env?.args
        const depots = args?.[e.porte.depot] ?? [{ non: 'dépôt inconnu' }]
        const image = args?.[1] ?? [{ non: 'image inconnue' }]
        const chemins = e.porte.chemins === 'reste' ? args?.slice(e.porte.depuis).flat() ?? [] : args?.[e.porte.depuis] ?? []
        return basesDuDepot(depots, e.origine).flatMap((b) => {
          if (!('chemin' in b)) return [b]
          if (image.some((x) => !('texte' in x))) return [couverture(e.origine, 'image indéterminée')]
          const cs = chemins.length ? chemins : [{ texte: '' }]
          return cs.map((c) => 'texte' in c && 'chemin' in ancrer(c.texte) && !/[*?[:]/.test(c.texte) ? { chemin: prefixeDeMotif(c.texte), sous: `image Git : ${image.map((v) => texteDeCle(cleDe(v))).join(',')}` } : couverture(e.origine, `pathspec indéterminé : ${texteDeCle(cleDe(c))}`))
        })
      }
      case 'liste': case 'union': return uniques(e.v.flatMap((x) => valeurs(x, ctx)))
      case 'projection': return uniques(e.v.flatMap((x) => valeurs(x, ctx)))
      case 'etale': return valeurs(e.de, ctx)
      case 'elementItere': return uniques(elementsDe(e.de, ctx).flatMap((x) => valeurs(x, ctx)))
      case 'projectionRappel': {
        const rappels = valeurs(e.cible, ctx)
        const rendu = elementsDe(e.de, ctx).flatMap((x) => rappels.flatMap((c) => 'native' in c && c.native === 'String' ? chaineDe(x, ctx)
          : 'fn' in c ? retour(c.fn, [argumentDElement(x, ctx)])
            : 'lambda' in c ? rendusDeLambda(c, e.texte, [argumentDElement(x, ctx)]) : [{ non: `rappel ${e.texte} non résolu` }]))
        return uniques([...rendu, ...collectionsOpaquesDe(e.de, ctx).flatMap((x) => valeurs(x, ctx))])
      }
      case 'valeursObjetAcquisition': return ctx.registre === 'champ'
        ? valeurs(e.de, ctx).flatMap((v) => 'objet' in v && !v.etales?.length
          ? Object.values(v.objet).flatMap((de) => valeurs(de, v.ctx)) : [{ non: e.raison }])
        : [{ non: e.raison }]
      case 'importe': return importe(ctx.f, e.spec, e.nom, ctx.registre)
      case 'fn': return [{ fn: { f: ctx.f, id: e.id } }]
      case 'lambda': {
        const lexique = lecture(ctx.f)?.lambdas
        const definition = lexique && Object.hasOwn(lexique, e.id) ? lexique[e.id] : null
        return definition ? [{ lambda: definition, ctx }] : [{ non: `fonction anonyme ${e.id} absente` }]
      }
      case 'objet': return [{ objet: e.v, ctx, preuveDirecte: e.objetDirect === true && !e.etales?.length, ...(e.etales ? { etales: e.etales, debutDesEtales: e.debutDesEtales } : {}), ...(e.ferme ? { ferme: true } : {}), ...(e.partiel ? { partiel: true } : {}) }]
      case 'paramLambda': {
        let env = ctx.env
        while (env && env.fn !== e.fn) env = env.parent
        if (!env?.args) return [{ non: `paramètre ${e.nom}` }]
        const arg = env.args[e.index]
        const decl = env.params?.[e.index]
        if (decl?.reste) return env.args.slice(e.index).flat()
        return (arg ?? (decl?.defaut ? valeurs(decl.defaut, { ...ctx, env }) : [{ non: `paramètre ${e.nom}` }])).map((v) => e.mute && 'objet' in v ? { ...v, preuveDirecte: false } : v)
      }
      case 'param': {
        let env = ctx.env
        while (env && env.fn !== e.fn) env = env.parent
        if (!env) return [{ non: `paramètre ${e.nom}` }]
        if (env !== ctx.env) return valeurs(e, { ...ctx, env })
        if (!ctx.env.args) return [{ relais: `${ctx.f}#${e.fn}` }]
        const fonctions = lecture(ctx.f)?.fonctions
        const decl = fonctions && Object.hasOwn(fonctions, e.fn) ? fonctions[e.fn]?.params[e.index] : null
        if (decl?.reste) return ctx.env.args.slice(e.index).flat()
        const defaut = () => decl?.defaut ? valeurs(decl.defaut, ctx) : [{ absent: true }]
        const arg = ctx.env.args[e.index]
        return uniques((arg ? arg.flatMap((v) => estIndefini(v) && decl?.defaut ? defaut() : [v]) : defaut()).map((v) => e.mute && 'objet' in v ? { ...v, preuveDirecte: false } : v))
      }
      case 'indice': {
        const selectionner = paresseuse((de, contexte) => formeLiee(de, contexte) ? selectionner(formeLiee(de, contexte).e, formeLiee(de, contexte).ctx)
          : de.k === 'appel' ? valeurs(de.cible, contexte).flatMap((c) => 'fn' in c ? retour(c.fn, de.args.map((a) => argumentDe(a, contexte)), selectionner) : [{ non: `déstructuration de tableau ${e.texte}` }])
          : de.k === 'liste' ? (de.v[e.nom] && !(de.v[e.nom].k === 'non' && de.v[e.nom].raison === 'forme OmittedExpression') ? valeurs(de.v[e.nom], contexte) : e.defaut ? valeurs(e.defaut, contexte) : [{ absent: true }])
          : de.k === 'lie' ? selectionner(de.de, de.ctx)
          : de.k === 'union' ? uniques(de.v.flatMap((x) => selectionner(x, contexte)))
          : de.k === 'garde' ? (gardePossible(de, contexte) ? selectionner(de.de, contexte) : [])
          : de.k === 'elementItere' ? uniques(elementsDe(de.de, contexte).flatMap((x) => selectionner(x, contexte)))
          : [{ non: `déstructuration de tableau ${e.texte}` }])
        return selectionner(e.de, ctx)
      }
      case 'champ': return valeurs(e.de, ctx).flatMap((o) => valeursDuChamp(o, e, ctx))
      case 'appel': {
        const args = e.args.map((a) => argumentDe(a, ctx))
        return valeurs(e.cible, ctx).flatMap((c) => 'fn' in c && `${c.fn.f}#${c.fn.id}` === DOSSIER_GIT
          ? (e.args[0] ? valeurs({ k: 'join', v: [e.args[0], { k: 'lit', v: '.git' }] }, ctx) : [{ non: 'argument absent' }])
          : 'fn' in c ? retour(c.fn, args) : 'lambda' in c ? rendusDeLambda(c, e.texte, args)
          : 'relais' in c ? [c] : [{ non: `appel ${e.texte}` }])
      }
      case 'dir': return valeurs(e.v, ctx).map((v) => 'espace' in v ? parentExterne(v) : 'chemin' in v
        ? borne(posix.dirname(v.chemin || '.')) : 'texte' in v ? { texte: posix.dirname(v.texte) } : sansProvenanceTemporaireDe(v))
      case 'join': case 'resolve': case 'concat': {
        const lier = e.k === 'concat' ? concatener : (a, s) => joindre(a, s, e.k === 'resolve')
        let acc = [{ texte: '' }]
        for (const [index, partie] of e.v.entries()) {
          const suite = valeurs(partie, ctx)
          const absente = suite.find((x) => 'absent' in x)
          const presente = suite.some((x) => !('absent' in x))
          const vus = new Map()
          const baseTemporaire = e.jointureNative && index === 0 && suite.every((x) => x.sousTmpdir === 'base')
          for (const a of acc) {
            if ('couvertureCorpusEntier' in a || suite.some((x) => 'couvertureCorpusEntier' in x)) {
              for (const x of suite) {
                if (baseTemporaire) vus.set(cleDe(x), x)
                else if (e.jointureNative && index === 1 && a.sousTmpdir === 'base' && estSegmentTemporaire(x.texte)) {
                  const v = { ...a, sousTmpdir: 'prefixe' }
                  vus.set(cleDe(v), v)
                } else for (const origine of [a, x]) {
                  if (!['couvertureCorpusEntier', 'non', 'relais', 'absent'].some((k) => k in origine)) continue
                  const v = sansProvenanceTemporaireDe(origine)
                  vus.set(cleDe(v), v)
                }
              }
              continue
            }
            if (['relais', 'non', 'absent'].some((k) => k in a)) {
              if (presente) vus.set(cleDe(a), a)
              if (absente) vus.set(cleDe(absente), absente)
              continue
            }
            for (const x of suite) {
              const v = lier(a, x)
              vus.set(cleDe(v), v)
            }
          }
          acc = [...vus.values()]
        }
        return acc
      }
      default: return [{ non: `expression ${e.k}` }]
    }
  }

  const contexteDeLambda = ({ lambda, ctx }, args) => ({ f: ctx.f, env: { fn: lambda.id, args, params: lambda.params, parent: ctx.env } })
  /** Les valeurs rendues par une fonction ANONYME (`lambda`), évaluées dans le contexte qui l'a définie : ses
   *  variables capturées s'y lient ; ses propres paramètres se lient à `args`. */
  const rendusDeLambda = (c, texte, args, transformer = valeurs) => sousPile(`retour ${c.ctx.f}#${c.lambda.id}`, args, c.ctx.env?.fn ?? c.lambda.id, () => c.lambda.retours.length
    ? uniques(c.lambda.retours.flatMap((x) => transformer(x, contexteDeLambda(c, args)))) : [{ non: `appel ${texte} sans retour` }])
  const lecturesDeLambda = (c, args) => sousPile(`lambda ${c.ctx.f}#${c.lambda.id}`, args, c.lambda.id, () => uniques(c.lambda.sites.flatMap((site) => lecturesDuSite(c.ctx.f, site, contexteDeLambda(c, args).env))))

  const coupeNommee = (non) => [{ non }]

  /** Borne la pile d'appels de la fonction `fonction` (`<nature> <module>#<nom>`) aux arguments `args`. Un appel
   *  déjà en cours AUX MÊMES arguments, une `REENTREES`+1-ième ré-entrée à d'autres arguments et la profondeur
   *  rendent un `non` nommé. Chacun dépend de la pile qui l'a vu (`dependre`). Un cycle se nomme par ses fonctions, triées : il porte le même nom quel
   *  que soit l'appel par lequel on y entre. */
  const sousPile = (fonction, args, nom, faire, surCoupe = coupeNommee) => {
    let cle = ferme ? undefined : composerCle(fonction, '(', cleDesArgs(args), ')')
    const portee = porteesDAppel.at(-1)
    const enCoursAuxMemes = pile.findIndex((p) => {
      if (p.portee !== portee) return false
      if (!ferme) return p.cle === cle
      if (p.fonction !== fonction) return false
      cle ??= composerCle(fonction, '(', cleDesArgs(args), ')')
      p.cle ??= composerCle(p.fonction, '(', cleDesArgs(p.args), ')')
      return p.cle === cle
    })
    const cycle = (depuis) => {
      dependre(depuis)
      return surCoupe(`cycle d'appels ${[...new Set(pile.slice(depuis).map((p) => p.nom))].sort().join(', ')}`)
    }
    if (enCoursAuxMemes >= 0) return cycle(enCoursAuxMemes)
    if (pile.filter((p) => p.fonction === fonction).length > REENTREES) return cycle(pile.findIndex((p) => p.fonction === fonction))
    if (pile.length >= PROFONDEUR_D_APPELS) {
      dependre(0)
      return surCoupe(`profondeur d'appels > ${PROFONDEUR_D_APPELS} (${nom})`)
    }
    pile.push(ferme ? { fonction, cle, nom, args, portee } : { fonction, cle, nom, portee })
    try { return faire() } finally { pile.pop() }
  }

  const retoursRacines = new Map()
  const retoursSousCadre = new WeakMap()
  const retour = (fn, args, transformer = valeurs) => sousPile(`retour ${fn.f}#${fn.id}`, args, fn.id, () => {
    if (!ferme || porteesDAppel.length) return calculerRetour(fn, args, transformer)
    const parent = pile.at(-2)
    let magasin = retoursRacines
    if (parent) {
      if (!retoursSousCadre.has(parent)) retoursSousCadre.set(parent, new Map())
      magasin = retoursSousCadre.get(parent)
    }
    const fonction = `${fn.f}#${fn.id}`
    if (!magasin.has(fonction)) magasin.set(fonction, new WeakMap())
    const transformeurs = magasin.get(fonction)
    if (!transformeurs.has(transformer)) transformeurs.set(transformer, new Map())
    const memo = transformeurs.get(transformer)
    const cle = cleDesArgs(args)
    const dejaRetour = memo.get(cle)
    if (dejaRetour) {
      fusionner(dejaRetour.requetes)
      return dejaRetour.rendu
    }
    const { resultat: { resultat: rendu, stable }, requetes } = tracer(() => memoisable(() => calculerRetour(fn, args, transformer)))
    if (stable) memo.set(cle, { rendu, requetes })
    return rendu
  })
  const calculerRetour = (fn, args, transformer) => {
    stade('retour', fn.f)
    const fonctions = lecture(fn.f)?.fonctions
    const decl = fonctions && Object.hasOwn(fonctions, fn.id) ? fonctions[fn.id] : null
    if (!decl) return [{ non: `fonction ${fn.id} illisible` }]
    if (decl.contrat?.retour) return transformer(decl.contrat.retour, { f: fn.f, env: { fn: fn.id, args } })
    if (decl.contrat?.namespace) {
      const rendu = { k: 'espace', racine: `${fn.f}#${fn.id}:${decl.contrat.namespace}`, chemin: '' }
      return decl.contrat.champ ? transformer({ k: 'objet', v: { [decl.contrat.champ]: rendu } }, { f: fn.f, env: null }) : transformer(rendu, { f: fn.f, env: null })
    }
    if (!decl.retours.length) return [{ non: `${fn.id} sans retour` }]
    return decl.retours.flatMap((r) => transformer(r, { f: fn.f, env: { fn: fn.id, args } }))
  }

  /** Les racines lues par la fonction `fn`, paramètres liés à `args` ; `args` null : marqueurs `relais`. */
  const lecturesDe = (fn, args) => {
    const portee = porteesDAppel.at(-1)
    const memo = !portee ? (args ? lies : libres) : portee.libre ? libresDePortee : null
    const cle = memo && composerCle(`${fn.f}#${fn.id}`, cleDesArgs(args))
    const deja = memo?.get(cle)
    if (deja) {
      fusionner(deja.requetes)
      return deja.rendu
    }
    const { resultat: { resultat: rendu, stable }, requetes } = tracer(() => memoisable(() => sousPile(`lectures ${fn.f}#${fn.id}`, args, fn.id, () => {
      const lu = lecture(fn.f)
      if (!lu) return [{ non: `module ${fn.f} illisible` }]
      const contrat = Object.hasOwn(lu.fonctions, fn.id) ? lu.fonctions[fn.id]?.contrat : null
      if (contrat?.lectures === 'corpus') return [couverture(`${fn.f}#${fn.id}`, 'résumé de lecture déclaré à la source')]
      const sites = lu.sites.filter((s) => s.dans === fn.id).flatMap((s) => lecturesDuSite(fn.f, s, { fn: fn.id, args }))
      return uniques(contrat?.portee ? [...sites, ...lecturesSousPortee(fn, args, contrat.portee)] : sites)
    }, (raison) => args && !portee && atteintLecture(fn, 'fichier')
      ? [couverture(`${fn.f}#${fn.id}`, raison)] : coupeNommee(raison))))
    if (stable && memo) memo.set(cle, { rendu, requetes })
    return rendu
  }

  // #2001
  const atteintLecture = (fn, mode = 'lecture') => {
    const modeRappel = mode === 'opaque' || mode === 'parametre'
    const prefixe = mode === 'lecture' ? '' : `${mode}:`
    const cle = prefixe + `${fn.f}#${fn.id}`
    const deja = atteintes.get(cle)
    if (deja) {
      fusionner(deja.requetes)
      return deja.oui
    }
    const { resultat: graphe, requetes } = tracer(() => {
      const sommets = new Map()
      const aLire = []
      const sommetDe = (cible) => {
        const identite = prefixe + `${cible.f}#${cible.id}`
        if (!sommets.has(identite)) {
          sommets.set(identite, { fn: cible, parents: new Set(), oui: false })
          aLire.push(identite)
        }
        return identite
      }
      sommetDe(fn)
      for (let i = 0; i < aLire.length; i++) {
        const identite = aLire[i]
        const sommet = sommets.get(identite)
        if (!peutLire(sommet.fn.f)) continue
        const lu = lecture(sommet.fn.f)
        if (!lu || !Object.hasOwn(lu.fonctions, sommet.fn.id) || !lu.fonctions[sommet.fn.id]) {
          sommet.oui = mode !== 'fichier'
          continue
        }
        const declaration = lu.fonctions[sommet.fn.id]
        const contrat = declaration.contrat
        const terminal = mode === 'opaque' ? declaration.rappelOpaque && !contrat?.portee
          : mode === 'lecture' && (contrat?.lectures === 'corpus' || contrat?.portee)
        if (terminal) {
          sommet.oui = true
          continue
        }
        for (const site of lu.sites.filter((s) => s.dans === sommet.fn.id)) {
          if (mode === 'parametre' && site.cible?.k === 'param') { sommet.oui = true; continue }
          if (modeRappel && !site.transmetRappel) continue
          if (site.lecture) {
            if (mode !== 'fichier' || site.lecture === 'fichier' || site.lecture === 'dossierPropre') sommet.oui = true
            continue
          }
          if (site.cible.k === 'importe' && MODULES_DE_TEST.has(site.cible.spec)) continue
          const cibles = valeurs(site.cible, { f: sommet.fn.f, env: null })
          if ((mode === 'lecture' || mode === 'opaque') && site.cible.k !== 'param' && (!cibles.length || cibles.some((c) => !('fn' in c))))
            sommet.oui = true
          for (const cible of cibles.filter((c) => 'fn' in c)) sommets.get(sommetDe(cible.fn)).parents.add(identite)
        }
      }
      const positives = [...sommets].filter(([, sommet]) => sommet.oui).map(([identite]) => identite)
      for (let i = 0; i < positives.length; i++) {
        for (const parent of sommets.get(positives[i]).parents) {
          const sommet = sommets.get(parent)
          if (sommet.oui) continue
          sommet.oui = true
          positives.push(parent)
        }
      }
      return sommets
    })
    for (const [identite, sommet] of graphe) atteintes.set(identite, { oui: sommet.oui, requetes })
    return atteintes.get(cle).oui
  }

  /** La fonction est-elle un RELAIS : un de ses paramètres alimente-t-il une lecture ? Une fonction déjà en
   *  cours d'évaluation est supposée relais : ses lectures liées s'évaluent, et une boucle s'y nomme (`sousPile`).
   *  Une lecture COUPÉE (`COUPE`) ne tranche pas : supposée relais, la coupe se nomme au site qui l'appelle. Toute
   *  coupe répute relais : un « non » n'est jamais l'effet de la pile qui l'a vu, et la réponse se mémoïse. */
  const estRelais = (fn) => {
    const cle = `${fn.f}#${fn.id}`
    const fonctions = lecture(fn.f)?.fonctions
    if (fonctions && Object.hasOwn(fonctions, fn.id) && (fonctions[fn.id]?.contrat?.lectures === 'corpus' || fonctions[fn.id]?.contrat?.portee)) return true
    if (!atteintLecture(fn)) return false
    const deja = relais.get(cle)
    if (deja) {
      fusionner(deja.requetes)
      return deja.oui
    }
    if (enCours.has(cle)) return true
    enCours.add(cle)
    porteesDAppel.push({ libre: true })
    try {
      const { resultat: oui, requetes } = tracer(() => lecturesDe(fn, null).some((v) => 'relais' in v || ('non' in v && COUPE.test(v.non))))
      relais.set(cle, { oui, requetes })
      return oui
    } finally {
      porteesDAppel.pop()
      enCours.delete(cle)
    }
  }

  const declarationDe = (fn) => {
    const fonctions = lecture(fn.f)?.fonctions
    return fonctions && Object.hasOwn(fonctions, fn.id) ? fonctions[fn.id] : null
  }

  const rappelNommeOpaque = (fn) => atteintLecture(fn, 'opaque')

  const appelOpaque = (f, site, env) => {
    if (site.lecture) return false
    const cibles = valeurs(site.cible, { f, env })
    return !cibles.length || cibles.some((c) => 'fn' in c ? rappelNommeOpaque(c.fn) : !('lambda' in c || 'native' in c))
  }

  const lecturesDuRappel = (callbacks, opaque) => {
    if (!callbacks.length) return [opaque]
    return callbacks.flatMap((c) => {
      if ('relais' in c) return [c]
      if ('fn' in c) {
        const sites = lecturesDe(c.fn, [])
        return rappelNommeOpaque(c.fn) ? [...sites, opaque] : sites
      }
      if (!('lambda' in c)) return [opaque]
      const env = contexteDeLambda(c, []).env
      const f = c.ctx.f
      return sousPile(`rappel ${f}#${c.lambda.id}`, [], c.lambda.id, () =>
        (c.lambda.sitesDePortee ?? c.lambda.sites).flatMap((site) => {
          if (site.rappel) return lecturesDuRappel(valeurs(site.rappel, { f, env }), opaque)
          const sites = lecturesDuSite(f, site, env)
          return appelOpaque(f, site, env) ? [...sites, opaque] : sites
        }))
    })
  }

  /** Les lectures du rappel portent la valeur dynamique fournie par le poseur. */
  const lecturesSousPortee = (fn, args, { nom, valeur, rappel }) => {
    const origine = `${fn.f}#${fn.id}`
    if (!args) return [{ relais: origine }]
    const opaque = couverture(origine, 'rappel de portée indéterminé')
    const callbacks = args[rappel] ?? []
    porteesDAppel.push({ nom, valeurs: args[valeur] ?? [{ absent: true }], opaque })
    try {
      const lues = lecturesDuRappel(callbacks, opaque)
      return uniques(lues.map((v) => 'non' in v && COUPE.test(v.non) ? couverture(origine, v.non) : v))
    } finally {
      porteesDAppel.pop()
    }
  }

  const defautPossible = (arg) => !arg || arg.some((v) => 'absent' in v || 'relais' in v ||
    ('non' in v && v.non !== VALEUR_NULLE))

  /** Les racines d'un site : la lecture elle-même, ou celles du relais appelé avec ses arguments. */
  function lecturesDuSite(f, site, env) {
    const fonctions = env && lecture(f)?.fonctions
    if (fonctions && Object.hasOwn(fonctions, env.fn) && fonctions[env.fn]?.contrat?.lectures === 'corpus') return [couverture(`${f}#${env.fn}`, 'résumé de lecture déclaré à la source')]
    const ctx = { f, env }
    if (site.defaut !== undefined && !defautPossible(env?.args?.[site.defaut])) return []
    if (site.captures?.some(({ cible, index }) => {
      const cibles = valeurs(cible, ctx)
      return cibles.length && cibles.every((c) => 'fn' in c && declarationDe(c.fn)?.contrat?.portee?.rappel === index)
    })) return []
    const arg = (i) => site.args[i] ? valeurs(site.args[i], ctx) : [{ chemin: '' }]
    if (site.lecture) {
      if (site.lecture === 'dossierPropre') return arg(0).map((v) => {
        if (v.sousTmpdir === 'dossier') return { hors: true }
        const racine = racineFinale(v)
        return 'chemin' in racine || 'relais' in racine ? racine
          : couverture(`${f}#${env?.fn ?? site.appel}`, racine.non ?? 'dossier propre indéterminé')
      })
      // L’identité suit le chemin lexical initial. Une valeur physique opaque reste couverte si une lecture la consomme.
      if (site.lecture === 'identite' || site.lecture === 'fichier') return arg(0).flatMap((v) => {
        if ('relais' in v || (site.lecture === 'fichier' && 'couvertureCorpusEntier' in v)) return [v]
        const chemin = 'texte' in v ? ancrer(v.texte) : v
        if ('chemin' in chemin && chemin.chemin) return [{ identite: chemin.chemin }]
        return site.lecture === 'fichier' ? [couverture(`${f}#${env?.fn ?? site.appel}`, chemin.non ?? 'fichier indéterminé')] : []
      })
      const porte = PORTES_GIT[site.lecture]
      if (porte) {
        const chemins = porte.chemins === 'reste'
          ? (site.args.length > porte.depuis ? site.args.slice(porte.depuis).flatMap((a) => valeurs(a, ctx)) : [{ texte: '' }])
          : (site.args[porte.depuis] ? valeurs(site.args[porte.depuis], ctx) : [{ non: 'chemins absents' }])
        const depots = basesDuDepot(arg(porte.depot), `${f}#${site.lecture}`)
        return finir(depots.flatMap((d) => 'chemin' in d ? chemins.map((c) => 'texte' in c && !('chemin' in ancrer(c.texte)) ? couverture(`${f}#${site.lecture}`, 'pathspec hors borne') : joindre(d, c)) : [d]))
      }
      if (!site.args[0]) return [{ non: 'argument absent' }]
      if (!GLOBS.has(site.lecture)) return finir(arg(0))
      const cwd = site.args[1]
        ? valeurs({ k: 'champ', de: site.args[1], nom: 'cwd', texte: 'cwd' }, ctx).map((v) => 'absent' in v ? { chemin: '' } : v)
        : [{ chemin: '' }]
      return finir(cwd.flatMap((c) => arg(0).map((m) => 'texte' in m ? joindre(c, { texte: prefixeDeMotif(m.texte) }) : m)))
    }
    const cibles = valeurs(site.cible, ctx)
    const portee = porteesDAppel.findLast((p) => !p.libre)
    const appelDeParametre = site.cible.k === 'param'
    const opaques = portee && appelDeParametre && (!cibles.length || cibles.some((c) => 'non' in c && !estNul(c)))
      ? [portee.opaque] : []
    if (appelDeParametre && !cibles.some((c) => 'lambda' in c || (portee && 'fn' in c))) return opaques
    const relaisNomme = (fn) => estRelais(fn) || (portee && atteintLecture(fn, 'parametre'))
    const lecteur = (c) => 'lambda' in c
      ? c.lambda.sites.some((s) => s.lecture || valeurs(s.cible, c.ctx).some((v) => 'fn' in v && atteintLecture(v.fn)))
      : portee && 'fn' in c && atteintLecture(c.fn)
    // Sans relais appelé, seul un rappel lecteur ouvre l'appel : ses autres arguments ne s'évaluent pas. MyEdO/game#5686
    if (!cibles.some((c) => 'lambda' in c || 'relais' in c || ('fn' in c && relaisNomme(c.fn))) &&
      !site.args.some((a) => (['lambda', 'param', 'paramLambda'].includes(a.k) || (portee && ['fn', 'importe'].includes(a.k))) && argumentDe(a, ctx).some(lecteur))) return opaques
    const args = site.args.map((a) => argumentDe(a, ctx))
    const callbackLecteur = args.flat().some(lecteur)
    const lectures = cibles.flatMap((c) => 'fn' in c ? (relaisNomme(c.fn) || callbackLecteur ? finir(lecturesDe(c.fn, args)) : [])
      : 'lambda' in c ? finir(lecturesDeLambda(c, args)) : 'relais' in c ? [c] : [])
    return opaques.length ? [...opaques, ...lectures] : lectures
  }

  const finir = (vals) => uniques(vals).filter((v) => !('absent' in v))
    .map(racineFinale)

  const evaluerSite = (f, site) => {
    const vals = finir(lecturesDuSite(f, site, site.dans ? { fn: site.dans, args: null } : null))
    if (!vals.length) return null
    return { ligne: site.ligne, appel: site.appel, relais: vals.some((v) => 'relais' in v), valeurs: vals.filter((v) => !('relais' in v)) }
  }

  /** Les entrées du registre se lisent dans l'image, dans l'ordre de sélection d'un générateur. */
  const registres = new Map()
  const registreDe = (fn, expression) => {
    const cle = `${fn.f}#${fn.id}`
    if (!registres.has(cle)) registres.set(cle, tracer(() => valeurs(expression, { f: fn.f, env: null, registre: 'table' })
      .map((entree) => {
        if (!('objet' in entree) || entree.etales?.length || !Object.hasOwn(entree.objet, 'script') || !Object.hasOwn(entree.objet, 'targets')) return null
        const script = valeurs(entree.objet.script, entree.ctx)
        const motifs = valeurs(entree.objet.targets, entree.ctx).filter((v) => !('absent' in v))
        return script.length === 1 && 'texte' in script[0] && motifs.every((m) => 'texte' in m)
          ? { script: script[0].texte, motifs: motifs.map((m) => m.texte) } : null
      })))
    const { resultat, requetes } = registres.get(cle)
    fusionner(requetes)
    return resultat
  }
  const scriptDe = (cible, registre) => {
    for (const entree of registre) {
      if (!entree) return null
      if (entree.motifs.some((motif) => correspondGlob(cible, motif))) return entree.script
    }
    return null
  }

  return {
    ...(ferme ? { siteDe: (f, index) => evaluerSite(f, lecture(f).sites[index]) } : {}),
    /** Les sites de lecture d'un module et leurs racines ; un site RELAIS (racine liée à un paramètre de
     *  sa fonction) rend `relais: true`, ses racines se lisent chez ses appelants. */
    sitesDe(f) {
      const lu = lecture(f)
      if (!lu) return []
      const rendus = []
      for (const site of lu.sites) {
        const rendu = evaluerSite(f, site)
        if (rendu) rendus.push(rendu)
      }
      return rendus
    },
    /** Les acquisitions prouvées au site qui choisit une cible, avant le chargeur commun. */
    acquisitionsDe(f) {
      const lu = lecture(f)
      if (!lu) return []
      const rendus = []
      for (const site of lu.sites) {
        if (site.cible?.k !== 'importe' || !APPEL_D_ACQUISITION.test(site.cible.nom)) continue
        const ctx = { f, env: site.dans ? { fn: site.dans, args: null } : null }
        for (const val of valeurs(site.cible, ctx)) {
          if (!('fn' in val)) continue
          const { fn } = val
          const fonctions = lecture(fn.f)?.fonctions
          const acquisition = fonctions && Object.hasOwn(fonctions, fn.id) && fonctions[fn.id].contrat?.acquisition
          if (!acquisition || !site.args[acquisition.argument]) continue
          const cibles = valeurs(site.args[acquisition.argument], ctx).filter((v) => !('absent' in v))
          if (!cibles.length || cibles.some((v) => !('texte' in v))) continue
          const registre = registreDe(fn, acquisition.registre)
          for (const { texte } of cibles) {
            const script = scriptDe(texte, registre)
            if (script) rendus.push({ script, ligne: site.ligne })
          }
        }
      }
      return rendus
    },
    /** Les noms exportés de `f` qui désignent un relais. */
    relaisExportes(f) {
      const lu = lecture(f)
      if (!lu) return []
      return Object.entries(lu.exports).filter(([, e]) => (e.k === 'fn' || e.k === 'importe') &&
        valeurs(e, { f, env: null }).some((v) => 'fn' in v && estRelais(v.fn))).map(([nom]) => nom)
    },
    valeurs,
    /** `faire()` et les requêtes qu'il a posées (`requeteDe`). */
    tracer,
  }
}

/** Une REQUÊTE de l'évaluateur, en texte : `lecture` d'un module, `cible` d'un spécificateur, `peutLire`. */
export const requeteDe = (...parties) => JSON.stringify(parties)

/** Les parties d'une requête (`requeteDe`). */
export const partiesDeRequete = (requete) => JSON.parse(requete)

/** Le préfixe sans métacaractère d'un motif de glob. */
const prefixeDeMotif = (motif) => {
  const segments = motif.split('/')
  const i = segments.findIndex((s) => /[*?[{]/.test(s))
  return (i < 0 ? segments : segments.slice(0, i)).join('/')
}

const ancrer = (texte) => /^([a-zA-Z]:)?[\\/]/.test(texte) ? { non: `chemin absolu ${texte}` } : borne(posix.normalize(texte.replace(/\\/g, '/')))
const borne = (chemin) => {
  const net = chemin.replace(/\/+$/, '').replace(/^\.$/, '')
  return net === '..' || net.startsWith('../') ? { hors: true } : { chemin: net }
}

function joindre(a, s, absoluRemplace = false) {
  if ('couvertureCorpusEntier' in a || 'couvertureCorpusEntier' in s) return 'couvertureCorpusEntier' in a ? a : s
  if ('poignee' in a || 'poignee' in s) return { non: 'poignée de dépôt non chemin' }
  if ('relais' in a || 'relais' in s) return 'relais' in a ? a : s
  if ('non' in a && 'espace' in s) return couverture(s.espace, a.non)
  if ('non' in s && 'espace' in a) return couverture(a.espace, s.non)
  if ('non' in a) return a
  if ('absent' in a || 'absent' in s) return 'absent' in a ? a : s
  if ('fragment' in s) {
    const base = 'texte' in a ? ancrer(a.texte) : a
    return JSON.stringify(s.fragment) === JSON.stringify(base) ? couverture('espace' in base ? base.espace : `corpus:${base.chemin || '.'}`, 'descente par fragment de namespace susceptible de lien') : { non: 'fragment de répertoire hors de sa base' }
  }
  if ('espace' in a) {
    if (!('texte' in s)) return couverture(a.espace, 'suffixe externe indéterminé')
    if (/^([a-zA-Z]:)?[\\/]/.test(s.texte)) return couverture(a.espace, `chemin absolu ${s.texte}`)
    const cheminExterne = posix.join(a.cheminExterne || '.', s.texte.replace(/\\/g, '/'))
    return cheminExterne === '..' || cheminExterne.startsWith('../') ? couverture(a.espace, 'sortie du namespace externe') : { ...a, cheminExterne }
  }
  if ('espace' in s) return 'texte' in a && !a.texte ? s : couverture(s.espace, 'namespace externe recomposé')
  if ('hors' in a || 'hors' in s) return { non: 'origine extérieure sans borne' }
  if ('non' in s) {
    const prefixe = 'chemin' in a ? a : a.texte ? ancrer(a.texte) : null
    return prefixe && 'chemin' in prefixe ? couverture(`corpus:${prefixe.chemin || '.'}`, s.non) : s
  }
  if (['fn', 'objet', 'lambda', 'booleen', 'scalaire', 'native'].some((k) => k in s)) return { non: 'racine non chemin' }
  if ('chemin' in s) return s
  if ('chemin' in a) return /^([a-zA-Z]:)?[\\/]/.test(s.texte) && absoluRemplace ? { non: `chemin absolu ${s.texte}` } : borne(posix.join(a.chemin || '.', s.texte.replace(/\\/g, '/')))
  return { texte: a.texte ? absoluRemplace && /^([a-zA-Z]:)?[\\/]/.test(s.texte) ? s.texte : posix.join(a.texte, s.texte) : s.texte }
}

const parentExterne = (v) => v.cheminExterne && v.cheminExterne !== '.'
  ? { ...v, cheminExterne: posix.dirname(v.cheminExterne) } : couverture(v.espace, 'parent du namespace externe')

const couverture = (origine, raison) => ({ couvertureCorpusEntier: { origine, raison } })

const estSegmentTemporaire = (texte) => typeof texte === 'string' && /^[A-Za-z0-9_-]+$/.test(texte)
const sansProvenanceTemporaire = (de) => de.k === 'sansProvenanceTemporaire' ? de : { k: 'sansProvenanceTemporaire', de }
const sansProvenanceTemporaireDe = (v) => 'sousTmpdir' in v ? { couvertureCorpusEntier: v.couvertureCorpusEntier } : v

const racineFinale = (v) => 'poignee' in v ? { non: 'poignée de dépôt non chemin' } : 'couvertureCorpusEntier' in v
  ? { chemin: '', sous: `couverture corpus entier : ${v.couvertureCorpusEntier.origine} — ${v.couvertureCorpusEntier.raison}` }
  : 'non' in v && v.non === VALEUR_INDEFINIE ? { non: VALEUR_NULLE }
    : 'espace' in v ? v.cheminExterne && v.cheminExterne !== '.' ? racineFinale(couverture(v.espace, 'descente dans namespace susceptible de lien')) : { hors: true }
    : 'fragment' in v ? { non: 'fragment de répertoire sans sa base' }
      : 'texte' in v ? ancrer(v.texte)
        : ['fn', 'objet', 'lambda', 'booleen', 'scalaire', 'native'].some((k) => k in v) ? { non: 'racine non chemin' } : v

/** Concaténation de gabarit : un chemin suivi d'un texte s'y joint, séparateur de tête retiré. */
function concatener(a, s) {
  if (('chemin' in a || 'espace' in a) && 'texte' in s) return joindre(a, { texte: s.texte.replace(/^[\\/]+/, '') })
  if ('texte' in a && 'texte' in s) return { texte: a.texte + s.texte }
  if ('texte' in a && !a.texte) return s
  return joindre(a, s)
}

/**
 * La valeur d'une racine (`Expr`) sans module ni import : chemins POSIX relatifs au dépôt, lieu HORS du
 * dépôt (`{ hors: true }`), ou `{ non: raison }`. Une chaîne nue est relative à la racine du dépôt.
 * @param {Expr} e
 * @param {{ lambdas?: Lecture['lambdas'] }} [options]
 * @returns {Valeur[]}
 */
export function evaluer(e, { lambdas } = {}) {
  const lu = lambdas ? { lambdas, fonctions: {}, exports: {}, sites: [], etoiles: [] } : null
  return evaluateurDuDepot({ lecture: () => lu, cible: () => null }).valeurs(e, { f: '', env: null })
    .filter((v) => !('absent' in v)).map(racineFinale)
}

/** Les fonctions que lit le régime d'ACQUISITION (`valeursDAcquisition`), par `<module>#<export>` : un module du dépôt
 *  par son chemin, un module de Node par son nom nu. */
const JOINDRE = 'path#join'
const RESOUDRE = 'path#resolve'
const CHEMIN_D_URL = 'url#fileURLToPath'
const URL_DE_CHEMIN = 'url#pathToFileURL'
const LISTER = `${MODULE_LISTER}#listerEntrees`
const LISTER_ARBRE = `${MODULE_LISTER}#listerArbre`
/** Les modules de Node que lit ce régime, sous leurs deux spécificateurs. */
const MODULES_DE_NODE = Object.freeze({ 'node:path': 'path', path: 'path', 'node:url': 'url', url: 'url' })

/** Les enveloppes de TYPE, qui rendent leur opérande inchangé. */
const ENVELOPPES_DE_TYPE = ['isParenthesizedExpression', 'isAsExpression', 'isNonNullExpression', 'isSatisfiesExpression']

/** Les parents de chaque nœud d'un arbre, posés une fois par arbre. */
const parentsParArbre = new WeakMap()
const parentsDe = (arbre) => {
  if (!parentsParArbre.has(arbre)) {
    const parents = new Map()
    const marquer = (n) => n.forEachChild((e) => { parents.set(e, n); marquer(e) })
    marquer(arbre)
    parentsParArbre.set(arbre, parents)
  }
  return parentsParArbre.get(arbre)
}

/**
 * Les VALEURS D'ACQUISITION de l'argument `argument` d'une acquisition calculée du module `rel` (#3058 B2), en forme
 * FERMÉE : seule une liste blanche de formes se lit, toute autre rend `{ non: raison }`. Les transparences du régime de
 * lecture (`evaluateurDuDepot`) ne s'y appliquent pas. Formes lues :
 *   · un littéral de chaîne : `{ specificateur }`, à résoudre comme celui d'un import du module ;
 *   · `join(<base>, …segments)` et `resolve(…)`, liés à `node:path` : `join` sur une base ANCRÉE (un chemin du dépôt),
 *     `resolve` sur une base ancrée ou un texte, ancré à la racine du dépôt ; des segments de chaîne ;
 *   · `fileURLToPath(new URL(<littéral>, import.meta.url))`, lié à `node:url` : le chemin du module ;
 *   · `pathToFileURL(x).href`, lié à `node:url` : `x`, un texte ancré à la racine ;
 *   · une liaison `const` de l'une de ces formes, ou l'export `const` d'un module du dépôt ;
 *   · l'élément d'une constante GELÉE à sa déclaration (`Object.freeze(<tableau d'objets littéraux>.map(Object.freeze))`,
 *     le global `Object` non lié) rendu par `find`, et ses champs ;
 *   · la DESCENTE directe `join(<dossier>, <entrée>.nom)`, où `<entrée>` est le paramètre du rappel de `map` sur
 *     `listerEntrees(<dossier>).entrees` (filtré ou non par `filter`) et `<dossier>` un chemin du dépôt, ou
 *     `join(<dossier>, <chemin>)`, où `<chemin>` est celui du rappel de `map` sur `listerArbre(<dossier>, …)` : `{ dossier }`.
 * Un chemin exact rend `{ fichier }`. Les liaisons se résolvent par portée lexicale ; une liaison multiple, un
 * paramètre (relais) ou une forme non lue rendent `non`.
 * @param {string} rel chemin POSIX du module, relatif au dépôt
 * @param {import('typescript/ast').SourceFile} arbre
 * @param {import('typescript/ast').Node | undefined} argument
 * @param {{ arbreDe: (rel: string) => import('typescript/ast').SourceFile | null, cible: (rel: string, spec: string) => string | null }} depot
 *   l'arbre d'un module du dépôt (`null` s'il n'est pas lisible), et le module qu'un spécificateur d'un module désigne
 * @returns {({ fichier: string } | { dossier: string } | { specificateur: string } | { non: string })[]}
 */
export function valeursDAcquisition(rel, arbre, argument, { arbreDe, cible }) {
  const ts = typescript()
  const non = (raison) => [{ non: raison }]
  const texteDe = (n, m) => m.arbre.text.slice(n.getStart(m.arbre), n.getEnd()).replace(/\s+/g, ' ')
  const est = (n, predicats) => predicats.some((p) => ts[p](n))
  const contexteDe = (r) => {
    const a = r === rel ? arbre : arbreDe(r)
    return a ? { rel: r, arbre: a, parents: parentsDe(a) } : null
  }

  /** Les identifiants liés par un nom de déclaration (identifiant ou motif, trous compris). */
  const nomsLies = (nom) => ts.isIdentifier(nom) ? [nom]
    : ts.isObjectBindingPattern(nom) || ts.isArrayBindingPattern(nom) ? nom.elements.flatMap((e) => ts.isBindingElement(e) && e.name ? nomsLies(e.name) : []) : []
  /** Les `var` d'une portée de fonction, hors fonctions imbriquées. */
  const varsDe = (n, nom) => {
    const vus = []
    parcourirVarsDePortee(ts, n, (d) => {
      for (const id of nomsLies(d.name)) if (id.text === nom) vus.push({ genre: 'var', declaration: d, id })
    })
    return vus
  }
  /** Les déclarations de `nom` que pose la portée `p`. */
  const declarationsDe = (p, nom) => {
    const vus = []
    const poserListe = (liste, genre) => {
      for (const d of liste.declarations) for (const id of nomsLies(d.name))
        if (id.text === nom) vus.push({ genre: genre ?? ((liste.flags & ts.NodeFlags.BlockScoped) === ts.NodeFlags.Const && ts.isIdentifier(d.name) ? 'const' : 'autre'), declaration: d, id })
    }
    if (ts.isSourceFile(p) || ts.isBlock(p) || ts.isModuleBlock(p) || ts.isCaseClause(p) || ts.isDefaultClause(p)) {
      for (const s of p.statements) {
        if (ts.isVariableStatement(s) && (s.declarationList.flags & ts.NodeFlags.BlockScoped) !== 0) poserListe(s.declarationList)
        else if ((ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s) || ts.isEnumDeclaration(s)) && s.name?.text === nom) vus.push({ genre: 'autre', declaration: s, id: s.name })
        else if (ts.isImportDeclaration(s) && s.importClause) {
          const c = s.importClause
          if (c.name?.text === nom) vus.push({ genre: 'defaut', declaration: s, id: c.name })
          const liees = c.namedBindings
          if (liees && ts.isNamespaceImport(liees) && liees.name.text === nom) vus.push({ genre: 'espace', declaration: s, id: liees.name })
          else if (liees && ts.isNamedImports(liees)) for (const e of liees.elements) if (e.name.text === nom) vus.push({ genre: 'nommee', declaration: s, id: e.name, importe: (e.propertyName ?? e.name).text })
        } else if (ts.isImportEqualsDeclaration(s) && s.name.text === nom) vus.push({ genre: 'autre', declaration: s, id: s.name })
      }
      if (ts.isSourceFile(p)) vus.push(...varsDe(p, nom))
    } else if (est(p, FONCTIONS)) {
      for (const prm of p.parameters) for (const id of nomsLies(prm.name)) if (id.text === nom) vus.push({ genre: 'parametre', declaration: prm, id })
      if (ts.isFunctionExpression(p) && p.name?.text === nom) vus.push({ genre: 'autre', declaration: p, id: p.name })
      if (p.body) vus.push(...varsDe(p.body, nom))
    } else if ((ts.isForStatement(p) || ts.isForInStatement(p) || ts.isForOfStatement(p)) && p.initializer && ts.isVariableDeclarationList(p.initializer)) poserListe(p.initializer, 'autre')
    else if (ts.isCatchClause(p) && p.variableDeclaration) for (const id of nomsLies(p.variableDeclaration.name)) { if (id.text === nom) vus.push({ genre: 'autre', declaration: p, id }) }
    else if (ts.isClassExpression(p) && p.name?.text === nom) vus.push({ genre: 'autre', declaration: p, id: p.name })
    return vus
  }
  /** La déclaration qui lie l'identifiant `id` du module `m`, `null` pour un global, `{ non }` pour une liaison multiple. */
  const liaisonDe = (id, m) => {
    for (let p = m.parents.get(id); p; p = m.parents.get(p)) {
      const vus = declarationsDe(p, id.text)
      if (vus.length > 1) return { non: `liaison multiple ${id.text}` }
      if (vus.length === 1) return vus[0]
    }
    return null
  }
  /** Le spécificateur littéral d'une déclaration d'import. */
  const specDe = (declaration) => ts.isStringLiteralLikeNode(declaration.moduleSpecifier) ? declaration.moduleSpecifier.text : null
  /** Le module qu'un spécificateur désigne : `path`/`url` de Node, ou un module du dépôt ; `null` sinon. */
  const moduleDe = (spec, m) => Object.hasOwn(MODULES_DE_NODE, spec) ? MODULES_DE_NODE[spec] : spec.startsWith('.') ? cible(m.rel, spec) : null
  /** La fonction (`<module>#<export>`) que désigne l'appelé `n` du module `m`, `null` hors de la liste. */
  const fonctionDe = (n, m) => {
    if (ts.isIdentifier(n)) {
      const l = liaisonDe(n, m)
      if (!l || l.genre !== 'nommee') return null
      const module = moduleDe(specDe(l.declaration) ?? '', m)
      return module ? `${module}#${l.importe}` : null
    }
    if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression)) {
      const l = liaisonDe(n.expression, m)
      if (!l || (l.genre !== 'defaut' && l.genre !== 'espace')) return null
      return moduleDe(specDe(l.declaration) ?? '', m) === 'path' ? `path#${n.name.text}` : null
    }
    return null
  }
  const estImportMetaUrl = (n) => ts.isPropertyAccessExpression(n) && n.name.text === 'url' && ts.isMetaProperty(n.expression) &&
    n.expression.keywordToken === ts.SyntaxKind.ImportKeyword && n.expression.name.text === 'meta'
  /** Un chemin du dépôt depuis un texte relatif à `base` (chemin du dépôt) ; hors du dépôt, `non`. */
  const ancre = (base, t) => {
    const v = borne(posix.join(base || '.', t.replace(/\\/g, '/')))
    return 'chemin' in v ? v : { non: `hors du dépôt : ${t}` }
  }

  /** Le dossier listé que nomme le paramètre `prm` du rappel de `map`, entrée de `listerEntrees(<dossier>).entrees`, ou
   *  chemin de `listerArbre(<dossier>, …)` sous `arbreEntier`. */
  const dossierDEntree = (prm, m, profondeur, arbreEntier = false) => {
    const fn = m.parents.get(prm)
    const appel = fn && m.parents.get(fn)
    if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) || fn.parameters[0] !== prm || !ts.isIdentifier(prm.name) || !appel ||
      !ts.isCallExpression(appel) || appel.arguments[0] !== fn || !ts.isPropertyAccessExpression(appel.expression) || appel.expression.name.text !== 'map')
      return { non: `paramètre ${texteDe(prm, m)} : relais` }
    let recu = appel.expression.expression
    while (ts.isCallExpression(recu) && ts.isPropertyAccessExpression(recu.expression) && recu.expression.name.text === 'filter') recu = recu.expression.expression
    const liste = arbreEntier ? recu : ts.isPropertyAccessExpression(recu) && recu.name.text === 'entrees' ? recu.expression : null
    if (!liste || !ts.isCallExpression(liste) || fonctionDe(liste.expression, m) !== (arbreEntier ? LISTER_ARBRE : LISTER) ||
      liste.arguments.length < 1 || liste.arguments.length > (arbreEntier ? 2 : 1))
      return { non: `paramètre ${prm.name.text} : relais hors d'une descente de ${arbreEntier ? 'listerArbre' : 'listerEntrees'}` }
    const dossiers = evaluer(liste.arguments[0], m, profondeur + 1)
    return dossiers.length === 1 && 'chemin' in dossiers[0] ? { dossier: dossiers[0].chemin } : { non: `dossier listé non ancré : ${texteDe(liste.arguments[0], m)}` }
  }

  /** La valeur d'une liaison `id` du module `m` (constante locale, export constant d'un module du dépôt). */
  const valeurDeLiaison = (id, m, profondeur) => {
    const l = liaisonDe(id, m)
    if (l === null) return non(`global ${id.text}`)
    if ('non' in l) return [l]
    if (l.genre === 'const' && l.declaration.initializer) return evaluer(l.declaration.initializer, m, profondeur + 1)
    if (l.genre === 'parametre') return [{ parametre: l.declaration, m }]
    if (l.genre === 'nommee') {
      const spec = specDe(l.declaration) ?? ''
      const autre = spec.startsWith('.') ? cible(m.rel, spec) : null
      const m2 = autre && contexteDe(autre)
      if (!m2) return non(`liaison ${id.text} hors d'un module du dépôt (${spec})`)
      for (const s of m2.arbre.statements)
        if (ts.isVariableStatement(s) && s.modifiers?.some((x) => x.kind === ts.SyntaxKind.ExportKeyword) && (s.declarationList.flags & ts.NodeFlags.BlockScoped) === ts.NodeFlags.Const)
          for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name) && d.name.text === l.importe && d.initializer) return evaluer(d.initializer, m2, profondeur + 1)
      return non(`${l.importe} n'est pas un export const de ${autre}`)
    }
    return non(`liaison ${id.text} hors de la liste (${l.genre})`)
  }

  /** `n` est-il `Object.freeze`, sur le global `Object` qu'aucune liaison du module ne masque ? */
  const estObjectFreeze = (n, m) => ts.isPropertyAccessExpression(n) && n.name.text === 'freeze' && ts.isIdentifier(n.expression) &&
    n.expression.text === 'Object' && liaisonDe(n.expression, m) === null

  /** Le champ `cle` d'un objet littéral gelé. */
  const champ = ({ noeud, m }, cle, profondeur) => {
    if (noeud.properties.some((p) => !ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p))) return non(`objet à étalement ou méthode : ${cle}`)
    const vus = noeud.properties.filter((p) => (ts.isIdentifier(p.name) || ts.isStringLiteralLikeNode(p.name)) && p.name.text === cle)
    if (vus.length !== 1 || noeud.properties.some((p) => ts.isComputedPropertyName(p.name))) return non(`champ ${cle} absent ou calculé`)
    return ts.isShorthandPropertyAssignment(vus[0]) ? valeurDeLiaison(vus[0].name, m, profondeur) : evaluer(vus[0].initializer, m, profondeur + 1)
  }

  /** Le produit des valeurs des arguments d'un appel. */
  const produit = (listes) => listes.reduce((acc, l) => acc.flatMap((a) => l.map((v) => [...a, v])), [[]])

  /** @returns {object[]} */
  function evaluer(n, m, profondeur) {
    if (profondeur > PROFONDEUR) return non('profondeur')
    if (!n) return non('argument absent')
    if (est(n, ENVELOPPES_DE_TYPE)) return evaluer(n.expression, m, profondeur + 1)
    if (ts.isStringLiteralLikeNode(n)) return [{ texte: n.text }]
    if (ts.isIdentifier(n)) return valeurDeLiaison(n, m, profondeur)
    if (ts.isPropertyAccessExpression(n)) {
      if (n.name.text === 'href' && ts.isCallExpression(n.expression) && fonctionDe(n.expression.expression, m) === URL_DE_CHEMIN && n.expression.arguments.length === 1)
        return evaluer(n.expression.arguments[0], m, profondeur + 1).map((v) => 'texte' in v ? /^([a-zA-Z]:)?[\\/]/.test(v.texte) ? { non: `chemin absolu ${v.texte}` } : ancre('', v.texte)
          : 'chemin' in v || 'descente' in v || 'non' in v ? v : { non: `pathToFileURL d'une valeur non chemin : ${texteDe(n, m)}` })
      return evaluer(n.expression, m, profondeur + 1).flatMap((v) => 'objet' in v ? champ(v.objet, n.name.text, profondeur)
        : 'parametre' in v && n.name.text === 'nom' ? [(() => { const d = dossierDEntree(v.parametre, v.m, profondeur); return 'dossier' in d ? { nomDEntree: d.dossier } : d })()]
          : 'non' in v ? [v] : [{ non: `champ ${n.name.text} d'une valeur hors de la liste : ${texteDe(n, m)}` }])
    }
    if (ts.isCallExpression(n)) {
      const fonction = fonctionDe(n.expression, m)
      const args = () => n.arguments.map((a) => evaluer(a, m, profondeur + 1))
      if (fonction === JOINDRE) return produit(args()).map((vs) => {
        const [base, ...segments] = vs
        const echec = vs.find((v) => 'non' in v)
        if (echec) return echec
        if (vs.length === 2 && 'chemin' in base && 'nomDEntree' in segments[0] && segments[0].nomDEntree === base.chemin) return { descente: base.chemin }
        if (vs.length === 2 && 'chemin' in base && 'parametre' in segments[0]) {
          const d = dossierDEntree(segments[0].parametre, segments[0].m, profondeur, true)
          if ('non' in d) return d
          if (d.dossier === base.chemin) return { descente: base.chemin }
        }
        if (!base || !('chemin' in base)) return { non: `join sur une base non ancrée : ${texteDe(n, m)}` }
        if (!segments.every((s) => 'texte' in s)) return { non: `join d'un segment hors de la liste : ${texteDe(n, m)}` }
        return ancre(base.chemin, posix.join('.', ...segments.map((s) => s.texte)))
      })
      if (fonction === RESOUDRE) return produit(args()).map((vs) => vs.reduce((acc, v) => 'non' in acc ? acc : 'non' in v ? v : 'chemin' in v ? v
        : 'texte' in v ? /^([a-zA-Z]:)?[\\/]/.test(v.texte) ? { non: `chemin absolu ${v.texte}` } : ancre(acc.chemin, v.texte)
          : { non: `resolve d'un segment hors de la liste : ${texteDe(n, m)}` }, { chemin: '' }))
      if (fonction === CHEMIN_D_URL) {
        const [u] = n.arguments
        const lit = u && ts.isNewExpression(u) && ts.isIdentifier(u.expression) && u.expression.text === 'URL' && liaisonDe(u.expression, m) === null &&
          u.arguments?.length === 2 && ts.isStringLiteralLikeNode(u.arguments[0]) && estImportMetaUrl(u.arguments[1]) ? u.arguments[0].text : null
        return lit === null ? non(`fileURLToPath hors de new URL(<littéral>, import.meta.url) : ${texteDe(n, m)}`) : [ancre(posix.dirname(m.rel), lit)]
      }
      if (estObjectFreeze(n.expression, m)) {
        const tableau = n.arguments.length === 1 &&
          tableauGeleDe(ts, n.arguments[0], (rappel) => estObjectFreeze(rappel, m))
        return tableau ? [{ tableauGele: { noeud: tableau, m } }] : non(`Object.freeze hors de Object.freeze(<tableau littéral>.map(Object.freeze)) : ${texteDe(n, m)}`)
      }
      if (ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'find' && n.arguments.length === 1)
        return evaluer(n.expression.expression, m, profondeur + 1).flatMap((v) => 'tableauGele' in v
          ? v.tableauGele.noeud.elements.map((e) => ts.isObjectLiteralExpression(e) ? { objet: { noeud: e, m: v.tableauGele.m } } : { non: `élément non littéral d'une constante gelée : ${texteDe(e, v.tableauGele.m)}` })
          : 'non' in v ? [v] : [{ non: `find sur une collection non gelée : ${texteDe(n, m)}` }])
      return non(`appel hors de la liste : ${texteDe(n, m)}`)
    }
    return non(`forme hors de la liste : ${texteDe(n, m)}`)
  }

  const m = contexteDe(rel)
  return evaluer(argument, m, 0).map((v) => 'texte' in v ? { specificateur: v.texte } : 'chemin' in v ? { fichier: v.chemin }
    : 'descente' in v ? { dossier: v.descente } : 'non' in v ? { non: v.non }
      : 'parametre' in v ? { non: `paramètre ${texteDe(v.parametre, v.m)} : relais` } : { non: 'valeur non chemin' })
}
