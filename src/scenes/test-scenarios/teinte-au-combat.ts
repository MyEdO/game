import { arena } from '../../noyau/mapSpec';
import { avecRencontres } from '../../noyau/monde/encounterAuthoring';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { heroDeFiche, type FicheDeHeros } from '../../engine/heroDeFiche';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { especeDApparence } from '../../engine/authoringAppearance';
import { herosDeScenario } from './_heros';
import type { Combatant } from '../../engine/types';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import { poserLInventaire } from '../../engine/items/pose';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/**
 * TEINTE ET ARMURE AU COMBAT (#3456) — le corps d'un combattant porte, posées au combat, la teinte de son arme et les
 * pièces de son armure.
 *
 * La Lame aethyrique tient l'arme simple (forme épée) teinte `aethyrique` (`ItemInstance.teinte`, la teinte de l'Arme
 * aethyrique de `spells.json`) et porte des brassards, armure dont les localisations revêtent la pièce `brassards`
 * (`piecesDeLObjet`). L'orc, dont l'apparence déclare son armure de statbloc portée (`armurePortee`), en revêt les pièces
 * des localisations à PA. L'hôte pose la palette de la teinte sur les surfaces de l'élément qui monte l'arme.
 */

const HERO_START = { x: 3, y: 4 };
export const TEINTE = 'aethyrique';

const LAME_AETHYRIQUE: FicheDeHeros = {
  speciesId: 'humains-reiklander',
  parcours: { carrieres: { agitateur: 1 } },
  id: 'lame-aethyrique',
  label: 'Lame aethyrique',
  initiales: { 'capacite-de-combat': 36, 'capacite-de-tir': 29, force: 29, endurance: 29, initiative: 40, agilite: 34, dexterite: 26, intelligence: 35, 'force-mentale': 29, sociabilite: 38 },
  charAdvances: { 'capacite-de-tir': 2, intelligence: 2, sociabilite: 1 },
  skills: [{ id: 'art', spec: 'ecriture', advances: 5 }, { id: 'charme', advances: 5 }, { id: 'marchandage', advances: 8 }, { id: 'metier', spec: 'imprimerie', advances: 5 }, { id: 'ragot', advances: 5 }, { id: 'resistance-a-l-alcool', advances: 5 }, { id: 'savoir', spec: 'politique', advances: 5 }, { id: 'subornation', advances: 5 }, { id: 'soin-aux-animaux', advances: 5 }, { id: 'langue', spec: 'wastelander', advances: 5 }, { id: 'commandement', advances: 5 }, { id: 'projectiles', spec: 'arc', advances: 3 }, { id: 'calme', advances: 3 }],
  talents: [{ id: 'perspicace', times: 1 }, { id: 'destinee', times: 1 }, { id: 'sens-de-l-orientation', times: 1 }, { id: 'tres-fort', times: 1 }, { id: 'affable', times: 1 }, { id: 'baratiner', times: 1 }],
  trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'chapeau', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'dejeuner', qte: 1 }, { id: 'necessaire-d-ecriture', qte: 1 }, { id: 'marteau', qte: 1 }, { id: 'clou', qte: 1 }, { id: 'tract', spec: 'pile de prospectus', qte: 1 }],
  spells: [],
  fate: 4,
  resilience: 2,
};

/** La Lame aethyrique : l'épée teinte tenue, les brassards portés. */
function lameAethyrique(idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const h = heroDeFiche(LAME_AETHYRIQUE, idNeuf, cat);
  const porte = (id: string) => {
    const it = itemFromTrappingById(id, idNeuf, undefined, undefined, cat)!;
    it.equipped = true;
    return it;
  };
  poserLInventaire(h, [{ ...itemFromTrappingById('arme-simple', idNeuf, undefined, undefined, cat)!, teinte: TEINTE }, porte('brassards')]);
  h.loadouts = undefined;
  h.activeLoadoutId = undefined;
  recomputeLoadout(h, cat);
  h.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };
  return h;
}

function construireScene(cat: Catalogue = catalogueDuProcessus()): Scene {
  let scene = arena({ id: 'test-teinte-au-combat', label: 'Teinte au combat', w: 12, h: 8, heroStart: HERO_START }, cat);
  scene = avecRencontres(scene, [{ id: 'enc-teinte', enemies: [{ creature: { id: 'orc' }, pos: { x: 7, y: 4 }, facing: 'O' }] }]);
  return scene;
}

export const scenario: TestScenario = {
  id: 'teinte-au-combat',
  order: 63,
  category: 'rendu',
  icon: 'scenario/embuscade',
  title: 'Teinte et armure au combat — l’arme teinte, les pièces de l’armure portée',
  tests:
    'Le corps de chaque combattant porte ce que sa donnée lui donne (#3456) : la Lame aethyrique tient l’épée teinte '
    + '« Aethyrique », dont la palette colore l’élément qui la monte, et porte des brassards, revêtus de la pièce qui couvre '
    + 'leurs localisations ; l’orc, son armure de statbloc déclarée portée, revêt les pièces de ses localisations à PA.',
  partyNote: 'Lame aethyrique (épée teinte, brassards) · Chasseur',
  construire: (idNeuf, cat) => ({ party: [lameAethyrique(idNeuf, cat), herosDeScenario(idNeuf, 'chasseur', cat)], scene: construireScene(cat) }),
  autoCombat: 'enc-teinte',
};
