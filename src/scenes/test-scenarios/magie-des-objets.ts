/**
 * « Objets magiques qui dorment » (MyEdO/game#738) : quatre lames et une armure dont la magie dépend d'un astre, d'un mot
 * de commande, d'un sang à verser chaque matin, d'un dieu ou d'une échéance ; un coffre tire un objet magique au hasard.
 * ADE II 04 l.23-41, l.159-172, l.289-297
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { campaignStart, MINUTES_PER_DAY } from '../../engine/clock';
import { contexteDeNaissanceDObjet, itemFromTrappingById, recomputeLoadout } from '../../engine/items';
import type { Combatant, ItemInstance, QualityInstance } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { groupeDeScenario } from './_heros';
import type { TestScenario } from './_shared';

/** La durée de l'enchantement temporaire. ADE II 04 l.293 */
const JOURS_DE_L_ENCHANTEMENT = 2;

const construireLaCour = (cat: Catalogue): Scene => buildScene({
  id: 'test-magie-des-objets',
  label: 'Cour de l’auberge',
  desc: 'Arène de test.',
  size: [12, 8],
  terrain: 'herbe',
  heroStart: [3, 4],
  rest: { auberge: true },
  startMessage: {
    texte: 'Ouvrez la fiche de chaque héros : la puce « Sa magie dort » dit quel objet dort, et pourquoi. L’arme de l’astre s’éveille la nuit, '
      + 'en plein air. L’arme au mot de commande s’éveille quand on l’identifie. L’arme vampirique s’éveille au matin si « Nourrir chaque matin » est '
      + 'enfoncé. L’armure enchantée perd sa magie au bout de deux jours. Dormez chez l’aubergiste pour voir passer la nuit et les jours. Le coffre '
      + 'donne un objet magique au hasard à chaque fouille.',
  },
  entities: [
    { id: 'aubergiste', kind: 'personnage', creature: { id: 'humain' }, label: 'Aubergiste', pos: { x: 8, y: 3 }, appearance: { species: 'humains-reiklander' }, dialogueId: { id: 'dlg-magie-des-objets' } },
    {
      id: 'coffre', kind: 'prop', decor: { id: 'coffre' }, pos: { x: 5, y: 3 }, label: 'Coffre aux trouvailles',
      usable: { actions: [{ id: 'fouiller', flow: flowFromEffects([{ type: 'ops', on: 'heros', ops: [{ op: 'rollTable', table: { id: 'artefacts-magiques' } }] }]) }] },
    },
  ],
  dialogues: [{
    id: 'dlg-magie-des-objets',
    start: { id: 'accueil' },
    nodes: [{
      id: 'accueil',
      desc: 'Une chambre pour la nuit, ou la belle étoile ?',
      choices: [
        { id: 'dormir', label: 'Dormir jusqu’au lendemain.', flow: flowFromEffects([{ type: 'rest', lodging: 'auberge', days: 1 }]) },
        { id: 'veiller', label: 'Attendre la nuit dehors.', flow: flowFromEffects([{ type: 'setTime', hour: 23 }]) },
        { id: 'plus-tard', label: 'Plus tard.' },
      ],
    }],
  }],
}, cat);

/** Donne à `h` l'objet `trappingId` doté de `qualities`, équipé. */
function doter(h: Combatant, trappingId: string, qualities: QualityInstance[], idNeuf: FabriqueDId, cat: Catalogue): ItemInstance {
  const objet = garanti(itemFromTrappingById(trappingId, idNeuf, undefined, contexteDeNaissanceDObjet(h), cat), trappingId, 'objet du scénario');
  objet.qualities = [...objet.qualities, ...qualities];
  objet.equipped = true;
  h.items = [...(h.items ?? []), objet];
  return objet;
}

/** Donne à `h` une lame dotée de `qualities`, tenue en main. */
function armer(h: Combatant, qualities: QualityInstance[], idNeuf: FabriqueDId, cat: Catalogue): ItemInstance {
  const lame = doter(h, 'epee', [{ id: 'de-plaies-atroces' }, ...qualities], idNeuf, cat);
  h.loadouts = undefined;
  h.activeLoadoutId = undefined;
  recomputeLoadout(h, cat);
  return lame;
}

function construireLeGroupe(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const [astre, mot, sang, dieu] = groupeDeScenario(idNeuf, 'soldat', 'tueur', 'sorcier', 'chasseur');
  for (const h of [astre, mot, sang, dieu]) h.items = (h.items ?? []).filter((i) => i.kind !== 'melee' && i.kind !== 'distance');
  armer(astre, [{ id: 'puissance-d-un-astre', arg: 'mannslieb' }], idNeuf, cat);
  armer(mot, [{ id: 'mot-de-commande' }], idNeuf, cat).identified = false;
  armer(sang, [{ id: 'objet-vampirique' }], idNeuf, cat).aNourrir = true;
  armer(dieu, [{ id: 'rites-miraculeux', arg: 'sigmar' }], idNeuf, cat);
  doter(astre, 'plastron', [{ id: 'armure-en-ithilmar', jusquA: campaignStart(cat) + JOURS_DE_L_ENCHANTEMENT * MINUTES_PER_DAY }], idNeuf, cat);
  recomputeLoadout(astre, cat);
  return [astre, mot, sang, dieu];
}

export const scenario: TestScenario = {
  id: 'magie-des-objets',
  order: 66,
  category: 'magie',
  icon: 'action/incanter',
  title: 'Objets magiques qui dorment',
  tests: 'Éveil et sommeil de la magie d’un objet selon l’astre, le mot de commande, l’entretien du matin et les exigences d’un dieu ; '
    + 'enchantement temporaire et son échéance ; « Nourrir chaque matin » ; « Sa magie dort » sur la fiche ; '
    + 'objet magique tiré au hasard dans un coffre.',
  partyNote: 'Soldat · Tueur nain · Sorcier · Chasseur',
  construire: (idNeuf, cat) => ({ party: construireLeGroupe(idNeuf, cat), scene: construireLaCour(cat) }),
  money: { gold: 2, silver: 0, brass: 0 },
};
