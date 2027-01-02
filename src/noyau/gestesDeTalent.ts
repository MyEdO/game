/** LES GESTES QU'UN TALENT DONNE : une action du registre dont l'un des `gate` demande un savoir (`SAVOIRS`) ne se joue que par qui l'a. Le gate de l'action
 *  (`ACTION_GATES`) et la barre matérialisée (`materialiserLaBarre`) lisent le même savoir. MyEdO/game#7778 */
import type { Catalogue, EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { GateDAction } from '../data/schemas/defs/combat/actions';
import { armeLeModeDeTouche, hasBattement, hasCommandTeam, hasDesarmer, sourceDeLaCapacite } from '../engine/combatFeatures/dispatch';
import { isFrenzyCapable } from '../engine/psychology';
import type { Combatant } from '../engine/types';
import { meilleurTestDeLaRuse } from './battement';

const SAVOIRS = {
  'frenesie-possible': isFrenzyCapable,
  'renversement-connu': (c, cat) => !!(sourceDeLaCapacite(c, 'stealAdvantage', cat) || sourceDeLaCapacite(c, 'stealOne', cat)),
  'coup-bas-connu': (c, cat) => armeLeModeDeTouche(c, 'coupBas', cat),
  'battement-connu': hasBattement,
  'battement-de-lame-connu': (c, cat) => armeLeModeDeTouche(c, 'battement', cat),
  'desarmer-connu': hasDesarmer,
  'desarmement-connu': (c, cat) => armeLeModeDeTouche(c, 'desarmement', cat),
  'ruse-connue': (c, cat, action) => !!meilleurTestDeLaRuse(c, action, cat),
  'equipe-a-aider': hasCommandTeam,
} satisfies Partial<Record<GateDAction, (c: Combatant, cat: Catalogue, action: string) => boolean>>;
export type SavoirDeTalent = keyof typeof SAVOIRS;

/** `c` a-t-il le savoir que demande le gate `gate`, à l'action `action` qui le nomme (la ruse d'un Talent) ? LDB 10 l.95, l.362, l.451 */
export const aLeSavoir = (gate: SavoirDeTalent, c: Combatant, cat: Catalogue, action = ''): boolean => SAVOIRS[gate](c, cat, action);
/** `c` a-t-il chaque savoir que demande l'action `def` ? */
export const saitLeGeste = (def: Pick<EntreeDuDataset<'actions'>, 'id' | 'gate'>, c: Combatant, cat: Catalogue): boolean =>
  [def.gate].flat().every((gate) => !(gate in SAVOIRS) || aLeSavoir(gate as SavoirDeTalent, c, cat, def.id));
