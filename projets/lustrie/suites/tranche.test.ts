/** Le banc de la tranche (`mesure.ts`) : le relevé d'une graine sur la partie de Skeggi, et le jugement des lignes du critère
 *  sous des graines. */
import { describe, expect, it } from 'vitest';
import { BORNES, jugerLaTranche, mesurerLaTranche, type ReleveDeLaTranche } from '../mesure';

/** Un relevé fabriqué de `pnj` PNJ à Skeggi, les autres lectures dans leurs bornes. */
const releve = (pnj: number): ReleveDeLaTranche => ({
  graine: pnj, compagniesActives: [5], orTotal: [100, 150], pnjASkeggi: pnj, duree: 1, sauvegarde: 1, expeditionVersPahuax: 1, expeditionsParties: 3, expeditionsRentrees: 1, faitsSansCause: 0, griefsDeplaces: 0, reponsesLevees: 0,
});

describe('le banc de la tranche', () => {
  it('relève une graine jusqu’à sa première fin de mois : les compagnies pilotées, l’or de la partie au départ et à la fin du mois, les PNJ de la région skeggi, la durée et les octets écrits', () => {
    const r = mesurerLaTranche(1, 1);
    expect(r.graine).toBe(1);
    expect(r.compagniesActives).toHaveLength(1);
    expect(r.compagniesActives[0]).toBeGreaterThan(0);
    expect(r.orTotal).toHaveLength(2);
    expect(r.orTotal[0]).toBeGreaterThan(0);
    expect(r.pnjASkeggi).toBeGreaterThan(0);
    expect(r.duree).toBeGreaterThan(0);
    expect(r.sauvegarde).toBeGreaterThan(0);
  });

  it('juge chaque ligne : tenue à sa part des graines, hors borne en deçà, non lue sans lecture ; refuse un nombre de graines hors pas de cinq', () => {
    const pnj = BORNES.find((l) => l.libelle === 'PNJ à Skeggi')!;
    const aQuatreCinquiemes = [{ ...pnj, part: 4 / 5 }];
    expect(jugerLaTranche([10, 10, 10, 10, 99].map(releve), aQuatreCinquiemes)[0]).toMatchObject({ etat: 'tenue', tenues: 4 });
    expect(jugerLaTranche([10, 10, 10, 99, 99].map(releve), aQuatreCinquiemes)[0]).toMatchObject({ etat: 'hors-borne', tenues: 3 });
    const jugement = jugerLaTranche([10, 10, 10, 10, 10].map(releve), BORNES);
    expect(jugement.map((l) => l.etat)).toEqual(BORNES.map((l) => (l.lecture ? 'tenue' : 'non-lue')));
    expect(jugement.filter((l) => l.etat === 'non-lue').map((l) => l.libelle)).toEqual(['Contrat né d’un besoin']);
    expect(() => jugerLaTranche([10, 10, 10, 10].map(releve), BORNES)).toThrow('multiple de cinq');
  });
});
