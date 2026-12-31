// Les exports des modules sous Vitest, en valeurs : Vite pose chacun en accesseur (`__vite_ssr_exportName__`), que toute lecture
// d'un import rappelle. Un export que rien ne réaffecte devient, une fois son module évalué, une propriété de valeur.
// MyEdO/game#5041

/** Les noms que lie la déclaration `d`. */
const nomsDe = (d) => {
  if (d.type !== 'VariableDeclaration') return [d.id.name]
  const lies = (motif) => {
    switch (motif?.type) {
      case 'Identifier': return [motif.name]
      case 'ObjectPattern': return motif.properties.flatMap((p) => lies(p.type === 'RestElement' ? p.argument : p.value))
      case 'ArrayPattern': return motif.elements.flatMap(lies)
      case 'AssignmentPattern': return lies(motif.left)
      case 'RestElement': return lies(motif.argument)
      default: return []
    }
  }
  return d.declarations.flatMap(({ id }) => lies(id))
}

const seReaffecte = (d) => d.type === 'VariableDeclaration' && d.kind !== 'const'

/** Les exports du module d'arbre `programme` que lient une constante, une fonction ou une classe du module ; ni ceux d'un `let`, ni
 *  ceux d'un autre module, qui se lisent où ils vivent. */
export function exportsConstants(programme) {
  const constants = new Set(programme.body.flatMap((n) => {
    const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n
    return /^(Variable|Function|Class)Declaration$/.test(d?.type) && !seReaffecte(d) ? nomsDe(d) : []
  }))
  return programme.body.flatMap((n) => {
    if (n.type === 'ExportDefaultDeclaration') return ['default']
    if (n.type !== 'ExportNamedDeclaration' || n.source) return []
    if (n.declaration) return seReaffecte(n.declaration) ? [] : nomsDe(n.declaration)
    return n.specifiers.filter(({ local }) => constants.has(local.name)).map(({ exported }) => exported.name ?? exported.value)
  })
}

/** Pose en valeurs les `noms` de `exports` ; en tête d'un prototype, l'objet garde sa forme rapide. */
const poserEnValeurs = `((exports, noms) => {
  for (const nom of noms) Object.defineProperty(exports, nom, { value: exports[nom], enumerable: true, configurable: true, writable: true });
  Object.create(exports);
})`

/** Le plugin qui pose en valeurs les exports constants (`exportsConstants`) de chaque module, à la fin de son évaluation. */
export const exportsEnValeurs = () => ({
  name: 'exports-en-valeurs',
  enforce: 'post',
  transform(code) {
    const noms = exportsConstants(this.parse(code))
    return noms.length ? { code: `${code}\n;${poserEnValeurs}(__vite_ssr_exports__, ${JSON.stringify(noms)});`, map: null } : null
  },
})
