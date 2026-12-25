import { describe, it, expect } from 'vitest';
import {
  buildShip,
  shipSizeOfLength,
  propulsionsDuNavire,
  steamBreakdownFor,
  steamBreakdownTriggered,
  prixDeLaReparation,
  pannesDeVapeur,
} from './shipBuild';
import { catalogueDeTest, livreDe, NAVIGATION_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { navalMoveMod, navalTraitsDe } from './navalTraits';

it('gabarit, traits, chantier et dé de panne se lisent sous le catalogue passé', () => {
  const source = { book: 'livre-de-construction-du-temoin', page: 1 };
  const composer = (variante: boolean) => catalogueDeTest({
    ...NAVIGATION_DE_TEST,
    'vehicles.json': [{
      id: 'coque-du-temoin', type: 'vehicles', label: 'Coque du témoin', source, voies: [{ voie: { id: 'maritime' } }],
      ship: { crew: 1, manoeuvre: 0, lengthM: 6, capacity: 1, traits: [{ id: 'lissage' }] }, propulsions: [{ propulsion: { id: 'avirons' }, m: variante ? 3 : 2, crew: 1 }],
    }],
    'naval-traits.json': [{
      id: 'lissage', type: 'naval-traits', label: 'Lissage du témoin', kind: 'amelioration', desc: '', source,
      passive: [{ op: 'moveMod', mod: variante ? 2 : 1 }],
    }],
    'ship-construction.json': {
      id: 'chantier-du-temoin', type: 'ship-construction', label: 'Chantier du témoin',
      standard: [{ id: 'minuscule', size: 'minuscule', costGold: variante ? 20 : 10, crew: 1,
        propulsions: [{ propulsion: { id: 'avirons' }, m: 2, crew: 1 }], lengthM: { min: 1, max: null }, e: 10, b: 5, capacity: 1, source }],
      propulsion: { secondaryMalus: 2, secondaryMinM: 3, source }, manoeuvrability: [],
      speedTraits: [{ id: 'moyen', label: 'Moyen', mMod: 0, capacityPct: 0, manDR: 0, costPct: 0, source }],
      constructionTraits: [],
    },
    'steam-breakdown.json': {
      id: 'pannes-du-temoin', type: 'steam-breakdown', label: 'Pannes du témoin', source, die: { n: 1, sides: variante ? 2 : 1 }, roundsDeRedemarrageMax: 1,
      entries: [
        { min: 1, max: 1, id: 'panne-a', label: 'Panne A', desc: 'Panne A', mMod: -1, source },
        { min: 2, max: 2, id: 'panne-b', label: 'Panne B', desc: 'Panne B', mMod: -3, source },
      ],
    },
  });
  const a = composer(false);
  const b = composer(true);
  expect([a, b, a].map((cat) => ({
    m: propulsionsDuNavire('coque-du-temoin', undefined, 'maritime', cat)[0].m,
    lissage: navalMoveMod(navalTraitsDe('coque-du-temoin', undefined, cat), cat),
    prix: buildShip({ size: 'minuscule', primary: 'avirons' }, cat).costGold,
    panne: pannesDeVapeur(cat).die.sides,
  }))).toEqual([
    { m: 2, lissage: 1, prix: 10, panne: 1 }, { m: 3, lissage: 2, prix: 20, panne: 2 }, { m: 2, lissage: 1, prix: 10, panne: 1 },
  ]);
});

/** L'id et le Mouvement de chaque propulsion d'un navire construit, la principale en tête. */
const mouvements = (s: ReturnType<typeof buildShip>) => s.propulsions.map((p) => [p.propulsion.id, p.m]);

describe('buildShip — CONSTRUIRE UN NAVIRE en 4 étapes (MDG 12 l.108-164)', () => {
  it('étape 1 : les Caractéristiques de bateau standard (Moyenne : 500 CO, 6(8)/5(20), E 40, B 90, 400)', () => {
    const s = buildShip({ size: 'moyenne', primary: 'voile', secondary: true });
    expect(s.crew).toBe(20);
    expect(s.propulsions[0]).toEqual({ propulsion: { id: 'voile' }, m: 6, crew: 8 });
    expect(s.e).toBe(40);
    expect(s.b).toBe(90);
    expect(s.capacity).toBe(400);
  });

  it('étape 2 : la propulsion secondaire perd 2 M (min 3) ; non gardée → absente ; Énorme n’a pas d’avirons', () => {
    const s = buildShip({ size: 'moyenne', primary: 'voile', secondary: true });
    expect(mouvements(s)).toEqual([['voile', 6], ['avirons', 3]]); // 5 − 2 = 3
    const noOars = buildShip({ size: 'moyenne', primary: 'voile' });
    expect(mouvements(noOars)).toEqual([['voile', 6]]);
    const rower = buildShip({ size: 'petite', primary: 'avirons', secondary: true });
    expect(mouvements(rower)).toEqual([['avirons', 5], ['voile', 3]]); // 5 − 2
    expect(mouvements(buildShip({ size: 'enorme', primary: 'voile', secondary: true })).map(([id]) => id)).toEqual(['voile']);
  });

  it('étape 3 : la Manœuvre ajuste le coût (−2 DR → −40 % ; +1 DR → +20 %)', () => {
    expect(buildShip({ size: 'moyenne', primary: 'voile', manDR: -2 }).costGold).toBe(300);
    expect(buildShip({ size: 'moyenne', primary: 'voile', manDR: 1 }).costGold).toBe(600);
  });

  it('étape 4 : Rapide = +1 M, −25 % Contenance ; Foudroyant = +3 M, −75 %, +10 % coût ; Escargot = −3 M, ×2 Contenance, −2 DR Man', () => {
    const fast = buildShip({ size: 'moyenne', primary: 'voile', speedTraitId: 'rapide' });
    expect(fast.propulsions[0].m).toBe(7);
    expect(fast.capacity).toBe(300);
    const bolt = buildShip({ size: 'moyenne', primary: 'voile', speedTraitId: 'foudroyant' });
    expect(bolt.propulsions[0].m).toBe(9);
    expect(bolt.capacity).toBe(100);
    expect(bolt.costGold).toBe(550);
    const snail = buildShip({ size: 'moyenne', primary: 'voile', speedTraitId: 'escargot' });
    expect(snail.propulsions[0].m).toBe(3);
    expect(snail.capacity).toBe(800);
    expect(snail.manDR).toBe(-2);
  });

  it('Traits de construction (l.167-193) : Renforcé +10 E, −10 % Contenance, +10 % coût / niveau ; Solide +30 % B ; Peu maniable −10 %', () => {
    const war = buildShip({ size: 'moyenne', primary: 'voile', traits: [{ id: 'renforce', level: 2 }, { id: 'solide', level: 1 }] });
    expect(war.e).toBe(60); // 40 + 2×10
    expect(war.b).toBe(117); // 90 × 1,3
    expect(war.capacity).toBe(280); // 400 × (1 − 0,2 − 0,1)
    expect(war.costGold).toBe(700); // 500 × (1 + 0,2 + 0,2)
    const cheap = buildShip({ size: 'petite', primary: 'voile', traits: [{ id: 'peu-maniable', level: 3 }] });
    expect(cheap.costGold).toBe(140); // 200 × 0,7
  });
});

describe('propulsionsDuNavire — le Mouvement que la voie fixe, sinon celui de la propulsion', () => {
  const lues = (id: string, voie: string, upgrades?: { id: 'propulsion-a-vapeur' }[]) =>
    propulsionsDuNavire(id, upgrades, voie, catalogueDuProcessus()).map((p) => [p.propulsion.id, p.m]);

  // MSRC 07 l.174, l.176 ; MDG 12 l.87, l.89
  it.each([
    ['barque-fluviale', [['avirons', 4]], [['avirons', 3]]],
    ['barge-fluviale', [['voile', 8], ['avirons', 8]], [['voile', 3], ['avirons', 3]]],
    ['cogue', [['voile', 5]], [['voile', 5]]],
  ])('%s : ses propulsions de conception sur le fleuve et en mer', (id, fluviales, maritimes) => {
    expect([lues(id, 'fluvial'), lues(id, 'maritime')]).toEqual([fluviales, maritimes]);
  });

  // MSRC 12 l.255 ; MDG 12 l.311
  it('la vapeur passe en tête, au Mouvement du bateau sur le fleuve et à M 4 en mer, servie par l’équipage minimum du bateau', () => {
    const vapeur = [{ id: 'propulsion-a-vapeur' as const }];
    expect([lues('barge-fluviale', 'fluvial', vapeur)[0], lues('barge-fluviale', 'maritime', vapeur)[0]]).toEqual([['vapeur', 8], ['vapeur', 4]]);
    const [apportee, conception] = propulsionsDuNavire('cogue', vapeur, 'maritime', catalogueDuProcessus());
    expect([apportee.competence, apportee.crew]).toEqual([{ id: 'metier', spec: 'ingenieur' }, conception.crew]);
  });

  // TOS 24 l.36-39
  it.each([
    ['navire-corbeau', [[10, 18], [4, 30]]], ['barque-tempete', [[11, 35]]], ['soute-epave', [[8, 20], [4, 20]]], ['fleau-des-marees', [[4, 2], [3, 2]]],
  ])('%s : sa voile, à sa Spécialisation, puis ses avirons', (id, attendu) => {
    const props = propulsionsDuNavire(id, undefined, 'maritime', catalogueDuProcessus());
    expect(props.map((p) => [p.m, p.crew])).toEqual(attendu);
    expect(props[0].competence).toEqual({ id: 'voile', spec: id });
  });

  // DPG 30 l.27, l.37, l.44-48
  it.each([
    ['barge-a-vapeur', 'fluvial', 3, 4], ['canonniere', 'fluvial', 4, 8],
    ['monitor', 'maritime', 6, 20], ['cuirasse', 'maritime', 6, 75], ['dreadnought', 'maritime', 6, 120],
  ])('%s : ses roues à aubes le meuvent sans vent, à sa Spécialisation de Voile', (id, voie, m, crew) => {
    const [aubes, ...autres] = propulsionsDuNavire(id, undefined, voie, catalogueDuProcessus());
    expect(autres).toEqual([]);
    expect(aubes).toMatchObject({ m, crew, competence: { id: 'voile', spec: id } });
    expect(aubes.propulsion.vent).toBeUndefined();
  });
});

describe('Table de correspondance des longueurs et Tailles (MDG 12 l.108-129)', () => {
  it('Taille dérivée de la longueur (l.120-129) — SOURCE UNIQUE, les DEUX bornes de chaque bande', () => {
    // Le tableau CARACTÉRISTIQUES DE BATEAU STANDARD, colonne « Taille » (l.123-129) : sept bandes,
    // bornes INCLUSIVES, la dernière ouverte (« 81+ »). La table est lue en donnée par
    // `findTableEntry` — les bornes BASSES comptent donc autant que les hautes.
    expect(shipSizeOfLength(1)).toBe('minuscule');
    expect(shipSizeOfLength(10)).toBe('minuscule');
    expect(shipSizeOfLength(11)).toBe('tres-petite');
    expect(shipSizeOfLength(15)).toBe('tres-petite');
    expect(shipSizeOfLength(16)).toBe('petite');
    expect(shipSizeOfLength(20)).toBe('petite');
    expect(shipSizeOfLength(21)).toBe('moyenne');
    expect(shipSizeOfLength(35)).toBe('moyenne');
    expect(shipSizeOfLength(36)).toBe('grande');
    expect(shipSizeOfLength(50)).toBe('grande');
    expect(shipSizeOfLength(51)).toBe('enorme');
    expect(shipSizeOfLength(80)).toBe('enorme');
    expect(shipSizeOfLength(81)).toBe('monstrueuse');
    // La bande finale n'a PAS de plafond : le « 130 » que la donnée portait n'est imprimé nulle part.
    expect(shipSizeOfLength(130)).toBe('monstrueuse');
    expect(shipSizeOfLength(400)).toBe('monstrueuse');
  });

  it('hors du domaine (0, négatif, longueur FRACTIONNAIRE) : anomalie NOMMÉE, jamais une Taille de repli', () => {
    // La colonne « Taille » est une table d'ENTIERS contiguë depuis 1 m : entre deux bandes, il n'y a
    // pas de rangée à rendre. Les deux replis possibles mentent — la DERNIÈRE bande rendrait
    // « Monstrueuse » à une chaloupe, la PREMIÈRE rendrait « Minuscule » à un trois-mâts de 80,5 m.
    // Le porteur, lui, est borné au schéma (`ship.lengthM: z.number().int().min(1)`).
    for (const hors of [0, -5, 0.5, 10.5, 15.5, 20.5, 35.5, 50.5, 80.5]) {
      expect(() => shipSizeOfLength(hors), `la longueur ${hors} m a reçu une Taille au lieu d’un refus`)
        .toThrowError(/ne tombe dans aucune bande de la colonne/);
    }
    // AU-DESSUS de 81 m il n'y a plus de trou : la bande finale est OUVERTE (« 81+ », l.129) — une
    // longueur fractionnaire y tombe, et c'est la seule qui passe.
    expect(shipSizeOfLength(130.5)).toBe('monstrueuse');
  });
});

describe('Réparations au port (MDG 13 l.639-643)', () => {
  it('port : 1 CO par Blessure ; Lissage +50 % (MDG 13 l.643 ; MDG 12 l.295)', () => {
    expect([prixDeLaReparation(6, false), prixDeLaReparation(6, true)]).toEqual([6, 9]);
  });
});

describe('Panne de Vapeur (MDG 12 l.313-352)', () => {
  it('déclencheurs : double sur un Test de Métier (Ingénieur) RATÉ, ou Échec Stupéfiant', () => {
    expect(steamBreakdownTriggered({ success: false, sl: -2, isDouble: true })).toBe(true);
    expect(steamBreakdownTriggered({ success: false, sl: -7 })).toBe(true);
    expect(steamBreakdownTriggered({ success: false, sl: -2 })).toBe(false);
    expect(steamBreakdownTriggered({ success: true, sl: 2, isDouble: true })).toBe(false);
  });

  it('l’Échec Stupéfiant se lit au cœur du catalogue reçu (LDB 12 l.102 ; CRB 024 l.97-108)', () => {
    const auCoeur = (coeur: '4e' | '5e') => steamBreakdownTriggered({ success: false, sl: -5 }, composer(livreDe(catalogueDuProcessus()), { coeur, regles: {} }));
    expect([auCoeur('4e'), auCoeur('5e')]).toEqual([false, true]);
  });

  it('table d100 : 01-40 moteur broute (M −3) ; 61-70 perte de pression (M 0) ; 96-00 explosion (Critique Coque)', () => {
    expect(steamBreakdownFor(30)).toMatchObject({ id: 'moteur-broute', mMod: -3 });
    expect(steamBreakdownFor(65)).toMatchObject({ id: 'perte-de-pression', mSet: 0 });
    expect(steamBreakdownFor(98)).toMatchObject({ id: 'explosion', engineDestroyed: true, hullCritical: true, compartmentDamage: 12 });
  });
});
