import { describe, it, expect } from 'vitest';
import { combattantDeTest } from './combattantDeTest.testkit';
import { RULE_REF } from './ruleRefs';
import { t } from '../i18n';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { strandingPenalty } from './seaPerils';
import {
  riverForces, riverForceLabel, drDuSavoirFluvial,
  riverDayKm, riverDriftKm, ventSousVoilure, navPenaltyMods,
  capsizeRightDifficulty, capsizeRightCumulative, capsizeSinkTurns, holeSinkMinutes,
  echouageDamage, findRiverPeril,
} from './riverNavigation';
import { critiqueLu, documentDeCritiques } from './shipCritical.testkit';
import { EMPTY_FLOW } from './flowCore';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-fluvial-de-test', page: 1 };
const de = { n: 1, sides: 10 };
const tirage = { dice: de };
const effet = { arriere: {}, cote: {}, contraire: {} };
const catVent = catalogueDeTest({
  'books.json': [{ id: source.book, type: 'books', label: 'Navigation de test', abbr: 'TEST', langue: 'VF', folder: null }],
  'skills.json': [{ id: 'savoir', type: 'skills', label: 'Savoir', characteristic: 'intelligence', acces: 'avancee', source, specs: [{ id: 'voies-fluviales', label: 'Voies fluviales' }] }],
  'river-navigation.json': {
    type: 'river-navigation', id: 'fleuve-de-test', label: 'Navigation de test', source,
    windForces: { die: de, entries: ['calme', 'leger', 'modere', 'fort', 'tres-fort'].map((id, i) => ({
      id, label: id, min: 2 * i + 1, max: 2 * i + 2, effet, source,
    })) },
    windDirections: { die: de, entries: [
      { id: 'arriere', label: 'Arrière', min: 1, max: 3, source },
      { id: 'cote', label: 'Côté', min: 4, max: 7, source },
      { id: 'contraire', label: 'Contraire', min: 8, max: 10, source },
    ] },
    windTickDie: { n: 1, sides: 10 }, windTickThreshold: 1, windTicksPerDay: 4,
    driftPctOfSpeed: 25, driftNavPenalty: -10, navBaseDifficulty: 'intermediaire', tackDifficulty: 'accessible',
    savoirVoiesFluvialesDR: 1, barreurSansVoile: { difficulty: 'intermediaire', echecPct: -20, echecSpectaculaire: { maxDR: -6, pct: -50 }, source }, nautonier: { petitBateau: { longueurAuPlus: 15, sous: 72 }, grandBateau: { sous: 720 }, imposteur: { chance: 0, table: { id: 'audience' }, value: 1 }, source, maison: 'Prix du témoin' }, surcharge: { pctPlafond: 150, seuilInclus: true, paliers: [], source }, capsize: { removeSailDifficulty: 'accessible', rightDifficulty: 'accessible', rightCumulativePenalty: -5, failCritLocation: { id: 'greement' }, source },
    horsDeControle: { navPenalty: -20, source }, echouage: { hullDamage: 12, source },
    permanentRepairCarpenterPenalty: 0, permanentRepairGoldPerDamage: 1, permanentRepairWounds: tirage, permanentRepairHours: tirage,
    temporaryRepair: { woundsPerRepair: tirage, enduranceDifficulty: 'accessible', failDamage: tirage, source, maison: 'Durée du témoin' },
  },
});

const catPerils = catalogueDeTest({
  'river-perils.json': {
    id: 'river-perils',
    type: 'river-perils',
    label: 'Dangers du fleuve de test',
    perils: [
      { id: 'debris', label: 'Débris', kind: 'navigation', echec: { hullHits: 2, damagePerHit: 10 }, source },
      { id: 'rochers', label: 'Rochers', kind: 'perception', onHit: { hullDamage: 15, holeChancePct: 50, echouageChancePct: 20 }, source },
      { id: 'barrage', label: 'Barrage', kind: 'obstacle',
        obstacle: { endurance: tirage, enduranceMult: 10, blessures: { dice: { n: 2, sides: 10 } }, ramDamage: 10 }, source },
      { id: 'eaux-peu-profondes', label: 'Eaux peu profondes', kind: 'perception',
        onHit: { hullDamage: 5, echouageChancePct: 40 }, source },
    ],
  },
});

it('nomme le document absent, et la force inconnue sous le document présent (MSRC 28 l.5-17)', () => {
  const vide = catalogueDeTest({});
  expect(() => riverForces(vide)).toThrow('document river-navigation.json');
  expect(() => riverForceLabel('inconnu', vide)).toThrow('document river-navigation.json');
  expect(() => riverForceLabel('inconnu', catVent)).toThrow('[force du vent fluvial] « inconnu »');
});

describe('Navigation & rame (MSRC 27 l.5-11)', () => {
  it('Savoir (Voies fluviales) → +1 DR si la Compétence est ACQUISE (avances > 0), sinon rien (MSRC 27 l.7)', () => {
    const h = combattantDeTest({ skills: [] });
    expect(drDuSavoirFluvial(h, catVent)).toEqual([]);
    h.skills.push({ id: 'savoir', spec: 'voies-fluviales', characteristic: 'intelligence', advances: 10 });
    expect(drDuSavoirFluvial(h, catVent)).toEqual([{ label: refLabel('skills', { id: 'savoir', spec: 'voies-fluviales' }, undefined, catVent), famille: 'jet', dr: 1, ref: { category: 'skills', id: 'savoir' } }]);
  });

  it('km du jour = base × (1 + vent %) × Agilité ; dérive = 25 % de la base (MSRC 28 l.13-17, note 2)', () => {
    expect(riverDayKm(48, 25, 1)).toBe(60); // vent arrière +25 %
    expect(riverDayKm(48, -25, 1)).toBe(36); // vent contraire −25 %
    expect(riverDayKm(48, 0, 0.8)).toBeCloseTo(38.4); // Agilité ratée
    expect(riverDriftKm(48, 'aval', catVent)).toBe(12);
    expect(riverDriftKm(100, 'aval', catVent, 20)).toBe(45); // hors de contrôle, vent arrière +20 % (note 5)
    expect(riverDriftKm(100, 'aval', catVent, -25)).toBe(0); // hors de contrôle, vent contraire −25 %
    expect(riverDriftKm(100, 'aval', catVent, -40)).toBe(0);
  });

  it('les malus de Navigation sont des MODIFICATEURS NOMMÉS, pas des Difficultés (MSRC 28 l.22 dérive −10, MSRC 28 l.25 hors de contrôle −20)', () => {
    expect(navPenaltyMods({}, catVent)).toEqual([]);
    // Chaque malus PORTE sa fiche de règle (#1117 L5b) : la chip s'ouvre sur la note du Tableau des Vents.
    expect(navPenaltyMods({ derive: true }, catVent)).toEqual([{ label: t('fleuve.modificateurDeDerive'), value: -10, famille: 'circonstance', ref: RULE_REF['navigation-derive'] }]);
    expect(navPenaltyMods({ horsDeControle: true }, catVent)).toEqual([{ label: t('fleuve.modificateurHorsDeControle'), value: -20, famille: 'circonstance', ref: RULE_REF['navigation-greement'] }]);
    // Le −20 de la note 5 remplace le −10 de la note 2 (#6880).
    expect(navPenaltyMods({ derive: true, horsDeControle: true }, catVent)).toEqual(navPenaltyMods({ horsDeControle: true }, catVent));
  });

  it('renflouage à l\'échouage (MSRC 29 l.55) : le malus = −(Enc du bateau + Enc de la cargaison), point par point', () => {
    expect(strandingPenalty(6, 0)).toBe(-6);
    expect(strandingPenalty(25, 0)).toBe(-25);
    expect(strandingPenalty(20, 4)).toBe(-24);
  });
});

describe('Chavirage & naufrage (note 4 MSRC 28 l.24 ; MSRC 29 l.57-59)', () => {
  it('redressement : la cible du 1ᵉʳ Round est la Navigation Accessible (+20), sans malus', () => {
    expect(capsizeRightDifficulty(catVent)).toBe('accessible');
  });

  it('chaque Round échoué ajoute −5 à la cible du suivant (note 4, MSRC 28 l.24)', () => {
    expect(capsizeRightCumulative(catVent)).toBe(-5);
  });

  it('temporisation du naufrage : chavirage = BE tours ; coque percée = E minutes (MSRC 28 l.24 / MSRC 29 l.59)', () => {
    expect(capsizeSinkTurns(45)).toBe(4); // Bonus d'Endurance de 45
    expect(holeSinkMinutes(45)).toBe(45); // « un nombre de minutes égal à son Endurance »
  });
});

describe('Critiques de bateau (MSRC 29 l.29-51)', () => {
  const note = 'Rangée de critique du témoin.';
  const fluvial = documentDeCritiques.bind(null, 'navire-fluvial');
  const derive = { op: 'condition', id: { id: 'derive' }, value: 1 } as const;
  const test = { kind: 'test', test: { characteristic: 'initiative', difficulty: 'intermediaire' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } as const;
  const cat = catalogueDeTest({
    'critiques-de-coque.json': [
      fluvial('greement', [{ note, id: 'greement-fluvial', label: 'Gréement', ops: [derive], crewHit: { crewTarget: { stations: ['pont'] }, test } }]),
      fluvial('coque', [{ note, id: 'coque-fluvial', label: 'Coque', ops: [{ op: 'condition', id: { id: 'voie-d-eau' }, value: 1 }] }]),
    ],
    'stakes.json': [{ type: 'stakes', cascade: 'combat', id: 'bateau-coup-equipage', label: 'Coup à l’équipage', rule: { type: 'regle', id: 'critiques-de-bateau' }, source }],
  });
  it('le même critique projette les effets de la rangée du catalogue reçu', () => {
    const [greement, coque] = cat['critiques-de-coque.json'];
    const variante = catalogueDeTest({
      'stakes.json': cat['stakes.json'],
      'critiques-de-coque.json': [greement, { ...coque, entries: [{ ...coque.entries[0], ops: [derive] }] }],
    });
    for (const [catalogue, attendu] of [[cat, coque.entries[0].ops], [variante, [derive]], [cat, coque.entries[0].ops]] as const) {
      const result = critiqueLu('navire-fluvial', 'coque', null, catalogue);
      expect(result.ops).toEqual(attendu);
    }
  });

  it('le coup à l’équipage reste un nœud de la donnée, lu par le résolveur unique (MSRC 29 l.35)', () => {
    expect(critiqueLu('navire-fluvial', 'greement', null, cat).crewHit?.test?.test.characteristic).toBe('initiative');
  });
});

describe('Dangers de rivière (MSRC 31 l.3-33, MSRC 32 l.3-17)', () => {
  it('résout le danger par id dans le catalogue reçu et rend une fiche absente indéfinie', () => {
    expect(findRiverPeril('debris', catPerils)?.echec).toEqual({ hullHits: 2, damagePerHit: 10 });
    expect(findRiverPeril('eaux-peu-profondes', catPerils)?.onHit).toEqual({ hullDamage: 5, echouageChancePct: 40 });
    expect(findRiverPeril('debris', catVent)).toBeUndefined();
  });

  it('échouage = 12 Dégâts (MSRC 29 l.55)', () => {
    expect(echouageDamage(catVent)).toBe(12);
  });
});

describe('la voilure d’un bateau au vent du fleuve (MSRC 39 l.125, l.133)', () => {
  const foc = { arriere: { ajout: 5 }, contraire: { facteur: 2 } }, course = { arriere: { ajout: 10 }, cote: { ajout: 10 }, contraire: { ajout: 5 } };
  const pct = (pourcentage: number, dir: 'arriere' | 'cote' | 'contraire', voilures: Parameters<typeof ventSousVoilure>[2]) => ventSousVoilure({ pourcentage }, dir, voilures).pourcentage;
  it('chaque direction ajoute ses points ou multiplie le pourcentage, et ne change rien là où elle ne dit rien', () => {
    expect([pct(10, 'arriere', [foc]), pct(5, 'cote', [foc]), pct(-10, 'contraire', [foc])]).toEqual([15, 5, -20]);
    expect([pct(10, 'arriere', [course]), pct(0, 'cote', [course]), pct(-10, 'contraire', [course])]).toEqual([20, 10, -5]);
  });
  it('deux voilures ne se cumulent pas : la meilleure compte', () => {
    expect([pct(10, 'arriere', [foc, course]), pct(-10, 'contraire', [foc, course])]).toEqual([20, -5]);
  });
  it('un vent sans pourcentage ne lui donne rien', () => {
    for (const effet of [{ derive: true }, { risqueDeChavirage: true }]) expect(ventSousVoilure(effet, 'cote', [course])).toEqual(effet);
  });
});
