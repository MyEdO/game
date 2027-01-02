import { arena } from '../../noyau/mapSpec';
import { avecRencontres } from '../../noyau/monde/encounterAuthoring';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { herosDeScenario } from './_heros';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import { poserLInventaire } from '../../engine/items/pose';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/**
 * ASPERSION (MDG 82 l.19, #497) : « Asperger d'eau » (`aspergerDEau`) gate ses cibles
 * sur `waterSprayCandidates(active, campAuContact(scene, battle, active))` — VOULU
 * (« ≥1 ALLIÉ Créature marine adjacent ») : la créature marine à asperger doit donc entrer en jeu
 * dans le MÊME camp que le héros (`campOf`) : `camp: 'groupe'` sur un membre de rencontre (`AuthoredEnemy.camp`,
 * `encounterAuthoring.ts`), comme le cheval montable d'`entrainement.ts` ; `ai:true` l'IA-pilote pour que le joueur n'ait pas à jouer son tour.
 *
 * Victoire = `surviveRounds` (aucun véritable adversaire n’est nécessaire : `issueDeLObjectif`
 * l'évalue sur `battle.round`, pas sur `enemiesAlive`) — le combat reste ouvert assez de Rounds pour
 * observer les deux issues de `suffocationTick` (#477) : aspergée = immunisée ce Round / non aspergée
 * = suffoque (−1 PB), sans qu'un ennemi hostile ne parasite la démonstration.
 *
 * Terrain 100 % terrestre (aucune tuile d'eau) : `spawn.ts` (`placeCombatant`) dérive `offTerrain:
 * true` au placement, sans intervention manuelle. Adjacence AU SPAWN (pas de déplacement requis pour
 * la recette) : `lancerLeCombat` place le héros SOLO à `(heroStart.x − 1, heroStart.y)`
 * (`formationDeCombat`, `noyau/monde/combatGeometry.ts`) — l'anguille est posée exactement à `heroStart`, donc à distance 1.
 */
function porteurDOutre(idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()) {
  const h = herosDeScenario(idNeuf, 'soldat', cat);
  const outre = itemFromTrappingById('outre-a-eau', idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat)!;
  poserLInventaire(h, [...(h.items ?? []), outre]);
  return h;
}

const HERO_START = { x: 2, y: 4 };
function construireScene(cat: Catalogue = catalogueDuProcessus()): Scene {
  let scene = arena({ id: 'test-aspersion', label: 'Aspersion — créature marine hors de l’eau', heroStart: HERO_START }, cat);
  scene.startMessage =
    { texte: "Une anguille mâcheprise s'est échouée sur la berge, loin de l'eau, ALLIÉE égarée du groupe : hors " +
    // MDG 82 l.19
    "de son terrain, elle suffoque (Trait Créature marine). Le Soldat porte une outre à " +
    "eau — l'Action « Asperger d'eau » l'immunise pour le Round où elle est posée ; sans elle, l'anguille " +
    "perd 1 Blessure par Round." };
  scene = avecRencontres(scene, [
    {
      id: 'enc-aspersion',
      enemies: [{ creature: { id: 'anguille-macheprise' }, pos: { ...HERO_START }, camp: 'groupe', ai: true }],
      victoryCondition: { type: 'surviveRounds', rounds: 3 },
    },
  ]);
  return scene;
}

export const scenario: TestScenario = {
  id: 'aspersion',
  order: 19,
  category: 'creatures',
  icon: 'scenario/bestiaire',
  title: 'Aspersion — créature marine hors de l’eau (#497)',
  tests:
    // MDG 82 l.19
    "Action « Asperger d'eau » (#497) : une Créature marine ALLIÉE (anguille mâcheprise, " +
    "`camp: 'groupe'`) échouée sur la terre (`offTerrain`, aucune tuile d'eau, adjacente " +
    "AU SPAWN) suffoque Round après Round (`suffocationTick`, #477) sauf si le Soldat, outre à eau en " +
    "poche (`hasWaterContainer`), l'asperge (`aspergerDEau` pose `wateredThisRound`, aucun jet, consomme " +
    "l'Action) ; `waterSprayCandidates` filtre STRICTEMENT par `camp` identique à l'aspergeur.",
  partyNote: 'Soldat solo, outre à eau en poche.',
  construire: (idNeuf, cat) => ({ party: [porteurDOutre(idNeuf, cat)], scene: construireScene(cat) }),
  autoCombat: 'enc-aspersion',
};
