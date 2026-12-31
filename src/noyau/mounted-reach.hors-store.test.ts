/**
 * Combat monté (LDB 14) — la portée/adjacence de MÊLÉE se mesure depuis l'empreinte de la MONTURE
 * (« le couple partage la position et l'empreinte de la monture »), pas depuis le cavalier 1×1. Sinon un
 * cavalier sur un cheval Grand (2×2) ne peut pas frapper une cible collée à la croupe (distante de 2 du
 * cavalier mais de 1 de la monture) — et une Charge qui bouge par la monture puis refuse l'attaque par le
 * cavalier laisse une cascade d'attaque orpheline (soft-lock de fin de tour).
 */
import { findTrappingById } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { spawnEnemy } from './monde/spawn';
import { mountUp } from './mount';
import { applyZoneCrossings } from './combatPlacement';
import { attackPlan, resolveAttack } from './combat/resolution';
import { previewAttack } from './combat/apercu';
import { firedWeapon } from './combat/arme';
import { distanceDeContact } from './monde/footprint';
import { testScene } from '../scenes/scene.testkit';
import { jeterLeD100 } from './battleRng.testkit';
import { surLOccupant, traverseeGardee } from './monde/zones.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { BattleZone } from './monde/zones';
import { sourceDeLaGraine } from './rollSeam';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function setup() {
  const hero = tousLesHerosDeScenario(idsDeTest)[0];
  hero.weapons = [{ name: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] as never; // Allonge 1
  const mount = spawnEnemy({ ref: 'cheval' }, 'mount-1', { x: 11, y: 9 }, sourceDeLaGraine);
  mount.size = 'grande'; // empreinte 2×2 → couvre (11,9)(12,9)(11,10)(12,10)
  mountUp(hero, mount, []); // appairage : hero.pos := (11,9), hero.mountId/mount.riderId
  const foe = spawnEnemy({ ref: 'humain' }, 'foe', { x: 13, y: 10 }, sourceDeLaGraine); // adjacent à la monture, à 2 du cavalier
  const battle = {
    combatants: [hero, mount, foe], order: [hero.id, 'mount-1', 'foe'], baseOrder: [hero.id, 'mount-1', 'foe'],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as never;
  banc.setState({ battle, scene: testScene(), party: [] });
  return { hero, mount, foe };
}

beforeEach(() => {
  banc.setState({ battle: null, party: [], journal: [] });
  banc.getState().ensemencerLeTirage(1);
});

describe('portée de mêlée d’un cavalier = empreinte de la monture', () => {
  it('prémisse : le cavalier est à distance 2 de la cible, la monture à 1', () => {
    const { hero, mount, foe } = setup();
    expect(distanceDeContact(banc.getState().scene, hero, foe)).toBe(2); // cavalier 1×1 en (11,9)
    expect(distanceDeContact(banc.getState().scene, mount, foe)).toBe(1); // monture 2×2 → croupe en (12,10) ↔ (13,10)
  });

  it('attackPlan : cible adjacente à la MONTURE → attaque directe (pas Charge ni blocage)', () => {
    const { hero, foe } = setup();
    const plan = attackPlan(() => banc.getState(), hero, foe);
    expect(plan.kind).toBe('attaque');
  });

  it('previewAttack : la cible est À PORTÉE de mêlée pour le cavalier monté', () => {
    const { hero, foe } = setup();
    const pv = previewAttack(() => banc.getState(), hero, foe);
    expect(pv.kind).toBe('melee');
    expect(pv.inRange).toBe(true);
  });

  it('resolveAttack : un cavalier au contact PAR SA MONTURE résout l’attaque (≠ null → pas de cascade orpheline)', () => {
    const { hero, foe } = setup();
    // fromCharge=true (chemin de la charge montée) : sans le fix, dist cavalier 2 > Allonge 1 → null → soft-lock.
    const r = resolveAttack(() => banc.getState(), hero, foe, firedWeapon(findTrappingById, banc.getState().scene, hero, foe, undefined, banc.getState().battle?.combatants), jeterLeD100, undefined, true);
    expect(r).not.toBeNull();
    expect(r!.res).toBeTruthy();
  });
});

describe('traversée d’une zone par un couple monté = empreinte de la monture (LDB 14 l.177 ; LDB 48 l.284, l.745)', () => {
  const blesse: GameOp = { op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true };
  /** Le couple va de (11,9) à (12,9) ; seule la croupe de la monture passe par la rangée 10. */
  function traverser(rangee: number, zone: Partial<BattleZone>) {
    const { hero, mount } = setup();
    for (const c of [hero, mount]) poserLesBlessures(c, blessuresDeBase(30, 30, c));
    banc.getState().battle!.zones = [{ label: 'Mur de feu', tiles: [{ x: 13, y: rangee }], duration: { scale: 'rounds', left: 3 }, source: { kind: 'sort', id: 'mur-de-feu' }, onCross: surLOccupant(blesse), ...zone }];
    applyZoneCrossings(banc.getState, banc.setState, hero, { x: 11, y: 9 }, [{ x: 12, y: 9 }]);
    return [hero, mount].map((c) => c.wounds.max - c.wounds.current);
  }

  it('le mur que seule la monture touche brûle le cavalier et sa monture ; hors d’elle, personne', () => {
    expect([traverser(10, {}), traverser(11, {})]).toEqual([[5, 5], [0, 0]]);
  });

  it('la zone à Test que seule la monture touche se teste pour chacun', () => {
    const testes = (rangee: number) => {
      traverser(rangee, { onCross: traverseeGardee({ characteristic: 'agilite', difficulty: 'difficile' }, blesse) });
      const { battle, pendingCascade } = banc.getState();
      const etapes = pendingCascade?.participants.filter((e) => e.kind === 'testDeclenche').map((e) => e.actorId) ?? [];
      return [...etapes, ...battle!.log.filter((l) => l.entree.sorte === 'jet').map((l) => l.actorId)];
    };
    expect(testes(11)).toEqual([]);
    expect(testes(10)).toEqual([setup().hero.id, 'mount-1']);
  });
});
