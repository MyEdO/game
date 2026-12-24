/**
 * LA BÊTE DE FIXTURE : une créature du bestiaire et son profil de monture, déclarés ici, sans aucune entrée de
 * `src/data/*.json`. Une suite les ajoute au catalogue de sa partie (`catalogueAvec`).
 */
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { PossessionInput } from '../engine/possession';
import { profilDeStatbloc } from './pnjPriant.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;

/** L'id de la créature de fixture, montable. */
export const BETE_DE_FIXTURE = idDeFixture('creature', 'bete-de-fixture');

/** L'espèce d'apparence de la créature de fixture, un plan de bestiaire sans rendu. */
const ESPECE_DE_FIXTURE = idDeFixture('planDeBestiaire', 'bete-de-fixture');

/** La créature de fixture au profil `char`, son espèce d'apparence et son profil de monture (M 4, E 20, sans trot). */
export const livreDeLaBete = (char: Parameters<typeof profilDeStatbloc>[0] = {}): Pick<LivreDeTest, 'creatures.json' | 'montures.json' | 'planDeBestiaire.json'> => ({
  'creatures.json': [{
    id: BETE_DE_FIXTURE, type: 'creatures', label: 'Bête de fixture', title: null, folder: null, char: profilDeStatbloc(char),
    traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], source: SOURCE,
    appearance: { species: ESPECE_DE_FIXTURE }, sansRecolte: 'Créature de fixture.',
  }],
  'planDeBestiaire.json': [{ id: ESPECE_DE_FIXTURE, type: 'planDeBestiaire', label: 'Plan de la bête de fixture', omis: 'Fixture sans rendu.', localisations: 'humanoide', maison: 'fixture' }],
  'montures.json': [{
    id: 'monture-de-fixture', type: 'montures', label: 'Monture de fixture', creatureIds: [BETE_DE_FIXTURE],
    m: 4, e: 20, trot: false, encPortee: 8, source: SOURCE,
  }],
});
export const LIVRE_DE_LA_BETE = livreDeLaBete();

/** Les Traits de dressage de fixture : la discipline de chasse, et l'apprivoisement, qui n'en est pas une. DSLF 126 l.45 */
export const DRESSE_A_LA_CHASSE = 'dresse-a-la-chasse-de-fixture';
export const APPRIVOISEE = 'apprivoisee-de-fixture';
export const TRAITS_DE_DRESSAGE: NonNullable<LivreDeTest['traits.json']> = [
  { id: DRESSE_A_LA_CHASSE, type: 'traits', label: 'Dressée à la chasse', desc: 'Texte.', source: SOURCE, disciplineDeDressage: true, disciplineDeChasse: { specialisations: ['chien'], difficulty: 'complexe' } },
  { id: APPRIVOISEE, type: 'traits', label: 'Apprivoisée', desc: 'Texte.', source: SOURCE, disciplineDeDressage: true },
];

/** La bête de fixture `label` de `ownerId`, qui le suit et a appris `appris`, la discipline de chasse par défaut. */
export const beteDressee = (ownerId: string, label: string, appris: readonly string[] = [DRESSE_A_LA_CHASSE]): PossessionInput =>
  ({ ownerId, nature: 'bete', ref: { id: BETE_DE_FIXTURE }, label, location: { kind: 'avec-son-proprietaire' }, items: [], learnedTraits: [...appris] });

/** L'id de la manœuvre du Souffle de fixture, clé de son attaque. */
export const SOUFFLE_DE_FIXTURE = idDeFixture('maneuver', 'souffle-de-fixture');
/** L'id du Trait qui accorde le Souffle de fixture, son Type de souffle en argument (`breathTypes`). */
export const TRAIT_DU_SOUFFLE = 'trait-souffle-de-fixture';
/** Les Types de souffle de fixture, par leur règle : Feu, Froid, Poison. LDB 85 l.318 */
export const TYPES_DE_SOUFFLE = { feu: 'souffle-de-feu-de-fixture', froid: 'souffle-de-froid-de-fixture', poison: 'souffle-empoisonne-de-fixture' } as const;

/** Le Souffle de fixture : Attaque gratuite à 2 Avantages, zone de rayon le Bonus de Force de la cible, opposée à l'Esquive,
 *  Dégâts d'Arme de l'Indice ; son Trait et ses Types. LDB 85 l.318 */
export const LIVRE_DU_SOUFFLE: Pick<LivreDeTest, 'maneuvers.json' | 'traits.json' | 'breath-types.json'> = {
  'maneuvers.json': [{
    id: SOUFFLE_DE_FIXTURE, type: 'maneuvers', label: 'Souffle de fixture', kind: 'souffle', activation: 'free', coutEnAvantage: 2, stat: 'capacite-de-tir',
    defense: 'esquive', ciblage: 'zone', range: { bonusOf: 'endurance', plus: 20 }, blast: { bonusOf: 'force' }, rayonDeLaCible: true, magic: true, source: SOURCE, rendu: null,
    stake: 'Enjeu du souffle.', stakeForm: 'descripteur',
    effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { indiceOf: true }, ignoreTB: false, ignoreAP: false }] } } }],
  }],
  'traits.json': [{
    id: TRAIT_DU_SOUFFLE, type: 'traits', label: 'Souffle de fixture', desc: 'Texte.', source: SOURCE, indice: { label: 'Indice' }, specsSource: 'breathTypes',
    grantsManeuvers: [{ id: SOUFFLE_DE_FIXTURE }], attaque: true,
  }],
  'breath-types.json': [
    { id: TYPES_DE_SOUFFLE.feu, type: 'breath-types', label: 'Feu', source: SOURCE, bypass: 'all', etat: 'en-flammes', typeDeDegats: { id: 'feu' }, rendu: { id: 'souffle-de-feu' } },
    { id: TYPES_DE_SOUFFLE.froid, type: 'breath-types', label: 'Froid', source: SOURCE, etat: 'sonne', trancheDeBlessures: 5, rendu: { id: 'souffle-de-froid' } },
    { id: TYPES_DE_SOUFFLE.poison, type: 'breath-types', label: 'Poison', source: SOURCE, bypass: 'all', etat: 'empoisonne', typeDeDegats: { id: 'poison' }, rendu: { id: 'souffle-empoisonne' } },
  ],
};
