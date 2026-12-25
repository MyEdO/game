/**
 * Le livre de fixture de la variante d'espèce (#6003) : une espèce qui offre ses variantes et une qui ne les offre pas, sur
 * le profil standard dont les Facultatifs couvrent chaque cas du filtre de la création (Trait hors de la création, Trait
 * ordinaire, Trait déjà porté, Taille à Talent et sans, Trait de mutation), le Tableau physique réduit à ses trois mutations de
 * fixture, dont une à sous-table et sa sous-table, et un prétiré de l'espèce à variantes. LDB 76 l.45 ; LDB 77 l.111
 */
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { composerLaComposition, texteDuRefus, type Livre } from '../data/schemas/catalogue/composition';
import { adresseDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { FICHE_DE_HEROS_DE_TEST } from '../data/schemas/grammaire/ficheDeHeros.testkit';
import { CARRIERE_DE_LA_RECRUE, LIVRE_D_UNE_RECRUE, ESPECE_DE_LA_RECRUE } from './catalogue.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 };
export const ESPECE = 'espece-a-variantes-de-test';
export const ESPECE_SANS_OFFRE = 'espece-sans-offre-de-test';
const PROFIL = 'profil-a-variantes-de-test';
const HORS_CREATION = 'trait-hors-creation-de-test';
export const ORDINAIRE = 'trait-ordinaire-de-test';
export const PORTE = 'trait-porte-de-test';
export const TAILLE = 'trait-de-taille-de-test';
export const MUTATION = 'trait-de-mutation-de-test';
export const TALENT_DE_TAILLE = 'talent-de-taille-de-test';
export const MUTATION_PHYSIQUE = 'mutation-physique-de-test';
export const AUTRE_MUTATION_PHYSIQUE = 'autre-mutation-physique-de-test';
export const MUTATION_A_SOUS_TABLE = 'mutation-a-sous-table-de-test';
export const MUTATION_DE_LA_SOUS_TABLE = 'mutation-de-la-sous-table-de-test';
/** La sous-table de `MUTATION_A_SOUS_TABLE`, alignée sur le Tableau physique (`mutationSubTableFor` : sans suffixe). */
export const SOUS_TABLE = 'sous-table-de-test';
export const PRETIRE_A_VARIANTES = 'pretire-a-variantes-de-test';
/** La Taille du Talent de fixture : aucun Talent de la base ne la porte, `talentDeLaTaille` rend donc le sien. */
export const TAILLE_DU_TALENT = 'enorme';
type Entree = Readonly<Record<string, unknown>> & { readonly id: string };
const trait = (id: string, champs: object = {}): Entree => ({ id, type: 'traits', label: id, desc: 'Trait de test.', source: SOURCE, ...champs });

const [especeDeLaRecrue] = LIVRE_D_UNE_RECRUE['species.json'];
const espece = (id: string, champs: object = {}): Entree => ({ ...especeDeLaRecrue, id, label: id, profilStandard: { id: PROFIL }, traits: [{ id: PORTE }], ...champs });
const LIVRE: Livre = {
  ...LIVRE_D_UNE_RECRUE,
  'traits.json': [trait(HORS_CREATION, { horsDeLaCreation: true }), trait(ORDINAIRE), trait(PORTE),
    trait(TAILLE, { specsSource: 'sizes' }), trait(MUTATION, { capabilities: { mutationAtSpawn: 'physique' } })],
  'talents.json': [{ id: TALENT_DE_TAILLE, type: 'talents', label: 'Talent de taille de test', max: 1, test: null, size: TAILLE_DU_TALENT, source: SOURCE }],
  'mutations.json': [MUTATION_PHYSIQUE, AUTRE_MUTATION_PHYSIQUE, MUTATION_A_SOUS_TABLE, MUTATION_DE_LA_SOUS_TABLE].map((id) => ({
    id, type: 'mutations', label: id, desc: 'Mutation de test.', kind: 'physique', source: SOURCE, ...(id === MUTATION_A_SOUS_TABLE ? { subTable: SOUS_TABLE } : {}),
  })),
  'mutationTables.json': [{
    id: SOUS_TABLE, type: 'mutationTables', label: SOUS_TABLE, die: { n: 1, sides: 6 }, source: SOURCE, entries: [{ id: MUTATION_DE_LA_SOUS_TABLE, min: 1, max: 6 }],
  }],
  'creatures.json': [{
    id: PROFIL, type: 'creatures', label: 'Profil à variantes', source: SOURCE, title: null, folder: null, char: {}, traits: [], skills: [],
    talents: [], trappings: [], spells: [], appearance: { species: ESPECE_DE_LA_RECRUE }, sansRecolte: 'Créature de banc.',
    optionals: [{ id: HORS_CREATION }, { id: PORTE }, { id: ORDINAIRE }, { id: TAILLE, arg: TAILLE_DU_TALENT }, { id: TAILLE, arg: 'minuscule' }, { id: MUTATION }],
  }],
  'species.json': [especeDeLaRecrue, espece(ESPECE, { offreSesVariantes: true }), espece(ESPECE_SANS_OFFRE)],
  'pregens.json': [{
    id: PRETIRE_A_VARIANTES, type: 'pregens', label: PRETIRE_A_VARIANTES, descRef: adresseDeTest(SOURCE.book), source: SOURCE,
    species: { id: ESPECE }, carrieres: { [CARRIERE_DE_LA_RECRUE]: 1 }, initiales: FICHE_DE_HEROS_DE_TEST.initiales, charAdvances: {},
    skills: [], talents: [], trappings: [], spells: [], fate: 0, resilience: 0,
    xp: 0, motivation: 'curieux', age: 29, sex: 'M', richesse: { monnaie: 'brass', count: { fixed: 1 } },
  }],
};

/** La bibliothèque augmentée du livre de la variante, la règle `facultatifs-a-la-creation` posée à `variantes`. */
export function catalogueAVariantes(variantes: boolean): Catalogue {
  const base = composer(BIBLIOTHEQUE, { regles: {} });
  const c = composerLaComposition(BIBLIOTHEQUE, {
    regles: { 'facultatifs-a-la-creation': variantes },
    modifications: { mutationTables: { physique: { entries: [
      { id: idDeFixtureSousCatalogue('mutation', MUTATION_PHYSIQUE, undefined, base), min: 1, max: 50 },
      { id: idDeFixtureSousCatalogue('mutation', AUTRE_MUTATION_PHYSIQUE, undefined, base), min: 51, max: 90 },
      { id: idDeFixtureSousCatalogue('mutation', MUTATION_A_SOUS_TABLE, undefined, base), min: 91, max: 100 },
    ] } } },
    livre: LIVRE,
  });
  if (!c.ok) throw new Error(c.refus.map(texteDuRefus).join('\n'));
  return c.catalogue;
}
