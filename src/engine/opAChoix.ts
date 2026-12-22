import type { GameOp } from './ops';
import type { PlayerText } from '../i18n/playerText';

type OctroiDeTrait = Extract<GameOp, { op: 'grantTrait' }>;
type Enchantement = Extract<GameOp, { op: 'augmentWeapon' }>;
/** Les ops qui laissent un choix à leur cible : le Domaine ou le dieu d'un Trait octroyé, la Qualité qu'une arme gagne.
 *  EDOC 13 l.245 ; ADE II 04 l.249 */
export type OpAChoix = (OctroiDeTrait & { choix: true }) | (Enchantement & { auChoix: NonNullable<Enchantement['auChoix']> });

export interface ChoixDOp {
  key: string;
  label: PlayerText;
}

/** `o` attend-elle encore le choix de sa cible ? */
export const estOpAChoix = (o: GameOp): o is OpAChoix => (o.op === 'grantTrait' && !!o.choix) || (o.op === 'augmentWeapon' && !!o.auChoix);

/** `o`, le choix `cle` tranché. */
export function resoudreLeChoixDOp(o: OpAChoix, cle: string): OctroiDeTrait | Enchantement {
  if (o.op === 'augmentWeapon') {
    const { auChoix, ...enchant } = o;
    return { ...enchant, addQualities: [...(o.addQualities ?? []), ...auChoix.filter((id) => id === cle)] };
  }
  const { choix: _choix, ...octroi } = o;
  return { ...octroi, trait: { ...o.trait, arg: cle } };
}
