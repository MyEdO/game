import { groupeVitrineDeScenario } from './_heros';
import type { TestScenario } from './_shared';
import { chasseAuNautilus } from './nautilus';

// DPG 30 l.107-167
export const scenario: TestScenario = {
  id: 'nautilus-ennemi',
  order: 34,
  category: 'naval',
  icon: 'scenario/naval',
  title: 'Traqué par un Nautilus',
  tests: 'Le Nautilus ennemi plonge, torpille la cogue du groupe depuis le fond, recharge ses tubes et refait surface avant de manquer d’air.',
  partyNote: 'Groupe d’arène à bord de la cogue ; l’équipage sert ses canons',
  construire: (idNeuf, cat) => ({
    party: groupeVitrineDeScenario(idNeuf, cat),
    scene: chasseAuNautilus('test-nautilus-ennemi', 'Traqué par un Nautilus', 'Une cogue chassée par un Nautilus en eau profonde (échelle MER 10 m/case).',
      'Un Nautilus fait surface à 150 mètres. Tire avant qu’il ne plonge : sous l’eau, tes canons ne l’atteignent plus et ses torpilles, si.', 'ennemis')(cat),
  }),
  autoCombat: 'chasse',
};
