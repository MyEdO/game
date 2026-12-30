/** Les propulsions d'un navire et les voies d'un véhicule, tenues au parse de `vehicles.json`. MDG 55 l.26, MDG 56 l.115 ; MSRC 32 l.21-27 */
import { describe, expect, it } from 'vitest';
import { schema } from './vehicles';
import vehiclesJson from '../../../vehicles.json';
import { vehicles } from '../../../index';
import { parserSousCatalogue } from '../../catalogue/references';
import { versDisque } from '../../grammaire/prose';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';

type Vehicule = (typeof vehicles)[number];

/** Le verdict du schéma sur le Langskip, à voiles et avirons, repris par `geste`. */
function juger(geste: (navire: Vehicule) => void) {
  const navire = structuredClone(versDisque(vehicles).find((v) => v.id === 'langskip')!);
  geste(navire);
  const r = parserSousCatalogue(schema, [navire], catalogueDuProcessus());
  return r.success ? [] : r.error.issues.map((i) => i.message);
}

describe('vehicles.json — les propulsions et les voies', () => {
  it('m0 TÉMOIN : le document réel parse, et le Langskip seul', () => {
    expect(parserSousCatalogue(schema, versDisque(vehiclesJson), catalogueDuProcessus()).success).toBe(true);
    expect(juger(() => {})).toEqual([]);
  });

  it('un navire sans propulsion est refusé, en nommant le véhicule', () => {
    expect(juger((v) => { delete v.propulsions; }).join(' ')).toContain('langskip : navire sans propulsion');
  });

  it('un navire aux avirons seuls parse', () => {
    expect(juger((v) => { v.propulsions = v.propulsions!.filter((p) => p.propulsion.id === 'avirons'); })).toEqual([]);
  });

  it('une propulsion ou une voie en double est refusée', () => {
    expect(juger((v) => { v.propulsions!.push(v.propulsions![0]); })).not.toEqual([]);
    expect(juger((v) => { v.voies.push(v.voies[0]); })).not.toEqual([]);
  });

  it('la voile exige sa Spécialisation, les avirons n’en ont aucune (LDB 09 l.569 ; MDG 60 l.8)', () => {
    expect(juger((v) => { delete v.propulsions!.find((p) => p.propulsion.id === 'voile')!.spec; })).not.toEqual([]);
    expect(juger((v) => { v.propulsions!.find((p) => p.propulsion.id === 'avirons')!.spec = 'cogue'; })).not.toEqual([]);
  });

  it('un véhicule sans voie est refusé', () => {
    expect(juger((v) => { v.voies = []; })).not.toEqual([]);
  });
});
