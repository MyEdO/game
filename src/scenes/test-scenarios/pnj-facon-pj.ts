import { ficheDeHerosDuPretire } from '../../data/schemas/catalogue/valeursNeuves';
import { groupeDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { FicheDeHerosEcrite } from '../../data/schemas/grammaire/ficheDeHeros';

/**
 * « PNJ façon PJ et mutations choisies » (#5704) : un sorcier posé par sa fiche de héros (`heros`), celle du prétiré
 * `PRETIRE`, sans être un héros ; un chien sans objet à qui l'auteur choisit des griffes (`mutations`). Leur fiche se
 * lit par la porte de l'entité (`ficheDEntite`).
 */
const PRETIRE = 'wanda-weltschmertz';

/** La fiche de héros du prétiré `id` de `cat` (`ficheDeHerosDuPretire`). */
function ficheDuPretire(id: string, cat: Catalogue): FicheDeHerosEcrite {
  const p = entreeDe('pregens', id, cat);
  if (!p) throw new Error(`pnj-facon-pj : prétiré « ${id} » absent (pregens.json)`);
  return ficheDeHerosDuPretire(p);
}

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-pnj-facon-pj',
  label: 'PNJ façon PJ et mutations choisies',
  desc: 'Arène de test.',
  size: [12, 7],
  heroStart: [2, 3],
  startMessage: { texte: 'Un sorcier et son chien mutant vous barrent la route.' },
  entities: [
    { id: 'sorciere-facon-pj', kind: 'personnage', heros: ficheDuPretire(PRETIRE, cat), pos: { x: 9, y: 3 }, facing: 'O' },
    { id: 'chien-mutant', kind: 'personnage', creature: { id: 'chien' }, mutations: ['griffes'], pos: { x: 8, y: 4 }, facing: 'O' },
  ],
  encounters: [{
    id: 'enc-pnj-facon-pj',
    members: [{ entityId: { id: 'sorciere-facon-pj' }, camp: 'ennemis' }, { entityId: { id: 'chien-mutant' }, camp: 'ennemis' }],
  }],
}, cat);

export const scenario: TestScenario = {
  id: 'pnj-facon-pj',
  order: 65,
  category: 'creatures',
  icon: 'scenario/bestiaire',
  title: 'PNJ façon PJ et mutations choisies',
  tests: 'Un PNJ posé par une fiche de héros joue sa fiche entière (Caractéristiques, Compétences, Talents, sorts imprimés, ' +
    'carrière) sans être un héros ; une créature sans objet porte les mutations que l’auteur lui choisit, et l’arme ' +
    'naturelle qu’elles accordent.',
  partyNote: 'Soldat · Chasseur',
  construire: (idNeuf, cat) => ({ party: groupeDeScenario(idNeuf, ['soldat', 'chasseur'], cat), scene: construireScene(cat) }),
  autoCombat: 'enc-pnj-facon-pj',
};
