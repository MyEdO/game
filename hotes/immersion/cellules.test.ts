import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { oeilAuDessusDe } from './carte.testkit';
import { COTE_M, regardDe, tracerLesCellules } from './cellules';

/** Deux cellules occupées, à l'origine et à dix cellules de là. */
function ville() {
  const cellules = tracerLesCellules(), [ici, loin] = [0, 10 * COTE_M].map((x) => {
    const c = cellules.de(x + 1, 1, 2);
    c.boite.setFromCenterAndSize(new Vector3(x + 1, 1, 1), new Vector3(2, 2, 2));
    cellules.occuper(c);
    return c;
  });
  return { cellules, ici, loin };
}

it('tient dans un carré ce qui y tient, et ce qui le passe dans un plus grand', () => {
  const { cellules, ici } = ville();
  expect([cellules.de(2, 3, COTE_M) === ici, cellules.de(2, 3, COTE_M + 1) === ici, cellules.de(2, 3, COTE_M + 1) === cellules.de(COTE_M + 2, 3, 2 * COTE_M)]).toEqual([true, false, true]);
});

it('marque ce qu’un regard a devant lui', () => {
  const { cellules, ici, loin } = ville(), devant = (x: number) => { cellules.trier(regardDe(oeilAuDessusDe(x, 0, 20))); return [ici.devant, loin.devant]; };
  expect([devant(0), devant(10 * COTE_M), devant(1000)]).toEqual([[true, false], [false, true], [false, false]]);
});

it('ne cache une cellule qu’à l’œil : le soleil la voit toujours', () => {
  const { cellules, ici } = ville(), oeil = oeilAuDessusDe(0, 0, 20);
  cellules.oeil.copy(regardDe(oeil));
  ici.cachee = true;
  cellules.perimer();
  const devant = (rayonM: number) => { cellules.trier(regardDe(oeilAuDessusDe(0, 0, rayonM))); return ici.devant; };
  expect([devant(20), devant(21)]).toEqual([false, true]);
});

it('cache aussi à son reflet ce que les murs cachent à l’œil', () => {
  const { cellules, ici } = ville(), dessous = regardDe(oeilAuDessusDe(0, 0, 21)).clone(), devant = () => { cellules.trier(dessous); return ici.devant; };
  ici.cachee = true;
  cellules.perimer();
  let auReflet: boolean | undefined;
  const avant = devant();
  cellules.refleter(() => { auReflet = devant(); });
  expect([avant, auReflet, devant()]).toEqual([true, false, true]);
});

it('oublie une cellule que plus rien n’occupe', () => {
  const { cellules, ici } = ville();
  cellules.quitter(ici);
  expect(cellules.toutes.size).toBe(1);
});
