/**
 * La portée d'un modificateur de Test posé par un Sort : la partie adverse, le sens, l'autre partie, le contexte ; et ce
 * que lit une comparaison sur un acteur. LDB 46 l.122 ; LDB 47 l.210 ; VDM 27 l.175 ; VDM 51 l.310 ; ADE3 47 l.21
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { conditionDuTestSchema } from '../data/schemas/grammaire/mecanique/tests';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { buildActorView } from './actorView';
import { combattantDeTest } from './combattantDeTest.testkit';
import { combatTestPenalty, prochainesAttaquesConsommees } from './porteeDUnTest';
import { prochainsConsommes } from './prochainsModificateurs';
import { avecLeContexteDEtat } from './flowCore';
import { evalCondition, type CompareSubject } from './conditionsDuFlux';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { incomingTestLines } from './ops/passifs';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { testValue } from './skills';
import { contexteTenu } from './tests';
import { garanti } from '../lib/garanti';
import type { Combatant, ContexteDeTest } from './types';

const cat = catalogueAvec({});
const hero = (id = 'h', over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => combattantDeTest({ id, label: id, characteristics: { sociabilite: 40, initiative: 40 }, ...over });
const [SORT_A, SORT_B] = garanti(livreDe(cat)['spells.json'], 'spells.json', 'liste').filter((s) => s.ecole === 'Magie des Arcanes').map((s) => s.id);
const poser = (c: Combatant, op: object, id = SORT_A, ctx: Partial<OpsCtx> = {}): Combatant => {
  applyOps(c, [op as GameOp], { auteurId: null, idNeuf: idsDeTest, label: id, source: { kind: 'sort', id }, defaultDurationRounds: 3, now: 0, catalogue: cat, ...ctx } as OpsCtx);
  return c;
};

describe('`incomingTestMod` posé par un Sort (LDB 47 l.210)', () => {
  const PISTE = { op: 'incomingTestMod', skills: [{ id: 'pistage' }], amount: -30, environments: ['rural', 'sauvage'] };
  const subi = (c: Combatant, skill: string, milieu?: 'rural' | 'urbain') => {
    const { surLaCible, surLeDR } = incomingTestLines(c, { skill: { id: skill } }, milieu, cat);
    return [surLaCible.map((l) => l.value), surLeDR.map((l) => l.dr)];
  };

  it('le Pistage adverse perd 30 en milieu rural, rien en ville, et la Perception rien', () => {
    const c = poser(hero(), PISTE);
    expect([subi(c, 'pistage', 'rural'), subi(c, 'pistage', 'urbain'), subi(c, 'perception', 'rural')]).toEqual([[[-30], []], [[], []], [[], []]]);
  });

  it('en DR, il s’ajoute au DR ; sans Compétence, il pèse sur tout Test', () => {
    const c = poser(hero(), { op: 'incomingTestMod', amount: -2, unite: 'dr' });
    expect(subi(c, 'charme')).toEqual([[], [-2]]);
  });

  it('deux Sorts ne s’additionnent pas (LDB 46 l.122)', () => {
    const c = poser(poser(hero(), PISTE), { ...PISTE, amount: -10 }, SORT_B);
    expect(subi(c, 'pistage', 'rural')).toEqual([[-30], []]);
  });
});

describe('l’odorat d’un Test', () => {
  const malus = (sense: 'vue' | 'odorat' | undefined, skill: string) =>
    testValue(poser(hero(), { op: 'testMod', amount: -20, sense: 'odorat' }), { skill: { id: skill } }, sense, cat) - testValue(hero(), { skill: { id: skill } }, sense, cat);
  it('touche la Perception et le Pistage par l’odorat, pas le Test de vue', () => {
    expect([malus('odorat', 'perception'), malus('odorat', 'pistage'), malus('vue', 'perception'), malus('odorat', 'charme')]).toEqual([-20, -20, 0, 0]);
  });
});

describe('`testMod.quand` juge l’autre partie (VDM 51 l.310 ; ADE3 34 l.55)', () => {
  const OP = { op: 'testMod', amount: 20, skills: [{ id: 'charme' }], when: { kind: 'interlocuteur', cibleDuSort: true } };
  const face = (c: Combatant, autre?: string) => testValue(c, { skill: { id: 'charme' }, ...(autre ? { adversaire: hero(autre) } : {}) }, undefined, cat);

  it('le bonus vaut contre la cible du Sort, pas contre un tiers ni sans autre partie', () => {
    const [nu, c] = [hero(), poser(hero(), OP, SORT_A, { victime: hero('cible') })];
    expect(['cible', 'tiers', undefined].map((id) => face(c, id) - face(nu, id))).toEqual([20, 0, 0]);
  });

  it('l’id figé reste après un aller-retour en JSON', () => {
    const c = JSON.parse(JSON.stringify(poser(hero(), OP, SORT_A, { victime: hero('cible') }))) as Combatant;
    expect(c.activeEffects?.[0].passive).toEqual([{ ...OP, when: { kind: 'interlocuteur', cibleDuSort: 'cible' } }]);
    expect(face(c, 'cible') - face(c, 'tiers')).toBe(20);
  });

  it('le sens d’une combinaison est gardé, et une pose sans cible lève', () => {
    const c = poser(hero(), { ...OP, when: { kind: 'not', of: OP.when } }, SORT_A, { victime: hero('cible') });
    expect(face(c, 'tiers') - face(c, 'cible')).toBe(20);
    expect(() => poser(hero(), OP)).toThrow(/cibleDuSort/);
  });

  it('la donnée nomme des Groupes ou la cible du Sort, jamais les deux ni aucun', () => {
    const lu = (c: object) => jugerSousCatalogue(cat, () => conditionDuTestSchema.safeParse({ kind: 'interlocuteur', ...c }).success);
    expect([{ cibleDuSort: true }, { groupes: ['humain'] }, {}, { cibleDuSort: true, groupes: ['humain'] }].map(lu)).toEqual([true, true, false, false]);
  });
});

describe('le contexte d’un Test', () => {
  const pose = (id: string) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id } }] } });
  const rien = { kind: 'sequence', etapes: [] };
  const contexte = (echec: unknown) => avecLeContexteDEtat({ test: {} as { contexte?: ContexteDeTest }, reussite: rien, echec }, cat).test.contexte;

  it('un échec qui pose un État dont on se libère contre sa source est une entrave (VDM 69 l.237), un autre un État', () => {
    expect([contexte(pose('empetre')), contexte(pose('extenue'))]).toEqual(['empetre', 'etat']);
  });

  it('une entrave est aussi un État, une influence un Test opposé, jamais l’inverse', () => {
    const tenu = (vise: ContexteDeTest, contexte: ContexteDeTest) => contexteTenu(vise, { contexte }, cat);
    expect([tenu('etat', 'empetre'), tenu('oppose', 'influence'), tenu('empetre', 'etat'), tenu('influence', 'oppose')]).toEqual([true, true, false, false]);
  });

  it.each(['influence', 'localiser', 'empetre', 'frenesie', 'secondeVue', 'lieuxMagiques', 'pisteDeBlesse', 'veracite'] as const)('un bonus borné à `%s` ne pèse que là', (vise) => {
    const c = poser(hero(), { op: 'testMod', amount: 10, contexte: vise });
    expect([{ contexte: vise }, {}].map((q) => combatTestPenalty(c, { skill: { id: 'perception' }, ...q }, cat))).toEqual([10, 0]);
  });
});

describe('le modificateur du prochain jet (VDM 45 l.204)', () => {
  it('le Test de sa portée le désigne, un autre non', () => {
    const c = poser(hero(), { op: 'testMod', amount: 20, skills: [{ id: 'charme' }], usage: 'prochain' });
    const eteints = (skill: string) => prochainsConsommes(c, { porteur: 'h', teste: { skill: { id: skill } } } as never, cat).length;
    expect([eteints('charme'), eteints('calme')]).toEqual([1, 0]);
    expect(prochainsConsommes(poser(hero(), { op: 'testMod', amount: 20 }), { porteur: 'h', teste: { skill: { id: 'charme' } } } as never, cat)).toEqual([]);
  });

  it('l’attaque de sa portée le désigne sur la cible', () => {
    const c = poser(hero(), { op: 'incomingAttackMod', mode: 'melee', amount: 20, usage: 'prochain' });
    expect((['melee', 'distance'] as const).map((mode) => prochainesAttaquesConsommees(c, null, mode, undefined, cat).length)).toEqual([1, 0]);
  });
});

it('`auChoix` se joue en pourcentage ou en DR, jamais en cran', () => {
  const lu = (unite?: string) => jugerSousCatalogue(cat, () => gameOpSchema.safeParse({ op: 'testMod', amount: 1, usage: 'auChoix', ...(unite ? { unite } : {}) }).success);
  expect([lu(), lu('dr'), lu('cran')]).toEqual([true, true, false]);
});

describe('un même `effet` ne se pose qu’une fois', () => {
  it('la seconde pose remplace la première', () => {
    const op = { op: 'testMod', amount: 20, usage: 'prochain', effet: 'battue' };
    expect(poser(poser(hero(), op), { ...op, amount: 10 }).activeEffects?.map((e) => e.passive?.map((o) => (o as { amount: number }).amount))).toEqual([[10]]);
  });
});

describe('ce que lit une comparaison sur l’acteur', () => {
  const lire = (c: Combatant, subject: CompareSubject, value: number) => evalCondition({ kind: 'compare', subject, op: '==', value } as never, { target: buildActorView(c, cat) } as never, cat);

  it.each([['corruption', { corruption: 3 }, 3], ['peche', { sinPoints: 2 }, 2], ['destin', { fate: 4 }, 4]] as const)('`%s`', (field, over, attendu) => {
    expect(lire(hero('h', over as never), { who: 'target', field }, attendu)).toBe(true);
    expect(lire(hero('h', { fate: 0 }), { who: 'target', field }, attendu)).toBe(false);
  });

  it('le rang de l’Échelon de Statut, rien sans Carrière (DSLF 024 l.13)', () => {
    const niveau = (tier: 'bronze' | 'argent' | 'or') => garanti(garanti(livreDe(cat)['careerLevels.json'], 'careerLevels.json', 'liste').find((n) => n.niveau === 1 && n.statut?.tier === tier), tier, 'niveau de Carrière');
    const rang = (c: Combatant) => ([0, 1, 2] as const).map((n) => lire(c, { who: 'target', field: 'echelonDeStatut' }, n));
    expect((['bronze', 'argent', 'or'] as const).map((tier) => rang(hero('h', { career: niveau(tier).carriere!.id, careerLevel: 1 })))).toEqual([[true, false, false], [false, true, false], [false, false, true]]);
    expect(rang(hero())).toEqual([false, false, false]);
  });

  it('les pions d’un État, la somme de plusieurs, et de tous sous une liste vide (LDB 43 l.42)', () => {
    const c = hero('h', { conditions: [{ id: 'extenue', value: 2 }, { id: 'aveugle', value: 1 }, { id: 'sonne', value: 1 }] });
    const pions = (condition: string | string[], n: number) => lire(c, { who: 'target', etat: condition }, n);
    expect([pions('extenue', 2), pions(['extenue', 'aveugle'], 3), pions([], 4)]).toEqual([true, true, true]);
  });
});
