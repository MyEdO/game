/** LA CADENCE « L'ESSENTIEL » (MyEdO/game#7875) : les jets d'un héros défilent, et la main ne lui revient qu'où il a à décider. */
import { describe, expect, it } from 'vitest';
import type { Cadence } from '../engine/cadence';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { ouvrirLeBanc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { willAutoResolve } from './combatAuto';
import { MELEE } from './combatDeTest.testkit';
import { openAttackCascade } from './combat/attaque';
import { ouvrirLaDefense } from './defenseReactive.testkit';
import { PASSE } from './laissezPasser.testkit';
import type { BattleState } from './etatDeBataille';
import { emptyScene } from './monde/sceneNeuve';

/** `h`, tenu par le siège local, au contact de `e` ; `heros` corrige sa fiche. */
function duel(cadence: Cadence, heros: Partial<Combatant> = {}) {
  const banc = ouvrirLeBanc({ cadence });
  const de = (id: string, camp: 'groupe' | 'ennemis', x: number, over: Partial<Combatant> = {}): Combatant => {
    const c = combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, characteristics: { 'capacite-de-combat': 50, agilite: 20, force: 30, endurance: 30, 'force-mentale': 30 }, wounds: blessuresDeBase(60), ...over });
    c.weapons = [{ ...MELEE, uid: `epee-${id}`, hand: 'main' }];
    return c;
  };
  const combatants = [de('h', 'groupe', 5, heros), de('e', 'ennemis', 4)];
  const order = combatants.map((c) => c.id);
  const battle = { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
  banc.setState({ mode: 'battle', scene: { ...emptyScene('duel', 12, 12), metresPerTile: 2 }, battle, party: [combatants[0]], pendingCascade: null });
  const [h, e] = combatants;
  const courante = () => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };
  const derouler = () => banc.jusquA(() => false);
  const attaquer = (...des: number[]) => { imposerLesD100(...des); openAttackCascade(banc.getState, banc.setState, { attackerId: 'h', targetId: 'e', location: null, result: null }, fixtureText('Attaque'), 'action/attaquer'); derouler(); };
  const subir = (attaque: number, ...defense: number[]) => { imposerLesD100(attaque); ouvrirLaDefense(banc.getState, banc.setState, e, h, e.weapons[0], { passe: PASSE }); imposerLesD100(...defense); derouler(); };
  const attend = () => { const c = courante(); return c && !willAutoResolve(banc.getState()) ? c.kind : null; };
  return { banc, h, e, courante, attaquer, subir, attend };
}

describe('la cadence « L’essentiel »', () => {
  it('une attaque réussie défile sans rendre la main', () => {
    const d = duel('essentiel', { fortune: 1 });
    d.attaquer(11, 99);
    expect(d.attend()).toBeNull();
    expect(d.courante(), 'le coup est joué').toBeUndefined();
  });
  it('une attaque perdue que la Chance peut relancer attend le joueur, son dé tombé', () => {
    const d = duel('essentiel', { fortune: 1 });
    d.attaquer(97, 11);
    expect(d.attend()).toBe('jetDAttaque');
  });
  it('une attaque perdue sans Chance défile', () => {
    const d = duel('essentiel', { fortune: 0 });
    d.attaquer(97, 11);
    expect(d.attend()).toBeNull();
    expect(d.courante()).toBeUndefined();
  });
  it('une défense perdue que la Chance peut relancer attend le joueur ; relancée et gagnée, elle défile', () => {
    const d = duel('essentiel', { fortune: 1 });
    d.subir(11, 97);
    expect(d.attend()).toBe('jetDeDefense');
    imposerLesD100(1);
    d.banc.getState().jetRelancer('cascade', d.courante()!.id);
    d.banc.jusquA(() => false);
    expect([d.attend(), d.courante(), d.h.fortune]).toEqual([null, undefined, 0]);
  });
  it('parer et esquiver à chances proches se choisissent avant le dé ; à chances lointaines, la meilleure se joue', () => {
    const proche = duel('essentiel', { fortune: 0, characteristics: { 'capacite-de-combat': 50, agilite: 48, force: 30, endurance: 30, 'force-mentale': 30 } as Combatant['characteristics'] });
    proche.subir(11, 97);
    expect([proche.attend(), proche.courante()?.result ?? null]).toEqual(['jetDeDefense', null]);
    const loin = duel('essentiel', { fortune: 0 });
    loin.subir(12, 97);
    expect([loin.attend(), loin.courante()]).toEqual([null, undefined]);
  });
  it('un coup qui met le héros à 0 Blessure attend le joueur, sans Chance, quand une autre influence le rattrape', () => {
    const d = duel('essentiel', { fortune: 0, wounds: blessuresDeBase(1) });
    d.subir(12, 97);
    expect(d.attend()).toBe('jetDeDefense');
  });
  it('Manuel garde chaque jet au joueur', () => {
    const d = duel('manuel', { fortune: 0 });
    d.attaquer(11, 99);
    expect(d.courante()?.kind).toBe('jetDAttaque');
  });
});
