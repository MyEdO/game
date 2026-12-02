import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect, vi } from 'vitest';
import type { RNG } from './dice';
import { createHero } from './character';
import { makeRNG } from './dice';
import { RULE_REF } from './ruleRefs';
import { t } from '../i18n';
import { strandingPenalty } from './seaPerils';
import {
  rollRiverWind, riverForces, riverForceLabel, tickRiverWind, tickRiverWindDay, savoirVoiesFluvialesBonus,
  riverControlKept, riverDayKm, riverDriftKm, navPenaltyMods,
  capsizeRightDifficulty, capsizeRightCumulative, capsizeSinkTurns, holeSinkMinutes,
  effetsDuCritiqueFluvial, resolveRiverImpact, rollBarrage, echouageDamage, findRiverPeril,
} from './riverNavigation';
import { rollShipCritical } from './shipCritical';
import { jeuDesCritiquesFluviales, type ShipCritKey } from '../data/schemas/catalogue/shipCriticals';
import { EMPTY_FLOW } from './flowCore';
import { aucunDe, deMax, deMin, desEnSuite } from './dice.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-fluvial-de-test', page: 1 };
const de = { n: 1, sides: 10 };
const tirage = { dice: de };
const effet = { arriere: {}, cote: {}, contraire: {} };
const catVent = catalogueDeTest({
  'books.json': [{ id: source.book, type: 'books', label: 'Navigation de test', abbr: 'TEST', language: 'VF', folder: null }],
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
    windTickThreshold: 1, windTicksPerDay: 4,
    driftPctOfSpeed: 25, driftNavPenalty: -10, navBaseDifficulty: 'intermediaire', tackDifficulty: 'accessible',
    savoirVoiesFluvialesDR: 1, capsize: { removeSailDifficulty: 'accessible', rightDifficulty: 'accessible', rightCumulativePenalty: -5, source },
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
      { id: 'debris', label: 'Débris', kind: 'navigation', onFail: { hullHits: 2, damagePerHit: 10 }, ref: 'MSRC 07 l.125', source },
      { id: 'rochers', label: 'Rochers', kind: 'perception', onHit: { hullDamage: 15, holeChancePct: 50, echouageChancePct: 20 }, ref: 'MSRC 07 l.140', source },
      { id: 'barrage', label: 'Barrage', kind: 'obstacle',
        obstacle: { endurance: tirage, enduranceMult: 10, wounds: { dice: { n: 2, sides: 10 } }, ramDamage: 10 },
        ref: 'MSRC 07 l.128', source },
      { id: 'eaux-peu-profondes', label: 'Eaux peu profondes', kind: 'perception',
        onHit: { hullDamage: 5, echouageChancePct: 40 }, ref: 'MSRC 07 l.144', source },
    ],
  },
});

const hi: RNG = deMax;
const lo: RNG = deMin;

describe('Table des vents (MSRC 7 l.21-33)', () => {
  it('force + direction tirées sur 1d10 chacun (bandes VERBATIM)', () => {
    expect(rollRiverWind(lo, catVent)).toEqual({ force: 'calme', dir: 'arriere' });
    expect(rollRiverWind(hi, catVent)).toEqual({ force: 'tres-fort', dir: 'contraire' });
  });

  it('force et direction se tirent au `die` VIVANT de leur table (l.25, l.27 ; #1667)', () => {
    const doc = catVent['river-navigation.json'];
    const cat = catalogueDeTest({
      ...livreDe(catVent),
      'river-navigation.json': {
        ...doc, windForces: { ...doc.windForces, die: { n: 1, sides: 2 } }, windDirections: { ...doc.windDirections, die: { n: 1, sides: 3 } },
      },
    });
    const int = vi.fn(deMax.int);
    expect(rollRiverWind({ int }, cat)).toEqual({ force: 'calme', dir: 'arriere' });
    expect(int.mock.calls).toEqual([[1, 2], [1, 3]]);
  });

  it('la force change d\'un cran sur un 1 (bornes : Calme→Léger, Très fort→Fort)', () => {
    expect(tickRiverWind('modere', hi, catVent)).toBe('modere');
    expect(tickRiverWind('calme', lo, catVent)).toBe('leger');
    expect(tickRiverWind('tres-fort', lo, catVent)).toBe('fort');
  });

  it('un seul moment puis quatre moments consomment les dés de leur durée', () => {
    const un = vi.fn(desEnSuite([1, 6]).int);
    expect(tickRiverWind('modere', { int: un }, catVent)).toBe('leger');
    expect(un).toHaveBeenCalledTimes(2);
    const jour = vi.fn(desEnSuite([5, 1, 2, 4, 8]).int);
    expect(tickRiverWindDay('modere', { int: jour }, catVent)).toBe('fort');
    expect(jour).toHaveBeenCalledTimes(5);
  });

  it('nomme le document absent avant le tirage et rend un id inconnu sous le document présent', () => {
    const vide = catalogueDeTest({});
    expect(() => rollRiverWind(aucunDe, vide)).toThrow('document river-navigation.json');
    expect(() => riverForces(vide)).toThrow('document river-navigation.json');
    expect(() => riverForceLabel('inconnu', vide)).toThrow('document river-navigation.json');
    expect(() => tickRiverWind('modere', aucunDe, vide)).toThrow('document river-navigation.json');
    expect(() => tickRiverWindDay('modere', aucunDe, vide)).toThrow('document river-navigation.json');
    expect(riverForceLabel('inconnu', catVent)).toBe('inconnu');
  });
});

describe('Navigation & rame (l.11-17)', () => {
  it('Savoir (Voies fluviales) → +1 DR si la Compétence est ACQUISE (avances > 0), sinon 0 (l.13)', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'B', motivation: 'x', seed: 1 });
    expect(savoirVoiesFluvialesBonus(h, catVent)).toBe(0);
    h.skills.push({ id: 'savoir', spec: 'voies-fluviales', characteristic: 'intelligence', advances: 10 });
    expect(savoirVoiesFluvialesBonus(h, catVent)).toBe(1);
  });

  it('contrôle gardé : réussite TOUJOURS ; échec de peu rattrapé par Savoir +1 DR (l.13)', () => {
    expect(riverControlKept(true, -5, 0)).toBe(true); // une réussite garde le cap
    expect(riverControlKept(false, -1, 1)).toBe(true); // échec −1 DR + Savoir +1 = 0 → rattrapé
    expect(riverControlKept(false, -1, 0)).toBe(false); // sans Savoir → contrôle perdu
    expect(riverControlKept(false, -5, 1)).toBe(false); // trop loin (−5 + 1 = −4) → perdu
  });


  it('km du jour = base × (1 + vent %) × Agilité ; dérive = 25 % de la base (l.29-33, note 2)', () => {
    expect(riverDayKm(48, 25, 1)).toBe(60); // vent arrière +25 %
    expect(riverDayKm(48, -25, 1)).toBe(36); // vent contraire −25 %
    expect(riverDayKm(48, 0, 0.8)).toBeCloseTo(38.4); // Agilité ratée
    expect(riverDriftKm(48, catVent)).toBe(12);
  });

  it('les malus de Navigation sont des MODIFICATEURS NOMMÉS, pas des Difficultés (l.38 dérive −10, l.41 hors de contrôle −20)', () => {
    expect(navPenaltyMods({}, catVent)).toEqual([]);
    // Chaque malus PORTE sa fiche de règle (#1117 L5b) : la chip s'ouvre sur la note du Tableau des Vents.
    expect(navPenaltyMods({ derive: true }, catVent)).toEqual([{ label: t('fleuve.modificateurDeDerive'), value: -10, famille: 'circonstance', ref: RULE_REF['navigation-derive'] }]);
    expect(navPenaltyMods({ horsDeControle: true }, catVent)).toEqual([{ label: t('fleuve.modificateurHorsDeControle'), value: -20, famille: 'circonstance', ref: RULE_REF['navigation-greement'] }]);
    expect(navPenaltyMods({ derive: true, horsDeControle: true }, catVent).reduce((s, m) => s + m.value, 0)).toBe(-30);
  });

  it('renflouage à l\'échouage (MSRC 7 l.99) : le malus = −(Enc du bateau + Enc de la cargaison), point par point', () => {
    expect(strandingPenalty(6, 0)).toBe(-6);
    expect(strandingPenalty(25, 0)).toBe(-25);
    expect(strandingPenalty(20, 4)).toBe(-24);
  });
});

describe('Chavirage & naufrage (note 4 l.40 ; l.101-103)', () => {
  it('redressement : la cible du 1ᵉʳ Round est la Navigation Accessible (+20), sans malus', () => {
    expect(capsizeRightDifficulty(catVent)).toBe('accessible');
  });

  it('chaque Round échoué ajoute −5 à la cible du suivant (note 4, l.40)', () => {
    expect(capsizeRightCumulative(catVent)).toBe(-5);
  });

  it('temporisation du naufrage : chavirage = BE tours ; coque percée = E minutes (l.40 / l.103)', () => {
    expect(capsizeSinkTurns(45)).toBe(4); // Bonus d'Endurance de 45
    expect(holeSinkMinutes(45)).toBe(45); // « un nombre de minutes égal à son Endurance »
  });
});

describe('Critiques de bateau (l.72-94)', () => {
  const rang = { min: 1, max: 10, note: 'Rangée de critique du témoin.' };
  const derive = { op: 'condition', id: { id: 'derive' }, value: 1 } as const;
  const test = { kind: 'test', test: { characteristic: 'initiative', difficulty: 'intermediaire' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW } as const;
  const cat = catalogueDeTest({
    'river-criticals.json': {
      id: 'river-criticals', type: 'river-criticals', label: 'Critiques du témoin', source,
      replisSansExpose: { cible: 'coque' },
      tables: {
        greement: [{ ...rang, id: 'greement-fluvial', label: 'Gréement', ops: [derive], crewHit: { crewTarget: { stations: ['pont'] }, test } }],
        avirons: [{ ...rang, id: 'rames-fluvial', label: 'Rames', ops: [derive] }],
        gouvernail: [{ ...rang, id: 'gouvernail-fluvial', label: 'Gouvernail', ops: [{ op: 'condition', id: { id: 'gouvernail-brise' }, value: 1 }] }],
        coque: [{ ...rang, id: 'coque-fluvial', label: 'Coque', ops: [{ op: 'condition', id: { id: 'voie-d-eau' }, value: 1 }] }],
        superstructure: [{ ...rang, id: 'superstructure-fluvial', label: 'Superstructure', crewHit: { crewTarget: { stations: ['cale'] }, test } }],
      },
    },
    'stakes.json': [{ type: 'stakes', cascade: 'combat', id: 'bateau-coup-equipage', label: 'Coup à l’équipage', rule: { type: 'regle', id: 'critiques-de-bateau' }, source }],
  });
  const critique = (location: ShipCritKey) => rollShipCritical(location, makeRNG(1), undefined, jeuDesCritiquesFluviales(cat), cat);
  it('le même critique projette les effets de la rangée du catalogue reçu', () => {
    const doc = cat['river-criticals.json'];
    const coque = doc.tables.coque[0];
    const variante = catalogueDeTest({
      'stakes.json': cat['stakes.json'],
      'river-criticals.json': { ...doc, tables: { ...doc.tables, coque: [{
        ...coque, ops: [{ op: 'condition', id: { id: 'derive' }, value: 1 }],
      }] } },
    });
    for (const [catalogue, attendu] of [[cat, { hole: true }], [variante, { driftUntilRepair: true }], [cat, { hole: true }]] as const) {
      const result = rollShipCritical('coque', aucunDe, undefined, jeuDesCritiquesFluviales(catalogue), catalogue);
      expect(effetsDuCritiqueFluvial(result.ops)).toEqual(attendu);
    }
  });

  it('la vue « voyage » ne rend QUE ce que la COQUE encaisse : dérive (gréement l.78), percée (coque l.90)', () => {
    expect(effetsDuCritiqueFluvial(critique('greement').ops)).toEqual({ driftUntilRepair: true });
    expect(effetsDuCritiqueFluvial(critique('coque').ops)).toEqual({ hole: true });
  });

  /** Ce que le coup fait à l'ÉQUIPAGE ne se DÉRIVE plus ici (#1657 B3-2) : voyage et combat lisent la
   *  MÊME source par le MÊME résolveur (`rollShipCritical` → nœud `test` rendu à la porte). Une
   *  seconde dérivation qui renaîtrait ici rendrait de nouveau DEUX régimes de jet pour un fait RAW. */
  it('AUCUNE conséquence d’équipage ne s’y dérive — le nœud vit dans la donnée, lu par le résolveur unique', () => {
    for (const loc of ['greement', 'avirons', 'gouvernail', 'coque', 'superstructure'] as const) {
      expect(
        Object.keys(effetsDuCritiqueFluvial(critique(loc).ops)).filter((k) => !['driftUntilRepair', 'hole'].includes(k)),
        `${loc} : une clé d’équipage est revenue dans la vue voyage`,
      ).toEqual([]);
    }
    expect(critique('greement').crewHit?.test?.test.characteristic).toBe('initiative');
  });
});

describe('Dangers de rivière (l.119-166)', () => {
  it('résout le danger par id dans le catalogue reçu et rend une fiche absente indéfinie', () => {
    expect(findRiverPeril('debris', catPerils)?.onFail).toEqual({ hullHits: 2, damagePerHit: 10 });
    expect(findRiverPeril('eaux-peu-profondes', catPerils)?.onHit).toEqual({ hullDamage: 5, echouageChancePct: 40 });
    expect(findRiverPeril('debris', catVent)).toBeUndefined();
  });

  it('impact sur rochers (l.140) : +15 Dégâts, 50 % percée, 20 % échouage', () => {
    const onHit = findRiverPeril('rochers', catPerils)!.onHit!;
    expect(resolveRiverImpact(onHit, lo)).toEqual({ hullDamage: 15, holed: true, echoue: true }); // d100=1 ≤ 50 et ≤ 20
    expect(resolveRiverImpact(onHit, hi)).toEqual({ hullDamage: 15, holed: false, echoue: false }); // d100=100
  });

  it('barrage : Endurance 1d10 × 10, 2d10 Blessures (l.128) ; échouage = 12 Dégâts (l.99)', () => {
    const obs = findRiverPeril('barrage', catPerils)!.obstacle!;
    expect(rollBarrage(obs, lo)).toEqual({ endurance: 10, wounds: 2 });
    expect(rollBarrage(obs, hi)).toEqual({ endurance: 100, wounds: 20 });
    expect(echouageDamage(catVent)).toBe(12);
  });
});
