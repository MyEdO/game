import { tousLesHerosDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import { emptyNarratif } from '../../noyau/monde/campaignNarratif';
import type { NarratifBlock } from '../../data/schemas/defs-scenes/narratif';
import { effetDArgentDuGroupe, flowFromEffects, testFlow } from '../../noyau/monde/flow';
import { type Condition } from '../../engine/flowCore';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * « Le Caveau piégé » — VITRINE du système Flow + Condition en DONNÉES pures (zéro code applicatif).
 * Démontre l'authoring complet d'un piège dans l'éditeur :
 *  - INTERACTIONS : actionner le levier pose un drapeau, ramasser la clé la donne au groupe ;
 *  - CONDITION composée (ET / OU / NON) : la herse du trésor s'ouvre si l'on a la CLÉ **ou** tiré le
 *    LEVIER, **et** seulement si l'ALARME n'a pas retenti ;
 *  - TEST à branches : une dalle piégée déclenche un Test d'Athlétisme (réussite = esquive ; échec =
 *    piques [dégâts + À Terre] ET déclenchement de l'alarme, qui referme la herse).
 * Tout est un document `Scene` : reproductible et éditable dans l'éditeur (triggers/interact/conditions).
 */
// Murs périmétriques + un renfoncement (le « trésor ») fermé par la herse à droite. Peints en TUILE
// 'mur' via la grille ASCII z0 : périmètre + cloison à x=10, trouée en (10,5) = la herse. Base 'pierre'.
const CAVEAU_Z0 = [
  '##############',
  '#.........#..#',
  '#.........#..#',
  '#.........#..#',
  '#.........#..#',
  '#............#', // y=5 : la trouée en (10,5) = la herse
  '#.........#..#',
  '#.........#..#',
  '#.........#..#',
  '##############',
].join('\n');

const ID_CLE_DU_CAVEAU = 'cle-en-fer-du-caveau';

function construireNarratif(): NarratifBlock {
  return {
    ...emptyNarratif(),
    objets: [{
      id: ID_CLE_DU_CAVEAU,
      type: 'trappings',
      label: 'Clé en fer',
      accord: 'feminin',
      categorie: 'trapping',
      subType: { id: 'outils-et-necessaires' },
      enc: 0,
      qualities: [],
      availability: null,
      price: null,
      // LDB 67 l.28 donne un Encombrement de 0 à la Clef.
      source: { book: 'livre-de-base', page: 303 },
      maison: 'Exemplaire propre à la herse du Caveau piégé, non proposé à l’achat.',
    }],
  };
}

function construireScene(cat: Catalogue): Scene {
  const HERSE_WHEN: Condition = {
    kind: 'all',
    of: [
      { kind: 'any', of: [{ kind: 'hasItem', objet: { id: ID_CLE_DU_CAVEAU } }, { kind: 'flag', expr: 'levier_tire' }] },
      { kind: 'not', of: { kind: 'flag', expr: 'alarme' } },
    ],
  };

  const scene = buildScene({
    id: 'test-piege-caveau',
    label: 'Le Caveau piégé',
    desc: 'Arène de test.',
    size: [14, 10],
    terrain: 'pierre',
    ambiance: 'interieur',
    heroStart: [2, 5],
    startMessage:
      { texte: 'Un caveau humide. Au fond, une herse close protège un coffre. Un levier rouillé, une dalle suspecte au sol… et quelque part, une clé.' },
    legend: { '#': 'mur' },
    levels: { z0: CAVEAU_Z0 },
    entities: [
      { id: 'levier', kind: 'prop', decor: { id: 'roue-dentee' }, pos: { x: 2, y: 2 }, label: 'Mécanisme rouillé',
        usable: { actions: [{ id: 'fouiller', unique: true, flow: flowFromEffects([
          { type: 'setFlag', flag: 'levier_tire' },
          { type: 'journal', desc: 'Le mécanisme cède dans un grincement — quelque chose s’ébranle derrière le mur.' },
        ]) }] } },
      { id: 'cle', kind: 'prop', decor: { id: 'cle' }, pos: { x: 2, y: 8 }, label: 'Clé en fer, posée là',
        usable: { actions: [{ id: 'fouiller', consume: true, flow: flowFromEffects([
          { type: 'giveTrapping', objet: { id: ID_CLE_DU_CAVEAU } },
          { type: 'journal', desc: 'Vous empochez la lourde clé en fer.' },
        ]) }] } },
      { id: 'herse-grille', kind: 'prop', decor: { id: 'grille' }, pos: { x: 10, y: 5 }, label: 'Herse du trésor' },
      { id: 'tresor', kind: 'prop', decor: { id: 'coffre' }, pos: { x: 12, y: 5 }, label: 'Coffre du trésor',
        usable: { actions: [{ id: 'fouiller', consume: true, flow: flowFromEffects([
          effetDArgentDuGroupe({ gold: 5 }),
          { type: 'giveTrapping', objet: { id: 'arme-simple' }, qualities: ['precise'], identified: false },
          { type: 'journal', desc: 'Le coffre regorge d’or et d’une lame finement ouvragée.' },
        ]) }] } },
    ],
    triggers: [
      // Dalle piégée (centre) : Test d'Athlétisme → esquive, sinon piques + À Terre + alarme.
      {
        id: 'dalle-piegee',
        rect: { x: 5, y: 4, w: 2, h: 3 },
        once: true,
        flow: testFlow(
          {
            skill: { id: 'athletisme' }, difficulty: 'intermediaire', label: 'Esquiver les piques de la dalle',
            stake: { authored: 'Se figer à temps sur la dalle : sinon les piques frappent le groupe, l’alarme retentit et la herse du trésor se verrouille.' },
          },
          flowFromEffects([{ type: 'journal', desc: 'Un déclic — vous vous figez juste à temps, les piques claquent dans le vide.' }]),
          flowFromEffects([
            { type: 'ops', on: 'groupe', ops: [{ op: 'wounds', amount: 5 }, { op: 'condition', id: { id: 'a-terre' } }] },
            { type: 'setFlag', flag: 'alarme' },
            { type: 'journal', desc: 'Les piques jaillissent ! Dans le fracas, une cloche d’alarme retentit — la herse se verrouille.' },
          ]),
        ),
      },
      // La herse du trésor : franchir (10,5) avec la bonne condition ouvre le passage et récompense.
      {
        id: 'herse',
        rect: { x: 10, y: 5, w: 1, h: 1 },
        when: HERSE_WHEN,
        flow: flowFromEffects([
          { type: 'setFlag', flag: 'herse_ouverte' },
          { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 30 }] },
          { type: 'journal', desc: 'La herse coulisse : le trésor est à vous.' },
        ]),
      },
    ],
  }, cat);
  return scene;
}

export const scenario: TestScenario = {
  id: 'piege-caveau',
  order: 10,
  category: 'scenarios',
  icon: 'scenario/piege',
  title: 'Le Caveau piégé',
  tests: 'Vitrine Flow+Condition : interactions (levier → drapeau, clé → inventaire), condition composée (clé OU levier) ET NON alarme pour la herse, dalle piégée = Test d’Athlétisme à branches (esquive / piques + À Terre + alarme).',
  partyNote: 'Pré-tirés',
  construire: (idNeuf, cat) => ({ party: tousLesHerosDeScenario(idNeuf, cat), scene: construireScene(cat), narratif: construireNarratif() }),
};
