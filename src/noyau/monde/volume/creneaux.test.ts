import { describe, expect, it } from 'vitest';
import { emptyScene, type Scene } from '../scene';
import { cretesDePerimetre } from './creneaux';
import { catalogueDeTest, livreDe } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../../banc.testkit';

const CAT = catalogueDeTest(livreDe(catalogueDuBanc()));
/** Une apparence à couronne, un terrain à bloc plein, un sol bâti sans bloc et le terrain de l'absence du catalogue. */
const crenelure = CAT['structureAppearance.json'].find((a) => a.parapet)!.id;
const MUR = CAT['terrains.json'].find((t) => t.solidHeightM !== undefined)!.id;
const PLANCHER = CAT['terrains.json'].find((t) => t.built && t.walkable && t.solidHeightM === undefined)!.id;
const VIDE = CAT['terrains.json'].find((t) => t.absence)!.id;

/** Une scène de 4 × 3 cases : sa couche du sol, puis chaque couche de `hautes`, toutes vides hors des cases dites, à
 *  la case `i` le terrain, la hauteur et la crénelure (`crenelure`) que leur donne `cases`. */
function scene(cases: Record<number, { z: number; terrain: string; hauteur: number }[]>, hautes: number[] = []): Scene {
  const vide = emptyScene('crete-d-epreuve', 4, 3, CAT);
  const couche = (z: number, base: Scene['layers'][number]) => ({
    ...base,
    z,
    tiles: base.tiles.map((t, i) => cases[i]?.find((c) => c.z === z)?.terrain ?? (z === 0 ? t : VIDE)),
    height: base.tiles.map((_, i) => cases[i]?.find((c) => c.z === z)?.hauteur ?? 0),
    crenellated: base.tiles.map((_, i) => (cases[i]?.some((c) => c.z === z) ? crenelure : null)),
  });
  return { ...vide, layers: [couche(0, vide.layers[0]), ...hautes.map((z) => couche(z, vide.layers[0]))] };
}

/** Les côtés de la case (x, y) où se dresse une crête, rangés. */
const cotes = (s: Scene, x: number, y: number) => cretesDePerimetre(s, CAT).filter((c) => c.case.x === x && c.case.y === y).map((c) => `${c.arete.side}@${c.arete.x},${c.arete.y}`).sort();

describe('la crête de périmètre d’une zone crénelée (#6518)', () => {
  it('file sans crête d’une case de courtine à la suivante, garde la sienne à la tour au-dessus de la courtine, aucune à la courtine contre la tour', () => {
    const s = scene({ 5: [{ z: 0, terrain: MUR, hauteur: 0 }], 6: [{ z: 0, terrain: MUR, hauteur: 0 }], 7: [{ z: 0, terrain: MUR, hauteur: 4 }] });
    expect(cotes(s, 1, 1)).toEqual(['N@1,1', 'N@1,2', 'E@0,1'].sort());
    expect(cotes(s, 2, 1)).toEqual(['N@2,1', 'N@2,2'].sort());
    expect(cotes(s, 3, 1)).toEqual(['E@2,1', 'E@3,1', 'N@3,1', 'N@3,2'].sort());
  });

  it('garde la crête d’un rempart contre la colonne voisine dont la seule surface crénelée le domine de plus d’un pas', () => {
    const s = scene({ 5: [{ z: 0, terrain: MUR, hauteur: 0 }], 6: [{ z: 1, terrain: PLANCHER, hauteur: 12 }] }, [1]);
    expect(cotes(s, 1, 1)).toContain('E@1,1');
  });
});
