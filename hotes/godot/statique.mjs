// LE SERVICE DE FICHIERS DE L'HÔTE GODOT, sur la boucle locale : ce que partagent le serveur de l'export et du dépôt
// (`servir.mjs`) et le noyau embarqué dans l'exécutable de bureau (`embarque.mjs`, #3951). Sans dépendance hors de Node :
// `embarque.mjs` s'empaquette en un fichier.
import { once } from 'node:events'
import { createReadStream, fstatSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'

export const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.png': 'image/png', '.json': 'application/json; charset=utf-8', '.glb': 'model/gltf-binary', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }

/** Le chemin `rel` sous `racine`, ou `null` s'il en sort. */
function sous(racine, rel) {
  const chemin = resolve(racine, rel)
  return chemin.startsWith(racine + sep) ? chemin : null
}

/** La réponse 500 à la levée ou au rejet `e`, avec sa raison et sa longueur, qu'un `writeHead` levé ne laisse pas
 *  à la sienne ; une réponse déjà entamée se coupe. */
function echec(res, e) {
  if (res.headersSent) return void res.destroy()
  const raison = String(e?.message ?? e)
  res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': Buffer.byteLength(raison) }).end(raison)
}

/** Le fichier `chemin` en 200, ou 404 s'il ne s'ouvre pas en fichier ; rejette à une levée du flux, ouvert ou lu. La
 *  fin de la réponse ferme le flux. */
async function envoyer(res, chemin, entetes) {
  const flux = createReadStream(chemin)
  res.on('close', () => flux.destroy())
  const fd = await once(flux, 'open').then(([ouvert]) => ouvert, () => null)
  if (fd === null) return void res.writeHead(404).end()
  const etat = fstatSync(fd)
  if (!etat.isFile()) return void res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': TYPES[extname(chemin)] ?? 'application/octet-stream', 'Content-Length': etat.size, ...entetes })
  await pipeline(flux, res)
}

/** Le fichier `chemin` du dossier `base` (un chemin absolu) en 200 avec `entetes` ; 404 sans `base`, hors de lui, ou
 *  s'il ne s'ouvre pas en fichier. Rejette à une levée du flux (`ecouter` répond 500). */
export async function rendre(res, base, chemin, entetes = {}) {
  const fichier = base && sous(base, chemin)
  if (!fichier) return void res.writeHead(404).end()
  await envoyer(res, fichier, entetes)
}

/** Un serveur sur un port libre de 127.0.0.1 : `traiter(req, res, rel)` reçoit chaque requête, `rel` son chemin décodé
 *  sans barre de tête ; une URI malformée reçoit 400, un `traiter` qui lève ou rejette 500 et sa raison (`echec`), et le
 *  serveur sert la suivante. Rend son adresse et de quoi le fermer. */
export function ecouter(traiter) {
  const serveur = createServer((req, res) => {
    let rel
    try {
      rel = decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '')
    } catch {
      return void res.writeHead(400).end()
    }
    new Promise((ok) => ok(traiter(req, res, rel))).catch((e) => echec(res, e))
  })
  return new Promise((ok) => serveur.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${serveur.address().port}/`, fermer: () => serveur.close() })))
}
