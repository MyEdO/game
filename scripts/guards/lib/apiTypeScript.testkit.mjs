/** L'espion d'une méthode `nom` de l'API native de TypeScript (`API`, `Program`, `Checker`), qui la sert par un accesseur
 *  et la pose sur chaque instance à sa première lecture (`cacheGeneratorMethod`, `typescript/dist/api/sync/generatorSupport.js`) :
 *  un `mock.method` du prototype n'y voit rien. `jouer(natif, ...args)`, `this` valant l'instance, remplace l'appel natif ;
 *  sans lui, l'appel natif joue. Rend la forme `mock` de `node:test` : `calls`, `callCount()`, `restore()`. */
export function espionner(prototype, nom, jouer = (natif, ...args) => natif(...args)) {
  const descripteur = Object.getOwnPropertyDescriptor(prototype, nom)
  if (typeof descripteur?.get !== 'function') throw new Error(`espionner : ${nom} n'est pas un accesseur de l'API native`)
  const calls = []
  const natifDe = (instance) => (...args) => {
    const methode = descripteur.get.call(instance)
    delete instance[nom]
    return methode.apply(instance, args)
  }
  Object.defineProperty(prototype, nom, {
    configurable: true,
    get() {
      return (...args) => {
        const appel = { this: this, arguments: args, result: undefined, error: undefined }
        calls.push(appel)
        try { return appel.result = jouer.call(this, natifDe(this), ...args) }
        catch (erreur) { appel.error = erreur; throw erreur }
      }
    },
  })
  return { mock: { calls, callCount: () => calls.length, restore: () => Object.defineProperty(prototype, nom, descripteur) } }
}
