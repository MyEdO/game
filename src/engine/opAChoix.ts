import type { GameOp } from './ops';
import { flowPorteUneOp, reecrireLesOps } from './flowCore';
import type { Dir8 } from '../geometry/dir8';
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
type SortOuvert = Extract<GameOp, { op: 'sortOuvert' }>;
type EffetsDeclenches = Extract<GameOp, { op: 'effetsDeclenches' }>;
/** Les ops qui laissent un choix : à leur cible, le Domaine ou le dieu d'un Trait octroyé, la Qualité qu'un objet gagne, le Sort ouvert ; à
 *  leur auteur (`choixDeLAuteur`), l'objet ou le Sort suspendu, l'objet perdu, le cap des
 *  poussées `auChoix` d'effets déclenchés. EDOC 13 l.245 ; ADE II 04 l.109, l.113, l.249 ;
 *  HEPG 42 l.35, l.79, l.137 ; EDOC 13 l.416 */
export type OpAChoix =
  | (OctroiDeTrait & { choix: true })
  | (Enchantement & { auChoix: NonNullable<Enchantement['auChoix']> })
  | (PoseDeQualites & { auChoix: NonNullable<PoseDeQualites['auChoix']> })
  | (Suspension & { auChoix: true })
  | (SortOuvert & { auChoix: true })
  | (PerteDObjet & { tirage: 'auChoix' })
  | EffetsDeclenches;

export interface ChoixDOp {
  key: string;
  label: PlayerText;
}

/** `o` laisse-t-elle son choix à l'auteur de l'effet ? */
export const choixDeLAuteur = (o: OpAChoix): boolean => o.op === 'suspendreLObjet' || o.op === 'objetPerdu' || o.op === 'effetsDeclenches';

/** La clé d'une source suspendue au choix : sa catégorie, puis son id. */
export const cleDeSource = (category: 'trappings' | 'spells', id: string): string => `${category}/${id}`;

const pousseeAuChoix = (o: GameOp): boolean => o.op === 'push' && o.direction === 'auChoix';

/** `o` attend-elle encore son choix ? */
export const estOpAChoix = (o: GameOp): o is OpAChoix => (o.op === 'grantTrait' && !!o.choix) || ((o.op === 'augmentWeapon' || o.op === 'poserDesQualites' || o.op === 'suspendreLObjet' || o.op === 'sortOuvert') && !!o.auChoix)
  || (o.op === 'objetPerdu' && o.tirage === 'auChoix' && !o.objet)
  || (o.op === 'effetsDeclenches' && o.effects.some((e) => flowPorteUneOp(e.flow, pousseeAuChoix)));

/** `o`, le choix `cle` tranché. */
export function resoudreLeChoixDOp(o: OpAChoix, cle: string, cat: Catalogue = catalogueDuProcessus()): GameOp {
  if (o.op === 'effetsDeclenches') return { ...o, effects: o.effects.map((e) => ({ ...e, flow: reecrireLesOps(e.flow, (x) => (x.op === 'push' && x.direction === 'auChoix' ? { ...x, direction: cle as Dir8 } : x)) })) };
  if (o.op === 'objetPerdu') return { ...o, objet: { id: cle as Id<'trapping'> } };
  if (o.op === 'sortOuvert') {
    const { auChoix: _auChoix, ...ouvert } = o;
    return { ...ouvert, spell: { id: cle as Id<'spell'> } };
  }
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
