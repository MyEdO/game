import { beforeAll, describe, expect, it } from 'vitest';
import { gardeRobe, porteeDuCombattant } from '../../../../src/noyau';
import { poserLesReglesDuRoguelite } from '../noyau';
import { nouvellePartie, recrue } from './etat';
import { PROFILS } from './valeurs';

beforeAll(() => poserLesReglesDuRoguelite());

describe('garde-robe des profils de recrutement', () => {
  it('projette une tenue pour chaque carrière proposée, dans chaque culte proposé', () => {
    const etat = nouvellePartie(5408);
    for (const profil of PROFILS) {
      for (const dieu of profil.dieux ?? [undefined]) {
        const c = recrue(etat, dieu ? { ...profil, dieux: [dieu] } : profil).c;
        const tenue = porteeDuCombattant(c)?.portees.find((p) => p.par?.type === 'tenue')?.par;
        const contexte = dieu ? profil.id + ' · ' + dieu : profil.id;
        expect(tenue, contexte).toBeDefined();
        if (dieu) {
          const declaration = gardeRobe.find((e) => e.kind === 'tenue' && e.id === tenue?.id);
          expect(declaration, contexte).toMatchObject({ dieux: expect.arrayContaining([dieu]) });
        }
      }
    }
  });

  it('projette la même tenue pour une fiche passée à la carrière jumelle 5e', () => {
    const etat = nouvellePartie(5408);
    const c = recrue(etat, PROFILS.find((p) => p.id === 'soldat')!).c;
    const tenueDe = (career: string) => porteeDuCombattant({ ...c, career })?.portees.find((p) => p.par?.type === 'tenue')?.par?.id;
    const tenue = tenueDe('soldat');
    expect(tenue).toBeDefined();
    expect(tenueDe('soldat-5e')).toBe(tenue);
  });
});
