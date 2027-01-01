/**
 * Le pas, le flanc d'une diagonale et la projection d'un corps lisent le relief et toutes les couches de leur colonne.
 * LDB 15 l.12, l.80 ; LDB 47 l.477 ; #7682, #5841, #5842
 */
import { describe, expect, it } from 'vitest';
import type { Terrain } from '../../data/schemas/defs-scenes/scene';
import { tileKey, walkNeighbors, type Pt } from './path';
import { pullToward, pushAway } from './projection';
import { type Scene } from './scene';
import { emptyScene } from './sceneNeuve';

const libre = { blocked: new Set<string>() };
const EST = { gx: 1, gy: 0 }, OUEST = { gx: -1, gy: 0 }, SUD_EST = { gx: 1, gy: 1 };

/** Une scène dont chaque couche se lit en rangées de colonnes : un chiffre est la hauteur (m) de son sol, `#` un mur, `~` une
 *  eau à 0 m, `.` rien. */
function relief(...couches: string[][]): Scene {
  const h = couches[0].length, w = couches[0][0].length, s = emptyScene('relief', w, h);
  const cases = (rangees: string[]) => rangees.join('').split('');
  s.layers = couches.map((rangees, z) => ({
    z,
    tiles: cases(rangees).map((c) => (({ '#': 'mur', '~': 'eau', '.': 'vide' } as Record<string, string>)[c] ?? 'herbe') as Terrain),
    height: cases(rangees).map((c) => Number(c) || 0),
  }));
  return s;
}
const voisins = (s: Scene, p: Pt) => walkNeighbors(s, p).map((n) => tileKey(n.x, n.y, n.z ?? 0));

describe('le pas et le flanc d’une diagonale', () => {
  it('une diagonale au bord d’une falaise coupe le coin : fermée dans les deux sens', () => {
    const s = relief(['00', '40']);
    expect(voisins(s, { x: 0, y: 0 })).toEqual(['1,0']);
    expect(voisins(s, { x: 1, y: 1 })).toEqual(['1,0']);
  });

  it('un flanc d’une autre couche que les deux du pas l’ouvre quand il est relié à ses deux extrémités', () => {
    // Le pas va de la couche 0 à la couche 2 ; son flanc est n’a de surface que sur la couche 1.
    const s = relief(['0.', '0.'], ['.0', '..'], ['..', '.1']);
    expect(voisins(s, { x: 0, y: 0 })).toContain('1,1,2');
    expect(voisins(s, { x: 1, y: 1, z: 2 })).toContain('0,0');
  });
});

describe('la projection d’un corps par-dessus un bord', () => {
  it('il tombe de la hauteur du bord, s’arrête là, et son chemin finit au pied', () => {
    const s = relief(['444000']);
    expect(pushAway(s, EST, { x: 1, y: 0 }, 4, libre)).toEqual({ dest: { x: 3, y: 0 }, pushed: 2, heurte: null, chemin: [{ x: 2, y: 0 }, { x: 3, y: 0 }], chute: 4 });
    expect(pullToward(s, { x: 5, y: 0 }, { x: 2, y: 0 }, 4, libre)).toEqual({ dest: { x: 3, y: 0 }, pulled: 1, chemin: [{ x: 3, y: 0 }], chute: 4 });
  });

  it('d’un étage, il change de couche en tombant', () => {
    const s = relief(['0000'], ['33..']);
    expect(pushAway(s, EST, { x: 0, y: 0, z: 1 }, 3, libre)).toEqual({ dest: { x: 2, y: 0 }, pushed: 2, heurte: null, chemin: [{ x: 1, y: 0, z: 1 }, { x: 2, y: 0 }], chute: 3 });
  });

  it('en diagonale aussi', () => {
    expect(pushAway(relief(['400', '000']), SUD_EST, { x: 0, y: 0 }, 1, libre)).toMatchObject({ dest: { x: 1, y: 1 }, chute: 4 });
  });

  /** `s`, une arête murée entre (0,0) et (1,0) à la couche 0 : sur l'un des deux flancs du pas de (0,0) à (1,1). */
  const muree = (s: Scene): Scene => ({ ...s, walls: [{ x: 0, y: 0, side: 'E' }] });
  const PASSE = { dest: { x: 1, y: 1 }, pushed: 1, heurte: null }, ARRETE = { dest: { x: 0, y: 0 }, pushed: 0, heurte: 'obstacle' };
  it.each<[string, Scene, object]>([
    ['un flanc muré à sa hauteur l’arrête', muree(relief(['00', '00'])), ARRETE],
    ['une falaise qui monte au flanc l’arrête', relief(['04', '00']), ARRETE],
    ['un flanc plus bas le laisse passer', relief(['40', '44']), PASSE],
    ['un flanc sans sol le laisse passer', relief(['0.', '00']), PASSE],
    ['un flanc plein le long d’une chute l’arrête', relief(['48', '00']), ARRETE],
    ['un flanc muré le long d’une chute l’arrête', muree(relief(['44', '00'])), ARRETE],
  ])('un pas en diagonale : %s (LDB 15 l.12, l.80)', (_nom, s, attendu) => {
    expect(pushAway(s, SUD_EST, { x: 0, y: 0 }, 1, libre)).toMatchObject(attendu);
  });

  it('un pas en diagonale passe le flanc que la marche passe, le mur d’une salle dessous fût-il à la couche du corps', () => {
    const s = muree(relief(['30', '33'], ['.3', '..']));
    expect(voisins(s, { x: 0, y: 0 })).toContain('1,1');
    expect(pushAway(s, SUD_EST, { x: 0, y: 0 }, 1, libre)).toMatchObject(PASSE);
  });

  it('une chute en diagonale passe de même le flanc relié à ses deux extrémités', () => {
    const s = muree(relief(['20', '00'], ['.1', '..']));
    expect(pushAway(s, SUD_EST, { x: 0, y: 0 }, 1, libre)).toMatchObject({ ...PASSE, chute: 2 });
  });

  it('une rampe se suit sans chute, changement de couche compris, à la surface la plus proche de sa hauteur', () => {
    const s = relief(['4321'], ['....'], ['...2']);
    expect(pushAway(s, EST, { x: 0, y: 0 }, 3, libre)).toEqual({
      dest: { x: 3, y: 0, z: 2 }, pushed: 3, heurte: null, chemin: [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0, z: 2 }],
    });
  });

  it('dans l’eau, le corps projeté y glisse (LDB 09 l.372)', () => {
    expect(pushAway(relief(['~~~']), EST, { x: 0, y: 0 }, 2, libre)).toMatchObject({ dest: { x: 2, y: 0 }, pushed: 2, heurte: null });
  });

  it.each<[string, Scene, Pt, 'obstacle' | null]>([
    ['une falaise qui monte', relief(['004']), { x: 1, y: 0 }, 'obstacle'],
    ['un mur au bord de l’étage', { ...relief(['000'], ['33.']), walls: [{ x: 1, y: 0, side: 'E', z: 1 }] } as Scene, { x: 1, y: 0, z: 1 }, 'obstacle'],
    ['un garde-corps', { ...relief(['000'], ['33.']), walls: [{ x: 1, y: 0, side: 'E', z: 1, allege: 1 }] } as Scene, { x: 1, y: 0, z: 1 }, 'obstacle'],
    ['le bord de la carte', relief(['444']), { x: 2, y: 0 }, 'obstacle'],
    ['une eau au pied', relief(['44~']), { x: 1, y: 0 }, null],
    ['une eau à sa hauteur', relief(['00~']), { x: 1, y: 0 }, null],
    ['un vide sans fond', relief(['00.']), { x: 1, y: 0 }, null],
    ['un mur d’un étage planté plus bas que lui, que sa masse dépasse', relief(['22#']), { x: 1, y: 0 }, 'obstacle'],
    ['un mur au fond du vide', relief(['00#'], ['44.']), { x: 1, y: 0, z: 1 }, null],
  ])('%s l’arrête en place (LDB 47 l.477)', (_nom, s, p, heurte) => {
    expect(pushAway(s, EST, p, 2, libre)).toMatchObject({ dest: p, pushed: 0, heurte, chemin: [] });
    expect(pushAway(s, EST, p, 2, libre).chute).toBeUndefined();
  });

  it('un occupant au pied le garde au bord sans qu’il le heurte', () => {
    const auBord = { dest: { x: 1, y: 0 }, pushed: 0, heurte: null, chemin: [] };
    expect(pushAway(relief(['4400']), EST, { x: 1, y: 0 }, 2, { blocked: new Set(['2,0']) })).toEqual(auBord);
    expect(pushAway(relief(['4400']), EST, { x: 1, y: 0 }, 2, { ...libre, noStop: new Set(['2,0']) }), 'un plus petit que lui').toEqual(auBord);
    expect(pushAway(relief(['4400']), EST, { x: 0, y: 0 }, 2, { blocked: new Set(['1,0']) }), 'de plain-pied, il le heurte').toMatchObject({ dest: { x: 0, y: 0 }, heurte: 'occupant' });
  });

  it('un corps de 2 cases bascule quand sa course porte son centre au-delà du bord, et tombe tout entier au pied', () => {
    const s = relief(['44440000', '44440000']), env = { ...libre, foot: 2 };
    expect(pushAway(s, EST, { x: 1, y: 0 }, 1, env)).toMatchObject({ dest: { x: 2, y: 0 }, pushed: 1 });
    expect(pushAway(s, EST, { x: 2, y: 0 }, 1, env)).toEqual({ dest: { x: 4, y: 0 }, pushed: 1, heurte: null, chemin: [{ x: 4, y: 0 }], chute: 4 });
  });

  it('un corps de 4 cases dont le centre reste sur le bord y est retenu', () => {
    const rangee = '444400000', s = relief([rangee, rangee, rangee, rangee]), env = { ...libre, foot: 4 };
    expect(pushAway(s, EST, { x: 0, y: 0 }, 1, env)).toEqual({ dest: { x: 0, y: 0 }, pushed: 0, heurte: null, chemin: [] });
    expect(pushAway(s, EST, { x: 0, y: 0 }, 2, env)).toMatchObject({ dest: { x: 4, y: 0 }, pushed: 2, chute: 4 });
  });

  it('un mur au pied, sur l’atterrissage d’un grand corps, est un obstacle', () => {
    const s = { ...relief(['4400', '4400']), walls: [{ x: 2, y: 0, side: 'E' }] } as Scene;
    expect(pushAway(s, EST, { x: 0, y: 0 }, 2, { ...libre, foot: 2 })).toMatchObject({ dest: { x: 0, y: 0 }, heurte: 'obstacle' });
  });

  it('un corps de 2 cases dont une seule rencontre le vide ne tombe pas', () => {
    expect(pushAway(relief(['4440', '4444']), EST, { x: 1, y: 0 }, 2, { ...libre, foot: 2 })).toEqual({ dest: { x: 1, y: 0 }, pushed: 0, heurte: null, chemin: [] });
  });

  it('sur un sol plat, vers l’ouest comme vers l’est, il n’y a ni chute ni changement de couche', () => {
    expect(pushAway(relief(['0000']), OUEST, { x: 3, y: 0 }, 2, libre)).toEqual({ dest: { x: 1, y: 0 }, pushed: 2, heurte: null, chemin: [{ x: 2, y: 0 }, { x: 1, y: 0 }] });
  });
});
