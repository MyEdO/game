/**
 * Le CATALOGUE d'une suite (#5069) : composé des seuls documents et règles qu'elle déclare. Un document absent se lit
 * comme une collection vide (`entreeDe`), sauf le barème des Tailles, que tout porteur lit (`TAILLES_DU_BANC`), et
 * les règles chiffrées de tout héros, que la suite remplace par leur id (`REGLES_DU_BANC`).
 */
import type { EntreeVivante } from '../datasets';
import { idDe, type Id, type PorteeLocale, type TypeEntite } from '../grammaire/ref';
import type { DescRef } from '../source/decoupe/bloc';
import type { SourceRef } from '../grammaire/valeurs/source';
import { REGLES_DU_BANC } from '../../../engine/reglesDuBanc.testkit';
import type { Difficulty } from '../../../engine/types';
import { TAILLES_DU_BANC } from '../../../engine/tailles.testkit';
import { jugerSousCatalogue } from './references';
import { bibliothequeDe, composer, type Catalogue, type Composition } from './catalogue';

/** Un document déclaré par une suite : ses entrées nomment leurs propres ids (`EntreeVivante`). */
type DocumentDeTest<D> = D extends readonly (infer E)[] ? readonly EntreeVivante<E>[] : D;

/** Les documents, les règles et le cœur qu'une suite déclare. Un catalogue composé ne s'étale pas en livre (`composition`
 *  refusée) : sa composition s'y perdrait ; ses documents passent par `bibliothequeDe`, ses règles par `regles`. */
export type LivreDeTest = { readonly [F in Exclude<keyof Catalogue, 'composition'>]?: DocumentDeTest<Catalogue[F]> }
  & { readonly regles?: Composition['regles']; readonly coeur?: Composition['coeur']; readonly composition?: never };

export function catalogueDeTest(livre: LivreDeTest): Catalogue {
  const { regles = {}, coeur, 'regles.json': declarees = [], ...documents } = livre;
  const duBanc = REGLES_DU_BANC.filter((r) => !declarees.some((d) => d.id === r.id));
  return composer({ 'sizes.json': TAILLES_DU_BANC, ...documents, 'regles.json': [...declarees, ...duBanc] }, { regles, ...(coeur ? { coeur } : {}) });
}

/** Le livre d'où `cat` a été composé : ses documents bruts (`bibliothequeDe`), ses règles et son cœur, à étendre en un
 *  autre livre. */
export function livreDe(cat: Catalogue): LivreDeTest {
  const { regles, coeur } = cat.composition;
  return { ...bibliothequeDe(cat), regles, ...(coeur ? { coeur } : {}) };
}

/** Les Mains nues d'un catalogue privé : l'arme de repli que tout recalcul de l'équipement lit (`unarmedWeapon`). */
export const MAINS_NUES_DE_TEST = {
  id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee', subType: null,
  availability: null, qualities: [], price: null, source: { book: 'livre-de-base', page: 1 }, unarmed: true,
  damage: { plusBF: true, flat: 0 },
} satisfies NonNullable<LivreDeTest['trappings.json']>[number];

/** AA 45 : le supplément des catalogues privés qui choisissent sa variante de blessures (#6164). */
export const AUX_ARMES_DE_TEST = {
  'books.json': [{ id: 'aux-armes', type: 'books', label: 'Supplément de test', abbr: 'AA', langue: null, folder: null }],
} satisfies LivreDeTest;

/** Le livre dont s'écarte l'entrée maison d'un catalogue privé, et sa page (`SOURCE_DE_TEST`). */
export const LIVRE_DE_TEST = {
  'books.json': [{ id: 'livre-de-base', type: 'books', label: 'Livre de test', abbr: 'LDB', langue: null, folder: null }],
} satisfies LivreDeTest;
export const SOURCE_DE_TEST = { book: 'livre-de-base', page: 1 };

const SOURCE_DE_NAVIRE = { book: 'mer-des-griffes', page: 1 } as const;
const decorDeVoie = { relief: [], avant: [] };

/** Les propulsions, les voies et leurs tables de coque que lit tout navire ou véhicule d'un catalogue privé. */
export const NAVIGATION_DE_TEST = {
  'propulsions.json': [
    { id: 'voile', type: 'propulsions', label: 'Voile', source: SOURCE_DE_NAVIRE, skill: { id: 'voile' }, vent: 'voiles', colonne: 'voile', localisations: ['greement'], forcerLeRythme: [{ bonusM: 1, difficulty: 'tresDifficile' }], periodeDeTravail: 8 },
    { id: 'avirons', type: 'propulsions', label: 'Avirons', source: SOURCE_DE_NAVIRE, skill: { id: 'ramer' }, vent: 'autres', colonne: 'avirons', localisations: ['avirons'], forcerLeRythme: [{ bonusM: 1, difficulty: 'difficile' }, { bonusM: 2, difficulty: 'tresDifficile' }], periodeDeTravail: 2 },
  ],
  'tables-de-coque.json': [
    { id: 'navire', type: 'tables-de-coque', label: 'Navire', source: SOURCE_DE_NAVIRE, critiqueAZero: 'toutCoup', comparaisonDesTailles: true },
    { id: 'navire-fluvial', type: 'tables-de-coque', label: 'Navire fluvial', source: SOURCE_DE_NAVIRE, critiqueAZero: 'toutCoup', comparaisonDesTailles: true },
  ],
  'voies-de-deplacement.json': [
    { id: 'terrestre', type: 'voies-de-deplacement', label: 'Terrestre', source: SOURCE_DE_NAVIRE, procedure: 'route', metresParPoint: 2, decor: decorDeVoie },
    { id: 'fluvial', type: 'voies-de-deplacement', label: 'Fluviale', source: SOURCE_DE_NAVIRE, procedure: 'fleuve', metresParPoint: 2, tableDeCoque: { id: 'navire-fluvial' }, decor: { ...decorDeVoie, equipage: 'barge' } },
    { id: 'maritime', type: 'voies-de-deplacement', label: 'Maritime', source: SOURCE_DE_NAVIRE, procedure: 'mer', metresParPoint: 2, tableDeCoque: { id: 'navire' }, decor: { ...decorDeVoie, equipage: 'navire' } },
  ],
} satisfies LivreDeTest;

/** L'enjeu d'un Test de scène qui n'en déclare pas (`openSkillTest`) : un livre dont la suite en ouvre un le déclare. */
export const ENJEU_DU_TEST_SIMPLE: NonNullable<LivreDeTest['stakes.json']> = [
  { id: 'test-simple', type: 'stakes', label: 'Test simple', cascade: 'flux', template: 'Le Test.', form: 'descripteur', source: { book: 'livre-de-base', page: 149, note: 'LDB 12 l.7-15' } },
];

/** Les règles optionnelles que tout jet, tout dégât et toute vue lisent (`rule`) : un livre dont la suite joue un
 *  flux les déclare. */
export const REGLES_DES_FLUX: NonNullable<LivreDeTest['reglesOptionnelles.json']> = [
  { type: 'reglesOptionnelles', id: 'test-bandes-auto', label: 'Réussite / échec automatiques', citation: 'LDB 12 l.28/32',
    group: 'Tests', kind: 'mode', default: 'normal', options: ['normal', 'inverted', 'off'] },
  { type: 'reglesOptionnelles', id: 'test-dr-rapide', label: 'Calculer rapidement un DR', citation: 'LDB 12 l.102',
    group: 'Tests', kind: 'flag', default: false },
  { type: 'reglesOptionnelles', id: 'test-plus-de-100', label: 'Tests supérieurs à 100 %', citation: 'LDB 12 l.75',
    group: 'Tests', kind: 'flag', default: false },
  { type: 'reglesOptionnelles', id: 'test-critiques-doubles', label: 'Succès / échec stupéfiants', citation: 'LDB 12 l.127',
    group: 'Tests', kind: 'flag', default: false },
  { type: 'reglesOptionnelles', id: 'test-etendu-dr-minimum', label: 'Tests étendus : DR 0 = ±1 minimum', citation: 'LDB 12 l.185',
    group: 'Tests', kind: 'flag', default: false },
  { type: 'reglesOptionnelles', id: 'test-etendu-rupture', coeur: '5e', label: 'Test étendu rompu', citation: 'CRB 076 l.113',
    group: 'Tests', kind: 'mode', default: 'perdu', options: ['perdu', 'acquis'] },
  { type: 'reglesOptionnelles', id: 'test-largeur-bandes-auto', label: 'Largeur des bandes automatiques', citation: 'LDB 12 l.32',
    group: 'Tests', kind: 'param', default: 5, min: 0, max: 10 },
  { type: 'reglesOptionnelles', id: 'maladie-mode', label: 'Utilisation des maladies', citation: 'LDB 20 l.35',
    group: 'Maladies', kind: 'mode', default: 'full', options: ['full', 'situational', 'off'] },
  { type: 'reglesOptionnelles', id: 'combat-aa-blessures', label: 'Blessures & Critiques (Aux Armes)', citation: 'AA 42 l.3-11, AA 43 l.3-5, AA 44 l.3-7, AA 45 l.3-45, AA 46 l.3-113',
    group: 'Combat', kind: 'mode', default: 'ldb', options: ['ldb', 'aa'] },
  { type: 'reglesOptionnelles', id: 'combat-deviation-critique', coeur: '4e', label: 'Déviation Critique', citation: 'LDB 63 l.30',
    group: 'Combat', kind: 'flag', default: true },
  { type: 'reglesOptionnelles', id: 'solde-des-hommes-de-main', label: 'Solde et butin des hommes de main', citation: 'CRB 101 l.17, l.22',
    group: 'Marché', kind: 'flag', default: false },
  { type: 'reglesOptionnelles', id: 'groupe-evanoui-se-reveille', label: 'Groupe évanoui', citation: 'LDB 16 l.117 / CRB 042 l.135',
    group: 'Combat', kind: 'flag', default: false },
  { type: 'reglesOptionnelles', id: 'combat-aa-avantage-groupe', label: 'Avantage de groupe (Aux Armes)', citation: 'AA 84 l.3-96',
    group: 'Combat', kind: 'flag', default: false },
  { type: 'reglesOptionnelles', id: 'couvert-silhouette-seuil', label: 'Seuil du couvert par la silhouette', citation: 'LDB 14 l.72-86',
    group: 'Combat', kind: 'param', default: 5, min: 1, max: 9 },
  { type: 'reglesOptionnelles', id: 'eclairage-seuil-de-vue', label: 'Seuil d’éclairement de la vue', citation: 'LDB 74 l.58',
    group: 'Combat', kind: 'param', default: 0.18, min: 0, max: 1 },
  { type: 'reglesOptionnelles', id: 'eclairage-seuil-pleine-lumiere', label: 'Seuil de pleine lumière', citation: 'CRB 036 l.160',
    group: 'Combat', kind: 'param', default: 0.5, min: 0, max: 1 },
  { type: 'reglesOptionnelles', id: 'espace-clos-seuil', label: 'Seuil de l’espace clos', citation: 'LDB 14 l.74',
    group: 'Combat', kind: 'param', default: 6, min: 1, max: 8 },
  { type: 'reglesOptionnelles', id: 'voyage-en-pleine-nature', label: 'Voyage en pleine nature', citation: 'DSLF 108 l.11',
    group: 'Voyage', kind: 'flag', default: false },
];

/** Un Test nommé d'une fiche de règle de fixture (`testDeRegle`), libellé par sa clé. */
export const testNommeDeTest = (id: string, skill: string, difficulty: Difficulty) => ({ id, label: id, source: SOURCE_DE_TEST, test: { skill: { id: skill }, difficulty } });

/** La Guérison des Blessures que tout repos, toute avance d'horloge et tout soin lisent (`momentDeLaRecuperation`,
 *  `plaiesOuvertesActives`, ses Tests nommés) : un livre dont la suite joue l'un de ces flux la déclare. LDB 18 l.292-298 ; CRB 038 l.13-35 */
export const REGLES_DE_GUERISON: NonNullable<LivreDeTest['regles.json']> = [
  { id: 'guerison-des-blessures', type: 'regles', label: 'Guérison des Blessures', desc: 'Guérison de fixture.',
    source: { book: 'livre-de-base', page: 181 },
    momentDeLaRecuperation: 'apresLeSommeil', soinDesAnimauxParSoinAuxAnimaux: false, maladresseDuSoin: false, plaiesOuvertes: false,
    tests: [testNommeDeTest('aide-medicale', 'guerison', 'intermediaire'), testNommeDeTest('recuperer', 'resistance', 'accessible')],
    variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 170 },
      momentDeLaRecuperation: 'finDuJour', soinDesAnimauxParSoinAuxAnimaux: true, maladresseDuSoin: true, plaiesOuvertes: true,
      tests: [
        testNommeDeTest('aide-medicale', 'guerison', 'intermediaire'), testNommeDeTest('recuperer', 'resistance', 'accessible'),
        testNommeDeTest('traiter-l-infection', 'guerison', 'complexe'), testNommeDeTest('plaie-ouverte', 'resistance', 'accessible'),
        testNommeDeTest('infection', 'resistance', 'tresFacile'), testNommeDeTest('infection-purulente', 'resistance', 'facile'),
      ] }] },
];

/** Le Traitement des maladies que lit tout jour veillé par un soignant (`plancherDuSoin`, Test du soignant, protégés du
 *  soin, repos exigé) : un livre dont la suite joue l'entretien d'un malade soigné la déclare. LDB 09 l.265 ; CRB 039 l.201 */
export const REGLES_DU_TRAITEMENT: NonNullable<LivreDeTest['regles.json']> = [
  { id: 'traitement-des-maladies', type: 'regles', label: 'Traitement des maladies', desc: 'Traitement de fixture.',
    source: { book: 'livre-de-base', page: 123 }, plancherDuSoin: 1,
    tests: [{ id: 'protection-du-soignant', label: 'Protection du soignant', source: { book: 'livre-de-base', page: 123 }, test: { skill: { id: 'guerison' }, difficulty: 'intermediaire' } }],
    protegesDuSoin: { aLaReussite: 1, parDR: { every: 1, amount: 1 } },
    variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 182 }, plancherDuSoin: 0,
      protegesDuSoin: { aLaReussite: 1, parDR: { every: 1, amount: 1, apresLePremier: true } }, soinAuRepos: true }] },
];

/** La Faim et la Soif que tout entretien et tout Test de privation lisent (`penaliteDEchec`, `chuteSansCritique`, rangée
 *  `test-suivant`) : un livre dont la suite joue l'un de ces flux la déclare. LDB 18 l.334-340 ; CRB 037 l.61-67 */
export const REGLES_DE_FAIM_ET_SOIF: NonNullable<LivreDeTest['regles.json']> = [
  { id: 'faim-et-soif', type: 'regles', label: 'Faim et Soif', desc: 'Privation de fixture.', source: { book: 'livre-de-base', page: 181 },
    premierEchec: { faim: ['force', 'endurance'], soif: ['intelligence', 'force-mentale', 'sociabilite'] }, malusDEchec: -10,
    penaliteDEchec: 'caracteristiques', chuteSansCritique: false, rangees: [{ id: 'test-suivant', label: 'Tests déjà subis', value: -10, famille: 'jet' }],
    variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 170 }, penaliteDEchec: 'desavantage', chuteSansCritique: true,
      rangees: [{ id: 'test-suivant', label: 'Tests déjà subis', dr: -1, famille: 'jet' }], enduranceDeLaFaim: { n: 1, sides: 10 } }] },
];

const PALIERS_DE_SURINCANTATION = [[1, 1, 1, 2, 1, 1], [2, 1, 2, 2, 1, 2], [3, 1, 3, 2, 2, 2], [5, 2, 4, 3, 2, 2], [8, 2, 5, 3, 2, 3], [13, 2, 6, 3, 2, 3]] as const;
const tableDeSurincantation = (id: string, source: SourceRef, dernierPalier: number): NonNullable<LivreDeTest['surincantation.json']>[number] => ({
  id, type: 'surincantation', label: `Table ${id}`, source,
  entries: [...PALIERS_DE_SURINCANTATION, [dernierPalier, 3, 7, 4, 3, 3]].map(([seuil, targets, damage, range, zone, duration]) =>
    ({ id: `dr-${seuil}`, label: `${seuil} DR`, seuil, targets, damage, range, zone, duration })),
});

/** Les tables de Surincantation que nomme `REGLES_DE_MAGIE`. VDM 10 l.205-215 ; CRB 070 l.81-91 */
export const TABLES_DE_SURINCANTATION: NonNullable<LivreDeTest['surincantation.json']> = [
  tableDeSurincantation('surincantation', { book: 'vents-de-la-magie', page: 23 }, 21),
  tableDeSurincantation('surincantation-crb', { book: 'core-rulebook-5e', page: 236 }, 18),
];

const AU_GRIMOIRE = { source: { book: 'vents-de-la-magie', page: 164 }, desc: 'NI de fixture.' } as const;
const SOUS_VDM = { rule: 'magie-vdm-incantation' } as const;
const DE_VDM = { book: 'vents-de-la-magie', page: 20 } as const;
const DU_CRB = { book: 'core-rulebook-5e', page: 235 } as const;

/** L'incantation, la Surincantation, la Focalisation et la dissipation que lit tout lancer
 *  (`politiqueDIncantation`, `overcast.ts`) : un livre dont la suite incante les déclare, avec `TABLES_DE_SURINCANTATION`.
 *  LDB 46-47 ; VDM 10-13 ; CRB 070 */
export const REGLES_DE_MAGIE: NonNullable<LivreDeTest['regles.json']> = [
  { id: 'incantation', type: 'regles', label: "Test d'Incantation", desc: 'Incantation de fixture.', source: { book: 'livre-de-base', page: 234 },
    puissanceTotale: 'lance', forceIneluctableExigeLeNi: true, magieMineureSimple: false, composant: { partDuNi: 1 }, malepierreEpuisable: false,
    drApresContreSort: 'net', grimoireSurincante: true, influenceCorruptrice: { chiffres: [{ resultat: { unites: 8 }, imparfaite: 'mineure', aggrave: true }], lanceurCompris: true },
    niDuGrimoire: [{ ...AU_GRIMOIRE, multiply: 2, scope: { kinds: ['sort'] } }, { ...AU_GRIMOIRE, multiply: 4, scope: { kinds: ['rituel'] } }],
    variants: [
      { when: SOUS_VDM, source: DE_VDM, puissanceTotale: 'lanceEtDizaines', forceIneluctableExigeLeNi: false, malepierreEpuisable: true, influenceCorruptrice: { chiffres: [{ resultat: { echec: true }, imparfaite: 'mineure', aggrave: true }] } },
      { when: { coeur: '5e' }, source: DU_CRB, puissanceTotale: 'lanceEtDizaines', forceIneluctableExigeLeNi: false, magieMineureSimple: true, composant: { prixSansNi: 10, partDuNi: 0.5 },
        malepierreEpuisable: true, drApresContreSort: 'incantation', niDuGrimoire: [], grimoireSurincante: false, influenceCorruptrice: { tableRelevee: true } },
    ] },
  { id: 'surincantation', type: 'regles', label: 'Surincantation', desc: 'Surincantation de fixture.', source: { book: 'livre-de-base', page: 238 }, beneficeDeSurincantation: { dr: 2, metresDUneBenediction: 6, roundsDUneBenediction: 6 },
    variants: [
      { when: SOUS_VDM, source: DE_VDM, table: { id: 'surincantation' } },
      { when: { coeur: '5e' }, source: DU_CRB, table: { id: 'surincantation-crb' }, plafond: { sum: [{ bonusOf: 'intelligence' }, { bonusOf: 'force-mentale' }] } },
    ] },
  { id: 'focalisation-etendue', type: 'regles', label: 'Focalisation', desc: 'Focalisation de fixture.', source: { book: 'livre-de-base', page: 237 }, reserve: 'parSort',
    variants: [{ when: SOUS_VDM, source: DE_VDM, reserve: 'parVentAuNi' }, { when: { coeur: '5e' }, source: DU_CRB, reserve: 'parVentAuDr', perteDeFocalisation: { de: { n: 1, sides: 10 }, modParDR: 10 } }] },
  { id: 'dissipation', type: 'regles', label: 'Dissipation', desc: 'Dissipation de fixture.', source: { book: 'livre-de-base', page: 237 }, drDeSonPropreSort: 0,
    variants: [{ when: SOUS_VDM, source: DE_VDM, drDeSonPropreSort: 1 }, { when: { coeur: '5e' }, source: DU_CRB, drDeSonPropreSort: 1 }] },
  { id: 'niveaux-de-talent', type: 'regles', label: 'Niveaux d’un Talent', desc: 'Niveaux de fixture.', source: { book: 'livre-de-base', page: 132 }, drParNiveau: 1,
    variants: [{ when: { coeur: '5e' }, source: DU_CRB, drParNiveau: null }] },
];

/** Portée qu'aucun objet n'ouvre (`ouvrirPortees`) : sa feuille admet un id absent du registre sans le juger. */
const IDS_DE_FIXTURE = { collection: 'ids', catalogue: 'ids de fixture' } as const satisfies PorteeLocale;

/** L'id `id` de `type`, de sa `sousListe` s'il en nomme une, tel que la donnée PARSÉE le porte (`Id<type, sousListe>`),
 *  pour une FIXTURE : frappé par la porte zod (`idDe`), feuille à portée hors de tout ouvreur — un id de fixture absent
 *  du registre y est admis, un id présent y reste jugé. */
export const idDeFixtureSousCatalogue = <T extends TypeEntite, S extends string | undefined = undefined>(
  type: T, id: string, sousListe: S | undefined, cat: Catalogue,
): Id<T, S> => jugerSousCatalogue(cat, () => idDe(type, sousListe, { portee: IDS_DE_FIXTURE }).parse(id));

/** L'adresse de prose d'une entrée de fixture du livre `book` : un bloc de chapitre `01`, à empreinte nulle. */
export const adresseDeTest = (book: string): DescRef => ({ book, ch: '01', parts: [{ kind: 'blocs', sec: 'test', secOcc: 1, b0: 0, b1: 1, sum: '0000000000000000' }] });

/** Un document de race de fixture, d'id `id`, cité à `source` : ses libellés d'individu et de groupe, une banque de noms,
 *  des dés d'Âge et de Taille, une rangée de couleur des yeux (un tirage) et des cheveux sur le 2d10 de leur tableau.
 *  LDB 06 l.278-452 */
export const documentDeRaceDeTest = (id: string, source: { readonly book: string; readonly page?: number }): NonNullable<LivreDeTest['races.json']>[number] => ({
  id, type: 'races', label: `Race ${id}`, individu: `Individu ${id}`, groupe: `Groupe ${id}`, source,
  maleFirstNames: ['Prenom-m'], femaleFirstNames: ['Prenom-f'], lastNames: ['Nom'],
  age: { dice: { n: 1, sides: 10, plus: 20 }, source },
  taille: { dice: { n: 1, sides: 10, plus: 150 }, source },
  yeux: { source, tirages: 1, entries: [{ id: 'yeux-de-test', label: 'Yeux de test', min: 2, max: 20 }] },
  cheveux: { source, entries: [{ id: 'cheveux-de-test', label: 'Cheveux de test', min: 2, max: 20 }] },
});
