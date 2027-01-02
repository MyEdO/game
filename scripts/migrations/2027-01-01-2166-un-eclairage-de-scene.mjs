/**
 * #2166 — une scène dont l'éclairage suit l'horloge ne porte pas `ambientLight`.
 *
 *   scène d'un paquet `ambientLight: 'auto'`      (retiré)
 *
 * ENTRÉES : les paquets `*-projet.json` de `projets/`. IDEMPOTENT : une forme déjà neuve reste ; FAIL-FAST avant toute écriture sur un formatage non canonique.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));

const sansAuto = ({ ambientLight: _retire, ...scene }) => scene;
const neuve = (scene) => (scene.ambientLight === 'auto' ? sansAuto(scene) : scene);

const fichiers = fs.existsSync(`${RACINE}projets`) ? fs.readdirSync(`${RACINE}projets`, { recursive: true }).filter((f) => f.endsWith('-projet.json')).map((f) => `projets/${f}`) : [];
const FORMATS = [1, 2].flatMap((retrait) => ['\n', ''].map((fin) => (doc) => `${JSON.stringify(doc, null, retrait)}${fin}`));
const ecrits = [];
for (const fichier of fichiers) {
  const texte = fs.readFileSync(`${RACINE}${fichier}`, 'utf8'), avant = JSON.parse(texte);
  if (!avant.scenes?.some((s) => s.ambientLight === 'auto')) continue;
  const format = FORMATS.find((f) => f(avant) === texte);
  if (!format) throw new Error(`${fichier} : formatage non canonique`);
  ecrits.push([fichier, format({ ...avant, scenes: avant.scenes.map(neuve) })]);
}
for (const [fichier, neuf] of ecrits) { fs.writeFileSync(`${RACINE}${fichier}`, neuf); console.log(`ÉCRIT — ${fichier}`); }
if (!ecrits.length) console.log('RIEN À FAIRE — aucune scène ne dit « auto ».');
