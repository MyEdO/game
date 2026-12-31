/**
 * Migration #5403 — un document désigne un héros par son emplacement dans le groupe : l'équipage d'une coque et les
 * servants d'un poste sont des acteurs de scène (`acteurDeSceneSchema`).
 *
 * GESTE : `crewIds` d'un poste (`engin`) → `servants`, retiré vide ; `crewIds` d'une entité → `equipage` ; chaque id → `{ kind: 'entite', entityId }`.
 *
 * ENTRÉES : `documentsDe` (`lib/renommage.mjs`).
 * CARDINAL ASSERTÉ par clé, IDEMPOTENT, FAIL-FAST avant toute écriture (`jouerLeRenommage`).
 */
import { fileURLToPath } from 'node:url';
import { estObjet } from '../../src/lib/objet.mjs';
import { jouerLeRenommage } from './lib/renommage.mjs';

const estPoste = (_, chemin) => chemin.at(-1) === 'postes';

function acteurs(v, compte) {
  if (Array.isArray(v)) return v.forEach((x) => acteurs(x, compte));
  if (!estObjet(v)) return;
  if (v.engin && v.servants?.length === 0) {
    delete v.servants;
    compte['servants vides'] = (compte['servants vides'] ?? 0) + 1;
  }
  for (const cle of ['servants', 'equipage']) {
    if (!Array.isArray(v[cle]) || !v[cle].some((id) => typeof id === 'string')) continue;
    compte[`acteurs:${cle}`] = (compte[`acteurs:${cle}`] ?? 0) + v[cle].length;
    v[cle] = v[cle].map((id) => ({ kind: 'entite', entityId: { id } }));
  }
  for (const x of Object.values(v)) acteurs(x, compte);
}

jouerLeRenommage({
  racine: fileURLToPath(new URL('../../', import.meta.url)),
  titre: '#5403 équipage par emplacement',
  regles: [{ cle: 'crewIds', nom: 'servants', ou: estPoste }, { cle: 'crewIds', nom: 'equipage' }],
  ensuite: (doc, _, compte) => acteurs(doc, compte),
  cardinal: { 'crewIds→equipage': 9, 'crewIds→servants': 20, 'acteurs:equipage': 28, 'servants vides': 20 },
});
