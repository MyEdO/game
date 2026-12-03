import { HORS_PROJET } from '../idsDEntites';
import { describe, it, expect } from 'vitest';
import {
  CASES_PAR_MORCEAU,
  couronnesDuMonde,
  posesDesDecors,
  retraitDuMonde,
  toitsDuMonde,
  toitsLeves,
  volumeDepuis,
  volumeDuMonde,
  type MorceauDuMonde,
  type RetraitDuMonde,
  type VolumeDuMonde,
  blocDeLaCase,
} from './volume';
import { clearedSpace, nappeKey, shelterField } from './toits';
import { perimeterWallSegs } from '../../sceneEdit.testkit';
import { emptyScene, parapetTilesAbove, sceneMetresPerTile, setDoorOpen, setStructureDown, setTileCollapsed, type Scene } from '../scene';
import { decorDuTerrain, terrainAbsent } from '../terrain';
import { paintTiles, setEdgeWall } from '../../sceneEdit';
import { bumperDataset } from '../../../data/versionDataset';
import { datasetArray, setDataset, type DatasetKey } from '../../../data/overrides';
import { idsDeTest } from '../../../engine/idsDeTest.testkit';
import { scenario as brecheAuCanon } from '../../../scenes/test-scenarios/45-breche-au-canon';
import { scenario as siegeEnceinte } from '../../../scenes/test-scenarios/siege-enceinte';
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
import { buildOpaque } from '../vision';
import { capsSolid } from './floors';
import type { MaterialRef } from '../../../data/schemas/materials.types';
import { catalogueDuBanc } from '../../banc.testkit';
import { catalogueDeTest } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';

const CAT = catalogueDuBanc();

function marche(): Scene {
  const s = emptyScene('scene-test', 2, 1);
  s.layers[0].tiles = ['plancher', 'plancher'];
  s.layers[0].height = [0, 1.2];
  return s;
}

/** Deux couches de 16 × 9 cases : un plancher au rez, un étage de planches à 3 m, un tonneau à l'étage. */
function deuxEtages(): Scene {
  const s = emptyScene('scene-test', 16, 9);
  s.layers[0].tiles = Array(16 * 9).fill('plancher');
  s.layers.push({ z: 1, tiles: Array(16 * 9).fill('planches'), height: Array(16 * 9).fill(3) });
  s.entities.push({ id: 'tonneau-1', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 9, y: 2 }, z: 1 });
  return s;
}

/** Un bloc `mur` en (1, 1) au rez, coiffé à l'étage d'un chemin de ronde de pierre crénelé portant un tonneau, et un
 *  tablier de planches en (0, 0) à l'étage. */
function cheminDeRonde(): Scene {
  const s = emptyScene('scene-test', 3, 3);
  s.layers[0].tiles[4] = 'mur';
  s.layers.push({ z: 1, tiles: Array(9).fill('vide'), height: Array(9).fill(0), crenellated: Array(9).fill(null) });
  s.layers[1].tiles[4] = 'pierre';
  s.layers[1].height![4] = 4;
  s.layers[1].crenellated![4] = 'mur-en-pierre';
  s.layers[1].tiles[0] = 'planches';
  s.layers[1].height![0] = 4;
  s.entities.push({ id: 'tonneau-1', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 1, y: 1 }, z: 1 });
  return s;
}

/** La couleur d'un sommet de la matière `matiere` (`<domaine>--<id>`) teintée à sa position `sommet`. */
const teinteAuSommet = (matiere: string, sommet: { x: number; y: number; z: number }): string => {
  const [domain, id] = matiere.split('--');
  const m = { domain, id } as MaterialRef;
  const k = tintVarFactor(recetteDeMatiere(m), sommet) / 255;
  return [...parseHex(couleurDeMatiere(m))!.map((c) => Math.round(Math.min(1, c * k) * 1000) / 1000), 1].join(',');
};

describe('volumeDuMonde (#3476)', () => {
  it('refait les poses, les couleurs et les morceaux sur la même scène quand le catalogue change', () => {
    const scene = marche();
    scene.entities.push({ id: 'table-du-banc', kind: 'prop', decor: { id: 'table' }, pos: { x: 0, y: 0 } });
    const catalogue = (color: string, hM: number) => catalogueDeTest({
      'terrains.json': [
        { id: 'plancher', type: 'terrains', label: 'Plancher du banc', maison: 'Sol du banc d’essai', swatch: '#111111', walkable: true, priority: 1, stops: {} },
      ],
      'materials.json': [
        { id: 'bois-chene', type: 'materials', label: 'Bois du banc', domain: 'prop', color, roughness: 0.6, metalness: 0 },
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
    for (const m of volumeDuMonde(marche()).morceaux) {
      expect(m.positions.length % 9).toBe(0);
      expect(m.normales.length).toBe(m.positions.length);
      expect(m.couleurs.length).toBe((m.positions.length / 3) * 4);
      expect(m.couleurs.every((c) => c >= 0 && c <= 1)).toBe(true);
      expect(m.cases.length).toBe(m.positions.length / 3);
      expect(triangles(m).every((t) => t.couleur[3] === 1)).toBe(true);
    }
  });

  it('la hauteur de chaque case par couche, la marche de 1,2 m en paroi verticale', () => {
    const s = marche();
    const v = volumeDuMonde(s);
    expect(v.metresParCase).toBe(sceneMetresPerTile(s));
    expect(v.hauteurs).toEqual([{ z: 0, rangees: [[0, 1.2]] }]);
    const tris = trianglesDuVolume(v);
    expect(Math.max(...tris.flatMap((t) => t.ys)), 'le dessus de la case haute').toBe(1.2);
    const parois = tris.filter((t) => Math.abs(t.normale[1]) < 1e-3);
    expect(parois.length, 'une paroi entre les deux cases').toBeGreaterThan(0);
    expect(tris.filter((t) => t.ys.every((y) => y === 1.2)).every((t) => t.case[0] === 1), 'le dessus haut, à la case haute').toBe(true);
  });

  it('le dessus d’une case : normale en haut, dans sa case, la couleur de son terrain à la variance de teinte de son sommet', () => {
    const s = emptyScene('scene-test', 1, 1);
    s.layers[0].tiles = ['herbe'];
    const v = volumeDuMonde(s);
    const dessus = trianglesDuVolume(v).filter((t) => t.normale[1] > 0.99);
    expect(dessus.length).toBeGreaterThan(0);
    expect(dessus.every((t) => t.xs.every((x) => Math.abs(x) <= v.metresParCase / 2 + 1e-3))).toBe(true);
    for (const t of dessus) expect(t.couleur.join(',')).toBe(teinteAuSommet('terrain--herbe', { x: t.xs[0], y: t.ys[0], z: t.zs[0] }));
  });

  it('la teinte d’une matière est continue : deux faces qui partagent un sommet y portent la même couleur', () => {
    const s = emptyScene('scene-test', 3, 3);
    s.layers[0].tiles = Array(9).fill('herbe');
    const parSommet = new Map<string, Set<string>>();
    const avant = [...datasetArray('terrains')];
    try {
      setDataset('terrains', avant.map((t) => (t.id === 'herbe' ? { ...t, detail: { tintVar: 0.2 } } : t)));
      for (const m of volumeDuMonde(s).morceaux) {
        for (let i = 0; i < m.positions.length / 3; i++) {
          const cle = m.positions.slice(i * 3, i * 3 + 3).join(',');
          (parSommet.get(cle) ?? parSommet.set(cle, new Set()).get(cle)!).add(m.couleurs.slice(i * 4, i * 4 + 4).join(','));
        }
      }
    } finally {
      setDataset('terrains', avant);
    }
    const partages = [...parSommet.values()];
    expect(new Set(partages.flatMap((c) => [...c])).size, 'la variance de teinte varie d’un sommet à l’autre').toBeGreaterThan(1);
    expect(partages.filter((c) => c.size > 1).length, 'un sommet partagé porte deux couleurs : une couture').toBe(0);
  });

  it('chaque triangle porte la couche de sa case : le plancher de l’étage à z 1, le sol du rez à z 0', () => {
    const s = emptyScene('scene-test', 1, 1);
    s.layers[0].tiles = ['plancher'];
    s.layers.push({ z: 1, tiles: ['plancher'], height: [3] });
    const tris = trianglesDuVolume(volumeDuMonde(s));
    expect(tris.filter((t) => t.ys.every((y) => y === 3)).map((t) => t.case)).toContainEqual([0, 0, 1]);
    expect(tris.filter((t) => t.ys.every((y) => y === 0)).every((t) => t.case[2] === 0)).toBe(true);
  });

  it('dans un morceau, une surface par matière, nommée par son domaine et son id, qui se suivent : le terrain du dessus, le relief de la paroi', () => {
    const s = marche();
    s.reliefDefaults = { ...s.reliefDefaults, cliff: { id: 'pierre' } };
    s.layers[0].tiles = ['plancher', 'terre'];
    s.layers[0].height = [0, 3];
    const [m, ...autres] = volumeDuMonde(s).morceaux;
    expect(autres, 'deux cases d’un bloc, sans décor : un seul morceau').toEqual([]);
    expect(m.surfaces.map((x) => x.debut)).toEqual([0, ...m.surfaces.slice(0, -1).map((x) => x.fin)]);
    expect(m.surfaces[m.surfaces.length - 1].fin).toBe(m.positions.length / 3);
    expect(new Set(m.surfaces.map((x) => x.matiere)).size).toBe(m.surfaces.length);
    const tris = triangles(m);
    expect(tris.filter((t) => t.ys.every((y) => y === 3)).map((t) => t.matiere)).toEqual(expect.arrayContaining(['terrain--terre']));
    expect(tris.filter((t) => Math.abs(t.normale[1]) < 1e-3).map((t) => t.matiere)).toContain('relief--pierre');
  });

  it('un décor volumique posé sur sa case : ses faces à sa matière de décor, au-dessus du sol, dans sa case', () => {
    const s = emptyScene('scene-test', 3, 3);
    s.layers[0].tiles = Array(9).fill('plancher');
    s.layers[0].height = [0, 0, 0, 0, 0.5, 0, 0, 0, 0];
    s.entities.push({ id: 'tonneau-1', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 1, y: 1 } });
    const tris = trianglesDuVolume(volumeDuMonde(s)).filter((t) => t.matiere.startsWith('prop--'));
    expect(tris.length).toBeGreaterThan(0);
    expect(tris.every((t) => t.case[0] === 1 && t.case[1] === 1)).toBe(true);
    expect(Math.min(...tris.flatMap((t) => t.ys))).toBeCloseTo(0.5, 2);
    expect(Math.max(...tris.flatMap((t) => t.ys))).toBeGreaterThan(0.5);
  });

  it('les faces d’un décor qui éclaire forment des surfaces à part, qui portent `luminaire` ; celles du même décor sans lumière, non', () => {
    const s = emptyScene('scene-test', 3, 1);
    s.layers[0].tiles = Array(3).fill('plancher');
    s.entities.push({ id: 'tonneau-eteint', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 0, y: 0 } });
    s.entities.push({ id: 'tonneau-allume', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 2, y: 0 }, light: { radiusM: 5 } });
    const tris = trianglesDuVolume(volumeDuMonde(s)).filter((t) => t.matiere.startsWith('prop--'));
    const matieresDe = (x: number) => tris.filter((t) => t.case[0] === x).map((t) => t.matiere).sort();
    expect(tris.filter((t) => t.case[0] === 0).map((t) => t.surface.luminaire)).toEqual(tris.filter((t) => t.case[0] === 0).map(() => undefined));
    expect(tris.filter((t) => t.case[0] === 2).map((t) => t.surface.luminaire)).toEqual(tris.filter((t) => t.case[0] === 2).map(() => true));
    expect(matieresDe(2)).toEqual(matieresDe(0));
    expect(matieresDe(2).length).toBeGreaterThan(0);
  });

  it('le décor que son terrain pose (le bois, ses arbres) se dresse sur chacune de ses cases', () => {
    const s = emptyScene('scene-test', 3, 1);
    s.layers[0].tiles = ['herbe', 'bois', 'herbe'];
    const tris = trianglesDuVolume(volumeDuMonde(s)).filter((t) => t.matiere.startsWith('prop--'));
    expect(tris.map((t) => t.matiere)).toContain('prop--feuillage');
    expect(new Set(tris.map((t) => t.case.join(',')))).toEqual(new Set(['1,0,0']));
  });
});

describe('les décors posés du volume (#4335)', () => {
  /** Un bois en (1, 0), un tonneau au cap E sur la case haussée (2, 0), un tonneau au cap diagonal en (3, 0), qui ne se
   *  dessine pas en volume. */
  function decors(): Scene {
    const s = emptyScene('scene-test', 4, 1);
    s.layers[0].tiles = ['herbe', 'bois', 'herbe', 'herbe'];
    s.layers[0].height = [0, 0, 0.5, 0];
    s.entities.push({ id: 'tonneau-e', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 2, y: 0 }, facing: 'E' });
    s.entities.push({ id: 'tonneau-ne', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 3, y: 0 }, facing: 'NE' });
    return s;
  }

  /** Le décor que le bois pose sur sa case (1, 0, 0) : l'essence et le cap que tire `decorDuTerrain`. */
  const duBois = () => decorDuTerrain('bois', 1, 0, 0)!;

  it('chaque surface d’un décor porte `decor`, l’id de son type : l’essence du bois, le tonneau de l’entité ; le sol, aucun', () => {
    const tris = trianglesDuVolume(volumeDuMonde(decors()));
    const deDecor = tris.filter((t) => t.matiere.startsWith('prop--'));
    expect(new Set(deDecor.map((t) => `${t.case.join(',')} ${t.surface.decor}`))).toEqual(new Set([`1,0,0 ${duBois().prop}`, '2,0,0 tonneau']));
    expect(new Set(tris.filter((t) => !t.matiere.startsWith('prop--')).map((t) => t.surface.decor))).toEqual(new Set([undefined]));
  });

  it('les poses sont celles dont le volume pose les faces : clé, ancre, cap résolu, pied et case de ses triangles', () => {
    const s = decors();
    const tonneau = s.entities.find((e) => e.id === 'tonneau-e')!;
    expect(posesDesDecors(s)).toEqual([
      { cle: 'terrain/1,0,0', prop: duBois().prop, ancre: { x: 1, y: 0 }, cap: duBois().cap, piedM: 0, case: { x: 1, y: 0, z: 0 } },
      { cle: 'entite/tonneau-e', prop: 'tonneau', ancre: ancreDuDecor(tonneau, sceneMetresPerTile(s)), cap: 'E', piedM: 0.5, case: { x: 2, y: 0, z: 0 }, entId: 'tonneau-e' },
    ]);
    const tris = trianglesDuVolume(volumeDuMonde(s)).filter((t) => t.surface.decor === 'tonneau');
    expect(Math.min(...tris.flatMap((t) => t.ys))).toBeCloseTo(0.5, 2);
  });

  it('un décor qui éclaire porte `luminaire` à sa pose comme à ses surfaces', () => {
    const s = decors();
    const eclaire = { ...s, entities: s.entities.map((e) => (e.id === 'tonneau-e' ? { ...e, light: { radiusM: 5 } } : e)) };
    expect(posesDesDecors(eclaire).find((p) => p.entId === 'tonneau-e')?.luminaire).toBe(true);
    const tris = trianglesDuVolume(volumeDuMonde(eclaire)).filter((t) => t.surface.decor === 'tonneau');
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
    const v = volumeDuMonde(deuxEtages());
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
    const v = volumeDuMonde(deuxEtages());
    const rangee = (cle: string) => v.morceaux.find((m) => m.cle === cle)!.rangee;
    expect([rangee('sol/0/1/1'), rangee('sol/1/0/0'), rangee('pose/1/1/0')]).toEqual([0, 2 * 9, 3 * 9]);
  });

  it('mémoïsé par scène : la même scène rend le même volume, ses nappes et ses couronnes', () => {
    const s = deuxEtages();
    expect(volumeDuMonde(s)).toBe(volumeDuMonde(s));
    expect(toitsDuMonde(s)).toBe(toitsDuMonde(s));
    expect(couronnesDuMonde(s)).toBe(couronnesDuMonde(s));
  });

  it('deux scènes de même contenu ont les mêmes empreintes', () => {
    expect(volumeDuMonde(deuxEtages())).not.toBe(volumeDuMonde(deuxEtages()));
    expect(empreintes(volumeDuMonde(deuxEtages()))).toEqual(empreintes(volumeDuMonde(deuxEtages())));
  });

  it('à une retouche, bougent les morceaux dont une face change, et eux seuls : la case en bord de bloc touche aussi son voisin', () => {
    const avant = volumeDuMonde(deuxEtages());
    const tuile = deuxEtages();
    tuile.layers[0].tiles[3 * 16 + 7] = 'pave';
    const apres = volumeDuMonde(tuile);
    expect(bouges(avant, apres)).toEqual(['sol/0/0/0', 'sol/0/1/0']);
    const contenu = (m: MorceauDuMonde) => JSON.stringify({ ...m, empreinte: undefined });
    for (const m of apres.morceaux) {
      const avantM = avant.morceaux.find((x) => x.cle === m.cle)!;
      expect(avantM.empreinte === m.empreinte, m.cle).toBe(contenu(avantM) === contenu(m));
    }
    const decor = deuxEtages();
    decor.entities.push({ id: 'tonneau-2', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 2, y: 2 } });
    expect(bouges(avant, volumeDuMonde(decor))).toEqual(['pose/0/0/0']);
  });
});

describe('retraitDuMonde (#3948)', () => {
  const octets = (r: RetraitDuMonde) => [...depuisBase64(r.masque)];

  it('deux plans de h rangées de w octets par couche, rien de retiré sans couche active ni couvercle', () => {
    const s = deuxEtages();
    const r = retraitDuMonde(s);
    expect([r.largeur, r.rangees]).toEqual([16, 2 * 2 * 9]);
    expect(octets(r)).toHaveLength(16 * 2 * 2 * 9);
    expect(octets(r).every((o) => o === 0)).toBe(true);
    expect(trianglesMontres(volumeDuMonde(s), r)).toHaveLength(trianglesDuVolume(volumeDuMonde(s)).length);
  });

  it('sous l’étage, le sol de l’étage et ses décors retirés, le rez montré', () => {
    const s = deuxEtages();
    const vus = trianglesMontres(volumeDuMonde(s), retraitDuMonde(s, 0));
    expect(vus.length).toBeGreaterThan(0);
    expect(vus.every((t) => t.case[2] === 0)).toBe(true);
    expect(new Set(vus.map((t) => t.case.join(','))).size).toBe(16 * 9);
  });

  it('le chemin de ronde sous la couche active : son sol montré, sa crête et son décor retirés, le tablier voisin retiré', () => {
    const s = cheminDeRonde();
    const vus = trianglesMontres(volumeDuMonde(s), retraitDuMonde(s, 0)).filter((t) => t.case[2] === 1);
    expect(vus.length).toBeGreaterThan(0);
    expect(vus.every((t) => t.case[0] === 1 && t.case[1] === 1 && t.matiere === 'terrain--pierre')).toBe(true);
    const tout = trianglesDuVolume(volumeDuMonde(s)).filter((t) => t.case[2] === 1);
    expect(tout.filter((t) => t.case.join(',') === '1,1,1').map((t) => t.matiere), 'la crête et le décor sont au volume').toEqual(expect.arrayContaining(['structure--mur-en-pierre', expect.stringMatching(/^prop--/)]));
    expect(tout.filter((t) => t.case.join(',') === '0,0,1').map((t) => t.matiere), 'le tablier est au volume').toContain('terrain--planches');
  });

  it('le couvercle retire ses cases, couche comprise, sol et décor', () => {
    const s = cheminDeRonde();
    const vus = trianglesMontres(volumeDuMonde(s), retraitDuMonde(s, undefined, new Set(['1,1,1'])));
    expect(vus.some((t) => t.case.join(',') === '1,1,1')).toBe(false);
    expect(vus.some((t) => t.case.join(',') === '0,0,1')).toBe(true);
    expect(vus.some((t) => t.case.join(',') === '1,1,0')).toBe(true);
  });
});

describe('volumeDuMonde, les faces hors de la carte (#3948)', () => {
  const bassin = (): Scene => buildScene({ id: 'bassin', label: 'Bassin', size: [24, 24], terrain: 'eau' });
  const surLaCarte = (s: Scene) => ([x, y]: readonly number[]) => x >= 0 && y >= 0 && x < s.dimensions.w && y < s.dimensions.h;

  it('un décor hors de la carte va à la case de la carte la plus proche, montré à sa couche', () => {
    for (const [pos, attendue, cle] of [[{ x: 17, y: 2 }, '15,2,0', 'pose/0/1/0'], [{ x: 2, y: 10 }, '2,8,0', 'pose/0/0/1']] as const) {
      const s = deuxEtages();
      s.entities.push({ id: 'tonneau-2', kind: 'prop', decor: { id: 'tonneau' }, pos, z: 0 });
      const decor = trianglesDuVolume(volumeDuMonde(s)).filter((t) => t.matiere.startsWith('prop--') && t.case[2] === 0);
      expect(decor.length, `${pos.x},${pos.y}`).toBeGreaterThan(0);
      expect(new Set(decor.map((t) => `${t.morceau.cle} ${t.case.join(',')}`)), `${pos.x},${pos.y}`).toEqual(new Set([`${cle} ${attendue}`]));
      expect(trianglesMontres(volumeDuMonde(s), retraitDuMonde(s, 0)).filter((t) => t.matiere.startsWith('prop--')).length, 'montré sous l’étage').toBe(decor.length);
    }
  });

  /** Deux couches de 6 × 6 cases, le rez à z 0 et l'étage à z 2 (la couche 1 retirée), et un tonneau en (2, 2) à `z`. */
  const coucheRetiree = (z?: number): Scene => {
    const s = emptyScene('scene-test', 6, 6);
    s.layers[0].tiles = Array(36).fill('plancher');
    s.layers.push({ z: 2, tiles: Array(36).fill('planches'), height: Array(36).fill(6) });
    if (z !== undefined) s.entities.push({ id: 'tonneau-1', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 2, y: 2 }, z });
    return s;
  };

  it('un décor entre deux couches : rangé à la couche du dessus, montré quand la couche active est au-dessus de lui, retiré dessous', () => {
    const s = coucheRetiree(1);
    const v = volumeDuMonde(s);
    const decor = trianglesDuVolume(v).filter((t) => t.matiere.startsWith('prop--'));
    expect(decor.length).toBeGreaterThan(0);
    expect(new Set(decor.map((t) => `${t.morceau.cle} ${t.case.join(',')} ${t.morceau.rangee}`))).toEqual(new Set([`pose/2/0/0 2,2,2 ${3 * 6}`]));
    const montres = (activeZ: number) => trianglesMontres(v, retraitDuMonde(s, activeZ)).filter((t) => t.matiere.startsWith('prop--')).length;
    expect(montres(2), 'la couche active au-dessus du décor').toBe(decor.length);
    expect(montres(0), 'la couche active sous le décor').toBe(0);
  });

  it('un décor au-dessus de la plus haute couche ne va à aucun morceau', () => {
    expect(volumeDuMonde(coucheRetiree(3)).morceaux).toEqual(volumeDuMonde(coucheRetiree()).morceaux);
  });

  it('refuse la caraque à cheval sur le bord : aucun pont, triangle de prise ou flottaison (#3994)', () => {
    const nu = bassin();
    for (const x of [0, 6, 14, 22]) {
      const pos = { x, y: 2 };
      expect(poserUnNavire(nu, HORS_PROJET, 'caraque', pos, 0, 'O')).toBeNull();
      const saisie: Scene = { ...nu, entities: [{ id: 'c1', kind: 'personnage', vehicule: { id: 'caraque' }, pos, facing: 'O' }] };
      expect(poserLesNavires(saisie)).toBe(saisie);
      const { cases, aretes, flottaison } = provenanceDesNavires(saisie);
      expect([cases.size, aretes.size, flottaison.size]).toEqual([0, 0, 0]);
      expect(volumeDuMonde(saisie)).toEqual(volumeDuMonde(nu));
    }
  });

  it('au bord exact, chaque case de flottaison a ses triangles, sa teinte et son texel de masque (#3994)', () => {
    for (const [x, bord] of [[7, 0], [13, 23]]) {
      const s = poserLesNavires(poserUnNavire(bassin(), HORS_PROJET, 'caraque', { x, y: 2 }, 0, 'O')!.scene);
      const { flottaison } = provenanceDesNavires(s);
      expect([...flottaison.keys()].filter((k) => !surLaCarte(s)(k.split(',').map(Number)))).toEqual([]);
      expect(flottaison.size).toBe(18 * 5);
      const cleDeBord = `${bord},2,0`;
      expect(flottaison.has(cleDeBord)).toBe(true);
      const v = volumeDuMonde(s);
      const blocs = Math.ceil(s.dimensions.w / CASES_PAR_MORCEAU);
      expect(v.morceaux.map((m) => m.cle).filter((cle) => cle.split('/').slice(2).map(Number).some((b) => b < 0 || b >= blocs)), `x=${x}`).toEqual([]);
      expect(trianglesDuVolume(v).map((t) => t.case).filter((c) => !surLaCarte(s)(c)), `x=${x}`).toEqual([]);
      const mer = trianglesDuVolume(v).filter((t) => t.surface.flottaison);
      expect(mer.some((t) => t.case.join(',') === cleDeBord)).toBe(true);
      const masques = trianglesMontres(v, retraitDuMonde(s, undefined, new Set([cleDeBord])));
      expect(masques.some((t) => t.surface.flottaison && t.case.join(',') === cleDeBord)).toBe(false);
      expect(masques.some((t) => t.surface.flottaison)).toBe(true);
      const parCase = mer.length / flottaison.size;
      expect(Number.isInteger(parCase), 'autant de triangles de mer par case').toBe(true);
      expect(mer.filter((t) => t.couleur.join(',') !== teinteAuSommet(t.matiere, { x: t.xs[0], y: t.ys[0], z: t.zs[0] })), `x=${x}, chaque sommet de mer à sa teinte`).toEqual([]);
    }
  });

  it('la mer d’un navire au-dessus de la couche active est retirée, bloc plein dessous ou non', () => {
    const s0 = buildScene({ id: 'bassin', label: 'Bassin', size: [24, 24], terrain: 'mur', entities: [{ id: 'c1', kind: 'personnage', vehicule: { id: 'caraque' }, pos: { x: 10, y: 8 }, facing: 'O', z: 1 }] });
    s0.layers[0].height = Array(24 * 24).fill(0);
    s0.layers.push({ z: 1, tiles: Array(24 * 24).fill('pierre'), height: Array(24 * 24).fill(0) });
    const s = poserLesNavires(s0);
    const { flottaison, cases } = provenanceDesNavires(s);
    expect([...flottaison.keys()].some((k) => { const [x, y, z] = k.split(',').map(Number); return !cases.has(k) && capsSolid(s, x, y, z); }), 'une mer hors des ponts sur un bloc plein').toBe(true);
    const v = volumeDuMonde(s);
    expect(trianglesDuVolume(v).filter((t) => t.surface.flottaison).length, 'la mer au volume').toBeGreaterThan(0);
    expect(trianglesMontres(v, retraitDuMonde(s, 0)).filter((t) => t.surface.flottaison)).toEqual([]);
  });
});

describe('toitsDuMonde, toitsLeves (#3476)', () => {
  const MAISON = { x: 2, y: 2, w: 4, h: 3 };
  const scene = (): Scene => ({
    ...emptyScene('toits', 10, 8),
    walls: perimeterWallSegs([MAISON]),
    architecture: [{ id: 'bourg', storeys: [], facades: [], masses: [{ id: 'maison', z: 0, footprint: [MAISON], levels: 1, profile: 'gable', ridge: 'x', pitchDeg: 30, material: { id: 'tuile' } }] }],
  });

  it('une nappe par masse, ses pans de couverture et ses pignons de la matière du mur qu’ils prolongent, son empreinte', () => {
    const [nappe, ...autres] = toitsDuMonde(scene());
    expect(nappe.empreinte).toBe(toitsDuMonde(scene())[0].empreinte);
    expect(autres).toEqual([]);
    expect(nappe.cle).toBe(nappeKey('bourg', 'maison'));
    expect(nappe.surfaces.map((s) => s.matiere).sort()).toEqual(['roof--tuile', 'structure--plain']);
    expect(nappe.positions.length % 9).toBe(0);
    expect(nappe.cases).toHaveLength(nappe.positions.length / 3);
    const hauteurs = nappe.positions.filter((_, i) => i % 3 === 1);
    expect(Math.max(...hauteurs), 'le faîte au-dessus de l’égout').toBeGreaterThan(Math.min(...hauteurs));
  });

  it('le groupe sous la nappe la lève ; dehors, aucune', () => {
    expect(toitsLeves(scene(), [{ x: 3, y: 3 }])).toEqual([nappeKey('bourg', 'maison')]);
    expect(toitsLeves(scene(), [{ x: 8, y: 7 }])).toEqual([]);
  });

  it('une scène sans masse n’a aucune nappe', () => {
    expect(toitsDuMonde(emptyScene('nue', 4, 4))).toEqual([]);
  });
});

describe('la crénelure du volume (#3476)', () => {
  const hauteurs = (positions: number[]) => positions.filter((_, i) => i % 3 === 1);

  it('une zone crénelée : sa crête ceinture le chemin de ronde, de la matière de son apparence, au-dessus de sa surface', () => {
    const rempart = (crenellated?: (string | null)[]): Scene => {
      const s = emptyScene('chemin-de-ronde', 3, 1);
      s.layers[0] = { ...s.layers[0], tiles: ['plancher', 'plancher', 'plancher'], height: [0, 4, 0], ...(crenellated ? { crenellated } : {}) };
      return s;
    };
    const nu = volumeDuMonde(rempart());
    const v = volumeDuMonde(rempart([null, 'mur-en-pierre', null]));
    expect(trianglesDuVolume(nu).map((t) => t.matiere)).not.toContain('structure--mur-en-pierre');
    const ys = trianglesDuVolume(v).filter((t) => t.matiere === 'structure--mur-en-pierre').flatMap((t) => t.ys);
    expect(Math.min(...ys), 'assise à la surface').toBeGreaterThanOrEqual(4);
    expect(Math.max(...ys), 'dressée au-dessus').toBeGreaterThan(4);
  });

  it('une couronne par rempart, nommée par son arête, posée au sommet de sa face pleine ; aucune sur un mur sans parapet', () => {
    const rempart = { x: 1, y: 1, side: 'N' as const, structure: 'mur-en-pierre' };
    const s: Scene = { ...emptyScene('rempart', 3, 3), walls: [rempart, { x: 1, y: 1, side: 'E' }] };
    const [couronne, ...autres] = couronnesDuMonde(s);
    expect(autres).toEqual([]);
    expect(couronne.cle).toBe(edgeKey(rempart));
    expect(couronne.surfaces.map((x) => x.matiere)).toEqual(['structure--mur-en-pierre']);
    expect(couronne.cases).toHaveLength(couronne.positions.length / 3);
    expect(Math.min(...hauteurs(couronne.positions))).toBeCloseTo(METRES_PER_LEVEL, 3);
  });

  it('la couronne d’un rempart de l’étage, au sommet du mur dressé du plancher de l’étage', () => {
    const s: Scene = { ...emptyScene('rempart', 3, 3), walls: [{ x: 1, y: 1, side: 'N', z: 1, structure: 'mur-en-pierre' }] };
    s.layers.push({ z: 1, tiles: new Array(9).fill('plancher'), height: new Array(9).fill(METRES_PER_LEVEL) });
    const [couronne] = couronnesDuMonde(s);
    expect(couronne.cle).toBe('1,1,N,1');
    expect(Math.min(...hauteurs(couronne.positions))).toBeCloseTo(2 * METRES_PER_LEVEL, 3);
    expect(triangles(couronne).every((t) => t.case[2] === 1)).toBe(true);
  });
});


describe('la tuile effondrée, absente du volume (#4044)', () => {
  const siege = poserLesNavires(siegeEnceinte.construire(idsDeTest, CAT).scene);
  const herse = siege.walls!.find((w) => w.x === 14 && w.y === 37 && w.side === 'N' && (w.z ?? 0) === 0)!;
  const abattu = () => parapetTilesAbove(siege, herse).reduce((s, c) => setTileCollapsed(s, c.x, c.y, c.z), setStructureDown(siege, 14, 37, 'N', 0, true));
  const empreintes = (v: VolumeDuMonde) => new Map(v.morceaux.map((m) => [m.cle, m.empreinte]));
  const surLaCase = (v: VolumeDuMonde) => trianglesDuVolume(v).filter((t) => t.case.join(',') === '14,37,1');

  it('siege-enceinte, la herse (14, 37, N) abattue : aucun triangle à la case effondrée (14, 37, 1), son morceau change d’empreinte, les autres gardent la leur', () => {
    expect(herse.structure).toBe('herse');
    expect(parapetTilesAbove(siege, herse)).toEqual([{ x: 14, y: 37, z: 1 }]);
    const [avant, apres] = [volumeDuMonde(siege), volumeDuMonde(abattu())];
    expect(surLaCase(avant).length, 'le chemin de ronde intact').toBeGreaterThan(0);
    expect(surLaCase(apres)).toEqual([]);
    const [ea, eb] = [empreintes(avant), empreintes(apres)];
    expect([...eb.keys()].sort()).toEqual([...ea.keys()].sort());
    const bloc = blocDeLaCase({ x: 14, y: 37, z: 1 });
    expect(eb.get(`sol/${bloc}`)).not.toBe(ea.get(`sol/${bloc}`));
    for (const [cle, empreinte] of eb) if (!cle.endsWith(`/${bloc}`)) expect(empreinte, cle).toBe(ea.get(cle));
  });

  it('la tuile effondrée est une case où rien n’est bâti : même volume que la case absente de sa couche, qui garde sa crénelure', () => {
    const absente = setStructureDown(siege, 14, 37, 'N', 0, true);
    const k = 37 * siege.dimensions.w + 14;
    const etage = absente.layers.find((l) => l.z === 1)!;
    const couche = { ...etage, tiles: etage.tiles.map((t, i) => (i === k ? terrainAbsent() : t)) };
    expect(etage.crenellated![k], 'la case effondrée était crénelée').not.toBeNull();
    expect(empreintes(volumeDuMonde(abattu()))).toEqual(empreintes(volumeDuMonde({ ...absente, layers: absente.layers.map((l) => (l.z === 1 ? couche : l)) })));
  });
});

type Arete = { x: number; y: number; side: 'N' | 'E'; z: number };
/** `scene`, le mur de l'arête `a` abattu et sa passerelle effondrée (`parapetTilesAbove`). */
const murAbattu = (scene: Scene, a: Arete): Scene =>
  parapetTilesAbove(scene, a)
    .reduce((s, c) => setTileCollapsed(s, c.x, c.y, c.z), setStructureDown(scene, a.x, a.y, a.side, 0, true));
/** `scene`, sa première porte ouverte. */
const porteOuverte = (scene: Scene): Scene => {
  const porte = scene.walls!.find((w) => w.door)!;
  return setDoorOpen(scene, porte.x, porte.y, porte.side, porte.z ?? 0, true);
};

/** Les scènes du #4044, chacune avec la famille qu'elle porte (0 : nappes, 1 : couronnes) et ses écritures de
 *  drapeaux : le relais à étage porte des nappes et des portes, breche-au-canon une couronne sur sa porte de ville. */
const SCENES_RETENUES = [
  ['relais à étage', () => relaisCouvert(CAT), 0, (s: Scene) => [murAbattu(s, RELAIS_COUVERT.facadeEst), porteOuverte(s)]],
  ['breche-au-canon', () => brecheAuCanon.construire(idsDeTest, CAT).scene, 1, (s: Scene) => [murAbattu(s, { x: 7, y: 9, side: 'N', z: 0 })]],
] as const;

describe.each(SCENES_RETENUES)('toits et couronnes retenus sur ce qu’ils lisent (#4044) — %s', (
  _, sc, fam, ecrit,
) => {
  const scene = poserLesNavires(sc());
  const retenus = (s: Scene) => [toitsDuMonde(s), couronnesDuMonde(s)];

  it('la scène porte sa famille', () => {
    expect(retenus(scene)[fam].length).toBeGreaterThan(0);
  });

  it('un mur abattu, sa passerelle effondrée, une porte ouverte : les mêmes tableaux', () => {
    const avant = retenus(scene);
    for (const ecrite of ecrit(scene)) {
      expect(ecrite.flags).not.toBe(scene.flags);
      retenus(ecrite).forEach((t, i) => expect(t).toBe(avant[i]));
    }
  });

  it('une tuile peinte, un mur posé : des tableaux neufs, ceux de la scène clonée', () => {
    for (const [quoi, retouche] of [
      ['tuile', paintTiles(scene, { x: 3, y: 3 }, 'dalle', 1, 0)],
      ['mur', setEdgeWall(scene, 2, 2, 'N', 0, 'wall')],
    ] as const) {
      const avant = retenus(scene);
      const apres = retenus(retouche);
      apres.forEach((t, i) => expect(t, quoi).not.toBe(avant[i]));
      expect(apres, quoi).toEqual(retenus(structuredClone(retouche)));
    }
  });

  it('une écriture d’un catalogue lu : des tableaux neufs, au même contenu', () => {
    const avant = retenus(scene);
    bumperDataset('materials');
    const apres = retenus({ ...scene });
    apres.forEach((t, i) => expect(t).not.toBe(avant[i]));
    expect(apres).toEqual(avant);
  });
});

describe('une écriture au catalogue, sur la même scène : volume, nappes, couronnes, couvert, dégagement, navires et opacité datés (#4044)', () => {
  type Entree<K extends DatasetKey> = ReturnType<typeof datasetArray<K>>[number];
  /** Joue `f` entre l'écriture d'un dataset et sa restauration (`setDataset`, l'écrivain réel). */
  const entre = <T,>(ecrire: () => void, restaurer: () => void, f: () => T): T => {
    try {
      ecrire();
      return f();
    } finally {
      restaurer();
    }
  };
  const sousLesTerrains = <T,>(reecrire: (t: Entree<'terrains'>) => Entree<'terrains'>, f: () => T): T => {
    const avant = [...datasetArray('terrains')];
    return entre(() => setDataset('terrains', avant.map(reecrire)), () => setDataset('terrains', avant), f);
  };
  const sousLesMatieres = <T,>(reecrire: (m: Entree<'materials'>) => Entree<'materials'>, f: () => T): T => {
    const avant = [...datasetArray('materials')];
    return entre(() => setDataset('materials', avant.map(reecrire)), () => setDataset('materials', avant), f);
  };
  const sousLesVehicules = <T,>(reecrire: (v: Entree<'vehicles'>) => Entree<'vehicles'>, f: () => T): T => {
    const avant = [...datasetArray('vehicles')];
    return entre(() => setDataset('vehicles', avant.map(reecrire)), () => setDataset('vehicles', avant), f);
  };
  const absent = (id: string) => (t: Entree<'terrains'>): Entree<'terrains'> => ({ ...t, absence: t.id === id ? true : t.absence });
  const MAISON = { x: 2, y: 2, w: 4, h: 3 };
  /** La maison `MAISON` murée, d'un corps sans masse authorée, à l'étage de planches : sa masse se dérive
   *  (`deriveArchitectureMasses`), sur deux niveaux tant que les planches sont un plancher. */
  const maisonAEtage = (): Scene => {
    const s: Scene = {
      ...emptyScene('abri', 10, 8),
      walls: perimeterWallSegs([MAISON]),
      architecture: [{ id: 'bourg', storeys: [], facades: [], masses: [] }],
    };
    const tiles = s.layers[0].tiles.map((_, i) => {
      const [x, y] = [i % 10, Math.floor(i / 10)];
      return x >= MAISON.x && x < MAISON.x + MAISON.w && y >= MAISON.y && y < MAISON.y + MAISON.h ? 'planches' : terrainAbsent();
    });
    return { ...s, layers: [...s.layers, { z: 1, tiles, height: tiles.map(() => METRES_PER_LEVEL) }] };
  };
  const empreintesDe = (l: { cle: string; empreinte: string }[]) => new Map(l.map((m) => [m.cle, m.empreinte]));

  it('le volume : le terrain des planches de l’étage devenu l’absence retire leur sol ; restauré, les empreintes du départ', () => {
    const s = deuxEtages();
    const depart = empreintesDe(volumeDuMonde(s).morceaux);
    const cle = `sol/${blocDeLaCase({ x: 3, y: 3, z: 1 })}`;
    const sous = sousLesTerrains(absent('planches'), () => empreintesDe(volumeDuMonde(s).morceaux));
    expect(sous.get(cle)).not.toBe(depart.get(cle));
    expect(empreintesDe(volumeDuMonde(s).morceaux)).toEqual(depart);
  });

  it('les nappes : la couleur de la tuile (`materials`) ; restaurée, les empreintes du départ', () => {
    const s: Scene = {
      ...emptyScene('toits', 10, 8),
      walls: perimeterWallSegs([MAISON]),
      architecture: [{ id: 'bourg', storeys: [], facades: [], masses: [{ id: 'maison', z: 0, footprint: [MAISON], levels: 1, profile: 'gable', ridge: 'x', pitchDeg: 30, material: { id: 'tuile' } }] }],
    };
    const depart = empreintesDe(toitsDuMonde(s));
    const sous = sousLesMatieres((m) => (m.id === 'tuile' && m.domain === 'roof' ? { ...m, N: '#000000' } : m), () => empreintesDe(toitsDuMonde(s)));
    expect(sous.get(nappeKey('bourg', 'maison'))).not.toBe(depart.get(nappeKey('bourg', 'maison')));
    expect(empreintesDe(toitsDuMonde(s))).toEqual(depart);
  });

  it('les couronnes : le sol au pied du rempart devenu l’absence le hausse ; restauré, les empreintes du départ', () => {
    const rempart = { x: 1, y: 1, side: 'N' as const, structure: 'mur-en-pierre' };
    const s: Scene = { ...emptyScene('rempart', 3, 3), walls: [rempart] };
    s.layers[0] = { ...s.layers[0], tiles: s.layers[0].tiles.map((t, i) => (i === 1 ? 'dalle' : t)), height: [0, 1, 0, 0, 2, 0, 0, 0, 0] };
    const depart = empreintesDe(couronnesDuMonde(s));
    const sous = sousLesTerrains(absent('dalle'), () => empreintesDe(couronnesDuMonde(s)));
    expect(sous.get(edgeKey(rempart))).not.toBe(depart.get(edgeKey(rempart)));
    expect(empreintesDe(couronnesDuMonde(s))).toEqual(depart);
  });

  it('le couvert (`shelterField`) : les planches de l’étage devenues l’absence abaissent la nappe dérivée ; restauré, le couvert du départ', () => {
    const s = maisonAEtage();
    const niveau = () => shelterField(s).get('3,3')?.topZ;
    expect(niveau()).toBe(1);
    expect(sousLesTerrains(absent('planches'), niveau)).toBe(0);
    expect(niveau()).toBe(1);
  });

  it('le dégagement (`clearedSpace`) : les planches de l’étage devenues l’absence retirent l’étage de l’espace de l’allié ; restauré, celui du départ', () => {
    const s = maisonAEtage();
    const allies = [{ x: 3, y: 3, z: 0 }];
    const espace = () => [...clearedSpace(s, allies).roomlessCells].sort();
    const depart = espace();
    expect(depart).toContain('3,3,1');
    expect(sousLesTerrains(absent('planches'), espace)).not.toContain('3,3,1');
    expect(espace()).toEqual(depart);
  });

  it('les navires posés (`poserLesNavires`) : l’empreinte de la caraque (`vehicles`) élargie déplace ses ponts ; restaurée, ceux du départ', () => {
    const s = buildScene({ id: 'bassin', label: 'Bassin', size: [24, 24], terrain: 'eau', entities: [{ id: 'c1', kind: 'personnage', vehicule: { id: 'caraque' }, pos: { x: 10, y: 6 }, facing: 'O' }] });
    const ponts = () => JSON.stringify(poserLesNavires(s).entities.filter((e) => e.id.startsWith('c1-')).map((e) => e.pos));
    const depart = ponts();
    const elargie = sousLesVehicules((v) => (v.id === 'caraque' && v.hull?.footprint !== undefined ? { ...v, hull: { ...v.hull, footprint: v.hull.footprint + 2 } } : v), ponts);
    expect(elargie).not.toBe(depart);
    expect(ponts()).toBe(depart);
  });

  it('l’opacité (`buildOpaque`) : la dalle (`terrains`) rendue opaque bloque la vue ; restaurée, l’opacité du départ', () => {
    const s = paintTiles(emptyScene('opacite', 4, 4), { x: 1, y: 1 }, 'dalle', 1, 0);
    const bloque = () => buildOpaque(s).g[1 * 4 + 1];
    expect(bloque()).toBe(0);
    expect(sousLesTerrains((t) => (t.id === 'dalle' ? { ...t, opaque: true } : t), bloque)).toBe(1);
    expect(bloque()).toBe(0);
  });
});
