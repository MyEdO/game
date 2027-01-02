/**
 * Un Sort qui vise une structure ou un bâtiment : la porte s'abat, le bâtiment s'effondre sur ceux qu'il tient, et ce qui est
 * fortifié ne cède qu'au DR qu'il exige. Lustria 53 l.151-165 ; DSLF 079 l.13 ; AA 77 l.35
 */
import { describe, expect, it } from 'vitest';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { castTargetBlock } from './combat/incantation';
import { etatDeTourNeuf } from './combat/tour';
import { structureIsDown, type Scene, type WallSeg } from './monde/scene';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { idDeLaStructure, structureCombatant } from '../engine/structures';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { effetsDeSortSchema } from '../data/schemas/grammaire/sort';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { humanizeCondition } from './codex/mots/conditions';
import type { CastResult } from '../engine/magic';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuProcessus();
const STRUCTURE = { kind: 'ouvrage', who: 'target', sortes: ['structure'] };
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
/** Une structure sans l'Atout Impénétrable s'effondre ; avec lui, à +6 DR seulement. */
const CEDE = { kind: 'any', of: [{ kind: 'not', of: { kind: 'has', who: 'target', what: 'trait', ref: { id: 'impenetrable-structure' } } }, { kind: 'slThreshold', op: '>=', value: 6, de: 'incantation' }] };
const ruine = (quoi: 'structure' | 'batiment') => sortDeTest(`ruine-${quoi}`, {
  range: { kind: 'meters', value: 60 }, target: { kind: 'decor', quoi: [quoi] }, duration: { kind: 'instant' },
  effects: { kind: 'si', condition: STRUCTURE, alors: { kind: 'si', condition: CEDE, alors: ops({ op: 'reduceToZero' }) }, sinon: ops({ op: 'wounds', amount: 20, ignoreTB: true, ignoreAP: true }, { op: 'condition', id: { id: 'a-terre' } }) },
} as unknown as Partial<SpellData>);
const ABATTRE = ruine('structure'), RUINER = ruine('batiment');
poserLesSorts(ABATTRE, RUINER);

/** Une maison de 3 × 3 cases en (6, 4), une porte à l'Est de (5, 5), une autre maison plus loin. */
const MURS: WallSeg[] = [
  { x: 5, y: 5, side: 'E', door: true, structure: 'porte' }, { x: 5, y: 4, side: 'E' }, { x: 5, y: 6, side: 'E' }, { x: 8, y: 5, side: 'E', structure: 'mur-en-pierre' },
  { x: 14, y: 5, side: 'E', structure: 'porte' },
] as unknown as WallSeg[];
const corps = (id: string, x: number) => ({ id, storeys: [{ id: 'z0', z: 0, parts: [{ id: `p-${id}`, foot: { x, y: 4, w: 3, h: 3 } }], roomZoneIds: [] }], facades: [], masses: [] });
function ouvrir(): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  const scene = { ...emptyScene('scene-test', 20, 11), metresPerTile: 1, walls: MURS, architecture: [corps('maison', 6), corps('autre', 15)] } as unknown as Scene;
  const pion = (id: string, x: number, camp: 'groupe' | 'ennemis'): Combatant => combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), ...(camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST } : {}) });
  const structures = MURS.filter((w) => w.structure).map((w) => ({ ...structureCombatant(entreeDe('structures', String(w.structure), cat)!, idDeLaStructure(w), cat), pos: { x: w.x, y: w.y }, structureEdge: { x: w.x, y: w.y, side: w.side, z: 0 } }));
  const combatants = [pion('mage', 2, 'groupe'), pion('dedans', 7, 'ennemis'), pion('dehors', 11, 'ennemis'), ...structures], order = ['mage', 'dedans', 'dehors'];
  banc.setState({ mode: 'battle', scene, party: [combatants[0]], battle: { ...etatDeTourNeuf(), combatants, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } });
  return banc;
}
const lu = (b: Banc, id: string) => b.getState().battle!.combatants.find((c) => c.id === id);
const PORTE = 'structure-5-5-E-0', MUR = 'structure-8-5-E-0', AILLEURS = 'structure-14-5-E-0';
function lancer(b: Banc, cible: string, sort: { id: string }, dr = 0): void {
  const spell = b.getState().catalogue['spells.json']!.find((s) => s.id === sort.id) as SpellData;
  applyCast(b.getState, b.setState, PASSE, lu(b, 'mage')!, [lu(b, cible)!], spell, { cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 } as CastResult, false, undefined, {});
  draineCascade(b.getState, 20);
}
const abattues = (b: Banc) => MURS.filter((w) => structureIsDown(b.getState().scene!, w)).map((w) => idDeLaStructure(w));

describe('la Cible « décor »', () => {
  it('n’admet que les structures, et abat celle qu’elle vise', () => {
    const b = ouvrir(), sort = b.getState().catalogue['spells.json']!.find((s) => s.id === ABATTRE.id) as SpellData;
    const refus = (id: string) => castTargetBlock(b.getState, lu(b, 'mage')!, sort, lu(b, id)!)?.refus.motif ?? null;
    expect([refus(PORTE), refus('dehors')]).toEqual([null, 'conditionDeLancement']);
    lancer(b, PORTE, ABATTRE);
    expect([abattues(b), lu(b, PORTE), lu(b, 'dedans')!.wounds.current]).toEqual([[PORTE], undefined, 60]);
  });
  it('un bâtiment s’effondre entier, murs nus compris, sur ceux qu’il tient, et sur eux seuls', () => {
    const b = ouvrir();
    lancer(b, PORTE, RUINER, 6);
    expect(abattues(b).sort()).toEqual([PORTE, MUR, 'structure-5-4-E-0', 'structure-5-6-E-0'].sort());
    expect([lu(b, 'dedans')!.wounds.current, lu(b, 'dedans')!.conditions.map((c) => c.id), lu(b, 'dehors')!.wounds.current, !!lu(b, AILLEURS)]).toEqual([40, ['a-terre'], 60, true]);
  });
  it('sous +6 DR, ce qui est fortifié tient', () => {
    const b = ouvrir();
    lancer(b, MUR, ABATTRE, 5);
    expect([abattues(b), lu(b, MUR)!.wounds.current]).toEqual([[], 40]);
    lancer(b, MUR, ABATTRE, 6);
    expect(abattues(b)).toEqual([MUR]);
  });
  it('la Condition `ouvrage` se lit et se dit', () => {
    expect(jugerSousCatalogue(cat, () => effetsDeSortSchema.safeParse({ kind: 'si', condition: STRUCTURE, alors: ops({ op: 'reduceToZero' }) }).success)).toBe(true);
    expect(humanizeCondition(STRUCTURE as never, [], false, cat)).toContain('est un ouvrage');
  });
});
