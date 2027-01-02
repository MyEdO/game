import { tousLesHerosDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import { effetDArgentDuGroupe, flowFromEffects } from '../../noyau/monde/flow';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * « Revisite » (#707) — DÉMO de la persistance d'état au revisit (couche `sceneInstances`, moteur
 * livré au lot 1) : deux petites scènes reliées par des transitions (`extraScenes` + `Effect
 * transition`). La Réserve porte un coffre `interact.consume` et une porte ; le Couloir n'est qu'un
 * sas de transition. Prose de FIXTURE (test-scenario dev, pas du contenu de campagne livré).
 *
 * Recette : fouiller le coffre (disparaît) + ouvrir la porte en Réserve, passer par le Couloir,
 * revenir en Réserve — le coffre reste absent, la porte reste ouverte (sans ce lot, `quitterLaScene`
 * re-clonait la scène authored à chaque entrée et perdait les deux mutations).
 */
const construireReserve = (cat: Catalogue): Scene => buildScene({
  id: 'test-revisit-reserve',
  label: 'La Réserve',
  desc: 'Arène de test.',
  size: [6, 3],
  terrain: 'pierre',
  ambiance: 'interieur',
  heroStart: [0, 1],
  startMessage:
    { texte: 'Une réserve poussiéreuse. Un coffre non gardé traîne près de l’entrée ; une porte de bois barre ' +
    'le fond du couloir. (Fouillez le coffre puis ouvrez la porte pour rejoindre le couloir — revenez ' +
    'ensuite ici pour vérifier que rien n’a été remis en place.)' },
  walls: [{ x: 2, y: 1, side: 'E', door: true }],
  entities: [
    {
      id: 'reserve-coffre', kind: 'prop', decor: { id: 'coffre' }, pos: { x: 1, y: 1 }, label: 'Coffre sans gardien',
      usable: { actions: [{ id: 'fouiller', consume: true, flow: flowFromEffects([
        effetDArgentDuGroupe({ gold: 3 }),
        { type: 'journal', desc: 'Le coffre ne contenait que quelques pièces — vous les empochez.' },
      ]) }] },
    },
  ],
  triggers: [
    {
      id: 'reserve-vers-couloir',
      rect: { x: 5, y: 1, w: 1, h: 1 },
      flow: flowFromEffects([{ type: 'transition', scene: { id: 'test-revisit-couloir' } }]),
    },
  ],
}, cat);

const construireCouloir = (cat: Catalogue): Scene => buildScene({
  id: 'test-revisit-couloir',
  label: 'Le Couloir',
  desc: 'Arène de test.',
  size: [4, 3],
  terrain: 'pierre',
  ambiance: 'interieur',
  heroStart: [3, 1],
  startMessage: { texte: 'Un couloir de service, sans rien à voir. (Repartez vers la Réserve pour la revisiter.)' },
  triggers: [
    {
      id: 'couloir-vers-reserve',
      rect: { x: 0, y: 1, w: 1, h: 1 },
      flow: flowFromEffects([{ type: 'transition', scene: { id: 'test-revisit-reserve' } }]),
    },
  ],
}, cat);

export const scenario: TestScenario = {
  id: 'revisit',
  order: 26,
  category: 'scenarios',
  icon: 'navigation/campagne',
  title: 'Revisite (persistance de scène)',
  tests:
    'Persistance d’état au revisit (#707, couche `sceneInstances`) : fouiller le coffre `interact.consume` ' +
    'de la Réserve (disparaît) + ouvrir sa porte, transiter par le Couloir, revenir en Réserve — le coffre ' +
    'reste absent et la porte reste ouverte (sans capture/apply, `quitterLaScene` re-clonait la scène authored).',
  partyNote: 'Pré-tirés',
  construire: (idNeuf, cat) => ({ party: tousLesHerosDeScenario(idNeuf, cat), scene: construireReserve(cat), extraScenes: [construireCouloir(cat)] }),
};
