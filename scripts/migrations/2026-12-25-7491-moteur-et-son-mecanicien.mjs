/**
 * Migration #7491 — le moteur d'une propulsion nomme la Compétence de son mécanicien (`moteur.competence`, MDG 12 l.315), la
 * sienne : un moteur sans elle prend la Compétence de sa propulsion, qu'il lisait jusqu'ici.
 *
 * ENTRÉES :
 *   - `src/data/propulsions.json`
 *
 * Sortie 1 nominative à la première panne. IDEMPOTENT : un moteur qui nomme sa Compétence reste tel quel.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const PROPULSIONS = 'src/data/propulsions.json';

if (import.meta.main) {
  const chemin = fileURLToPath(new URL(`../../${PROPULSIONS}`, import.meta.url));
  const brut = readFileSync(chemin, 'utf8');
  const doc = JSON.parse(brut);
  if (brut !== serializeDataset(doc)) {
    console.error(`ARRÊT — ${PROPULSIONS} : forme non canonique, AUCUNE écriture`);
    process.exit(1);
  }
  const muets = doc.filter((p) => p.moteur && !p.moteur.competence);
  for (const p of muets) p.moteur.competence = { ...p.competence };
  if (muets.length) writeFileSync(chemin, serializeDataset(doc), 'utf8');
  console.log(`${PROPULSIONS} — ${muets.length} moteur(s) nommé(s)`);
}
