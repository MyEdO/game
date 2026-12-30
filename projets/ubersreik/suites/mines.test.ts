/** Les mines du duché se prospectent et s'ouvrent par la donnée commune, sous licence de la maison qui les tient.
 *  Salzenmund 65 l.25-41 ; MyEdO/game#7553 */
import { expect, it } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { mineDuMonde } from '../../../src/noyau/mine.testkit';
import { parseProject } from '../../../src/noyau/documentDeProjet';
import projet from '../ubersreik-projet.json';

it.each([
  ['mine-de-roche-noire', true],
  ['sudenhager', true],
  ['blitzhohe', true],
  ['hugeldal', false],
])('%s : un filon s’y ouvre, sa licence s’y achète : %s', (lieu, sousLicence) => {
  const catalogue = composerLeJeu({ regles: {} });
  const mine = mineDuMonde(parseProject(structuredClone(projet), catalogue).worldMap, catalogue, lieu);
  mine.prospecter();
  expect(mine.service()?.niveau).toBe(4);
  const refus = mine.refus('payer-la-licence');
  expect(refus === null).toBe(sousLicence);
});
