/** La LECTURE d'un module en expressions : ce que ses liaisons, ses appels et ses exports valent, sans le jouer. L'évaluation :
 *  `../racinesBalayees.mjs`. */
import { posix } from 'node:path'
import { typescript } from '../dialecte.mjs'
import { sansProvenanceTemporaire, VALEUR_INDEFINIE, VALEUR_NULLE } from './chemins.mjs'

/** Les primitives de LECTURE et de LISTAGE du système de fichiers : l'argument 0 est la racine. Une
 *  sonde d'absence (`existsSync`, `statSync`) est une lecture : un fichier qui apparaît change son verdict.
 *  Le contrat `identite` remplace les sondes qui remontent depuis le paramètre indiqué par une dépendance à son chemin.
 *  `dossierPropre` couvre le listage direct et la lecture sur descripteur d'un enfant prouvé du même dossier.
 *  La primitive qui déclare ce contrat vérifie l'identité du dossier et la propriété du fichier avant la lecture. */
const PRIMITIVES = Object.freeze(['readFileSync', 'readFile', 'readdirSync', 'readdir', 'opendirSync', 'existsSync', 'statSync', 'globSync', 'glob'])
export const GLOBS = new Set(['globSync', 'glob'])
export const MODULE_LISTER = 'scripts/guards/lib/lister.mjs'

/** Les portes de `git/images.mjs` qui passent leurs pathspecs à git, seul listeur d'image : le processus
 *  enfant est opaque à l'arbre syntaxique, la porte DÉCLARE donc ce qu'elle lit (`depot` : index du
 *  dépôt ; `depuis` : premier chemin, `reste` ou un tableau en `argument`). */
export const PORTES_GIT = Object.freeze({
  listerImage: Object.freeze({ depot: 0, depuis: 2, chemins: 'reste' }),
  lireEnLot: Object.freeze({ depot: 0, depuis: 2, chemins: 'argument' }),
})

/** La primitive canonique du DOSSIER GIT d'une racine (`<module>#<fonction>`) : le modèle la pose en `<x>/.git`, la
 *  valeur réelle d'un worktree lié est `<commun>/worktrees/<nom>` ; dans les deux cas une racine exacte que rien
 *  de suivi n'habite, `git help gitrepository-layout`. */
export const DOSSIER_GIT = 'scripts/hooks/barriere-outil.mjs#gitDirDe'

/** Préfiltre textuel : un module sans appel nommé d'une lecture n'a aucun site de base. */
export const APPEL_DE_LECTURE = new RegExp(`\\bCONTRATS_DE_DERIVATION\\b|\\b(?:${[...PRIMITIVES, ...Object.keys(PORTES_GIT)].join('|')})\\s*\\(`)

const CHEMINS = new Set(['join', 'resolve'])
/** Les receveurs d'un `join`/`resolve` de chemin : le module `node:path` et ses variantes. */
const MODULES_DE_CHEMIN = new Set(['path', 'posix', 'win32'])
/** Les modules qui jouent et jugent un test : aucun de leurs exports ne lit un chemin du dépôt. MyEdO/game#5686 */
export const MODULES_DE_TEST = new Set(['vitest', 'node:test', 'node:assert', 'node:assert/strict'])
const ITERATEURS = new Set(['map', 'flatMap', 'forEach', 'filter', 'some', 'every', 'find'])
/** Ce qui rend une PARTIE de son receveur : la valeur du receveur la couvre. */
const SOUS_ENSEMBLES = new Set(['filter', 'sort', 'toSorted', 'slice', 'find'])
/** Ce qui rend les valeurs rendues par son rappel, élément du receveur lié à son premier paramètre. */
const PROJECTIONS = new Set(['map', 'flatMap'])
export const PROFONDEUR = 24
/** La profondeur d'appels imbriqués d'une évaluation ; au-delà, `non` nommé. */
export const PROFONDEUR_D_APPELS = 16
/** Les ré-entrées d'une fonction déjà en cours, à d'autres arguments (`sousPile`) : une enveloppe qui se rappelle
 *  sans son option (`fraicheur-docs.mjs`, `cheminSous`) s'évalue ; une récursion qui creuse est un cycle nommé. */
export const REENTREES = 1
/** Les raisons d'une lecture COUPÉE par les bornes de `sousPile` : sans elles, la lecture aurait pu continuer. */
export const COUPE = /^(cycle|profondeur) d'appels/

/** Le tableau littéral dans l'argument `[…].map(Object.freeze)` d'un gel, avec le `Object` du site. */
export const tableauGeleDe = (ts, n, estObjectFreeze) => ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) &&
  n.expression.name.text === 'map' && ts.isArrayLiteralExpression(n.expression.expression) &&
  n.arguments.length === 1 && estObjectFreeze(n.arguments[0]) ? n.expression.expression : null

/** Les portées qui déclarent leurs paramètres. */
export const FONCTIONS = ['isArrowFunction', 'isFunctionExpression', 'isFunctionDeclaration', 'isMethodDeclaration', 'isConstructorDeclaration', 'isGetAccessorDeclaration', 'isSetAccessorDeclaration']

const aUnePorteeDeFonction = (ts, n) => FONCTIONS.some((p) => ts[p](n))

/** Les `var` du corps d'un module ou d'une fonction, hors des fonctions et classes imbriquées. */
export const parcourirVarsDePortee = (ts, corps, poser) => {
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
