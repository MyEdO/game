import { beforeEach, describe, expect, it } from 'vitest';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { footprintN, footprintsOverlap } from './monde/footprint';
import { moveEnv, seChevauchent } from './monde/combatGeometry';
import { reachable } from './monde/path';
import { type Scene, type SceneEntity } from './monde/scene';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Deux créatures `creature` posées en (4,`y`) et en (5,`y`), le groupe en `groupe`. */
const arene = (creature: string, groupe: { x: number; y: number }, y = 4): Scene => ({
  ...emptyScene('scene-test', 16, 16),
  entryPoints: { start: groupe },
  entities: [4, 5].map((x, i): SceneEntity => ({ id: `c${i}`, kind: 'personnage', pos: { x, y }, creature: { id: creature } })),
  encounters: [{ id: 'enc', depart: { id: 'start' }, members: [0, 1].map((i) => ({ entityId: { id: `c${i}` } })) }],
});
/** Les combattants du combat ouvert sur `scene`, un héros au départ du groupe. */
function ouvrir(scene: Scene): Combatant[] {
  banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
  banc.getState().lancerLaScene(scene);
  banc.getState().lancerLeCombat('enc');
  return banc.getState().battle!.combatants;
}
const chevauchent = (a: Combatant, b: Combatant) => footprintsOverlap(a.pos!, footprintN(a), b.pos!, footprintN(b));

describe('à l’ouverture du combat, aucun corps ne tient les cases d’un autre (LDB 15 l.12)', () => {
  it('deux Géants posés à une case d’écart s’écartent, et chacun peut bouger', () => {
    const [c0, c1] = ouvrir(arene('geant', { x: 14, y: 14 })).filter((c) => c.camp === 'ennemis');
    expect(c0.pos).toEqual({ x: 4, y: 4 });
    expect(chevauchent(c0, c1)).toBe(false);
    const { battle, scene, catalogue } = banc.getState();
    for (const c of [c0, c1]) expect(reachable(scene!, c.pos!, 4, moveEnv(scene!, battle!, c, catalogue)).size, c.id).toBeGreaterThan(1);
  });

  it('au déplacement libre aussi : leurs disques s’écartent, et chacun peut bouger', () => {
    const [c0, c1] = ouvrir({ ...arene('geant', { x: 14, y: 14 }), deplacement: 'libre' }).filter((c) => c.camp === 'ennemis');
    const { battle, scene, catalogue } = banc.getState();
    expect(seChevauchent(scene!, c0, { ...c1, pos: { ...c0.pos!, x: c0.pos!.x + 1 } }, catalogue), 'une case les superpose').toBe(true);
    expect(seChevauchent(scene!, c0, c1, catalogue)).toBe(false);
    for (const c of [c0, c1]) expect(reachable(scene!, c.pos!, 4, moveEnv(scene!, battle!, c, catalogue)).size, c.id).toBeGreaterThan(1);
  });

  it('un Géant posé au bord, à moitié hors de la carte, y rentre tout entier', () => {
    const geants = ouvrir(arene('geant', { x: 14, y: 2 }, 15)).filter((c) => c.camp === 'ennemis');
    for (const c of geants) expect(c.pos!.y + footprintN(c), c.id).toBeLessThanOrEqual(16);
    expect(chevauchent(geants[0], geants[1])).toBe(false);
  });

  it('deux corps d’une case restent où ils sont posés', () => {
    const [c0, c1] = ouvrir(arene('gobelin', { x: 14, y: 14 })).filter((c) => c.camp === 'ennemis');
    expect([c0.pos, c1.pos]).toEqual([{ x: 4, y: 4 }, { x: 5, y: 4 }]);
  });

  it('un héros au départ sous un Géant se forme hors de tout son corps, sans que le Géant bouge', () => {
    const tous = ouvrir(arene('geant', { x: 5, y: 5 }));
    const heros = tous.find((c) => c.camp === 'groupe')!;
    expect(tous.find((c) => c.camp === 'ennemis')!.pos).toEqual({ x: 4, y: 4 });
    for (const c of tous) if (c !== heros) expect(chevauchent(heros, c), c.id).toBe(false);
  });
});
