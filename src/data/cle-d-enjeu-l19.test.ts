/**
 * #2968 L19 — l'enjeu d'un jet n'a qu'une identité, son `id` (`stakes.json`, `schemas/defs/regles/stakes.ts`) :
 * `resolveStake` le résout à `{ dataset: cascade, kind: id }`, et `stakeRef` (`combatStakeRef` au
 * combat) ne prend que les ids de SA cascade. Fixtures : enjeu
 * résolu par son id, enjeu d'une autre famille refusé à la porte, clé inconnue refusée au typecheck, Test
 * d'équipage sans enjeu refusé au parse ; au document, ni valeurs calculées ni entrée à trous ou inconnue.
 */
import { resolveStake, stakeRef, combatStakeRef } from './schemas/catalogue/enjeuDeCascade';
import { describe, expect, it } from 'vitest';
import { STAKES } from './index';
import type { z } from 'zod';
import { catalogStakeSchema, flowTestSchema, stakeRefSchema } from './schemas/grammaire/mecanique/tests';
import { sceneFlowSchema } from './schemas/defs-scenes/effets';
import { EMPTY_FLOW } from '../engine/flowCore';
import tables from './tables.json';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

/** Les clés de CHAQUE membre d'une union. */
type ClesDe<T> = T extends unknown ? keyof T : never;
/** `true` seulement si `A` et `B` s'incluent MUTUELLEMENT ; sinon `= true` ne compile plus (gaté par le typecheck). */
type Eq<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
/** Le type SAISI d'un enjeu (#4234) : les clés qu'un document écrit, exactement. */
const enjeuSaisi: Eq<ClesDe<z.output<typeof stakeRefSchema>>, 'key' | 'authored' | 'source' | 'adapteDe'> = true;

const entree = (id: string) => STAKES.find((e) => e.id === id)!;

describe('L19 — un enjeu, une identité : son id', () => {
  it('chaque porte résout l’enjeu que son id nomme, son gabarit et son foyer', () => {
    expect(resolveStake(combatStakeRef('combat-fatigue', undefined, catalogueDuProcessus()), catalogueDuProcessus()).text).toBe(entree('combat-fatigue').template);
    expect(resolveStake(stakeRef('voyage', 'equipage-progression', undefined, catalogueDuProcessus()), catalogueDuProcessus()).rule).toEqual({ category: 'regles', id: 'test-equipage-progression' });
    expect(resolveStake(stakeRef('nuit', 'marche-forcee', undefined, catalogueDuProcessus()), catalogueDuProcessus()).text).toBe(entree('marche-forcee').template);
    expect(resolveStake(stakeRef('flux', 'course-test', undefined, catalogueDuProcessus()), catalogueDuProcessus()).text).toBe(entree('course-test').template);
    expect(combatStakeRef('combat-fatigue', undefined, catalogueDuProcessus()).key).toEqual({ dataset: 'combat', kind: 'combat-fatigue' });
  });

  it('une porte de famille refuse l’enjeu d’une autre famille', () => {
    // @ts-expect-error — `equipage-progression` est un enjeu de voyage
    expect(() => combatStakeRef('equipage-progression', undefined, catalogueDuProcessus())).toThrow(/aucune entrée d'enjeu/);
    // @ts-expect-error — `combat-fatigue` est un enjeu de combat
    expect(() => stakeRef('nuit', 'combat-fatigue', undefined, catalogueDuProcessus())).toThrow(/aucune entrée d'enjeu/);
    expect(() => resolveStake({ key: { dataset: 'voyage', kind: 'exposition-nocturne' } }, catalogueDuProcessus())).toThrow(/aucune entrée d'enjeu/);
  });

  it('une clé qui n’est l’id d’aucun enjeu est refusée au typecheck, puis à la construction', () => {
    // @ts-expect-error — `enjeu-inconnu` n'est l'id d'aucun enjeu de voyage
    expect(() => stakeRef('voyage', 'enjeu-inconnu', undefined, catalogueDuProcessus())).toThrow(/aucune entrée d'enjeu/);
  });

  it('un Test d’équipage de Flow nomme son enjeu : sans lui, il est refusé au parse', () => {
    const test = { crewTestType: 'affaler', difficulty: 'difficile' };
    const r = parserSousCatalogue(flowTestSchema, test, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toMatch(/Test d’équipage SANS enjeu/);
    expect(parserSousCatalogue(flowTestSchema, { ...test, stake: stakeRef('voyage', 'equipage-affaler', undefined, catalogueDuProcessus()) }, catalogueDuProcessus()).success).toBe(true);
  });

  it('un document authore la clé d’un enjeu au catalogue, jamais les valeurs de ses trous, que le flux calcule (#3606 M2e3)', () => {
    const test = { skill: { id: 'athletisme' }, difficulty: 'intermediaire' };
    const { key } = stakeRef('voyage', 'equipage-affaler', undefined, catalogueDuProcessus());
    const r = parserSousCatalogue(flowTestSchema, { ...test, stake: { key, values: { metres: 3 } } }, catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => [i.code, i.path.join('/'), 'keys' in i ? i.keys : []])).toEqual([['unrecognized_keys', 'stake', ['values']]]);
    expect(parserSousCatalogue(flowTestSchema, { ...test, stake: { key } }, catalogueDuProcessus()).success).toBe(true);
  });

  it('un document authore une clé de catalogue ou sa phrase, jamais l’enjeu dérivé du porteur, que le socle calcule (#4234, arbitrage #1262)', () => {
    const test = { skill: { id: 'athletisme' }, difficulty: 'intermediaire' };
    const r = parserSousCatalogue(flowTestSchema, { ...test, stake: { from: { kind: 'sort', id: 'fleche-de-feu' } } }, catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => [i.code, i.path.join('/')])).toEqual([['invalid_union', 'stake']]);
    expect(parserSousCatalogue(flowTestSchema, { ...test, stake: { authored: 'Ce qui se joue.' } }, catalogueDuProcessus()).success).toBe(true);
    expect(enjeuSaisi).toBe(true);
  });

  it('un document ne vise qu’une entrée d’enjeu qui existe et n’a aucun trou : le moteur seul les remplit (#3606 M2e3)', () => {
    const refus = (key: unknown) => {
      const r = parserSousCatalogue(catalogStakeSchema, { key }, catalogueDuProcessus());
      return r.success ? [] : r.error.issues.map((i) => [i.path.join('/'), i.message]);
    };
    expect(refus(combatStakeRef('saut-test', { values: { metres: 3 } }, catalogueDuProcessus()).key)).toEqual([['key', 'l’entrée d’enjeu « combat/saut-test » a des trous que seul le moteur remplit (metres) : un document ne peut pas la viser']]);
    expect(refus({ dataset: 'voyage', kind: 'enjeu-inconnu' })).toEqual([['key', 'aucune entrée d’enjeu « voyage/enjeu-inconnu »']]);
    expect(refus(stakeRef('voyage', 'equipage-affaler', undefined, catalogueDuProcessus()).key)).toEqual([]);
  });

  it('chaque enjeu au catalogue authoré par `tables.json` vise une entrée sans trou', () => {
    const cles: unknown[] = [];
    const visiter = (v: unknown): void => {
      if (Array.isArray(v)) v.forEach(visiter);
      else if (v && typeof v === 'object') {
        const o = v as Record<string, unknown>;
        if (o.stake && typeof o.stake === 'object' && 'key' in o.stake) cles.push(o.stake);
        Object.values(o).forEach(visiter);
      }
    };
    visiter(tables);
    expect(cles.length, 'le document authore des enjeux au catalogue').toBeGreaterThan(0);
    expect(cles.filter((c) => !parserSousCatalogue(catalogStakeSchema, c, catalogueDuProcessus()).success)).toEqual([]);
  });

  it('le Test d’un nœud de SCÈNE n’authore que la phrase de son enjeu : une clé du catalogue y est refusée au parse (#4056 E7)', () => {
    const noeud = (stake: unknown) => ({ kind: 'test', test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', stake }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW });
    const r = parserSousCatalogue(sceneFlowSchema, noeud({ key: stakeRef('voyage', 'equipage-affaler', undefined, catalogueDuProcessus()).key }), catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => [i.code, i.path.join('/')])).toEqual([['invalid_type', 'test/stake/authored'], ['unrecognized_keys', 'test/stake']]);
    expect(parserSousCatalogue(sceneFlowSchema, noeud({ authored: 'La corde tient-elle ?' }), catalogueDuProcessus()).success).toBe(true);
  });
});
