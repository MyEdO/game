import { describe, expect, it } from 'vitest';
import { LIVRE_D_AMBIANCE } from './ambianceCatalogue.testkit';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { sonDEffet } from '../../data/schemas/sons/registre';
import { MAX_PRECIP, fxDuLieu, meteoDuRegard, meteoSurLesBandes, openSkyRuns, sceneGroundSpan } from './meteo';
import { type BuildingMass, type Scene } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { isSheltered, shelterField } from './volume/abris';
import { emptyScene } from './sceneNeuve';

const CAT = catalogueDeTest(LIVRE_D_AMBIANCE);
const ambiance = CAT['ambiance.json'];

/** Une masse qui coiffe le carré (3,3)-(6,6). */
const TOIT: BuildingMass = {
  id: 'toit-maison',
  z: 0,
  footprint: [{ x: 3, y: 3, w: 4, h: 4 }],
  niveaux: 1,
  profilDuToit: 'gable',
  ridge: 'x',
  pitchDeg: 45,
  material: { id: 'tuile' },
};

function sceneCouverte(): Scene {
  const scene = emptyScene('scene-test', 12, 12, CAT);
  scene.architecture = [{ id: 'maison', label: 'Maison', style: { id: 'maison' }, storeys: [], facades: [], masses: [TOIT] }];
  return scene;
}

describe('porte de la météo : le registre décide', () => {
  it('le même regard montre la pluie du catalogue reçu', () => {
    const scene = emptyScene('pluie-privee', 4, 4, CAT);
    const pluie = ambiance.iso.weather.pluie!;
    const avec = catalogueDeTest({ 'ambiance.json': { ...ambiance, iso: {
      ...ambiance.iso, weather: { ...ambiance.iso.weather, pluie: { ...pluie, precip: { ...pluie.precip!, couleur: '#ff0000' } } },
    } } });
    const sans = catalogueDeTest({ 'ambiance.json': { ...ambiance, iso: { ...ambiance.iso, weather: {} } } });
    expect(meteoDuRegard(scene, { temps: 'pluie' }, 'tactique', avec)?.pluie?.couleur).toBe('#ff0000');
    expect(meteoDuRegard(scene, { temps: 'pluie' }, 'tactique', sans)).toBeNull();
    expect(meteoDuRegard(scene, { temps: 'pluie' }, 'tactique', avec)?.pluie?.couleur).toBe('#ff0000');
  });

  it('le temps et la visibilité rendent chacun l’entrée de son registre, telle quelle', () => {
    expect(fxDuLieu({ temps: 'pluie', visibilite: 'brouillard' }, CAT)).toEqual({ temps: ambiance.iso.weather.pluie, visibilite: ambiance.iso.visibilite.brouillard });
  });

  it('sans temps, les précipitations du lieu rendent la leur ; un temps les couvre (#6383)', () => {
    expect(fxDuLieu({ precipitations: 'legeres' }, CAT).temps).toEqual(ambiance.iso.precipitations.legeres);
    expect(fxDuLieu({ temps: 'neige', precipitations: 'legeres' }, CAT).temps).toEqual(ambiance.iso.weather.neige);
    expect(fxDuLieu({ precipitations: 'aucune' }, CAT).temps).toBeNull();
  });

  it('un temps ou une visibilité sans entrée au registre ne montre rien', () => {
    expect(fxDuLieu({ temps: 'sec', visibilite: 'degage' }, CAT)).toEqual({ temps: null, visibilite: null });
    expect(fxDuLieu({}, CAT)).toEqual({ temps: null, visibilite: null });
  });
});

describe('bandes à ciel ouvert', () => {
  it('carte nue : une bande pleine par rangée', () => {
    const runs = openSkyRuns(emptyScene('scene-test', 12, 12, CAT), CAT);
    expect(runs.length).toBe(12);
    for (const r of runs) expect([r.x0, r.x1]).toEqual([0, 11]);
  });

  it('sous une masse, la colonne coiffée est retirée par la vérité d’abri du dépôt', () => {
    const scene = sceneCouverte();
    expect(openSkyRuns(scene, CAT).filter((r) => r.y === 4).map((r) => [r.x0, r.x1])).toEqual([[0, 2], [7, 11]]);
    const abris = shelterField(scene, CAT);
    for (let x = 3; x <= 6; x++) expect(isSheltered(abris, x, 4, 0)).toBe(true);
    expect(isSheltered(abris, 2, 4, 0)).toBe(false);
  });

  it('le sol le plus bas et le plus haut, toutes couches confondues', () => {
    const scene = emptyScene('scene-test', 2, 1, CAT);
    scene.layers[0].height = [1, 3];
    expect(sceneGroundSpan(scene)).toEqual({ groundM: 1, topGroundM: 3 });
  });
});

describe('meteoDuRegard', () => {
  it('sans météo à montrer, rien', () => {
    expect(meteoDuRegard(emptyScene('scene-test', 4, 4, CAT), {}, 'tactique', CAT)).toBeNull();
  });

  it('la pluie tombe au-dessus des seules bandes à ciel ouvert, à la densité de la donnée', () => {
    const scene = sceneCouverte();
    const pluie = meteoDuRegard(scene, { temps: 'pluie' }, 'tactique', CAT)!.pluie!;
    const precip = ambiance.iso.weather.pluie!.precip!;
    const mpt = sceneMetresPerTile(scene);
    const ouvertes = openSkyRuns(scene, CAT).reduce((n, r) => n + r.x1 - r.x0 + 1, 0);
    const total = pluie.averses.reduce((n, a) => n + a.nombre, 0);
    expect(total).toBeCloseTo(precip.density * ouvertes * mpt * mpt, -1);
    for (const a of pluie.averses) {
      const [cx, , cz] = a.centre;
      expect(isSheltered(shelterField(scene, CAT), cx / mpt, cz / mpt, 0)).toBe(false);
      expect(a.centre[1]).toBe(precip.ceilingM);
    }
    expect(pluie.dureeS).toBeCloseTo(precip.ceilingM / precip.fallMs, 9);
    expect(pluie.vitesseMs * -pluie.sens.y).toBeCloseTo(precip.fallMs, 9);
    expect(pluie.vitesseMs * pluie.sens.x).toBeCloseTo(precip.windMs.x, 9);
    expect(Math.hypot(pluie.sens.x, pluie.sens.y, pluie.sens.z)).toBeCloseTo(1, 9);
    expect([pluie.couleur, pluie.opacite]).toEqual([precip.couleur, precip.opacity]);
  });

  it('le nombre de particules est écrêté au plafond', () => {
    const scene = emptyScene('scene-test', 80, 80, CAT);
    const total = meteoDuRegard(scene, { temps: 'pluie-diluvienne' }, 'tactique', CAT)!.pluie!.averses.reduce((n, a) => n + a.nombre, 0);
    expect(total).toBeLessThanOrEqual(MAX_PRECIP + 80);
    expect(total).toBeGreaterThan(MAX_PRECIP - 80);
  });

  it('au plateau, rien ne tombe ni ne se pose en nappe, mais l’orage s’entend', () => {
    expect(meteoDuRegard(emptyScene('scene-test', 4, 4, CAT), { temps: 'pluie-diluvienne', visibilite: 'brouillard' }, 'plateau', CAT)).toEqual({ pluie: null, nappes: [], son: sonDEffet('orage') });
  });

  it('la brume de la visibilité se pose en nappes en tactique, une par couche de la donnée, au-dessus du sol le plus bas', () => {
    const scene = emptyScene('scene-test', 6, 6, CAT);
    scene.layers[0].height = new Array(36).fill(3);
    const brume = ambiance.iso.visibilite.brouillard!.brume!;
    const { nappes, pluie } = meteoDuRegard(scene, { visibilite: 'brouillard' }, 'tactique', CAT)!;
    expect(pluie).toBeNull();
    expect(nappes.map((n) => n.alpha)).toEqual(brume.layers.map((c) => c.alpha));
    nappes.forEach((n, i) => {
      const cotes = new Set(n.positions.filter((_, k) => k % 3 === 1));
      expect([...cotes]).toEqual([3 + brume.layers[i].hauteurM]);
    });
    expect(meteoDuRegard(scene, { visibilite: 'brouillard' }, 'immersion', CAT)!.nappes).toEqual([]);
  });

  it('sous la pluie et le brouillard, la pluie tombe et la brume se pose : les deux axes se montrent', () => {
    const vu = meteoDuRegard(emptyScene('scene-test', 6, 6, CAT), { temps: 'pluie', visibilite: 'brouillard' }, 'tactique', CAT)!;
    expect(vu.pluie).not.toBeNull();
    expect(vu.nappes.map((n) => n.alpha)).toEqual(ambiance.iso.visibilite.brouillard!.brume!.layers.map((c) => c.alpha));
  });
});

describe('meteoSurLesBandes, sans scène (#4081)', () => {
  it('la pluie tombe sur la bande donnée, du plafond au-dessus du sol le plus haut jusqu’au plus bas', () => {
    const precip = ambiance.iso.weather.pluie!.precip!;
    const pluie = meteoSurLesBandes({ temps: ambiance.iso.weather.pluie!, visibilite: null }, [{ y: 1, x0: 0, x1: 4 }], 2, { groundM: -1, topGroundM: 3 }, 'tactique').pluie!;
    expect(pluie.averses).toEqual([{ centre: [4, 3 + precip.ceilingM, 2], demiEtendue: [5, 0, 1], nombre: Math.round(precip.density * 5 * 4) }]);
    expect(pluie.dureeS).toBeCloseTo((4 + precip.ceilingM) / precip.fallMs, 9);
  });

  it('la météo d’une scène est celle de ses bandes, de ses cases et de son sol', () => {
    const scene = sceneCouverte();
    expect(meteoDuRegard(scene, { visibilite: 'brouillard' }, 'tactique', CAT)).toEqual(
      meteoSurLesBandes({ temps: null, visibilite: ambiance.iso.visibilite.brouillard! }, openSkyRuns(scene, CAT), sceneMetresPerTile(scene), sceneGroundSpan(scene), 'tactique'),
    );
  });
});
