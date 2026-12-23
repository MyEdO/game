import type { FabriqueDId } from '../../engine/fabriqueDId';
import { createHero } from '../../engine/character';
import type { Combatant } from '../../engine/types';
import { especeDApparence } from '../../engine/authoringAppearance';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import { emptyNarratif } from '../../noyau/monde/campaignNarratif';
import { carteEcrite, type CarteEcrite } from '../../noyau/worldMap';
import type { Scene } from '../../noyau/monde/scene';
import type { NarratifBlock } from '../../data/schemas/defs-scenes/narratif';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { idDeLieuSchema } from '../../data/schemas/grammaire/lieu';
import { renforcerCompetence, type TestScenario } from './_shared';

const SCENE = 'test-rancunes-au-karak';
const PEAGE = 'peage-rendu';

/**
 * Recette des Rancunes (MyEdO/game#7490) : deux Nains et une humaine devant une karak. Le carnet offre trois Rancunes ;
 * l'une se règle en abattant le gobelin du pont, une autre en se faisant rendre le péage. La doyenne ouvre un Test de
 * Charme envers une Naine, et l'intermède au karak tire l'humeur des Nains, qui pèse ensuite sur ce Test.
 * Prose de FIXTURE (scénario de test, pas du contenu de campagne livré).
 */
const construireNarratif = (): NarratifBlock => ({
  ...emptyNarratif(),
  ambitions: [
    {
      id: 'rancune-du-pont', titre: 'Le pont souillé', desc: 'Des gobelins ont pris le pont des ancêtres.',
      sorte: { id: 'rancune' }, cible: { id: 'peau-verte' },
      etapes: [{ id: 'pont-repris', desc: 'Abattre un gobelin du pont.', quand: { kind: 'abattu', cible: { id: 'peau-verte' } } }],
    },
    {
      id: 'rancune-du-peage', titre: 'Le péage volé', desc: 'Un péage payé deux fois, jamais rendu.',
      sorte: { id: 'rancune' },
      etapes: [{ id: 'peage-regle', desc: 'Se faire rendre le péage.', quand: { kind: 'flag', expr: PEAGE } }],
    },
    {
      id: 'rancune-des-mineurs', titre: 'Le sang des mineurs', desc: 'Trois mineurs du clan ne sont jamais remontés.',
      sorte: { id: 'rancune-de-sang' }, cible: { id: 'mort-vivant' },
      etapes: [{ id: 'mineurs-venges', desc: 'Abattre trois morts-vivants.', quand: { kind: 'abattu', cible: { id: 'mort-vivant' }, min: 3 } }],
    },
  ],
});

function groupe(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const heros = ([['durin', 'Durin', 'nains', 'M', 7490], ['brunhild', 'Brunhild', 'nains', 'F', 7491], ['hilde', 'Hilde', 'humains-reiklander', 'F', 7492]] as const)
    .map(([id, label, speciesId, sex, seed]) => {
      const h = createHero({ idNeuf, speciesId, careerId: 'soldat', label, seed, id });
      h.appearance = { species: especeDApparence(speciesId), sex };
      return h;
    });
  renforcerCompetence(heros[0], 'charme', 10, undefined, cat);
  return heros;
}

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: SCENE,
  label: 'Rancunes au karak — démo',
  desc: 'Arène de test.',
  size: [14, 8],
  terrain: 'pave',
  heroStart: [1, 4],
  startMessage: { texte: 'La doyenne de la guilde attend devant la porte de la karak. Plus loin, un gobelin garde le pont.' },
  entities: [
    { id: 'doyenne', kind: 'personnage', creature: { id: 'nain' }, label: 'Doyenne de la guilde', pos: { x: 4, y: 2 }, dialogueId: { id: 'dlg-doyenne' } },
  ],
  encounters: [{ id: 'enc-pont', enemies: [{ creature: { id: 'gobelin' }, pos: { x: 11, y: 4 }, facing: 'O' }] }],
  dialogues: [{
    id: 'dlg-doyenne',
    start: { id: 'accueil' },
    nodes: [{
      id: 'accueil',
      desc: '« Le Livre est ouvert. Parlez. »',
      choices: [
        {
          id: 'plaider-pour-le-groupe',
          label: '« Ouvrez-nous la salle des anciens. »',
          flow: {
            kind: 'test',
            test: {
              skill: { id: 'charme' }, difficulty: 'intermediaire', label: 'Se faire ouvrir la salle des anciens', vsGroups: ['nain'],
              stake: { authored: 'Obtenir l’entrée de la salle : sinon la doyenne garde la porte close.' },
            },
            reussite: flowFromEffects([{ type: 'journal', desc: 'La doyenne s’efface devant la porte.' }, { type: 'endDialogue' }]),
            echec: flowFromEffects([{ type: 'journal', desc: 'La doyenne ne bouge pas d’un pouce.' }, { type: 'endDialogue' }]),
          },
        },
        {
          id: 'reclamer-le-peage',
          label: '« Rendez le péage payé deux fois. » (la Rancune du péage est réglée)',
          flow: flowFromEffects([{ type: 'setFlag', flag: PEAGE }, { type: 'journal', desc: 'La doyenne compte les pièces sans un mot.' }, { type: 'endDialogue' }]),
        },
        {
          id: 'marcher-sur-le-pont',
          label: '« Nous reprenons le pont. » (combat)',
          flow: flowFromEffects([{ type: 'endDialogue' }, { type: 'startCombat', encounter: { id: 'enc-pont' } }]),
        },
        {
          id: 'passer-la-semaine',
          label: '« Nous restons deux semaines au karak. » (entre deux aventures)',
          flow: flowFromEffects([{ type: 'endDialogue' }, { type: 'interlude', weeks: 2 }]),
        },
        { id: 'prendre-conge', label: 'Prendre congé.', flow: flowFromEffects([{ type: 'endDialogue' }]) },
      ],
    }],
  }],
}, cat);

/** La karak, seul lieu de la carte, que tiennent les Royaumes nains. */
const construireCarte = (): CarteEcrite => ({
  id: 'test-rancunes-au-karak-carte',
  label: 'Carte de la karak',
  places: [{ id: idDeLieuSchema.parse('p-karak-des-rancunes'), label: 'Karak de la guilde', pos: { x: 50, y: 50 }, scene: { id: SCENE }, services: [], tenant: { faction: { id: 'royaumes-nains' } } }],
  routes: [],
});

export const scenario: TestScenario = {
  id: 'rancunes-au-karak',
  order: 26,
  category: 'scenarios',
  icon: 'navigation/campagne',
  title: 'Rancunes au karak',
  tests:
    'Rancunes de Nain prises au carnet (Animosité ou Haine de la Cible), réglées par un ennemi abattu ou par un drapeau (PX) ; ' +
    'intermède au karak : Événements de karak, serment juré en commun, humeur des Nains, qui pèse ensuite sur le Test de Charme envers la doyenne (`vsGroups`).',
  money: { gold: 20, silver: 0, brass: 0 },
  partyNote: 'Durin et Brunhild (Nains) · Hilde (humaine)',
  construire: (idNeuf, cat) => ({ party: groupe(idNeuf, cat), scene: construireScene(cat), worldMap: carteEcrite(construireCarte()), narratif: construireNarratif() }),
};
