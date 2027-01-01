/** Une partie au bourg, pour les suites qui en montent les écrans. MyEdO/game#5205 */
import { withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { avecLaPosition } from './compagnies';
import { creerPartie, etatInitialDuJeu, type EtatDeJeu } from './index';
import { sceneDuColporteur } from './marchand.testkit';

const LIEU = lieuDeTest('bourg');

/** La partie au bourg, sous le `catalogue` : un héros riche (une besace, une dague, une cape) près du colporteur (`sceneDuColporteur`),
 *  l'auberge du lieu, l'écran du lieu ouvert ; `etat` complète l'état de départ, `conditions` les États du héros. */
export function partieAuBourg(catalogue: Parameters<typeof creerPartie>[1]['catalogue'], etat: Partial<EtatDeJeu> = {}, conditions: Combatant['conditions'] = []) {
  const items = [objetDeTest('besace'), objetDeTest('dague'), objetDeTest('cape')];
  const hero = withBourseMoney(combattantDeTest({ id: 'porteur', label: 'Porteur', camp: 'groupe', items, conditions }), { gold: 10, silver: 0, brass: 0 }, idsDeTest);
  const scene = sceneDuColporteur();
  return creerPartie({
    ...etatInitialDuJeu(), screen: 'campaign', party: [{ ...hero, pos: { x: 1, y: 1 } }], partyPos: { x: 1, y: 1 }, ...avecLaPosition(etatInitialDuJeu(), { lieu: LIEU }), scene, lieuOuvert: true,
    worldMap: { id: 'carte', label: 'Carte', routes: [], places: [{ id: LIEU, label: 'Bourg', pos: { x: 0, y: 0 }, taille: 4, scene: { id: scene.id }, services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, label: 'Auberge' }] }] },
    ...etat,
  }, { graine: 7, catalogue, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} });
}
