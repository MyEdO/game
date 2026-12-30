/** La mine se joue en Lustrie avec la donnée et les règles communes. Salzenmund 65 l.35-151 ; MyEdO/game#7472 */
import { expect, it } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { CO, mineDuMonde } from '../../../src/noyau/mine.testkit';
import { parseProject } from '../../../src/noyau/documentDeProjet';
import { COLONIE } from '../cote';
import projet from '../cote-de-lustrie-projet.json';

it('un colon trouve un filon au comptoir, y met deux mineurs, touche leur minerai et paie leurs salaires', () => {
  const catalogue = composerLeJeu({ regles: {} });
  const mine = mineDuMonde(parseProject(structuredClone(projet), catalogue).worldMap, catalogue, COLONIE);
  mine.prospecter();
  expect(mine.service()?.niveau).toBe(4);
  mine.prendre('embaucher-un-mineur', 'embaucher-un-mineur');
  const avant = mine.bourse();
  mine.semaines(1);
  mine.interlude({ de: 12 });
  expect(mine.bourse() - avant).toBe((12 - 2) * CO - 2 * 1.5 * CO);
});
