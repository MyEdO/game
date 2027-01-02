/** Les ops des Sorts de village que joue le noyau : maléfices dissipés, Sort levé, critique illusoire, adversaire détourné
 *  du lanceur, créature liée à son cercle, premier Test de Peur réussi. RM 48 l.49-51, l.103, l.153, l.257-259, l.403-405, l.435 */
import { beforeEach, describe, expect, it } from 'vitest';
import { findSpellById, type SpellData } from '../data';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Flow } from '../engine/flowCore';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { dawnMinute, MINUTES_PER_DAY } from '../engine/clock';
import { stacks } from '../engine/pionsDEtat';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { dissipateSpell } from '../engine/dispel';
import { markAttacked } from '../engine/engagement';
import type { CastResult } from '../engine/magic';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { campOf } from '../engine/relations';
import { drFixe } from '../engine/tests.testkit';
import { traumaATraiter } from '../engine/trauma';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { openScriptedPsych } from './encounterPsychFlow';
import type { BattleState } from './etatDeBataille';
import { adversairesDe } from './monde/ai/frappe';
import { applySummon, purgeExpiredSummons } from './summonFlow';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

const effet = (...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } }) as Flow;
const modele = findSpellById('alerte')!;
const sort = (id: string, ...ops: GameOp[]): SpellData => ({ ...modele, id, label: id, duration: { kind: 'rounds', value: 5 }, effects: effet(...ops) }) as never;
const SORTS = [
  sort('malefice-du-banc', { op: 'testMod', amount: -10 }),
  sort('malediction-lente-du-banc', { op: 'effetsDeclenches', effects: [{ trigger: 'onRoundStart', on: 'soi', flow: effet({ op: 'loseTurn' }) }] }),
  sort('contrepartie-du-banc', { op: 'testMod', amount: 10 }, { op: 'effetsDeclenches', effects: [{ trigger: 'onRoundStart', on: 'soi', flow: effet({ op: 'loseTurn' }) }] }),
  sort('faveur-du-banc', { op: 'testMod', amount: 10 }),
  { ...sort('bijou-du-banc', { op: 'testMod', amount: -10 }), target: { kind: 'special', texte: '1 bijou', surUnObjet: true } } as SpellData,
  sort('table-rase-du-banc', { op: 'dissiper', spells: 'hostiles' }),
  sort('table-nette-du-banc', { op: 'dissiper', spells: 'tous' }),
  sort('levee-du-banc', { op: 'leverLEffetDurable', spell: { id: 'faveur-du-banc' as never } }),
  sort('detour-du-banc', { op: 'detourneDeLAuteur', jusquALaChute: true }),
  sort('illusion-du-banc', { op: 'blessureCritique', lieu: 'corps', illusoire: { sauf: [{ id: 'hemorragique' }], mortelle: { id: 'inconscient' } } }),
];
const LAISSE = { metres: 2, autour: 'arrivee', sursis: { bonusOf: 'force-mentale' } } as const;
const CAT = catalogueAvec({ 'spells.json': SORTS });

let banc: Banc;
const lu = (id: string): Combatant => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  const combatants = [
    combattantDeTest({ id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 0, y: 0 } }),
    combattantDeTest({ id: 'autre', label: 'Autre', camp: 'groupe', pos: { x: 0, y: 2 } }),
    combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 3, y: 0 }, wounds: blessuresDeBase(20) }),
  ];
  const order = combatants.map((c) => c.id);
  banc.setState({
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
    mode: 'battle', scene: emptyScene('scene-7495'), gameTime: 720, party: [], journal: [],
  });
});
const lancer = (id: string): void => {
  const spell = garanti(SORTS.find((s) => s.id === id), id, 'Sort du banc');
  const res: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false };
  applyCast(banc.getState, banc.setState, PASSE, lu('lanceur'), [lu('cible')], spell, res, false, undefined, {});
};
const sortsPortes = () => (lu('cible').activeEffects ?? []).map((e) => e.sourceSpellId);

it('dissiper les Sorts hostiles : le Sort hostile tombe, le Sort favorable et celui d’un objet porté restent (RM 48 l.49-51)', () => {
  lancer('malefice-du-banc');
  lancer('faveur-du-banc');
  lancer('bijou-du-banc');
  expect(sortsPortes()).toEqual(['malefice-du-banc', 'faveur-du-banc', 'bijou-du-banc']);
  lancer('table-rase-du-banc');
  expect(sortsPortes()).toEqual(['faveur-du-banc', 'bijou-du-banc']);
});

it('Table rase : ce qui nuit après coup tombe, la contrepartie d’un bienfait reste (RM 48 l.49-51)', () => {
  lancer('malediction-lente-du-banc');
  lancer('contrepartie-du-banc');
  expect(new Set(sortsPortes())).toEqual(new Set(['malediction-lente-du-banc', 'contrepartie-du-banc']));
  lancer('table-rase-du-banc');
  expect(new Set(sortsPortes())).toEqual(new Set(['contrepartie-du-banc']));
});

it('dissiperLesMalefices de portée `tous` : tout Sort que porte la cible tombe, le favorable et celui de son bijou compris (Lustria 53 l.91)', () => {
  lancer('malefice-du-banc');
  lancer('faveur-du-banc');
  lancer('bijou-du-banc');
  lancer('table-nette-du-banc');
  expect(sortsPortes()).toEqual([]);
});

it('leverLEffetDurable par Sort : ce Sort seul est levé (RM 48 l.103)', () => {
  lancer('malefice-du-banc');
  lancer('faveur-du-banc');
  lancer('levee-du-banc');
  expect(sortsPortes()).toEqual(['malefice-du-banc']);
});

it('detourneDeLAuteur : la créature ne vise plus le lanceur, elle vise les autres (RM 48 l.257)', () => {
  const vises = () => adversairesDe({ enemy: lu('cible'), heroes: [lu('lanceur'), lu('autre')] }).map((c) => c.id);
  expect(vises()).toEqual(['lanceur', 'autre']);
  lancer('detour-du-banc');
  expect(vises()).toEqual(['autre']);
});

it('detourneDeLAuteur : la nouvelle cible tombée, le lanceur redevient visable, quel qu’en soit le vainqueur (RM 48 l.259)', () => {
  lancer('detour-du-banc');
  const vises = (...ids: string[]) => adversairesDe({ enemy: lu('cible'), heroes: ids.map(lu) }).map((c) => c.id);
  expect(vises('lanceur')).toEqual([]);
  markAttacked(lu('cible'), lu('autre'));
  expect(vises('lanceur', 'autre')).toEqual(['autre']);
  expect(vises('lanceur')).toEqual(['lanceur']);
});

describe('invoquer dans un cercle (RM 48 l.435)', () => {
  const invoquer = (): Combatant => {
    applySummon(banc.getState, banc.setState, lu('lanceur'), { creature: { id: 'loup' as never }, count: 1, camp: 'neutre', laisse: LAISSE }, {});
    return garanti(banc.getState().battle!.combatants.find((c) => c.summon), 'invoquee', 'combattant');
  };
  const passer = (round: number) => { purgeExpiredSummons(banc.getState, banc.setState, banc.getState().battle!, round); return banc.getState().battle!.combatants.some((c) => c.summon); };
  it('neutre, elle n’est d’aucun camp', () => {
    expect(campOf(invoquer())).toBe('neutre');
  });
  it('dans le cercle elle demeure ; sortie, elle repart après son Bonus de Force Mentale en Rounds, un au moins', () => {
    const c = invoquer();
    c.characteristics['force-mentale'] = 5;
    expect(passer(50)).toBe(true);
    c.pos = { x: c.pos!.x + 9, y: c.pos!.y };
    expect(passer(51)).toBe(true);
    expect(passer(52)).toBe(false);
  });
});

describe('blessure critique illusoire (RM 48 l.403-405)', () => {
  const croire = (severite: number): void => {
    poserBattleRng(deDeLaPartie(desEnSuite([severite], { ensuite: 50 })));
    lancer('illusion-du-banc');
    draineEtapes(banc.getState);
  };
  it.each([5, 25, 35, 55, 65, 85, 93])('sévérité %i : ni Blessure perdue, ni Hémorragique, ni critique compté ; levée, elle ne laisse rien', (severite) => {
    const perdues = () => lu('cible').wounds.max - lu('cible').wounds.current;
    const propre = () => [perdues(), stacks(lu('cible'), 'hemorragique'), lu('cible').criticalWounds ?? 0, lu('cible').diseases ?? []];
    croire(severite);
    expect(propre()).toEqual([0, 0, 0, []]);
    dissipateSpell(banc.getState().battle!.combatants, 'illusion-du-banc', 'lanceur', [], CAT);
    expect([propre(), lu('cible').wounds.current, lu('cible').conditions, lu('cible').traumas ?? [], lu('cible').activeEffects ?? []]).toEqual([[0, 0, 0, []], 20, [], [], []]);
  });
  it('sa séquelle agit tant que dure le Sort, sans convalescence à soigner', () => {
    const portees = [5, 25, 35, 55, 65, 85, 93].flatMap((severite) => {
      croire(severite);
      const t = lu('cible').traumas ?? [];
      dissipateSpell(banc.getState().battle!.combatants, 'illusion-du-banc', 'lanceur', [], CAT);
      return t;
    });
    expect(portees.length).toBeGreaterThan(0);
    expect(portees.every((t) => t.passagere && !traumaATraiter({ ...lu('cible'), traumas: [t] }, CAT))).toBe(true);
  });
  it('la mortelle laisse Inconscient, le temps du Sort', () => {
    croire(100);
    expect([lu('cible').dead ?? false, stacks(lu('cible'), 'inconscient')]).toEqual([false, 1]);
    dissipateSpell(banc.getState().battle!.combatants, 'illusion-du-banc', 'lanceur', [], CAT);
    expect(stacks(lu('cible'), 'inconscient')).toBe(0);
  });
});

it('premierEvite d’un Test de Peur : le premier du jour est réussi sans se jouer, le suivant se joue (RM 48 l.153)', () => {
  const h = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', activeEffects: [{ label: 'Courage', bonus: 0, duration: { scale: 'clock', until: 2000 }, passive: [{ op: 'premierEvite', quoi: 'testDePsy', psychType: { id: 'peur' }, periode: 'jour' }] }] as never });
  banc.setState({ battle: null, mode: 'explore' as never, party: [h] });
  const peur = () => { openScriptedPsych(banc.getState, banc.setState, 'peur', 1, 'Spectre', [banc.getState().party[0]]); return banc.getState().pendingCascade; };
  expect(peur()).toBeNull();
  expect(peur()).not.toBeNull();
});

it('premierEvite de l’aube à l’aube : passé minuit rien ne revient, l’aube franchie le premier s’évite de nouveau ; évité, l’effet tombe (RM 48 l.153)', () => {
  const effetDuCourage = { label: 'Courage', bonus: 0, duration: { scale: 'clock', until: 99999 }, passive: [{ op: 'premierEvite', quoi: 'testDePsy', psychType: { id: 'peur' }, periode: 'aube' }] };
  const h = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', activeEffects: [effetDuCourage] as never });
  const minuit = MINUTES_PER_DAY;
  banc.setState({ battle: null, mode: 'explore' as never, party: [h], gameTime: minuit - 60 });
  const heros = () => banc.getState().party[0];
  const peur = () => { openScriptedPsych(banc.getState, banc.setState, 'peur', 1, 'Spectre', [heros()]); return banc.getState().pendingCascade; };
  expect(peur()).toBeNull();
  expect(heros().activeEffects ?? []).toEqual([]);
  expect(heros().premiersDeLAube).toBeTruthy();
  const avancer = (a: number) => banc.getState().avancerLHorloge(a - banc.getState().gameTime);
  avancer(minuit + 60);
  expect(heros().premiersDeLAube).toBeTruthy();
  avancer(minuit + dawnMinute(CAT) + 1);
  expect(heros().premiersDeLAube).toBeUndefined();
});
