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
 * EMBLÈME AU COMBAT (#3253) — le corps d'un combattant porte, posé au combat, l'emblème que nomme sa donnée.
 *
 * Le Porte-écu tient l'arme simple (forme épée) en main principale et le bouclier en main secondaire ; son apparence d'auteur nomme
 * l'emblème `taureau-rouge` de la garde-robe (`appearanceOverride.embleme`, lu par `emblemeDe`). L'hôte compose son
 * corps sur la base servie et pose l'emblème sur la surface `blason` de l'élément qui monte le bouclier, par la même
 * primitive que l'atelier. Le Cultiste, au bouclier, n'a pas d'emblème d'auteur : il porte celui de la faction dont il
 * est membre (`main-pourpre`, #6180). Le Chasseur, puis l'orc, au contact après la charge, jouent le tour d'un combat
 * court.
 */

const HERO_START = { x: 3, y: 4 };
export const EMBLEME = 'taureau-rouge';
export const FACTION = 'main-pourpre';

const PORTE_ECU: FicheDeHeros = {
  speciesId: 'humains-reiklander',
  parcours: { carrieres: { soldat: 1 } },
  id: 'porte-ecu',
  label: 'Porte-écu',
  initiales: { 'capacite-de-combat': 35, 'capacite-de-tir': 32, force: 32, endurance: 30, initiative: 34, agilite: 27, dexterite: 31, intelligence: 32, 'force-mentale': 31, sociabilite: 42 },
  charAdvances: { 'capacite-de-combat': 2, endurance: 2, 'force-mentale': 1 },
  skills: [{ id: 'athletisme', advances: 5 }, { id: 'calme', advances: 8 }, { id: 'corps-a-corps', spec: 'base', advances: 10 }, { id: 'escalade', advances: 5 }, { id: 'esquive', advances: 5 }, { id: 'langue', spec: 'bataille', advances: 5 }, { id: 'musicien', spec: 'fifre', advances: 5 }, { id: 'resistance', advances: 5 }, { id: 'divertissement', spec: 'chant', advances: 0 }, { id: 'metier', spec: 'brasseur', advances: 0 }, { id: 'savoir', spec: 'reikland', advances: 5 }, { id: 'evaluation', advances: 5 }, { id: 'commandement', advances: 3 }, { id: 'projectiles', spec: 'arc', advances: 3 }],
  talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'oreille-absolue', times: 1 }, { id: 'sens-aiguise', spec: 'odorat', times: 1 }, { id: 'maitre-artisan', spec: 'brasseur', times: 1 }, { id: 'tireur-de-precision', times: 1 }],
  trappings: [{ id: 'vetements', qte: 1 }, { id: 'arme-simple', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'plastron-de-cuir', qte: 1 }, { id: 'uniforme', qte: 1 }],
  spells: [],
  fate: 4,
  resilience: 2,
};

/** Le Porte-écu : épée et bouclier tenus, l'emblème de sa donnée. */
function porteEcu(idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const h = heroDeFiche(PORTE_ECU, idNeuf, cat);
  const tenu = (id: string) => itemFromTrappingById(id, idNeuf, undefined, undefined, cat)!;
  poserLInventaire(h, [tenu('arme-simple'), tenu('bouclier')]);
  h.loadouts = undefined;
  h.activeLoadoutId = undefined;
  recomputeLoadout(h, cat);
  h.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };
  h.appearanceOverride = { embleme: { id: EMBLEME } };
  return h;
}

function construireScene(cat: Catalogue = catalogueDuProcessus()): Scene {
  let scene = arena({ id: 'test-embleme-au-combat', label: 'Emblème au combat', w: 12, h: 8, heroStart: HERO_START }, cat);
  scene = avecRencontres(scene, [{ id: 'enc-embleme', enemies: [
    { creature: { id: 'orc' }, pos: { x: 7, y: 4 }, facing: 'O' },
    { creature: { id: 'cultiste' }, pos: { x: 7, y: 5 }, facing: 'O', faction: { id: FACTION }, inventaire: { 'arme-simple': true, bouclier: true } },
  ] }]);
  return scene;
}

export const scenario: TestScenario = {
  id: 'embleme-au-combat',
  order: 62,
  category: 'rendu',
  icon: 'scenario/embuscade',
  title: 'Emblème au combat — le bouclier porte l’emblème de la donnée',
  tests:
    'Le corps de chaque combattant se compose sur la base servie (#3253) : le Porte-écu tient l’épée en main '
    + 'principale et le bouclier en main secondaire, et son apparence d’auteur nomme l’emblème « Tête de taureau rouge », '
    + 'posé sur la surface `blason` de l’élément qui monte le bouclier, comme à l’atelier. Le Cultiste, membre de la Main Pourpre, porte sur le sien l’emblème de sa faction (#6180). L’orc se compose sur la même base.',
  partyNote: 'Porte-écu (Soldat, épée et bouclier, emblème Tête de taureau rouge) · Chasseur',
  construire: (idNeuf, cat) => ({ party: [porteEcu(idNeuf, cat), herosDeScenario(idNeuf, 'chasseur', cat)], scene: construireScene(cat) }),
  autoCombat: 'enc-embleme',
};
