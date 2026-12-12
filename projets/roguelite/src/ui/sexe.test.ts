import { rendre } from '../../../../hotes/pions/renduDAventure';
import { beforeAll, describe, expect, it } from 'vitest';
import { dessinDeLaCoiffure } from '../../../../src/noyau';
import { poserLesReglesDuRoguelite, progression } from '../noyau';
import * as J from '../jeu';
import { busteDuHeros, carteDeHeros } from './pieces';

beforeAll(() => poserLesReglesDuRoguelite());

/** La première partie dont la création tire une héroïne au Soldat de la compagnie de départ. */
function soldate(): { h: J.Heros } {
  for (let graine = 1; ; graine++) {
    const e = J.nouvellePartie(graine);
    const h = e.roster.find((x) => x.c.career === 'soldat' && x.c.appearance?.sex === 'F');
    if (h) return { h };
  }
}

describe('le libellé de carrière et le portrait suivent le sexe du héros', () => {
  it('une héroïne Soldat se lit « Soldate » sur sa carte', () => {
    const { h } = soldate();
    expect(rendre(carteDeHeros(h, false))).toMatch(/<div class="c"[^>]*>(<svg.*?<\/svg>)?Soldate<\/div>/s);
  });

  it('son niveau suivant se lit « Soldate » à sa progression', () => {
    const { h } = soldate();
    expect(progression(h.c).suivant?.titre).toBe('Soldate');
  });

  it('une naine n’a pas de barbe ; un nain la garde', () => {
    const { h } = soldate();
    const naine = { ...h, c: { ...h.c, species: 'nains' } };
    const nain = { ...naine, c: { ...naine.c, appearance: { ...naine.c.appearance!, sex: 'M' as const } } };
    const barbe = /<path[^>]*>/.exec(dessinDeLaCoiffure({ id: 'barbe-longue' }).svg ?? '')![0];
    expect(rendre(busteDuHeros(naine))).not.toContain(barbe);
    expect(rendre(busteDuHeros(nain))).toContain(barbe);
  });
});
