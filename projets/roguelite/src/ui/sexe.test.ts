import { rendre } from '../../../../hotes/ancien/renduDAventure';
import { deTroisQuarts } from '../../../../hotes/pions/posture';
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../../../../src/noyau';
import { progression } from '../noyau';
import * as J from '../jeu';
import { busteDuHeros, carteDeHeros } from './pieces';
import { duProfil } from '../jeu/groupe.testkit';

/** La première partie dont la création tire une héroïne au Soldat de la compagnie de départ. */
function soldate(): { e: J.PartieDuRoguelite; h: J.Heros } {
  for (let graine = 1; ; graine++) {
    const e = J.nouvellePartie(graine);
    const h = e.roster.find((x) => duProfil(e, 'soldat')(x) && x.c.appearance?.sex === 'F');
    if (h) return { e, h };
  }
}

describe('le libellé de carrière et le portrait suivent le sexe du héros', () => {
  it('une héroïne Soldat se lit au féminin de sa carrière sur sa carte', () => {
    const { e, h } = soldate();
    const feminin = entreeDe('careers', h.c.career, e.etat.catalogue)!.labelF!;
    expect(feminin).toMatch(/^Soldate/);
    expect(rendre(carteDeHeros(h, e.etat.catalogue, false))).toContain(`${feminin}</div>`);
  });

  it('son niveau suivant se lit « Soldate » à sa progression', () => {
    const { e, h } = soldate();
    expect(progression(h.c, e.etat.catalogue).suivant?.titre).toBe('Soldate');
  });

  it('une naine n’a pas de barbe ; un nain la garde', () => {
    const { e, h } = soldate();
    const naine = { ...h, c: { ...h.c, species: 'nains' } };
    const nain = { ...naine, c: { ...naine.c, appearance: { ...naine.c.appearance!, sex: 'M' as const } } };
    const barbes = collectionDuCatalogue('gardeRobe', e.etat.catalogue).flatMap((c) => (c.kind === 'coiffure' && c.auVisage && c.svg ? [/<path[^>]*>/.exec(deTroisQuarts(c.svg))![0]] : []));
    const portees = (qui: J.Heros) => barbes.filter((b) => rendre(busteDuHeros(qui)).includes(b));
    expect(portees(naine)).toEqual([]);
    expect(portees(nain)).toHaveLength(1);
  });
});
