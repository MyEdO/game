/**
 * Migration #5892 L1c — le document de race absorbe ce que le code et `species.json` portaient pour lui :
 * - `groupe`, le libellé pluriel de la race, repris à l'identique du `family` de ses espèces (`species.json › family`,
 *   qui sort) ;
 * - `eyes.tirages`, le nombre de lancers sur le tableau des yeux, repris du compte que `engine/creation.ts` posait par
 *   race (LDB 05 l.716) : 2 pour les deux races elfes, 1 sinon ; sa règle s'ajoute à la provenance du tableau,
 *   `eyes.source.note` = « <réf du tableau> ; LDB 05 l.716 » (la réf du tableau reste en tête, que la garde
 *   folio-line-align confronte au `page`) ;
 * - `nomDEmprunt`, la race dont la banque de noms s'offre aussi à la race, repris du nom d'emprunt de `generateName`
 *   qui sort (`engine/names.ts`, ADE II 02 l.327) : la banque humaine pour l'ogre ; la provenance du document de l'ogre
 *   s'ouvre à la section des noms, ADE II 02 l.327-382, au folio 21 où elle commence.
 *
 * ENTRÉES : `src/data/races.json`, `src/data/species.json` — seuls documents lus et écrits.
 *
 * MARQUEUR D'IDEMPOTENCE : aucun `family` dans `species.json`, un `groupe` à chaque race et `LDB 05 l.716` à la
 * provenance des yeux de chaque race = rejeu, aucune écriture, sortie 0. ARRÊT nominatif (sortie 1), AUCUNE écriture :
 * un fichier non canonique, un état à moitié migré, une race dont les espèces portent plusieurs `family` ou aucune.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const RACES = join(RACINE, 'src/data/races.json');
const ESPECES = join(RACINE, 'src/data/species.json');

/** Les races à deux lancers des yeux, au code de `engine/creation.ts` avant la migration. LDB 05 l.716 */
const DEUX_TIRAGES = new Set(['haut-elfe', 'elfe-sylvain']);
/** La réf de la règle des tirages, ajoutée après « ; » à la provenance du tableau des yeux. */
const REF_DES_TIRAGES = 'LDB 05 l.716';
/** Le nom d'emprunt de `generateName` avant la migration. ADE II 02 l.327 */
const NOM_D_EMPRUNT = { ogre: 'humain' };
/** La provenance du document de race que le nom d'emprunt élargit : la note d'avant, la page et la note d'après. */
const NOTE_DU_NOM_D_EMPRUNT = { ogre: ['ADE II 02 l.334-382', 21, 'ADE II 02 l.327-382'] };

function arreter(message) {
  console.error(`Migration #5892 L1c, aucune écriture : ${message}`);
  process.exit(1);
}

const lire = (chemin) => {
  const brut = readFileSync(chemin, 'utf8');
  const documents = JSON.parse(brut);
  if (serializeDataset(documents) !== brut) arreter(`${chemin} : forme non canonique`);
  return documents;
};

const races = lire(RACES);
const especes = lire(ESPECES);
const avecFamille = especes.filter((s) => Object.hasOwn(s, 'family'));
const avecGroupe = races.filter((r) => Object.hasOwn(r, 'groupe'));
const tiragesSources = (race) => race.eyes.source?.note?.endsWith(` ; ${REF_DES_TIRAGES}`);
const avecTiragesSources = races.filter(tiragesSources);

const groupesFaits = !avecFamille.length && avecGroupe.length === races.length;
if (groupesFaits && avecTiragesSources.length === races.length) {
  console.log('Migration #5892 L1c : no-op (groupe, tirages des yeux sourcés et nom d’emprunt déjà au document de race).');
  process.exit(0);
}
if (!groupesFaits && (avecFamille.length !== especes.length || avecGroupe.length)) arreter('état à moitié migré (family ou groupe partiels)');
if (avecTiragesSources.length) arreter(`état à moitié migré (${REF_DES_TIRAGES} à ${avecTiragesSources.length} provenance(s) des yeux sur ${races.length})`);

/** Ajoute la règle des tirages à la provenance du tableau des yeux, après sa réf. */
const sourcerLesTirages = (eyes, id) => {
  if (!eyes.source?.note) arreter(`races.json › ${id} : tableau des yeux sans note de provenance`);
  return { ...eyes, source: { ...eyes.source, note: `${eyes.source.note} ; ${REF_DES_TIRAGES}` } };
};

const absorber = (race) => {
  const familles = [...new Set(especes.filter((s) => s.refChar === race.id).map((s) => s.family))];
  if (familles.length !== 1) arreter(`races.json › ${race.id} : ${familles.length} family parmi ses espèces`);
  const { id, type, label, individu, eyes, source, ...reste } = race;
  const avant = Object.fromEntries(Object.entries(reste).filter(([k]) => k !== 'age' && k !== 'taille' && k !== 'hairs'));
  const emprunt = NOM_D_EMPRUNT[id];
  const note = NOTE_DU_NOM_D_EMPRUNT[id];
  if (note && source?.note !== note[0]) arreter(`races.json › ${id} : note de provenance inattendue « ${source?.note} »`);
  return {
    id, type, label, individu, groupe: familles[0],
    ...(source ? { source: note ? { ...source, page: note[1], note: note[2] } : source } : {}),
    ...avant,
    ...(emprunt ? { nomDEmprunt: { id: emprunt } } : {}),
    age: race.age,
    taille: race.taille,
    eyes: (({ entries, ...provenance }) => ({ ...provenance, tirages: DEUX_TIRAGES.has(id) ? 2 : 1, entries }))(eyes),
    hairs: race.hairs,
  };
};

const migrees = (groupesFaits ? races : races.map(absorber)).map((race) => ({ ...race, eyes: sourcerLesTirages(race.eyes, race.id) }));

writeFileSync(RACES, serializeDataset(migrees), 'utf8');
if (!groupesFaits) writeFileSync(ESPECES, serializeDataset(especes.map(({ family: _family, ...s }) => s)), 'utf8');
console.log(`Migration #5892 L1c : ${migrees.length} race(s) migrée(s)${groupesFaits ? '' : `, family retiré de ${especes.length} espèce(s)`}.`);
