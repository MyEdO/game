import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import { apresLesMontees, montees, niveauDuProfil, recrueDe } from './metierDesHommes';

const cat = catalogueDuProcessus();
type Profil = Parameters<typeof recrueDe>[0];
const RECRUE = 'jeune-recrue-soldats-mercenaires' as Profil, SOLDAT = 'soldat' as Profil, AGUERRI = 'soldat-mercenaire-aguerri' as Profil, SERGENT = 'sergent' as Profil;
const CHEF = 'chef-de-la-garde-du-village' as Profil, SERGENT_DU_GUET = 'sergent-du-guet' as Profil;
const NAIN = 'nain' as Profil, GUET = 'homme-du-guet' as Profil, VILLAGE = 'garde-du-village' as Profil, RECRUE_DU_GUET = 'jeune-recrue-de-la-garde-du-village' as Profil;
const troupe = (...t: [Profil, number][]): EffectifDuLieu => ({ garnison: t.map(([id, nombre]) => ({ id, count: nombre })) });

describe('le métier des hommes en nombre (MyEdO/game#7709)', () => {
  it('la recrue d’un profil est au premier niveau de sa carrière ; un nain n’en a pas, il reste ce qu’il est', () => {
    expect([SOLDAT, SERGENT, GUET, VILLAGE, NAIN].map((id) => recrueDe(id, cat))).toEqual([RECRUE, RECRUE, RECRUE_DU_GUET, RECRUE_DU_GUET, NAIN]);
  });

  const monter = (e: EffectifDuLieu, n: number, max?: number) => apresLesMontees(e, montees(e, () => n, cat, max));

  it('un homme monte d’un seul niveau, au profil que son poste compte déjà, sinon à celui de ses milieux et de son livre', () => {
    expect(monter(troupe([RECRUE, 5], [SOLDAT, 5]), 1)).toEqual(troupe([RECRUE, 4], [SOLDAT, 5], [SERGENT, 1]));
    expect(monter(troupe([RECRUE, 5]), 1)).toEqual(troupe([RECRUE, 4], [AGUERRI, 1]));
    expect(monter({ milice: [{ id: RECRUE_DU_GUET, count: 5 }, { id: VILLAGE, count: 1 }] }, 1)).toEqual({ milice: [{ id: RECRUE_DU_GUET, nombre: 4 }, { id: VILLAGE, nombre: 1 }, { id: CHEF, nombre: 1 }] });
    expect(monter({ milice: [{ id: RECRUE_DU_GUET, count: 5 }] }, 1)).toEqual({ milice: [{ id: RECRUE_DU_GUET, nombre: 4 }, { id: VILLAGE, nombre: 1 }] });
    expect(monter({ guet: [{ id: RECRUE_DU_GUET, count: 5 }, { id: GUET, count: 1 }] }, 1)).toEqual({ guet: [{ id: RECRUE_DU_GUET, nombre: 4 }, { id: GUET, nombre: 1 }, { id: SERGENT_DU_GUET, nombre: 1 }] });
  });

  it('un poste n’a qu’un gradé pour dix hommes, tous profils ensemble, et `max` borne les montées de tous', () => {
    expect(monter(troupe([SOLDAT, 60], [AGUERRI, 40]), 50)).toEqual(troupe([SOLDAT, 50], [AGUERRI, 40], [SERGENT, 10]));
    expect(monter(troupe([SOLDAT, 91], [SERGENT, 9]), 50)).toEqual(troupe([SOLDAT, 90], [SERGENT, 10]));
    expect(montees(troupe([SOLDAT, 85], [SERGENT, 15]), () => 50, cat)).toEqual([]);
    expect(montees(troupe([RECRUE, 50], [SOLDAT, 50]), () => 50, cat, 3)).toEqual([{ poste: 'garnison', id: RECRUE, vers: SOLDAT, nombre: 3 }]);
  });

  it('nul ne monte au-delà du gradé, sans carrière, ni sans profil au-dessus', () => {
    expect(montees(troupe([SERGENT, 5], [NAIN, 50], ['gobelin' as Profil, 50]), () => 5, cat)).toEqual([]);
    expect([RECRUE, SOLDAT, SERGENT, 'gobelin' as Profil].map((id) => niveauDuProfil(id, cat))).toEqual([1, 2, 3, undefined]);
  });
});
