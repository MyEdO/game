import { flowFromEffects } from '../../noyau/monde/flow';
import type { SceneEntity } from '../../noyau/monde/scene';
import { renforcerCompetence, type TestScenario } from './_shared';
import { scenario as voyageMaritime } from './14-voyage-maritime';

const CLOCHE: SceneEntity = {
  id: 'cloche', kind: 'prop', decor: { id: 'caisse' }, pos: { x: 4, y: 4 }, label: 'Cloche de plongée sous sa bâche',
  usable: { actions: [{ id: 'embarquer', label: 'Faire embarquer', consume: true, flow: flowFromEffects([
    { type: 'givePossession', nature: 'vehicule', possession: { id: 'cloche-de-plongee', type: 'vehicle' } },
    { type: 'journal', desc: 'Les dockers arriment la cloche sur le pont de la cogue.' },
  ]) }] },
};

// MDG 21 l.31-39
export const scenario: TestScenario = {
  id: 'cloche-de-plongee',
  order: 35,
  category: 'naval',
  icon: 'scenario/naval',
  title: 'La cloche de plongée',
  tests:
    'Embarquer une cloche de plongée, appareiller, puis la mettre à l’eau en pleine mer : choisir qui y descend, la descendre au bout de son câble, '
    + 'jeter chaque heure le Test de son métier, et la hisser avant que ses pièces ne lâchent.',
  partyNote: 'L’équipage du voyage maritime ; la timonière connaît le métier d’ingénieur',
  money: voyageMaritime.money,
  construire: (idNeuf, cat) => {
    const { party, scene, ...traversee } = voyageMaritime.construire(idNeuf, cat);
    renforcerCompetence(party[1], 'metier', 40, 'ingenieur', cat);
    return {
      ...traversee, party,
      scene: { ...scene, entities: [...scene.entities, CLOCHE], startMessage: { texte: 'Une cloche de plongée attend sur le quai, à côté de la cogue. Embarque-la, ouvre la carte du monde et appareille : en mer, le bord te laisse la mettre à l’eau.' } },
    };
  },
};
