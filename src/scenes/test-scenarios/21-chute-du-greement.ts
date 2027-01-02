/**
 * « Chute du gréement » — la CHUTE PASSE PAR LA PORTE DES DÉS (#1508 T2, MDG 70 l.33-37 + LDB 15 l.80).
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
import { heroDeFiche, type FicheDeHeros } from '../../engine/heroDeFiche';
import type { Combatant } from '../../engine/types';
import type { Scene, SceneEntity } from '../../noyau/monde/scene';
import { emplacementsDuGroupe, personnagesDeScene } from '../../noyau/monde/acteurDeScene';
import { buildScene } from '../../noyau/mapSpec';
import { renforcerCompetence, type TestScenario } from './_shared';
import { especeDApparence } from '../../engine/authoringAppearance';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

const FICHES = {
  gabier: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { marin: 1 } },
    id: 'gabier',
    label: 'Gabier Ott',
    initiales: { 'capacite-de-combat': 28, 'capacite-de-tir': 25, force: 34, endurance: 25, initiative: 24, agilite: 29, dexterite: 24, intelligence: 30, 'force-mentale': 37, sociabilite: 23 },
    charAdvances: { agilite: 2, dexterite: 2, sociabilite: 1 },
    skills: [{ id: 'corps-a-corps', spec: 'bagarre', advances: 5 }, { id: 'escalade', advances: 5 }, { id: 'natation', advances: 5 }, { id: 'pari', advances: 5 }, { id: 'ragot', advances: 10 }, { id: 'ramer', advances: 5 }, { id: 'resistance-a-l-alcool', advances: 5 }, { id: 'voile', spec: 'esquif', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 5 }, { id: 'langue', spec: 'bretonnien', advances: 5 }, { id: 'commandement', advances: 3 }, { id: 'charme', advances: 3 }, { id: 'evaluation', advances: 3 }],
    talents: [{ id: 'perspicace', times: 1 }, { id: 'destinee', times: 1 }, { id: 'vision-nocturne', times: 1 }, { id: 'affinite-avec-les-animaux', times: 1 }, { id: 'sens-aiguise', spec: 'odorat', times: 1 }, { id: 'nageur-endurant', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'flasque', spec: 'Alcool', qte: 1 }, { id: 'seau', qte: 1 }, { id: 'brosse', qte: 1 }, { id: 'serpillere', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
  vigie: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { marin: 1 } },
    id: 'vigie',
    label: 'Vigie Nissa',
    initiales: { 'capacite-de-combat': 32, 'capacite-de-tir': 27, force: 31, endurance: 38, initiative: 28, agilite: 30, dexterite: 35, intelligence: 25, 'force-mentale': 31, sociabilite: 37 },
    charAdvances: { agilite: 2, dexterite: 2, sociabilite: 1 },
    skills: [{ id: 'corps-a-corps', spec: 'bagarre', advances: 5 }, { id: 'escalade', advances: 5 }, { id: 'natation', advances: 5 }, { id: 'pari', advances: 5 }, { id: 'ragot', advances: 5 }, { id: 'ramer', advances: 5 }, { id: 'resistance-a-l-alcool', advances: 5 }, { id: 'voile', spec: 'croiseur', advances: 5 }, { id: 'metier', spec: 'cirier', advances: 0 }, { id: 'commandement', advances: 5 }, { id: 'savoir', spec: 'reikland', advances: 5 }, { id: 'soin-aux-animaux', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 3 }, { id: 'langue', spec: 'wastelander', advances: 3 }, { id: 'calme', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'tres-resistant', times: 1 }, { id: 'maitre-artisan', spec: 'cirier', times: 1 }, { id: 'imperturbable', times: 1 }, { id: 'pecheur', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'flasque', spec: 'Alcool', qte: 1 }, { id: 'seau', qte: 1 }, { id: 'brosse', qte: 1 }, { id: 'serpillere', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
} satisfies Record<string, FicheDeHeros>;

/**
 * Deux gabiers, chacun à SA station — c'est la station qui décide de la hauteur lue dans la table.
 * Athlétisme volontairement FAIBLE : le Test du gréement se rate souvent, et c'est l'échec qu'on vient
 * voir. Le siège du joueur les tient tous les deux, donc les deux dés s'ouvrent en fenêtre (posables
 * sous « Dés fixés »).
 */
function equipage(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const gabier = heroDeFiche(FICHES.gabier, idNeuf, cat);
  gabier.shipRole = 'mousse';
  gabier.station = 'greement';
  renforcerCompetence(gabier, 'athletisme', 5, undefined, cat); // il tombe volontiers : c'est l'échec qu'on vient voir
  renforcerCompetence(gabier, 'voile', 45, 'cogue', cat);
  gabier.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };

  const vigie = heroDeFiche(FICHES.vigie, idNeuf, cat);
  vigie.shipRole = 'vigie';
  vigie.station = 'nid-de-pie';
  renforcerCompetence(vigie, 'athletisme', 5, undefined, cat);
  renforcerCompetence(vigie, 'perception', 50, undefined, cat);
  vigie.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };

  return [gabier, vigie];
}

// Coque de test : une COGUE (25 m → Taille « moyenne », MDG 55 l.17-24) qui porte le NID-DE-PIE.
// Navire de TEST, jamais un navire de campagne modifié : l'Amélioration vit sur CETTE instance.
function construireScene(cat: Catalogue): Scene {
  /** La coque des héros — déclarée à part pour que la rencontre la NOMME sans la recopier. */
  const cogueDEssai: SceneEntity = {
    id: 'cogue-test', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 8, y: 6 }, facing: 'E',
    label: 'La cogue d’essai', equipage: emplacementsDuGroupe(1, 2),
    upgrades: [{ id: 'nid-de-pie' }],
  };

  /** La coque ADVERSE et son équipage. MDG 79 l.68 ; MDG 73 l.73. Valeur d'adaptation : deux pirates à bord. */
  const coguePirate: SceneEntity = {
    id: 'cogue-pirate', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 16, y: 6 }, facing: 'O',
    label: 'La cogue pirate', equipage: personnagesDeScene('pirate-1', 'pirate-2'),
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
      // La coque des HÉROS : c'est elle que le Critique frappe, et son équipage, les deux postés.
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
          { entityId: { id: 'cogue-test' }, camp: 'groupe' },
          { entityId: { id: 'cogue-pirate' }, camp: 'ennemis' },
          { entityId: { id: 'pirate-1' }, camp: 'ennemis' },
          { entityId: { id: 'pirate-2' }, camp: 'ennemis' },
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
    // MDG 70 l.33-37 ; LDB 15 l.80
    'La CHUTE passe par la porte des jets (#1508) : un Critique « Gréement » '
    + 'impose l’Athlétisme aux matelots de la mâture ; qui rate voit s’ouvrir « Hauteur de chute (2d10) » puis '
    + '« Dégâts de chute (1d10) » — deux étapes affichées, lançables et POSABLES sous « Dés fixés ». Depuis le '
    + 'NID-DE-PIE, la hauteur est un entier (25 m) : une seule étape. Coque MOYENNE portant l’Amélioration '
    + 'Nid-de-pie (aucun navire livré ne la porte).',
  partyNote: 'Gabier Ott (gréement) · Vigie Nissa (nid-de-pie) — Athlétisme faible, la chute arrive',
  construire: (idNeuf, cat) => ({ party: equipage(idNeuf, cat), scene: construireScene(cat) }),
  autoCombat: 'greement',
};
