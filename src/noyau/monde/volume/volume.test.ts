import { HORS_PROJET } from '../idsDEntites';
import { describe, it, expect } from 'vitest';
import {
  CASES_PAR_MORCEAU,
  couronnesDuMonde,
  posesDesDecors,
  preparerLesPosesDesDecors,
  retraitDuMonde,
  toitsDuMonde,
  toitsLeves,
  volumeDepuis,
  volumeDuMonde,
  type MorceauDuMonde,
  type NappeDuMonde,
  type RetraitDuMonde,
  type VolumeDuMonde,
  blocDeLaCase,
} from './volume';
import { calculProgressif } from './calculProgressif';
import { clearedSpace, nappeKey, shelterField } from './toits';
import { perimeterWallSegs } from '../../sceneEdit.testkit';
import { canonEdge, emptyScene, isWalkable, parapetTilesAbove, setDoorOpen, setStructureDown, setTileCollapsed, type Scene } from '../scene';
import { wallMatterM } from './montants';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { LIVRE_DE_SCENE } from '../sceneCatalogue.testkit';
import { decorDuTerrain, terrainAbsent } from '../terrain';
import { paintTiles } from '../../sceneEdit/terrain';
import { setEdgeWall } from '../../sceneEdit/murs';
import { setSceneEmprises } from '../../sceneEdit/racine';
import { collectionDuCatalogue, type Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../../../engine/idsDeTest.testkit';
import { scenario as brecheAuCanon } from '../../../scenes/test-scenarios/45-breche-au-canon';
import { sceneDeScenarioPosee } from '../../../scenes/fixtures/scenesPosees.testkit';
import { RELAIS_COUVERT, relaisCouvert } from '../../../scenes/fixtures/volumes.testkit';
import { edgeKey } from '../facades';
import { ancreDuDecor } from '../footprint';
import { METRES_PER_LEVEL } from '../relief';
import { couleurDeMatiere, recetteDeMatiere, tintVarFactor } from './matieres';
import { parseHex } from '../../../lib/couleurHex';
import { depuisBase64 } from '../../../lib/base64';
import { triangles, trianglesDuVolume, trianglesMontres } from './volume.testkit';
import { buildScene } from '../../mapSpec';
import { poserLesNavires, poserUnNavire, provenanceDesNavires } from '../../planDeNavire';
import { buildOpaque } from '../lineOfSight';
import { capsSolid } from './floors';
import { facesDuDecor } from './propVolumes';
import { dessusDe, hauteurDuDessus } from './pente';
import { parseAsciiRows } from '../asciiMap';
import { cretesDesFacades } from './creneaux';
import { empriseResolue, facesDeMasse } from './emprises';
import { aretesDeLaScene } from '../aretes';
import type { MaterialRef } from '../../../data/schemas/materials.types';
import { catalogueDuBanc } from '../../banc.testkit';
import { catalogueDeTest, livreDe } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';

const CAT = catalogueDeTest(livreDe(catalogueDuBanc()));

function marche(): Scene {
  const s = emptyScene('scene-test', 2, 1, CAT);
  s.layers[0].tiles = ['plancher', 'plancher'];
  s.layers[0].height = [0, 1.2];
  return s;
}

/** Deux couches de 16 × 9 cases : un plancher au rez, un étage de planches à 3 m, un tonneau à l'étage. */
function deuxEtages(): Scene {
  const s = emptyScene('scene-test', 16, 9, CAT);
  s.layers[0].tiles = Array(16 * 9).fill('plancher');
  s.layers.push({ z: 1, tiles: Array(16 * 9).fill('planches'), height: Array(16 * 9).fill(3) });
  s.entities.push({ id: 'tonneau-1', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 9, y: 2 }, z: 1 });
  return s;
}

/** Un bloc `mur` en (1, 1) au rez, coiffé à l'étage d'un chemin de ronde de pierre portant un tonneau, que ceint la
 *  façade couronnée d'un corps d'ouvrage, et un tablier de planches en (0, 0) à l'étage. */
function cheminDeRonde(): Scene {
  const s = emptyScene('scene-test', 3, 3, CAT);
  s.layers[0].tiles[4] = 'mur';
  s.layers.push({ z: 1, tiles: Array(9).fill('vide'), height: Array(9).fill(0) });
  s.layers[1].tiles[4] = 'pierre';
  s.layers[1].height![4] = 4;
  s.layers[1].tiles[0] = 'planches';
  s.layers[1].height![0] = 4;
  s.entities.push({ id: 'tonneau-1', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 1, y: 1 }, z: 1 });
  const edges = (['N', 'E', 'S', 'O'] as const).map((side) => canonEdge(1, 1, side));
  return { ...s, architecture: [{ id: 'ouvrage', storeys: [], facades: [{ id: 'couronne', z: 1, appearance: 'mur-en-pierre', edges }], masses: [] }] };
}

/** Pour chaque côté de chaque triangle de `g`, l'écart entre sa longueur dans le monde et sa longueur dans ses UV, et la
 *  composante verticale de la normale du triangle. */
const ecartsDesCotes = (g: MorceauDuMonde | NappeDuMonde) => triangles(g).flatMap((t) => ([[0, 1], [1, 2], [2, 0]] as const).map(([a, b]) => ({
  ecart: Math.abs(Math.hypot(t.xs[a] - t.xs[b], t.ys[a] - t.ys[b], t.zs[a] - t.zs[b]) - Math.hypot(t.uvs[a][0] - t.uvs[b][0], t.uvs[a][1] - t.uvs[b][1])),
  ny: t.normale[1],
})));

/** L'écart toléré entre deux longueurs dont chaque extrémité est arrondie au millimètre. */
const TOLERANCE_DES_UV_M = 3e-3;

/** La couleur d'un sommet de la matière `matiere` (`<domaine>--<id>`) teintée à sa position `sommet`. */
const teinteAuSommet = (matiere: string, sommet: { x: number; y: number; z: number }): string => {
  const [domain, id] = matiere.split('--');
  const m = { domain, id } as MaterialRef;
  const k = tintVarFactor(recetteDeMatiere(m, CAT), sommet) / 255;
  return [...parseHex(couleurDeMatiere(m, CAT))!.map((c) => Math.round(Math.min(1, c * k) * 1000) / 1000), 1].join(',');
};

describe('volumeDuMonde (#3476)', () => {
  it('refait les poses, les couleurs et les morceaux sur la même scène quand le catalogue change', () => {
    const scene = marche();
    scene.entities.push({ id: 'table-du-banc', kind: 'prop', decor: { id: 'table' }, pos: { x: 0, y: 0 } });
    const catalogue = (color: string, hM: number) => catalogueDeTest({
      'defauts-de-compilation.json': LIVRE_DE_SCENE['defauts-de-compilation.json'],
      'terrains.json': [
        ...collectionDuCatalogue('terrains', CAT).filter((t) => t.id !== 'plancher'),
        { id: 'plancher', type: 'terrains', label: 'Plancher du banc', maison: 'Sol du banc d’essai', swatch: '#111111', walkable: true, priority: 1, stops: {} },
      ],
      'materials.json': [
        { id: 'bois-chene', type: 'materials', label: 'Bois du banc', domain: 'prop', couleur: color, roughness: 0.6, metalness: 0 },
      ],
      'props.json': [
        { id: 'table', type: 'props', label: 'Table du banc', volume: { capIdentite: 'S', primitives: [
          { kind: 'box', center: { xM: 0, yM: 0, hM: hM / 2 }, size: { xM: 0.5, yM: 0.5, hM }, material: 'bois-chene' },
        ] } },
      ],
    });
    const a = catalogue('#220011', 0.5);
    const b = catalogue('#004422', 1);
    const premier = volumeDepuis(scene, null, undefined, a);
    const repris = volumeDepuis(scene, premier.etat, undefined, b);
    const morceauPose = (volume: VolumeDuMonde) => volume.morceaux.find(({ cle }) => cle.startsWith('pose/'))!;

    expect(posesDesDecors(scene, a).map(({ prop }) => prop)).toEqual(['table']);
    expect(morceauPose(premier.volume).positions).not.toEqual(morceauPose(repris.volume).positions);
    expect(morceauPose(premier.volume).couleurs).not.toEqual(morceauPose(repris.volume).couleurs);
    expect(repris.volume).toEqual(volumeDepuis(scene, null, undefined, b).volume);
    expect(volumeDuMonde(scene, undefined, a)).toEqual(premier.volume);
    expect(volumeDuMonde(scene, undefined, b)).toEqual(repris.volume);
  });

  it('trois sommets par triangle : trois nombres par position et par normale, quatre par couleur opaque, trois nombres de case par triangle', () => {
    for (const m of volumeDuMonde(marche(), undefined, CAT).morceaux) {
      expect(m.positions.length % 9).toBe(0);
      expect(m.normales.length).toBe(m.positions.length);
      expect(m.couleurs.length).toBe((m.positions.length / 3) * 4);
      expect(m.uv.length).toBe((m.positions.length / 3) * 2);
      expect(m.couleurs.every((c) => c >= 0 && c <= 1)).toBe(true);
      expect(m.cases.length).toBe(m.positions.length / 3);
      expect(triangles(m).every((t) => t.couleur[3] === 1)).toBe(true);
    }
  });

  it('les UV d’un triangle gardent la longueur de ses côtés, ceux de la paroi verticale de la marche compris', () => {
    const cotes = volumeDuMonde(marche(), undefined, CAT).morceaux.flatMap(ecartsDesCotes);
    expect(cotes.filter(({ ny }) => ny === 0).length, 'des côtés de paroi verticale').toBeGreaterThan(0);
    expect(Math.max(...cotes.map(({ ecart }) => ecart))).toBeLessThan(TOLERANCE_DES_UV_M);
  });

  it('la hauteur de chaque case par couche, la marche de 1,2 m en paroi verticale', () => {
    const s = marche();
    const v = volumeDuMonde(s, undefined, CAT);
    expect(v.metresParCase).toBe(sceneMetresPerTile(s));
    expect(v.hauteurs).toEqual([{ z: 0, rangees: [[0, 1.2]] }]);
    const tris = trianglesDuVolume(v);
    expect(Math.max(...tris.flatMap((t) => t.ys)), 'le dessus de la case haute').toBe(1.2);
    const parois = tris.filter((t) => Math.abs(t.normale[1]) < 1e-3);
    expect(parois.length, 'une paroi entre les deux cases').toBeGreaterThan(0);
    expect(tris.filter((t) => t.ys.every((y) => y === 1.2)).every((t) => t.case[0] === 1), 'le dessus haut, à la case haute').toBe(true);
  });

  it('le dessus d’une case : normale en haut, dans sa case, la couleur de son terrain à la variance de teinte de son sommet', () => {
    const s = emptyScene('scene-test', 1, 1, CAT);
    s.layers[0].tiles = ['herbe'];
    const v = volumeDuMonde(s, undefined, CAT);
    const dessus = trianglesDuVolume(v).filter((t) => t.normale[1] > 0.99);
    expect(dessus.length).toBeGreaterThan(0);
    expect(dessus.every((t) => t.xs.every((x) => Math.abs(x) <= v.metresParCase / 2 + 1e-3))).toBe(true);
    for (const t of dessus) expect(t.couleur.join(',')).toBe(teinteAuSommet('terrain--herbe', { x: t.xs[0], y: t.ys[0], z: t.zs[0] }));
  });

  it('la teinte d’une matière est continue : deux faces qui partagent un sommet y portent la même couleur', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].tiles = Array(9).fill('herbe');
    const parSommet = new Map<string, Set<string>>();
    const cat = catalogueDeTest({
      ...livreDe(CAT),
      'terrains.json': collectionDuCatalogue('terrains', CAT).map((t) => t.id === 'herbe' ? { ...t, detail: { tintVar: 0.2 } } : t),
    });
    for (const m of volumeDuMonde(s, undefined, cat).morceaux) {
      for (let i = 0; i < m.positions.length / 3; i++) {
        const cle = m.positions.slice(i * 3, i * 3 + 3).join(',');
        (parSommet.get(cle) ?? parSommet.set(cle, new Set()).get(cle)!).add(m.couleurs.slice(i * 4, i * 4 + 4).join(','));
      }
    }
    const partages = [...parSommet.values()];
    expect(new Set(partages.flatMap((c) => [...c])).size, 'la variance de teinte varie d’un sommet à l’autre').toBeGreaterThan(1);
    expect(partages.filter((c) => c.size > 1).length, 'un sommet partagé porte deux couleurs : une couture').toBe(0);
  });

  it('chaque triangle porte la couche de sa case : le plancher de l’étage à z 1, le sol du rez à z 0', () => {
    const s = emptyScene('scene-test', 1, 1, CAT);
    s.layers[0].tiles = ['plancher'];
    s.layers.push({ z: 1, tiles: ['plancher'], height: [3] });
    const tris = trianglesDuVolume(volumeDuMonde(s, undefined, CAT));
    expect(tris.filter((t) => t.ys.every((y) => y === 3)).map((t) => t.case)).toContainEqual([0, 0, 1]);
    expect(tris.filter((t) => t.ys.every((y) => y === 0)).every((t) => t.case[2] === 0)).toBe(true);
  });

  it('dans un morceau, une surface par matière, nommée par son domaine et son id, qui se suivent : le terrain du dessus, le relief de la paroi', () => {
    const s = marche();
    s.reliefDefaults = { ...s.reliefDefaults, cliff: { id: 'pierre' } };
    s.layers[0].tiles = ['plancher', 'terre'];
    s.layers[0].height = [0, 3];
    const [m, ...autres] = volumeDuMonde(s, undefined, CAT).morceaux;
    expect(autres, 'deux cases d’un bloc, sans décor : un seul morceau').toEqual([]);
    expect(m.surfaces.map((x) => x.debut)).toEqual([0, ...m.surfaces.slice(0, -1).map((x) => x.fin)]);
    expect(m.surfaces[m.surfaces.length - 1].fin).toBe(m.positions.length / 3);
    expect(new Set(m.surfaces.map((x) => x.matiere)).size).toBe(m.surfaces.length);
    const tris = triangles(m);
    expect(tris.filter((t) => t.ys.every((y) => y === 3)).map((t) => t.matiere)).toEqual(expect.arrayContaining(['terrain--terre']));
    expect(tris.filter((t) => Math.abs(t.normale[1]) < 1e-3).map((t) => t.matiere)).toContain('relief--pierre');
  });

  it('un décor volumique posé sur sa case : ses faces à sa matière de décor, au-dessus du sol, dans sa case', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].tiles = Array(9).fill('plancher');
    s.layers[0].height = [0, 0, 0, 0, 0.5, 0, 0, 0, 0];
    s.entities.push({ id: 'tonneau-1', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 1, y: 1 } });
    const tris = trianglesDuVolume(volumeDuMonde(s, undefined, CAT)).filter((t) => t.matiere.startsWith('prop--'));
    expect(tris.length).toBeGreaterThan(0);
    expect(tris.every((t) => t.case[0] === 1 && t.case[1] === 1)).toBe(true);
    expect(Math.min(...tris.flatMap((t) => t.ys))).toBeCloseTo(0.5, 2);
    expect(Math.max(...tris.flatMap((t) => t.ys))).toBeGreaterThan(0.5);
  });

  it('les faces d’un décor qui éclaire forment des surfaces à part, qui portent `luminaire` ; celles du même décor sans lumière, non', () => {
    const s = emptyScene('scene-test', 3, 1, CAT);
    s.layers[0].tiles = Array(3).fill('plancher');
    s.entities.push({ id: 'tonneau-eteint', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 0, y: 0 } });
    s.entities.push({ id: 'tonneau-allume', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 2, y: 0 }, light: { radiusM: 5 } });
    const tris = trianglesDuVolume(volumeDuMonde(s, undefined, CAT)).filter((t) => t.matiere.startsWith('prop--'));
    const matieresDe = (x: number) => tris.filter((t) => t.case[0] === x).map((t) => t.matiere).sort();
    expect(tris.filter((t) => t.case[0] === 0).map((t) => t.surface.luminaire)).toEqual(tris.filter((t) => t.case[0] === 0).map(() => undefined));
    expect(tris.filter((t) => t.case[0] === 2).map((t) => t.surface.luminaire)).toEqual(tris.filter((t) => t.case[0] === 2).map(() => true));
    expect(matieresDe(2)).toEqual(matieresDe(0));
    expect(matieresDe(2).length).toBeGreaterThan(0);
  });

  it('le décor que son terrain pose (le bois, ses arbres) se dresse sur chacune de ses cases', () => {
    const s = emptyScene('scene-test', 3, 1, CAT);
    s.layers[0].tiles = ['herbe', 'bois', 'herbe'];
    const tris = trianglesDuVolume(volumeDuMonde(s, undefined, CAT)).filter((t) => t.matiere.startsWith('prop--'));
    expect(tris.map((t) => t.matiere)).toContain('prop--feuillage');
    expect(new Set(tris.map((t) => t.case.join(',')))).toEqual(new Set(['1,0,0']));
  });

  it('chaque paroi d’un bloc plein, celles tournées vers le centre de la carte comprises, a sa normale vers sa voisine (#6687)', () => {
    const plan = parseAsciiRows(['.....', '.#...', '.....', '.....', '.....'], 'herbe', {}, CAT);
    const s = emptyScene('scene-test', plan.w, plan.h, CAT);
    s.layers[0].tiles = plan.tiles;
    const v = volumeDuMonde(s, undefined, CAT);
    const mpt = v.metresParCase;
    const parois = trianglesDuVolume(v).filter((t) => t.case.join(',') === '1,1,0' && Math.abs(t.normale[1]) < 1e-3);
    const versLaVoisine = (t: (typeof parois)[number]): number[] => {
      const dx = t.xs.reduce((a, b) => a + b) / 3 - mpt, dz = t.zs.reduce((a, b) => a + b) / 3 - mpt;
      return Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0, 0] : [0, 0, Math.sign(dz)];
    };
    expect(new Set(parois.map((t) => versLaVoisine(t).join(','))), 'les quatre parois').toEqual(new Set(['0,0,-1', '1,0,0', '0,0,1', '-1,0,0']));
    for (const t of parois) expect(t.normale.map((c) => Math.round(c) + 0), `paroi vers ${versLaVoisine(t).join(',')}`).toEqual(versLaVoisine(t));
  });

  it('chaque contremarche d’une volée a sa normale vers sa marche basse (#6687)', () => {
    const s = emptyScene('scene-test', 5, 1, CAT);
    s.layers[0].tiles = Array(5).fill('pave');
    s.layers[0].height = [2, 1.5, 1, 0.5, 0];
    const v = volumeDuMonde(s, undefined, CAT);
    const mpt = v.metresParCase;
    const hauteurAuPoint = (x: number, y: number): number => {
      const [cx, cy] = [Math.round(x), Math.round(y)];
      return cx < 0 || cx >= 5 || cy !== 0 ? -Infinity : hauteurDuDessus(dessusDe(s, cx, cy, 0, CAT), x - cx, y - cy);
    };
    const contremarches = trianglesDuVolume(v).filter((t) => t.matiere === 'terrain--pave' && Math.abs(t.normale[1]) < 1e-3);
    expect(contremarches.length).toBeGreaterThan(0);
    for (const t of contremarches) {
      const [gx, gz] = [t.xs.reduce((a, b) => a + b) / 3 / mpt, t.zs.reduce((a, b) => a + b) / 3 / mpt];
      const haut = Math.max(...t.ys);
      expect(hauteurAuPoint(gx + t.normale[0] * 0.01, gz + t.normale[2] * 0.01), `dehors de la contremarche en (${gx}, ${gz})`).toBeLessThan(haut - 1e-6);
      expect(hauteurAuPoint(gx - t.normale[0] * 0.01, gz - t.normale[2] * 0.01), `dedans de la contremarche en (${gx}, ${gz})`).toBeCloseTo(haut);
    }
  });
});

describe('les décors posés du volume (#4335)', () => {
  /** Un bois en (1, 0), un tonneau au cap E sur la case haussée (2, 0), un tonneau au cap diagonal en (3, 0), qui ne se
   *  dessine pas en volume. */
  function decors(): Scene {
    const s = emptyScene('scene-test', 4, 1, CAT);
    s.layers[0].tiles = ['herbe', 'bois', 'herbe', 'herbe'];
    s.layers[0].height = [0, 0, 0.5, 0];
    s.entities.push({ id: 'tonneau-e', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 2, y: 0 }, facing: 'E' });
    s.entities.push({ id: 'tonneau-ne', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 3, y: 0 }, facing: 'NE' });
    return s;
  }

  /** Le décor que le bois pose sur sa case (1, 0, 0) : l'essence et le cap que tire `decorDuTerrain`. */
  const duBois = () => decorDuTerrain('bois', 1, 0, 0, CAT)!;

  it('reprend les poses dans l’ordre du terrain et des entités après fermeture d’un lecteur', () => {
    const s = decors();
    const tonneaux = Array.from({ length: 300 }, (_, i) => ({ ...s.entities[0], id: `fut-${i}` }));
    s.entities.push(...tonneaux);
    const lecture = preparerLesPosesDesDecors(s, CAT);
    expect(lecture.next().done).toBe(false);
    lecture.return();
    const reprise = preparerLesPosesDesDecors(s, CAT);
    expect(reprise.next().done).toBe(false);
    const poses = posesDesDecors(s, CAT);
    expect(poses.map((p) => p.cle)).toEqual(['terrain/1,0,0', 'entite/tonneau-e', ...tonneaux.map((e) => `entite/${e.id}`)]);
    expect(poses).toEqual(posesDesDecors({ ...s }, CAT));
    expect(reprise.next().done).toBe(true);
    expect(posesDesDecors(s, CAT)).toBe(poses);
  });

  it('partage le parcours d’un grand terrain et le renouvelle avec ses maisons et son catalogue', () => {
    const s = emptyScene('bois', 64, 64, CAT);
    const maisons: NonNullable<Scene['emprises']> = [];
    const a = preparerLesPosesDesDecors(s, CAT, maisons), b = preparerLesPosesDesDecors(s, CAT, maisons);
    expect(a.next().done).toBe(false);
    expect(b.next().done).toBe(false);
    const poses = posesDesDecors(s, CAT, maisons);
    expect(a.next().done).toBe(true);
    expect(b.next().done).toBe(true);
    expect(posesDesDecors(s, CAT, maisons)).toBe(poses);
    const voisines: NonNullable<Scene['emprises']> = [];
    const autres = posesDesDecors(s, CAT, voisines);
    expect(autres).not.toBe(poses);
    expect(posesDesDecors(s, catalogueDeTest(livreDe(CAT)), voisines)).not.toBe(autres);
  });

  it('conserve une erreur de calcul pour les lecteurs suivants', () => {
    const erreur = new Error('pose impossible');
    function* interrompu() {
      yield;
      throw erreur;
    }
    const calcul = calculProgressif(interrompu());
    const lecture = calcul.preparer();
    expect(lecture.next().done).toBe(false);
    expect(calcul.lire).toThrow(erreur);
    expect(() => lecture.next()).toThrow(erreur);
    expect(calcul.lire).toThrow(erreur);
  });

  it('chaque surface d’un décor porte `decor`, l’id de son type : l’essence du bois, le tonneau de l’entité ; le sol, aucun', () => {
    const tris = trianglesDuVolume(volumeDuMonde(decors(), undefined, CAT));
    const deDecor = tris.filter((t) => t.matiere.startsWith('prop--'));
    expect(new Set(deDecor.map((t) => `${t.case.join(',')} ${t.surface.decor}`))).toEqual(new Set([`1,0,0 ${duBois().prop}`, '2,0,0 tonneau']));
    expect(new Set(tris.filter((t) => !t.matiere.startsWith('prop--')).map((t) => t.surface.decor))).toEqual(new Set([undefined]));
  });

  it('les poses sont celles dont le volume pose les faces : clé, ancre, cap résolu, pied et case de ses triangles', () => {
    const s = decors();
    const tonneau = s.entities.find((e) => e.id === 'tonneau-e')!;
    expect(posesDesDecors(s, CAT)).toEqual([
      { cle: 'terrain/1,0,0', prop: duBois().prop, ancre: { x: 1, y: 0 }, cap: duBois().cap, piedM: 0, case: { x: 1, y: 0, z: 0 } },
      { cle: 'entite/tonneau-e', prop: 'tonneau', ancre: ancreDuDecor(tonneau, sceneMetresPerTile(s), CAT), cap: 'E', piedM: 0.5, case: { x: 2, y: 0, z: 0 }, entId: 'tonneau-e' },
    ]);
    const tris = trianglesDuVolume(volumeDuMonde(s, undefined, CAT)).filter((t) => t.surface.decor === 'tonneau');
    expect(Math.min(...tris.flatMap((t) => t.ys))).toBeCloseTo(0.5, 2);
  });

  it('un décor de biais porte son `biaisDeg`, et ses faces tournent d’autant autour de son ancre, dans le sens horaire de la carte', () => {
    const poser = (biaisDeg?: number) => {
      const s = emptyScene('scene-test', 4, 4, CAT);
      s.entities.push({ id: 'table', kind: 'prop', decor: { id: 'table-2x1' }, pos: { x: 1, y: 1 }, facing: 'S', ...(biaisDeg ? { biaisDeg } : {}) });
      return s;
    };
    const [droite, biaise] = [poser(), poser(24)].map((s) => posesDesDecors(s, CAT)[0]);
    expect(droite).not.toHaveProperty('biaisDeg');
    expect(biaise.biaisDeg).toBe(24);
    const faces = (p: typeof droite) => facesDuDecor(p.prop, { ancre: p.ancre, facing: p.cap, biaisDeg: p.biaisDeg, baseHeightM: p.piedM }, 2, CAT)!.flatMap((f) => f.poly);
    const [avant, apres] = [faces(droite), faces(biaise)], a = (24 * Math.PI) / 180;
    avant.forEach((q, i) => {
      const [x, y] = [q.x - droite.ancre.x, q.y - droite.ancre.y];
      expect(apres[i].x - biaise.ancre.x).toBeCloseTo(x * Math.cos(a) - y * Math.sin(a));
      expect(apres[i].y - biaise.ancre.y).toBeCloseTo(x * Math.sin(a) + y * Math.cos(a));
    });
  });

  it('un décor qui éclaire porte `luminaire` à sa pose comme à ses surfaces', () => {
    const s = decors();
    const eclaire = { ...s, entities: s.entities.map((e) => (e.id === 'tonneau-e' ? { ...e, light: { radiusM: 5 } } : e)) };
    expect(posesDesDecors(eclaire, CAT).find((p) => p.entId === 'tonneau-e')?.luminaire).toBe(true);
    const tris = trianglesDuVolume(volumeDuMonde(eclaire, undefined, CAT)).filter((t) => t.surface.decor === 'tonneau');
    expect(new Set(tris.map((t) => t.surface.luminaire))).toEqual(new Set([true]));
  });
});

describe('les morceaux du volume (#3948)', () => {
  /** Le genre qu'une matière range : `pose` pour un décor ou une crête, `sol` sinon. */
  const genreDe = (matiere: string): string => (matiere.startsWith('prop--') || matiere.startsWith('structure--') ? 'pose' : 'sol');
  /** Les empreintes du volume, par clé de morceau. */
  const empreintes = (v: VolumeDuMonde) => new Map(v.morceaux.map((m) => [m.cle, m.empreinte]));
  /** Les clés des morceaux dont l'empreinte diffère entre `a` et `b`, ou qui ne sont que dans l'un. */
  const bouges = (a: VolumeDuMonde, b: VolumeDuMonde) => {
    const ea = empreintes(a), eb = empreintes(b);
    return [...new Set([...ea.keys(), ...eb.keys()])].filter((k) => ea.get(k) !== eb.get(k)).sort();
  };

  it('toutes les couches en morceaux : chaque face au morceau de sa case et de son genre, aucun vide, chaque clé une fois', () => {
    const v = volumeDuMonde(deuxEtages(), undefined, CAT);
    expect(new Set(v.morceaux.map((m) => m.cle)).size).toBe(v.morceaux.length);
    expect(v.morceaux.every((m) => m.cases.length > 0)).toBe(true);
    for (const t of trianglesDuVolume(v)) {
      const [x, y, z] = t.case;
      expect(t.morceau.cle).toBe(`${genreDe(t.matiere)}/${z}/${Math.floor(x / CASES_PAR_MORCEAU)}/${Math.floor(y / CASES_PAR_MORCEAU)}`);
    }
    expect(v.morceaux.map((m) => m.cle).sort()).toEqual(['pose/1/1/0', 'sol/0/0/0', 'sol/0/0/1', 'sol/0/1/0', 'sol/0/1/1', 'sol/1/0/0', 'sol/1/0/1', 'sol/1/1/0', 'sol/1/1/1']);
    const cases = new Set(trianglesDuVolume(v).map((t) => t.case.join(',')));
    expect(cases.size, 'chaque case des deux couches').toBe(2 * 16 * 9);
  });

  it('la rangée de chaque morceau : le plan de son genre et de sa couche dans le masque', () => {
    const v = volumeDuMonde(deuxEtages(), undefined, CAT);
    const rangee = (cle: string) => v.morceaux.find((m) => m.cle === cle)!.rangee;
    expect([rangee('sol/0/1/1'), rangee('sol/1/0/0'), rangee('pose/1/1/0')]).toEqual([0, 2 * 9, 3 * 9]);
  });

  it('mémoïsé par scène : la même scène rend le même volume, ses nappes et ses couronnes', () => {
    const s = deuxEtages();
    expect(volumeDuMonde(s, undefined, CAT)).toBe(volumeDuMonde(s, undefined, CAT));
    expect(toitsDuMonde(s, undefined, CAT)).toBe(toitsDuMonde(s, undefined, CAT));
    expect(couronnesDuMonde(s, CAT)).toBe(couronnesDuMonde(s, CAT));
  });

  it('deux scènes de même contenu ont les mêmes empreintes', () => {
    expect(volumeDuMonde(deuxEtages(), undefined, CAT)).not.toBe(volumeDuMonde(deuxEtages(), undefined, CAT));
    expect(empreintes(volumeDuMonde(deuxEtages(), undefined, CAT))).toEqual(empreintes(volumeDuMonde(deuxEtages(), undefined, CAT)));
  });

  it('à une retouche, bougent les morceaux dont une face change, et eux seuls : la case en bord de bloc touche aussi son voisin', () => {
    const avant = volumeDuMonde(deuxEtages(), undefined, CAT);
    const tuile = deuxEtages();
    tuile.layers[0].tiles[3 * 16 + 7] = 'pave';
    const apres = volumeDuMonde(tuile, undefined, CAT);
    expect(bouges(avant, apres)).toEqual(['sol/0/0/0', 'sol/0/1/0']);
    const contenu = (m: MorceauDuMonde) => JSON.stringify({ ...m, empreinte: undefined });
    for (const m of apres.morceaux) {
      const avantM = avant.morceaux.find((x) => x.cle === m.cle)!;
      expect(avantM.empreinte === m.empreinte, m.cle).toBe(contenu(avantM) === contenu(m));
    }
    const decor = deuxEtages();
    decor.entities.push({ id: 'tonneau-2', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 2, y: 2 } });
    expect(bouges(avant, volumeDuMonde(decor, undefined, CAT))).toEqual(['pose/0/0/0']);
  });
});

describe('retraitDuMonde (#3948)', () => {
  const octets = (r: RetraitDuMonde) => [...depuisBase64(r.masque)];

  it('deux plans de h rangées de w octets par couche, rien de retiré sans couche active ni couvercle', () => {
    const s = deuxEtages();
    const r = retraitDuMonde(s, undefined, undefined, CAT);
    expect([r.largeur, r.rangees]).toEqual([16, 2 * 2 * 9]);
    expect(octets(r)).toHaveLength(16 * 2 * 2 * 9);
    expect(octets(r).every((o) => o === 0)).toBe(true);
    expect(trianglesMontres(volumeDuMonde(s, undefined, CAT), r)).toHaveLength(trianglesDuVolume(volumeDuMonde(s, undefined, CAT)).length);
  });

  it('sous l’étage, le sol de l’étage et ses décors retirés, le rez montré', () => {
    const s = deuxEtages();
    const vus = trianglesMontres(volumeDuMonde(s, undefined, CAT), retraitDuMonde(s, 0, undefined, CAT));
    expect(vus.length).toBeGreaterThan(0);
    expect(vus.every((t) => t.case[2] === 0)).toBe(true);
    expect(new Set(vus.map((t) => t.case.join(','))).size).toBe(16 * 9);
  });

  it('le chemin de ronde sous la couche active : son sol montré, sa crête et son décor retirés, le tablier voisin retiré', () => {
    const s = cheminDeRonde();
    const vus = trianglesMontres(volumeDuMonde(s, undefined, CAT), retraitDuMonde(s, 0, undefined, CAT)).filter((t) => t.case[2] === 1);
    expect(vus.length).toBeGreaterThan(0);
    expect(vus.every((t) => t.case[0] === 1 && t.case[1] === 1 && t.matiere === 'terrain--pierre')).toBe(true);
    const tout = trianglesDuVolume(volumeDuMonde(s, undefined, CAT)).filter((t) => t.case[2] === 1);
    expect(tout.filter((t) => t.case.join(',') === '1,1,1').map((t) => t.matiere), 'la crête et le décor sont au volume').toEqual(expect.arrayContaining(['structure--mur-en-pierre', expect.stringMatching(/^prop--/)]));
    expect(tout.filter((t) => t.case.join(',') === '0,0,1').map((t) => t.matiere), 'le tablier est au volume').toContain('terrain--planches');
  });

  it('le même chemin de ronde est retiré quand le mur cesse d’être un bloc plein dans le catalogue', () => {
    const s = cheminDeRonde();
    const sansBloc = catalogueDeTest({
      ...livreDe(CAT),
      'terrains.json': collectionDuCatalogue('terrains', CAT).map((t) => t.id === 'mur' ? { ...t, solidHeightM: 0 } : t),
    });
    const cheminVisible = (cat: Catalogue) => trianglesMontres(volumeDuMonde(s, undefined, cat), retraitDuMonde(s, 0, undefined, cat))
      .some((t) => t.case.join(',') === '1,1,1' && t.matiere === 'terrain--pierre');
    expect(cheminVisible(CAT)).toBe(true);
    expect(cheminVisible(sansBloc)).toBe(false);
    expect(cheminVisible(CAT)).toBe(true);
  });

  it('le couvercle retire ses cases, couche comprise, sol et décor', () => {
    const s = cheminDeRonde();
    const vus = trianglesMontres(volumeDuMonde(s, undefined, CAT), retraitDuMonde(s, undefined, new Set(['1,1,1']), CAT));
    expect(vus.some((t) => t.case.join(',') === '1,1,1')).toBe(false);
    expect(vus.some((t) => t.case.join(',') === '0,0,1')).toBe(true);
    expect(vus.some((t) => t.case.join(',') === '1,1,0')).toBe(true);
  });
});

describe('volumeDuMonde, les faces hors de la carte (#3948)', () => {
  const bassin = (): Scene => buildScene({ id: 'bassin', label: 'Bassin', size: [24, 24], terrain: 'eau' }, CAT);
  const surLaCarte = (s: Scene) => ([x, y]: readonly number[]) => x >= 0 && y >= 0 && x < s.dimensions.w && y < s.dimensions.h;

  it('un décor hors de la carte va à la case de la carte la plus proche, montré à sa couche', () => {
    for (const [pos, attendue, cle] of [[{ x: 17, y: 2 }, '15,2,0', 'pose/0/1/0'], [{ x: 2, y: 10 }, '2,8,0', 'pose/0/0/1']] as const) {
      const s = deuxEtages();
      s.entities.push({ id: 'tonneau-2', kind: 'prop', decor: { id: 'tonneau' }, pos, z: 0 });
      const decor = trianglesDuVolume(volumeDuMonde(s, undefined, CAT)).filter((t) => t.matiere.startsWith('prop--') && t.case[2] === 0);
      expect(decor.length, `${pos.x},${pos.y}`).toBeGreaterThan(0);
      expect(new Set(decor.map((t) => `${t.morceau.cle} ${t.case.join(',')}`)), `${pos.x},${pos.y}`).toEqual(new Set([`${cle} ${attendue}`]));
      expect(trianglesMontres(volumeDuMonde(s, undefined, CAT), retraitDuMonde(s, 0, undefined, CAT)).filter((t) => t.matiere.startsWith('prop--')).length, 'montré sous l’étage').toBe(decor.length);
    }
  });

  /** Deux couches de 6 × 6 cases, le rez à z 0 et l'étage à z 2 (la couche 1 retirée), et un tonneau en (2, 2) à `z`. */
  const coucheRetiree = (z?: number): Scene => {
    const s = emptyScene('scene-test', 6, 6, CAT);
    s.layers[0].tiles = Array(36).fill('plancher');
    s.layers.push({ z: 2, tiles: Array(36).fill('planches'), height: Array(36).fill(6) });
    if (z !== undefined) s.entities.push({ id: 'tonneau-1', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 2, y: 2 }, z });
    return s;
  };

  it('un décor entre deux couches : rangé à la couche du dessus, montré quand la couche active est au-dessus de lui, retiré dessous', () => {
    const s = coucheRetiree(1);
    const v = volumeDuMonde(s, undefined, CAT);
    const decor = trianglesDuVolume(v).filter((t) => t.matiere.startsWith('prop--'));
    expect(decor.length).toBeGreaterThan(0);
    expect(new Set(decor.map((t) => `${t.morceau.cle} ${t.case.join(',')} ${t.morceau.rangee}`))).toEqual(new Set([`pose/2/0/0 2,2,2 ${3 * 6}`]));
    const montres = (activeZ: number) => trianglesMontres(v, retraitDuMonde(s, activeZ, undefined, CAT)).filter((t) => t.matiere.startsWith('prop--')).length;
    expect(montres(2), 'la couche active au-dessus du décor').toBe(decor.length);
    expect(montres(0), 'la couche active sous le décor').toBe(0);
  });

  it('un décor au-dessus de la plus haute couche ne va à aucun morceau', () => {
    expect(volumeDuMonde(coucheRetiree(3), undefined, CAT).morceaux).toEqual(volumeDuMonde(coucheRetiree(), undefined, CAT).morceaux);
  });

  it('refuse la caraque à cheval sur le bord : aucun pont, triangle de prise ou flottaison (#3994)', () => {
    const nu = bassin();
    for (const x of [0, 6, 14, 22]) {
      const pos = { x, y: 2 };
      expect(poserUnNavire(nu, HORS_PROJET, 'caraque', pos, 0, 'O', CAT)).toBeNull();
      const saisie: Scene = { ...nu, entities: [{ id: 'c1', kind: 'personnage', vehicule: { id: 'caraque' }, pos, facing: 'O' }] };
      expect(poserLesNavires(saisie, CAT)).toBe(saisie);
      const { cases, aretes, flottaison } = provenanceDesNavires(saisie, CAT);
      expect([cases.size, aretes.size, flottaison.size]).toEqual([0, 0, 0]);
      expect(volumeDuMonde(saisie, undefined, CAT)).toEqual(volumeDuMonde(nu, undefined, CAT));
    }
  });

  it('au bord exact, chaque case de flottaison a ses triangles, sa teinte et son texel de masque (#3994)', () => {
    for (const [x, bord] of [[7, 0], [13, 23]]) {
      const s = poserLesNavires(poserUnNavire(bassin(), HORS_PROJET, 'caraque', { x, y: 2 }, 0, 'O', CAT)!.scene, CAT);
      const { flottaison } = provenanceDesNavires(s, CAT);
      expect([...flottaison.keys()].filter((k) => !surLaCarte(s)(k.split(',').map(Number)))).toEqual([]);
      expect(flottaison.size).toBe(18 * 5);
      const cleDeBord = `${bord},2,0`;
      expect(flottaison.has(cleDeBord)).toBe(true);
      const v = volumeDuMonde(s, undefined, CAT);
      const blocs = Math.ceil(s.dimensions.w / CASES_PAR_MORCEAU);
      expect(v.morceaux.map((m) => m.cle).filter((cle) => cle.split('/').slice(2).map(Number).some((b) => b < 0 || b >= blocs)), `x=${x}`).toEqual([]);
      expect(trianglesDuVolume(v).map((t) => t.case).filter((c) => !surLaCarte(s)(c)), `x=${x}`).toEqual([]);
      const mer = trianglesDuVolume(v).filter((t) => t.surface.flottaison);
      expect(mer.some((t) => t.case.join(',') === cleDeBord)).toBe(true);
      const masques = trianglesMontres(v, retraitDuMonde(s, undefined, new Set([cleDeBord]), CAT));
      expect(masques.some((t) => t.surface.flottaison && t.case.join(',') === cleDeBord)).toBe(false);
      expect(masques.some((t) => t.surface.flottaison)).toBe(true);
      const parCase = mer.length / flottaison.size;
      expect(Number.isInteger(parCase), 'autant de triangles de mer par case').toBe(true);
      expect(mer.filter((t) => t.couleur.join(',') !== teinteAuSommet(t.matiere, { x: t.xs[0], y: t.ys[0], z: t.zs[0] })), `x=${x}, chaque sommet de mer à sa teinte`).toEqual([]);
    }
  });

  it('une case où l’on marche dans la flottaison d’une coque garde son sol, sans mer (#5856)', () => {
    const quai: Scene = { ...bassin(), layers: bassin().layers.map((l) => ({ ...l, tiles: l.tiles.map(() => 'planches') })) };
    const s = poserLesNavires(poserUnNavire(quai, HORS_PROJET, 'barge-fluviale', { x: 10, y: 2 }, 0, 'O', CAT)!.scene, CAT);
    const { cases, flottaison } = provenanceDesNavires(s, CAT);
    const marchables = [...flottaison.keys()].filter((k) => !cases.has(k) && (([x, y, z]) => isWalkable(s, x, y, z, undefined, CAT))(k.split(',').map(Number)));
    expect(marchables.length).toBeGreaterThan(0);
    const mer = new Set(trianglesDuVolume(volumeDuMonde(s, undefined, CAT)).filter((t) => t.surface.flottaison).map((t) => t.case.join(',')));
    const sol = new Set(trianglesDuVolume(volumeDuMonde(s, undefined, CAT)).filter((t) => !t.surface.flottaison).map((t) => t.case.join(',')));
    expect(marchables.filter((k) => mer.has(k)), 'aucune mer sur une planche où l’on marche').toEqual([]);
    expect(marchables.filter((k) => !sol.has(k)), 'chaque planche dessinée').toEqual([]);
    expect(mer.size).toBeGreaterThan(0);
  });

  it('la mer d’un navire au-dessus de la couche active est retirée, bloc plein dessous ou non', () => {
    const s0 = buildScene({ id: 'bassin', label: 'Bassin', size: [24, 24], terrain: 'mur', entities: [{ id: 'c1', kind: 'personnage', vehicule: { id: 'caraque' }, pos: { x: 10, y: 8 }, facing: 'O', z: 1 }] }, CAT);
    s0.layers[0].height = Array(24 * 24).fill(0);
    s0.layers.push({ z: 1, tiles: Array(24 * 24).fill('pierre'), height: Array(24 * 24).fill(0) });
    const s = poserLesNavires(s0, CAT);
    const { flottaison, cases } = provenanceDesNavires(s, CAT);
    expect([...flottaison.keys()].some((k) => { const [x, y, z] = k.split(',').map(Number); return !cases.has(k) && capsSolid(s, x, y, z, CAT); }), 'une mer hors des ponts sur un bloc plein').toBe(true);
    const v = volumeDuMonde(s, undefined, CAT);
    expect(trianglesDuVolume(v).filter((t) => t.surface.flottaison).length, 'la mer au volume').toBeGreaterThan(0);
    expect(trianglesMontres(v, retraitDuMonde(s, 0, undefined, CAT)).filter((t) => t.surface.flottaison)).toEqual([]);
  });
});

describe('toitsDuMonde, toitsLeves (#3476)', () => {
  const MAISON = { x: 2, y: 2, w: 4, h: 3 };
  const scene = (): Scene => ({
    ...emptyScene('toits', 10, 8, CAT),
    walls: perimeterWallSegs([MAISON]),
    architecture: [{ id: 'bourg', storeys: [], facades: [], masses: [{ id: 'maison', z: 0, footprint: [MAISON], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 30, material: { id: 'tuile' } }] }],
  });

  it('une nappe par masse, ses pans de couverture et ses pignons de la matière du mur qu’ils prolongent, son empreinte', () => {
    const [nappe, ...autres] = toitsDuMonde(scene(), undefined, CAT);
    expect(nappe.empreinte).toBe(toitsDuMonde(scene(), undefined, CAT)[0].empreinte);
    expect(autres).toEqual([]);
    expect(nappe.cle).toBe(nappeKey('bourg', 'maison'));
    expect(nappe.surfaces.map((s) => s.matiere).sort()).toEqual(['roof--tuile', 'structure--plain']);
    expect(nappe.positions.length % 9).toBe(0);
    expect(nappe.cases).toHaveLength(nappe.positions.length / 3);
    const hauteurs = nappe.positions.filter((_, i) => i % 3 === 1);
    expect(Math.max(...hauteurs), 'le faîte au-dessus de l’égout').toBeGreaterThan(Math.min(...hauteurs));
  });

  it('les UV d’un pan incliné gardent la longueur des côtés de ses triangles', () => {
    const cotes = toitsDuMonde(scene(), undefined, CAT).flatMap(ecartsDesCotes);
    expect(cotes.filter(({ ny }) => Math.abs(ny) > 0.1 && Math.abs(ny) < 0.99).length, 'des côtés de pan incliné').toBeGreaterThan(0);
    expect(Math.max(...cotes.map(({ ecart }) => ecart))).toBeLessThan(TOLERANCE_DES_UV_M);
  });

  it('le groupe sous la nappe la lève ; dehors, aucune', () => {
    expect(toitsLeves(scene(), [{ x: 3, y: 3 }], CAT)).toEqual([nappeKey('bourg', 'maison')]);
    expect(toitsLeves(scene(), [{ x: 8, y: 7 }], CAT)).toEqual([]);
  });

  it('une scène sans masse n’a aucune nappe', () => {
    expect(toitsDuMonde(emptyScene('nue', 4, 4, CAT), undefined, CAT)).toEqual([]);
  });
});

describe('la crénelure du volume (#3476)', () => {
  const hauteurs = (positions: number[]) => positions.filter((_, i) => i % 3 === 1);

  it('une façade couronnée : sa crête ceinture le chemin de ronde, de la matière de son apparence, au-dessus de sa surface (#6529)', () => {
    const rempart = (couronnee: boolean): Scene => {
      const s = emptyScene('chemin-de-ronde', 3, 1, CAT);
      s.layers[0] = { ...s.layers[0], tiles: ['plancher', 'plancher', 'plancher'], height: [0, 4, 0] };
      const edges = (['N', 'E', 'S', 'O'] as const).map((side) => canonEdge(1, 0, side));
      return couronnee ? { ...s, architecture: [{ id: 'ouvrage', storeys: [], facades: [{ id: 'couronne', z: 0, appearance: 'mur-en-pierre', edges }], masses: [] }] } : s;
    };
    const nu = volumeDuMonde(rempart(false), undefined, CAT);
    const v = volumeDuMonde(rempart(true), undefined, CAT);
    expect(trianglesDuVolume(nu).map((t) => t.matiere)).not.toContain('structure--mur-en-pierre');
    const ys = trianglesDuVolume(v).filter((t) => t.matiere === 'structure--mur-en-pierre').flatMap((t) => t.ys);
    expect(Math.min(...ys), 'assise à la surface').toBeGreaterThanOrEqual(4);
    expect(Math.max(...ys), 'dressée au-dessus').toBeGreaterThan(4);
  });

  it('une couronne par rempart, nommée par son arête, posée au sommet de sa face pleine ; aucune sur un mur sans parapet', () => {
    const rempart = { x: 1, y: 1, side: 'N' as const, structure: 'mur-en-pierre' };
    const s: Scene = { ...emptyScene('rempart', 3, 3, CAT), walls: [rempart, { x: 1, y: 1, side: 'E' }] };
    const [couronne, ...autres] = couronnesDuMonde(s, CAT);
    expect(autres).toEqual([]);
    expect(couronne.cle).toBe(edgeKey(rempart));
    expect(couronne.surfaces.map((x) => x.matiere)).toEqual(['structure--mur-en-pierre']);
    expect(couronne.cases).toHaveLength(couronne.positions.length / 3);
    expect(Math.min(...hauteurs(couronne.positions))).toBeCloseTo(METRES_PER_LEVEL, 3);
    const mur = CAT['structureAppearance.json'].find((a) => a.id === 'mur-en-pierre')!;
    const travers = couronne.positions.filter((_, i) => i % 3 === 2).map((z) => z - 0.5 * sceneMetresPerTile(s));
    expect(Math.min(...travers), 'centrée sur le mur, à son épaisseur et à la saillie de son cordon, sans boîte de cloison autour').toBeCloseTo(-wallMatterM(mur) / 2 - mur.parapet!.cordonSaillieM, 6);
    expect(Math.max(...travers)).toBeCloseTo(wallMatterM(mur) / 2 + mur.parapet!.cordonSaillieM, 6);
  });

  describe('la couronne suit l’état du monde (#6528)', () => {
    const remparts = [1, 2].map((x) => ({ x, y: 1, side: 'N' as const, structure: 'mur-en-pierre' }));
    const s: Scene = { ...emptyScene('breche', 4, 3, CAT), metresPerTile: 3, walls: remparts };
    const mpt = sceneMetresPerTile(s);
    const sommet = (ts: { ys: number[] }[]) => Math.max(...ts.flatMap((t) => t.ys));
    const couronnes = (scene: Scene) => new Map(couronnesDuMonde(scene, CAT).map((c) => [c.cle, c]));
    /** Les triangles de la couronne `c` dans le plan qui coupe le parcours à l'abscisse `x` (en cases) : un bout fermé. */
    const auBout = (c: NappeDuMonde, x: number) => triangles(c).filter((t) => t.xs.every((v) => Math.abs(v - x * mpt) < 1e-6));

    it('un parcours de remparts abattables, tous debout, reste continu : un merlon passe la limite de case, aucun demi-créneau n’y finit', () => {
      const [ouest, est] = remparts.map((r) => couronnes(s).get(edgeKey(r))!);
      for (const c of [ouest, est]) {
        expect(sommet(auBout(c, 1.5)), 'le merlon coupé à la limite').toBeCloseTo(sommet(triangles(c)), 6);
        expect(sommet(auBout(c, c === ouest ? 0.5 : 2.5)), 'un demi-créneau au bout libre du parcours').toBeLessThan(sommet(triangles(c)) - 0.1);
      }
      expect(ouest.positions, 'pas la couronne d’un rempart seul').not.toEqual(couronnes({ ...s, walls: [remparts[0]] }).get(edgeKey(remparts[0]))!.positions);
    });

    it('la part de chaque rempart se ferme à sa coupe : le dégagement qui en cache un seul ne laisse pas l’autre ouvert, merlon coupé compris', () => {
      const [ouest, est] = remparts.map((r) => couronnes(s).get(edgeKey(r))!);
      const fermeture = (c: NappeDuMonde, vers: number) => auBout(c, 1.5).filter((t) => Math.sign(t.normale[0]) === vers);
      expect(fermeture(ouest, 1).length, 'la part ouest, fermée vers l’est').toBe(auBout(ouest, 1.5).length);
      expect(fermeture(est, -1).length, 'la part est, fermée vers l’ouest').toBe(auBout(est, 1.5).length);
      const hauteurs = (c: NappeDuMonde) => auBout(c, 1.5).flatMap((t) => t.ys);
      for (const c of [ouest, est]) expect([Math.min(...hauteurs(c)), Math.max(...hauteurs(c))].map((v) => +v.toFixed(6)), 'du pied du parapet au sommet du merlon').toEqual([Math.min(...triangles(c).flatMap((t) => t.ys)), sommet(triangles(c))].map((v) => +v.toFixed(6)));
      expect(auBout(ouest, 1.5).length).toBe(auBout(est, 1.5).length);
    });

    it('un rempart abattu n’a plus de couronne et ne laisse pas ouverte celle de son voisin, la même que s’il était seul', () => {
      const abattu = couronnes(setStructureDown(s, 1, 1, 'N', 0, true));
      expect([...abattu.keys()]).toEqual([edgeKey(remparts[1])]);
      const debout = abattu.get(edgeKey(remparts[1]))!;
      expect(auBout(debout, 1.5).length, 'fermée vers la brèche').toBe(auBout(debout, 2.5).length);
      expect(auBout(debout, 1.5).length).toBeGreaterThan(0);
      expect(debout.positions).toEqual(couronnes({ ...s, walls: [remparts[1]] }).get(edgeKey(remparts[1]))!.positions);
      expect(debout.empreinte, 'son empreinte change : l’hôte la redemande').not.toBe(couronnes(s).get(edgeKey(remparts[1]))!.empreinte);
    });

    it('relevé, le rempart retrouve sa couronne et son parcours ; un corps de garde en brèche garde la sienne', () => {
      const releve = setStructureDown(setStructureDown(s, 1, 1, 'N', 0, true), 1, 1, 'N', 0, false);
      expect(couronnesDuMonde(releve, CAT).map((c) => [c.cle, c.empreinte])).toEqual(couronnesDuMonde(s, CAT).map((c) => [c.cle, c.empreinte]));
      const portail: Scene = { ...s, walls: [{ x: 1, y: 1, side: 'N', structure: 'porte-de-ville' }] };
      expect([...couronnes(setStructureDown(portail, 1, 1, 'N', 0, true)).keys()]).toEqual(['1,1,N,0']);
    });
  });

  it('la couronne d’un rempart de l’étage, au sommet du mur dressé du plancher de l’étage', () => {
    const s: Scene = { ...emptyScene('rempart', 3, 3, CAT), walls: [{ x: 1, y: 1, side: 'N', z: 1, structure: 'mur-en-pierre' }] };
    s.layers.push({ z: 1, tiles: new Array(9).fill('plancher'), height: new Array(9).fill(METRES_PER_LEVEL) });
    const [couronne] = couronnesDuMonde(s, CAT);
    expect(couronne.cle).toBe('1,1,N,1');
    expect(Math.min(...hauteurs(couronne.positions))).toBeCloseTo(2 * METRES_PER_LEVEL, 3);
    expect(triangles(couronne).every((t) => t.case[2] === 1)).toBe(true);
  });
});


describe('la tuile effondrée, absente du volume (#4044)', () => {
  const siege = sceneDeScenarioPosee('siege-enceinte', CAT);
  const herse = siege.walls!.find((w) => w.x === 14 && w.y === 37 && w.side === 'N' && (w.z ?? 0) === 0)!;
  const abattu = () => parapetTilesAbove(siege, herse, CAT).reduce((s, c) => setTileCollapsed(s, c.x, c.y, c.z), setStructureDown(siege, 14, 37, 'N', 0, true));
  const empreintes = (v: VolumeDuMonde) => new Map(v.morceaux.map((m) => [m.cle, m.empreinte]));
  const surLaCase = (v: VolumeDuMonde) => trianglesDuVolume(v).filter((t) => t.case.join(',') === '14,37,1');

  it('siege-enceinte, la herse (14, 37, N) abattue : aucun triangle à la case effondrée (14, 37, 1), son morceau change d’empreinte, les autres gardent la leur', () => {
    expect(herse.structure).toBe('herse');
    expect(parapetTilesAbove(siege, herse, CAT)).toEqual([{ x: 14, y: 37, z: 1 }]);
    const [avant, apres] = [volumeDuMonde(siege, undefined, CAT), volumeDuMonde(abattu(), undefined, CAT)];
    expect(surLaCase(avant).length, 'le chemin de ronde intact').toBeGreaterThan(0);
    expect(surLaCase(apres)).toEqual([]);
    const [ea, eb] = [empreintes(avant), empreintes(apres)];
    expect([...eb.keys()].sort()).toEqual([...ea.keys()].sort());
    const bloc = blocDeLaCase({ x: 14, y: 37, z: 1 });
    expect(eb.get(`sol/${bloc}`)).not.toBe(ea.get(`sol/${bloc}`));
    for (const [cle, empreinte] of eb) if (!cle.endsWith(`/${bloc}`)) expect(empreinte, cle).toBe(ea.get(cle));
  });

  it('la tuile effondrée est une case où rien n’est bâti : même volume que la case absente de sa couche, crête comprise', () => {
    const absente = setStructureDown(siege, 14, 37, 'N', 0, true);
    const k = 37 * siege.dimensions.w + 14;
    const etage = absente.layers.find((l) => l.z === 1)!;
    const couche = { ...etage, tiles: etage.tiles.map((t, i) => (i === k ? terrainAbsent(CAT) : t)) };
    expect(cretesDesFacades(siege, CAT).some((c) => c.case.x === 14 && c.case.y === 37 && c.case.z === 1), 'la case effondrée portait une crête').toBe(true);
    expect(empreintes(volumeDuMonde(abattu(), undefined, CAT))).toEqual(empreintes(volumeDuMonde({ ...absente, layers: absente.layers.map((l) => (l.z === 1 ? couche : l)) }, undefined, CAT)));
  });
});

type Arete = { x: number; y: number; side: 'N' | 'E'; z: number };
/** `scene`, le mur de l'arête `a` abattu et sa passerelle effondrée (`parapetTilesAbove`). */
const murAbattu = (scene: Scene, a: Arete): Scene =>
  parapetTilesAbove(scene, a, CAT)
    .reduce((s, c) => setTileCollapsed(s, c.x, c.y, c.z), setStructureDown(scene, a.x, a.y, a.side, 0, true));
/** `scene`, sa première porte ouverte. */
const porteOuverte = (scene: Scene): Scene => {
  const porte = scene.walls!.find((w) => w.door)!;
  return setDoorOpen(scene, porte.x, porte.y, porte.side, porte.z ?? 0, true);
};

/** Les scènes du #4044, chacune avec la famille qu'elle porte (0 : nappes, 1 : couronnes) et ses écritures de
 *  drapeaux : le relais à étage porte des nappes et des portes, breche-au-canon une couronne sur sa porte de ville.
 *  Chaque écriture dit ce qu'elle fait des couronnes : `retenues`, le même tableau ; `recalculees`, un tableau neuf
 *  aux mêmes clés et empreintes, l'arête tombée n'en portant pas ou étant un corps de garde. */
const SCENES_RETENUES = [
  ['relais à étage', () => relaisCouvert(CAT), 0, (s: Scene) => [
    { quoi: 'une porte ouverte', ecrite: porteOuverte(s), couronnes: 'retenues' },
    { quoi: 'une façade nue abattue, sa passerelle effondrée', ecrite: murAbattu(s, RELAIS_COUVERT.facadeEst), couronnes: 'recalculees' },
  ]],
  ['breche-au-canon', () => brecheAuCanon.construire(idsDeTest, CAT).scene, 1, (s: Scene) => [
    { quoi: 'la porte de ville abattue', ecrite: murAbattu(s, { x: 7, y: 9, side: 'N', z: 0 }), couronnes: 'recalculees' },
  ]],
] as const;

describe.each(SCENES_RETENUES)('toits et couronnes retenus sur ce qu’ils lisent (#4044) — %s', (
  _, sc, fam, ecrit,
) => {
  const scene = poserLesNavires(sc(), CAT);
  const retenus = (s: Scene, cat: Catalogue) => [toitsDuMonde(s, undefined, cat), couronnesDuMonde(s, cat)];

  it('la scène porte sa famille', () => {
    expect(retenus(scene, CAT)[fam].length).toBeGreaterThan(0);
  });

  it('une écriture de ses flags garde ses toits ; ses couronnes restent retenues tant qu’aucune arête ne tombe, recalculées à l’identique sinon', () => {
    const avant = retenus(scene, CAT);
    for (const { quoi, ecrite, couronnes: attendu } of ecrit(scene)) {
      expect(ecrite.flags, quoi).not.toBe(scene.flags);
      const [toits, couronnes] = retenus(ecrite, CAT);
      expect(toits, quoi).toBe(avant[0]);
      expect(couronnes === avant[1] ? 'retenues' : 'recalculees', quoi).toBe(attendu);
      expect(couronnes.map((c) => [c.cle, c.empreinte]), quoi).toEqual(avant[1].map((c) => [c.cle, c.empreinte]));
    }
  });

  it('une tuile peinte, un mur posé : des tableaux neufs, ceux de la scène clonée', () => {
    for (const [quoi, retouche] of [
      ['tuile', paintTiles(scene, { x: 3, y: 3 }, 'dalle', 1, 0)],
      ['mur', setEdgeWall(scene, 2, 2, 'N', 0, 'wall')],
    ] as const) {
      const avant = retenus(scene, CAT);
      const apres = retenus(retouche, CAT);
      apres.forEach((t, i) => expect(t, quoi).not.toBe(avant[i]));
      expect(apres, quoi).toEqual(retenus(structuredClone(retouche), CAT));
    }
  });

  it('un catalogue d’une autre identité donne des tableaux neufs, au même contenu', () => {
    const avant = retenus(scene, CAT);
    const autre = catalogueDeTest(livreDe(CAT));
    const apres = retenus(scene, autre);
    apres.forEach((t, i) => expect(t).not.toBe(avant[i]));
    expect(apres).toEqual(avant);
    retenus(scene, autre).forEach((t, i) => expect(t).toBe(apres[i]));
    expect(retenus(scene, CAT)).toEqual(avant);
  });
});

describe('deux catalogues sur la même scène : volume, nappes, couronnes, couvert, dégagement, navires et opacité (#4044)', () => {
  type Entree<K extends 'terrains' | 'materials' | 'vehicles'> = ReturnType<typeof collectionDuCatalogue<K>>[number];
  const livre = livreDe(CAT);
  const sousLesTerrains = (reecrire: (t: Entree<'terrains'>) => Entree<'terrains'>) => catalogueDeTest({
    ...livre, 'terrains.json': collectionDuCatalogue('terrains', CAT).map(reecrire),
  });
  const sousLesMatieres = (reecrire: (m: Entree<'materials'>) => Entree<'materials'>) => catalogueDeTest({
    ...livre, 'materials.json': collectionDuCatalogue('materials', CAT).map(reecrire),
  });
  const sousLesVehicules = (reecrire: (v: Entree<'vehicles'>) => Entree<'vehicles'>) => catalogueDeTest({
    ...livre, 'vehicles.json': collectionDuCatalogue('vehicles', CAT).map(reecrire),
  });
  const absent = (id: string) => (t: Entree<'terrains'>): Entree<'terrains'> => ({ ...t, absence: t.id === id ? true : t.absence });
  const MAISON = { x: 2, y: 2, w: 4, h: 3 };
  /** La maison `MAISON` murée, d'un corps sans masse authorée, à l'étage de planches : sa masse se dérive
   *  (`deriveArchitectureMasses`), sur deux niveaux tant que les planches sont un plancher. */
  const maisonAEtage = (): Scene => {
    const s: Scene = {
      ...emptyScene('abri', 10, 8, CAT),
      walls: perimeterWallSegs([MAISON]),
      architecture: [{ id: 'bourg', storeys: [], facades: [], masses: [] }],
    };
    const tiles = s.layers[0].tiles.map((_, i) => {
      const [x, y] = [i % 10, Math.floor(i / 10)];
      return x >= MAISON.x && x < MAISON.x + MAISON.w && y >= MAISON.y && y < MAISON.y + MAISON.h ? 'planches' : terrainAbsent(CAT);
    });
    return { ...s, layers: [...s.layers, { z: 1, tiles, height: tiles.map(() => METRES_PER_LEVEL) }] };
  };
  const empreintesDe = (l: { cle: string; empreinte: string }[]) => new Map(l.map((m) => [m.cle, m.empreinte]));

  it('le volume : le terrain des planches devenu l’absence retire leur sol, retrouvé sous le catalogue initial', () => {
    const s = deuxEtages();
    const depart = empreintesDe(volumeDuMonde(s, undefined, CAT).morceaux);
    const cle = `sol/${blocDeLaCase({ x: 3, y: 3, z: 1 })}`;
    const cat = sousLesTerrains(absent('planches'));
    const sous = empreintesDe(volumeDuMonde(s, undefined, cat).morceaux);
    expect(depart.has(cle)).toBe(true);
    expect(sous.get(cle)).not.toBe(depart.get(cle));
    expect(empreintesDe(volumeDuMonde(s, undefined, CAT).morceaux)).toEqual(depart);
  });

  it('les nappes : changer la couleur de la tuile change les empreintes sous le seul catalogue modifié', () => {
    const s: Scene = {
      ...emptyScene('toits', 10, 8, CAT),
      walls: perimeterWallSegs([MAISON]),
      architecture: [{ id: 'bourg', storeys: [], facades: [], masses: [{ id: 'maison', z: 0, footprint: [MAISON], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 30, material: { id: 'tuile' } }] }],
    };
    const depart = empreintesDe(toitsDuMonde(s, undefined, CAT));
    const cat = sousLesMatieres((m) => m.id === 'tuile' && m.domain === 'roof' ? { ...m, N: '#000000' } : m);
    const sous = empreintesDe(toitsDuMonde(s, undefined, cat));
    expect(sous.get(nappeKey('bourg', 'maison'))).not.toBe(depart.get(nappeKey('bourg', 'maison')));
    expect(empreintesDe(toitsDuMonde(s, undefined, CAT))).toEqual(depart);
  });

  it('les couronnes : le sol au pied du rempart devenu l’absence le hausse sous le seul catalogue modifié', () => {
    const rempart = { x: 1, y: 1, side: 'N' as const, structure: 'mur-en-pierre' };
    const s: Scene = { ...emptyScene('rempart', 3, 3, CAT), walls: [rempart] };
    s.layers[0] = { ...s.layers[0], tiles: s.layers[0].tiles.map((t, i) => (i === 1 ? 'dalle' : t)), height: [0, 1, 0, 0, 2, 0, 0, 0, 0] };
    const depart = empreintesDe(couronnesDuMonde(s, CAT));
    const cat = sousLesTerrains(absent('dalle'));
    const sous = empreintesDe(couronnesDuMonde(s, cat));
    expect(sous.get(edgeKey(rempart))).not.toBe(depart.get(edgeKey(rempart)));
    expect(empreintesDe(couronnesDuMonde(s, CAT))).toEqual(depart);
  });

  it('le couvert (`shelterField`) : les planches de l’étage devenues l’absence abaissent la nappe dérivée sous le seul catalogue modifié', () => {
    const s = maisonAEtage();
    const niveau = (cat: Catalogue) => shelterField(s, cat).get('3,3')?.topZ;
    expect(niveau(CAT)).toBe(1);
    expect(niveau(sousLesTerrains(absent('planches')))).toBe(0);
    expect(niveau(CAT)).toBe(1);
  });

  it('le dégagement (`clearedSpace`) : les planches devenues l’absence retirent l’étage de l’espace de l’allié sous le seul catalogue modifié', () => {
    const s = maisonAEtage();
    const allies = [{ x: 3, y: 3, z: 0 }];
    const espace = (cat: Catalogue) => [...clearedSpace(s, allies, cat).roomlessCells].sort();
    const depart = espace(CAT);
    expect(depart).toContain('3,3,1');
    expect(espace(sousLesTerrains(absent('planches')))).not.toContain('3,3,1');
    expect(espace(CAT)).toEqual(depart);
  });

  it('les navires posés (`poserLesNavires`) : l’empreinte de la caraque élargie déplace ses ponts sous le seul catalogue modifié', () => {
    const s = buildScene({ id: 'bassin', label: 'Bassin', size: [24, 24], terrain: 'eau', entities: [{ id: 'c1', kind: 'personnage', vehicule: { id: 'caraque' }, pos: { x: 10, y: 6 }, facing: 'O' }] }, CAT);
    const ponts = (cat: Catalogue) => JSON.stringify(poserLesNavires(s, cat).entities.filter((e) => e.id.startsWith('c1-')).map((e) => e.pos));
    const depart = ponts(CAT);
    const cat = sousLesVehicules((v) => v.id === 'caraque' && v.hull?.footprint !== undefined ? { ...v, hull: { ...v.hull, footprint: v.hull.footprint + 2 } } : v);
    const elargie = ponts(cat);
    expect(elargie).not.toBe(depart);
    expect(ponts(CAT)).toBe(depart);
  });

  it('l’opacité (`buildOpaque`) : la dalle rendue opaque bloque la vue sous le seul catalogue modifié', () => {
    const s = paintTiles(emptyScene('opacite', 4, 4, CAT), { x: 1, y: 1 }, 'dalle', 1, 0);
    const bloque = (cat: Catalogue) => buildOpaque(s, cat).masses[1 * 4 + 1] !== undefined;
    expect(bloque(CAT)).toBe(false);
    const cat = sousLesTerrains((t) => t.id === 'dalle' ? { ...t, opaque: true } : t);
    expect(bloque(cat)).toBe(true);
    expect(bloque(CAT)).toBe(false);
  });
});

describe('la masse des emprises dans le volume (#7142)', () => {
  /** Le rectangle de cases de (`x0`, `y0`) à (`x1`, `y1`), coins aux bords des cases. */
  const rect = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  /** Deux maisons accolées sur une scène de 14 × 10 cases de 2 m, au sol à 1,5 m. */
  const quartier = (): Scene => {
    const s = { ...emptyScene('quartier', 14, 10, CAT), metresPerTile: 2 };
    s.layers[0].height = Array(14 * 10).fill(1.5);
    return setSceneEmprises(s, [
      { id: 'a', style: { id: 'maison' }, graine: 3, contour: rect(1.5, 2.5, 5.5, 6.5) },
      { id: 'b', style: { id: 'maison' }, graine: 4, contour: rect(5.5, 2.5, 9.5, 6.5) },
    ]);
  };
  /** Les triangles des murs, de la coque et des planchers des emprises : aucun autre objet du quartier n'a leurs matières. */
  const deLaMasse = (v: VolumeDuMonde) => trianglesDuVolume(v).filter((t) => t.matiere.startsWith('structure--') || ['prop--ombre', 'terrain--plancher'].includes(t.matiere));

  it('chaque côté d’emprise pose ses murs et sa coque, et chaque emprise ses planchers, au morceau `pose` de sa case, à la matière de chacun, du sol de l’emprise', () => {
    const s = quartier();
    const masses = facesDeMasse(s, CAT);
    const apparences = s.emprises!.flatMap((e) => empriseResolue(s, e, CAT).etages.map((etage) => `structure--${etage.apparence}`));
    const triangles = deLaMasse(volumeDuMonde(s, undefined, CAT));
    expect(deLaMasse(volumeDuMonde(setSceneEmprises(s, []), undefined, CAT)), 'aucune masse sans emprise').toEqual([]);
    expect(new Set(triangles.map((t) => t.case.join(',')))).toEqual(new Set(masses.map((m) => `${m.case.x},${m.case.y},0`)));
    expect(new Set(triangles.map((t) => t.matiere))).toEqual(new Set([...apparences, 'prop--ombre', 'terrain--plancher']));
    expect(triangles.every((t) => t.morceau.cle.startsWith('pose/'))).toBe(true);
    expect(Math.min(...triangles.flatMap((t) => t.ys)), 'le pied des pans').toBeCloseTo(Math.min(...aretesDeLaScene(s, CAT).map((a) => a.pied)), 6);
  });

  it('reprend à contenu égal les faces de la masse : une scène de mêmes emprises rend les mêmes morceaux', () => {
    const s = quartier();
    const avant = volumeDepuis(s, null, undefined, CAT);
    const copie = setSceneEmprises(s, structuredClone(s.emprises!));
    const apres = volumeDepuis(copie, avant.etat, undefined, CAT);
    expect(deLaMasse(apres.volume).length, 'des faces de masse').toBeGreaterThan(0);
    apres.volume.morceaux.forEach((m, i) => expect(m, m.cle).toBe(avant.volume.morceaux[i]));
    for (const [cle, masse] of apres.etat.masses) expect(masse.faces, cle).toBe(avant.etat.masses.get(cle)!.faces);
  });
});
