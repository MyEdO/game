/**
 * #2968 — la sous-table qu'une mutation fait tirer se lit à la RANGÉE qui la tire : chaque rangée la désigne par
 * `ref('mutationTable')` (`sousTable`), au lieu d'un radical porté par la mutation (`subTable`) et complété par la fin de l'id
 * de la table. LDB 19 l.83 ; EDOC 12 l.63-139
 *
 * ENTRÉES : `src/data/mutations.json` et `src/data/mutationTables.json` (lus et écrits).
 * IDEMPOTENT ; FAIL-FAST avant toute écriture : formatage non canonique, sous-table absente, compte de rangées ≠ 6.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const chemin = (fichier) => fileURLToPath(new URL(`../../src/data/${fichier}.json`, import.meta.url));
const lire = (fichier) => {
  const texte = fs.readFileSync(chemin(fichier), 'utf8'), doc = JSON.parse(texte);
  if (serializeDataset(doc) !== texte) throw new Error(`${fichier}.json : formatage non canonique`);
  return doc;
};

const mutations = lire('mutations'), tables = lire('mutationTables');
const radicaux = new Map(mutations.filter((m) => m.subTable !== undefined).map((m) => [m.id, m.subTable]));
const ids = new Set(tables.map((t) => t.id));

if (radicaux.size === 0) console.log('RIEN À FAIRE — aucune mutation ne porte de sous-table.');
else {
  let rangees = 0;
  const neuves = tables.map((t) => ({
    ...t,
    entries: t.entries.map((r) => {
      const radical = radicaux.get(r.id);
      if (radical === undefined) return r;
      const id = radical + (t.id.includes('-') ? t.id.slice(t.id.lastIndexOf('-')) : '');
      if (!ids.has(id)) throw new Error(`mutationTables.json › ${t.id} › ${r.id} : sous-table « ${id} » absente`);
      rangees += 1;
      return { ...r, sousTable: { id } };
    }),
  }));
  if (rangees !== 6) throw new Error(`${rangees} rangée(s), 6 attendues`);
  fs.writeFileSync(chemin('mutationTables'), serializeDataset(neuves));
  fs.writeFileSync(chemin('mutations'), serializeDataset(mutations.map(({ subTable: _, ...m }) => m)));
  console.log(`migration 2968 sous-table de la rangée : ${rangees} rangées, ${radicaux.size} mutations.`);
}
