/**
 * z-blindness du placement de ZONE (#798) — deux sites `combat/lancement.ts` :
 *  - `castCommitZone` (pose au CLIC d'un sort à ZdE, LDB 46/47) : `inZone` filtrait en Chebyshev 2D
 *    (`chebyshev(c.pos, pt)`) SANS comparer l'étage — une cible de même (x,y) à un autre étage que le
 *    point cliqué se retrouvait dans la zone.
 *  - `placeZoneFromOp` (zone PERSISTANTE posée par un sort, `applyCast` → `placeSpellZone`) : les cases
 *    (`discTiles`/`wallTiles`) ne portaient PAS l'étage de la cible → `zoneCovers` (qui compare
 *    `t.z ?? 0`/`p.z ?? 0`) traitait la zone comme posée au REZ, quel que soit l'étage réel de la cible.
 * Ce module verrouille les deux — même patron que `zoneAreaTiles` (`z` propagé, #782/#799).
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { castCommitZone } from './combat/lancement';
import { applyCast } from './combat/resolutionDuSort';
import { zoneCovers } from './monde/zones';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { findSpellById } from '../data';
import type { Combatant } from '../engine/types';
import type { CastResult } from '../engine/magic';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { initialNet } from './etat';
import { testScene } from '../scenes/scene.testkit';
import { drFixe } from '../engine/tests.testkit';
import { PROJECTILE_DE_ZONE, poserLesSorts } from './sortDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { incantationPosee } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

poserLesSorts(PROJECTILE_DE_ZONE);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const okCast = (): CastResult => ({ cast: true, roll: 11, target: 80, sl: drFixe(4), isCritical: false, isFumble: false });

function caster(x: number, y: number, z: number, id = 'caster'): Combatant {
  const h = herosDeScenario(idsDeTest, 'sorcier');
  h.id = id; h.label = id; h.pos = { x, y, z };
  poserLesBlessures(h, blessuresDeBase(99, 99, h));
  const sk = h.skills.find((s) => s.id === 'langue');
  if (sk) sk.advances = Math.max(sk.advances, 40);
  else h.skills.push({ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 } as never);
  h.spells = [PROJECTILE_DE_ZONE.id, 'sang-de-la-terre', ...(h.spells ?? [])];
  return h;
}

const foe = (id: string, x: number, y: number, z: number, wounds = 40): Combatant =>
  (blessuresSurLeProfil({ id, label: id, name: id, camp: 'ennemis', pos: { x, y, z }, wounds: blessuresDeBase(wounds), advantage: elanFixe(0),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, conditions: [], traits: [], talents: [], skills: [], weapons: [] })) as unknown as Combatant;

describe('Placement de zone — z-blindness (#798)', () => {
  beforeEach(() => { banc.getState().ensemencerLeTirage(17); });

  it("castCommitZone : le clic sur l'étage 1 ne touche PAS un ennemi de même (x,y) posté à l'étage 0", () => {
    const c = caster(5, 5, 1);
    const sameFloor = foe('e-same', 8, 5, 1);
    const ghost = foe('e-ghost', 8, 5, 0); // même (x,y), étage 0
    const battle = {
      combatants: [c, sameFloor, ghost], order: [c.id, 'e-same', 'e-ghost'], baseOrder: [c.id, 'e-same', 'e-ghost'],
      turn: 0, round: 1, action: 'incantation', selectedSpellId: PROJECTILE_DE_ZONE.id, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never;
    banc.setState({ battle, scene: undefined, party: [] });
    banc.setState({
      ...incantationPosee({
        casterId: c.id, targetId: c.id, spellId: PROJECTILE_DE_ZONE.id, missile: true,
        result: okCast() as never,
        zone: { center: null, placing: true },
      } as never),
    });
    castCommitZone(banc.getState, banc.setState, { x: 8, y: 5, z: 1 });
    const get = (id: string) => banc.getState().battle!.combatants.find((cc) => cc.id === id)!;
    expect(get('e-same').wounds.current).toBeLessThan(40); // même étage que le point cliqué → touché
    expect(get('e-ghost').wounds.current).toBe(40); // autre étage, même (x,y) -> hors de l'aire (non touché)
  });

  it('le refus d’une zone hors de portée revient au siège du lanceur', () => {
    const c = caster(1, 1, 0);
    c.characteristics['force-mentale'] = 10;
    const e = foe('e', 7, 4, 0);
    const order = [c.id, e.id];
    banc.setState({
      mode: 'battle', scene: testScene(), party: [c], journal: [],
      battle: { combatants: [c, e], order, baseOrder: order, turn: 0, round: 1, action: 'incantation', selectedSpellId: PROJECTILE_DE_ZONE.id,
        reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
      ...incantationPosee({ casterId: c.id, targetId: c.id, spellId: PROJECTILE_DE_ZONE.id, missile: true, result: okCast(),
        zone: { center: null, placing: true } }),
      net: { ...initialNet(), mode: 'hote', ownership: { [c.id]: 1 }, slots: [1, 0, 0, 0] },
    });
    const refus = vi.fn();
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'cliquerLaCase', [{ x: 21, y: 15 }], refus)).toBe('appliquee');
    expect(refus.mock.calls).toEqual([[{ motif: 'zoneHorsDePortee', sort: { id: PROJECTILE_DE_ZONE.id }, portee: 5 }]]);
    expect(banc.getState().journal).toEqual([]);
    expect(incantationEnCours(banc.getState())?.zone?.placing).toBe(true);
  });

  it("placeZoneFromOp : la zone persistante posée à l'étage de la cible ne couvre pas le même (x,y) à un autre étage", () => {
    const c = caster(5, 10, 1);
    c.pos = { x: 5, y: 10, z: 1 };
    const battle = { combatants: [c], order: [c.id], baseOrder: [c.id], turn: 0, round: 1, acted: false, log: [], over: null, zones: [] } as never;
    banc.setState({ battle, scene: undefined, party: [] });
    const ok = okCast();
    applyCast(banc.getState, banc.setState, PASSE, c, [c], findSpellById('sang-de-la-terre')!, ok, false);
    const zone = (banc.getState().battle!.zones ?? []).find((z) => z.label === findSpellById('sang-de-la-terre')!.label)!;
    expect(zone).toBeTruthy();
    expect(zone.tiles.length).toBeGreaterThan(0);
    expect(zone.tiles.some((t) => t.x === 5 && t.y === 10 && (t.z ?? 0) === 1)).toBe(true);
    expect(zoneCovers(zone, { pos: { x: 5, y: 10, z: 0 } })).toBe(false); // même case, étage 0 : PAS couverte
    expect(zoneCovers(zone, { pos: { x: 5, y: 10, z: 1 } })).toBe(true); // étage de la cible : couverte
  });

  // #1176 : la géométrie de pose (discTiles/wallTiles) n'est pas bornée — une zone posée au COIN
  // stockait des cases négatives dans `battle.zones`, que le builder de surbrillances émettait telles
  // quelles. L'invariant se tient au SITE D'ÉCRITURE (`clampZoneTiles`).
  it('placeZoneFromOp : une zone posée au coin ne stocke QUE des cases de la carte', () => {
    const c = caster(0, 0, 0);
    c.pos = { x: 0, y: 0 };
    const battle = { combatants: [c], order: [c.id], baseOrder: [c.id], turn: 0, round: 1, acted: false, log: [], over: null, zones: [] } as never;
    banc.setState({ battle, scene: emptyScene('scene-test', 6, 6), party: [] });
    applyCast(banc.getState, banc.setState, PASSE, c, [c], findSpellById('sang-de-la-terre')!, okCast(), false);
    const zone = (banc.getState().battle!.zones ?? []).find((z) => z.label === findSpellById('sang-de-la-terre')!.label)!;
    expect(zone).toBeTruthy();
    expect(zone.tiles.length).toBeGreaterThan(0);
    expect(zone.tiles.filter((t) => t.x < 0 || t.y < 0 || t.x >= 6 || t.y >= 6)).toEqual([]);
    expect(zone.tiles.some((t) => t.x === 0 && t.y === 0)).toBe(true); // le centre reste posé
  });
});
