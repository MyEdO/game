import type { FabriqueDId } from '../../engine/fabriqueDId';
import { createHero } from '../../engine/character';
import { especeDApparence } from '../../engine/authoringAppearance';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import { emptyNarratif } from '../../noyau/monde/campaignNarratif';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { Scene } from '../../noyau/monde/scene';
import type { NarratifBlock } from '../../data/schemas/defs-scenes/narratif';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { renforcerCompetence, type TestScenario } from './_shared';

/**
 * « Intrigue de salon » (MyEdO/game#7489) : le maître d'hôtel confie deux affaires, une mineure et une modérée, chacune sa
 * cible. Leurs leviers se découvrent derrière le paravent et près du valet ; la cible se persuade et se sonde de vive voix ; la porte
 * de l'est ouvre l'interlude. HEPG 51 ; HEPG 52 ; SWC 07 l.165-189
 */
const [LAISSEZ_PASSER, ESCORTE] = ['laissez-passer', 'contrat-d-escorte'];
const [INTENDANT, DAME] = ['intendant-reuss', 'dame-von-grau'];

const construireNarratif = (): NarratifBlock => ({
  ...emptyNarratif(),
  presetsPnj: [
    { id: INTENDANT, base: { id: 'humain' }, profil: { label: 'Falko Reuss, intendant' } },
    { id: DAME, base: { id: 'humain' }, profil: { label: 'Dame Adelheid von Grau' } },
  ],
});

function groupe(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const emissaire = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'emissaire', label: 'Konrad (émissaire)', seed: 7489, id: 'konrad' });
  for (const [id, augmentations] of [['charme', 40], ['intuition', 40], ['perception', 40], ['ragot', 40], ['subornation', 30]] as const) {
    renforcerCompetence(emissaire, id, augmentations, undefined, cat);
  }
  const garde = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Grete (garde du corps)', seed: 7490, id: 'grete' });
  renforcerCompetence(garde, 'intimidation', 30, undefined, cat);
  emissaire.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };
  garde.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };
  return [emissaire, garde];
}

type Affaire = Extract<Effect, { type: 'setObjective' }>;

const affaires: readonly { offre: string; flag: string; pose: Affaire }[] = [
  {
    offre: '« Il me faut un laissez-passer pour le port. »',
    flag: 'laissez-passer-demande',
    pose: {
      type: 'setObjective', id: LAISSEZ_PASSER, titre: 'Le laissez-passer', desc: 'Convaincre l’intendant Reuss de signer un laissez-passer pour le port.',
      quand: { kind: 'intrigue', objectif: LAISSEZ_PASSER, adhesion: { id: 'interet-passager' } },
      montantAuSolde: { brass: 240 },
      auSolde: flowFromEffects([
        { type: 'setFlag', flag: 'laissez-passer-obtenu' },
        { type: 'journal', desc: 'Reuss signe le laissez-passer, et vous glisse une couronne pour la discrétion.' },
      ]),
      intrigue: {
        methode: { id: 'intrigue' }, cible: { presetId: INTENDANT }, complexite: { id: 'mineure' }, leviers: [{ id: 'cherche-un-ami' }],
        demasque: flowFromEffects([{ type: 'journal', desc: 'Reuss vous fait reconduire à la porte de son cabinet.' }]),
      },
    },
  },
  {
    offre: '« On dit que la dame von Grau cherche une escorte. »',
    flag: 'escorte-demandee',
    pose: {
      type: 'setObjective', id: ESCORTE, titre: 'Le contrat d’escorte', desc: 'Amener dame von Grau à confier son escorte à votre compagnie plutôt qu’à une autre.',
      quand: { kind: 'intrigue', objectif: ESCORTE, adhesion: { id: 'interet-passager' } },
      montantAuSolde: { brass: 1200 },
      auSolde: flowFromEffects([
        { type: 'setFlag', flag: 'escorte-obtenue' },
        { type: 'journal', desc: 'Dame von Grau signe le contrat et paie d’avance.' },
      ]),
      intrigue: {
        methode: { id: 'intrigue' }, cible: { presetId: DAME }, complexite: { id: 'moderee' },
        leviers: [{ id: 'vaniteuse' }, { id: 'craint-pour-les-siens' }, { id: 'dettes', inverse: true }],
        cadres: [{ when: { kind: 'flag', expr: 'laissez-passer-obtenu' }, dr: 1, tactiques: ['charme'], label: 'L’intendant parle de vous en bien' }],
        demasque: flowFromEffects([{ type: 'journal', desc: 'Dame von Grau raconte votre manège à toute la salle.' }]),
      },
    },
  },
];

const aborder = (id: string, objectif: string, accueil: string) => ({
  id: `dlg-${id}`,
  start: { id: 'accueil' },
  nodes: [{
    id: 'accueil',
    desc: accueil,
    choices: [
      { id: 'persuader', label: 'Plaider votre affaire.', when: { kind: 'intrigue', objectif } as const, flow: flowFromEffects([{ type: 'intriguer', acte: { id: 'persuader' }, objectif }]) },
      { id: 'sonder', label: 'Lire sa réponse sur son visage.', when: { kind: 'intrigue', objectif, acte: { id: 'sonder' } } as const, flow: flowFromEffects([{ type: 'intriguer', acte: { id: 'sonder' }, objectif }]) },
      { id: 'partir', label: 'Prendre congé.' },
    ],
  }],
});

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-intrigue-de-salon',
  label: 'Un salon en ville',
  desc: 'Arène de test.',
  size: [12, 8],
  terrain: 'planches',
  ambiance: 'interieur',
  heroStart: [4, 4],
  startMessage: { texte: 'Demandez au maître d’hôtel les deux affaires de la soirée. Observez vos cibles derrière le paravent, faites parler le valet, ' +
    'puis plaidez votre cause : la réponse tombe au bout de deux jours, et le maître d’hôtel vous en offre trois ici. ' +
    'Sortez à l’est pour trois semaines d’interlude : l’intrigue s’y mène aussi, et une réputation entachée s’y redore.' },
  entities: [
    { id: 'maitre-d-hotel', kind: 'personnage', creature: { id: 'humain' }, label: 'Maître d’hôtel', pos: { x: 4, y: 3 }, dialogueId: { id: 'dlg-maitre-d-hotel' } },
    { id: 'valet', kind: 'personnage', creature: { id: 'serviteur' }, label: 'Valet bavard', pos: { x: 3, y: 4 }, dialogueId: { id: 'dlg-valet' } },
    { id: 'intendant', kind: 'personnage', presetId: INTENDANT, pos: { x: 5, y: 3 }, dialogueId: { id: 'dlg-intendant' } },
    { id: 'dame', kind: 'personnage', presetId: DAME, pos: { x: 5, y: 5 }, dialogueId: { id: 'dlg-dame' } },
    {
      id: 'paravent', kind: 'prop', decor: { id: 'paravent' }, pos: { x: 3, y: 5 }, label: 'Paravent',
      usable: { actions: [{ id: 'observer', label: 'Observer la salle', flow: flowFromEffects([{ type: 'intriguer', acte: { id: 'observer' } }]) }] },
    },
  ],
  dialogues: [
    {
      id: 'dlg-maitre-d-hotel',
      start: { id: 'accueil' },
      nodes: [{
        id: 'accueil',
        desc: '« Ces messieurs-dames désirent ? »',
        choices: [
          ...affaires.map(({ offre, flag, pose }) => ({ id: pose.id, label: offre, when: { kind: 'flag', expr: `!${flag}` } as const, flow: flowFromEffects([{ type: 'setFlag', flag }, pose]) })),
          { id: 'rester', label: 'Rester trois jours au salon.', flow: flowFromEffects([{ type: 'rest', days: 3, lodging: 'maison' }]) },
          { id: 'partir', label: 'Rien pour l’instant.' },
        ],
      }],
    },
    {
      id: 'dlg-valet',
      start: { id: 'accueil' },
      nodes: [{
        id: 'accueil',
        desc: '« Moi, je ne dis jamais rien. Enfin, presque. »',
        choices: [
          { id: 'se-renseigner', label: 'Le faire parler de vos cibles.', flow: flowFromEffects([{ type: 'intriguer', acte: { id: 'se-renseigner' } }]) },
          { id: 'partir', label: 'Le laisser à son plateau.' },
        ],
      }],
    },
    aborder('intendant', LAISSEZ_PASSER, '« Faites vite, on m’attend. »'),
    aborder('dame', ESCORTE, '« Vous ai-je déjà vus quelque part ? »'),
  ],
  triggers: [
    { id: 'sortie', rect: { x: 11, y: 0, w: 1, h: 8 }, flow: flowFromEffects([{ type: 'interlude', weeks: 3 }]) },
  ],
}, cat);

export const scenario: TestScenario = {
  id: 'intrigue-de-salon',
  order: 69,
  category: 'scenarios',
  icon: 'navigation/campagne',
  title: 'Intrigue de salon',
  tests: 'Deux intrigues, une mineure et une modérée : découvrir les leviers (observer, se renseigner), persuader, sonder la réponse attendue, ' +
    'subir complications et rivaux, puis continuer à l’interlude. Démasqué, un Courtisan perd ses Revenus jusqu’à ce qu’il redore sa réputation.',
  partyNote: 'Konrad (émissaire, Courtisan) · Grete (soldat)',
  money: { gold: 6, silver: 0, brass: 0 },
  construire: (idNeuf, cat) => ({ party: groupe(idNeuf, cat), scene: construireScene(cat), narratif: construireNarratif() }),
};
