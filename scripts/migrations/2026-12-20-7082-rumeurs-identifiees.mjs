/**
 * Migration #7082 — chaque rangée du Tableau des rumeurs (`land-cargo.json › rumeurs.entries`) reçoit son `id` REQUIS, en
 * tête de rangée, tiré du sens de la rumeur ; `biens`, `desc` et `source` restent. La rumeur entendue
 * (`TradeRumour.rangee`) désigne sa rangée par cet id, et le carnet en relit la prose au catalogue.
 *
 *   fichier             rangée (plage)   avant         après                         source
 *   `land-cargo.json`   01-05 … 96-100   `id` absent   `id` de `IDS`, avant `min`    MSRC 13 l.283
 *
 * Entrée : src/data/land-cargo.json (écrite). `MIGRATION_LAND_CARGO` substitue son chemin (preuve sur copie).
 *
 * Un fichier hors de son formatage (`serializeDataset`), une rangée dont la plage n'est pas dans `IDS`, ou une rangée
 * déjà identifiée sous un autre id : ARRÊT nominatif (exit 1), AUCUNE écriture. Rejouée sur l'arbre migré : no-op
 * byte-identique.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const chemin = process.env.MIGRATION_LAND_CARGO ?? join(ROOT, 'src/data/land-cargo.json');

/** L'id de chaque rangée, par sa borne basse. */
const IDS = {
  1: 'rumeur-mariage', 6: 'rumeur-rival-arme', 11: 'rumeur-incendie-d-entrepot', 16: 'rumeur-temple-de-sigmar',
  21: 'rumeur-verole-bleue', 26: 'rumeur-concours-de-tartes', 31: 'rumeur-fanatique-du-metal', 36: 'rumeur-sorcier-en-amont',
  41: 'rumeur-bandits', 46: 'rumeur-bois-hantes', 51: 'rumeur-communaute-etrange', 56: 'rumeur-elfe',
  61: 'rumeur-repurgateur', 66: 'rumeur-famine', 71: 'rumeur-artiste', 76: 'rumeur-nains-en-aval',
  81: 'rumeur-hommes-betes', 86: 'rumeur-ogre-de-la-milice', 91: 'rumeur-naine-forgeron', 96: 'rumeur-puines-desherites',
};

const brut = readFileSync(chemin, 'utf8');
const doc = JSON.parse(brut);
const arrets = [];
let gestes = 0;

if (brut !== serializeDataset(doc)) arrets.push('land-cargo.json : forme non canonique');
const entries = doc.rumeurs.entries.map((r) => {
  const id = IDS[r.min];
  if (id === undefined) {
    arrets.push(`land-cargo.json › rumeurs ${r.min}-${r.max} : plage sans id`);
    return r;
  }
  if ('id' in r) {
    if (r.id !== id) arrets.push(`land-cargo.json › rumeurs ${r.min}-${r.max} : id « ${r.id} » au lieu de « ${id} »`);
    return r;
  }
  gestes += 1;
  return { id, ...r };
});

if (arrets.length) {
  console.error(`ARRÊT — ${arrets.length} anomalie(s), AUCUNE écriture :`);
  for (const a of arrets) console.error(`  ${a}`);
  process.exit(1);
}
if (gestes) writeFileSync(chemin, serializeDataset({ ...doc, rumeurs: { ...doc.rumeurs, entries } }), 'utf8');
console.log(`migration 7082 (\`id\` des rangées de rumeurs) : ${gestes} geste(s).`);
