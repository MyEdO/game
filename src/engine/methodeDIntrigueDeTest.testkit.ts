/**
 * Une seconde méthode d'intrigue, de fixture : deux complexités, trois adhésions, deux tactiques, un acte par tactique et
 * un acte de plus, et sa propre suite de démasquage. Elle se joue par la seule donnée. MyEdO/game#7489
 */
import type { MethodeDIntrigue } from './intrigues';

export const RUMEUR: MethodeDIntrigue = {
  id: 'rumeur-de-fixture' as MethodeDIntrigue['id'],
  type: 'methodes-d-intrigue',
  label: 'Rumeur',
  source: { book: 'livre-de-base', page: 1 },
  complexites: [{ id: 'rue', label: 'La rue' }, { id: 'palais', label: 'Le palais' }],
  adhesions: [{ id: 'tiede', label: 'Tiède' }, { id: 'vive', label: 'Vive' }, { id: 'folle', label: 'Folle' }],
  tactiques: [
    { id: 'murmure', label: 'Murmure', tests: [{ skill: { id: 'discretion', spec: 'urbaine' } }], sansLevier: -2 },
    { id: 'fracas', label: 'Fracas', tests: [{ characteristic: 'force' }] },
  ],
  leviers: [
    { id: 'curieuse', label: 'Curieuse', min: 1, max: 60, tactique: { id: 'murmure' }, dr: 2 },
    { id: 'craintive', label: 'Craintive', min: 61, max: 100, tactique: { id: 'fracas' }, dr: 1 },
  ],
  rival: { test: { characteristic: 'intelligence' }, valeur: 35, effets: { complexite: { crans: 1 } } },
  actes: [
    {
      id: 'repandre', label: 'Répandre', contextes: ['jeu'], parTactique: true, difficulty: 'complexe', delai: 6, repond: true,
      issues: [
        { on: 'reussite', minSL: 0, tactiques: ['murmure'], label: 'On écoute', effets: { adhesion: { id: 'vive' }, conclut: true } },
        { on: 'reussite', minSL: 0, tactiques: ['fracas'], label: 'On s’attroupe', effets: { complexite: { crans: -1 } } },
        { on: 'echec', maxSL: 0, label: 'On rit' },
      ],
    },
    {
      id: 'ecouter', label: 'Écouter', contextes: ['jeu', 'interlude'], test: { characteristic: 'initiative' }, difficulty: 'accessible', parInterlude: 2,
      issues: [{ minSL: 1, label: 'On entend', effets: { revele: { precision: 'raison', contrecoup: 20 } } }, { maxSL: 0, label: 'Rien' }],
    },
  ],
  complications: [{ id: 'calme', label: 'Calme', min: 1, max: 50 }, { id: 'concurrent', label: 'Un concurrent', min: 51, max: 100, effets: { rival: { tests: 3 } } }],
  demasque: [{ op: 'money', montant: { brass: -12 } }],
};
