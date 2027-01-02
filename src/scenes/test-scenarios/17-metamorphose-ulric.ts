import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import { herosDeScenario } from './_heros';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * MÉTAMORPHOSE — un Enfant d'Ulric (lycanthrope, Middenheim p.116) commence en forme HUMAINE et adopte sa
 * forme HYBRIDE (à tête de loup) au combat, pour le prix de DEUX Actions (op `transform` : delta de profil
 * RAW + Traits hybrides + apparence, persistant et réversible). Deux Enfants d'Ulric humains attendent
 * dans la clairière : dès l'engagement, l'IA les fait se transformer (le buff de combat vaut le coût).
 * Vitrine du verbe « se transformer » (données + moteur + IA).
 */
const W = 18, H = 12;

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'clairiere-ulric',
  label: "Clairière des Enfants d'Ulric",
  desc: 'Une clairière cernée de bois où rôdent des lycanthropes.',
  size: [W, H],
  terrain: 'herbe',
  ambientLight: 'jour',
  heroStart: [2, 6],
  // Franchir la bande (x=6) déclenche l'affrontement au contact.
  triggers: [
    {
      id: 'entrer-clairiere',
      rect: { x: 6, y: 1, w: 1, h: 10 },
      once: true,
      flow: flowFromEffects([
        { type: 'journal', desc: "Deux villageois se dressent en grondant — leurs traits se déforment. En garde !" },
        { type: 'startCombat', encounter: { id: 'enc-ulric' } },
      ]),
    },
  ],
  encounters: [
    {
      id: 'enc-ulric',
      enemies: [
        { creature: { id: 'enfant-d-ulric-humain' }, pos: { x: 12, y: 4 } }, // forme humaine → l'IA se métamorphose
        { creature: { id: 'enfant-d-ulric-humain' }, pos: { x: 13, y: 8 } }, // idem : tête de loup à la transformation
      ],
    },
  ],
  startMessage:
    { texte: "Clairière des Enfants d'Ulric. Deux lycanthropes vous attendent sous forme HUMAINE. Avancez vers l'EST " +
    "pour les engager : à leur tour, ils prendront leur forme hybride à tête de loup (deux Actions), gagnant " +
    "les Caractéristiques et Traits du fauve. Observez la bascule d'apparence et de profil, puis abattez-les." },
}, cat);

export const scenario: TestScenario = {
  id: 'metamorphose-ulric',
  order: 17,
  category: 'creatures',
  icon: 'scenario/bestiaire',
  title: "Métamorphose — Enfant d'Ulric",
  tests:
    "Verbe de transformation volontaire (op transform) : un Enfant d'Ulric humain adopte sa forme hybride " +
    "(delta de profil RAW + Traits + apparence tête-de-loup, persistant, réversible) au prix de deux Actions ; " +
    "auto-transformation de l'IA (self-buff valorisé data-driven).",
  partyNote: 'Groupe standard (Soldat · Sorcière · Tueur nain · Répurgateur) face à deux lycanthropes.',
  construire: (idNeuf, cat) => ({
    party: [herosDeScenario(idNeuf, 'soldat', cat), herosDeScenario(idNeuf, 'sorcier', cat), herosDeScenario(idNeuf, 'tueur', cat), herosDeScenario(idNeuf, 'repurgateur', cat)],
    scene: construireScene(cat),
  }),
};
