import type { GameOp } from './ops';
import { acquisDeLaCle, designation } from './acquisPerdus';
import { varianteAdmise } from './psych/ciblage';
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
type PerteDAcquis = Extract<GameOp, { op: 'perdreUnAcquis' }>;
type OctroiDeTraitPsy = Extract<GameOp, { op: 'grantPsychTrait' }>;
type Meteo = Extract<GameOp, { op: 'meteoImposee' }>;
type Aura = Extract<GameOp, { op: 'aura' }>;
type Poussee = Extract<GameOp, { op: 'push' }>;
/** Les ops qui laissent un choix : à leur cible, le Domaine ou le dieu d'un Trait octroyé, la Qualité qu'un objet gagne, le Sort ouvert, l'acquis perdu ; à
 *  leur auteur (`choixDeLAuteur`), l'objet ou le Sort suspendu, l'objet perdu, le cap des
 *  poussées `auChoix` d'effets déclenchés, celui d'une poussée `auChoixAChaqueFois`, le Trait psychologique accordé ou projeté, l'axe d'une météo. EDOC 13 l.245 ; ADE II 04 l.109, l.113, l.249 ;
 *  HEPG 42 l.35, l.79, l.137 ; EDOC 13 l.295, l.416 ; TOS 28 l.107 */
export type OpAChoix =
  | (OctroiDeTrait & { choix: true })
  | (Enchantement & { auChoix: NonNullable<Enchantement['auChoix']> })
  | (PoseDeQualites & { auChoix: NonNullable<PoseDeQualites['auChoix']> })
  | (Suspension & { auChoix: true })
  | (SortOuvert & { auChoix: true })
  | (PerteDObjet & { tirage: 'auChoix' })
  | (PerteDAcquis & { auHasard?: undefined; talent?: undefined; competence?: undefined })
  | (OctroiDeTraitPsy & { auChoix: NonNullable<OctroiDeTraitPsy['auChoix']> })
  | Aura
  | (Meteo & { auChoix: NonNullable<Meteo['auChoix']> })
  | (Poussee & { direction: 'auChoixAChaqueFois' })
  | EffetsDeclenches;

export interface ChoixDOp {
  key: string;
  label: PlayerText;
}

/** `o` laisse-t-elle son choix à l'auteur de l'effet ? */
export const choixDeLAuteur = (o: OpAChoix): boolean => o.op === 'suspendreLObjet' || o.op === 'objetPerdu' || o.op === 'effetsDeclenches' || o.op === 'push' || o.op === 'grantPsychTrait' || o.op === 'aura' || o.op === 'meteoImposee';

/** La clé d'une source suspendue au choix : sa catégorie, puis son id. */
export const cleDeSource = (category: 'trappings' | 'spells', id: string): string => `${category}/${id}`;

const pousseeAuChoix = (o: GameOp): boolean => o.op === 'push' && o.direction === 'auChoix';

/** Les Traits psychologiques que `o`, ou le passif de son aura, laisse au choix ; aucun sans choix. TOS 28 l.133-136 */
export function traitsPsyAuChoix(o: GameOp): Id<'psychology'>[] {
  const op = o.op === 'aura' ? o.passive.find((p) => traitsPsyAuChoix(p).length > 0) : o;
  return op?.op === 'grantPsychTrait' && op.auChoix ? [op.psychType.id, ...op.auChoix] as Id<'psychology'>[] : [];
}

/** Le Trait `cle` qu'accorde `o` ; sa Cible part avec lui s'il ne vise pas d'individu. */
function traitPsyChoisi({ auChoix: _auChoix, cible, envers, ...o }: OctroiDeTraitPsy, cle: string, cat: Catalogue): OctroiDeTraitPsy {
  const vise = varianteAdmise(cle, 'individu', cat);
  return { ...o, psychType: { id: cle as Id<'psychology'> }, ...(vise && cible ? { cible } : {}), ...(vise && envers ? { envers } : {}) };
}

/** `o` attend-elle encore son choix ? */
export const estOpAChoix = (o: GameOp): o is OpAChoix => (o.op === 'grantTrait' && !!o.choix) || ((o.op === 'augmentWeapon' || o.op === 'poserDesQualites' || o.op === 'suspendreLObjet' || o.op === 'sortOuvert') && !!o.auChoix)
  || (o.op === 'objetPerdu' && o.tirage === 'auChoix')
  || (o.op === 'perdreUnAcquis' && !o.auHasard && !o.talent && !o.competence)
  || (o.op === 'push' && o.direction === 'auChoixAChaqueFois')
  || traitsPsyAuChoix(o).length > 0
  || (o.op === 'meteoImposee' && !!o.auChoix?.length)
  || (o.op === 'effetsDeclenches' && o.effects.some((e) => flowPorteUneOp(e.flow, pousseeAuChoix)));

/** Le choix d'une poussée `auChoixAChaqueFois` qui laisse la cible sur place. TOS 28 l.107 */
export const SUR_PLACE = 'surPlace';

/** `o`, le choix `cle` tranché. */
export function resoudreLeChoixDOp(o: OpAChoix, cle: string, cat: Catalogue = catalogueDuProcessus()): GameOp {
  if (o.op === 'effetsDeclenches') return { ...o, effects: o.effects.map((e) => ({ ...e, flow: reecrireLesOps(e.flow, (x) => (x.op === 'push' && x.direction === 'auChoix' ? { ...x, direction: cle as Dir8 } : x)) })) };
  if (o.op === 'push') return cle === SUR_PLACE ? { ...o, meters: 0, direction: undefined } : { ...o, direction: cle as Dir8 };
  if (o.op === 'meteoImposee') {
    const [axe, ...auChoix] = o.auChoix;
    return { ...o, ...(axe === 'temps' ? { temps: { id: cle as Id<'weatherCondition'> } } : { meteo: { ...o.meteo, [axe]: { id: cle } } }), auChoix: auChoix.length ? auChoix : undefined };
  }
  if (o.op === 'grantPsychTrait') return traitPsyChoisi(o, cle, cat);
  if (o.op === 'aura') return { ...o, passive: o.passive.map((p) => (p.op === 'grantPsychTrait' && p.auChoix ? traitPsyChoisi(p, cle, cat) as typeof p : p)) };
  if (o.op === 'perdreUnAcquis') return { ...o, ...designation(acquisDeLaCle(cle)) };
  if (o.op === 'objetPerdu') return { op: 'objetPerdu', tirage: 'designe', objet: cle, ...(o.aLaTire ? { aLaTire: true } : {}) };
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
