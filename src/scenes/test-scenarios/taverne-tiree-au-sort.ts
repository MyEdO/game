import { groupeDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import { carteEcrite } from '../../noyau/worldMap';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

const SCENE = 'test-taverne-tiree-au-sort';
const BOURG = 'test-taverne-tiree-au-sort-bourg';
const TIREE = 'taverne-tiree';

/** Les dés posés, par étape du générateur. TAV 04, 08, 10, 11, 18 à 21, 23, 24 */
const DES = {
  situation: 1, // En ville
  rang: 15, // Argent
  particularite: 4, // Autel (+5)
  personnel: 5, // Personnel suffisant
  nourriture: 4, // Plat simple, et un second plat
  'second-plat': 6, // Repas de mauvaise qualité
  couchage: 4, // Chambre commune, chambres
  capacite: 5, // 10 tables
  jeux: 7, // Les dominos
  'premiers-clients': 11, // Convoyeurs de bêtes (+5)
  'seconds-clients': 4, // Client exotique (+5)
  'seconds-exotiques': 6, // Guérisseur (+5)
};

/**
 * « Taverne tirée au sort » (MyEdO/game#7489) : la parole de l'aubergiste joue l'Effet `engendrer`, qui ajoute au lieu un
 * établissement et ses offres. Ses dés posés rendent sûrs un plat douteux, un lit, une table de dominos, des clients
 * bavards et un guérisseur qui se loue ; l'enseigne, l'ambiance, les boissons et le spectacle se tirent.
 */
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: SCENE,
  label: 'Une taverne en ville',
  desc: 'Arène de test.',
  size: [10, 7],
  terrain: 'planches',
  heroStart: [3, 3],
  startMessage: { texte: 'Il fait chaud et on parle fort. Demandez à l’aubergiste ce que sert la maison, puis ouvrez le lieu : ' +
    'buvez, mangez, jouez, écoutez les clients et prenez un lit pour la nuit. Le guérisseur cherche du travail : ' +
    'engagez-le à ses gages, puis attendez d’autres clients.' },
  entities: [
    { id: 'aubergiste', kind: 'personnage', creature: { id: 'aubergiste' }, pos: { x: 4, y: 3 }, facing: 'O', dialogueId: { id: 'dlg-aubergiste' } },
    { id: 'serviteur', kind: 'personnage', creature: { id: 'serviteur-de-taverne' }, pos: { x: 6, y: 5 }, facing: 'O' },
    { id: 'videur', kind: 'personnage', creature: { id: 'videur' }, pos: { x: 2, y: 1 }, facing: 'S' },
  ],
  dialogues: [{
    id: 'dlg-aubergiste',
    start: { id: 'accueil' },
    nodes: [{
      id: 'accueil',
      desc: '« Entrez, entrez ! Fermez la porte, il y a du courant d’air. »',
      choix: [
        { id: 'demander', label: 'Que sert la maison ?', when: { kind: 'flag', expr: `!${TIREE}` }, flow: flowFromEffects([
          { type: 'setFlag', flag: TIREE },
          { type: 'engendrer', generateur: { id: 'taverne-du-vieux-monde' }, des: DES },
          { type: 'journal', desc: 'L’aubergiste vous montre la carte, la salle et l’escalier des chambres.' },
        ]) },
        { id: 'partir', label: 'Je regarde.' },
      ],
    }],
  }],
}, cat);

export const scenario: TestScenario = {
  id: 'taverne-tiree-au-sort',
  order: 67,
  category: 'marche',
  icon: 'scenario/marche',
  title: 'Taverne tirée au sort',
  tests: 'Demander à l’aubergiste ce que sert la maison tire la taverne : enseigne, carte, lits, jeu et clients. Le lieu ouvert, ' +
    'on y boit, mange, joue aux dominos, fait parler les convoyeurs de bêtes et passe la nuit. Le guérisseur s’engage aux gages ' +
    'que montre son offre : il entre au groupe et n’est plus à la taverne. Attendre quatre heures fait venir d’autres clients.',
  partyNote: 'Soldat · Chasseur',
  rules: { 'jeux-de-taverne': true },
  money: { gold: 4, silver: 0, brass: 0 },
  construire: (idNeuf, cat) => ({
    party: groupeDeScenario(idNeuf, ['soldat', 'chasseur'], cat),
    scene: construireScene(cat),
    extraScenes: [buildScene({ id: BOURG, label: 'Bourg voisin', desc: 'Arène de test.', size: [6, 6], heroStart: [3, 3] }, cat)],
    worldMap: carteEcrite({
      id: 'test-taverne-tiree-au-sort-carte',
      label: 'Carte de la taverne',
      places: [
        { id: 'quartier-de-la-taverne', label: 'Quartier du marché', pos: { x: 30, y: 50 }, scene: { id: SCENE } },
        // Le marché dont parlent les clients. MSRC 40 l.174
        { id: 'bourg-voisin', label: 'Bourg voisin', pos: { x: 70, y: 50 }, scene: { id: BOURG }, taille: 2, richesse: 3, market: { produits: ['commerce-terre'] } },
      ],
      routes: [],
    }),
  }),
};
