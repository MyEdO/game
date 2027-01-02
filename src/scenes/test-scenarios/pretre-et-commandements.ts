import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import { avecRencontres } from '../../noyau/monde/encounterAuthoring';
import type { Scene } from '../../noyau/monde/scene';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { newLoadoutId } from '../../engine/items/lots';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { addTalents, boostSkill, setChars } from './_casters';
import { herosDeScenario } from './_heros';
import type { TestScenario } from './_shared';
import { poserLInventaire } from '../../engine/items/pose';

/** UN PRÊTRE ET SES COMMANDEMENTS (#7680) : quatre prêtres côte à côte, chacun face à ce que son dieu lui réclame ou lui
 *  interdit, ses adversaires immobiles ; un adversaire à 0 Blessure est Inconscient à la fin du premier Round (LDB 18 l.15). LDB 40 l.25-36 ; LDB 31 l.36-39 ; LDB 32 l.23-26 ; LDB 41 l.76 ; ADE3 53 l.13-15 */

export const RENCONTRE = 'enc-commandements';
/** Les héros, dans l'ordre du groupe. */
export const HEROS = { sigmar: 'pretre-de-sigmar', shallya: 'pretresse-de-shallya', vieilleFoi: 'bienheureux-de-la-vieille-foi', morr: 'pretre-de-morr' } as const;
/** Les adversaires et la bête endormie, au rang de leur entité dans la rencontre. */
export const ADVERSAIRES = { nain: 0, chaos: 1, gisant: 2, brigand: 3, bete: 4 } as const;
/** @internal */
export const idDe = (qui: keyof typeof ADVERSAIRES): string => `enemy-${RENCONTRE}-${ADVERSAIRES[qui]}`;

/** Les sept Bénédictions que le Bienheureux a choisies : six de Béni, une d'Invocation. ADE3 53 l.13-15 */
const PRIERES_CHOISIES = [
  'benediction-de-chance', 'benediction-de-courage', 'benediction-de-guerison', 'benediction-de-protection',
  'benediction-de-sauvagerie', 'benediction-de-vigueur', 'benediction-de-la-chasse',
];

interface Pretre { id: string; label: string; dieu: string; sexe: 'F' | 'M'; motivation: Combatant['motivation']; invocation?: true; spells: string[]; tenus: string[]; aupaquetage?: string[] }

/** Le prêtre `p`, bâti sur le héros prêtre de scénario : son dieu, ses Prières, ses objets tenus puis ceux du paquetage. */
function pretre(idNeuf: FabriqueDId, cat: Catalogue, p: Pretre): Combatant {
  const h = herosDeScenario(idNeuf, 'pretre', cat);
  h.id = p.id;
  h.label = p.label;
  h.motivation = p.motivation;
  h.appearance = { ...h.appearance!, sex: p.sexe };
  h.careerSlotChoices = {};
  h.talents = h.talents.filter((t) => t.id !== 'beni');
  h.spells = [];
  addTalents(h, [{ id: 'beni', spec: p.dieu }, ...(p.invocation ? [{ id: 'invocation', spec: p.dieu }] : [])], cat);
  h.spells = [...p.spells];
  setChars(h, { 'capacite-de-combat': 60, force: 45, initiative: 60, sociabilite: 50 });
  boostSkill(h, { id: 'priere' }, 'sociabilite', 25, cat);
  boostSkill(h, { id: 'corps-a-corps', spec: 'base' }, 'capacite-de-combat', 20, cat);
  const objet = (id: string, equipped: boolean) => ({ ...itemFromTrappingById(id, idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat)!, equipped });
  poserLInventaire(h, [...p.tenus.map((id) => objet(id, true)), ...(p.aupaquetage ?? []).map((id) => objet(id, false))]);
  h.loadouts = undefined;
  h.activeLoadoutId = undefined;
  recomputeLoadout(h, cat);
  for (const i of h.items!.filter((o) => !o.equipped)) h.loadouts = [...h.loadouts!.filter((lo) => lo.main), { id: newLoadoutId(h), main: i.uid }];
  return h;
}

const groupe = (idNeuf: FabriqueDId, cat: Catalogue): Combatant[] => [
  pretre(idNeuf, cat, {
    id: HEROS.sigmar, label: 'Prêtre de Sigmar', dieu: 'sigmar', sexe: 'M', motivation: 'sigmar',
    spells: ['benediction-de-bataille', 'benediction-de-courage', 'benediction-de-droiture', 'benediction-de-puissance', 'benediction-de-protection', 'benediction-de-vigueur'],
    tenus: ['arme-simple', 'robes'],
  }),
  pretre(idNeuf, cat, {
    id: HEROS.shallya, label: 'Prêtresse de Shallya', dieu: 'shallya', sexe: 'F', motivation: 'proteger-les-faibles',
    spells: ['benediction-de-conscience', 'benediction-de-convalescence', 'benediction-de-guerison', 'benediction-de-protection', 'benediction-de-souffle', 'benediction-de-tenacite'],
    tenus: ['baton-de-combat', 'robes'], aupaquetage: ['arme-simple'],
  }),
  Object.assign(pretre(idNeuf, cat, {
    id: HEROS.vieilleFoi, label: 'Bienheureux de la Vieille Foi', dieu: 'vieille-foi', sexe: 'M', motivation: 'homme-de-paix', invocation: true,
    spells: PRIERES_CHOISIES, tenus: ['arme-simple', 'robes'],
  }), { xp: 100 }),
  Object.assign(pretre(idNeuf, cat, {
    id: HEROS.morr, label: 'Prêtre de Morr', dieu: 'morr', sexe: 'M', motivation: 'connaissance',
    spells: ['benediction-de-chance', 'benediction-de-courage', 'benediction-de-droiture', 'benediction-de-sagesse', 'benediction-de-souffle', 'benediction-de-tenacite'],
    tenus: ['arme-simple', 'robes'],
  }), { sinPoints: 3 }),
];

const sceneDesAdversaires = (cat: Catalogue): Scene => avecRencontres(buildScene({
  id: 'test-pretre-et-commandements',
  label: 'Un prêtre et ses commandements',
  desc: 'Arène de test.',
  size: [12, 11],
  terrain: 'herbe',
  heroStart: [3, 5],
  startMessage: { texte: 'Un Nain renégat, un guerrier du Chaos, un brigand qui gît, une bête endormie : chaque prêtre sait ce que son dieu lui interdit.' },
}, cat), [{
  id: RENCONTRE,
  enemies: [
    {
      statblock: {
        type: 'statblock', label: 'Nain', groupes: ['nain'],
        char: { M: 0, 'capacite-de-combat': 25, 'capacite-de-tir': 20, force: 25, endurance: 20, initiative: 10, agilite: 20, dexterite: 20, intelligence: 20, 'force-mentale': 30, sociabilite: 20, B: 2 },
        traits: [{ id: 'arme', value: 4 }],
      },
      label: 'Nain renégat', appearance: { species: 'nain' }, pos: { x: 3, y: 5 }, facing: 'O',
    },
    {
      statblock: {
        type: 'statblock', label: 'Guerrier du Chaos', groupes: ['cultiste'],
        char: { M: 0, 'capacite-de-combat': 25, 'capacite-de-tir': 20, force: 25, endurance: 20, initiative: 10, agilite: 20, dexterite: 20, intelligence: 20, 'force-mentale': 30, sociabilite: 20, B: 1 },
        traits: [{ id: 'arme', value: 4 }],
      },
      label: 'Guerrier mourant', appearance: { species: 'guerrier-du-chaos' }, pos: { x: 3, y: 4 }, facing: 'O',
    },
    {
      statblock: {
        type: 'statblock', label: 'Brigand', groupes: ['humain'],
        char: { M: 0, 'capacite-de-combat': 25, 'capacite-de-tir': 20, force: 25, endurance: 5, initiative: 5, agilite: 20, dexterite: 20, intelligence: 20, 'force-mentale': 30, sociabilite: 20, B: 0 },
        traits: [{ id: 'arme', value: 4 }],
      },
      label: 'Brigand gisant', pos: { x: 4, y: 6 }, facing: 'O',
    },
    {
      statblock: {
        type: 'statblock', label: 'Brigand', groupes: ['humain'],
        char: { M: 0, 'capacite-de-combat': 25, 'capacite-de-tir': 20, force: 25, endurance: 20, initiative: 10, agilite: 20, dexterite: 20, intelligence: 20, 'force-mentale': 30, sociabilite: 20, B: 2 },
        traits: [{ id: 'arme', value: 4 }],
      },
      label: 'Brigand', pos: { x: 3, y: 9 }, facing: 'O',
    },
    {
      statblock: {
        type: 'statblock', label: 'Mouton', groupes: ['bete'],
        char: { M: 0, force: 15, endurance: 5, initiative: 5, agilite: 30, 'force-mentale': 10, B: 0 },
      },
      label: 'Mouton endormi', appearance: { species: 'mouton' }, pos: { x: 4, y: 7 }, facing: 'O',
    },
  ],
  victoryCondition: { type: 'surviveRounds', rounds: 3 },
}]);

/** Aucune déroute avant la dernière perte : chaque adversaire attend le geste de son prêtre. MSRC 43 l.72-74 */
const construireScene = (cat: Catalogue): Scene => {
  const scene = sceneDesAdversaires(cat);
  return { ...scene, encounters: scene.encounters.map((e) => ({ ...e, deroute: { premierTest: 100, difficulty: 'accessible' } })) };
};

export const scenario: TestScenario = {
  id: 'pretre-et-commandements',
  order: 68,
  category: 'magie',
  icon: 'foi/priere',
  title: 'Un prêtre et ses commandements',
  tests:
    'Trois Rounds, une Action par prêtre. Sigmar : frapper le Nain (avertissement, 2 Péchés), puis le Guerrier du Chaos (absolution offerte). '
    + 'Shallya : Bénédiction de Conscience sur le Brigand, puis l’arme interdite de sa seconde panoplie (2 Péchés) et le Brigand gisant, Inconscient dès le Round 2 (3 Péchés). '
    + 'Vieille Foi : la bête endormie au Round 2 (2 Péchés), puis, la victoire venue, une huitième Bénédiction à 100 PX. '
    + 'Morr, 3 Péchés : une Prière dont le dé des unités est de 3 ou moins attire la Colère.',
  partyNote: 'Prêtres de Sigmar, de Shallya, de la Vieille Foi (Invocation, 100 PX) et de Morr (3 Péchés)',
  construire: (idNeuf, cat) => ({ party: groupe(idNeuf, cat), scene: construireScene(cat) }),
  autoCombat: RENCONTRE,
};
