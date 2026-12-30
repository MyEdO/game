/**
 * Migration #1463 — une notion, une forme : le ton d'une lumière d'un décor s'écrit `{ id }`, la tenue du cap d'un repère
 * de navigation `tenueDuCap`, le constat d'une circonstance du bord `constatDuBord`.
 *
 * ENTRÉES :
 *   - `src/data/props.json`
 *   - `src/data/sea-navigation.json`
 *   - `src/data/crew-morale.json`
 *
 * Sortie 1 nominative à la première panne. IDEMPOTENT : un document déjà migré reste tel quel.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FORME_DATA, serialise } from './lib/croissance.mjs';

/** `objet`, sa clé `de` nommée `vers`, à sa place. */
const renommer = (objet, de, vers) => Object.fromEntries(Object.entries(objet).map(([cle, v]) => [cle === de ? vers : cle, v]));

const MIGRATIONS = {
  'src/data/props.json': (doc) => doc.map((p) => (typeof p.light?.tone === 'string' ? { ...p, light: { ...p.light, tone: { id: p.light.tone } } } : p)),
  'src/data/sea-navigation.json': (doc) => ({
    ...doc, orientation: { ...doc.orientation, reperes: doc.orientation.reperes.map((r) => renommer(r, 'issue', 'tenueDuCap')) },
  }),
  'src/data/crew-morale.json': (doc) => ({ ...doc, circonstances: doc.circonstances.map((c) => renommer(c, 'fait', 'constatDuBord')) }),
};

if (import.meta.main) {
  for (const [rel, migrer] of Object.entries(MIGRATIONS)) {
    const chemin = fileURLToPath(new URL(`../../${rel}`, import.meta.url));
    const brut = readFileSync(chemin, 'utf8');
    const doc = JSON.parse(brut);
    if (brut !== serialise(doc, FORME_DATA)) {
      console.error(`ARRÊT — ${rel} : forme non canonique, AUCUNE écriture`);
      process.exit(1);
    }
    const neuf = serialise(migrer(doc), FORME_DATA);
    if (neuf !== brut) writeFileSync(chemin, neuf, 'utf8');
    console.log(`${rel} — ${neuf === brut ? 'inchangé' : 'migré'}`);
  }
}
