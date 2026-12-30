/**
 * L'issue qu'un passif donne à un Test sans toucher à son dé (`issueDuTest`), et la Difficulté que des crans ne passent pas
 * (`testMod.jusqua`), aux deux cœurs. LDB 43 l.162 ; VDM 57 l.125 ; VDM 27 l.68-76 ; DSLF 019 l.53 ; ISS 15 l.19
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { apportsDeLaFiche, modulationDeLaFiche } from './apportsDeLaFiche';
import { combattantDeTest } from './combattantDeTest.testkit';
import { cransPassifs } from './porteeDUnTest';
import { spellOps } from './flowCore';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { cibleDuTest, evaluateTest, type JetDeTest } from './tests';
import { probabiliteDeReussite } from './probabilitesDeTest';
import { bibliothequeDe, composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { getTestPolicy } from './testPolicy';
import type { Combatant, Difficulty } from './types';

const ldb = catalogueAvec({});
const crb = composer(bibliothequeDe(ldb), { coeur: '5e', regles: {} });
const porte = (cat: Catalogue, ...ops: object[]): Combatant => {
  const c = combattantDeTest({ id: 'h', label: 'h', characteristics: { agilite: 40, 'capacite-de-combat': 40 } });
  applyOps(c, ops as GameOp[], { auteurId: null, idNeuf: idsDeTest, label: 'Sort de fixture', defaultDurationRounds: 3, now: 0, catalogue: cat });
  return c;
};
const SAUT: Omit<JetDeTest, 'porteur' | 'teste'> & { teste: { skill: { id: string } } } = { teste: { skill: { id: 'athletisme' } }, contexte: 'saut' };
/** L'issue du dé `de` de `c` au Test `jet`, de cible 40. */
const issue = (cat: Catalogue, c: Combatant, de: number, jet = SAUT) => {
  const { success, sl, roll } = evaluateTest(de, apportsDeLaFiche(c, jet as never, cibleDuTest(40, undefined, 0, getTestPolicy(cat)), cat).cible, undefined, getTestPolicy(cat), cat);
  return [success, sl, roll];
};
const PLANCHER = { op: 'issueDuTest', skills: [{ id: 'athletisme' }], contexte: 'saut', plancher: 0 };

describe.each([['4e', ldb], ['5e', crb]] as const)('`issueDuTest` au cœur %s', (coeur, cat) => {
  it('sous un plancher, −3 DR devient une réussite à 0, +1 reste +1, le dé inchangé', () => {
    const c = porte(cat, PLANCHER);
    expect([issue(cat, porte(cat), 72), issue(cat, c, 72), issue(cat, c, 32)]).toEqual([[false, -3, 72], [true, 0, 72], [true, 1, 32]]);
  });

  it('hors de sa Compétence ou de son contexte, il se tait', () => {
    const c = porte(cat, PLANCHER);
    expect([issue(cat, c, 72, { ...SAUT, contexte: 'course' }), issue(cat, c, 72, { ...SAUT, teste: { skill: { id: 'escalade' } } })].map(([ok]) => ok)).toEqual([false, false]);
  });

  it('« Compréhension parfaite » : toute langue se comprend, un Test de Langue raté réussit à 0 DR, l’incantation non (VDM 27 l.76)', () => {
    const c = porte(cat, ...spellOps(entreeDe('spells', 'comprehension-parfaite', cat)!.effects, 'caster'));
    const langue = (contexte?: 'incantation') => issue(cat, c, 72, { teste: { skill: { id: 'langue' } }, ...(contexte ? { contexte } : {}) } as never).slice(0, 2);
    expect([c.activeEffects?.some((e) => e.effectId === 'toutes-les-langues'), langue(), langue('incantation')]).toEqual([true, [true, 0], [false, -3]]);
  });

  it('une réussite et un échec prennent le palier dit, un DR plus fort reste (DSLF 019 l.53)', () => {
    const c = porte(cat, { op: 'issueDuTest', reussite: 'stupefiant', echec: 'impressionnant' });
    const { stupefiant, impressionnant } = getTestPolicy(cat).paliers;
    expect([issue(cat, c, 32), issue(cat, c, 52), issue(cat, c, 95)].map((x) => x.slice(0, 2))).toEqual([[true, stupefiant], [false, -impressionnant], [false, -5]]);
    expect(coeur === '4e' ? 6 : 5).toBe(stupefiant);
  });

  it('les chances du Test le comptent', () => {
    const chances = (c: Combatant) => {
      const { cible } = apportsDeLaFiche(c, SAUT as never, cibleDuTest(40, undefined, 0, getTestPolicy(cat)), cat);
      return probabiliteDeReussite(cible, getTestPolicy(cat), cat, modulationDeLaFiche(c, SAUT as never, cible, cat) ?? undefined);
    };
    expect(chances(porte(cat))).toBeLessThan(0.5);
    expect(chances(porte(cat, PLANCHER))).toBe(1);
  });
});

it('l’Empoignade se tait à toute autre attaque (VDM 57 l.125)', () => {
  const c = porte(ldb, { op: 'issueDuTest', attaque: 'empoignade', plancher: 0 });
  expect(issue(ldb, c, 72, { teste: { skill: { id: 'corps-a-corps' } }, attaque: { mode: 'melee', contre: 'x' } } as never)[0]).toBe(false);
});

it('une issue vide, ou un échec sous un plancher, se refuse', () => {
  const refuse = (o: object) => gameOpSchema.safeParse({ op: 'issueDuTest', ...o }).success;
  expect([refuse({}), refuse({ plancher: 0, echec: 'normal' }), refuse({ plancher: 0 }), refuse({ reussite: 'stupefiant', usage: 'auChoix' })]).toEqual([false, false, true, true]);
});

describe('`testMod.jusqua` : la Difficulté que des crans ne passent pas (ISS 15 l.19)', () => {
  const montant = (difficulte: Difficulty, amount: number) => cransPassifs(porte(ldb, { op: 'testMod', unite: 'cran', amount, jusqua: 'accessible' }), { skill: { id: 'survie-en-exterieur' } }, difficulte, ldb)
    .reduce((n, l) => n + ('value' in l ? l.value : 0), 0);
  it.each([
    ['tresDifficile', 2, 20], ['intermediaire', 2, 20], ['accessible', 2, 0], ['facile', 1, 0], ['tresFacile', -5, -40],
  ] as const)('%s, %i cran(s) : %i', (difficulte, crans, attendu) => { expect(montant(difficulte, crans)).toBe(attendu); });
  it('elle ne borne que des crans', () => {
    expect(gameOpSchema.safeParse({ op: 'testMod', amount: 10, jusqua: 'accessible' }).success).toBe(false);
  });
});
