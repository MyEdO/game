import { describe, expect, it } from 'vitest';
import {
  autonomie, carburantBrule, consommationDAltitude, deuxSensPossibles, effetDuVentEnVol, encBrule, forceApresLaBascule, issueDuVolRate, kmDeLaTranche,
  lignesDeDRDuPilote, minutesDeVol, prochaineRevueDuVent, tempeteEnVue, type EffetDuVentEnVol,
} from './airNavigation';
import { cargoOverload, overloadMaxEnc, overloadNominalMaxEnc } from './seaVoyage';
import { propulsionsDuNavire } from './shipBuild';
import { critiqueLu } from './shipCritical.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDeTest, NAVIGATION_DE_TEST, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema } from '../data/schemas/defs/voyage/air-navigation';
import { schema as schemaDesVehicules } from '../data/schemas/defs/voyage/vehicles';
import type { Id } from '../data/schemas/grammaire/ref';
import { MINUTES_PER_DAY } from './clock';

const source = { book: 'livre-aerien-de-test', page: 1 };
const de = { n: 1, sides: 10 };
const fleuve = { dice: de };

/** Le tableau des vents. EER 014 l.17-23 */
const EFFETS: Record<string, Record<'arriere' | 'cote' | 'contraire', EffetDuVentEnVol>> = {
  calme: { arriere: {}, cote: {}, contraire: {} },
  leger: { arriere: { pourcentage: 5 }, cote: {}, contraire: { pourcentage: -5 } },
  modere: { arriere: { pourcentage: 10 }, cote: { pourcentage: 5, louvoyage: true }, contraire: { pourcentage: -10 } },
  fort: { arriere: { pourcentage: 20 }, cote: { pourcentage: 10, louvoyage: true }, contraire: { pourcentage: -20 } },
  'tres-fort': { arriere: { pourcentage: 25 }, cote: { tempete: 'ecart' }, contraire: { tempete: 'retour' } },
};
const palier = (i: number) => ({ id: `p${i}`, pctDepuis: 100 + 10 * i, label: `Palier ${i}`, mMod: 0, drDeManoeuvre: -i });
const AIR = {
  id: 'air-navigation' as const, type: 'air-navigation' as const, label: 'Navigation aérienne de test', source,
  effects: EFFETS,
  louvoyage: { difficulty: 'accessible' as const, source }, decollageEtAtterrissage: { difficulty: 'accessible' as const, source },
  tenirLAir: { difficulty: 'complexe' as const, source }, guet: { difficulty: 'intermediaire' as const, source },
  altitudeDeCroisiere: 100, hauteAltitude: { audelaDe: 200, tranche: 100, encParHeure: 3, source }, tempete: { altitudePerdue: { dice: { n: 2, sides: 10 } }, facteurDeCarburant: 2, source, maison: 'test' }, brecheHorsBataille: { rounds: 10, source, maison: 'test' },
  carburantAuCombat: { encParRound: 2, source, maison: 'Valeur du témoin' },
  canonAVapeur: { tirs: 3, source, maison: 'Valeur du témoin' },
  pointeDeVitesse: { drDEchec: 4, source, maison: 'Pointe du témoin' },
  ecrasement: { altitudeAuPlus: 30, difficulty: 'accessible' as const, chute: 9, branches: { dice: { n: 1, sides: 6 } }, sousLEpave: { dice: { n: 1, sides: 4 } }, source, maison: 'Écrasement du témoin' },
  surcharge: { pctPlafond: 150, seuilInclus: true, paliers: [1, 2, 3, 4, 5].map(palier), source },
  rate: { heuresParDR: 1, heuresAuMoins: 1, degatsDeCoque: { dice: de }, source, maison: 'Raté du témoin' },
  heuresParPilote: { heures: 12, maison: 'Quart du témoin' },
  pilotage: { drAuMoins: 0, maison: 'Pilotage du témoin' },
  remorquage: { kmh: 2, heuresParJour: 6, maison: 'Halage du témoin' },
};

const ZEPPELIN = 'zeppelin-de-fixture';
const PLANEUR = 'planeur-de-fixture';
const TOURBE = 'tourbe-de-fixture' as Id<'cargo'>;
const CIEL = 'ciel-de-fixture' as Id<'voieDeDeplacement'>;
const VOILE_D_AERONEF = { id: 'voile', spec: 'aeronef' };
const CHAUFFERIE = 'chaufferie-de-fixture' as Id<'propulsion'>;
const MEMBRANES = 'membranes-de-fixture' as Id<'propulsion'>;
const FORGE = { id: 'metier', spec: 'forge-de-fixture' };

const aeronef = (id: string) => ({
  id, type: 'vehicles' as const, label: id, source, voies: [{ voie: { id: CIEL } }], plafond: 800,
  hull: { char: { endurance: 30, B: 20 }, bodyShape: 'vehicule' as const },
});
const propulsion = (id: string) => ({
  id, type: 'propulsions' as const, label: id, source, skill: VOILE_D_AERONEF, vent: 'voiles' as const, localisations: [],
});

const cat = catalogueDeTest({
  'books.json': [{ id: source.book, type: 'books', label: 'Livre aérien de test', abbr: 'TEST', langue: 'VF', folder: null }],
  'calendarPhases.json': [
    { id: 'aube', type: 'calendarPhases', label: 'Aube', seuil: 320, icon: 'temps/aube' },
    { id: 'crepuscule', type: 'calendarPhases', label: 'Crépuscule', seuil: 1100, icon: 'temps/crepuscule' },
  ],
  'skills.json': [
    { id: 'voile', type: 'skills', label: 'Voile', characteristic: 'agilite', acces: 'avancee', source, specs: [{ id: 'aeronef', label: 'Aéronef', isolee: true }] },
    { id: 'metier', type: 'skills', label: 'Métier', characteristic: 'dexterite', acces: 'avancee', source, specs: [{ id: FORGE.spec, label: 'Forge' }] },
  ],
  'cargoes.json': [{ id: TOURBE, type: 'cargoes', label: 'Tourbe', voie: 'terre', price: { printemps: 1, ete: 1, automne: 1, hiver: 1 }, source }],
  'propulsions.json': [...NAVIGATION_DE_TEST['propulsions.json'], propulsion(CHAUFFERIE), propulsion(MEMBRANES)],
  'voies-de-deplacement.json': [
    ...NAVIGATION_DE_TEST['voies-de-deplacement.json'],
    { id: CIEL, type: 'voies-de-deplacement', label: 'Ciel', source, procedure: 'air', metresParPoint: 1, decor: { relief: [], avant: [] } },
  ],
  'vehicles.json': [
    {
      ...aeronef(ZEPPELIN), manoeuvre: 0, ship: { crew: 1, longueurM: 10, capacity: 100, traits: [], savoirDuPilote: { skill: FORGE, dr: -2 } },
      propulsions: [
        { propulsion: { id: CHAUFFERIE }, m: 5, crew: 1, carburant: { heures: 4, cargo: { cargo: { id: TOURBE }, enc: 3 } } },
        { propulsion: { id: MEMBRANES }, m: 1, crew: 1 },
      ],
    },
    {
      ...aeronef(PLANEUR), manoeuvre: 0, ship: { crew: 1, longueurM: 5, capacity: 20, traits: [] },
      propulsions: [{ propulsion: { id: CHAUFFERIE }, m: 9, crew: 1, carburant: { heures: 3 } }],
    },
  ],
  'air-navigation.json': AIR,
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'river-navigation.json': {
    type: 'river-navigation', id: 'fleuve-de-test', label: 'Navigation de test', source,
    windForces: { die: de, entries: Object.keys(EFFETS).map((id, i) => ({
      id, label: id, min: 2 * i + 1, max: 2 * i + 2, effet: { arriere: {}, cote: {}, contraire: {} }, source,
    })) },
    windDirections: { die: de, entries: [
      { id: 'arriere', label: 'Arrière', min: 1, max: 3, source },
      { id: 'cote', label: 'Côté', min: 4, max: 7, source },
      { id: 'contraire', label: 'Contraire', min: 8, max: 10, source },
    ] },
    windTickDie: { n: 1, sides: 10 }, windTickThreshold: 1, windTicksPerDay: 4,
    driftPctOfSpeed: 25, driftNavPenalty: -10, navBaseDifficulty: 'intermediaire', tackDifficulty: 'accessible',
    savoirVoiesFluvialesDR: 1, nautonier: { petitBateau: { longueurAuPlus: 15, sous: 72 }, grandBateau: { sous: 720 }, imposteur: { chance: 0, table: { id: 'audience' }, value: 1 }, source, maison: 'Prix du témoin' }, barreurSansVoile: { difficulty: 'intermediaire', echecPct: -20, echecSpectaculaire: { maxDR: -6, pct: -50 }, source }, surcharge: { pctPlafond: 150, seuilInclus: true, paliers: [], source }, capsize: { removeSailDifficulty: 'accessible', rightDifficulty: 'accessible', rightCumulativePenalty: -5, failCritLocation: { id: 'greement' }, source },
    horsDeControle: { navPenalty: -20, source }, echouage: { hullDamage: 12, source },
    permanentRepairCarpenterPenalty: 0, permanentRepairGoldPerDamage: 1, permanentRepairWounds: fleuve, permanentRepairHours: fleuve,
    temporaryRepair: { woundsPerRepair: fleuve, enduranceDifficulty: 'accessible', failDamage: fleuve, source, maison: 'Durée du témoin' },
  },
});

it('un véhicule d’une voie des airs sans altitude maximum est refusé au parse (EER 014 l.45)', () => {
  const planeur = { ...aeronef(PLANEUR), manoeuvre: 0, enc: 35, ship: { crew: 1, longueurM: 5, capacity: 20, traits: [] }, propulsions: [{ propulsion: { id: MEMBRANES }, m: 9, crew: 1 }] };
  const refus = (fiche: object) => (parserSousCatalogue(schemaDesVehicules, [fiche], cat).error?.issues ?? []).map((i) => i.path);
  expect([refus(planeur), refus({ ...planeur, plafond: undefined })]).toEqual([[], [[0, 'plafond']]]);
});

describe('le tableau des vents en vol (EER 014 l.17-23)', () => {
  const cellules = Object.entries(EFFETS).flatMap(([force, rangee]) => Object.entries(rangee).map(([dir, effet]) => ({ force, dir: dir as 'arriere' | 'cote' | 'contraire', effet })));

  it.each(cellules)('$force, $dir', ({ force, dir, effet }) => {
    expect(effetDuVentEnVol(force, dir, cat)).toEqual(effet);
  });

  it('une force que le fleuve ignore, ou une force du fleuve sans effet, est refusée au parse', () => {
    const { calme, ...reste } = EFFETS;
    const refus = (effets: typeof EFFETS) => (parserSousCatalogue(schema, { ...AIR, effects: effets }, cat).error?.issues ?? []).map((i) => i.path);
    expect(refus(EFFETS)).toEqual([]);
    expect(refus({ ...reste, ouragan: calme })).toEqual([['effects', 'ouragan'], ['effects', 'calme']]);
  });

  it('les revues tombent à l’aube, à midi, au crépuscule et à minuit, heures du catalogue', () => {
    const jour = 2 * MINUTES_PER_DAY;
    const suite = [0, 0, 0, 0, 0].reduce<number[]>((heures) => [...heures, prochaineRevueDuVent(heures[heures.length - 1], cat)], [jour + 1]);
    expect(suite.slice(1).map((m) => m - jour)).toEqual([320, 720, 1100, 1440, 1440 + 320]);
  });

  it('le vent change d’un cran, dans son sens ; les extrêmes n’en ont qu’un', () => {
    const apres = (force: string, forcit: boolean) => forceApresLaBascule(force, forcit, cat);
    expect([apres('modere', true), apres('modere', false), apres('calme', false), apres('tres-fort', true)]).toEqual(['fort', 'leger', 'leger', 'fort']);
    expect(Object.keys(EFFETS).filter((force) => deuxSensPossibles(force, cat))).toEqual(['leger', 'modere', 'fort']);
  });

  it('la tempête est en vue quand un cran de plus la lève', () => {
    expect([tempeteEnVue('fort', 'cote', cat), tempeteEnVue('fort', 'arriere', cat), tempeteEnVue('modere', 'cote', cat), tempeteEnVue('tres-fort', 'cote', cat)])
      .toEqual([true, false, false, false]);
  });

  it('les km d’une tranche portent le pourcentage du vent, jamais sous 0', () => {
    expect([kmDeLaTranche(6, 5), kmDeLaTranche(6, 5, 20), kmDeLaTranche(6, 5, -20), kmDeLaTranche(6, 5, -150)]).toEqual([30, 36, 24, 0]);
  });
});

describe('le carburant (EER 014 l.43 ; DPG 29 l.52, l.66)', () => {
  const CHARBON = { heures: 6, cargo: { cargo: { id: TOURBE }, enc: 10 } };

  it('une journée de vapeur brûle 40 Enc, d’un trait ou en tranches', () => {
    expect(carburantBrule(CHARBON, 0, MINUTES_PER_DAY)).toBe(40);
    for (const tranches of [[420, 360, 360, 300], [1, 419, 60, 960], Array<number>(24).fill(60)]) {
      let deja = 0;
      const brules = tranches.map((minutes) => { const enc = carburantBrule(CHARBON, deja, minutes); deja += minutes; return enc; });
      expect([deja, brules.reduce((a, b) => a + b, 0)]).toEqual([MINUTES_PER_DAY, 40]);
    }
  });

  it('l’autonomie est la plus longue marche que la soute paie', () => {
    for (const [deja, soute] of [[0, 90], [0, 7], [100, 7], [359, 0]] as const) {
      const minutes = autonomie(CHARBON, deja, soute);
      expect(carburantBrule(CHARBON, deja, minutes)).toBeLessThanOrEqual(soute);
      expect(carburantBrule(CHARBON, deja, minutes + 1)).toBeGreaterThan(soute);
    }
    expect(autonomie(CHARBON, 0, 90)).toBe(54 * 60);
  });

  it('un réservoir tient ses heures sans rien prendre en cale ; sans carburant, aucune borne', () => {
    expect([autonomie({ heures: 8 }, 0, 0), autonomie({ heures: 8 }, 300, 0), autonomie({ heures: 8 }, 600, 0), carburantBrule({ heures: 8 }, 0, 480)]).toEqual([480, 180, 0, 0]);
    expect([autonomie(undefined, 600, 0), carburantBrule(undefined, 0, 600)]).toEqual([Infinity, 0]);
  });
});

describe('le charbon de l’altitude (EER 014 l.45)', () => {
  const cat = catalogueDuProcessus();
  const CHARBON = { heures: 6, cargo: { cargo: { id: 'charbon' as const }, enc: 10 } };
  const uneHeure = (pieds: number) => { const feu = consommationDAltitude(CHARBON, pieds, 0, cat); return feu ? encBrule([feu], 60) : 0; };

  it('2 Enc par heure et par tranche de 500 pieds au-dessus de 500, toute tranche entamée comptée', () => {
    expect([100, 500, 501, 600, 1000, 1001, 2000].map(uneHeure)).toEqual([0, 0, 2, 2, 2, 4, 6]);
  });

  it('rien pour qui ne brûle aucune cargaison', () => {
    expect([consommationDAltitude({ heures: 8 }, 1000, 0, cat), consommationDAltitude(undefined, 1000, 0, cat)]).toEqual([undefined, undefined]);
  });

  it('la marche et l’altitude vident la même soute, jusqu’à la dernière minute payée', () => {
    const feux = [{ carburant: CHARBON, deja: 0, facteur: 1 }, consommationDAltitude(CHARBON, 1000, 0, cat)!];
    const soute = [{ uid: 's', cargoId: 'charbon', enc: 20, basePriceGold: 1 }];
    const minutes = minutesDeVol(feux, soute);
    expect(encBrule(feux, minutes)).toBeLessThanOrEqual(20);
    expect(encBrule(feux, minutes + 1)).toBeGreaterThan(20);
    expect(minutesDeVol(feux, soute)).toBeLessThan(minutesDeVol([feux[0]], soute));
  });
});

describe('la surcharge d’un aéronef (EER 014 l.37)', () => {
  const dr = (enc: number) => cargoOverload(enc, 120, 'air', cat).drDeManoeuvre;

  it('−1 DR par tranche pleine de 10 % d’excédent, sans perte de Mouvement', () => {
    expect([120, 131, 132, 143, 144, 156, 168, 180].map(dr)).toEqual([0, 0, -1, -1, -2, -3, -4, -5]);
    expect(cargoOverload(180, 120, 'air', cat)).toMatchObject({ mMod: 0, canSail: true });
    expect(cargoOverload(181, 120, 'air', cat).canSail).toBe(false);
  });

  it('la charge sans surcharge est la dernière sans palier', () => {
    const nominal = overloadNominalMaxEnc(120, 'air', cat);
    expect([nominal, dr(nominal), dr(nominal + 1), overloadMaxEnc(120, 'air', cat)]).toEqual([131, 0, -1, 180]);
  });
});

describe('le pilote', () => {
  const pilote = (...skills: { id: string; spec: string }[]) => combattantDeTest({ skills: skills.map((s) => ({ ...s, characteristic: 'agilite' as const, advances: 10 })) });
  const drs = (c: ReturnType<typeof pilote>, vehicule: string, enc = 0) => lignesDeDRDuPilote(c, { creatureId: vehicule, conditions: [] }, 'voile', cargoOverload(enc, 100, 'air', cat), cat).map((l) => l.dr);

  it('perd le DR du Savoir que sa fiche de véhicule exige, et celui de la surcharge', () => {
    expect([drs(pilote(VOILE_D_AERONEF), ZEPPELIN), drs(pilote(VOILE_D_AERONEF, FORGE), ZEPPELIN), drs(pilote(VOILE_D_AERONEF), PLANEUR)]).toEqual([[-2], [], []]);
    expect([drs(pilote(VOILE_D_AERONEF), ZEPPELIN, 125), drs(pilote(VOILE_D_AERONEF, FORGE), ZEPPELIN, 125)]).toEqual([[-2, -2], [-2]]);
  });

  it('perd le DR de chaque Critique du moteur à son Test de Voile, une ligne chacun à sa fiche, et de lui seul (EER 014 l.99)', () => {
    const livre = catalogueDuProcessus();
    const moteur = critiqueLu('dirigeable', 'moteur', null).critique.rangee.id;
    const lignes = (critEntriesSuffered: string[], competence: string) =>
      lignesDeDRDuPilote(pilote(VOILE_D_AERONEF, { id: 'savoir', spec: 'ingenierie' }), { creatureId: 'dirigeable-moyen', conditions: [], critEntriesSuffered }, competence, cargoOverload(0, 120, 'air', livre), livre).map((l) => [l.dr, l.ref?.id]);
    expect([lignes([], 'voile'), lignes([moteur], 'voile'), lignes([moteur, moteur], 'voile'), lignes([moteur], 'ramer')]).toEqual([[], [[-1, moteur]], [[-1, moteur], [-1, moteur]], []]);
  });

  it('raté, il perd une heure par DR d’échec, une au moins, et la coque souffre à l’Échec stupéfiant (DPG 29 l.21)', () => {
    expect([issueDuVolRate({ sl: 0, roll: null }, cat), issueDuVolRate({ sl: -3, roll: 87 }, cat), issueDuVolRate({ sl: -6, roll: 97 }, cat)])
      .toEqual([{ heures: 1 }, { heures: 3 }, { heures: 6, degatsDeCoque: de }]);
  });
});

describe('un aéronef aux propulsions et au carburant inédits', () => {
  it('rend le carburant de chaque propulsion, et brûle le sien par les mêmes règles', () => {
    const [chaufferie, membranes] = propulsionsDuNavire(ZEPPELIN, undefined, CIEL, cat);
    expect([chaufferie.competence, chaufferie.m, membranes.m, membranes.carburant]).toEqual([VOILE_D_AERONEF, 5, 1, undefined]);
    expect([carburantBrule(chaufferie.carburant, 0, 480), autonomie(chaufferie.carburant, 0, 6), autonomie(membranes.carburant, 0, 0)]).toEqual([6, 480, Infinity]);
    const [reservoir] = propulsionsDuNavire(PLANEUR, undefined, CIEL, cat);
    expect(autonomie(reservoir.carburant, 60, 0)).toBe(120);
  });
});
