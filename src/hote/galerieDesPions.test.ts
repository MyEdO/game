// MyEdO/game#6485
import { describe, expect, it } from 'vitest';
import { raceAppearance } from '../data';
import { sectionsDeLaGalerie } from './galerieDesPions';

const races = sectionsDeLaGalerie().find((s) => s.id === 'races')!;
const enSoldat = races.groupes.find((g) => g.titre === 'En soldat');

describe('la galerie des pions, en soldat', () => {
  it('montre chaque race de rendu en soldat, après les races sans carrière', () => {
    expect(races.groupes.map((g) => g.titre)).toEqual(['Sans carrière', 'En soldat']);
    expect(enSoldat!.pions.map((p) => [p.id, p.libelle])).toEqual(raceAppearance.map((r) => [`${r.id}-soldat`, `${r.label} (soldat)`]));
  });

  it('habille le skaven de l’uniforme de soldat, une arme rangée au dos et une à la ceinture', () => {
    const portees = enSoldat!.pions.find((p) => p.id === 'skaven-soldat')!.apparence!.portee!.portees;
    expect(portees.some((p) => p.par?.type === 'tenue' && p.par.id === 'uniforme-de-soldat')).toBe(true);
    const rangees = portees.filter((p) => p.cle.champ === 'apparence' && p.point !== 'main' && p.point !== 'secondaire').map((p) => p.point);
    expect(rangees).toHaveLength(2);
    expect(rangees.filter((point) => point === 'dos')).toHaveLength(1);
    expect(rangees.filter((point) => point?.startsWith('ceinture_'))).toHaveLength(1);
  });
});
