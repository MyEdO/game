/**
 * Un effet joué à la suite d'une attaque, d'une Empoignade ou d'un Sort opposé reçoit l'issue du jet de son porteur :
 * verdict, DR net, Maladresse. LDB 12 l.127, l.164 ; LDB 14 l.15 ; CRB 024 l.81 ; CRB 036 l.96
 */
import { desDe } from '../engine/dice.testkit';
import { PASSE } from './laissezPasser.testkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { resolveMelee } from '../engine/combat';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { COND, stacks } from '../engine/conditions';
import type { EffectTrigger, TriggeredEffect } from '../engine/flowCore';
import { setGrapple } from '../engine/grapple';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { IssueDeTest } from '../engine/issueDeTest';
import * as moteur from '../engine/ops';
import { cibleBrute, evaluateTest } from '../engine/tests';
import { CHAR_KEYS, type Combatant, type Weapon } from '../engine/types';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { applyAttackResult } from './combat/enchainement';
import { resolveManeuver } from './combatManeuvers';
import { poser } from './combatDeTest.testkit';

beforeEach(() => { vi.restoreAllMocks(); });

const COEURS: [string, () => Catalogue][] = [['4e', () => catalogueDuBanc()], ['5e', catalogueDuJeu5e]];

const enflammeSi = (trigger: EffectTrigger, condition: object): TriggeredEffect => ({
  trigger, on: 'soi',
  flow: { kind: 'si', condition, alors: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: COND.enFlammes } }] } } },
}) as unknown as TriggeredEffect;
const MALADRESSE = { kind: 'maladresse' };
const lame = (...effets: TriggeredEffect[]): Weapon => ({ uid: 'lame', label: 'Lame de fixture', type: 'melee', damage: { plusBF: true, flat: 1 }, qualities: [], onHitEffects: effets }) as unknown as Weapon;

/** Le duel au contact, à 40 partout, l'arme de `a` portant `effets` et `b` les `reactions`, au catalogue `cat`. */
function duel(cat: Catalogue, effets: TriggeredEffect[], reactions: TriggeredEffect[] = []): { banc: Banc; frappe: (attaque: number, defense: number) => void; flammes: (id: string) => number; a: Combatant } {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const quarante = tableTotale(CHAR_KEYS, () => 40);
  const mk = (id: string, kind: Combatant['kind'], x: number, arme: Weapon) =>
    combattantDeTest({ id, label: id, kind, pos: { x, y: 2 }, characteristics: quarante, weapons: [arme], wounds: { max: 40, current: 40 } as Combatant['wounds'] });
  const [a, b] = [mk('a', 'ennemi', 2, lame(...effets)), mk('b', 'pnj', 3, lame())];
  if (reactions.length) b.activeEffects = [{ label: 'Réaction', bonus: 0, duration: { scale: 'combat' }, effects: reactions } as never];
  poser(banc, [a, b], 'a');
  return {
    banc, a,
    frappe: (attaque, defense) => {
      imposerLesD100(attaque, defense);
      const res = resolveMelee(a, b, a.weapons[0], desDe(battleRng()), {}, cat);
      expect([res.attackerDetail?.roll, res.defenderDetail?.roll], 'prémisse : les dés imposés').toEqual([attaque, defense]);
      applyAttackResult(banc.getState, banc.setState, a, b, a.weapons[0], res, { suite: { passe: PASSE } });
    },
    flammes: (id) => stacks(garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant'), COND.enFlammes, cat),
  };
}

describe.each(COEURS)('l’issue de l’attaque, cœur %s', (_nom, catalogue) => {
  it.each([
    ['66 raté, échange perdu', 66, 5, 1],
    ['65 raté, échange perdu', 65, 5, 0],
    ['66 raté, échange gagné', 66, 98, 1],
    ['33 réussi', 33, 98, 0],
  ])('`onAttackResolved` si Maladresse, %s', (_cas, attaque, defense, attendu) => {
    const d = duel(catalogue(), [enflammeSi('onAttackResolved', MALADRESSE)]);
    d.frappe(attaque, defense);
    expect([d.flammes('a'), d.flammes('b')]).toEqual([attendu, 0]);
  });

  it.each([['à 69', 69, 1], ['à 65', 65, 0]])('l’arme Dangereuse qui rate %s, LDB 62 l.315', (_cas, attaque, attendu) => {
    const d = duel(catalogue(), [enflammeSi('onAttackResolved', MALADRESSE)]);
    d.a.weapons[0].qualities.push({ id: 'dangereuse' } as never);
    d.frappe(attaque, 5);
    expect(d.flammes('a')).toBe(attendu);
  });

  it('la touche d’un 66 raté qui gagne l’échange lit aussi la Maladresse', () => {
    const d = duel(catalogue(), [enflammeSi('onHit', MALADRESSE)]);
    d.frappe(66, 98);
    expect(d.flammes('a')).toBe(1);
  });

  it('un porteur qui ignore sa première Maladresse ne la lit pas ; il lit la suivante', () => {
    const d = duel(catalogue(), [enflammeSi('onAttackResolved', MALADRESSE)]);
    moteur.applyOps(d.a, [{ op: 'maladresseIgnoree', pourLaProchaineAventure: 'pendant' }], { auteurId: null, idNeuf: idsDeTest, label: 'Semaine calme' });
    d.frappe(66, 5);
    expect(d.flammes('a')).toBe(0);
    d.frappe(66, 5);
    expect(d.flammes('a')).toBe(1);
  });

  it.each([['le sien', 31, 66, 1], ['celui de l’attaquant', 66, 31, 0]])('le visé lit la Maladresse de son propre jet : %s', (_cas, attaque, defense, attendu) => {
    const d = duel(catalogue(), [], [enflammeSi('onAttacked', MALADRESSE)]);
    d.frappe(attaque, defense);
    expect(d.flammes('b')).toBe(attendu);
  });

  it.each([[66, 1], [65, 0]])('`onOwnTestFailed` lit la défense ratée à %i', (defense, attendu) => {
    const d = duel(catalogue(), [], [enflammeSi('onOwnTestFailed', MALADRESSE)]);
    d.frappe(31, defense);
    expect(d.flammes('b')).toBe(attendu);
  });

  it.each([['l’attaquant à 66', 66, 97, 1, 0], ['l’attaquant à 65', 65, 97, 0, 0], ['la cible à 99', 65, 99, 0, 1]])('la manœuvre qui touche, Maladresse de %s', (_cas, attaque, defense, chezA, chezB) => {
    const cat = catalogue();
    const d = duel(cat, [], [enflammeSi('onHitTaken', MALADRESSE)]);
    const b = garanti(d.banc.getState().battle!.combatants.find((c) => c.id === 'b'), 'b', 'cible');
    const manoeuvre = {
      id: 'manoeuvre-de-fixture', type: 'maneuvers', label: 'Manœuvre', kind: 'arme', activation: 'action', coutEnAvantage: 0, ciblage: 'melee', defense: 'esquive',
      effects: [enflammeSi('onHit', MALADRESSE)],
    } as unknown as Parameters<typeof resolveManeuver>[4];
    imposerLesD100(defense);
    resolveManeuver(d.banc.getState, d.banc.setState, PASSE, d.a, manoeuvre, 0, { ...evaluateTest(attaque, cibleBrute({ roll: attaque, target: 40 }), 40, undefined, cat), base: 40 }, 0, b);
    expect([d.flammes('a'), d.flammes('b')]).toEqual([chezA, chezB]);
  });

  it('le DR net est signé : l’attaquant qui perd l’échange le lit négatif, le visé positif', () => {
    const d = duel(catalogue(), [enflammeSi('onAttackResolved', { kind: 'slThreshold', op: '<=', value: -1 })], [enflammeSi('onAttacked', { kind: 'slThreshold', op: '>=', value: 1 })]);
    d.frappe(65, 5);
    expect([d.flammes('a'), d.flammes('b')]).toEqual([1, 1]);
  });
});

/** L'issue que les ops `op` ont reçue. */
const issueDesOps = (espion: { mock: { calls: Parameters<typeof moteur.applyOps>[] } }, op: string): IssueDeTest | undefined =>
  garanti(espion.mock.calls.find(([, ops]) => ops.some((o) => o.op === op)), op, 'ops jouées')[2].issue;

it.each([['22 réussi', 22, 0], ['66 raté', 66, 1]])('un Test opposé perdu sur un %s : `onOwnTestFailed` juge la Maladresse au jet propre (LDB 14 l.15)', (_cas, de, attendu) => {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc() });
  const force = { ...combattantDeTest({ id: 'x' }).characteristics, force: 40 };
  const h = combattantDeTest({ id: 'h', kind: 'heros', pos: { x: 2, y: 2 }, characteristics: force });
  h.activeEffects = [{ label: 'Réaction', bonus: 0, duration: { scale: 'combat' }, effects: [enflammeSi('onOwnTestFailed', MALADRESSE)] } as never];
  const e = combattantDeTest({ id: 'e', kind: 'ennemi', pos: { x: 3, y: 2 }, characteristics: force });
  setGrapple(h, e);
  poser(banc, [h, e], 'h');
  banc.setState({ party: [h] });
  imposerLesD100(1);
  banc.getState().ouvrirLEmpoignade('e');
  draineCascade(banc.getState, 5, () => de);
  expect(stacks(garanti(banc.getState().battle!.combatants.find((c) => c.id === 'h'), 'h', 'héros'), COND.enFlammes)).toBe(attendu);
});

/** Au cœur 5e, le 66 raté vaut -5 DR, comme le 94 adverse, et l'initiateur l'emporte (CRB 024 l.46, l.83). */
describe.each([['4e', catalogueDuBanc, 3], ['5e', catalogueDuJeu5e, 0]] as [string, () => Catalogue, number][])('l’Empoignade gagnée, cœur %s', (_nom, catalogue, netDuDouble) => {
  it.each([[66, true], [65, false]])('à %i : ses ops lisent la victoire, le DR net et la Maladresse %s', (de, maladresse) => {
    const banc = ouvrirLeBanc({ catalogue: catalogue() });
    const force = { ...combattantDeTest({ id: 'x' }).characteristics, force: 40 };
    const [h, e] = [combattantDeTest({ id: 'h', kind: 'heros', pos: { x: 2, y: 2 }, characteristics: force }), combattantDeTest({ id: 'e', kind: 'ennemi', pos: { x: 3, y: 2 }, characteristics: force })];
    setGrapple(h, e);
    poser(banc, [h, e], 'h');
    banc.setState({ party: [h] });
    imposerLesD100(94);
    banc.getState().ouvrirLEmpoignade('e');
    avanceEtapeCascade(banc.getState, (x) => (x.kind === 'empoignade' ? de : undefined));
    const espion = vi.spyOn(moteur, 'applyOps');
    draineCascade(banc.getState, 5, undefined, () => 'degats');
    expect(issueDesOps(espion, 'wounds')).toEqual({ reussi: true, sl: maladresse ? netDuDouble : 3, maladresse });
  });
});

const SORT = 'chair-de-pierre';
/** Le Sort de `e` réussi à 3 DR, `h` devant encore y opposer son Intelligence de 40. */
function oppose(cat: Catalogue): { banc: Banc; valider: () => IssueDeTest } {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const intelligence = { ...combattantDeTest({ id: 'x' }).characteristics, intelligence: 40 };
  const [h, e] = [combattantDeTest({ id: 'h', kind: 'heros', pos: { x: 2, y: 2 }, characteristics: intelligence, resilience: 1 }), combattantDeTest({ id: 'e', kind: 'ennemi', pos: { x: 3, y: 2 } })];
  poser(banc, [h, e], 'e');
  banc.setState({
    party: [h],
    pendingCast: { casterId: 'e', targetId: 'h', spellId: SORT, missile: false, result: { cast: true, roll: 20, target: 50, base: 50, sl: 3, isCritical: false, isFumble: false } } as never,
    pendingCastOpposition: { test: { characteristic: 'intelligence' }, participants: [{ id: 'h', interactive: true, result: null }] } as never,
  });
  return {
    banc,
    valider: () => {
      let lue: IssueDeTest | undefined;
      const fin = banc.subscribe((s) => { lue = s.pendingCast?.opposedOutcome?.h ?? lue; });
      banc.getState().jetValider('opposition');
      fin();
      return garanti(lue, 'h', 'issue de l’opposition');
    },
  };
}

describe.each(COEURS)('le Sort opposé, cœur %s', (_nom, catalogue) => {
  it.each([[66, true], [65, false]])('perdu à %i : les ops lisent l’échec de la cible, la marge du lanceur, la Maladresse %s', (de, maladresse) => {
    const { banc, valider } = oppose(catalogue());
    banc.getState().jetLancer('opposition', 'h');
    banc.getState().jetImposerLeResultat('opposition', de, 'h');
    const { margin, resisted, oppose: jet } = banc.getState().pendingCastOpposition!.participants[0].result!;
    expect([resisted, margin], 'prémisse : la cible perd').toEqual([false, 3 - jet.sl]);
    const espion = vi.spyOn(moteur, 'applyOps');
    valider();
    expect(espion.mock.calls.filter(([, , ctx]) => ctx.sourceSpellId === SORT).map(([, , ctx]) => ctx.issue)[0]).toEqual({ reussi: false, sl: margin, maladresse });
  });
});

it('Sort opposé : une réussite forcée après un double raté résiste, sans Maladresse (LDB 17 l.68)', () => {
  const { banc, valider } = oppose(catalogueDuBanc());
  banc.getState().jetLancer('opposition', 'h');
  banc.getState().jetImposerLeResultat('opposition', 66, 'h');
  banc.getState().jetForcerLaReussite('opposition', 'h');
  expect(banc.getState().pendingCastOpposition!.participants[0].result!.oppose.roll, 'prémisse : le double reste').toBe(66);
  expect(valider()).toMatchObject({ reussi: true, maladresse: false });
});
