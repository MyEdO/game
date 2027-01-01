import { describe, expect, it } from 'vitest';
import { LIVRE_D_AMBIANCE } from './ambianceCatalogue.testkit';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { chuteDuCiel, fxDuLieu, MAX_PRECIP } from './meteo';

const CAT = catalogueDeTest(LIVRE_D_AMBIANCE);
const ambiance = CAT['ambiance.json'];

describe('porte de la météo : le registre décide', () => {
  it('la pluie du catalogue reçu', () => {
    const pluie = ambiance.iso.weather.pluie!;
    const avec = catalogueDeTest({ 'ambiance.json': { ...ambiance, iso: {
      ...ambiance.iso, weather: { ...ambiance.iso.weather, pluie: { ...pluie, precip: { ...pluie.precip!, couleur: '#ff0000' } } },
    } } });
    const sans = catalogueDeTest({ 'ambiance.json': { ...ambiance, iso: { ...ambiance.iso, weather: {} } } });
    expect(fxDuLieu({ temps: 'pluie' }, avec).temps?.precip?.couleur).toBe('#ff0000');
    expect(fxDuLieu({ temps: 'pluie' }, sans).temps).toBeNull();
    expect(fxDuLieu({ temps: 'pluie' }, avec).temps?.precip?.couleur).toBe('#ff0000');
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

describe('ce qui tombe (`chuteDuCiel`)', () => {
  const pluie = ambiance.iso.weather.pluie!;

  it('à la densité, à la chute, au vent et à la teinte de la donnée, sur la surface donnée', () => {
    const precip = pluie.precip!;
    const chute = chuteDuCiel({ temps: pluie, visibilite: null }, 100)!;
    expect(chute.nombre).toBe(Math.round(precip.density * 100));
    expect(chute.vitesseMs * -chute.sens.y).toBeCloseTo(precip.fallMs, 9);
    expect(chute.vitesseMs * chute.sens.x).toBeCloseTo(precip.windMs.x, 9);
    expect(Math.hypot(chute.sens.x, chute.sens.y, chute.sens.z)).toBeCloseTo(1, 9);
    expect([chute.plafondM, chute.couleur, chute.opacite]).toEqual([precip.ceilingM, precip.couleur, precip.opacity]);
  });

  it('le nombre de particules est écrêté au plafond', () => {
    expect(chuteDuCiel({ temps: pluie, visibilite: null }, 1e9)!.nombre).toBe(MAX_PRECIP);
  });

  it('rien ne tombe d’un ciel sans précipitations', () => {
    expect(chuteDuCiel(fxDuLieu({ visibilite: 'brouillard' }, CAT), 100)).toBeNull();
  });
});
