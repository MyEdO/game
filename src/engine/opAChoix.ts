import type { GameOp } from './ops';
import type { PlayerText } from '../i18n/playerText';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Id } from '../data/schemas/grammaire/ref';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { fabricationAtoutQuality } from '../data/schemas/catalogue/objets';

type OctroiDeTrait = Extract<GameOp, { op: 'grantTrait' }>;
type Enchantement = Extract<GameOp, { op: 'augmentWeapon' }>;
type PoseDeQualites = Extract<GameOp, { op: 'poserDesQualites' }>;
type Suspension = Extract<GameOp, { op: 'suspendreLObjet' }>;
type PerteDObjet = Extract<GameOp, { op: 'objetPerdu' }>;
/** Les ops qui laissent un choix : à leur cible, le Domaine ou le dieu d'un Trait octroyé, la Qualité qu'un objet gagne ; à
 *  leur auteur (`choixDeLAuteur`), l'objet ou le Sort suspendu, l'objet perdu. EDOC 13 l.245 ; ADE II 04 l.109, l.113, l.249 ;
 *  HEPG 42 l.35, l.79 */
export type OpAChoix =
  | (OctroiDeTrait & { choix: true })
  | (Enchantement & { auChoix: NonNullable<Enchantement['auChoix']> })
  | (PoseDeQualites & { auChoix: NonNullable<PoseDeQualites['auChoix']> })
  | (Suspension & { auChoix: true })
  | (PerteDObjet & { tirage: 'auChoix' });

export interface ChoixDOp {
  key: string;
  label: PlayerText;
}

/** `o` laisse-t-elle son choix à l'auteur de l'effet ? */
export const choixDeLAuteur = (o: OpAChoix): boolean => o.op === 'suspendreLObjet' || o.op === 'objetPerdu';

/** La clé d'une source suspendue au choix : sa catégorie, puis son id. */
export const cleDeSource = (category: 'trappings' | 'spells', id: string): string => `${category}/${id}`;

/** `o` attend-elle encore son choix ? */
export const estOpAChoix = (o: GameOp): o is OpAChoix => (o.op === 'grantTrait' && !!o.choix) || ((o.op === 'augmentWeapon' || o.op === 'poserDesQualites' || o.op === 'suspendreLObjet') && !!o.auChoix)
  || (o.op === 'objetPerdu' && o.tirage === 'auChoix' && !o.objet);

/** `o`, le choix `cle` tranché. */
export function resoudreLeChoixDOp(o: OpAChoix, cle: string, cat: Catalogue = catalogueDuProcessus()): GameOp {
  if (o.op === 'objetPerdu') return { ...o, objet: { id: cle as Id<'trapping'> } };
  if (o.op === 'suspendreLObjet') {
    const [category, id] = cle.split('/');
    return category === 'spells' ? { op: o.op, sort: { id: id as Id<'spell'> } } : { op: o.op, origine: { id: id as Id<'trapping'> } };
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
