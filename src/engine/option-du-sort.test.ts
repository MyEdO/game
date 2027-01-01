/**
 * L'option « par +N DR » d'un Sort lit les DR que le lanceur lui alloue (`OpsCtx.drDOption`), une formule « + DR » le DR du
 * Test : chaque canal d'échelle, le palier `slThreshold`, les crans offerts et la clause unique du schéma.
 * LDB 47 l.17 ; LDB 42 l.13 ; CRB 070 l.75-77
 */
import { describe, expect, it } from 'vitest';
import { AUX_ARMES_DE_TEST, catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { entree as sortSchema } from '../data/schemas/defs/magie/spells';
import { combatConditionCtx } from '../noyau/combat/flowEval';
import { combattantDeTest } from './combattantDeTest.testkit';
import { resoudreFlowTest } from './decisionDuTest';
import { evalCondition } from './conditionsDuFlux';
import { type FlowTest } from './flowCore';
import { slBonus } from './formule';
import { idsDeTest } from './idsDeTest.testkit';
import { issueDeMarge } from './issueDeTest';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { cransDOption, overcastAxesFor, type OvercastSpell } from './overcast';
import type { Combatant } from './types';

const source = { book: 'livre-de-base', page: 1 };
const cat = catalogueDeTest({ 'etats.json': [{ id: 'aveugle', type: 'etats', label: 'Aveugle', source, marqueCouleur: '#808080' }] });
const ALLOUES = [[0, 0], [1, 0], [2, 1], [4, 2], [5, 2]] as const;

/** Le DR du Test (9) et celui d'Incantation (7) restent là : seule l'allocation compte. */
const ctx = (drDOption: number | undefined, plus: Partial<OpsCtx> = {}): OpsCtx =>
  ({ catalogue: cat, auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(9), drDIncantation: 7, ...(drDOption === undefined ? {} : { drDOption }), ...plus });
const porteur = (p: Partial<Combatant> = {}) => combattantDeTest({ id: 'c', label: 'C', camp: 'ennemis', pos: { x: 0, y: 0 }, ...p });
const jouer = (op: GameOp, drDOption: number, p: Partial<Combatant> = {}, plus: Partial<OpsCtx> = {}): Combatant => {
  const c = porteur(p);
  applyOps(c, [op], ctx(drDOption, plus));
  return c;
};
const PAR_2 = { every: 2, amount: 1, de: 'option' } as const;

describe('Option du Sort — chaque canal lit les DR alloués', () => {
  it.each(ALLOUES)('slBonus : %i DR alloués, %i cran(s)', (dr, crans) => {
    expect(slBonus({ issue: issueDeMarge(9), drDIncantation: 7, drDOption: dr }, PAR_2)).toBe(crans);
  });

  it('hors d’un lancer, la lecture lève', () => {
    expect(() => slBonus({ issue: issueDeMarge(9), drDIncantation: 7 }, PAR_2)).toThrow(/OpsCtx\.drDOption/);
    expect(() => evalCondition({ kind: 'slThreshold', op: '>=', value: 2, de: 'option' }, { flags: {}, gameTime: 0, issue: issueDeMarge(9) }, cat)).toThrow(/OpsCtx\.drDOption/);
  });

  it.each(ALLOUES)('valueParDR (État) : %i DR, +%i pion(s)', (dr, crans) => {
    const c = jouer({ op: 'condition', id: { id: 'aveugle' }, value: 1, valueParDR: PAR_2 }, dr);
    expect(c.conditions.find((e) => e.id === 'aveugle')?.value).toBe(1 + crans);
  });

  it.each(ALLOUES)('parDR (Blessures) : %i DR, +%i', (dr, crans) => {
    const c = jouer({ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true, parDR: PAR_2 }, dr);
    expect(c.wounds.max - c.wounds.current).toBe(1 + crans);
  });

  it.each(ALLOUES)('countParDR (maladies guéries) : %i DR, +%i', (dr, crans) => {
    const maladies = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, label: id, minutesLeft: 99, symptoms: [] }));
    const c = jouer({ op: 'cureDisease', count: 1, countParDR: PAR_2 }, dr, { diseases: maladies as never });
    expect(c.diseases).toHaveLength(4 - crans);
  });

  it.each(ALLOUES)('indiceParDR (Trait) : %i DR, Indice +%i', (dr, crans) => {
    const c = jouer({ op: 'grantTrait', trait: { id: 'peur', value: 1 }, indiceParDR: PAR_2 }, dr);
    expect(c.liveTraits?.find((t) => t.id === 'peur')?.value).toBe(1 + crans);
  });

  it.each(ALLOUES)('formule (poussée, téléportation) : %i DR, +%i × 3 m', (dr, crans) => {
    const metres: number[] = [];
    const crochets = {
      onPoussee: (_o: unknown, m: number) => { metres.push(m); return { parcourus: 0, heurte: null, entrees: [] }; },
      onTeleportation: (_o: unknown, m: number) => { metres.push(m); return []; },
    } as unknown as Partial<OpsCtx>;
    const parDR = { every: 2, formule: 3, de: 'option' } as const;
    jouer({ op: 'push', metres: 4, parDR }, dr, {}, crochets);
    jouer({ op: 'teleport', metres: 4, parDR }, dr, {}, crochets);
    expect(metres).toEqual([4 + 3 * crans, 4 + 3 * crans]);
  });

  it.each(ALLOUES)('formule (castWard) : %i DR, +%i × 4 m', (dr, crans) => {
    const c = jouer({ op: 'castWard', radiusM: 4, mod: -20, parDR: { every: 2, formule: 4, de: 'option' } }, dr);
    expect(c.activeEffects?.[0].castWard).toEqual({ radiusM: 4 + 4 * crans, mod: -20 });
  });

  it.each([[0, 'intermediaire'], [2, 'complexe'], [3, 'complexe'], [4, 'difficile']])('slThreshold d’un difficultyBy : %i DR, %s (LDB 47 l.388)', (dr, difficulte) => {
    const palier = (value: number, difficulty: string) => ({ when: { kind: 'slThreshold', op: '>=', value, de: 'option' }, difficulty });
    const test = { characteristic: 'dexterite', difficulty: 'intermediaire', difficultyBy: [palier(4, 'difficile'), palier(2, 'complexe')] } as FlowTest;
    const c = porteur();
    expect(resoudreFlowTest(test, { cc: combatConditionCtx(c, ctx(dr)), sujet: c, catalogue: cat })).toMatchObject({ difficulty: difficulte });
  });

  it('une formule « + DR » et une échelle sans `de` gardent le DR du Test', () => {
    const c = jouer({ op: 'wounds', amount: { sum: [1, { dr: true }] }, ignoreTB: true, ignoreAP: true }, 0);
    expect(c.wounds.max - c.wounds.current).toBe(Math.min(c.wounds.max, 10));
    expect(slBonus(ctx(0), { every: 1, amount: 1 })).toBe(9);
    expect(slBonus(ctx(0), { every: 1, amount: 1, de: 'incantation' })).toBe(7);
  });
});

const effet = (ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
const echelle = (every: number, de?: 'option') => ({ op: 'heal', amount: 1, parDR: { every, amount: 1, ...(de ? { de } : {}) } });
const palier = (value: number, op = '>=') => ({ kind: 'si', condition: { kind: 'slThreshold', op, value, de: 'option' }, alors: effet([{ op: 'heal', amount: 1 }]) });

describe('cransDOption — les crans que la donnée porte', () => {
  const sort = (effects: object): OvercastSpell => ({ famille: 'arcane', effects: effects as OvercastSpell['effects'] });
  it('les multiples de l’intervalle, ou les valeurs des paliers, dans le surplus', () => {
    expect(cransDOption(sort(effet([echelle(3, 'option')])), 7, cat)).toEqual([3, 6]);
    expect(cransDOption(sort({ kind: 'sequence', etapes: [palier(8), palier(4)] }), 9, cat)).toEqual([4, 8]);
    expect(cransDOption(sort({ kind: 'sequence', etapes: [palier(8), palier(4)] }), 7, cat)).toEqual([4]);
    expect(cransDOption(sort(effet([echelle(2)])), 9, cat)).toEqual([]);
  });

  it('l’axe s’ouvre sur la donnée du Sort, celle de la table qu’il tire comprise', () => {
    const table = { id: 'table-a-option', type: 'tables', kind: 'tiree', label: 'T', die: { n: 1, sides: 10 }, source: { book: 'livre-de-base', page: 1 },
      entries: [{ id: 'nord', min: 1, max: 10, label: 'N', ops: [{ op: 'push', metres: 2, direction: 'N', parDR: { every: 2, formule: 2, de: 'option' } }] }] };
    const avecTable = catalogueDeTest({ 'tables.json': [table] as never });
    const tire = sort(effet([{ op: 'rollTable', table: { id: table.id } }]));
    expect(overcastAxesFor(tire, false, avecTable)).toEqual(['option']);
    expect(cransDOption(tire, 5, avecTable)).toEqual([2, 4]);
    expect(overcastAxesFor(sort(effet([echelle(2)])), false, cat)).toEqual([]);
    expect(overcastAxesFor({ ...sort(effet([echelle(2, 'option')])), famille: 'invocation' }, false, cat)).toEqual(['option']);
  });
});

describe('Une seule clause d’option par Sort (LDB 47 l.17)', () => {
  const livreDuJuge = { ...AUX_ARMES_DE_TEST, 'books.json': [{ ...AUX_ARMES_DE_TEST['books.json'][0], id: 'livre-de-base', abbr: 'LDB' }] };
  const livreJuge = catalogueDeTest(livreDuJuge);
  const lire = (effects: unknown, champs: object = {}, cat = livreJuge) => parserSousCatalogue(sortSchema, {
    id: 's', type: 'spells', label: 'S', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: null,
    duration: { kind: 'instant' }, desc: 'Prose de test.', source, effects, ...champs,
  }, cat).error?.issues.map((i) => i.message) ?? [];
  it('admet une échelle répétée au même intervalle et les paliers d’une clause', () => {
    expect(lire(effet([echelle(2, 'option'), echelle(2, 'option'), echelle(1)]))).toEqual([]);
    expect(lire({ kind: 'sequence', etapes: [palier(4), palier(8)] })).toEqual([]);
  });
  it('compte la clause des tables que le Sort tire', () => {
    const table = (every: number) => ({ id: 'table-a-option', type: 'tables', kind: 'tiree', label: 'T', die: { n: 1, sides: 10 }, source,
      entries: [{ id: 'nord', min: 1, max: 10, label: 'N', ops: [{ op: 'push', metres: 2, direction: 'N', parDR: { every, formule: 2, de: 'option' } }] }] });
    const sous = (every: number) => catalogueDeTest({ ...livreDuJuge, 'tables.json': [table(every)] as never });
    const tireEtSoigne = effet([{ op: 'rollTable', table: { id: 'table-a-option' } }, echelle(2, 'option')]);
    expect(lire(tireEtSoigne, {}, sous(2))).toEqual([]);
    expect(lire(tireEtSoigne, {}, sous(3))).toEqual([expect.stringContaining('une seule clause d’option')]);
  });
  it('admet le palier du premier cran autour de son échelle, refuse tout autre à côté d’elle (VDM 27 l.65)', () => {
    const autour = (value: number, every: number) => ({ ...palier(value), alors: effet([echelle(every, 'option')]) });
    expect(lire(autour(1, 1))).toEqual([]);
    expect(cransDOption({ effects: autour(2, 2) as unknown as OvercastSpell['effects'] }, 5, cat)).toEqual([2, 4]);
    for (const refuse of [autour(4, 2), { kind: 'sequence', etapes: [autour(2, 2), palier(2)] }, { kind: 'sequence', etapes: [autour(1, 1), effet([echelle(2, 'option')])] }])
      expect(lire(refuse)).toEqual([expect.stringContaining('une seule clause d’option')]);
  });
  it('refuse deux intervalles, une échelle et un palier, un palier hors « >= »', () => {
    expect(lire(effet([echelle(2, 'option'), echelle(3, 'option')]))).toEqual([expect.stringContaining('une seule clause d’option')]);
    expect(lire({ kind: 'sequence', etapes: [effet([echelle(2, 'option')]), palier(4)] })).toEqual([expect.stringContaining('une seule clause d’option')]);
    expect(lire(palier(4, '<='))).toEqual([expect.stringContaining('« >= »')]);
  });
  it('des Dégâts par DR exigent un Projectile et l’option', () => {
    const vide = { kind: 'sequence', etapes: [] };
    const damageParDR = { every: 2, amount: 2, de: 'option' };
    expect(lire(vide, { missile: true, damage: 0, damageParDR })).toEqual([]);
    expect(lire(vide, { damageParDR })).toEqual([expect.stringContaining('Projectile magique')]);
    expect(lire(vide, { missile: true, damage: 0, damageParDR: { every: 2, amount: 2 } })).toEqual([expect.stringContaining('Projectile magique')]);
  });
});
