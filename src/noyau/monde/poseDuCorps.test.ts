/** Le corps posé se serre où le lieu ne porte pas son empreinte entière (#5855). LDB 15 l.12 ; ADE II 11 l.29 ; LRCC 80 l.53 ; LSS 38 l.25 */
import { emptyScene } from './sceneNeuve';
import { poserLEtat } from '../../engine/poseDesEtats';
import { COND } from '../../engine/etatsNommes';
import { describe, expect, it } from 'vitest';
import type { SizeCategory } from '../../engine/size';
import { catalogueDuBanc, ouvrirLeBanc } from '../banc.testkit';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { casesTenues, moveEnv } from './combatGeometry';
import { coteEntier, coteSerre, footprintN } from './footprint';
import { pathTo, reachable } from './path';
import { poseEn } from './poseDuCorps';
import { type Scene } from './scene';
import { placeCombatant } from './spawn';
import { zoneTraversee } from './zones';

const CAT = catalogueDuBanc();

/** Une plaine de 12 × 7 barrée en x = 5 d'un mur percé de `large` cases, depuis y = 2. */
function percee(large: number): Scene {
  const s = emptyScene('percée', 12, 7);
  s.layers[0].tiles = s.layers[0].tiles.map((t, i) => (i % 12 === 5 && (Math.floor(i / 12) < 2 || Math.floor(i / 12) >= 2 + large) ? 'mur' : t));
  return s;
}
const corps = (size: SizeCategory, footprint?: number) => combattantDeTest({ id: size, size, ...(footprint ? { footprint } : {}) });

describe('le corps posé et le côté où il se serre', () => {
  it('le plus petit côté où passe un corps est celui de son diamètre, à l’échelle de la grille', () => {
    expect((['moyenne', 'grande', 'enorme', 'monstrueuse'] as const).map((t) => [coteEntier(corps(t), CAT), coteSerre(corps(t), 2, CAT), coteSerre(corps(t), 1, CAT)]))
      .toEqual([[1, 1, 1], [2, 1, 2], [3, 2, 3], [4, 3, 4]]);
    expect(coteSerre(corps('grande', 2), 2, CAT)).toBe(2);
  });

  it.each<[SizeCategory, number, number]>([['grande', 1, 1], ['grande', 2, 2], ['enorme', 1, 3], ['enorme', 2, 2]])(
    '%s dans une percée de %i case : il occupe un côté de %i', (taille, large, cote) => {
      expect(footprintN(poseEn(percee(large), corps(taille), { x: 5, y: 2 }, CAT), CAT)).toBe(cote);
    });

  it('il ne tient plus que les cases où il se serre, et reprend les siennes dès qu’il en sort', () => {
    const s = percee(1), ogre = corps('grande');
    placeCombatant(ogre, s, { x: 5, y: 2 }, CAT);
    expect([...casesTenues([ogre], ogre.altitude, () => true)]).toEqual(['5,2']);
    placeCombatant(ogre, s, { x: 6, y: 2 }, CAT);
    expect([...casesTenues([ogre], ogre.altitude, () => true)].sort()).toEqual(['6,2', '6,3', '7,2', '7,3']);
  });

  it('un passage bas d’une case ne s’ouvre à une Grande qu’À Terre', () => {
    const s = percee(1);
    s.layers[0].tiles[2 * 12 + 5] = 'passage-bas';
    const passe = (aTerre: boolean) => {
      const ogre = corps('grande');
      if (aTerre) poserLEtat(ogre, COND.aTerre, 1, CAT);
      placeCombatant(ogre, s, { x: 3, y: 2 }, CAT);
      return reachable(s, ogre.pos!, 6, moveEnv(s, { combatants: [ogre], zones: [] }, ogre, CAT), CAT).has('5,2');
    };
    expect([passe(false), passe(true)]).toEqual([false, true]);
  });

  it('une zone derrière le mur du couloir où il se serre ne le touche pas au passage', () => {
    const s = emptyScene('deux couloirs', 8, 2), ogre = corps('grande');
    s.walls = Array.from({ length: 8 }, (_, x) => ({ x, y: 1, side: 'N' as const }));
    placeCombatant(ogre, s, { x: 0, y: 0 }, CAT);
    const chemin = pathTo(s, ogre.pos!, { x: 6, y: 0 }, moveEnv(s, { combatants: [ogre], zones: [] }, ogre, CAT), CAT)!;
    expect([1, 0].map((y) => zoneTraversee({ tiles: [{ x: 3, y }] }, ogre, chemin, s, CAT))).toEqual([false, true]);
  });

  it('un cavalier ne tient pas plus que ses cases sur une monture serrée', () => {
    const monture = poseEn(percee(2), corps('enorme'), { x: 5, y: 2 }, CAT);
    expect([monture, { ...corps('moyenne'), pos: { ...monture.pos } }].map((c) => footprintN(c, CAT))).toEqual([2, 1]);
  });

  it.each([['d’un couloir', 8], ['d’une porte de deux cases', 2]])('un mur dressé sous lui le serre, un mur ôté le rend à ses cases : celui %s', (_nom, long) => {
    const s = emptyScene('dressée', 12, 6), ogre = corps('grande');
    placeCombatant(ogre, s, { x: 2, y: 2 }, CAT);
    const banc = ouvrirLeBanc({ catalogue: CAT, etat: { scene: s, battle: { combatants: [ogre], order: [ogre.id], turn: 0, zones: [] } as never } });
    const cote = () => footprintN(banc.getState().battle!.combatants[0], CAT);
    const murs = Array.from({ length: long }, (_, x) => ({ x: x + 2, y: 3, side: 'N' as const }));
    const vus = [s, { ...s, walls: murs }, { ...s }].map((scene) => { banc.setState({ scene }); return cote(); });
    expect(vus).toEqual([2, 1, 2]);
  });
});
