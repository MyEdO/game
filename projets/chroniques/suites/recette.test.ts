/** La recette du projet chroniques (MyEdO/game#5585) : les deux premiers tours de campagne à la graine 1 donnent des
 *  marches, des rencontres de lieu et de route, et des prises ; la partie sauvée puis rechargée par son point d'entrée rejoue le tour
 *  suivant à l'identique de la partie qui ne l'a pas été. */
import { afterAll, describe, expect, it } from 'vitest';
import { exporterLaSauvegarde, lireSave } from '../../../src/noyau';
import type { RencontreJouee } from '../../../src/hote/tour';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { jouerLeTour, ouvrir, recharger, sauver } from '../partie';

const DATE = '2026-01-01T00:00:00.000Z';

/** Les compagnies de l'IA de `o` et leur position. */
const positions = (o: PartieAuGroupe) =>
  structuredClone(o.partie.etat().compagnies.filter((c) => c.pilotage).map(({ id, position }) => ({ id, position })));
/** Ce que le monde de `o` garde d'un tour : compagnies, tenants, tour, date et prochain id. */
const etatDuMonde = (o: PartieAuGroupe) => {
  const { compagnies, tenants, tourDeCampagne, gameTime, prochainId } = o.partie.etat();
  return structuredClone({ compagnies, tenants, tourDeCampagne, gameTime, prochainId });
};
/** La rencontre jouée sans les pas de son combat : ce qui se compare d'un rejeu à l'autre. */
const sansPas = ({ combat: { pas: _, ...combat }, ...r }: RencontreJouee) => ({ ...r, combat });

const o = ouvrir(1);
afterAll(() => o.partie.fermer());

describe('recette du projet chroniques (MyEdO/game#5585)', () => {
  it('deux tours à la graine 1 : des marches, des rencontres de lieu et de route jouées pas à pas, des prises', () => {
    const depart = positions(o);
    const jouees = [...jouerLeTour(o).rencontres, ...jouerLeTour(o).rencontres];
    expect(o.partie.etat().tourDeCampagne?.numero, 'deux tours clos').toBe(3);
    const marchees = positions(o).filter((c, i) => JSON.stringify(c.position) !== JSON.stringify(depart[i].position));
    expect(marchees.length, 'des compagnies ont marché').toBeGreaterThan(0);
    expect(jouees.filter((r) => 'lieu' in r).length, 'une rencontre de lieu').toBeGreaterThan(0);
    expect(jouees.filter((r) => 'route' in r).length, 'une rencontre de route').toBeGreaterThan(0);
    expect(jouees.every((r) => r.combat.pas.length > 0), 'chaque combat se rejoue pas à pas').toBe(true);
    expect(Object.keys(o.partie.etat().tenants).length, 'des lieux pris').toBeGreaterThan(0);
  }, 120_000);

  it('sauvée puis rechargée, la partie rejoue le tour suivant à l’identique de la partie qui ne l’a pas été', () => {
    const lue = lireSave(exporterLaSauvegarde(sauver(o, DATE)), null);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rechargee = recharger(lue);
    try {
      expect(etatDuMonde(rechargee), 'le monde rechargé').toEqual(etatDuMonde(o));
      const rejouees = jouerLeTour(rechargee).rencontres.map(sansPas);
      expect(rejouees, 'les mêmes rencontres').toEqual(jouerLeTour(o).rencontres.map(sansPas));
      expect(etatDuMonde(rechargee), 'le même monde').toEqual(etatDuMonde(o));
    } finally {
      rechargee.partie.fermer();
    }
  }, 120_000);
});
