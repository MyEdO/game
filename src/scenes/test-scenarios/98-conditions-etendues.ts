import { tousLesHerosDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import { carteEcrite, type CarteEcrite } from '../../noyau/worldMap';
import { idDeLieuSchema, idDEtablissementSchema } from '../../data/schemas/grammaire/lieu';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

const SCENE = 'test-conditions-etendues';

/**
 * Recette des 4 nouveaux kinds de `Condition` PARTY-LEVEL (#711, moteur `f0de1956`) : `skill`,
 * `career`, `species`, `status`. Un PNJ dialogant dont les choix portent un `when` gaté sur chacun,
 * préfixé du descripteur entre crochets (convention §dialogues, `docs/campagne-authoring.md`) — le
 * joueur voit POURQUOI le choix lui est offert. Prose de FIXTURE (test-scenario dev, pas du contenu
 * de campagne livré).
 */
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: SCENE,
  label: 'Conditions étendues — démo',
  desc: 'Arène de test.',
  size: [10, 8],
  terrain: 'herbe',
  heroStart: [1, 4],
  startMessage:
    { texte: 'Un garde bavard au poste de contrôle — ses réponses varient selon qui, dans le groupe, ' +
    'porte la bonne Compétence, la bonne carrière, la bonne espèce ou le bon Statut.' },
  entities: [
    {
      id: 'garde', kind: 'personnage', creature: { id: 'humain' }, label: 'Garde du poste',
      pos: { x: 6, y: 3 }, dialogueId: { id: 'dlg-garde' },
    },
  ],
  dialogues: [
    {
      id: 'dlg-garde',
      start: { id: 'accueil' },
      nodes: [
        {
          id: 'accueil',
          desc: '« Halte-là ! Qu’est-ce qui vous amène ? »',
          choix: [
            {
              id: 'crochetage-on-sait',
              label: '[Crochetage] « On sait forcer une serrure, au besoin. »',
              when: { kind: 'skill', id: 'crochetage' },
              flow: flowFromEffects([{ type: 'journal', desc: 'Le garde hausse un sourcil, amusé.' }, { type: 'endDialogue' }]),
            },
            {
              id: 'soldat-on-porte',
              label: '[Soldat] « On a porté l’uniforme, nous aussi. »',
              when: { kind: 'career', id: 'soldat' },
              flow: flowFromEffects([{ type: 'journal', desc: 'Le garde se détend, entre collègues.' }, { type: 'endDialogue' }]),
            },
            {
              id: 'halfling-petit-gabarit',
              label: '[Halfling] « Un petit gabarit passe partout, hein ? »',
              when: { kind: 'species', id: 'halflings' },
              flow: flowFromEffects([{ type: 'journal', desc: 'Le garde éclate de rire.' }, { type: 'endDialogue' }]),
            },
            {
              id: 'statut-argent-nous',
              label: '[Statut : Argent+] « Nous sommes des gens de qualité. »',
              when: { kind: 'status', atLeast: { tier: 'argent', standing: 1 } },
              flow: flowFromEffects([{ type: 'journal', desc: 'Le garde s’incline, un peu raide.' }, { type: 'endDialogue' }]),
            },
            {
              id: 'charme-la-noble',
              label: '« Annoncez-nous à la dame du poste. »',
              flow: {
                kind: 'test',
                test: {
                  skill: { id: 'charme' }, difficulty: 'intermediaire', label: 'Se faire recevoir par la dame du poste',
                  stake: { authored: 'Obtenir un instant d’audience : sinon la dame ne lève pas les yeux, et le garde vous congédie.' },
                  vsStatus: { tier: 'or', standing: 1 }, vsGroups: ['noble'],
                  modificateurs: [
                    { when: { kind: 'ecartAvecLInterlocuteur', ecart: 'echelon', op: '<=', value: -2 }, mod: -20, label: 'Deux Échelons au-dessous d’elle' },
                    { when: { kind: 'ecartAvecLInterlocuteur', ecart: 'statut', op: '>=', value: 0 }, mod: 10, label: 'Son égal au moins' },
                    { when: { kind: 'interlocuteur', groupes: ['noble'] }, mod: -10, label: 'L’étiquette de la noblesse' },
                    { when: { kind: 'compare', subject: { who: 'target', ecartAvecLeLieu: 'echelon' }, op: '<=', value: -1 }, mod: -10, label: 'Trop mal mis pour cette maison' },
                    { when: { kind: 'compare', subject: { who: 'target', field: 'age' }, op: '>=', value: 100 }, mod: 10, label: 'Le respect dû à un siècle' },
                  ],
                },
                reussite: flowFromEffects([{ type: 'journal', desc: 'La dame vous accorde un instant.' }, { type: 'endDialogue' }]),
                echec: flowFromEffects([{ type: 'journal', desc: 'La dame ne lève pas les yeux.' }, { type: 'endDialogue' }]),
              },
            },
            {
              id: 'emprunter-des-armoiries',
              label: '« Voyez nos armoiries. » (les nobles vous tiennent pour des leurs, un jour)',
              flow: flowFromEffects([
                { type: 'ops', on: 'groupe', pendantJours: 1, ops: [{ op: 'statusMod', amount: 0, groupes: ['noble'], plancher: { tier: 'or', standing: 1 } }] },
                { type: 'journal', desc: 'Le garde lit les armoiries et se redresse.' },
              ]),
            },
            {
              id: 'passer-chemin-sans',
              label: 'Passer son chemin sans un mot.',
              flow: flowFromEffects([{ type: 'endDialogue' }]),
            },
          ],
        },
      ],
    },
  ],
}, cat);

/** Le poste, seul lieu de la carte, dont la scène est celle d'un établissement à l'Échelon Or. */
const construireCarte = (): CarteEcrite => ({
  id: 'test-conditions-etendues-carte',
  label: 'Carte du poste',
  places: [{
    id: idDeLieuSchema.parse('p-poste-de-controle'), label: 'Poste de contrôle', pos: { x: 50, y: 50 }, scene: { id: SCENE },
    services: [{ id: idDEtablissementSchema.parse('salon-de-la-dame'), kind: { id: 'demeure' }, label: 'Salon de la dame', scene: { id: SCENE }, echelon: 'or' }],
  }],
  routes: [],
});

export const scenario: TestScenario = {
  id: 'conditions-etendues',
  order: 25,
  category: 'scenarios',
  icon: 'navigation/campagne',
  title: 'Conditions étendues (skill/career/species/status)',
  tests:
    'Les 4 nouveaux kinds de `Condition` party-level (#711) : `skill` (avances), `career`, ' +
    '`species`, `status` — gate de choix de dialogue sur les VIVANTS du groupe, convention ' +
    'de préfixe « [Descripteur] » côté prose ; puis un Test de Charme dont les modificateurs lisent l’écart de Statut ' +
    'avec l’interlocutrice et son Groupe, l’Échelon du lieu et l’âge ; des armoiries empruntées (op `statusMod` à ' +
    '`groupes` et `plancher`) changent le Statut devant elle seule.',
  partyNote: 'Pré-tirés',
  construire: (idNeuf, cat) => ({ party: tousLesHerosDeScenario(idNeuf, cat), scene: construireScene(cat), worldMap: carteEcrite(construireCarte()) }),
};
