/**
 * Migration #7142 — les villes (`src/scenes/villes/*.json`) prennent l'enveloppe du registre des documents, et deux valeurs
 * du bâti cessent de porter l'id d'une matière ou d'un terrain.
 *
 *   fichier                          champ                        avant         après
 *   `villes/*.json`                  racine                       —             `type: 'ville'` en tête, `maison` après `label`
 *   `villes/*.json`                  `scene.size` [w, h]          tuple         `scene.dimensions` { w, h }, même rang
 *   `villes/*.json`                  `scene.heroStart` [x, y]     tuple         { x, y }
 *   `villes/*.json`                  `batisseur.nature`           `pilier`      `pilierDeCloture`
 *   `villes/*.json`                  `batisseur.couverture`       `planches`    `planchesARecouvrement`
 *   `defauts-de-compilation.json`    racine                       —             `plancherDEmprise`, `enversDEmprise`
 *
 * Contours, repères, toits, tourelles, ajouts et décors restent tels quels, dans leur ordre.
 *
 * Entrées : src/scenes/villes/*.json, src/data/defauts-de-compilation.json (lus et
 * écrits). `MIGRATION_7142_RACINE` substitue la racine du dépôt (preuve sur copie). Rejouée sur l'arbre migré : no-op.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { listerDossier } from '../guards/lib/lister.mjs';

const RACINE = process.env.MIGRATION_7142_RACINE ?? fileURLToPath(new URL('../../', import.meta.url));
const VILLES = join(RACINE, 'src/scenes/villes');
const MAISON = 'ville tracée à l’Atelier des villes d’après les plans des livres — son relevé en mètres n’est imprimé à aucun folio';

let gestes = 0;

/** `valeur` où chaque couverture ou nature homonyme porte son id propre. */
function renommer(valeur) {
  if (Array.isArray(valeur)) return valeur.map(renommer);
  if (valeur === null || typeof valeur !== 'object') return valeur;
  const cloture = valeur.type === 'cloture';
  return Object.fromEntries(Object.entries(valeur).map(([cle, v]) => {
    const neuf = cle === 'couverture' && v === 'planches' ? 'planchesARecouvrement' : cloture && cle === 'nature' && v === 'pilier' ? 'pilierDeCloture' : undefined;
    if (neuf) gestes += 1;
    return [cle, neuf ?? renommer(v)];
  }));
}

/** La scène de ville `scene`, ses deux tuples en objets. */
const enObjets = (scene) => Object.fromEntries(Object.entries(scene).map(([cle, v]) => {
  if (cle === 'size') return (gestes += 1, ['dimensions', { w: v[0], h: v[1] }]);
  if (cle === 'heroStart' && Array.isArray(v)) return (gestes += 1, [cle, { x: v[0], y: v[1] }]);
  return [cle, v];
}));

function migrer(chemin, migration, texte) {
  const avant = gestes, doc = JSON.parse(readFileSync(chemin, 'utf8'));
  const migre = migration(doc);
  if (gestes > avant) writeFileSync(chemin, texte(migre), 'utf8');
}

for (const fichier of listerDossier(VILLES).filter((f) => f.endsWith('.json')))
  migrer(join(VILLES, fichier), (ville) => {
    const { type, id, label, maison, scene, ...reste } = ville;
    if (type === undefined) gestes += 1;
    if (maison === undefined) gestes += 1;
    return { type: 'ville', id, label, maison: maison ?? MAISON, scene: enObjets(scene), ...renommer(reste) };
  }, (v) => JSON.stringify(v, null, 1) + '\n');
migrer(join(RACINE, 'src/data/defauts-de-compilation.json'), (doc) => {
  if (doc.plancherDEmprise && doc.enversDEmprise) return doc;
  gestes += 1;
  return { ...doc, plancherDEmprise: { id: 'plancher' }, enversDEmprise: { id: 'ombre' } };
}, serializeDataset);
console.log(`migration 7142 (villes au registre) : ${gestes} geste(s).`);
