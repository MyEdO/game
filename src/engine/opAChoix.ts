import type { GameOp } from './ops';
import type { PlayerText } from '../i18n/playerText';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { fabricationAtoutQuality } from '../data/schemas/catalogue/objets';
import { garanti } from '../lib/garanti';
import { traitsPsyAuChoix } from './psych/opsPsy';

type OctroiDeTrait = Extract<GameOp, { op: 'grantTrait' }>;
type Enchantement = Extract<GameOp, { op: 'augmentWeapon' }>;
type PoseDeQualites = Extract<GameOp, { op: 'poserDesQualites' }>;
type OctroiPsy = Extract<GameOp, { op: 'grantPsychTrait' }>;
/** Les ops qui laissent un choix à leur cible : le Domaine ou le dieu d'un Trait octroyé, la Qualité qu'un
 *  objet gagne, le Trait psychologique qu'elle garde. EDOC 13 l.245 ; ADE II 04 l.109, l.113, l.249 ; LDB 40 l.83 */
export type OpAChoix =
  | (OctroiDeTrait & { choix: true })
  | (Enchantement & { auChoix: NonNullable<Enchantement['auChoix']> })
  | (PoseDeQualites & { auChoix: NonNullable<PoseDeQualites['auChoix']> })
  | (OctroiPsy & { auChoix: NonNullable<OctroiPsy['auChoix']> });

export interface ChoixDOp {
  key: string;
  label: PlayerText;
}

/** `o` attend-elle encore le choix de sa cible ? */
export const estOpAChoix = (o: GameOp): o is OpAChoix => (o.op === 'grantTrait' && !!o.choix) || ((o.op === 'augmentWeapon' || o.op === 'poserDesQualites' || o.op === 'grantPsychTrait') && !!o.auChoix);

/** `o`, le choix `cle` tranché. */
export function resoudreLeChoixDOp(o: OpAChoix, cle: string, cat: Catalogue = catalogueDuProcessus()): OctroiDeTrait | Enchantement | PoseDeQualites | OctroiPsy {
  if (o.op === 'grantPsychTrait') return garanti(traitsPsyAuChoix(o, undefined, cat).find(({ key }) => key === cle), cle, 'Trait psychologique au choix').octroi;
  if (o.op === 'poserDesQualites') {
    const { auChoix: _auChoix, ...pose } = o;
    return { ...pose, qualites: fabricationAtoutQuality(cle, 1, cat) };
  }
  if (o.op === 'augmentWeapon') {
    const { auChoix, ...enchant } = o;
    return { ...enchant, addQualities: [...(o.addQualities ?? []), ...auChoix.filter((id) => id === cle)] };
  }
  const { choix: _choix, ...octroi } = o;
  return { ...octroi, trait: { ...o.trait, arg: cle } };
}
