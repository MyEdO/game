/**
 * « L'Enclume du Destin » (MyEdO/game#7464) : un graveur frappe les trois runes de l'Enclume, face à un sorcier qui les contre
 * et à des ennemis à 20 m et 30 m. DPG 26 l.41-47 ; DPG 34 l.439-455
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import type { Combatant } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { buildScene } from '../../noyau/mapSpec';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { groupeDeScenario } from './_heros';
import { renforcerCompetence, type TestScenario } from './_shared';
import { poserLInventaire } from '../../engine/items/pose';

const construireLaForge = (cat: Catalogue): Scene => buildScene({
  id: 'test-enclume-du-destin',
  label: 'Cour de la forge',
  desc: 'Arène de test.',
  size: [28, 14],
  heroStart: [5, 6],
  startMessage: {
    texte: 'Le graveur se tient près de l’Enclume. À son tour, « Frapper une rune » lui offre les trois : le Foyer laisse les nains '
      + 'compter 01 à leurs Tests de Calme, le Serment et l’Acier renforce leurs armures, le Courroux et la Ruine frappe les ennemis '
      + 'à 25 m de l’Enclume. Le sorcier adverse peut contrer la rune, puis la dissiper. Le soldat, humain, ne gagne rien.',
  },
  entities: [{ id: 'enclume', kind: 'prop', decor: { id: 'enclume-du-destin' }, pos: { x: 6, y: 6 }, label: 'Enclume du Destin' }],
  encounters: [{
    id: 'enc-enclume',
    enemies: [
      { creature: { id: 'kanker-flett' }, pos: { x: 15, y: 8 } },
      { creature: { id: 'orc' }, pos: { x: 16, y: 6 } },
      { creature: { id: 'orc' }, pos: { x: 21, y: 6 } },
    ],
  }],
}, cat);

function construireLeGroupe(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const [graveur, allie, humain] = groupeDeScenario(idNeuf, ['tueur', 'tueur', 'soldat'], cat);
  graveur.id = 'graveur-de-test';
  graveur.label = 'Graveur de runes';
  graveur.talents.push({ id: 'magie-des-runes-maitresses', spec: 'rune-maitresse-de-gromril', times: 1 });
  renforcerCompetence(graveur, 'forgeage-de-runes', 45, undefined, cat);
  const donner = (h: Combatant, id: string, equipped = false): void => {
    poserLInventaire(h, [...(h.items ?? []), { ...garanti(itemFromTrappingById(id, idNeuf, undefined, undefined, cat), id, 'objet du scénario'), equipped }]);
  };
  donner(graveur, 'outils-professionnels-forgeron');
  donner(allie, 'plastron', true);
  return [graveur, allie, humain];
}

export const scenario: TestScenario = {
  id: 'enclume-du-destin',
  order: 67,
  category: 'magie',
  icon: 'action/incanter',
  title: 'L’Enclume du Destin',
  tests: 'Les trois runes du Destin frappées sur l’Enclume posée : leur Test, leur portée comptée depuis l’Enclume, leur Contre-sort et '
    + 'leur dissipation ; l’aura de l’Enclume sur les nains voisins ; son couvert lourd.',
  partyNote: 'Graveur de runes · Tueur nain · Soldat',
  construire: (idNeuf, cat) => ({ party: construireLeGroupe(idNeuf, cat), scene: construireLaForge(cat) }),
  autoCombat: 'enc-enclume',
};
