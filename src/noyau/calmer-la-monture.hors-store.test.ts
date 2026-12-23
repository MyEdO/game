/** La monture Brisée : le Test du cavalier pour la calmer, et la fuite où elle l'emporte, sous les deux cœurs. AA 09 l.61-63 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { testScene } from '../scenes/test-fixture';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { COND, poserLEtat, stacks } from '../engine/conditions';
import { distanceEntre } from '../engine/grid';
import { echelleDe } from '../geometry/grid';
import { tileFromKey } from './monde/path';
import { spawnEnemy } from './monde/spawn';
import { computeMoveReach, runEnemyAI } from './combatFlow';
import { offresDeLActif } from './actionRegistry';
import { refusDeCharge } from './refusDuTour';
import { mountUp } from './mount';
import { seedBattleRng } from './battleRng';

const COEURS: [string, () => Catalogue][] = [['4e', () => catalogueDuBanc()], ['5e', catalogueDuJeu5e]];
const EPEE = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hands: 1, hand: 'main' } as unknown as Weapon;
const CENTRE = { x: 10, y: 10 };

describe.each(COEURS)('La monture Brisée, au cœur %s (AA 09 l.61-63)', (coeur, catalogue) => {
  let banc: Banc;
  let cat: Catalogue;
  let cavalier: Combatant;
  let monture: Combatant;
  let adversaire: Combatant;
  const bris = () => stacks(monture, COND.brise, cat);

  function selle(kind: 'heros' | 'ennemi', brise: number, traits: string[] = ['nerveux']) {
    cavalier = kind === 'heros' ? tousLesHerosDeScenario(idsDeTest)[0] : spawnEnemy({ ref: 'humain' }, 'cavalier', CENTRE, undefined, cat);
    cavalier.pos = { ...CENTRE };
    cavalier.weapons = [EPEE];
    cavalier.talents = [];
    cavalier.skills = [...cavalier.skills.filter((s) => s.id !== 'chevaucher'), { id: 'chevaucher', spec: 'cheval', advances: 30 }] as never;
    monture = spawnEnemy({ ref: 'destrier-cheval-de-guerre-lourd' }, 'monture', CENTRE, undefined, cat);
    monture.kind = cavalier.kind;
    monture.traits = [{ id: 'taille', arg: 'grande' }, { id: 'dresse-monture' }, ...traits.map((id) => ({ id }))];
    adversaire = kind === 'heros' ? spawnEnemy({ ref: 'humain' }, 'adversaire', CENTRE, undefined, cat) : tousLesHerosDeScenario(idsDeTest)[0];
    adversaire.pos = { x: CENTRE.x + 6, y: CENTRE.y };
    const combatants = [cavalier, monture, adversaire];
    const order = [cavalier.id, adversaire.id];
    const scene = testScene();
    banc.setState({
      scene: { ...scene, dimensions: { w: 24, h: 24 }, layers: [{ ...scene.layers[0], tiles: Array.from({ length: 576 }, () => 'herbe') }] } as never,
      party: kind === 'heros' ? [cavalier] : [adversaire],
      battle: {
        combatants, order, baseOrder: [...order], turn: 0, round: 1, action: null, selectedSpellId: null,
        reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      } as never,
    });
    relire();
    mountUp(cavalier, monture, [], cat);
    if (brise) poserLEtat(monture, COND.brise, brise, cat);
  }
  const relire = () => { [cavalier, monture, adversaire] = banc.getState().battle!.combatants; };
  const offre = () => {
    const s = banc.getState();
    return offresDeLActif({ scene: s.scene, active: cavalier, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'calmer-la-monture');
  };
  function jeter(d100: number): number {
    banc.getState().jetLancer('test');
    banc.getState().jetImposerLeResultat('test', d100);
    const { sl } = banc.getState().pendingTest!;
    banc.getState().jetValider('test');
    relire();
    return sl;
  }

  beforeEach(() => {
    cat = catalogue();
    banc = ouvrirLeBanc({ catalogue: cat });
    seedBattleRng(8);
  });

  it('s’offre au cavalier de la seule monture Brisée', () => {
    selle('heros', 0);
    expect(offre()).toBeUndefined();
    poserLEtat(monture, COND.brise, 1, cat);
    expect(offre()?.gate.ok).toBe(true);
  });

  it('réussi : un État Brisé de moins, plus un par DR supplémentaire, pour l’Action et par le Test de Chevaucher Intermédiaire', () => {
    selle('heros', 6);
    banc.getState().calmerLaMonture(COND.brise);
    const { sujet, difficulty } = banc.getState().pendingTest!;
    expect(sujet.skill).toEqual({ id: 'chevaucher', spec: 'cheval' });
    expect(difficulty).toBe('intermediaire');
    expect(banc.getState().battle!.acted).toBe(true);
    const dr = jeter(11);
    expect(dr, 'prémisse : des DR en plus').toBeGreaterThan(1);
    expect(bris()).toBe(Math.max(0, 6 - (coeur === '5e' ? dr : 1 + dr)));
  });

  it('raté : la monture reste Brisée, et l’Action est dépensée', () => {
    selle('heros', 2);
    banc.getState().calmerLaMonture(COND.brise);
    jeter(99);
    expect(bris()).toBe(2);
    expect(offre()?.gate.ok).toBe(false);
    banc.getState().calmerLaMonture(COND.brise);
    expect(banc.getState().pendingTest).toBeNull();
  });

  it('le cavalier Brisé lui-même ne la calme pas (LDB 16 l.52)', () => {
    selle('heros', 1);
    poserLEtat(cavalier, COND.brise, 1, cat);
    expect(offre()?.gate.ok).toBe(false);
  });

  it('la monture Brisée ne mène le couple qu’à la fuite : ni pas vers l’adversaire, ni Charge', () => {
    selle('heros', 0);
    const { scene, battle } = banc.getState();
    const echelle = echelleDe(scene);
    const depart = distanceEntre(echelle, cavalier.pos!, adversaire.pos!);
    const approche = () => [...computeMoveReach(banc.getState).keys()].filter((k) => distanceEntre(echelle, tileFromKey(k), adversaire.pos!) < depart).length;
    expect(approche(), 'prémisse : la monture calme approche').toBeGreaterThan(0);
    expect(refusDeCharge(scene, battle!, cavalier, cat)).toBeNull();
    poserLEtat(monture, COND.brise, 1, cat);
    expect(approche()).toBe(0);
    expect(refusDeCharge(scene, battle!, cavalier, cat)?.motif).toBe('montureEmportee');
  });

  it('l’adversaire monté calme sa monture, puis fuit avec elle tant qu’elle reste Brisée', () => {
    selle('ennemi', 9);
    const depart = distanceEntre(echelleDe(banc.getState().scene), cavalier.pos!, adversaire.pos!);
    seedBattleRng(8);
    runEnemyAI(banc.getState, banc.setState, cavalier.id);
    banc.reprendreTout();
    relire();
    expect(banc.getState().battle!.log.some((l) => JSON.stringify(l).includes('calmer-la-monture'))).toBe(true);
    if (bris() && coeur === '4e') expect(distanceEntre(echelleDe(banc.getState().scene), cavalier.pos!, adversaire.pos!)).toBeGreaterThanOrEqual(depart);
  });
});
