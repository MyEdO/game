/**
 * Migration MyEdO/game#6016 — les montures de Tribes and Tribulations (TT p.19) entrent au bestiaire : aucun profil du
 * catalogue n'a le leur (Caractéristiques et Traits imprimés), chacune sous un id neuf, donnée mécanique VO sans prose.
 *
 * GESTES, joués une seule fois : chaque profil de `MONTURES` est ajouté à la fin de `src/data/creatures.json`.
 *
 * ENTRÉES : écrit — `src/data/creatures.json`.
 *
 * MARQUEUR D'IDEMPOTENCE : la présence de chaque id ; tous présents = rejeu, aucune écriture, sortie 0. ARRÊT nominatif
 * (sortie 1), AUCUNE écriture : un fichier non canonique, une partie seulement des ids présente.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const FICHIER = fileURLToPath(new URL('../../src/data/creatures.json', import.meta.url));
const SOURCE = { book: 'tribes-and-tribulations', page: 19 };
const DRESSE = { dompte: { id: 'dresse-dompte' }, magie: { id: 'dresse-magie' }, monture: { id: 'dresse-monture' }, guerre: { id: 'dresse-guerre' } };

/** Un profil de monture : Caractéristiques imprimées (`–` : `null`), Traits imprimés. */
const monture = (id, label, [M, cc, ct, f, e, i, ag, dex, int, fm, soc, B], traits, species) => ({
  id,
  type: 'creatures',
  label,
  title: null,
  folder: 'Montures des peaux-vertes',
  char: { M, 'capacite-de-combat': cc, 'capacite-de-tir': ct, force: f, endurance: e, initiative: i, agilite: ag, dexterite: dex, intelligence: int, 'force-mentale': fm, sociabilite: soc, B },
  traits,
  optionals: [],
  skills: [],
  talents: [],
  trappings: [],
  spells: [],
  source: SOURCE,
  appearance: { species },
  grantGroups: ['bete'],
});

const MONTURES = [
  monture('sanglier-de-guerre', 'Sanglier de guerre', [7, 45, null, 33, 35, 33, 35, null, 10, 35, 10, 24], [
    { id: 'armure', value: 1 }, { id: 'bestial' }, { id: 'cornes', arg: 'Défenses', value: 7 }, { id: 'taille', arg: 'grande' }, { id: 'foulee' },
    DRESSE.dompte, DRESSE.magie, DRESSE.monture, DRESSE.guerre, { id: 'arme', value: 6 },
  ], 'sanglier'),
  monture('loup-geant', 'Loup géant', [9, 45, null, 35, 30, 35, 30, null, 15, 15, 10, 20], [
    { id: 'armure', value: 1 }, { id: 'bestial' }, { id: 'vision-nocturne' }, { id: 'taille', arg: 'grande' }, { id: 'foulee' }, { id: 'pisteur' },
    DRESSE.dompte, DRESSE.magie, DRESSE.monture, DRESSE.guerre, { id: 'arme', value: 6 },
  ], 'loup'),
  monture('araignee-geante-tt', 'Araignée géante', [7, 35, null, 35, 29, 20, 35, 30, 14, 35, 10, 20], [
    { id: 'armure', value: 1 }, { id: 'arboricole' }, { id: 'bestial' }, { id: 'vision-nocturne' }, { id: 'taille', arg: 'grande' },
    DRESSE.dompte, DRESSE.magie, DRESSE.monture, { id: 'venin', arg: 'intermediaire' }, { id: 'grimpant' },
    { id: 'arme', value: 7, arg: 'Crocs', natural: true }, { id: 'toile', value: 40 },
  ], 'araignee-geante'),
  monture('squig-bondissant', 'Squig bondissant', [4, 45, null, 50, 30, 10, 40, null, 5, 15, 10, 12], [
    { id: 'bestial' }, { id: 'bond' }, { id: 'infecte' }, { id: 'vision-nocturne' }, DRESSE.dompte, DRESSE.monture, DRESSE.guerre, { id: 'arme', value: 9 },
  ], 'squig-des-cavernes'),
  monture('squig-geant', 'Squig géant', [4, 55, null, 58, 38, 10, 40, null, 5, 15, 10, 24], [
    { id: 'bestial' }, { id: 'bond' }, { id: 'infecte' }, { id: 'vision-nocturne' }, { id: 'taille', arg: 'grande' },
    DRESSE.dompte, DRESSE.monture, DRESSE.guerre, { id: 'arme', value: 9 },
  ], 'squig-des-cavernes'),
  monture('mournfang', 'Mournfang', [8, 50, null, 55, 45, 25, 35, null, 15, 35, 10, 64], [
    { id: 'armure', value: 1 }, { id: 'bestial' }, { id: 'cornes', arg: 'Défenses', value: 9 }, { id: 'taille', arg: 'enorme' }, { id: 'foulee' }, { id: 'pisteur' },
    DRESSE.dompte, DRESSE.monture, DRESSE.guerre, { id: 'arme', value: 9 },
  ], 'sanglier'),
];

function arreter(message) {
  console.error(`Migration #6016, aucune écriture : ${message}`);
  process.exit(1);
}

const brut = readFileSync(FICHIER, 'utf8');
const creatures = JSON.parse(brut);
if (serializeDataset(creatures) !== brut) arreter('creatures.json : forme non canonique');
const presents = MONTURES.filter((m) => creatures.some((c) => c.id === m.id));
if (presents.length === MONTURES.length) {
  console.log('Migration #6016 : no-op (montures déjà au bestiaire).');
  process.exit(0);
}
if (presents.length) arreter(`ids déjà pris : ${presents.map((m) => m.id).join(', ')}`);
writeFileSync(FICHIER, serializeDataset([...creatures, ...MONTURES]), 'utf8');
console.log(`Migration #6016 : ${MONTURES.length} montures ajoutées.`);
