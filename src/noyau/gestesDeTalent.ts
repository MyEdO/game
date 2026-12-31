/** LES GESTES QU'UN TALENT DONNE : une action du registre dont l'un des `gate` demande un savoir (`SAVOIRS`) ne se joue que par qui l'a. Le gate de l'action
 *  (`ACTION_GATES`) et la barre matérialisée (`materialiserLaBarre`) lisent le même savoir. MyEdO/game#7778 */
import type { Catalogue, EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { GateDAction } from '../data/schemas/defs/combat/actions';
import { armeLeModeDeTouche, hasBattement, hasCommandTeam, hasDesarmer, sourceDeLaCapacite } from '../engine/combatFeatures/dispatch';
import { isFrenzyCapable } from '../engine/psychology';
import type { Combatant } from '../engine/types';
import { meilleurTestDuDistraire } from './combatManeuvers';

const SAVOIRS = {
  'frenesie-possible': isFrenzyCapable,
  'renversement-connu': (c, cat) => !!(sourceDeLaCapacite(c, 'stealAdvantage', cat) || sourceDeLaCapacite(c, 'stealOne', cat)),
  'coup-bas-connu': (c, cat) => armeLeModeDeTouche(c, 'coupBas', cat),
  'battement-connu': hasBattement,
  'battement-de-lame-connu': (c, cat) => armeLeModeDeTouche(c, 'battement', cat),
  'desarmer-connu': hasDesarmer,
  'desarmement-connu': (c, cat) => armeLeModeDeTouche(c, 'desarmement', cat),
  'distraire-connu': (c, cat) => !!meilleurTestDuDistraire(c, cat),
  'equipe-a-aider': hasCommandTeam,
} satisfies Partial<Record<GateDAction, (c: Combatant, cat: Catalogue) => boolean>>;
export type SavoirDeTalent = keyof typeof SAVOIRS;

/** `c` a-t-il le savoir que demande le gate `gate` ? */
export const aLeSavoir = (gate: SavoirDeTalent, c: Combatant, cat: Catalogue): boolean => SAVOIRS[gate](c, cat);
/** `c` a-t-il chaque savoir que demande l'action `def` ? */
export const saitLeGeste = (def: Pick<EntreeDuDataset<'actions'>, 'gate'>, c: Combatant, cat: Catalogue): boolean =>
  [def.gate].flat().every((gate) => !(gate in SAVOIRS) || aLeSavoir(gate as SavoirDeTalent, c, cat));
