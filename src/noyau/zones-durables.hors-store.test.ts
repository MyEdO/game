/**
 * Une zone dure ce que dure son sort, ne prend que ceux qu'admet `qui`, et ce qu'elle fait (passif, Round, traversée, barrière) suit la
 * même règle pour un héros et un PNJ.
 * LDB 47 l.15 ; LDB 48 l.284, l.385-391, l.556, l.745 ; LDB 46 l.122 ; VDM 27 l.122-129 ; VDM 11 l.86
 */
import { describe, expect, it } from 'vitest';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { etatDeTourNeuf } from './combat/tour';
import { menerLeCouple } from './combat/crochets';
import { applyZoneCrossings } from './combatPlacement';
import { type Scene } from './monde/scene';
import { arriveeOccupee, moveEnv } from './monde/combatGeometry';
import { placerLeCouple } from './monde/spawn';
import { reachable } from './monde/path';
import { discTiles, type BattleZone } from './monde/zones';
import { surLOccupant } from './monde/zones.testkit';
import { redigerLEntree } from '../hote/journal';
import { effectiveChar } from '../engine/characteristics';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import type { CastResult } from '../engine/magic';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { manqueDAir } from '../engine/suffocation';
import { effectiveTalents } from '../engine/talentEffects';
import { drFixe } from '../engine/tests.testkit';
import type { Condition, FlowTest } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

const AGILITE = { characteristic: 'agilite', difficulty: 'intermediaire' } as const satisfies FlowTest;
const MORT_VIVANT = { kind: 'has', who: 'target', what: 'trait', ref: { id: 'mort-vivant' } } as const satisfies Condition;
const PROFANE: Condition = { kind: 'profane', who: 'target' };
const BLESSE = surLOccupant({ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true });
const TRAITS = (id: string) => ({ traits: [{ id }] }) as unknown as Partial<Combatant>;

const pion = (id: string, camp: 'groupe' | 'ennemis', x: number, plus: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(40), ...(camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST } : {}), ...plus });
const zone = (plus: Partial<BattleZone>, tiles: BattleZone['tiles'] = discTiles({ x: 6, y: 5 }, 1)): BattleZone =>
  ({ label: 'Zone (fixture)', tiles, duration: { scale: 'permanent' }, casterId: 'mage', ...plus });

function combat(zones: BattleZone[], ...tous: Combatant[]): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  const combatants = [pion('mage', 'groupe', 1), ...tous], order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('scene-test', 20, 11), metresPerTile: 1 }, party: combatants.filter((c) => c.camp === 'groupe'),
    battle: { ...etatDeTourNeuf(), combatants, order, baseOrder: order, turn: order.length - 1, round: 1, log: [], over: null, zones: structuredClone(zones) },
  });
  return banc;
}
const qui = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const pv = (banc: Banc, id: string): number => qui(banc, id).wounds.current;
/** Franchit la fin du Round par la fin du dernier Tour. */
function finDuRound(banc: Banc): void {
  banc.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(banc.getState, banc.setState);
  draineCascade(banc.getState, 40);
  if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
}
const deplacer = (banc: Banc, id: string, x: number): void => {
  placerLeCouple(banc.getState().battle, banc.getState().scene, qui(banc, id), { x, y: 5 }, banc.getState().catalogue);
  banc.setState((s) => ({ battle: { ...s.battle! } }));
};
const suivre = (banc: Banc, id: string, ...xs: number[]): void => {
  const chemin = xs.map((x) => ({ x, y: 5 }));
  menerLeCouple(banc.getState, banc.setState, qui(banc, id), chemin, chemin.slice(1));
};

describe('la durée d’une zone', () => {
  it.each([
    ['un seul Round', (): BattleZone['duration'] => ({ scale: 'rounds', left: 1 }), [3, 3]],
    ['deux Rounds', (): BattleZone['duration'] => ({ scale: 'rounds', left: 2 }), [3, 6]],
    ['une minute, un Round d’horloge', (now: number): BattleZone['duration'] => ({ scale: 'clock', until: now + 1 }), [3, 3]],
    ['permanente', (): BattleZone['duration'] => ({ scale: 'permanent' }), [3, 6]],
  ])('%s : elle agit à chaque fin de Round qu’elle atteint, puis se dissipe', (_cas, duree, pertes) => {
    const banc = combat([], pion('h', 'groupe', 6), pion('e', 'ennemis', 7));
    banc.setState((s) => ({ battle: { ...s.battle!, zones: structuredClone([zone({ duration: duree(s.gameTime), perRound: BLESSE })]) } }));
    const vues = [1, 2].map(() => { finDuRound(banc); return [40 - pv(banc, 'h'), 40 - pv(banc, 'e')]; });
    expect(vues).toEqual(pertes.map((p) => [p, p]));
  });

  const pose = (duration: object, ...zones: object[]) => sortDeTest(`zone-${JSON.stringify(duration)}-${zones.length}`, {
    range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: 2, anchor: 'caster' }, duration,
    effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: zones.map((z) => ({ op: 'zone', shape: 'disc', ...z })) } },
  } as unknown as Partial<SpellData>);
  const SORTS = {
    rounds: pose({ kind: 'rounds', value: 3 }, {}), minutes: pose({ kind: 'clock', value: 90, unite: 'minutes' }, {}), instant: pose({ kind: 'instant' }, {}),
    special: pose({ kind: 'special', texte: 'Spécial' }, {}), deux: pose({ kind: 'rounds', value: 3 }, { perRound: BLESSE }, { passive: [{ op: 'suffocate' }] }),
  };
  poserLesSorts(...Object.values(SORTS));
  const lancer = (id: keyof typeof SORTS): Banc => {
    const banc = combat([], pion('e', 'ennemis', 9));
    const res = { cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0 } as CastResult;
    const spell = banc.getState().catalogue['spells.json']!.find((x) => x.id === SORTS[id].id) as SpellData;
    applyCast(banc.getState, banc.setState, PASSE, qui(banc, 'mage'), [qui(banc, 'mage')], spell, res, false, undefined, {});
    draineCascade(banc.getState, 20);
    return banc;
  };

  it('le sort la donne : ses Rounds, son échéance d’horloge, un Round à l’instantané, aucune fin à une durée spéciale', () => {
    const duree = (id: keyof typeof SORTS) => lancer(id).getState().battle!.zones!.map((z) => z.duration);
    expect([duree('rounds'), duree('instant'), duree('special')]).toEqual([[{ scale: 'rounds', left: 3 }], [{ scale: 'rounds', left: 1 }], [{ scale: 'permanent' }]]);
    const banc = lancer('minutes');
    expect(banc.getState().battle!.zones![0].duration).toEqual({ scale: 'clock', until: banc.getState().gameTime + 90 });
  });
  it('un sort pose chacune de ses zones', () => {
    const zones = lancer('deux').getState().battle!.zones!;
    expect(zones.map((z) => [!!z.perRound, !!z.passive, z.duration])).toEqual([[true, false, { scale: 'rounds', left: 3 }], [false, true, { scale: 'rounds', left: 3 }]]);
  });
  it('le journal dit sa durée, ou qu’elle demeure', () => {
    const dit = (id: keyof typeof SORTS) => lancer(id).getState().battle!.log.flatMap((l) => (l.entree.sorte === 'zone' ? [redigerLEntree(l.entree)] : []));
    expect([dit('rounds')[0], dit('minutes')[0], dit('special')[0]].map((l) => l!.replace(/^.* : /, ''))).toEqual(['la zone persiste 3 Rounds.', 'la zone persiste 2 heures.', 'la zone persiste.']);
  });
});

describe('`qui` : les seuls que la zone concerne', () => {
  it('l’air qui manque : entré de son gré, on a retenu son souffle ; pris dedans, non (LDB 18 l.344)', () => {
    const banc = combat([zone({ passive: [{ op: 'suffocate' }] })], pion('h', 'groupe', 3), pion('pris', 'groupe', 6));
    suivre(banc, 'h', 3, 4, 5, 6);
    deplacer(banc, 'pris', 7);
    const BONUS_D_ENDURANCE = Math.floor(effectiveChar(qui(banc, 'h'), 'endurance') / 10);
    expect([manqueDAir(qui(banc, 'h')), qui(banc, 'h').breathHoldSeconds, qui(banc, 'pris').breathHoldSeconds]).toEqual([true, BONUS_D_ENDURANCE * 10, undefined]);
    finDuRound(banc);
    expect([pv(banc, 'h'), pv(banc, 'pris')]).toEqual([40, 39]);
  });
  it('Round, traversée et passif prennent le profane, héros ou PNJ, et laissent les autres', () => {
    const profane = { corruption: 60 };
    const z = zone({ qui: PROFANE, perRound: BLESSE, onCross: BLESSE, passive: [{ op: 'suffocate' }] });
    const banc = combat([z], pion('h', 'groupe', 6, profane), pion('e', 'ennemis', 6, TRAITS('demoniaque')), pion('pur', 'ennemis', 7));
    banc.setState((s) => ({ battle: { ...s.battle! } }));
    expect(['h', 'e', 'pur'].map((id) => manqueDAir(qui(banc, id), banc.getState().catalogue))).toEqual([true, true, false]);
    for (const id of ['h', 'e', 'pur']) applyZoneCrossings(banc.getState, banc.setState, qui(banc, id), { x: 4, y: 5 }, [{ x: 6, y: 5 }]);
    expect(['h', 'e', 'pur'].map((id) => 40 - pv(banc, id))).toEqual([3, 3, 0]);
  });
});

describe('`franchit` : le sens où son bord se franchit', () => {
  it.each<[NonNullable<BattleZone['franchit']>, [number[], number][]]>([
    ['entree', [[[4, 5], 3], [[5, 6], 0], [[6, 8], 0], [[4, 5, 6, 7, 8], 3]]],
    ['sortie', [[[4, 5], 0], [[5, 6], 0], [[6, 7, 8], 3], [[4, 5, 6, 7, 8], 3]]],
  ])('%s', (franchit, cas) => {
    for (const [xs, perte] of cas) for (const camp of ['groupe', 'ennemis'] as const) {
      const banc = combat([zone({ onCross: BLESSE, franchit })], pion('c', camp, xs[0]));
      suivre(banc, 'c', ...xs);
      expect(40 - pv(banc, 'c'), `${camp} ${xs.join('-')}`).toBe(perte);
    }
  });
});

const LIBRE = (s: Scene): Scene => ({ ...s, deplacement: 'libre' });
describe('la barrière : un cercle qui enferme un mort-vivant et laisse sortir le profane posé au centre', () => {
  const cercle = zone({ qui: MORT_VIVANT, barriere: { deuxSens: true } });
  const cases = (banc: Banc, id: string): string[] => {
    const { scene, battle, catalogue } = banc.getState(), c = qui(banc, id);
    return [...reachable(scene!, c.pos!, 20, moveEnv(scene, battle!, c, catalogue), catalogue).keys()];
  };
  const dedans = (k: string): boolean => { const [x, y] = k.split(',').map(Number); return Math.abs(x - 6) <= 1 && Math.abs(y - 5) <= 1; };

  it('sur une grille', () => {
    const banc = combat([cercle], pion('mv', 'ennemis', 5, TRAITS('mort-vivant')), pion('profane', 'groupe', 6, { corruption: 60 }), pion('dehors', 'ennemis', 12, TRAITS('mort-vivant')));
    expect(cases(banc, 'mv').every(dedans)).toBe(true);
    expect(cases(banc, 'mv').length).toBeGreaterThan(1);
    expect(cases(banc, 'dehors').some(dedans)).toBe(false);
    expect(cases(banc, 'profane').some((k) => !dedans(k))).toBe(true);
  });
  it('au déplacement libre, à la marche comme au saut', () => {
    const disque = { ...cercle, tiles: discTiles({ x: 6, y: 5 }, 2, 0, { metresPerTile: 1, continue: true } as never) };
    const banc = combat([disque], pion('mv', 'ennemis', 5, TRAITS('mort-vivant')), pion('profane', 'groupe', 6, { corruption: 60 }), pion('dehors', 'ennemis', 12, TRAITS('mort-vivant')));
    banc.setState((s) => ({ scene: LIBRE(s.scene!) }));
    const { scene, battle, catalogue } = banc.getState();
    const va = (id: string, x: number): boolean => { const c = qui(banc, id); return reachable(scene!, c.pos!, 20, moveEnv(scene, battle!, c, catalogue), catalogue).has(`${x},5,0`); };
    expect([va('mv', 10), va('dehors', 7), va('profane', 10)]).toEqual([false, false, true]);
    const saute = (id: string, x: number): boolean => !arriveeOccupee(scene!, battle!, qui(banc, id), { x, y: 5 }, catalogue);
    expect([saute('mv', 10), saute('dehors', 7), saute('profane', 10)]).toEqual([false, false, true]);
  });
});

describe('la barrière à Test', () => {
  const garde = zone({ id: 'garde', source: { kind: 'sort', id: 'foret-d-epines' }, barriere: { test: AGILITE, reussite: surLOccupant({ op: 'condition', id: { id: 'sonne' } }) } });
  const fosse = zone({ id: 'fosse', onCross: BLESSE }, [{ x: 9, y: 5 }]);
  const joue = (camp: 'groupe' | 'ennemis', agilite: number, de: number): [Banc, Combatant] => {
    const c = pion('c', camp, 3);
    c.characteristics = { ...c.characteristics, agilite };
    const banc = combat([garde, fosse], c);
    suivre(banc, 'c', 3, 4, 5, 6, 7, 8, 9);
    draineCascade(banc.getState, 10, () => de);
    return [banc, qui(banc, 'c')];
  };
  it('héros : raté, il s’arrête au bord et rien au-delà ne le prend ; réussi, il va au bout, `reussite` et la suite jouées', () => {
    const [rate, r] = joue('groupe', 40, 99);
    expect([r.pos, 40 - pv(rate, 'c'), hasCondition(r, 'sonne')]).toEqual([{ x: 4, y: 5 }, 0, false]);
    const [passe, p] = joue('groupe', 40, 2);
    expect([p.pos, 40 - pv(passe, 'c'), hasCondition(p, 'sonne')]).toEqual([{ x: 9, y: 5 }, 3, true]);
  });
  it('PNJ : la même règle, son Test joué sans fenêtre', () => {
    const [, passe] = joue('ennemis', 200, 0), [, rate] = joue('ennemis', -200, 0);
    expect([rate.pos, hasCondition(rate, 'sonne')]).toEqual([{ x: 4, y: 5 }, false]);
    expect([passe.pos, hasCondition(passe, 'sonne')]).toEqual([{ x: 9, y: 5 }, true]);
  });
  it.each(['groupe', 'ennemis'] as const)('%s : raté, `echec` se joue à ses −DR sur qui la barrière retient, l’immunité ne l’arrête pas, et elle épargne qui n’est pas des siens', (camp) => {
    const echec = surLOccupant({ op: 'condition', id: { id: 'assourdi' }, value: { times: { of: { dr: true }, facteur: -1 } }, malgreLImmunite: true });
    const gardeDesBetes = { ...garde, qui: { kind: 'has', who: 'target', what: 'trait', ref: { id: 'demoniaque' } } satisfies Condition, barriere: { test: AGILITE, echec } };
    const immunise = [{ label: 'Sourd', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'conditionWard', etats: ['assourdi'] }] }] as never;
    const passe = (...traits: string[]) => {
      const c = pion('c', camp, 3, { traits: traits.map((id) => ({ id })), activeEffects: immunise });
      c.characteristics = { ...c.characteristics, agilite: -200 };
      const banc = combat([gardeDesBetes, fosse], c);
      suivre(banc, 'c', 3, 4, 5, 6, 7, 8, 9);
      draineCascade(banc.getState, 10, () => 99);
      const lu = qui(banc, 'c');
      return [lu.pos?.x, (lu.conditions.find((x) => x.id === 'assourdi')?.value ?? 0) > 1];
    };
    expect([passe('demoniaque'), passe('mort-vivant')]).toEqual([[4, true], [9, false]]);
  });
  it('un Test que son porteur ne doit pas laisse passer et la suite se joue', () => {
    const banc = combat([{ ...garde, barriere: { test: { ...AGILITE, when: MORT_VIVANT } } }, fosse], pion('c', 'groupe', 3));
    suivre(banc, 'c', 3, 4, 5, 6, 7, 8, 9);
    expect([qui(banc, 'c').pos, 40 - pv(banc, 'c')]).toEqual([{ x: 9, y: 5 }, 3]);
  });
});

describe('le passif d’une zone', () => {
  const source = { kind: 'sort', id: 'silence' } as const;
  const passive: NonNullable<BattleZone['passive']> = [
    { op: 'charMod', characteristic: 'agilite', mod: -20 }, { op: 'grantTalent', talent: { id: 'vision-nocturne' } }, { op: 'condition', id: { id: 'assourdi' } },
  ] satisfies GameOp[] as NonNullable<BattleZone['passive']>;
  const lu = (banc: Banc, id: string) => {
    const c = qui(banc, id), cat = banc.getState().catalogue;
    return [effectiveChar(c, 'agilite', cat), effectiveTalents(c, cat).some((t) => t.talentId === 'vision-nocturne'), hasCondition(c, 'assourdi')];
  };
  it.each(['groupe', 'ennemis'] as const)('%s : pris à l’entrée, rendu à la sortie ; deux poses du même sort ne se cumulent pas', (camp) => {
    const banc = combat([zone({ source, passive }), zone({ source, passive })], pion('c', camp, 3));
    const nu = lu(banc, 'c');
    deplacer(banc, 'c', 6);
    expect(lu(banc, 'c')).toEqual([(nu[0] as number) - 20, true, true]);
    deplacer(banc, 'c', 12);
    expect(lu(banc, 'c')).toEqual(nu);
  });
});
