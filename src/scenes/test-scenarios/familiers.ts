import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { Combatant } from '../../engine/types';
import { coeurDeLaPartie, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { especeDApparence } from '../../engine/authoringAppearance';
import { blessuresPosees } from '../../engine/characteristics';
import { createHero } from '../../engine/character';
import { acquerirTalent } from '../../engine/careerSlots';
import { t } from '../../i18n';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { Scene } from '../../noyau/monde/scene';
import { addTalents, boostSkill, setChars } from './_casters';
import type { TestScenario } from './_shared';

/**
 * « Les familiers » (VDM 02 l.497-533, l.779-790 ; ADE3 68-70). Aucune bête n'est posée d'avance : le dialogue donne le
 * chat, l'intermède et le combat ; les Rituels font naître les familiers.
 */
function lanceuse(idNeuf: FabriqueDId, id: string, label: string, domaine: string, sorts: string[], cat: Catalogue): Combatant {
  const h = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'sorcier', label, motivation: 'connaissance', seed: 7465, id, xpBonus: 2000, progression: coeurDeLaPartie(cat) === '5e' ? '5e' : undefined }, cat);
  Object.assign(h, { appearance: { species: especeDApparence('humains-reiklander'), sex: 'F' }, spells: [...(h.spells ?? []), ...sorts], fate: 4, resilience: 3 });
  setChars(h, { intelligence: 80, 'force-mentale': 80, initiative: 50, endurance: 45 });
  h.wounds = blessuresPosees(h, undefined, undefined, cat);
  h.skills = h.skills.filter((s) => s.id !== 'focalisation');
  boostSkill(h, { id: 'focalisation', spec: domaine }, 'force-mentale', 80, cat);
  boostSkill(h, { id: 'langue', spec: 'magick' }, 'intelligence', 40, cat);
  addTalents(h, [{ id: 'magie-des-arcanes', spec: domaine }], cat);
  // Cinq fois Harmonisation aethyrique, son maximum : deux ou trois Focalisations suffisent à un Rituel.
  for (let n = 0; n < 5; n++) acquerirTalent(h, { id: 'harmonisation-aethyrique' }, cat);
  return h;
}

function groupe(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const creatrice = lanceuse(idNeuf, 'liese', 'Liese (Feu)', 'feu', ['creer-un-familier'], cat);
  boostSkill(creatrice, { id: 'recherche' }, 'intelligence', 40, cat);
  const dresseuse = lanceuse(idNeuf, 'hedda', 'Hedda (Bêtes)', 'bete', ['lien-spirituel'], cat);
  addTalents(dresseuse, [{ id: 'affinite-avec-les-animaux' }], cat);
  boostSkill(dresseuse, { id: 'emprise-sur-les-animaux' }, 'force-mentale', 40, cat);
  // Sans soigneur, le chat s'enfuit avant la fin de l'intermède. AA 09 l.15
  boostSkill(dresseuse, { id: 'soin-aux-animaux' }, 'intelligence', 40, cat);
  return [creatrice, dresseuse];
}

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-familiers',
  label: 'Les familiers — la cour de Griet',
  desc: 'Arène de test.',
  size: [14, 9],
  heroStart: [3, 4],
  startMessage: { texte:
    'Parlez à Griet : elle donne un chat doué à Hedda, ouvre un intermède de trois semaines et mène au combat. ' +
    'Pendant l’intermède : Liese accomplit le Rituel « Créer un familier », puis « Améliorer un familier » ; Hedda dresse le chat. ' +
    `Après l’intermède : fiche de Hedda, onglet « ${t('sheet.tab.magie')} », Rituel « Lien spirituel ». Vos familiers se battent à vos côtés.` },
  entities: [
    { id: 'griet', kind: 'personnage', creature: { id: 'humain' }, label: 'Griet', pos: { x: 4, y: 3 }, appearance: { species: 'humains-reiklander' }, dialogueId: { id: 'dlg-griet' } },
  ],
  dialogues: [{
    id: 'dlg-griet',
    start: { id: 'accueil' },
    nodes: [{
      id: 'accueil',
      desc: '« La cour est à vous. Que voulez-vous faire ? »',
      choices: [
        { id: 'chat', label: 'Prendre le chat doué, pour Hedda.', when: { kind: 'flag', expr: '!chat_donne' }, flow: flowFromEffects([
          { type: 'givePossession', nature: 'bete', ref: { id: 'chat-doue', type: 'creature' }, heroId: 'hedda' },
          { type: 'setFlag', flag: 'chat_donne' },
          { type: 'endDialogue' },
        ]) },
        { id: 'intermede', label: 'Rester trois semaines (intermède).', flow: flowFromEffects([{ type: 'endDialogue' }, { type: 'interlude', weeks: 3 }]) },
        { id: 'combat', label: 'Chasser les gobelins du verger (combat).', when: { kind: 'flag', expr: '!verger_libre' }, flow: flowFromEffects([{ type: 'endDialogue' }, { type: 'startCombat', encounter: { id: 'enc-verger' } }]) },
        { id: 'partir', label: 'Plus tard.', flow: flowFromEffects([{ type: 'endDialogue' }]) },
      ],
    }],
  }],
  encounters: [{
    id: 'enc-verger',
    enemies: [
      { pos: { x: 9, y: 3 }, creature: { id: 'gobelin' }, label: 'Gobelin' },
      { pos: { x: 9, y: 5 }, creature: { id: 'gobelin' }, label: 'Gobelin' },
    ],
    onVictory: flowFromEffects([{ type: 'setFlag', flag: 'verger_libre' }, { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 200 }] }]),
  }],
}, cat);

export const scenario: TestScenario = {
  id: 'familiers',
  order: 66,
  category: 'magie',
  icon: 'scenario/bestiaire',
  title: 'Les familiers',
  tests: 'Rituels « Créer un familier » et « Lien spirituel », dressage d’un chat doué, familiers au combat, Activité « Améliorer un familier » et dépense de leurs PX.',
  partyNote: 'Liese (sorcière du Feu, crée son familier) · Hedda (sorcière des Bêtes, se lie à un chat)',
  money: { gold: 20, silver: 0, brass: 0 },
  construire: (idNeuf, cat) => ({ party: groupe(idNeuf, cat), scene: construireScene(cat) }),
};
