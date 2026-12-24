import type { GameOp } from './ops';
import type { PlayerText } from '../i18n/playerText';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import { slBonus, type DrsDuCtx } from './formule';
import { fabricationAtoutQuality } from '../data/schemas/catalogue/objets';

type OctroiDeTrait = Extract<GameOp, { op: 'grantTrait' }>;
type Enchantement = Extract<GameOp, { op: 'augmentWeapon' }>;
type PoseDeQualites = Extract<GameOp, { op: 'poserDesQualites' }>;
/** Les ops qui laissent un choix à leur cible : le Domaine ou le dieu d'un Trait octroyé, la Qualité qu'un
 *  objet gagne. EDOC 13 l.245 ; ADE II 04 l.109, l.113, l.249 */
export type OpAChoix =
  | (OctroiDeTrait & { choix: true })
  | (Enchantement & { auChoix: NonNullable<Enchantement['auChoix']> })
  | (PoseDeQualites & { auChoix: NonNullable<PoseDeQualites['auChoix']> });

export interface ChoixDOp {
  key: string;
  label: PlayerText;
}

/** `o` attend-elle encore le choix de sa cible ? */
export const estOpAChoix = (o: GameOp): o is OpAChoix => (o.op === 'grantTrait' && !!o.choix) || ((o.op === 'augmentWeapon' || o.op === 'poserDesQualites') && !!o.auChoix);

/** Les choix de `o` sous les DR `drs` : `fois`, un sans lui, et ce que le DR y ajoute. LDB 48 l.411, l.446 ; CRB 071 l.446, l.482 */
export const foisDuChoix = (o: OpAChoix, drs: DrsDuCtx): number => (o.op === 'grantTrait' ? 1 : (o.fois ?? 1) + slBonus(drs, o.foisPerSL));

/** `o` à `fois` choix, son compte figé. */
export function figerLesFois<O extends OpAChoix>(o: O, fois: number): O {
  if (o.op === 'grantTrait') return o;
  const { fois: _fois, foisPerSL: _parDR, ...fige } = o;
  return { ...fige, ...(fois > 1 ? { fois } : {}) } as O;
}

/** `o` sans son choix. */
export function sansLeChoix(o: Enchantement) {
  const { auChoix: _auChoix, fois: _fois, foisPerSL: _parDR, ...enchant } = o;
  return enchant;
}

/** Les ops à jouer, le choix `cle` de `o` tranché : l'op, et celle qui offre le choix suivant (`fois`). */
export function resoudreLeChoixDOp(o: OpAChoix, cle: string, cat: Catalogue = catalogueDuProcessus()): GameOp[] {
  if (o.op === 'poserDesQualites') {
    const { auChoix, fois = 1, foisPerSL: _parDR, ...pose } = o;
    const defaut = auChoix === 'retouche' && entreeDe('qualities', cle, cat)?.polarite === 'defaut';
    return [
      defaut ? { ...pose, retire: [cle as Id<'quality'>] } : { ...pose, qualites: fabricationAtoutQuality(cle, 1, cat) },
      ...(fois > 1 ? [figerLesFois(o, fois - 1)] : []),
    ];
  }
  if (o.op === 'augmentWeapon') {
    const { auChoix, fois = 1 } = o;
    const retenue = auChoix.filter((id) => id === cle);
    const enchant = entreeDe('qualities', cle, cat)?.polarite === 'defaut'
      ? { ...sansLeChoix(o), removeQualities: [...(o.removeQualities ?? []), ...retenue] }
      : { ...sansLeChoix(o), addQualities: [...(o.addQualities ?? []), ...retenue] };
    return [fois > 1 ? { ...enchant, auChoix, ...(fois > 2 ? { fois: fois - 1 } : {}) } : enchant];
  }
  const { choix: _choix, ...octroi } = o;
  return [{ ...octroi, trait: { ...o.trait, arg: cle } }];
}
