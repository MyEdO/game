/**
 * LE CASIER D'UN HÉROS (`justice.ts`, MyEdO/game#7420) : le délit chargé garde le pire et le grand jour ; soldé, il compte une
 * condamnation s'il est coupable, et lève la mise hors la loi du lieu qui l'a jugé, jamais s'il est ignoré ; la Condition
 * `casier` lit une gravité au moins égale, le grand jour et une condamnation.
 */
import { describe, expect, it } from 'vitest';
import { avecLeDelit, casierPorte, horsLaLoiAu, sansLeDelit } from './justice';
import { lieuDeTest } from './lieuDeTest.testkit';

const [ICI, AILLEURS] = ['casier-ici', 'casier-ailleurs'].map(lieuDeTest);

describe('le casier', () => {
  it('garde le pire des délits chargés, et le grand jour de l’un d’eux', () => {
    expect(avecLeDelit(undefined, { gravite: 'modere' })).toEqual({ gravite: 'modere' });
    expect(avecLeDelit({ gravite: 'grave' }, { gravite: 'mineur', flagrant: true })).toEqual({ gravite: 'grave', flagrant: true });
    expect(avecLeDelit({ gravite: 'mineur', flagrant: true }, { gravite: 'odieux' })).toEqual({ gravite: 'odieux', flagrant: true });
  });

  it('ne retient la contrebande que si rien d’autre n’attend : un délit ordinaire l’efface, le solde aussi', () => {
    const passe = { gravite: 'modere', contrebande: true } as const;
    expect(avecLeDelit(undefined, passe)).toEqual(passe);
    expect(avecLeDelit(passe, { gravite: 'grave', contrebande: true })).toEqual({ gravite: 'grave', contrebande: true });
    expect(avecLeDelit({ gravite: 'odieux' }, passe), 'un meurtre attend').toEqual({ gravite: 'odieux' });
    expect(avecLeDelit(passe, { gravite: 'mineur' })).toEqual({ gravite: 'modere' });
    expect(sansLeDelit(passe, 'coupable')).toEqual({ condamnations: 1 });
    expect([casierPorte(passe, { contrebande: true }), casierPorte({ gravite: 'modere' }, { contrebande: true })]).toEqual([true, false]);
  });

  it('soldé coupable, compte une condamnation et reste hors la loi ; acquitté, ne l’est plus nulle part ; ignoré, il le reste', () => {
    const c = { gravite: 'grave', flagrant: true, condamnations: 1, horsLaLoi: [ICI, AILLEURS] } as const;
    expect(sansLeDelit(c, 'coupable')).toEqual({ condamnations: 2, horsLaLoi: [ICI, AILLEURS] });
    expect(sansLeDelit(c, 'acquitte')).toEqual({ condamnations: 1 });
    expect(sansLeDelit(c, 'ignore')).toEqual({ condamnations: 1, horsLaLoi: [ICI, AILLEURS] });
    expect(sansLeDelit({ gravite: 'mineur', horsLaLoi: [ICI] }, 'acquitte'), 'aucun champ vide').toEqual({});
  });

  it('mis hors la loi deux fois au même lieu, ne le porte qu’une fois', () => {
    const c = horsLaLoiAu({ condamnations: 1 }, ICI);
    expect(c).toEqual({ condamnations: 1, horsLaLoi: [ICI] });
    expect(horsLaLoiAu(c, ICI)).toBe(c);
  });

  it('porte une gravité au moins égale, le grand jour et une condamnation', () => {
    expect([casierPorte({ gravite: 'grave' }, { gravite: 'modere' }), casierPorte({ gravite: 'mineur' }, { gravite: 'modere' }), casierPorte(undefined, { gravite: 'mineur' })]).toEqual([true, false, false]);
    expect([casierPorte({ gravite: 'mineur' }, { flagrant: true }), casierPorte({ gravite: 'mineur', flagrant: true }, { flagrant: true })]).toEqual([false, true]);
    expect([casierPorte({}, { condamne: true }), casierPorte({ condamnations: 1 }, { condamne: true })]).toEqual([false, true]);
  });
});
