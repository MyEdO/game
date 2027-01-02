import type { LivreDeTest } from './catalogueDeTest.testkit';

const tirage = { dice: { n: 1, sides: 1 } };

export function navigationDeTest(source: { book: string; page: number }): NonNullable<LivreDeTest['sea-navigation.json']> {
  return {
    id: 'sea-navigation',
    type: 'sea-navigation',
    label: 'Navigation du témoin',
    maison: 'Témoin du catalogue',
    epuisement: { difficulty: 'accessible', forcedDifficulty: 'difficile', source },
    vitesseMax: { safeBonus: 0, source, table: [{ min: 1, max: null, difficulty: 'difficile', per: 'heure', damage: 1, source }] },
    salissures: { weeklyTest: false, niveaux: [], source },
    orientation: {
      testsPerDay: 1, source, reperes: [{ min: null, max: null, tenueDuCap: 'exact', desc: 'Témoin', source }],
      bonusDeDeriveMajeure: 0, coteDeLaDerive: { tribordMax: 1 },
      changementDeCap: { die: { n: 1, sides: 1 }, entries: [{ min: 1, max: 1, issue: 'aucun', desc: 'Témoin', source }] },
    },
    zones: [],
    phares: {
      voirLaLumiere: [{ min: null, max: 15, difficulty: 'accessible', source }],
      perilSpotBonus: 0, source, clocher: { orientationDR: 0, distanceDiviseur: 1, source },
    },
    longsVoyages: {
      millesParJourParM: 1, sansVoguerDeNuitDiviseur: 1, bordeesDeNuit: 1, progressionPctParDR: 1, source,
      vivresDeCale: [{ id: 'ration-biscuits-de-mer' }], tonneauDeCale: { id: 'tonneau-d-eau-douce' }, litresParTonneau: 145, maison: 'Témoin du catalogue',
    },
    poursuite: {
      distanceUnitM: 1, source, escapeDistances: [{ id: 'large', label: 'Large', distance: 3, source }], guet: { echappement: 'large', surprise: 1, reperee: 2 }, roundsParManche: 1, ancre: { drCible: 1, difficulties: [{ difficulty: 'intermediaire' }], source }, drDeltas: [{ min: null, max: null, delta: 0, source }],
      lowMPenalty: [], voileSansProfil: 1, voilesSansVent: 1, maison: 'Témoin du catalogue',
    },
    reparation: {
      portCostGoldPerWound: 1, testHours: tirage, woundsPerTest: tirage, charpentierMalus: 0,
      piecesEncParTranche: 1, piecesBlessuresParTranche: 1, source,
      temporaire: { woundsPerRepair: tirage, failDamage: tirage }, entretienCrewTestDR: 0, constructeurLocal: 1,
      joursDePose: tirage, maison: 'Témoin du catalogue',
    },
    vent: {
      windTickDie: { n: 1, sides: 10 }, windTickThreshold: 1, windTicksPerDay: 1,
      roseDesVents: { die: { n: 1, sides: 1 }, entries: [{ min: 1, max: 1, direction: 'dominant', source }] },
      effetDuVentGreementDelta: { arriere: 0, lateral: 0, face: 0 },
      affaler: { difficulty: 'intermediaire', failCritLocation: { id: 'greement' }, driftPctOfSpeed: 0 },
      encalmine: { currentM: 1, towEmbarcation: { id: 'embarcation-de-bord' }, towPropulsion: { id: 'avirons' }, towM: 1, towManDR: 0 },
    },
  };
}
