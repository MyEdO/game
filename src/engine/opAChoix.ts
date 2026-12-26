import type { GameOp } from './ops';
import type { PlayerText } from '../i18n/playerText';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { fabricationAtoutQuality } from '../data/schemas/catalogue/objets';

type OctroiDeTrait = Extract<GameOp, { op: 'grantTrait' }>;
type Enchantement = Extract<GameOp, { op: 'augmentWeapon' }>;
type PoseDeQualites = Extract<GameOp, { op: 'poserDesQualites' }>;
/** Les ops qui laissent un choix à leur cible : le Domaine ou le dieu d'un Trait octroyé, la Qualité qu'un
 *  objet gagne, l'objet de ses biens que l'op touche. EDOC 13 l.245 ; ADE II 04 l.109, l.113, l.249 */
export type OpAChoix =
  | (OctroiDeTrait & { choix: true })
  | (Enchantement & { auChoix: NonNullable<Enchantement['auChoix']> })
  | (PoseDeQualites & { auChoix: NonNullable<PoseDeQualites['auChoix']> })
  | OpSurUnObjet;
/** Une op dont la cible choisit l'objet parmi ses biens (`cibleObjet`). LDB 47 l.97 ; VDM 10 l.465 */
export type OpSurUnObjet = Extract<GameOp, { op: (typeof OPS_SUR_UN_OBJET)[number] }>;
const OPS_SUR_UN_OBJET = ['poserLEtatDeLObjet', 'transformerLObjet', 'prendreEnMain', 'inapercu'] as const satisfies readonly GameOp['op'][];
const estOpSurUnObjet = (o: GameOp): o is OpSurUnObjet => (OPS_SUR_UN_OBJET as readonly string[]).includes(o.op);

export interface ChoixDOp {
  key: string;
  label: PlayerText;
}

/** `o` attend-elle encore le choix de sa cible ? */
export const estOpAChoix = (o: GameOp): o is OpAChoix => (o.op === 'grantTrait' && !!o.choix) || ((o.op === 'augmentWeapon' || o.op === 'poserDesQualites') && !!o.auChoix)
  || (estOpSurUnObjet(o) && o.cibleObjet !== undefined && o.cibleObjet.nombre === undefined);

/** `o`, le choix `cle` tranché. */
export function resoudreLeChoixDOp(o: OpAChoix, cle: string, cat: Catalogue = catalogueDuProcessus()): OctroiDeTrait | Enchantement | PoseDeQualites | OpSurUnObjet {
  if (estOpSurUnObjet(o)) {
    const { cibleObjet: _cibleObjet, ...sur } = o;
    return { ...sur, objet: cle };
  }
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
