/**
 * Un sol changé en jeu se lit comme celui de la scène : chemins, Mouvement, caches, sauvegarde ; il part avec sa zone, et qui
 * perd son appui tombe. VDM 27 l.11, l.78 ; LDB 15 l.80
 */
import { describe, expect, it } from 'vitest';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { TIME_COST } from '../engine/timeCost';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { etatDeTourNeuf } from './combat/tour';
import { leverLeSort } from './combat/etapes';
import { heightAt, isWalkable, tileAt, type Scene } from './monde/scene';
import { poserLesSols } from './monde/sceneDeLaPartie';
import { mutationDeLaScene, sceneDeLaMutation } from './monde/sceneInstance';
import { moveEnv } from './monde/combatGeometry';
import { pathTo, reachable } from './monde/path';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { effetsDeSortSchema } from '../data/schemas/grammaire/sort';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import type { BattleState } from './etatDeBataille';
import type { CastResult } from '../engine/magic';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuProcessus();
const plaine = (): Scene => ({ ...emptyScene('scene-test', 20, 11), metresPerTile: 1 });
const SANS_COMBATTANT = { ...etatDeTourNeuf(), combatants: [], order: [], baseOrder: [], turn: 0, round: 1, log: [], over: null } as unknown as BattleState;
const colonne = (x: number) => Array.from({ length: 11 }, (_, y) => ({ x, y }));

describe('`solsPoses`', () => {
  it('une eau devient praticable, puis se rend à l’identique', () => {
    const vide = plaine();
    const nue: Scene = { ...vide, layers: [{ ...vide.layers[0], tiles: vide.layers[0].tiles.map((t, i) => (i % 20 === 5 ? 'eau' : t)) }] };
    const sol = vide.layers[0].tiles[0];
    const gelee = poserLesSols(nue, [{ cases: colonne(5), terrain: sol }]);
    const passe = (s: Scene) => reachable(s, { x: 4, y: 5 }, 3, moveEnv(s, SANS_COMBATTANT, combattantDeTest({ id: 'h', label: 'h', camp: 'groupe', pos: { x: 4, y: 5 } }), cat)).has('6,5');
    expect([isWalkable(nue, 5, 5, 0, undefined, cat), isWalkable(gelee, 5, 5, 0, undefined, cat), passe(nue), passe(gelee)]).toEqual([false, true, false, true]);
    expect(poserLesSols(gelee, []).layers).toBe(nue.layers);
    expect(gelee.layers).not.toBe(nue.layers);
  });
  it('les élévations s’ajoutent à la hauteur nue, le dernier terrain l’emporte', () => {
    const s = poserLesSols(plaine(), [{ cases: [{ x: 5, y: 5 }], hauteurM: 5, terrain: 'eau' }, { cases: [{ x: 5, y: 5 }, { x: 99, y: 0 }], hauteurM: -2, terrain: 'mur' }]);
    expect([heightAt(s, 5, 5), tileAt(s, 5, 5, 0, cat), heightAt(s, 6, 5)]).toEqual([3, 'mur', 0]);
  });
  it('la mutation de la scène les porte, et la scène relue les repose', () => {
    const auteur = plaine();
    const base = sceneDeLaMutation(auteur, undefined, undefined, cat);
    const changee = poserLesSols(base, [{ cases: [{ x: 5, y: 5 }], hauteurM: 5 }]);
    const mutation = JSON.parse(JSON.stringify(mutationDeLaScene(changee, auteur, cat)));
    const relue = sceneDeLaMutation(auteur, mutation, undefined, cat);
    expect([mutation.solsPoses.length, heightAt(relue, 5, 5), relue.layers]).toEqual([1, 5, changee.layers]);
    expect(mutationDeLaScene(poserLesSols(relue, []), auteur, cat)).toBeUndefined();
  });
});

const sort = (id: string, sol: object, duration: object = { kind: 'rounds', value: 1 }) => sortDeTest(id, {
  range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: 2, anchor: 'caster' }, duration,
  effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', sol }] } },
} as unknown as Partial<SpellData>);
const TERTRE = sort('sol-tertre', { hauteurM: { metres: 5 } }), BUTTE = sort('sol-butte', { hauteurM: { metres: 5 }, permanent: true }), FOSSE = sort('sol-fosse', { hauteurM: { metres: -4 } });
const MARE = sort('sol-mare', { terrain: { id: 'eau' } }, { kind: 'rounds', value: 3 });
poserLesSorts(TERTRE, BUTTE, FOSSE, MARE);

/** `mage` lance le Sort `id` sur lui-même. */
function jouer(banc: Banc, id: string, mage: Combatant): void {
  const spell = banc.getState().catalogue['spells.json']!.find((s) => s.id === id) as SpellData;
  applyCast(banc.getState, banc.setState, PASSE, mage, [mage], spell, { cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0 } as CastResult, false, undefined, {});
  draineCascade(banc.getState, 20);
}
function lancer(id: string, x = 6): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  const pion = (nom: string, camp: 'groupe' | 'ennemis', px: number): Combatant => combattantDeTest({ id: nom, label: nom, camp, pos: { x: px, y: 5 }, fate: 0, wounds: blessuresDeBase(40), ...(camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST } : {}) });
  const combatants = [pion('mage', 'groupe', x), pion('e', 'ennemis', 15)], order = combatants.map((c) => c.id);
  banc.setState({ mode: 'battle', scene: plaine(), party: [combatants[0]], battle: { ...etatDeTourNeuf(), combatants, order, baseOrder: order, turn: 1, round: 1, log: [], over: null } });
  jouer(banc, id, banc.getState().battle!.combatants[0]);
  return banc;
}
const sol = (b: Banc) => heightAt(b.getState().scene!, 6, 5);
const pv = (b: Banc) => b.getState().battle!.combatants[0].wounds.current;
const finDuRound = (b: Banc): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(b.getState, b.setState);
  draineCascade(b.getState, 40);
};

describe('`zone.sol`', () => {
  it('à l’échéance, le tertre se retire et qui s’y tient tombe ; la partie reprend', () => {
    const b = lancer(TERTRE.id);
    expect([sol(b), pv(b)]).toEqual([5, 40]);
    finDuRound(b);
    expect([sol(b), b.getState().scene!.solsPoses, pv(b) < 40]).toEqual([0, undefined, true]);
    expect([b.getState().pendingCascade, !!b.getState().pendingRoundStart]).toEqual([null, true]);
  });
  it('permanent, il reste après la zone et le combat ; la fosse se rebouche sans chute', () => {
    const b = lancer(BUTTE.id);
    finDuRound(b);
    expect([sol(b), pv(b), b.getState().battle!.zones]).toEqual([5, 40, []]);
    b.setState({ battle: null });
    expect(sol(b)).toBe(5);
    const f = lancer(FOSSE.id);
    expect(sol(f)).toBe(-4);
    finDuRound(f);
    expect([sol(f), pv(f)]).toEqual([0, 40]);
  });
  it('le combat fini, le sol d’une zone tient en scène tant qu’elle dure, et part avec elle', () => {
    const b = lancer(TERTRE.id), { left } = b.getState().battle!.zones![0].duration as { left: number };
    b.setState({ battle: null });
    expect([sol(b), b.getState().scene!.zonesPosees?.length]).toEqual([5, 1]);
    b.getState().avancerLHorloge(left * TIME_COST.combatRound);
    expect([sol(b), b.getState().scene!.zonesPosees, b.getState().scene!.solsPoses]).toEqual([0, undefined, undefined]);
  });
  it('hors combat, qui perd son sol tombe de même, à l’échéance et au Sort levé', () => {
    const fins: ((b: Banc) => void)[] = [
      (b) => b.getState().avancerLHorloge(60),
      (b) => void leverLeSort(b.getState, b.setState, b.getState().party, { spellId: TERTRE.id, casterId: 'mage' }, true),
    ];
    for (const finir of fins) {
      const b = lancer(TERTRE.id);
      b.setState({ battle: null, mode: 'exploration', partyPos: { x: 6, y: 5 } });
      expect(sol(b)).toBe(5);
      finir(b);
      draineCascade(b.getState, 20);
      expect([sol(b), b.getState().party[0].wounds.current < 40]).toEqual([0, true]);
    }
  });
  it('posé hors combat, il naît, passe au combat et en revient, et part avec sa zone', () => {
    const b = lancer(TERTRE.id);
    b.setState({ battle: null, mode: 'exploration', partyPos: { x: 6, y: 5 } });
    b.setState({ scene: plaine() });
    jouer(b, TERTRE.id, b.getState().party[0]);
    const posees = () => [sol(b), b.getState().battle?.zones?.length ?? 0, b.getState().scene!.zonesPosees?.length ?? 0];
    expect(posees()).toEqual([5, 0, 1]);
    const mage = { ...structuredClone(b.getState().party[0]), pos: { x: 6, y: 5 } };
    b.setState({ mode: 'battle', battle: { ...SANS_COMBATTANT, combatants: [mage], order: ['mage'], baseOrder: ['mage'], zones: b.getState().scene!.zonesPosees } });
    expect(posees()).toEqual([5, 1, 0]);
    b.setState({ battle: null, mode: 'exploration' });
    expect(posees()).toEqual([5, 0, 1]);
    b.getState().avancerLHorloge(60);
    expect([...posees(), b.getState().scene!.solsPoses]).toEqual([0, 0, 0, undefined]);
  });
  it('une mare posée ferme ses cases au chemin, qui la contourne', () => {
    const b = lancer(MARE.id), { scene, battle } = b.getState();
    const e = battle!.combatants[1], env = moveEnv(scene, battle!, e, cat);
    expect(tileAt(scene!, 6, 5, 0, cat)).toBe('eau');
    const ouverte = (s: Scene) => reachable(s, { x: 9, y: 6 }, 5, moveEnv(s, battle!, e, cat)).has('7,6');
    expect([ouverte(plaine()), ouverte(scene!)]).toEqual([true, false]);
    const chemin = pathTo(scene!, { x: 10, y: 5 }, { x: 2, y: 5 }, env) ?? [];
    expect([chemin.length > 0, chemin.some((p) => tileAt(scene!, p.x, p.y, 0, cat) === 'eau')]).toEqual([true, false]);
  });
  it('« sol » change le terrain ou la hauteur', () => {
    const lu = (sol: object) => jugerSousCatalogue(cat, () => effetsDeSortSchema.safeParse({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', sol }] } }).success);
    expect([lu({ hauteurM: { metres: 2 } }), lu({ terrain: { id: 'eau' } }), lu({ permanent: true }), lu({})]).toEqual([true, true, false, false]);
  });
});
