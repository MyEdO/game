// LECTEUR NODE d'un projet de campagne LIVRÉ (`src/scenes/**/<x>-projet.json`) — sa forme SERVIE.
//
// Le disque porte la forme DÉPÔT : un nœud adressé n'y a que `descRef`. Vite matérialise son `desc`
// (`wfrp:prose-source`) ; un lecteur Node qui lit le fichier passe par ICI, qui le donne à la porte du Source
// (`materialiserLeDocument`, `porteDuSource.mjs`), seule à le lire et à le matérialiser (invariant « hors Vite = forme
// disque », `resoudre.mjs`). `parseProject` refuse la forme disque : l'appel suit donc ce lecteur, jamais un
// `readFileSync` nu.
import { existsSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { dossierDesProjetsLivres, listerProjetsLivres } from '../guards/lib/projetsLivres.mjs'
import { materialiserLeDocument } from './porteDuSource.mjs'

/**
 * Document d'un projet livré, prose adressée matérialisée — l'entrée de `parseProject`.
 * @param {string} rel chemin relatif au dossier du corpus (`diligence/diligence-projet.json`), tel
 *   que `listerProjetsLivres` le rend.
 * @param {string} [racine] racine du dépôt (le dépôt par défaut).
 * @param {Parameters<typeof materialiserLeDocument>[1]['corpus']} [corpus] corpus forgé d'un dépôt hors domaine, que
 *   seuls les tests injectent (`materialiserLeDocument`).
 * @returns {unknown}
 */
export function lireProjetLivre(rel, racine, corpus) {
  return materialiserLeDocument(path.join(dossierDesProjetsLivres(racine), rel), { corpus }).racine
}

/**
 * Le livre sous lequel la porte juge le paquet de chemin `paquet` : `LIVRE` du `livre.ts` voisin du paquet, vide sans ce fichier.
 * MyEdO/game#5215
 * @param {string} paquet @returns {Promise<import('../../src/data/schemas/catalogue/composition').Livre>}
 */
export async function lireLeLivre(paquet) {
  const fichier = path.resolve(path.dirname(paquet), 'livre.ts')
  return existsSync(fichier) ? (await import(pathToFileURL(fichier).href)).LIVRE : {}
}

/**
 * Les paquets de projet directs, `projets/<projet>/<x>-projet.json` (`listerProjetsLivres`, à deux pas du dossier du
 * corpus), chacun sous son chemin relatif au dossier du corpus, avec son document (`lireProjetLivre`) et le livre de son
 * projet (`lireLeLivre`). #6458
 * @returns {Promise<import('../../src/hote/plateauxDesProjets').PaquetLu[]>}
 */
export const lireLesPaquets = () => Promise.all(listerProjetsLivres().filter((rel) => rel.split('/').length === 2)
  .map(async (fichier) => ({ fichier, livre: await lireLeLivre(path.join(dossierDesProjetsLivres(), fichier)), paquet: /** @type {import('../../src/hote/plateauxDesProjets').PaquetLu['paquet']} */ (lireProjetLivre(fichier)) })))
