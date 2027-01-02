import { groupeDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import type { EffectOp } from '../../engine/flowCore';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { ConfierUneActivite, FlowDeScene } from '../../data/schemas/defs-scenes/effets';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/** Ce qui attend l'interlude suivant du héros qui a payé. */
const aLInterlude = (flow: FlowDeScene): FlowDeScene => flowFromEffects([{ type: 'delayedEffect', auProchainInterlude: true, flow }]);
/** L'offre de mener une Activité, au prix d'une journée. LDB 75 l.5 */
const mener = (id: string, label: string, brass: number, confiee: Omit<ConfierUneActivite, 'type'>) => ({
  id, label, price: { montant: { brass }, payeur: 'heros' as const }, flow: aLInterlude(flowFromEffects([{ type: 'confierUneActivite', ...confiee }])),
});

/** L'offre d'aider à une Activité. HOW 02 l.17 */
const aider = (id: string, label: string, brass: number, carriere: string, aide: Extract<EffectOp['ops'][number], { op: 'modificateurDActivite' }>) => ({
  id, label, price: { montant: { brass }, payeur: 'heros' as const },
  flow: aLInterlude(flowFromEffects([{ type: 'seFaireAider', carriere: { id: carriere }, aide: flowFromEffects([{ type: 'ops', on: 'heros', ops: [aide] }]) }])),
});

/**
 * « Mercenaires à l'interlude » (MyEdO/game#7489) : un Charlatan (Bronze 5) mène *Observer une cible* contre un marchand attablé ou y aide ; un
 * Coureur (Bronze 3) mène *Dernières nouvelles* ou aide à *Réputation*. La sortie de la taverne ouvre l'interlude.
 * LDB 75 l.5 ; LDB 23 l.197-232
 */
const construireTaverne = (cat: Catalogue): Scene => buildScene({
  id: 'test-mercenaires-a-l-interlude',
  label: 'Taverne du Cheval Borgne',
  desc: 'Arène de test.',
  size: [12, 8],
  heroStart: [4, 4],
  startMessage: { texte: 'Deux mercenaires louent leurs services à la taverne : chacun mène une Activité à votre place, ou vous y aide. ' +
    'Engagez-les, puis sortez à l’est : l’interlude s’ouvre, et leur travail avec lui.' },
  entities: [
    {
      id: 'charlatan', kind: 'personnage', creature: { id: 'humain' }, label: 'Lothar Brandt', pos: { x: 5, y: 3 }, appearance: { species: 'humains-reiklander' },
      usable: { actions: [
        mener('mener-observer', 'Faire observer Ewald Krieger', 15, {
          activite: { id: 'observer-une-cible' }, target: { personne: { scene: { id: 'test-mercenaires-a-l-interlude' }, entite: { id: 'marchand' } } }, executant: { profil: { id: 'humain' }, carriere: { id: 'charlatan' }, niveau: 2 },
          revers: { kind: 'si', condition: { kind: 'maladresse' }, alors: flowFromEffects([
            { type: 'setFlag', flag: 'cible-avertie' },
            { type: 'journal', desc: 'Lothar s’est fait prendre : la cible sait qu’on la surveille, et pour qui.' },
          ]) },
        }),
        aider('aider-observer', 'Se faire aider à observer une cible', 5, 'charlatan', { op: 'modificateurDActivite', activites: ['observer-une-cible'], mod: 20, once: true }),
      ] },
    },
    {
      id: 'marchand', kind: 'personnage', creature: { id: 'humain' }, label: 'Ewald Krieger', pos: { x: 7, y: 6 }, appearance: { species: 'humains-reiklander' },
    },
    {
      id: 'coureur', kind: 'personnage', creature: { id: 'humain' }, label: 'Greta Vogel', pos: { x: 5, y: 5 }, appearance: { species: 'humains-reiklander' },
      usable: { actions: [
        mener('mener-nouvelles', 'Faire recueillir les dernières nouvelles', 9, {
          activite: { id: 'dernieres-nouvelles' }, executant: { profil: { id: 'humain' }, carriere: { id: 'messager' }, niveau: 1 },
          revers: { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -4 }, alors: flowFromEffects([
            { type: 'setFlag', flag: 'questions-reperees' },
            { type: 'journal', desc: 'Greta a trop parlé : on sait en ville qui paie pour des rumeurs.' },
          ]) },
        }),
        aider('aider-reputation', 'Faire courir votre nom', 3, 'messager', { op: 'modificateurDActivite', activites: ['reputation'], mod: 10, pctDuCout: -50, once: true }),
      ] },
    },
  ],
  triggers: [
    { id: 'sortie', rect: { x: 11, y: 0, w: 1, h: 8 }, once: true, flow: flowFromEffects([{ type: 'interlude', semaines: 3 }]) },
  ],
}, cat);

export const scenario: TestScenario = {
  id: 'mercenaires-a-l-interlude',
  order: 66,
  category: 'marche',
  icon: 'scenario/marche',
  title: 'Mercenaires à l’interlude',
  tests: 'Deux mercenaires et leurs tarifs : mener une Activité à la place du héros (`confierUneActivite`, revers sur Maladresse et sur Échec Impressionnant) ou l’y aider (`seFaireAider`), au prochain interlude.',
  partyNote: 'Soldat · Chasseur',
  money: { gold: 10, silver: 0, brass: 0 },
  construire: (idNeuf, cat) => ({ party: groupeDeScenario(idNeuf, ['soldat', 'chasseur'], cat), scene: construireTaverne(cat) }),
};
