import { describe, expect, it } from 'vitest';
import { LIVRE_D_AMBIANCE } from './ambianceCatalogue.testkit';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { sonDEffet } from '../../data/schemas/sons/registre';
import { MAX_PRECIP, meteoDuRegard, meteoSurLesBandes, openSkyRuns, sceneGroundSpan, scenePrecip, sceneWeatherFx } from './meteo';
import { emptyScene, type BuildingMass, type Scene } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { isSheltered, shelterField } from './volume/toits';

const CAT = catalogueDeTest(LIVRE_D_AMBIANCE);
const ambiance = CAT['ambiance.json'];

/** Une masse qui coiffe le carré (3,3)-(6,6). */
const TOIT: BuildingMass = {
  id: 'toit-maison',
  z: 0,
  footprint: [{ x: 3, y: 3, w: 4, h: 4 }],
  levels: 1,
  profile: 'gable',
  ridge: 'x',
  pitchDeg: 45,
  material: { id: 'tuile' },
};

function sceneCouverte(weather?: Scene['weather']): Scene {
  const scene = emptyScene('scene-test', 12, 12, CAT);
  scene.architecture = [{ id: 'maison', label: 'Maison', style: { id: 'maison' }, storeys: [], facades: [], masses: [TOIT] }];
  return { ...scene, weather };
}

describe('porte de la météo : le registre décide', () => {
  it('le même regard montre la pluie du catalogue reçu', () => {
    const scene = { ...emptyScene('pluie-privee', 4, 4, CAT), weather: 'pluie' as const };
    const pluie = ambiance.iso.weather.pluie!;
    const avec = catalogueDeTest({ 'ambiance.json': { ...ambiance, iso: {
      ...ambiance.iso, weather: { ...ambiance.iso.weather, pluie: { ...pluie, precip: { ...pluie.precip!, color: '#ff0000' } } },
    } } });
    const sans = catalogueDeTest({ 'ambiance.json': { ...ambiance, iso: { ...ambiance.iso, weather: {} } } });
    expect(meteoDuRegard(scene, 'tactique', avec)?.pluie?.couleur).toBe('#ff0000');
    expect(meteoDuRegard(scene, 'tactique', sans)).toBeNull();
    expect(meteoDuRegard(scene, 'tactique', avec)?.pluie?.couleur).toBe('#ff0000');
  });

  it('un type présent au catalogue rend son entrée, telle quelle', () => {
    expect(sceneWeatherFx({ weather: 'pluie' }, CAT)).toBe(ambiance.iso.weather.pluie);
    expect(sceneWeatherFx({ weather: 'brouillard' }, CAT)).toBe(ambiance.iso.weather.brouillard);
  });

  it("un type sans entrée au catalogue ne montre rien, `clair` compris", () => {
    expect(ambiance.iso.weather).not.toHaveProperty('clair');
    expect(sceneWeatherFx({ weather: 'clair' }, CAT)).toBeNull();
    expect(sceneWeatherFx({ weather: undefined }, CAT)).toBeNull();
    expect(sceneWeatherFx({ weather: 'forge-de-neant' as unknown as 'pluie' }, CAT)).toBeNull();
  });

  it("l'intérieur ferme la porte avant le registre", () => {
    expect(sceneWeatherFx({ weather: 'pluie', ambiance: 'interieur' }, CAT)).toBeNull();
  });

  it('ce qui tombe vient de la donnée, et rien ne tombe du brouillard ni dedans', () => {
    expect(scenePrecip({ weather: 'pluie' }, CAT)).toBe(ambiance.iso.weather.pluie!.precip);
    expect(scenePrecip({ weather: 'neige' }, CAT)!.fallMs).toBeLessThan(scenePrecip({ weather: 'pluie' }, CAT)!.fallMs);
    expect(scenePrecip({ weather: 'tempete' }, CAT)!.density).toBeGreaterThan(scenePrecip({ weather: 'pluie' }, CAT)!.density);
    expect(scenePrecip({ weather: 'brouillard' }, CAT)).toBeNull();
    expect(scenePrecip({ weather: 'pluie', ambiance: 'interieur' }, CAT)).toBeNull();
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
    expect(meteoDuRegard(emptyScene('scene-test', 4, 4, CAT), 'tactique', CAT)).toBeNull();
    expect(meteoDuRegard({ ...emptyScene('scene-test', 4, 4, CAT), weather: 'pluie', ambiance: 'interieur' }, 'tactique', CAT)).toBeNull();
  });

  it('la pluie tombe au-dessus des seules bandes à ciel ouvert, à la densité de la donnée', () => {
    const scene = sceneCouverte('pluie');
    const pluie = meteoDuRegard(scene, 'tactique', CAT)!.pluie!;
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
    expect([pluie.couleur, pluie.opacite]).toEqual([precip.color, precip.opacity]);
  });

  it('le nombre de particules est écrêté au plafond', () => {
    const scene = { ...emptyScene('scene-test', 80, 80, CAT), weather: 'tempete' as const };
    const total = meteoDuRegard(scene, 'tactique', CAT)!.pluie!.averses.reduce((n, a) => n + a.nombre, 0);
    expect(total).toBeLessThanOrEqual(MAX_PRECIP + 80);
    expect(total).toBeGreaterThan(MAX_PRECIP - 80);
  });

  it('au plateau, rien ne tombe ni ne se pose en nappe, mais l’orage s’entend', () => {
    expect(meteoDuRegard({ ...emptyScene('scene-test', 4, 4, CAT), weather: 'tempete' }, 'plateau', CAT)).toEqual({ pluie: null, nappes: [], son: sonDEffet('orage') });
  });

  it('la brume se pose en nappes en tactique, une par couche de la donnée, au-dessus du sol le plus bas', () => {
    const scene = { ...emptyScene('scene-test', 6, 6, CAT), weather: 'brouillard' as const };
    scene.layers[0].height = new Array(36).fill(3);
    const brume = ambiance.iso.weather.brouillard!.brume!;
    const { nappes, pluie } = meteoDuRegard(scene, 'tactique', CAT)!;
    expect(pluie).toBeNull();
    expect(nappes.map((n) => n.alpha)).toEqual(brume.layers.map((c) => c.alpha));
    nappes.forEach((n, i) => {
      const cotes = new Set(n.positions.filter((_, k) => k % 3 === 1));
      expect([...cotes]).toEqual([3 + brume.layers[i].hM]);
    });
    expect(meteoDuRegard(scene, 'immersion', CAT)!.nappes).toEqual([]);
  });
});

describe('meteoSurLesBandes, sans scène (#4081)', () => {
  it('la pluie tombe sur la bande donnée, du plafond au-dessus du sol le plus haut jusqu’au plus bas', () => {
    const precip = ambiance.iso.weather.pluie!.precip!;
    const pluie = meteoSurLesBandes(ambiance.iso.weather.pluie!, [{ y: 1, x0: 0, x1: 4 }], 2, { groundM: -1, topGroundM: 3 }, 'tactique').pluie!;
    expect(pluie.averses).toEqual([{ centre: [4, 3 + precip.ceilingM, 2], demiEtendue: [5, 0, 1], nombre: Math.round(precip.density * 5 * 4) }]);
    expect(pluie.dureeS).toBeCloseTo((4 + precip.ceilingM) / precip.fallMs, 9);
  });

  it('la météo d’une scène est celle de ses bandes, de ses cases et de son sol', () => {
    const scene = { ...sceneCouverte('brouillard') };
    expect(meteoDuRegard(scene, 'tactique', CAT)).toEqual(
      meteoSurLesBandes(ambiance.iso.weather.brouillard!, openSkyRuns(scene, CAT), sceneMetresPerTile(scene), sceneGroundSpan(scene), 'tactique'),
    );
  });
});
