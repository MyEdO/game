/**
 * Le livre de fixture du générateur composé (MyEdO/game#7489), posé par le seam du catalogue (`catalogueAvec`) :
 * - `AFFAIRE`, quatre étapes : un lieu ; un endroit, à la table de ce lieu ; un écart, à son dé modifié par le lieu ; un
 *   témoin que rien ne lit ;
 * - `PNJ`, à sortie « PNJ » : l'espèce, sa carrière, son Niveau, son sexe ;
 * - deux espèces, chacune à sa colonne : la première tire une carrière du cœur 4e à jumelle 5e, la seconde une carrière
 *   du cœur 4e sans jumelle ; une troisième, `SANS_PROFIL`, sans profil standard.
 */
import type { EntreeDuDataset } from '../catalogue/catalogue';
import { catalogueDeTest, documentDeRaceDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../catalogue/catalogueDeTest.testkit';

type Generateur = EntreeDuDataset<'generateurs'>;
type Table = NonNullable<LivreDeTest['tables.json']>[number];

const VIDE = catalogueDeTest({});
const source = { book: 'livre-de-base', page: 1 };
const SOURCE_5E = { book: 'core-rulebook-5e', page: 1 };
const RACE = idDeFixtureSousCatalogue('race', 'race-du-generateur', undefined, VIDE);
const espece = (id: string) => idDeFixtureSousCatalogue('species', id, undefined, VIDE);
const carriere = (id: string) => idDeFixtureSousCatalogue('career', id, undefined, VIDE);
const profil = (id: string) => idDeFixtureSousCatalogue('creature', id, undefined, VIDE);
const colonne = (id: string) => idDeFixtureSousCatalogue('carrieresAleatoires', id, 'colonne', VIDE);

export const ESPECE = espece('espece-du-generateur');
export const AUTRE_ESPECE = espece('autre-espece-du-generateur');
export const SANS_PROFIL = espece('espece-sans-profil-du-generateur');
export const PROFIL = profil('profil-du-generateur');
export const AUTRE_PROFIL = profil('autre-profil-du-generateur');
export const CARRIERE = carriere('carriere-du-generateur');
export const CARRIERE_5E = carriere('carriere-du-generateur-5e');
export const SANS_JUMELLE = carriere('carriere-sans-jumelle-du-generateur');
const COLONNE = colonne('colonne-du-generateur');
const AUTRE_COLONNE = colonne('autre-colonne-du-generateur');

const CHAR = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

/** Une table de fixture d'id `id` : chaque rangée de `ids`, ou sans id, sur deux faces de son dé. */
const table = (id: string, ids: readonly (string | undefined)[], enjeu = true): Table => ({
  id: idDeFixtureSousCatalogue('table', id, undefined, VIDE), type: 'tables', kind: 'tiree', label: `Table ${id}`, source, die: { n: 1, sides: ids.length * 2 },
  ...(enjeu ? { enjeu: { key: { dataset: 'flux', kind: 'tirage-de-generateur' } } } : {}),
  entries: ids.map((rangee, i) => ({ ...(rangee === undefined ? {} : { id: rangee }), label: `Rangée ${i}`, min: i * 2 + 1, max: i * 2 + 2, ops: [] })),
});
/** Un Tableau de races de fixture d'id `id` : chaque espèce de `especes` sur une face de son dé. */
const tableauDesRaces = (id: string, especes: readonly (typeof ESPECE)[]): NonNullable<LivreDeTest['especes-aleatoires.json']>[number] => ({
  id: idDeFixtureSousCatalogue('especesAleatoires', id, undefined, VIDE), type: 'especes-aleatoires', label: id, source, die: { n: 1, sides: especes.length },
  entries: especes.map((e, i) => ({ id: e, min: i + 1, max: i + 1 })),
});
const colonneDeFixture = (id: typeof COLONNE, tiree: typeof CARRIERE): NonNullable<LivreDeTest['carrieres-aleatoires.json']>[number] => ({
  id, type: 'carrieres-aleatoires', kind: 'colonne', label: id, source, die: { n: 1, sides: 4 }, entries: [{ id: tiree, min: 1, max: 4 }],
});
const especeDeFixture = (id: typeof ESPECE, refCareer: typeof COLONNE, profilStandard?: typeof PROFIL): NonNullable<LivreDeTest['species.json']>[number] => ({
  id, type: 'species', label: id, refChar: RACE, refCareer, movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: CHAR,
  skills: [], talents: [], source, grantGroups: [], ...(profilStandard ? { profilStandard: { id: profilStandard } } : {}),
});
const profilDeFixture = (id: typeof PROFIL): NonNullable<LivreDeTest['creatures.json']>[number] => ({
  id, type: 'creatures', label: id, title: null, folder: null, source, appearance: { species: ESPECE },
  char: { M: 4, ...CHAR, B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
});
const niveauxDe = (id: typeof CARRIERE, sourceDuNiveau: typeof source): NonNullable<LivreDeTest['careerLevels.json']>[number][] => [1, 2, 3, 4].map((level) => ({
  id: `${id}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, career: { id }, level, skills: [], gain: { id: 'charme' }, talents: [], trappings: [],
  characteristics: ['force'], status: { tier: 'bronze', standing: level }, source: sourceDuNiveau,
}));

export const LIVRE_DU_GENERATEUR: Omit<LivreDeTest, 'regles'> = {
  'races.json': [documentDeRaceDeTest(RACE, source)],
  'tables.json': [
    table('lieu-de-fixture', ['ville', 'foret']), table('ville-de-fixture', ['rue', 'taverne']), table('foret-de-fixture', ['clairiere', 'grotte']),
    table('ecart-de-fixture', ['faible', 'moyen', 'fort']), table('a-l-autre-de', ['mare', 'arbre', 'hutte']),
    table('sans-enjeu', ['un', 'deux'], false), table('sans-id', ['un', undefined]),
  ],
  'especes-aleatoires.json': [tableauDesRaces('races-du-generateur', [ESPECE, AUTRE_ESPECE]), tableauDesRaces('races-sans-profil', [ESPECE, SANS_PROFIL])],
  'carrieres-aleatoires.json': [colonneDeFixture(COLONNE, CARRIERE), colonneDeFixture(AUTRE_COLONNE, SANS_JUMELLE)],
  'species.json': [especeDeFixture(ESPECE, COLONNE, PROFIL), especeDeFixture(AUTRE_ESPECE, AUTRE_COLONNE, AUTRE_PROFIL), especeDeFixture(SANS_PROFIL, COLONNE)],
  'creatures.json': [profilDeFixture(PROFIL), profilDeFixture(AUTRE_PROFIL)],
  'careers.json': [
    { id: CARRIERE, type: 'careers', label: CARRIERE, class: { id: 'citadins' }, races: [RACE], source },
    { id: SANS_JUMELLE, type: 'careers', label: SANS_JUMELLE, class: { id: 'citadins' }, races: [RACE], source },
    { id: CARRIERE_5E, type: 'careers', label: CARRIERE_5E, class: { id: 'citadins' }, races: [RACE], source: SOURCE_5E, aLaPlaceDe: { id: CARRIERE } },
  ],
  'careerLevels.json': [...niveauxDe(CARRIERE, source), ...niveauxDe(SANS_JUMELLE, source), ...niveauxDe(CARRIERE_5E, SOURCE_5E)],
};

const deTable = (id: string) => ({ id: idDeFixtureSousCatalogue('table', id, undefined, VIDE), type: 'table' as const });
const surLaTable = (id: string) => ({ sur: 'table' as const, table: deTable(id) });
const surLeTableau = (id: string) => ({ sur: 'table' as const, table: { id: idDeFixtureSousCatalogue('especesAleatoires', id, undefined, VIDE), type: 'especesAleatoires' as const } });

/** Les étapes de la fixture, par leur id. */
export const ETAPES = {
  lieu: { id: 'lieu', label: 'Lieu', tirage: surLaTable('lieu-de-fixture') },
  endroit: { id: 'endroit', label: 'Endroit', tirage: { sur: 'selon' as const, etape: { id: 'lieu' }, tables: { ville: deTable('ville-de-fixture'), foret: deTable('foret-de-fixture') } } },
  ecart: { id: 'ecart', label: 'Écart', tirage: surLaTable('ecart-de-fixture'), mod: { etape: { id: 'lieu' }, parRangee: { ville: 0, foret: 4 } } },
  temoin: { id: 'temoin', label: 'Témoin', tirage: surLaTable('ville-de-fixture') },
  espece: { id: 'espece', label: 'Espèce', tirage: surLeTableau('races-du-generateur') },
  sansProfil: { id: 'espece', label: 'Espèce', tirage: surLeTableau('races-sans-profil') },
  carriere: { id: 'carriere', label: 'Carrière', tirage: { sur: 'carrieres' as const, etape: { id: 'espece' } } },
};
const { lieu, endroit, ecart, temoin } = ETAPES;

const enveloppe = { type: 'generateurs' as const, maison: 'générateur de fixture' };
export const AFFAIRE = {
  ...enveloppe, id: idDeFixtureSousCatalogue('generateur', 'affaire-de-fixture', undefined, VIDE), label: 'Affaire de fixture',
  etapes: [lieu, endroit, ecart, temoin], sortie: { genre: 'affaire' as const },
} satisfies Generateur;
export const PNJ = {
  ...enveloppe, id: idDeFixtureSousCatalogue('generateur', 'pnj-de-fixture', undefined, VIDE), label: 'PNJ de fixture',
  etapes: [ETAPES.espece, ETAPES.carriere, lieu],
  sortie: {
    genre: 'pnj' as const, espece: { id: 'espece' }, carriere: { id: 'carriere' },
    niveau: { etape: { id: 'lieu' }, parRangee: { ville: 1, foret: 4 } }, sexe: { etape: { id: 'lieu' }, parRangee: { ville: 'M' as const, foret: 'F' as const } },
  },
} satisfies Generateur;
