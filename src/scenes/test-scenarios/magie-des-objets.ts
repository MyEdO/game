/**
 * « Objets magiques qui dorment » (MyEdO/game#738) : quatre lames et une armure dont la magie dépend d'un astre, d'un mot
 * de commande, d'un sang à verser chaque matin, d'un dieu ou d'une échéance ; un coffre tire un objet magique au hasard ;
 * un péager lit le document qu'on lui présente. ADE II 21 l.23-41, l.159-172, l.287-295, l.496
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { campaignStart, MINUTES_PER_DAY } from '../../engine/clock';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { rendreInconnu } from '../../engine/items/connaissance';
import type { Combatant, ItemInstance, QualityInstance } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { groupeDeScenario } from './_heros';
import type { TestScenario } from './_shared';
import { poserLInventaire } from '../../engine/items/pose';

/** La durée de l'enchantement temporaire. ADE II 21 l.291 */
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
      + 'en plein air. L’arme au mot de commande, inconnue, ne dit rien ; elle s’éveille quand on l’identifie. L’arme vampirique s’éveille au matin si « Nourrir chaque matin » est '
      + 'enfoncé. L’armure enchantée perd sa magie au bout de deux jours. Dormez chez l’aubergiste pour voir passer la nuit et les jours. Le coffre '
      + 'donne un objet magique au hasard à chaque fouille. Le chasseur porte le Décret du cinquième domaine : présentez une licence au péager, '
      + 'il la lit à –30 ; décret hors d’usage, il la lit sans malus.',
  },
  entities: [
    { id: 'aubergiste', kind: 'personnage', creature: { id: 'humain' }, label: 'Aubergiste', pos: { x: 8, y: 3 }, appearance: { species: 'humains-reiklander' }, dialogueId: { id: 'dlg-magie-des-objets' } },
    { id: 'peager', kind: 'personnage', creature: { id: 'humain' }, label: 'Péager', pos: { x: 8, y: 6 }, appearance: { species: 'humains-reiklander' }, dialogueId: { id: 'dlg-peager' } },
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
      choix: [
        { id: 'dormir', label: 'Dormir jusqu’au lendemain.', flow: flowFromEffects([{ type: 'rest', lodging: 'auberge', jours: 1 }]) },
        { id: 'veiller', label: 'Attendre la nuit dehors.', flow: flowFromEffects([{ type: 'setTime', heure: 23 }]) },
        { id: 'plus-tard', label: 'Plus tard.' },
      ],
    }],
  }, {
    id: 'dlg-peager',
    start: { id: 'papiers' },
    nodes: [{
      id: 'papiers',
      desc: 'Votre licence de commerce, je vous prie.',
      choix: [
        {
          id: 'presenter', label: 'Présenter un parchemin : « La voici. »',
          flow: {
            kind: 'test', test: { skill: { id: 'perception' }, difficulty: 'accessible', interlocuteur: true, contexte: 'document', stake: { authored: 'Tromper le péager sur ce que vaut le parchemin : sinon il vous le rend.' } },
            reussite: flowFromEffects([{ type: 'journal', desc: 'Le péager rend le parchemin : ce n’est pas une licence.' }]),
            echec: flowFromEffects([{ type: 'journal', desc: 'Le péager salue : votre licence est en règle.' }]),
          },
        },
        { id: 'plus-tard', label: 'Je l’ai laissée à l’auberge.' },
      ],
    }],
  }],
}, cat);

/** Donne à `h` l'objet `trappingId` doté de `qualities`, équipé. */
function doter(h: Combatant, trappingId: string, qualities: QualityInstance[], idNeuf: FabriqueDId, cat: Catalogue): ItemInstance {
  const objet = garanti(itemFromTrappingById(trappingId, idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat), trappingId, 'objet du scénario');
  objet.qualities = [...objet.qualities, ...qualities];
  objet.equipped = true;
  poserLInventaire(h, [...(h.items ?? []), objet]);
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
  const [astre, mot, sang, dieu] = groupeDeScenario(idNeuf, ['soldat', 'tueur', 'sorcier', 'chasseur'], cat);
  for (const h of [astre, mot, sang, dieu]) poserLInventaire(h, (h.items ?? []).filter((i) => i.kind !== 'melee' && i.kind !== 'distance'));
  armer(astre, [{ id: 'puissance-d-un-astre', arg: 'mannslieb' }], idNeuf, cat);
  rendreInconnu(armer(mot, [{ id: 'mot-de-commande' }], idNeuf, cat), undefined, cat);
  armer(sang, [{ id: 'objet-vampirique' }], idNeuf, cat).aNourrir = true;
  armer(dieu, [{ id: 'rites-miraculeux', arg: 'sigmar' }], idNeuf, cat);
  doter(dieu, 'decret-du-cinquieme-domaine', [], idNeuf, cat);
  doter(astre, 'plastron', [{ id: 'armure-en-ithilmar', jusquA: campaignStart(cat) + JOURS_DE_L_ENCHANTEMENT * MINUTES_PER_DAY }], idNeuf, cat);
  for (const h of [astre, mot]) recomputeLoadout(h, cat);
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
    + 'objet magique tiré au hasard dans un coffre ; document présenté à un interlocuteur, qui en fait le Test.',
  partyNote: 'Soldat · Tueur nain · Sorcier · Chasseur',
  construire: (idNeuf, cat) => ({ party: construireLeGroupe(idNeuf, cat), scene: construireLaCour(cat) }),
  money: { gold: 2, silver: 0, brass: 0 },
};
