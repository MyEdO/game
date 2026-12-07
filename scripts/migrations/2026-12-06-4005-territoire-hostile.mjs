/**
 * Migration #4005 — la Rencontre « Territoire hostile » porte sa conséquence.
 *
 * GESTE : `rencontres-edoc.json`, table `dangereuses` : `territoire-hostile` reçoit sa `consequence` — traverser, un Test
 * de Discrétion (Rurale) Intermédiaire que chaque héros fait, l'échec d'un seul jetant le groupe dans l'embuscade de la
 * route (`embuscadeDeRoute`), ou contourner, un Exténué pour chacun — et sa `desc` reprend le verbatim du Source
 * (« en sans quoi »). EDOC 08 l.227
 *
 * ENTRÉES : écrite — `src/data/rencontres-edoc.json`.
 * FORME D'AVANT SEULE (`porteLaTranche`) : la Rencontre n'est migrée que sous son id, à sa table et à sa `desc` d'avant
 * exacts, sans `consequence`. Une rangée absente, déjà migrée ou révisée passe sans faute.
 * FAIL-FAST — avant toute écriture, sortie 1 : le fichier hors de son formatage.
 * IDEMPOTENT : rejouée sur l'état final, aucun geste n'est à faire et rien ne s'écrit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { porteLaTranche } from './lib/formeDAvant.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const REL = 'src/data/rencontres-edoc.json';
const DEBUT = 'Au fur et à mesure que les Personnages voyagent, il leur apparaît que la région abrite des bandits, des monstres, ou pire. Ils peuvent prendre le risque de traverser le territoire ; demandez alors à chaque Personnage de réussir un Test de Discrétion (Rural) Intermédiaire (+0) sans quoi ils tombent dans une embuscade. Ils peuvent également trouver un moyen de contourner la zone, ';
const FIN = 'sans quoi ils tombent dans un État Exténué à cause de la difficulté supplémentaire.';
const DESC_AVANT = `${DEBUT}${FIN}`;
const DESC_APRES = `${DEBUT}en ${FIN}`;
const CONSEQUENCE = {
  kind: 'choix',
  invite: 'Traverser le territoire',
  oui: {
    kind: 'test',
    test: {
      skill: { id: 'discretion', spec: 'rurale' },
      difficulty: 'intermediaire',
      chacun: true,
      stake: { key: { dataset: 'voyage', kind: 'etape-rencontre-territoire-hostile', entryId: 'territoire-hostile', entryCategory: 'rencontresDangereuses' } },
    },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'embuscadeDeRoute' }] } },
  },
  non: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } },
};

const texte = fs.readFileSync(path.join(ROOT, REL), 'utf8');
const doc = JSON.parse(texte);
if (serializeDataset(doc) !== texte) {
  console.error(`ARRÊT — rien n'est écrit :\n${REL} : formatage non canonique`);
  process.exit(1);
}
const rangees = (doc.tables?.dangereuses ?? []).filter((r) => porteLaTranche(r, { id: 'territoire-hostile', desc: DESC_AVANT, consequence: undefined }));
for (const rangee of rangees) {
  rangee.desc = DESC_APRES;
  rangee.consequence = structuredClone(CONSEQUENCE);
}
const apres = serializeDataset(doc);
if (apres !== texte) fs.writeFileSync(path.join(ROOT, REL), apres);
console.log(`migration 4005 territoire hostile : ${rangees.length} geste(s).`);
