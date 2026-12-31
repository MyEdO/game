/**
 * CE QUI SE BÂTIT AU LIEU PARAÎT DANS SA SCÈNE (MyEdO/game#7026) : un décor `batiAvec` un établissement entre dans la scène
 * jouée quand il se bâtit, en sort quand il est détruit, et se retrouve tel à chaque entrée ; le groupe qu'il couvre s'écarte.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { Banc } from './banc.testkit';
import { COMPTOIR, SALLE, SIEGE, colonieDeBanc } from './colonie-lustrienne.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { batir, detruireLesEtablissements } from './developpement';
import { arena } from './mapSpec';
import { registerScene, resetSceneRegistry, sceneOuLOnEntre } from './monde/registreDesScenes';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import type { SceneEntity } from './monde/scene';
import { isWalkable } from './monde/scene';
import type { PlaceService } from './worldMap';

const SOLIDE = { id: 'tonneau' };
const decor = (id: string, x: number, avec?: string): SceneEntity =>
  ({ id, kind: 'prop', pos: { x, y: 5 }, decor: SOLIDE, ...(avec && { batiAvec: { id: etablissementDeTest(avec) } }) });

afterEach(resetSceneRegistry);

/** Le comptoir où le groupe se tient en `x`, sa scène aux décors de la salle, d'une seconde salle et du siège. */
function auComptoir(x = 2): Banc {
  const banc = colonieDeBanc();
  registerScene({ ...arena({ id: COMPTOIR, label: COMPTOIR }), entities: [decor('toujours', 4), decor('de-la-salle', 6, SALLE), decor('de-la-seconde', 7, `${SALLE}-2`), decor('du-siege', 8, SIEGE)] });
  banc.setState({ scene: sceneOuLOnEntre(banc.getState(), COMPTOIR)!, partyPos: { x, y: 5, z: 0 } });
  return banc;
}
const enScene = (banc: Banc) => banc.getState().scene!.entities.map((e) => e.id);
const bati = (banc: Banc, sorte: string) => batir(banc.getState, banc.setState, sorte as PlaceService['kind']['id'], 1, undefined, {});
const detruit = (banc: Banc, ...ids: string[]) => detruireLesEtablissements(banc.getState, banc.setState, COMPTOIR, ids);

describe('les établissements bâtis paraissent dans la scène de leur lieu', () => {
  it('rien n’est bâti : la scène n’a que ses décors de toujours', () => {
    expect(enScene(auComptoir())).toEqual(['toujours']);
  });

  it('bâti, l’établissement paraît aussitôt ; le second de sa sorte montre ses propres décors', () => {
    const banc = auComptoir();
    bati(banc, SALLE);
    expect(enScene(banc)).toEqual(['toujours', 'de-la-salle']);
    bati(banc, SALLE);
    bati(banc, SIEGE);
    expect(enScene(banc)).toEqual(['toujours', 'de-la-salle', 'de-la-seconde', 'du-siege']);
  });

  it('détruit, il disparaît ; les autres restent', () => {
    const banc = auComptoir();
    [SALLE, SIEGE].forEach((s) => bati(banc, s));
    detruit(banc, SALLE);
    expect(enScene(banc)).toEqual(['toujours', 'du-siege']);
  });

  it('la scène où l’on revient montre ce qui tient debout, bâti ou détruit en l’absence du groupe', () => {
    const banc = auComptoir();
    bati(banc, SALLE);
    banc.setState({ scene: null });
    bati(banc, SIEGE);
    detruit(banc, SALLE);
    expect(sceneOuLOnEntre(banc.getState(), COMPTOIR)!.entities.map((e) => e.id)).toEqual(['toujours', 'du-siege']);
  });

  it('le groupe que ses murs couvrent s’en écarte sur une case libre', () => {
    const banc = auComptoir(6);
    bati(banc, SALLE);
    const { scene, partyPos } = banc.getState();
    expect([partyPos.x === 6 && partyPos.y === 5, isWalkable(scene!, partyPos.x, partyPos.y, partyPos.z, undefined, catalogueDu(banc.getState()))]).toEqual([false, true]);
  });
});
