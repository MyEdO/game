/** Le rendez-vous de Petipois sur l'Escarpe, raconté par ses trois chemins jusqu'à ses fins. MyEdO/game#7967 */
import { describe, expect, it } from 'vitest';
import { bourseOf } from '../../../src/engine/bourse';
import { poserLesDes } from '../../../src/engine/desDesTests.testkit';
import { toBrass } from '../../../src/engine/money';
import { partie } from '../skeggi';
import { avec, conteur } from './conteur.testkit';

const ESCARPE = 'skeggi-scarp', COURONNE = 240;

type Conte = ReturnType<typeof conteur> & { gagne: () => number; buts: () => string[]; surPlace: () => string[]; hauteur: () => number };

const raconter = (jouer: (c: Conte) => void) => avec(partie.prets[0].id, (j, s) => {
  const c = conteur(j, s, 'envie_riche');
  const bourse = () => s().party.reduce((n, h) => n + toBrass(bourseOf(h)), 0), avant = bourse();
  jouer({
    ...c,
    gagne: () => bourse() - avant,
    buts: () => s().objectives.map((o) => o.id),
    surPlace: () => ['petipois', 'elfe', 'pegase'].filter((id) => s().scene!.entities.some((e) => e.id === id)),
    hauteur: () => s().partyPos!.y,
  });
});

describe('le rendez-vous de l’Escarpe', () => {
  it('le crieur de la Playa y envoie, et le but tombe une fois l’affaire faite', () => raconter(({ parler, repondre, clore, buts }) => {
    parler('skeggi-playa', 'crieur', 'r1', 'r-travail', 'r1');
    expect(buts()).toContain('le-halfling');
    parler(ESCARPE, 'petipois', 'r1', 'm3', 'r2');
    repondre('r1');
    clore();
    expect(buts()).not.toContain('le-halfling');
  }));

  it('le feu fait descendre l’Elfe sans jet ni argent, pour une couronne', () => raconter(({ parler, clore, gagne, surPlace }) => {
    parler(ESCARPE, 'petipois', 'r1', 'm3', 'r2', 'r1');
    clore();
    expect([gagne(), surPlace()]).toEqual([COURONNE, ['petipois']]);
  }));

  it('porté là-haut, il paie deux couronnes, une de plus pour le silence, et le groupe redescend', () => raconter(({ parler, repondre, clore, gagne, surPlace, hauteur }) => {
    poserLesDes({ escalade: 1 });
    parler(ESCARPE, 'petipois', 'r1', 'm1');
    expect(hauteur()).toBeLessThan(8);
    for (const r of ['r1', 'r1', 'r1']) repondre(r);
    clore();
    expect([gagne(), surPlace(), hauteur() > 8]).toEqual([3 * COURONNE, ['petipois'], true]);
  }));

  it('une chute n’empêche pas de recommencer autrement', () => raconter(({ parler, clore, gagne }) => {
    poserLesDes({ escalade: 99 });
    parler(ESCARPE, 'petipois', 'r1', 'm1', 'm3', 'r2', 'r1');
    clore();
    expect(gagne()).toBe(COURONNE);
  }));

  it('le secret vendu à Skjald, Petipois ne parle plus que pour le reprocher', () => raconter(({ parler, clore, gagne, repondre }) => {
    parler(ESCARPE, 'petipois', 'r1', 'm3', 'r1', 'r2', 'r1');
    clore();
    expect(gagne()).toBe(5 * COURONNE);
    parler('skeggi-district-raudur', 'skjald', 'r-moot');
    repondre('r9');
    expect(gagne()).toBe(5 * COURONNE + 60);
    parler(ESCARPE, 'petipois', 'r9');
    clore();
  }));
});
