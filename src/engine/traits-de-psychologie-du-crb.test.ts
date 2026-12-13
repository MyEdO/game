/**
 * Les Traits de créature et les Talents de Psychologie du CRB au cœur 5e, joués par le moteur sur des entrées de fixture :
 * chaque entrée déclare sa forme de base sourcée au LDB, que le cœur 4e joue, et sa variante `{ when: { coeur: '5e' } }`
 * sourcée au CRB, que le cœur 5e joue.
 * CRB 115 l.7, l.19, l.70, l.104 ; CRB 021 l.258 ; LDB 85 l.51, l.122, l.142 ; LDB 10 l.1051 ; #1816
 */
import { describe, expect, it } from 'vitest';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { VARIANT_RESOLVED_FIELDS as CHAMPS_DE_PSY } from '../data/schemas/defs/psychology';
import { sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { tableTotale } from '../lib/tableTotale';
import { LIVRE_DE_LA_PSYCHOLOGIE as livre } from './psychologieDeTest.testkit';
import { fearSourceFor, isPsychImmune, parsePsychTraits, psychImmuneToFrom, psychTest, sansPeurVs, sourceCombattant } from './psychology';
import { elanFixe } from './elan.testkit';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import type { Combatant } from './types';

const ENVELOPPE = ['desc', 'descRef', 'source', 'alsoIn', 'maison'];
const VARIANTE_VIDE = tableTotale(CHAMPS_DE_PSY.filter((k) => !ENVELOPPE.includes(k)), () => null);
const CIBLEE = { cibles: ['groupe', 'individu'] };
const V5E = { when: { coeur: '5e' }, source: sourceDuCoeur('5e') };

/** Une Psychologie de fixture : sa forme de base sourcée au LDB, et sa variante du cœur 5e sourcée au CRB. */
const psy = (id: string, base: object, v5e: object) => ({
  id, type: 'psychology', label: id, marqueCouleur: '#606060', rendu: null, source: sourceDuCoeur('4e'), ...base,
  variants: [{ ...VARIANTE_VIDE, ...V5E, ...v5e }],
});
const PSYS = [
  psy('peur', { resolution: 'etendu' }, { resolution: 'etendu' }),
  psy('phobie', { ...CIBLEE, targetCauses: { kind: 'peur', indice: 1 } }, { ...CIBLEE, targetCauses: { kind: 'peur', indice: 1 } }),
];

/** Un Trait de fixture : ses capacités de base sourcées au LDB, et celles de sa variante du cœur 5e sourcée au CRB. */
const trait = (id: string, base: object, v5e: object, extra: object = {}) => ({
  id, type: 'traits', label: id, source: sourceDuCoeur('4e'), capabilities: base, ...extra,
  variants: [{ ...V5E, capabilities: v5e }],
});

const TRAITS = [
  ...livre['traits.json'].filter((t) => t.id !== 'peur'),
  trait('peur', { psychType: 'peur' }, { psychType: 'peur', psychIndice: 1 }, { indice: { label: 'Indice' } }),
  trait('effraye', { psychType: 'phobie', psychIndice: 0 }, { psychType: 'phobie' }, { specsSource: 'ciblesPsy' }),
  trait('belliqueux', { psychImmuneIfAhead: true }, { psychImmuneAvecElan: ['peur'] }),
  trait('fabrique', { mindless: true, psychImmune: true }, { mindless: true, psychChar: 'endurance' }),
];

const TALENTS = [
  ...livre['talents.json'],
  {
    id: 'sans-peur', type: 'talents', label: 'Sans peur', max: 1, test: null, source: sourceDuCoeur('4e'),
    specsSource: 'groupesDAppartenance', combat: { fearImmune: true },
    variants: [{ ...V5E, combat: { immunitePsyEnvers: ['peur'] } }],
  },
];

const BOOKS = [
  { id: 'livre-de-base', type: 'books', label: 'Livre de base de test', abbr: 'LDB', language: null, folder: null, coeur: '4e' },
  { id: 'core-rulebook-5e', type: 'books', label: 'Core Rulebook de test', abbr: 'CRB', language: null, folder: null, coeur: '5e' },
];

const CRANS = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 2, grande: 3, enorme: 4, monstrueuse: 5 };
const TAILLES = { id: 'sizes', type: 'sizes', valeur: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles de test', cranCRB: CRANS, compteAuSurnombre: CRANS, shipboardEnc: CRANS, footprintSide: CRANS };

const sous = (coeur: '4e' | '5e'): Catalogue => composer(
  {
    ...livre, 'books.json': BOOKS, 'traits.json': TRAITS, 'talents.json': TALENTS,
    'psychology.json': [...livre['psychology.json'].filter((p) => !PSYS.some((q) => q.id === p.id)), ...PSYS], 'sizes.json': TAILLES,
  },
  { regles: {}, coeur },
);
const CRB = sous('5e');
const LDB = sous('4e');

const porteur = (over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id: 'porteur', kind: 'heros', wounds: blessuresDeBase(20), ...over });
const ennemi = (groupe: string) => sourceCombattant(combattantDeTest({ id: groupe, kind: 'ennemi', wounds: blessuresDeBase(10), groups: [groupe] }));

describe('Fear (Rating) (CRB 115 l.104 ; lecture A30 de #6165)', () => {
  it('sans Indice, la créature cause la Peur 1 au 5e ; au 4e, aucune (LDB 85 l.264)', () => {
    expect([parsePsychTraits([{ id: 'peur' }], CRB).causesPeur, parsePsychTraits([{ id: 'peur', value: 3 }], CRB).causesPeur]).toEqual([1, 3]);
    expect(parsePsychTraits([{ id: 'peur' }], LDB).causesPeur).toBeUndefined();
  });
});

describe('Afraid (Target) (CRB 115 l.7 ; lecture A30 de #6165)', () => {
  const effraye = (cat: Catalogue) => porteur({ psychTraits: parsePsychTraits([{ id: 'effraye', arg: 'skaven' }], cat).psychTraits });
  it('la Cible cause la Peur 1 au porteur, et rien hors de sa Cible ; au 4e, Peur 0 (LDB 85 l.122)', () => {
    expect([fearSourceFor(effraye(CRB), ennemi('skaven'), undefined, CRB), fearSourceFor(effraye(CRB), ennemi('nain'), undefined, CRB)])
      .toEqual([{ kind: 'peur', indice: 1 }, null]);
    expect(fearSourceFor(effraye(LDB), ennemi('skaven'), undefined, LDB)).toEqual({ kind: 'peur', indice: 0 });
  });
});

describe('Belligerent (CRB 115 l.19)', () => {
  const belliqueux = (elan: number) => porteur({ traits: [{ id: 'belliqueux' }], advantage: elanFixe(elan) });
  it('avec du Momentum, immunisé à la seule Peur ; sans Momentum, sujet', () => {
    const s = ennemi('skaven');
    expect([psychImmuneToFrom(belliqueux(1), s, 'peur', CRB), psychImmuneToFrom(belliqueux(1), s, 'terreur', CRB), psychImmuneToFrom(belliqueux(0), s, 'peur', CRB)])
      .toEqual([true, false, false]);
    expect(isPsychImmune(belliqueux(1), 0, CRB)).toBe(false);
  });
  it('témoin 4e : immunité psychologique entière en supériorité d’Avantage (LDB 85 l.51)', () => {
    expect([isPsychImmune(belliqueux(1), 0, LDB), psychImmuneToFrom(belliqueux(1), ennemi('skaven'), 'peur', LDB)]).toEqual([true, false]);
  });
});

describe('Construct (CRB 115 l.70 ; lecture A42 de #6165)', () => {
  const fabrique = () => porteur({ traits: [{ id: 'fabrique' }] });
  it('pas d’immunité : le Test de Psychologie se fait sur l’Endurance', () => {
    expect([parsePsychTraits([{ id: 'fabrique' }], CRB).psychImmune, psychTest('peur', fabrique(), false, CRB).teste]).toEqual([undefined, { characteristic: 'endurance' }]);
  });
  it('témoin 4e : immunité psychologique, Test de Calme pour qui n’est pas Fabriqué (LDB 85 l.142)', () => {
    expect([parsePsychTraits([{ id: 'fabrique' }], LDB).psychImmune, psychTest('peur', porteur(), false, LDB).teste]).toEqual([true, { skill: { id: 'calme' } }]);
  });
});

describe('Fearless (Enemy) (CRB 021 l.258 ; lecture A43 de #6165)', () => {
  const brave = (spec?: string) => porteur({ talents: [{ talentId: 'sans-peur', times: 1, ...(spec ? { spec } : {}) }] });
  it('immunisé à la Peur, pas à la Terreur, du groupe choisi ; sans spécialisation, de toute source', () => {
    expect([
      psychImmuneToFrom(brave('skaven'), ennemi('skaven'), 'peur', CRB),
      psychImmuneToFrom(brave('skaven'), ennemi('nain'), 'peur', CRB),
      psychImmuneToFrom(brave('skaven'), ennemi('skaven'), 'terreur', CRB),
      psychImmuneToFrom(brave(), ennemi('nain'), 'peur', CRB),
    ]).toEqual([true, false, false, true]);
    expect(sansPeurVs(brave('skaven'), ennemi('skaven'), CRB)).toBe(false);
  });
  it('témoin 4e : aucune immunité, le Test allégé (LDB 10 l.1051)', () => {
    expect([psychImmuneToFrom(brave('skaven'), ennemi('skaven'), 'peur', LDB), sansPeurVs(brave('skaven'), ennemi('skaven'), LDB)]).toEqual([false, true]);
  });
});
