/**
 * LA MARIA BORGER : une barge au bord du Reik, deux matelots exsangues, une caisse au sceau des Orlok. MSRC 15 ; MSRC 16 ; MSRC 17 ; MSRC 18 l.3-9 ; MyEdO/game#6595
 *
 * Valeurs d'adaptation : la barge est amarrée à la rive ; soigner Hans, Test de Guérison Intermédiaire (+0) ; la morsure reconnue
 * facilite d'un cran la demande faite à Bernhardt ; l'expérience, entre les 20 et 50 PX du livre, compte la preuve gardée intacte ;
 * la Comtesse prend le profil du Vampire ; le comte réveillé la nuit s'accorde sur un Test opposé, pour 30 PX.
 */
import type { Effect } from '../../../src/data/schemas/defs-scenes/effets';
import {
  effetDArgentDuGroupe,
  flowFromEffects,
  testFlow,
  type Catalogue,
  type Dialogue,
  type FlowDeScene,
  type Scene,
  type SceneEntity,
} from '../../../src/noyau';
import { bergeDuReik, PONT, PONT_ARRIERE } from './_berge-du-reik';

export const SCENE = 'maria-borger';
/** La barge a été croisée. */
export const CROISEE = 'maria-borger-croisee';
/** Le sort du comte est tranché, ou la caisse laissée à son voyage. */
export const REGLEE = 'maria-borger-reglee';
const [MARQUES, MORSURE, PERMISE, REFUSEE, PREUVE_REFUSEE, OUVERTE] = ['maria-borger-marques', 'maria-borger-morsure', 'maria-borger-caisse-permise', 'maria-borger-caisse-refusee', 'maria-borger-preuve-refusee', 'maria-borger-caisse-ouverte'];
const COMBAT = 'graf-orlok-reveille';

const suite = (...etapes: FlowDeScene[]): FlowDeScene => ({ kind: 'sequence', etapes });
const drapeau = (flag: string): Effect => ({ type: 'setFlag', flag });
const recit = (desc: string): Effect => ({ type: 'journal', desc });
const vrai = (expr: string) => ({ kind: 'flag' as const, expr });
const RIEN: FlowDeScene = { kind: 'sequence', etapes: [] };

/** La rencontre finie : `px` points d'expérience, et la prime des temples de Morr. MSRC 18 l.5, l.9 */
const comteDetruit = (px: number, texte: string): FlowDeScene => flowFromEffects([
  recit(texte), drapeau(REGLEE), { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: px }] },
  recit('Hans et Karl reprennent des couleurs. À l’escale suivante, la Guilde des Thanatopracteurs vous remet la prime des temples de Morr.'),
  effetDArgentDuGroupe({ gold: 25 }),
]);

/** Que faire du comte endormi. MSRC 16 l.9-11 */
const sortDuComte = (): FlowDeScene => ({
  kind: 'choix', invite: 'Le corps repose dans la terre noire, un filet de sang frais au coin des lèvres. Bernhardt voudrait le garder intact : il lui faudra prouver ce qu’il transportait.',
  options: [
    { id: 'ail', label: 'Sceller le cercueil avec des cordes d’ail', when: { kind: 'hasItem', objet: { id: 'cordes-d-ail' } }, flow: comteDetruit(50, 'L’ail cloue le comte à sa couche jusqu’au port, où les prêtres de Morr l’attendent. Bernhardt a sa preuve.') },
    { id: 'pieu', label: 'Lui enfoncer un pieu dans le cœur, puis brûler le corps', flow: comteDetruit(40, 'Le pieu taillé dans une rame fait son office. Le corps se débat, puis se laisse brûler.') },
    { id: 'soleil', label: 'Traîner le cercueil au soleil et l’ouvrir', flow: comteDetruit(40, 'La lumière du jour ronge le comte. Il ne reste qu’un habit d’un autre siècle, plein de cendre.') },
    { id: 'bruler', label: 'Porter la caisse sur la rive et la brûler', flow: comteDetruit(40, 'La caisse flambe sur la berge. Quelque chose y hurle longtemps.') },
    { id: 'fleuve', label: 'Jeter le corps dans le fleuve', flow: comteDetruit(40, 'L’eau vive du Reik bout autour du corps, qui se défait avant de toucher le fond.') },
    { id: 'frapper', label: 'Frapper tout de suite, l’arme au poing', flow: flowFromEffects([recit('Les yeux du comte s’ouvrent. Sur le fleuve, une femme en robe pâle marche vers vous.'), { type: 'startCombat', encounter: { id: COMBAT } }]) },
    { id: 'attendre', label: 'Attendre la nuit et lui parler', flow: suite(
      flowFromEffects([{ type: 'setTime', phase: 'nuit' }, recit('À la nuit noire, le comte s’assied dans son cercueil et lisse sa manchette. « Des visiteurs ! Distrayez-moi donc. L’éternité est si longue. »')]),
      testFlow(
        { skill: { id: 'charme' }, difficulty: 'intermediaire', opposed: { attacker: 'force-mentale', adversaire: { id: 'graf-orlok' } }, label: 'Promettre au comte distractions et services', stake: { authored: 'Le comte épargne l’équipage jusqu’au port : sinon il a trop soif pour écouter.' } },
        flowFromEffects([drapeau(REGLEE), { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 30 }] }, recit('Le comte s’amuse de vos promesses et couvre ses crocs. Il débarquera sans bruit, et n’oubliera pas ce que vous lui devez.')]),
        flowFromEffects([recit('« Vous m’ennuyez déjà. » Une femme en robe pâle marche sur l’eau à sa rencontre.'), { type: 'startCombat', encounter: { id: COMBAT } }]),
      ),
    ) },
    { id: 'refermer', label: 'Refermer le couvercle' },
  ],
});

const demanderLaCaisse = (difficulty: 'accessible' | 'intermediaire', refus: string): FlowDeScene => suite(
  flowFromEffects([{ type: 'endDialogue' }]),
  testFlow(
    { skill: { id: 'charme' }, difficulty, opposed: { attacker: 'force-mentale', attackerSkill: { id: 'calme' }, adversaire: { id: 'bernhardt-dampfer' } }, label: 'Convaincre Bernhardt d’ouvrir la caisse', stake: { authored: 'Obtenir le droit d’ouvrir la caisse : sinon Bernhardt s’y oppose, au nom de sa parole et de son bateau.' } },
    flowFromEffects([drapeau(PERMISE), recit('Bernhardt jure entre ses dents, puis va chercher un pied-de-biche.')]),
    flowFromEffects([drapeau(refus), recit('« J’ai été payé pour livrer, pas pour fouiner. Personne n’y touche. »')]),
  ),
);

const dialogueDeBernhardt = (): Dialogue => ({
  id: 'dlg-bernhardt', start: { id: 'accueil' },
  nodes: [
    {
      id: 'accueil', desc: '« Eh ho, vous là-bas ! J’ai deux malades à bord. Vous pourriez nous aider ? »',
      choix: [
        { id: 'malades', label: '« Que leur est-il arrivé ? »', next: { id: 'malades' } },
        { id: 'marques', label: '« Hans porte deux marques rouges au cou. »', when: vrai(MARQUES), next: { id: 'marques' } },
        { id: 'cargaison', label: '« Que transportez-vous ? »', next: { id: 'cargaison' } },
        { id: 'conge', label: 'Prendre congé et laisser la barge à son voyage.', when: vrai(`!${REGLEE}`), next: { id: 'conge' } },
        { id: 'plus-tard', label: '« Je reviens vous voir. »', flow: flowFromEffects([{ type: 'endDialogue' }]) },
      ],
    },
    {
      id: 'malades', desc: '« Hans et mon fils Karl sont tombés malades il y a deux nuits. On les a trouvés comme ça au matin, froids comme la glace, et sans fièvre. Reiner et moi, on tient encore debout. Allez les voir, ils sont dans le rouf. »',
      choix: [{ id: 'retour', label: '« Nous allons les examiner. »', next: { id: 'accueil' } }],
    },
    {
      id: 'marques', desc: '« Bizarre. Elles n’y étaient pas hier. Un rat, sans doute : quand on transporte du grain, ces bêtes-là entrent partout, et elles mordent. »',
      choix: [{ id: 'retour', label: '« Peut-être. »', next: { id: 'accueil' } }],
    },
    {
      id: 'cargaison', desc: '« Du grain, et une cargaison spéciale : cette grande caisse, à l’arrière. Trente-cinq couronnes payées d’avance pour la porter, quinze pour l’entrepôt, au nom d’un certain graf Orlok. Si elle n’est pas livrée dans deux jours, j’y perdrai mon bateau. »',
      choix: [
        { id: 'ouvrir', label: '« Il faut l’ouvrir. »', when: vrai(`!${PERMISE},!${REFUSEE},!${MORSURE}`), flow: demanderLaCaisse('intermediaire', REFUSEE) },
        { id: 'ouvrir-preuve', label: '« C’est une morsure de vampire. Il faut ouvrir cette caisse. »', when: vrai(`!${PERMISE},!${PREUVE_REFUSEE},${MORSURE}`), flow: demanderLaCaisse('accessible', PREUVE_REFUSEE) },
        { id: 'retour', label: '« Je vois. »', next: { id: 'accueil' } },
      ],
    },
    {
      id: 'conge', desc: 'Bernhardt hoche la tête et retourne à ses amarres. Dans le rouf, quelqu’un gémit.',
      choix: [
        { id: 'partir', label: 'Regagner votre bateau.', flow: flowFromEffects([
          { type: 'endDialogue' }, drapeau(REGLEE), { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 20 }] },
          recit('Vous apprendrez au port que la Maria Borger est arrivée à l’heure, son équipage vidé de son sang. La caisse a disparu de l’entrepôt, et une étrange maladie frappe la ville.'),
        ]) },
        { id: 'rester', label: 'Rester encore un peu.', next: { id: 'accueil' } },
      ],
    },
  ],
});

const HANS: SceneEntity = {
  id: 'hans', kind: 'personnage', creature: { id: 'canotier-de-la-maria-borger' }, label: 'Hans Vollrat', pos: { x: 6, y: 2 }, z: PONT, facing: 'S', anim: 'tapi',
  usable: { actions: [
    { id: 'examiner', label: 'L’examiner', unique: true, flow: flowFromEffects([drapeau(MARQUES), recit('Hans est froid et livide. Deux petites marques rouges percent son cou. « Arrêtez… Retenez-le… Ces yeux… Ne le laissez pas me toucher… »')]) },
    { id: 'marques', label: 'Étudier les marques', unique: true, when: vrai(MARQUES), refus: { texte: 'Hans tient sa couverture serrée au menton : examinez-le d’abord.' }, flow: testFlow(
      { skill: { id: 'savoir', spec: 'mort-vivant' }, difficulty: 'accessible', label: 'Reconnaître les marques', stake: { authored: 'Mettre un nom sur les deux marques : sinon elles restent la morsure d’une bête inconnue.' } },
      flowFromEffects([drapeau(MORSURE), recit('C’est la morsure d’un vampire.')]),
      flowFromEffects([recit('Une morsure, certainement. Mais de quoi ?')]),
    ) },
    { id: 'soigner', label: 'Le soigner', unique: true, flow: testFlow(
      { skill: { id: 'guerison' }, difficulty: 'intermediaire', label: 'Soigner Hans', stake: { authored: 'Remettre Hans d’aplomb : sinon il reste cloué à sa couche.' } },
      flowFromEffects([recit('Hans respire mieux. Il avale un peu de bouillon et s’endort.')]),
      flowFromEffects([recit('Hans vous regarde sans vous voir.')]),
    ) },
  ] },
};
const KARL: SceneEntity = {
  id: 'karl', kind: 'personnage', creature: { id: 'canotier-de-la-maria-borger' }, label: 'Karl Dampfer', pos: { x: 6, y: 4 }, z: PONT, facing: 'N', anim: 'tapi',
  usable: { actions: [{ id: 'couchette', label: 'Fouiller sous sa couchette', unique: true, flow: testFlow(
    { skill: { id: 'perception' }, difficulty: 'intermediaire', label: 'Fouiller sous la couchette de Karl', stake: { authored: 'Trouver ce qui brille sous la couchette : sinon il n’y a là que de la poussière.' } },
    flowFromEffects([recit('Un pendentif d’argent, à la tête de cerf de Taal. Hans tend la main : « À moi… enlevé… il m’a fait l’enlever… »')]),
    flowFromEffects([recit('De la poussière et du grain.')]),
  ) }] },
};

const CAISSE: SceneEntity = {
  id: 'caisse', kind: 'prop', decor: { id: 'caisse' }, pos: { x: PONT_ARRIERE.x, y: 2 }, z: PONT, label: 'La cargaison spéciale',
  usable: { actions: [
    { id: 'sceau', label: 'Examiner le sceau de plomb', unique: true, flow: testFlow(
      { skill: { id: 'savoir', spec: 'heraldique' }, difficulty: 'difficile', label: 'Reconnaître les armoiries du sceau', stake: { authored: 'Reconnaître les armoiries du sceau : sinon elles ne vous disent rien.' } },
      flowFromEffects([recit('Les armes des Orlok, petite noblesse d’Ostland. La famille est éteinte depuis l’Âge des Trois Empereurs.')]),
      flowFromEffects([recit('Un blason que vous n’avez jamais vu.')]),
    ) },
    { id: 'ouvrir', label: 'Ouvrir la caisse', when: vrai(`${PERMISE},!${REGLEE}`), refus: { texte: 'Bernhardt n’a permis à personne d’ouvrir sa cargaison.' }, flow: suite(
      { kind: 'si', condition: vrai(OUVERTE), alors: RIEN, sinon: flowFromEffects([drapeau(OUVERTE), recit('Sous le couvercle, deux cercueils. L’un ne contient qu’une couche de terre. Dans l’autre dort un homme vêtu à la mode d’il y a trois siècles.')]) },
      sortDuComte(),
    ) },
  ] },
};

/** La Maria Borger, la rive et ses gens. */
export const construireMariaBorger = (cat: Catalogue): Scene => bergeDuReik({
  id: SCENE, label: 'La Maria Borger', barge: 'La Maria Borger',
  startMessage: { texte: 'Une barge est amarrée à la rive. Son patron agite les bras dans votre direction.' },
  entities: [
    { id: 'bernhardt', kind: 'personnage', creature: { id: 'bernhardt-dampfer' }, label: 'Bernhardt Dampfer', pos: { x: 5, y: 6 }, facing: 'S', dialogueId: { id: 'dlg-bernhardt' } },
    { id: 'reiner', kind: 'personnage', creature: { id: 'canotier-de-la-maria-borger' }, label: 'Reiner Dampfer', pos: { x: 9, y: 6 }, facing: 'O' },
    HANS, KARL, CAISSE,
  ],
  dialogues: [dialogueDeBernhardt()],
  encounters: [{
    id: COMBAT, hidden: true,
    enemies: [
      { creature: { id: 'graf-orlok' }, pos: { x: 5, y: 8 }, facing: 'S', label: '« Graf » Orlok' },
      { creature: { id: 'vampire' }, pos: { x: 11, y: 6 }, facing: 'O', label: 'La Comtesse' },
    ],
    onVictory: comteDetruit(50, 'Le comte et sa comtesse tombent en poussière.'),
  }],
}, cat);
