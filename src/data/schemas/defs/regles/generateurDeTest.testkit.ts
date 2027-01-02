/**
 * Le livre de fixture du générateur composé (MyEdO/game#7489), posé par le seam du catalogue (`catalogueAvec`) :
 * - `AFFAIRE`, quatre étapes : un lieu ; un endroit, à la table de ce lieu ; un écart, à son dé modifié par le lieu ; un
 *   témoin que rien ne lit ;
 * - `PNJ`, à sortie « PNJ » : l'espèce, sa carrière, son Niveau, son sexe ;
 * - `PNJ_A_CARACTERE`, le même et deux étapes que son profil ne lit pas : le témoin, vu, et l'endroit, tu ;
 * - `CARACTERE` et `LIEN`, à sortie « héros » sous la règle `tables-de-personnage` : un témoin ; un lieu partagé avec un compagnon ;
 * - `PASSE`, à sortie « héros » des seuls engagés sous la même règle : une marque, vue, et une variante, tue ;
 * - deux espèces, chacune à sa colonne : la première tire une carrière du cœur 4e à jumelle 5e, la seconde une carrière
 *   du cœur 4e sans jumelle ; une troisième, `SANS_PROFIL`, sans profil standard ;
 * - `TAVERNE`, à sortie « établissement » d'hébergement : une situation, le rang qu'elle décide, un nom, une cuisine, un
 *   plat du rang, le second que certaines rangées du plat appellent, un lit du rang ;
 * - `BOUTIQUE`, à sortie « établissement » d'une autre sorte, sans hébergement.
 */
import type { EntreeDuDataset } from '../../catalogue/catalogue';
import { catalogueDeTest, documentDeRaceDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';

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
export const AUBERGE = idDeFixtureSousCatalogue('serviceDeLieu', 'auberge-du-generateur', undefined, VIDE);
export const ECHOPPE = idDeFixtureSousCatalogue('serviceDeLieu', 'echoppe-du-generateur', undefined, VIDE);
const COLONNE = colonne('colonne-du-generateur');
const AUTRE_COLONNE = colonne('autre-colonne-du-generateur');

const CHAR = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

/** Une table de fixture d'id `id` : chaque rangée de `ids`, ou sans id, sur deux faces de son dé. */
const table = (id: string, ids: readonly (string | undefined)[], enjeu = true): Table => ({
  id: idDeFixtureSousCatalogue('table', id, undefined, VIDE), type: 'tables', kind: 'tiree', label: `Table ${id}`, source, die: { n: 1, sides: ids.length * 2 },
  ...(enjeu ? { stake: { key: { dataset: 'flux', kind: 'tirage-de-generateur' } } } : {}),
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
  id, type: 'species', label: id, refChar: { id: RACE }, refCareer: { id: refCareer }, movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: CHAR,
  skills: [], talents: [], source, grantGroups: [], ...(profilStandard ? { profilStandard: { id: profilStandard } } : {}),
});
const profilDeFixture = (id: typeof PROFIL): NonNullable<LivreDeTest['creatures.json']>[number] => ({
  id, type: 'creatures', label: id, titre: null, folder: null, source, appearance: { species: ESPECE },
  char: { M: 4, ...CHAR, B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
});
const niveauxDe = (id: typeof CARRIERE, sourceDuNiveau: typeof source): NonNullable<LivreDeTest['careerLevels.json']>[number][] => [1, 2, 3, 4].map((level) => ({
  id: `${id}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, carriere: { id }, niveau: level, skills: [], gain: { id: 'charme' }, talents: [], trappings: [],
  characteristics: ['force'], statut: { tier: 'bronze', standing: level }, source: sourceDuNiveau,
}));

export const LIVRE_DU_GENERATEUR: Omit<LivreDeTest, 'regles'> = {
  'races.json': [documentDeRaceDeTest(RACE, source)],
  'planDeBestiaire.json': [{ id: idDeFixtureSousCatalogue('planDeBestiaire', RACE, undefined, VIDE), type: 'planDeBestiaire', label: 'Race de fixture', race: { id: RACE }, echelle: 1, localisations: 'humanoide', source }],
  'tables.json': [
    table('lieu-de-fixture', ['ville', 'foret']), table('ville-de-fixture', ['rue', 'taverne']), table('foret-de-fixture', ['clairiere', 'grotte']),
    table('ecart-de-fixture', ['faible', 'moyen', 'fort']), table('a-l-autre-de', ['mare', 'arbre', 'hutte']),
    table('sans-enjeu', ['un', 'deux'], false), table('sans-id', ['un', undefined]),
    table('situation', ['ville', 'relais']), table('rang-ville', ['bronze', 'argent']), table('rang-relais', ['argent', 'bronze']),
    table('enseigne', ['cygne', 'cerf']), table('cuisine', ['complet', 'reduit']),
    table('plat-bronze', ['ragout', 'ragout-et-second']), table('plat-argent', ['roti', 'roti-et-second']), table('second', ['tourte', 'encore-ragout']),
    table('lit-bronze', ['aucun', 'commune']), table('lit-argent', ['commune', 'chambre']), table('etal', ['corde', 'lanterne']),
    { ...table('marque-de-fixture', ['borgne']), entries: [{ id: 'borgne', label: 'Borgne', min: 1, max: 2, ops: [], variante: { ops: [{ op: 'amputer', sequels: ['oeil-perdu'], cicatrisee: true }] } }] },
    { ...table('variante-de-fixture', ['infirme']), entries: [{ id: 'infirme', label: 'Infirme', min: 1, max: 2, ops: [], variante: { characteristics: { 'capacite-de-combat': -10 }, movement: -1, trappings: ['masque'] } }] },
    { ...table('sans-libelle', ['un', 'deux']), entries: [{ id: 'un', min: 1, max: 4, ops: [] }] },
  ],
  'lieux-services.json': [
    { id: AUBERGE, type: 'lieux-services', label: 'Auberge de fixture', hebergement: true },
    { id: ECHOPPE, type: 'lieux-services', label: 'Échoppe de fixture' },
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

const enveloppe = { type: 'generateurs' as const, maison: 'générateur de fixture', source };
export const AFFAIRE = {
  ...enveloppe, id: idDeFixtureSousCatalogue('generateur', 'affaire-de-fixture', undefined, VIDE), label: 'Affaire de fixture',
  etapes: [lieu, endroit, ecart, temoin], sortie: { genre: 'affaire' as const },
} satisfies Generateur;
export const PNJ = {
  ...enveloppe, id: idDeFixtureSousCatalogue('generateur', 'pnj-de-fixture', undefined, VIDE), label: 'PNJ de fixture',
  etapes: [ETAPES.espece, ETAPES.carriere, lieu],
  sortie: {
    genre: 'pnj' as const, race: { id: 'espece' }, carriere: { id: 'carriere' },
    niveau: { etape: { id: 'lieu' }, parRangee: { ville: 1, foret: 4 } }, sex: { etape: { id: 'lieu' }, parRangee: { ville: 'M' as const, foret: 'F' as const } },
  },
} satisfies Generateur;

export const PNJ_A_CARACTERE = {
  ...PNJ, id: idDeFixtureSousCatalogue('generateur', 'pnj-a-caractere-de-fixture', undefined, VIDE), label: 'PNJ à caractère de fixture',
  etapes: [...PNJ.etapes, temoin, endroit], sortie: { ...PNJ.sortie, vues: ['temoin'] },
} satisfies Generateur;
const SOUS_REGLE = { genre: 'heros' as const, rule: { id: 'tables-de-personnage' as const } };
export const CARACTERE = {
  ...enveloppe, id: idDeFixtureSousCatalogue('generateur', 'caractere-de-fixture', undefined, VIDE), label: 'Caractère de fixture',
  etapes: [temoin], sortie: SOUS_REGLE,
} satisfies Generateur;
export const LIEN = {
  ...enveloppe, id: idDeFixtureSousCatalogue('generateur', 'lien-de-fixture', undefined, VIDE), label: 'Lien de fixture',
  etapes: [lieu], sortie: { ...SOUS_REGLE, avec: true as const },
} satisfies Generateur;

export const PASSE = {
  ...enveloppe, id: idDeFixtureSousCatalogue('generateur', 'passe-de-fixture', undefined, VIDE), label: 'Passé de fixture',
  etapes: [{ id: 'marque', label: 'Marque', tirage: surLaTable('marque-de-fixture') }, { id: 'variante', label: 'Variante', tirage: surLaTable('variante-de-fixture') }],
  sortie: { ...SOUS_REGLE, aGages: true as const, vues: ['marque'] },
} satisfies Generateur;

const selon = (etape: string, tables: Readonly<Record<string, string>>) =>
  ({ sur: 'selon' as const, etape: { id: etape }, tables: Object.fromEntries(Object.entries(tables).map(([rangee, id]) => [rangee, deTable(id)])) });
/** L'offre de fixture `id`, au prix de `brass` sous, sans prix quand il manque. */
const offre = (id: string, brass?: number) => ({
  id, label: `Offre ${id}`, flow: { kind: 'effet' as const, effet: { type: 'ouvrirLEtablissement' as const, ecran: 'rumeurs' as const } },
  ...(brass === undefined ? {} : { price: { montant: { brass }, payeur: 'groupe' as const } }),
});
const couchage = (id: 'commune' | 'chambre', brass: number) => ({ id, price: { brass }, source });

/** Les apports de `TAVERNE`, par leur étape. */
export const APPORTS = {
  situation: { etape: { id: 'situation' }, parRangee: { relais: { offres: ['ragot'], prixPct: 25 } } },
  rang: { etape: { id: 'rang' }, parRangee: { bronze: { rest: { qualiteDuRepos: 'pietre' as const } }, argent: { rest: { qualiteDuRepos: 'normale' as const } } } },
  plat: {
    etape: { id: 'plat' },
    parRangee: { ragout: { offres: ['ragout'] }, 'ragout-et-second': { offres: ['ragout'] }, roti: { offres: ['roti'] }, 'roti-et-second': { offres: ['roti'] } },
  },
  second: { etape: { id: 'second' }, parRangee: { tourte: { offres: ['tourte'] }, 'encore-ragout': { offres: ['ragout'] } } },
  cuisine: { etape: { id: 'cuisine' }, parRangee: { reduit: { remplace: { ragout: 'mauvais-ragout', roti: null }, prixPct: -50 } } },
  lit: {
    etape: { id: 'lit' },
    parRangee: { aucun: { rest: { couchages: [] } }, commune: { rest: { couchages: [couchage('commune', 10)] } }, chambre: { rest: { couchages: [couchage('commune', 10), couchage('chambre', 120)] } } },
  },
};
export const TAVERNE = {
  ...enveloppe, id: idDeFixtureSousCatalogue('generateur', 'taverne-de-fixture', undefined, VIDE), label: 'Taverne de fixture',
  etapes: [
    { id: 'situation', label: 'Situation', tirage: surLaTable('situation') },
    { id: 'rang', label: 'Rang', tirage: selon('situation', { ville: 'rang-ville', relais: 'rang-relais' }) },
    { id: 'nom', label: 'Nom', tirage: surLaTable('enseigne') },
    { id: 'cuisine', label: 'Cuisine', tirage: surLaTable('cuisine') },
    { id: 'plat', label: 'Plat', tirage: selon('rang', { bronze: 'plat-bronze', argent: 'plat-argent' }) },
    { id: 'second', label: 'Second plat', tirage: surLaTable('second'), si: { etape: { id: 'plat' }, rangees: ['ragout-et-second', 'roti-et-second'] } },
    { id: 'lit', label: 'Lit', tirage: selon('rang', { bronze: 'lit-bronze', argent: 'lit-argent' }) },
  ],
  sortie: {
    genre: 'etablissement' as const, sorte: { id: AUBERGE }, nom: { id: 'nom' }, vues: ['cuisine', 'second'],
    offres: [offre('ragot'), offre('ragout', 10), offre('roti', 31), offre('tourte', 7), offre('mauvais-ragout', 10)],
    apports: [APPORTS.situation, APPORTS.rang, APPORTS.plat, APPORTS.second, APPORTS.cuisine, APPORTS.lit],
  },
} satisfies Generateur;
export const BOUTIQUE = {
  ...enveloppe, id: idDeFixtureSousCatalogue('generateur', 'boutique-de-fixture', undefined, VIDE), label: 'Boutique de fixture',
  etapes: [{ id: 'nom', label: 'Nom', tirage: surLaTable('enseigne') }, { id: 'etal', label: 'Étal', tirage: surLaTable('etal') }],
  sortie: {
    genre: 'etablissement' as const, sorte: { id: ECHOPPE }, nom: { id: 'nom' }, offres: [offre('corde', 20), offre('lanterne', 60)],
    apports: [{ etape: { id: 'etal' }, parRangee: { corde: { offres: ['corde'] }, lanterne: { offres: ['lanterne', 'corde'] } } }],
  },
} satisfies Generateur;
