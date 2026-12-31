/**
 * Les Traits de créature et les Talents de Psychologie du CRB au cœur 5e, joués par le moteur sur des entrées de fixture :
 * chaque entrée déclare sa forme de base sourcée au LDB, que le cœur 4e joue, et sa variante `{ when: { coeur: '5e' } }`
 * sourcée au CRB, que le cœur 5e joue.
 * CRB 115 l.7, l.19, l.62, l.70, l.104 ; CRB 021 l.59, l.258, l.274, l.290, l.624 ; LDB 85 l.13, l.51, l.122, l.142 ;
 * LDB 10 l.1047 ; #1816
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { describe, expect, it } from 'vitest';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { schema as psychologiesDef } from '../data/schemas/defs/sante/psychology';
import { champsDeVariante } from '../data/schemas/grammaire/variantes.testkit';
import { sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { tableTotale } from '../lib/tableTotale';
import { LIVRE_DE_LA_PSYCHOLOGIE as livre } from './psychologieDeTest.testkit';
import { ciblePsy } from './psych/ciblage';
import { fearSourceFor, isPsychImmune, parsePsychTraits, psychImmuneToFrom, sansPeurVs, sourceCombattant } from './psychology';
import { effectiveSkillCharKey } from './skills';
import { talentFearIndice, frenesieMaitrisee } from './combatFeatures/dispatch';
import { sourcesDAvantage } from './porteeDUnTest';
import { retirerLEtat } from './poseDesEtats';
import { effectiveChar } from './characteristics';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { idsDeTest } from './idsDeTest.testkit';
import { elanFixe } from './elan.testkit';
import { evalCondition } from './conditionsDuFlux';
import { conditionLockCtx } from './actorView';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import type { Combatant } from './types';
import { BLESSURES_DU_BANC } from './tailles.testkit';

const ENVELOPPE = ['desc', 'descRef', 'source', 'alsoIn', 'maison'];
const VARIANTE_VIDE = tableTotale(champsDeVariante(psychologiesDef).filter((k) => !ENVELOPPE.includes(k)), () => null);
const CIBLEE = { targets: ['groupe', 'individu'] };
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
  trait('fabrique', { mindless: true, psychImmune: true }, { mindless: true, substitueLaCaracteristique: { de: 'force-mentale', par: 'endurance' } }),
  { ...trait('a-sang-froid', { coldBlooded: true }, {}), variants: [{ ...V5E, capabilities: {}, passive: [{ op: 'retraitDiffere', etat: { id: 'surpris' } }, { op: 'testMod', amount: 1, unite: 'avantage', skills: [{ id: 'calme' }] }] }] },
  trait('insensible', { painless: true }, { painless: true }),
];

/** Un Talent de fixture : ses champs de base sourcés au LDB, et ceux de sa variante du cœur 5e sourcée au CRB. */
const talent = (id: string, base: object, v5e: object) => ({ id, type: 'talents', label: id, max: 1, test: null, source: sourceDuCoeur('4e'), ...base, variants: [{ ...V5E, ...v5e }] });

const TALENTS = [
  ...livre['talents.json'],
  {
    id: 'sans-peur', type: 'talents', label: 'Sans peur', max: 1, test: null, source: sourceDuCoeur('4e'),
    specsSource: 'groupesDAppartenance', combat: { fearImmune: true },
    variants: [{ ...V5E, combat: {}, passive: [{ op: 'immunitePsy', psychTypes: ['peur'] }] }],
  },
  talent('coeur-vaillant', { combat: { braveheart: true } }, { combat: {}, passive: [{ op: 'premierEvite', quoi: 'etat', etat: { id: 'brise' }, periode: 'rencontre' }] }),
  talent('effrayant', { max: 3, combat: { causesFear: true } }, { combat: { peurChiffree: { indice: 1, parTaille: { grande: 2 } } } }),
  talent('controle-de-la-frenesie', {}, { combat: { frenesieMaitrisee: true } }),
  talent('flagellant', { passive: [] }, { confereTrait: { id: 'insensible' } }),
];

/** Un supplément du registre : un livre sans cœur, offert aux deux. */
const SUPPLEMENT = collectionDuCatalogue('books', catalogueDuProcessus()).find((b) => b.coeur == null)!.id;
const ETATS = [...livre['etats.json'], { id: 'surpris', type: 'etats', label: 'Surpris', marqueCouleur: '#808080', nonCumulable: true }]
  .map((e) => ({ ...e, source: { book: SUPPLEMENT, page: 1 } }));


const CRANS = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 2, grande: 3, enorme: 4, monstrueuse: 5 };
const TAILLES = { id: 'sizes', type: 'sizes', value: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles de test', blessures: BLESSURES_DU_BANC, cranCRB: CRANS, compteAuSurnombre: CRANS, shipboardEnc: CRANS, vehicleEnc: CRANS, footprintSide: CRANS };

const sous = (coeur: '4e' | '5e'): Catalogue => composer(
  {
    ...livre, 'books.json': BIBLIOTHEQUE['books.json'], 'traits.json': TRAITS, 'talents.json': TALENTS, 'etats.json': ETATS,
    'psychology.json': [...livre['psychology.json'].filter((p) => !PSYS.some((q) => q.id === p.id)), ...PSYS], 'sizes.json': TAILLES,
  },
  { regles: {}, coeur },
);
const CRB = sous('5e');
const LDB = sous('4e');

const porteur = (over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id: 'porteur', camp: 'groupe', wounds: blessuresDeBase(20), ...over });
const ennemi = (groupe: string) => sourceCombattant(combattantDeTest({ id: groupe, camp: 'ennemis', wounds: blessuresDeBase(10), groups: [groupe] }));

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
  it('pas d’immunité : tout Test de Force Mentale, Compétences comprises, se fait sur l’Endurance', () => {
    expect([parsePsychTraits([{ id: 'fabrique' }], CRB).psychImmune, effectiveSkillCharKey(fabrique(), { skill: { id: 'calme' } }, undefined, CRB), effectiveSkillCharKey(fabrique(), { characteristic: 'force-mentale' }, undefined, CRB)])
      .toEqual([undefined, 'endurance', 'endurance']);
  });
  it('témoin 4e : immunité psychologique, Calme sur la Force Mentale (LDB 85 l.142)', () => {
    expect([parsePsychTraits([{ id: 'fabrique' }], LDB).psychImmune, effectiveSkillCharKey(fabrique(), { skill: { id: 'calme' } }, undefined, LDB)]).toEqual([true, 'force-mentale']);
  });
  it('la Condition `immunitePsychologique` lit l’immunité du porteur, qu’un Fabriqué n’a plus au 5e (CRB 115 l.136 ; LDB 85 l.179)', () => {
    const immunise = (c: Combatant, cat: Catalogue) => evalCondition({ kind: 'immunitePsychologique', who: 'target' }, conditionLockCtx(c, cat), cat);
    const fiche = (cat: Catalogue) => porteur({ traits: [{ id: 'fabrique' }], psychImmune: parsePsychTraits([{ id: 'fabrique' }], cat).psychImmune });
    expect([immunise(fiche(CRB), CRB), immunise(fiche(LDB), LDB)]).toEqual([false, true]);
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
  it('l’ennemi peut être un individu : lui seul, aux deux cœurs (AA 40 l.33)', () => {
    const contre = (id: string) => sourceCombattant(combattantDeTest({ id, camp: 'ennemis', wounds: blessuresDeBase(10), groups: ['skaven'] }));
    const lui = brave(ciblePsy.individu('chef'));
    expect(['chef', 'autre'].map((id) => [psychImmuneToFrom(lui, contre(id), 'peur', CRB), sansPeurVs(lui, contre(id), LDB)])).toEqual([[true, true], [false, false]]);
  });
  it('témoin 4e : aucune immunité, le Test allégé (LDB 10 l.1047)', () => {
    expect([psychImmuneToFrom(brave('skaven'), ennemi('skaven'), 'peur', LDB), sansPeurVs(brave('skaven'), ennemi('skaven'), LDB)]).toEqual([false, true]);
  });
});

const ctx = (cat: Catalogue) => ({ catalogue: cat, auteurId: null, idNeuf: idsDeTest });
/** Les pions de l'État visé par `op` que porte `c` après l'avoir joué. */
const jouer = (c: Combatant, op: Extract<GameOp, { op: 'condition' | 'removeCondition' }>, cat: Catalogue) => { applyOps(c, [op], ctx(cat)); return c.conditions.find((x) => x.id === op.id?.id)?.value ?? 0; };

/** Le nombre de sources d'Avantage de `c` à un Test de la Compétence `id`. */
const avantages = (c: Combatant, id: 'calme' | 'athletisme', cat: Catalogue) => sourcesDAvantage(c, { skill: { id } }, () => false, cat).length;

describe('Cold-blooded (CRB 115 l.62)', () => {
  const froid = () => porteur({ traits: [{ id: 'a-sang-froid' }] });
  it('un Avantage aux Tests de Calme, aucun ailleurs', () => {
    expect([avantages(froid(), 'calme', CRB), avantages(froid(), 'athletisme', CRB)]).toEqual([1, 0]);
  });
  it('Surpris n’est pas perdu la première fois qu’il devrait l’être, après chaque gain', () => {
    const c = froid();
    const retirer: Extract<GameOp, { op: 'removeCondition' }> = { op: 'removeCondition', id: { id: 'surpris' }, value: 1 };
    expect([jouer(c, { op: 'condition', id: { id: 'surpris' } }, CRB), jouer(c, retirer, CRB), jouer(c, retirer, CRB)]).toEqual([1, 1, 0]);
  });
  it('la porte de retrait le diffère aussi hors de l’op, quand on l’attaque : le premier retrait ne rend aucun fait', () => {
    const c = froid();
    jouer(c, { op: 'condition', id: { id: 'surpris' } }, CRB);
    const premier = retirerLEtat(c, 'surpris', 1, CRB);
    const pionsApres = c.conditions.find((x) => x.id === 'surpris')?.value ?? 0;
    retirerLEtat(c, 'surpris', 1, CRB);
    expect([premier, pionsApres, c.conditions.find((x) => x.id === 'surpris')?.value ?? 0]).toEqual([[], 1, 0]);
  });
  it('témoin 4e : aucun Avantage, Surpris perdu au premier retrait (LDB 85 l.13)', () => {
    const c = froid();
    expect([avantages(c, 'calme', LDB), jouer(c, { op: 'condition', id: { id: 'surpris' } }, LDB), jouer(c, { op: 'removeCondition', id: { id: 'surpris' }, value: 1 }, LDB)]).toEqual([0, 1, 0]);
  });
});

describe('Stout-hearted (CRB 021 l.624)', () => {
  const vaillant = () => porteur({ talents: [{ talentId: 'coeur-vaillant', times: 1 }] });
  it('le premier gain de Brisé de la rencontre compte un pion de moins, les suivants non', () => {
    const c = vaillant();
    expect([jouer(c, { op: 'condition', id: { id: 'brise' }, value: 2 }, CRB), jouer(c, { op: 'condition', id: { id: 'brise' }, value: 2 }, CRB)]).toEqual([1, 3]);
  });
  it('témoin 4e : tous les pions gagnés (LDB 10 « Cœur vaillant »)', () => {
    expect(jouer(vaillant(), { op: 'condition', id: { id: 'brise' }, value: 2 }, LDB)).toBe(2);
  });
});

describe('Frightening (CRB 021 l.290)', () => {
  const effrayant = (size: Combatant['size'], times = 1) => porteur({ size, talents: [{ talentId: 'effrayant', times }] });
  it('Peur 1, ou 2 si le porteur est Grand', () => {
    expect([talentFearIndice(effrayant('moyenne'), CRB), talentFearIndice(effrayant('grande'), CRB)]).toEqual([1, 2]);
  });
  it('témoin 4e : l’Indice est le nombre de fois que le Talent est pris (LDB 10 « Effrayant »)', () => {
    expect(talentFearIndice(effrayant('moyenne', 2), LDB)).toBe(2);
  });
});

describe('Battle Rage (CRB 021 l.59)', () => {
  const rage = () => porteur({ talents: [{ talentId: 'controle-de-la-frenesie', times: 1 }] });
  it('entre en Frénésie sans Test et n’en sort pas Exténué ; témoin 4e : non (LDB 10 « Contrôle de la Frénésie »)', () => {
    expect([frenesieMaitrisee(rage(), CRB), frenesieMaitrisee(rage(), LDB)]).toEqual([true, false]);
  });
});

describe('Flagellant (CRB 021 l.274)', () => {
  const flagellant = () => porteur({ talents: [{ talentId: 'flagellant', times: 1 }], traumas: [{ label: 'Séquelle', location: 'corps', ops: [{ op: 'charMod', characteristic: 'force', mod: -10 }] } as never] });
  it('les pénalités des Blessures critiques hors amputation sont ignorées ; témoin 4e : subies (LDB 10 « Flagellant »)', () => {
    const c = flagellant();
    expect([effectiveChar(c, 'force', CRB) - effectiveChar(c, 'force', LDB)]).toEqual([10]);
  });
});
