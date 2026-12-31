import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { passifsDe } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { attackModifiers } from './modificateursDAttaque';
import { combattantDeTest } from './combattantDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from './competencesDeTest.testkit';
import { drDesEffets, drPassifs } from './porteeDUnTest';
import { effectiveChar } from './characteristics';
import { effectiveMovement } from './encumbrance';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { testValue } from './skills';
import type { Combatant, Weapon } from './types';

const source = { book: 'livre-de-base', page: 238 } as const;
const sort = (id: string) => ({
  id, type: 'spells' as const, label: id, ecole: 'Magie des Arcanes', famille: 'arcane' as const, subType: null, cn: 4, commun: true as const,
  range: { kind: 'distance' as const, value: 6, unite: 'm' as const }, target: { kind: 'count' as const, n: 1 }, duration: { kind: 'rounds' as const, value: 3 }, desc: '', source,
});
const CAT = catalogueDeTest({ ...LIVRE_DES_COMPETENCES, 'spells.json': [sort('sort-a'), sort('sort-b')] });
const CAT_5E = catalogueDeTest({ ...livreDe(CAT), coeur: '5e', 'traits.json': [{ id: 'trait-a', type: 'traits', label: 'Trait A', source }] });

const TALENT = 'talent-de-fixture';
const CAT_ENTIER = catalogueAvec({ 'talents.json': [{ id: TALENT, type: 'talents', label: 'Talent de fixture', source, max: 3, test: null }] });

const hero = (p: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id: 'h', label: 'H', characteristics: { force: 40, endurance: 40, sociabilite: 40, initiative: 40 }, ...p });
const poser = (c: Combatant, ops: GameOp[], id = 'sort-a', ctx: Partial<OpsCtx> = {}, cat = CAT) =>
  applyOps(c, ops, { auteurId: null, idNeuf: idsDeTest, label: id, source: { kind: 'sort', id }, defaultDurationRounds: 3, now: 0, catalogue: cat, ...ctx } as OpsCtx);
const DR_FOIS_DIX = { times: { of: { dr: 'incantation' }, facteur: 10 } } as const;

describe('la quantité d’un modificateur de Sort se fige à la pose', () => {
  it('`testMod.amount` lit le DR de l’incantation, une fois', () => {
    const c = hero();
    const nu = testValue(c, { skill: { id: 'charme' } }, undefined, CAT);
    poser(c, [{ op: 'testMod', amount: DR_FOIS_DIX } as GameOp], 'sort-a', { drDIncantation: 3 });
    expect(testValue(c, { skill: { id: 'charme' } }, undefined, CAT) - nu).toBe(30);
    expect(c.activeEffects?.[0].testMod).toBe(30);
  });

  it('un `testMod` restreint porte dans son passif le nombre figé', () => {
    const c = hero();
    poser(c, [{ op: 'testMod', amount: DR_FOIS_DIX, skills: [{ id: 'charme' }] } as GameOp], 'sort-a', { drDIncantation: 2 });
    expect(c.activeEffects?.[0].passive).toEqual([{ op: 'testMod', amount: 20, skills: [{ id: 'charme' }] }]);
  });

  it('`charMod.max` arrête la hausse au plafond, sans ramener une valeur déjà au-delà', () => {
    const op = { op: 'charMod', characteristic: 'force', mod: 40, max: 100 } as GameOp;
    const pose = (force: number) => { const c = hero({ characteristics: { force } }); poser(c, [op]); return effectiveChar(c, 'force', CAT); };
    expect([pose(40), pose(75), pose(110)]).toEqual([80, 100, 110]);
  });

  it('`charMod.min` arrête la baisse au plancher, sans relever une valeur plus basse', () => {
    const op = { op: 'charMod', characteristic: 'force', mod: -30, min: 10 } as GameOp;
    const pose = (force: number) => { const c = hero({ characteristics: { force } }); poser(c, [op]); return effectiveChar(c, 'force', CAT); };
    expect([pose(50), pose(25), pose(7)]).toEqual([20, 10, 7]);
  });

  it('`moveMod.max` borne le Mouvement obtenu', () => {
    const c = hero({ movement: 4 });
    poser(c, [{ op: 'moveMod', mod: 5, max: 7 } as GameOp], 'sort-a', {}, CAT_ENTIER);
    expect(effectiveMovement(c, CAT_ENTIER)).toBe(7);
  });

  it('`grantTalent.enPlus` nul ne pose rien, positif pose son nombre', () => {
    const op = { op: 'grantTalent', talent: { id: 'veinard' }, enPlus: { dr: 'incantation' } } as unknown as GameOp;
    const [zero, deux] = [hero(), hero()];
    poser(zero, [op], 'sort-a', { drDIncantation: 0 });
    poser(deux, [op], 'sort-a', { drDIncantation: 2 });
    expect(zero.activeEffects ?? []).toEqual([]);
    expect(deux.activeEffects?.map((e) => e.grantedTalent?.enPlus)).toEqual([2]);
  });
});

describe('une liste passive porte ses quantités en nombre', () => {
  const lue = (op: object) => jugerSousCatalogue(CAT_ENTIER, () => passifsDe().safeParse([op]).success);
  it.each([
    ['testMod', { op: 'testMod', amount: 10 }, { op: 'testMod', amount: DR_FOIS_DIX }],
    ['charMod', { op: 'charMod', characteristic: 'force', mod: 10 }, { op: 'charMod', characteristic: 'force', mod: DR_FOIS_DIX }],
    ['grantTalent', { op: 'grantTalent', talent: { id: TALENT }, enPlus: 1 }, { op: 'grantTalent', talent: { id: TALENT }, enPlus: DR_FOIS_DIX }],
  ])('`%s` admet un nombre, refuse une Formule', (_, nombre, formule) => {
    expect([lue(nombre), lue(formule)]).toEqual([true, false]);
  });
});

describe('deux Sorts qui donnent des DR au même Test ne s’additionnent pas (LDB 46 l.122)', () => {
  const global = (amount: number) => ({ op: 'testMod', amount, unite: 'dr' }) as GameOp;
  const borne = (amount: number) => ({ op: 'testMod', amount, unite: 'dr', skills: [{ id: 'charme' }] }) as GameOp;
  const drs = (c: Combatant, skill: string) => [...drDesEffets(c, { skill: { id: skill } }, CAT_5E), ...drPassifs(c, { skill: { id: skill } }, CAT_5E)].map((l) => l.dr);
  const avec = (a: GameOp, b: GameOp) => { const c = hero(); poser(c, [a], 'sort-a', {}, CAT_5E); poser(c, [b], 'sort-b', {}, CAT_5E); return c; };

  it('le meilleur des deux vaut, qu’il soit global ou borné à la Compétence', () => {
    expect(drs(avec(global(1), borne(3)), 'charme')).toEqual([3]);
    expect(drs(avec(global(3), borne(1)), 'charme')).toEqual([3]);
    expect(drs(avec(global(2), borne(2)), 'charme')).toEqual([2]);
  });

  it('la pire pénalité d’aura de Sort vaut seule, et s’ajoute à celle d’une aura de Trait (LDB 85 l.262)', () => {
    const aura = (category: 'traits' | 'spells', id: string) => ({ op: { op: 'testMod', amount: -2, unite: 'dr' }, src: { category, id } });
    const sous = (...auras: unknown[]) => { const c = hero(); c.passifsProjetes = auras as never; return drs(c, 'charme'); };
    expect(sous(aura('spells', 'sort-a'), aura('spells', 'sort-b'))).toEqual([-2]);
    expect(sous(aura('spells', 'sort-a'), aura('traits', 'trait-a'))).toEqual([-2, -2]);
  });

  it('un bonus et une pénalité restent tous deux, et le global seul vaut hors de la Compétence', () => {
    expect(drs(avec(global(-1), borne(3)), 'charme').sort()).toEqual([-1, 3]);
    expect(drs(avec(global(1), borne(3)), 'calme')).toEqual([1]);
  });

  it('un DR global compte au Test d’attaque', () => {
    const c = hero();
    const epee: Weapon = { id: 'epee', label: 'Épée', kind: 'melee', damage: { plusSB: 4 }, qualities: [] } as unknown as Weapon;
    const nus = attackModifiers(c, null, epee, { kind: 'melee' }, CAT_5E).modsDR.length;
    poser(c, [global(2)], 'sort-a', {}, CAT_5E);
    expect(attackModifiers(c, null, epee, { kind: 'melee' }, CAT_5E).modsDR.slice(nus).map((l) => l.dr)).toEqual([2]);
  });
});
