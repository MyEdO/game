/**
 * « Chute du gréement » — la CHUTE PASSE PAR LA PORTE DES DÉS (#1508 T2, MDG 13 l.684-688 + LDB 15 l.80).
 *
 * Un Critique de navire à la Localisation « Gréement » impose aux personnages qui s'y trouvent un Test
 * d'Athlétisme ; qui le rate TOMBE. La hauteur se lit dans une table par la TAILLE de la coque et la
 * STATION du tombant, puis les Dégâts ajoutent un 1d10 — deux dés qui se montrent, se lancent et se
 * POSENT comme n'importe quel jet du jeu, au lieu de tomber sous `applyOps`.
 *
 * Ce que la scène met sous la main, et qu'aucune autre n'offrait :
 *  - une coque de Taille MOYENNE (cogue, 25 m → bande « moyenne/grande ») : le gréement y vaut 2d10 m,
 *    donc DEUX étapes de dé (hauteur puis Dégâts) ;
 *  - la MÊME coque porte l'Amélioration « Nid-de-pie » (aucun des navires livrés ne la porte) : depuis
 *    le nid, la hauteur est un ENTIER (25 m) — UNE seule étape, celle des Dégâts.
 * Deux matelots, un par station, pour voir les deux formes dans la même partie.
 *
 * Les deux branches de la chute sont jouées dans `src/noyau/chute-du-greement-porte.hors-store.test.ts`.
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { createHero } from '../../engine/character';
import type { Combatant } from '../../engine/types';
import type { Scene, SceneEntity } from '../../noyau/monde/scene';
import { buildScene } from '../../noyau/mapSpec';
import { renforcerCompetence, type TestScenario } from './_shared';
import { especeDApparence } from '../../engine/authoringAppearance';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * Deux gabiers, chacun à SA station — c'est la station qui décide de la hauteur lue dans la table.
 * Athlétisme volontairement FAIBLE : le Test du gréement se rate souvent, et c'est l'échec qu'on vient
 * voir. Le siège du joueur les tient tous les deux, donc les deux dés s'ouvrent en fenêtre (posables
 * sous « Dés fixés »).
 */
function equipage(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const gabier = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'marin', label: 'Gabier Ott', motivation: 'Test', seed: 1508, id: 'gabier' });
  gabier.shipRole = 'mousse';
  gabier.shipStation = 'greement';
  renforcerCompetence(gabier, 'athletisme', 5, undefined, cat); // il tombe volontiers : c'est l'échec qu'on vient voir
  renforcerCompetence(gabier, 'voile', 45, 'cogue', cat);
  gabier.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };

  const vigie = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'marin', label: 'Vigie Nissa', motivation: 'Test', seed: 1509, id: 'vigie' });
  vigie.shipRole = 'vigie';
  vigie.shipStation = 'nid-de-pie';
  renforcerCompetence(vigie, 'athletisme', 5, undefined, cat);
  renforcerCompetence(vigie, 'perception', 50, undefined, cat);
  vigie.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };

  return [gabier, vigie];
}

// Coque de test : une COGUE (25 m → Taille « moyenne », MDG 12 l.122-129) qui porte le NID-DE-PIE.
// Navire de TEST, jamais un navire de campagne modifié : l'Amélioration vit sur CETTE instance.
function construireScene(cat: Catalogue): Scene {
  /** La coque des héros — déclarée à part pour que la rencontre la NOMME sans la recopier. */
  const cogueDEssai: SceneEntity = {
    id: 'cogue-test', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 8, y: 6 }, facing: 'E',
    label: 'La cogue d’essai', crewIds: ['gabier', 'vigie'],
    upgrades: [{ id: 'nid-de-pie' }],
  };

  /** La coque ADVERSE et son équipage. MDG 15 l.171 ; MDG 14 l.128. Valeur d'adaptation : deux pirates à bord. */
  const coguePirate: SceneEntity = {
    id: 'cogue-pirate', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 16, y: 6 }, facing: 'O',
    label: 'La cogue pirate', crewIds: ['pirate-1', 'pirate-2'],
  };

  const scene = buildScene({
    id: 'test-chute-greement',
    label: 'Chute du gréement',
    desc: 'Une cogue au mouillage, gréement et nid-de-pie garnis.',
    size: [20, 12],
    terrain: 'eau',
    metresPerTile: 10,
    heroStart: [3, 6],
    startMessage:
      { texte: 'Deux matelots dans la mâture : Ott dans le gréement, Nissa au nid-de-pie. Un boulet dans le gréement, '
      + 'et il faudra tenir bon — sinon la hauteur se tire, puis les Dégâts.' },
    entities: [
      // La coque des HÉROS : c'est elle que le Critique frappe, et ses `crewIds` sont les deux postés.
      cogueDEssai,
      // La coque adverse ouvre la rencontre. Le Critique se joue dans le combat naval, comme dans « Duel naval ».
      coguePirate,
      { id: 'pirate-1', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 16, y: 5 }, label: 'Pirate' },
      { id: 'pirate-2', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 16, y: 7 }, label: 'Pirate' },
    ],
    encounters: [
      {
        id: 'greement',
        victoryCondition: { type: 'woundsThreshold', targetId: { id: 'cogue-pirate' }, atOrBelowPercent: 50 },
        members: [
          { entityId: { id: 'cogue-test' }, side: 'allie' },
          { entityId: { id: 'cogue-pirate' }, side: 'ennemi' },
          { entityId: { id: 'pirate-1' }, side: 'ennemi' },
          { entityId: { id: 'pirate-2' }, side: 'ennemi' },
        ],
      },
    ],
  }, cat);
  return scene;
}

export const scenario: TestScenario = {
  id: 'chute-du-greement',
  order: 13,
  category: 'naval',
  icon: 'scenario/naval',
  title: 'Chute du gréement (dés à la porte)',
  tests:
    // MDG 13 l.684-688 ; LDB 15 l.80
    'La CHUTE passe par la porte des jets (#1508) : un Critique « Gréement » '
    + 'impose l’Athlétisme aux matelots de la mâture ; qui rate voit s’ouvrir « Hauteur de chute (2d10) » puis '
    + '« Dégâts de chute (1d10) » — deux étapes affichées, lançables et POSABLES sous « Dés fixés ». Depuis le '
    + 'NID-DE-PIE, la hauteur est un entier (25 m) : une seule étape. Coque MOYENNE portant l’Amélioration '
    + 'Nid-de-pie (aucun navire livré ne la porte).',
  partyNote: 'Gabier Ott (gréement) · Vigie Nissa (nid-de-pie) — Athlétisme faible, la chute arrive',
  construire: (idNeuf, cat) => ({ party: equipage(idNeuf, cat), scene: construireScene(cat) }),
  autoCombat: 'greement',
};
