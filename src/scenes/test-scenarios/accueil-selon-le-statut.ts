import { groupeDeScenario } from './_heros';
import { heroDeFiche, type FicheDeHeros } from '../../engine/heroDeFiche';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import { carteEcrite } from '../../noyau/worldMap';
import { idDEtablissementSchema } from '../../data/schemas/grammaire/lieu';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

const RUE = 'test-accueil-selon-le-statut';
const SALON = 'test-accueil-selon-le-statut-salon';
const HABITS = 'habits-loues';
const CHEZ_LA_DAME = idDEtablissementSchema.parse('salon-de-la-dame');

/** Le héros du rang de la maison, qui en a l'étiquette. */
const NOBLE = {
  speciesId: 'humains-reiklander',
  parcours: { carrieres: { noble: 1 } },
  id: 'noble-de-test',
  label: 'Noble',
  initiales: { 'capacite-de-combat': 33, 'capacite-de-tir': 28, force: 29, endurance: 31, initiative: 34, agilite: 32, dexterite: 30, intelligence: 36, 'force-mentale': 34, sociabilite: 38 },
  charAdvances: { sociabilite: 2, 'force-mentale': 2, intelligence: 1 },
  skills: [{ id: 'charme', advances: 10 }, { id: 'marchandage', advances: 5 }, { id: 'calme', advances: 5 }, { id: 'intuition', advances: 5 }],
  talents: [{ id: 'savoir-vivre', spec: 'nobles', times: 1 }, { id: 'lire-ecrire', times: 1 }],
  trappings: [{ id: 'vetements', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'dague', qte: 1 }],
  spells: [],
  fate: 3,
  resilience: 2,
  motivation: 'connaissance',
  apparence: { sex: 'F' },
} satisfies FicheDeHeros;

const construireRue = (cat: Catalogue): Scene => buildScene({
  id: RUE,
  label: 'La rue de l’hôtel',
  desc: 'Arène de test.',
  size: [8, 6],
  terrain: 'pave',
  heroStart: [3, 3],
  startMessage: { texte: 'Une noble tient salon derrière cette porte. Ouvrez le lieu : sa fiche dit comment chacun de vous y sera reçu. ' +
    'Entrez ensemble, parlez à la dame et au cadet marchand ; puis renvoyez les autres et tentez le voleur seul. Le loueur d’habits réduit l’écart.' },
  entities: [
    { id: 'loueur', kind: 'personnage', creature: { id: 'humain' }, label: 'Loueur d’habits', pos: { x: 4, y: 3 }, facing: 'O', dialogueId: { id: 'dlg-loueur' } },
  ],
  dialogues: [{
    id: 'dlg-loueur',
    start: { id: 'accueil' },
    nodes: [{
      id: 'accueil',
      desc: '« Des habits d’un rang au-dessus du vôtre ? Pour la journée, sans questions. »',
      choix: [
        { id: 'louer', label: 'Louer des habits de cour pour tous.', when: { kind: 'flag', expr: `!${HABITS}` }, flow: flowFromEffects([
          { type: 'setFlag', flag: HABITS },
          { type: 'ops', on: 'groupe', pendantJours: 1, ops: [{ op: 'statusMod', amount: 0, groupes: ['noble'], plancher: { tier: 'or', standing: 1 } }] },
          { type: 'journal', desc: 'Devant la noblesse, vous passerez pour des gens de son rang.' },
        ]) },
        { id: 'partir', label: 'Nous sommes bien comme cela.' },
      ],
    }],
  }],
}, cat);

const construireSalon = (cat: Catalogue): Scene => buildScene({
  id: SALON,
  label: 'Le salon de la dame',
  desc: 'Arène de test.',
  size: [9, 6],
  terrain: 'planches',
  heroStart: [3, 3],
  entities: [
    { id: 'dame', kind: 'personnage', creature: { id: 'humain' }, carrieres: { noble: 1 }, label: 'La dame', pos: { x: 4, y: 3 }, facing: 'O', dialogueId: { id: 'dlg-dame' } },
    { id: 'cadet', kind: 'personnage', creature: { id: 'humain' }, carrieres: { noble: 1 }, label: 'Le cadet marchand', pos: { x: 4, y: 2 }, facing: 'O', merchant: { merchantArchetype: { id: 'magasin-de-luxe' }, settlement: 'ville' } },
    { id: 'valet', kind: 'personnage', creature: { id: 'serviteur' }, label: 'Le valet', pos: { x: 4, y: 4 }, facing: 'O', dialogueId: { id: 'dlg-valet' } },
  ],
  triggers: [{ id: 'salon-vers-rue', rect: { x: 0, y: 3, w: 1, h: 1 }, flow: flowFromEffects([{ type: 'transition', scene: { id: RUE } }]) }],
  dialogues: [{
    id: 'dlg-dame',
    start: { id: 'accueil' },
    nodes: [{
      id: 'accueil',
      desc: '« On vous a laissés entrer. Que voulez-vous ? »',
      choix: [
        { id: 'complimenter', label: 'Complimenter la dame sur son salon.', flow: {
          kind: 'test',
          test: { skill: { id: 'charme' }, difficulty: 'intermediaire', label: 'Complimenter la dame', stake: { authored: 'Obtenir un sourire de la dame : sinon elle regarde ailleurs.' }, vsStatus: { tier: 'or', standing: 1 }, vsGroups: ['noble'] },
          reussite: flowFromEffects([{ type: 'journal', desc: 'La dame sourit derrière son éventail.' }, { type: 'endDialogue' }]),
          echec: flowFromEffects([{ type: 'journal', desc: 'La dame regarde ailleurs.' }, { type: 'endDialogue' }]),
        } },
        { id: 'partir', label: 'Se retirer.', flow: flowFromEffects([{ type: 'endDialogue' }]) },
      ],
    }],
  }, {
    id: 'dlg-valet',
    start: { id: 'accueil' },
    nodes: [{ id: 'accueil', desc: '« Moi, je sers tout le monde. »', choix: [{ id: 'partir', label: 'Le laisser à son plateau.' }] }],
  }],
}, cat);

export const scenario: TestScenario = {
  id: 'accueil-selon-le-statut',
  order: 68,
  category: 'scenarios',
  icon: 'navigation/campagne',
  title: 'L’accueil selon le Statut',
  tests: 'La fiche du lieu dit, avant d’entrer, l’accueil que chaque héros recevra d’une maison d’or qui tient à l’étiquette. ' +
    'À l’entrée, la dame et le marchand jettent leur Calme ; ils refusent parole et commerce au seul héros haï, pas à un ' +
    'groupe qu’un des leurs accompagne ; le valet sert tout le monde. Des habits loués réduisent l’écart.',
  partyNote: 'Noble · Soldat · Voleur',
  construire: (idNeuf, cat) => ({
    party: [heroDeFiche(NOBLE, idNeuf, cat), ...groupeDeScenario(idNeuf, ['soldat', 'voleur'], cat)],
    scene: construireRue(cat),
    extraScenes: [construireSalon(cat)],
    worldMap: carteEcrite({
      id: 'test-accueil-selon-le-statut-carte',
      label: 'Carte de l’hôtel',
      places: [{
        id: 'rue-de-l-hotel', label: 'Rue de l’hôtel', pos: { x: 50, y: 50 }, scene: { id: RUE },
        services: [{ id: CHEZ_LA_DAME, kind: { id: 'demeure' }, label: 'Salon de la dame', scene: { id: SALON }, echelon: 'or', savoirVivre: 'nobles' }],
        poi: [{ id: 'porte-du-salon', pos: { x: 50, y: 40 }, service: { id: CHEZ_LA_DAME } }],
      }],
      routes: [],
    }),
  }),
};
