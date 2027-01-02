// LECTEUR NODE d'un projet de campagne LIVRÉ (`src/scenes/**/<x>-projet.json`) — sa forme SERVIE.
//
// Le disque porte la forme DÉPÔT : un nœud adressé n'y a que `descRef`. Vite matérialise son `desc`
// (`wfrp:prose-source`) ; un lecteur Node qui lit le fichier passe par ICI, qui le donne à la porte du Source
// (`materialiserLeDocument`, `porteDuSource.mjs`), seule à le lire et à le matérialiser (invariant « hors Vite = forme
// disque », `resoudre.mjs`). `parseProject` refuse la forme disque : l'appel suit donc ce lecteur, jamais un
// `readFileSync` nu.
import path from 'node:path'
import { dossierDesProjetsLivres, lireLaComposition, listerProjetsLivres } from '../guards/lib/projetsLivres.mjs'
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
 * Les paquets de projet directs, `projets/<projet>/<x>-projet.json` (`listerProjetsLivres`, à deux pas du dossier du
 * corpus), chacun sous son chemin relatif au dossier du corpus, avec son document (`lireProjetLivre`) et la composition
 * de son projet (`lireLaComposition`). #6458
 * @returns {import('../../src/hote/plateauxDesProjets').PaquetLu[]}
 */
export const lireLesPaquets = () => listerProjetsLivres().filter((rel) => rel.split('/').length === 2)
  .map((fichier) => ({ fichier, composition: lireLaComposition(path.join(dossierDesProjetsLivres(), fichier)), paquet: /** @type {import('../../src/hote/plateauxDesProjets').PaquetLu['paquet']} */ (lireProjetLivre(fichier)) }))
