import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { areteDessinee } from '../noyau/monde/aretes';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const CAT = catalogueDuProcessus();
const structureAppearances = CAT['structureAppearance.json'];

describe('les apparences de croisée livrées', () => {
  it('chaque apparence avec window.frame donne sa couleur au vantail de l’arête', () => {
    const porteuses = structureAppearances.filter((apparence) => apparence.window?.frame !== undefined);
    expect(porteuses.length, 'le catalogue fournit au moins une couleur de cadre').toBeGreaterThan(0);
    const monde = emptyScene('cadres-des-croisees', 4, 4, CAT);
    expect(
      porteuses
        .filter((apparence) => {
          const arete = areteDessinee(monde, { x: 0, y: 0, side: 'N', appearance: apparence.id, window: true }, CAT);
          return arete.piece !== 'fenetre' || arete.palette.accent !== apparence.window!.frame;
        })
        .map((apparence) => apparence.id),
      'chaque cadre de croisée déclaré doit atteindre la couleur accent de l’arête',
    ).toEqual([]);
  });
});

