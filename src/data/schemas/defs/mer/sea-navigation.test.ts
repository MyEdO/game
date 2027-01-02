/** MDG 62 l.15, l.30, MDG 64 l.12, l.16, l.22, l.39, l.41, MDG 65 l.29, l.43. */
import { navigationDeTest } from '../../catalogue/navigationDeTest.testkit';
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, NAVIGATION_DE_TEST, idDeFixtureSousCatalogue, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './sea-navigation';

const livre = {
  id: 'livre-de-navigation-de-test', type: 'books', label: 'Livre de navigation de test',
  abbr: 'LNT', langue: null, folder: null,
} satisfies NonNullable<LivreDeTest['books.json']>[number];
const source = { book: idDeFixtureSousCatalogue('book', livre.id, undefined, catalogueDeTest({ 'books.json': [livre] })), page: 1 };
const vivres = {
  id: 'vivres-de-cale-de-test', type: 'trappings', label: 'Vivres de cale de test', accord: 'masculinPluriel', categorie: 'trapping',
  subType: null, availability: null, qualities: [], price: null, source,
} satisfies NonNullable<LivreDeTest['trappings.json']>[number];
const tonneau = { ...vivres, id: 'tonneau-de-cale-de-test', label: 'Tonneau de cale de test' };
const cat = catalogueDeTest({
  ...NAVIGATION_DE_TEST, 'books.json': [livre], 'trappings.json': [vivres, tonneau],
  'localisations-de-coque.json': [{ id: 'greement', type: 'localisations-de-coque', label: 'Gréement de test', source }],
  'naval-traits.json': [{ id: 'embarcation-de-bord', type: 'naval-traits', label: 'Embarcation de test', kind: 'amelioration', source }],
});

const doc: NonNullable<LivreDeTest['sea-navigation.json']> = {
  id: 'navigation-maritime-de-test', type: 'sea-navigation', label: 'Navigation maritime de test', source,
  epuisement: { difficulty: 'intermediaire', forcedDifficulty: 'intermediaire', source },
  vitesseMax: {
    safeBonus: 4, source,
    table: [
      { min: 5, max: 7, difficulty: 'intermediaire', per: 'heure', damage: 1, source },
      { min: 8, max: 9, difficulty: 'intermediaire', per: 'heure', damage: 1, source },
      { min: 10, max: null, difficulty: 'intermediaire', per: 'heure', damage: 1, source },
    ],
  },
  salissures: { weeklyTest: false, niveaux: [], source },
  orientation: {
    testsPerDay: 1, bonusDeDeriveMajeure: 2, coteDeLaDerive: { tribordMax: 1 }, source,
    reperes: [
      { min: null, max: -1, tenueDuCap: 'derive', desc: 'Dérive', source },
      { min: 0, max: 1, tenueDuCap: 'correct', desc: 'Route correcte', source },
      { min: 2, max: null, tenueDuCap: 'exact', desc: 'Route exacte', source },
    ],
    changementDeCap: {
      die: { n: 1, sides: 10 },
      entries: [
        { min: 1, max: 3, issue: 'aucun', desc: 'Sans effet', source },
        { min: 4, max: 7, issue: 'quart-de-tour', desc: 'Quart de tour', source },
        { min: 8, max: 12, issue: 'demi-tour', desc: 'Demi-tour', source },
      ],
    },
  },
  zones: [],
  vent: navigationDeTest(source).vent,
  phares: {
    perilSpotBonus: 0, clocher: { orientationDR: 0, distanceDiviseur: 1, source }, source,
    voirLaLumiere: [
      { min: null, max: 5, difficulty: 'intermediaire', source },
      { min: 6, max: 10, difficulty: 'intermediaire', source },
      { min: 11, max: 15, difficulty: 'intermediaire', source },
    ],
  },
  longsVoyages: {
    millesParJourParM: 1, sansVoguerDeNuitDiviseur: 1, bordeesDeNuit: 1, progressionPctParDR: 1, source, maison: 'Configuration de test',
    vivresDeCale: [{ id: idDeFixtureSousCatalogue('trapping', vivres.id, undefined, cat) }],
    tonneauDeCale: { id: idDeFixtureSousCatalogue('trapping', tonneau.id, undefined, cat) }, litresParTonneau: 145,
  },
  poursuite: {
    distanceUnitM: 1, voileSansProfil: 1, voilesSansVent: 1, escapeDistances: [{ id: 'large', label: 'Large', distance: 3, source }], guet: { echappement: 'large', surprise: 1, reperee: 2 }, roundsParManche: 1, ancre: { drCible: 1, difficulties: [{ difficulty: 'intermediaire' }], source }, lowMPenalty: [], source, maison: 'Configuration de test',
    drDeltas: [
      { min: null, max: -1, delta: -1, source },
      { min: 0, max: 1, delta: 0, source },
      { min: 2, max: null, delta: 1, source },
    ],
  },
  reparation: {
    portCostGoldPerWound: 1, charpentierMalus: 0, piecesEncParTranche: 1,
    piecesBlessuresParTranche: 1, entretienCrewTestDR: 0, constructeurLocal: 1, source, maison: 'Configuration de test',
    testHours: { dice: { n: 1, sides: 6 } },
    woundsPerTest: { dice: { n: 1, sides: 6 } },
    joursDePose: { dice: { n: 1, sides: 6 } },
    temporaire: { woundsPerRepair: { dice: { n: 1, sides: 6 } }, failDamage: { dice: { n: 1, sides: 6 } } },
  },
};

const clone = () => structuredClone(doc);
type Doc = ReturnType<typeof clone>;

describe('sea-navigation.json — chaque table couvre son domaine d’un seul tenant', () => {
  it('le schéma accepte les cinq tables complètes sous le catalogue de test', () => {
    expect(parserSousCatalogue(schema, doc, cat).error?.issues).toBeUndefined();
  });

  it('refuse au guet une Distance d’échappement absente de sa table', () => {
    const egare = clone();
    egare.poursuite.guet.echappement = 'absente';
    expect(parserSousCatalogue(schema, egare, cat).error?.issues).toEqual([expect.objectContaining({ path: ['poursuite', 'guet', 'echappement'] })]);
  });

  it.each([
    ['vitesseMax.table', (d: Doc) => d.vitesseMax.table],
    ['orientation.reperes', (d: Doc) => d.orientation.reperes],
    ['orientation.changementDeCap.entries', (d: Doc) => d.orientation.changementDeCap.entries],
    ['poursuite.drDeltas', (d: Doc) => d.poursuite.drDeltas],
    ['phares.voirLaLumiere', (d: Doc) => d.phares.voirLaLumiere],
  ])('refuse une rangée du milieu de %s sans plafond', (chemin, table) => {
    const trouee = clone();
    table(trouee)[1].max = null;
    expect(parserSousCatalogue(schema, trouee, cat).error?.issues).toEqual([
      expect.objectContaining({
        path: chemin.split('.'),
        message: expect.stringMatching(new RegExp(`${chemin.replace(/\./g, '\\.')} : .*la rangée n° 2 n'a pas de borne haute`)),
      }),
    ]);
  });

  it('refuse une table Ça va lâcher qui commence à M+4 (MDG 62 l.15)', () => {
    const decalee = clone();
    decalee.vitesseMax.table[0].min = 4;
    expect(parserSousCatalogue(schema, decalee, cat).error?.issues).toEqual([
      expect.objectContaining({
        path: ['vitesseMax', 'table'],
        message: expect.stringMatching(/vitesseMax\.table : .*la rangée n° 1 commence à 4 au lieu de 5/),
      }),
    ]);
  });

  it('« 5 milles ou moins » (MDG 64 l.39) : la première bande de Voir la lumière reste ouverte en bas', () => {
    const refermee = clone();
    refermee.phares.voirLaLumiere[0].min = 0;
    expect(parserSousCatalogue(schema, refermee, cat).error?.issues).toEqual([
      expect.objectContaining({
        path: ['phares', 'voirLaLumiere'],
        message: expect.stringMatching(/phares\.voirLaLumiere : .*la rangée n° 1 est la PREMIÈRE et porte un plancher \(0\)/),
      }),
    ]);
  });

  it('refuse un trou dans Voir la lumière, bornée à 15 milles (MDG 64 l.41)', () => {
    const trouee = clone();
    trouee.phares.voirLaLumiere[1].min = 7;
    expect(parserSousCatalogue(schema, trouee, cat).error?.issues).toEqual([
      expect.objectContaining({
        path: ['phares', 'voirLaLumiere'],
        message: expect.stringMatching(/phares\.voirLaLumiere : .*la rangée n° 2 commence à 7 au lieu de 6/),
      }),
    ]);
    const courte = clone();
    courte.phares.voirLaLumiere[2].max = 14;
    expect(parserSousCatalogue(schema, courte, cat).error?.issues).toEqual([
      expect.objectContaining({
        path: ['phares', 'voirLaLumiere'],
        message: expect.stringMatching(/phares\.voirLaLumiere : .*s'arrête à 14 au lieu de 15/),
      }),
    ]);
  });

  it('refuse un Changement de cap qui ne couvre pas son dé + 2 (MDG 64 l.16, l.22)', () => {
    const courte = clone();
    const cap = courte.orientation.changementDeCap.entries;
    cap[cap.length - 1].max = 11;
    expect(parserSousCatalogue(schema, courte, cat).error?.issues).toEqual([
      expect.objectContaining({
        path: ['orientation', 'changementDeCap', 'entries'],
        message: expect.stringMatching(/orientation\.changementDeCap\.entries : .*s'arrête à 11 au lieu de 12/),
      }),
    ]);
  });

  it('la couverture du Changement de cap suit le dé de sa table (MDG 64 l.22)', () => {
    const autre = clone();
    autre.orientation.changementDeCap.die = { n: 1, sides: 8 };
    expect(parserSousCatalogue(schema, autre, cat).error?.issues).toEqual([
      expect.objectContaining({
        path: ['orientation', 'changementDeCap', 'entries'],
        message: expect.stringMatching(/orientation\.changementDeCap\.entries : .*s'arrête à 12 au lieu de 10/),
      }),
    ]);
  });
});
