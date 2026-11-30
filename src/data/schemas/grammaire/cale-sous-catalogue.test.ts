import { describe, it, expect } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../catalogue/references';
import { effectSchema } from '../defs-scenes/effets';
import { gameOpSchema } from './mecanique';

const BISCUITS = 'ration-biscuits-de-mer';
const CONSERVES = 'ration-nourriture-preservee';
const TONNEAU = 'tonneau-d-eau-douce';
const NAVIRE = 'navire-du-temoin';
const source = { book: 'mer-des-griffes', page: 1 } as const;
const tirage = { dice: { n: 1, sides: 1 } };

const navigation = {
  id: 'sea-navigation',
  type: 'sea-navigation',
  label: 'Navigation du témoin',
  maison: 'Témoin du catalogue',
  workPeriodHours: { voile: 1, avirons: 1, source },
  epuisement: { difficulty: 'accessible', forcedDifficulty: 'difficile', source },
  forcerLeRythme: [],
  vitesseMax: { safeBonus: 0, source, table: [{ min: 1, max: null, difficulty: 'difficile', per: 'heure', damage: 1, source }] },
  salissures: { weeklyTest: false, levels: [], source },
  orientation: {
    testsPerDay: 1, source, reperes: [{ min: null, max: null, outcome: 'exact', desc: 'Témoin', source }],
    bonusDeDeriveMajeure: 0, coteDeLaDerive: { tribordMax: 1 },
    changementDeCap: { die: { n: 1, sides: 1 }, entries: [{ min: 1, max: 1, outcome: 'aucun', desc: 'Témoin', source }] },
  },
  phares: {
    voirLaLumiere: [{ min: null, max: 15, difficulty: 'accessible', source }],
    perilSpotBonus: 0, source, clocher: { orientationDR: 0, distanceDiviseur: 1, source },
  },
  longsVoyages: {
    millesParJourParM: 1, sansVoguerDeNuitDiviseur: 1, progressionPctParDR: 1, source,
    vivresDeCale: [{ id: BISCUITS }], tonneauDeCale: { id: TONNEAU }, maison: 'Témoin du catalogue',
  },
  poursuite: {
    distanceUnitM: 1, source, escapeDistances: [], drDeltas: [{ min: null, max: null, delta: 0, source }],
    lowMPenalty: [], voileSansProfil: 1, maison: 'Témoin du catalogue',
  },
  reparation: {
    portCostGoldPerWound: 1, testHours: tirage, woundsPerTest: tirage, lissageRepairSurcoutPct: 0, charpentierMalus: 0,
    piecesEncParTranche: 1, piecesBlessuresParTranche: 1, source,
    temporaire: { woundsPerRepair: tirage, failDamage: tirage }, entretienCrewTestDR: 0, constructeurLocal: 1,
    joursDePose: tirage, maison: 'Témoin du catalogue',
  },
} satisfies NonNullable<LivreDeTest['sea-navigation.json']>;

function catalogueAvecCale(vivre?: typeof BISCUITS | typeof CONSERVES) {
  return catalogueDeTest({
    'trappings.json': [BISCUITS, CONSERVES, TONNEAU].map((id) => ({
      id, type: 'trappings', label: id, categorie: 'trapping', subType: null,
      availability: null, qualities: [], price: null, source,
    })),
    'vehicles.json': [{
      id: NAVIRE, type: 'vehicles', label: 'Navire du témoin', source,
      ship: { crew: 1, manoeuvre: 1, lengthM: 4, capacity: 2, traits: [], oars: { m: 1, crew: 1 } },
    }],
    ...(vivre ? {
      'sea-navigation.json': { ...navigation, longsVoyages: { ...navigation.longsVoyages, vivresDeCale: [{ id: vivre }] } },
    } : {}),
  });
}

const navire = { type: 'setVessel', navire: { id: NAVIRE } } as const;
const ajustement = { type: 'adjustVessel' } as const;
const vivre = { id: BISCUITS };
const prefixeProvisions = 'GameOp « provisions » : ';

describe('vivres de cale jugés sous catalogue', () => {
  it.each([
    ['jours', gameOpSchema, { op: 'provisions', jours: 2, vivre }, prefixeProvisions],
    ['rations', gameOpSchema, { op: 'provisions', rations: 3, vivre }, prefixeProvisions],
    ['setVessel', effectSchema, { ...navire, vivre, provisions: 0 }, ''],
    ['adjustVessel', effectSchema, { ...ajustement, vivre, provisions: 0 }, ''],
  ] as const)('%s accepte le même vivre sous A et le refuse sous B au champ vivre', (_site, schema, valeur, prefixe) => {
    const catA = catalogueAvecCale(BISCUITS);
    const catB = catalogueAvecCale(CONSERVES);
    expect(parserSousCatalogue(schema, valeur, catA).success).toBe(true);

    const refus = parserSousCatalogue(schema, valeur, catB);
    expect(refus.success ? [] : refus.error.issues).toMatchObject([{
      code: 'custom',
      path: ['vivre'],
      message: `${prefixe}« ${BISCUITS} » n'est pas un vivre de la cale (sea-navigation.json, longsVoyages.vivresDeCale : ${CONSERVES}).`,
    }]);

    const sansCale = parserSousCatalogue(schema, valeur, catalogueAvecCale());
    expect(sansCale.success ? [] : sansCale.error.issues).toMatchObject([{
      code: 'custom',
      path: ['vivre'],
      message: `${prefixe}« ${BISCUITS} » n'est pas un vivre de la cale (sea-navigation.json, longsVoyages.vivresDeCale : ).`,
    }]);
  });

  it.each([navire, ajustement])('$type nomme le champ manquant dans la paire vivre et provisions', (effet) => {
    const cat = catalogueAvecCale(BISCUITS);
    const sansProvisions = parserSousCatalogue(effectSchema, { ...effet, vivre }, cat);
    expect(sansProvisions.success ? [] : sansProvisions.error.issues).toMatchObject([{
      code: 'custom',
      path: ['provisions'],
      message: `« provisions » manque : le vivre « ${BISCUITS} » reçoit un nombre de rations (jours-homme).`,
    }]);

    const sansVivre = parserSousCatalogue(effectSchema, { ...effet, provisions: 0 }, cat);
    expect(sansVivre.success ? [] : sansVivre.error.issues).toMatchObject([{
      code: 'custom',
      path: ['vivre'],
      message: '« vivre » manque : les 0 rations visent un vivre de la cale.',
    }]);
  });

  it.each([{ gateesPct: 50 }, { eauTonneaux: 2 }])('provisions %j se parse sans vivre et refuse un vivre ajouté', (branche) => {
    const cat = catalogueAvecCale();
    expect(parserSousCatalogue(gameOpSchema, { op: 'provisions', ...branche }, cat).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'provisions', ...branche, vivre }, cat).success).toBe(false);
  });

  it('conserve les diagnostics de l’union pour les branches concurrentes et le vivre manquant', () => {
    const cat = catalogueAvecCale(BISCUITS);
    const concurrence = parserSousCatalogue(gameOpSchema, { op: 'provisions', jours: 2, rations: 3, vivre }, cat);
    expect(concurrence.success ? [] : concurrence.error.issues.map(({ message }) => message)).toContain(
      `${prefixeProvisions}Provisions EXCLUSIVES : « jours » (vivres gagnés), « gateesPct » (part gâtée), « rations » (rations d’un vivre) OU « eauTonneaux » (tonneaux d’eau) — exactement un des quatre.`,
    );

    for (const branche of [{ jours: 2 }, { rations: 3 }]) {
      const incomplet = parserSousCatalogue(gameOpSchema, { op: 'provisions', ...branche }, cat);
      expect(incomplet.success ? [] : incomplet.error.issues.map(({ message }) => message)).toContain(
        `${prefixeProvisions}Provisions : « jours » et « rations » nomment leur « vivre » (un vivre de la cale, sea-navigation.json longsVoyages.vivresDeCale).`,
      );
    }
  });
});
