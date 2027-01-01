import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { acquisDeLaCle, designation } from './acquisPerdus';
import { flowPorteUneOp } from './flowCore';
import { reecrireLesOps } from './marcheDuFlux';
import type { Dir8 } from '../geometry/dir8';
import type { PlayerText } from '../i18n/playerText';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Id } from '../data/schemas/grammaire/ref';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { fabricationAtoutQuality } from '../data/schemas/catalogue/objets';
import { garanti } from '../lib/garanti';
import { traitsPsyAuChoix } from './psych/opsPsy';
import type { HitLocation } from './types';

type OctroiDeTrait = Extract<GameOp, { op: 'grantTrait' }>;
type Enchantement = Extract<GameOp, { op: 'augmentWeapon' }>;
type PoseDeQualites = Extract<GameOp, { op: 'poserDesQualites' }>;
type Suspension = Extract<GameOp, { op: 'suspendreLObjet' }>;
type PerteDObjet = Extract<GameOp, { op: 'objetPerdu' }>;
type Ecoulement = Extract<GameOp, { op: 'ecouler' }>;
type SortOuvert = Extract<GameOp, { op: 'sortOuvert' }>;
type EffetsDeclenches = Extract<GameOp, { op: 'effetsDeclenches' }>;
type PerteDAcquis = Extract<GameOp, { op: 'perdreUnAcquis' }>;
type OctroiPsy = Extract<GameOp, { op: 'grantPsychTrait' }>;
type Meteo = Extract<GameOp, { op: 'meteoImposee' }>;
type Aura = Extract<GameOp, { op: 'aura' }>;
type Poussee = Extract<GameOp, { op: 'push' }>;
type UsureDArmure = Extract<GameOp, { op: 'damageArmour' }>;
/** Les ops qui laissent un choix : à leur cible, le Domaine ou le dieu d'un Trait octroyé, la Qualité qu'un objet gagne, le Sort ouvert, l'acquis perdu,
 *  le Trait psychologique qu'elle garde, l'objet qu'elle vend ; à leur auteur (`choixDeLAuteur`), l'objet ou le Sort suspendu, l'objet perdu, le cap des
 *  poussées `auChoix` d'effets déclenchés, celui d'une poussée `auChoixAChaqueFois`, le Trait psychologique accordé envers qui il désigne ou projeté,
 *  l'axe d'une météo, la Localisation où s'use le cuir ; l'objet de ses biens qu'une op touche. EDOC 100 l.20 ; ADE II 21 l.109, l.113, l.247 ; LDB 40 l.80 ; HEPG 42 l.35, l.81, l.137 ; EDOC 103 l.34, EDOC 104 l.25 ; TOS 28 l.107 ; CRB 047 l.29 ; LDB 47 l.236 */
export type OpAChoix =
  | (OctroiDeTrait & { choix: true })
  | (Enchantement & { auChoix: NonNullable<Enchantement['auChoix']> })
  | (PoseDeQualites & { auChoix: NonNullable<PoseDeQualites['auChoix']> })
  | (Suspension & { auChoix: true })
  | (SortOuvert & { auChoix: true })
  | (PerteDObjet & { tirage: 'auChoix' })
  | (Ecoulement & { objet?: undefined })
  | (PerteDAcquis & { auHasard?: undefined; talent?: undefined; skill?: undefined })
  | (OctroiPsy & { auChoix: NonNullable<OctroiPsy['auChoix']> })
  | Aura
  | (Meteo & { auChoix: NonNullable<Meteo['auChoix']> })
  | (Poussee & { direction: 'auChoixAChaqueFois' })
  | (UsureDArmure & { matiere: NonNullable<UsureDArmure['matiere']>; localisation?: undefined })
  | EffetsDeclenches
  | OpSurUnObjet;
/** Une op dont la cible choisit l'objet parmi ses biens (`cibleObjet`). LDB 47 l.97 ; VDM 63 l.214 */
export type OpSurUnObjet = Extract<GameOp, { op: (typeof OPS_SUR_UN_OBJET)[number] }>;
const OPS_SUR_UN_OBJET = ['poserLEtatDeLObjet', 'transformerLObjet', 'prendreEnMain', 'inapercu'] as const satisfies readonly GameOp['op'][];
const estOpSurUnObjet = (o: GameOp): o is OpSurUnObjet => (OPS_SUR_UN_OBJET as readonly string[]).includes(o.op);

/** Une option qu'une op laisse au choix de la cible ou de l'auteur. */
export interface ChoixDOp {
  key: string;
  label: PlayerText;
  detail?: string;
}

/** `o` laisse-t-elle son choix à l'auteur de l'effet ? */
export const choixDeLAuteur = (o: OpAChoix): boolean => o.op === 'suspendreLObjet' || o.op === 'objetPerdu' || o.op === 'effetsDeclenches' || o.op === 'push' || (o.op === 'grantPsychTrait' && (o.target !== undefined || o.envers !== undefined)) || o.op === 'aura' || o.op === 'meteoImposee' || o.op === 'damageArmour';

/** La clé d'une source suspendue au choix : sa catégorie, puis son id. */
export const cleDeSource = (category: 'trappings' | 'spells', id: string): string => `${category}/${id}`;

const pousseeAuChoix = (o: GameOp): boolean => o.op === 'push' && o.direction === 'auChoix';

/** L'octroi d'un Trait psychologique au choix que porte `o`, ou le passif de son aura. TOS 28 l.133-136 */
export function octroiPsyAuChoix(o: GameOp): OctroiPsy | undefined {
  if (o.op === 'aura') return o.passive.flatMap((p) => octroiPsyAuChoix(p) ?? [])[0];
  return o.op === 'grantPsychTrait' && o.auChoix ? o : undefined;
}

/** L'octroi que tranche la clé `cle`. */
const octroiTranche = (o: OctroiPsy, cle: string, cat: Catalogue): OctroiPsy =>
  garanti(traitsPsyAuChoix(o, undefined, cat).find(({ key }) => key === cle), cle, 'Trait psychologique au choix').octroi;

/** `o` attend-elle encore son choix ? */
export const estOpAChoix = (o: GameOp): o is OpAChoix => (o.op === 'grantTrait' && !!o.choix) || ((o.op === 'augmentWeapon' || o.op === 'poserDesQualites' || o.op === 'suspendreLObjet' || o.op === 'sortOuvert') && !!o.auChoix)
  || (o.op === 'objetPerdu' && o.tirage === 'auChoix')
  || (o.op === 'ecouler' && o.objet === undefined)
  || (o.op === 'perdreUnAcquis' && !o.auHasard && !o.talent && !o.skill)
  || (o.op === 'push' && o.direction === 'auChoixAChaqueFois')
  || octroiPsyAuChoix(o) !== undefined
  || (o.op === 'meteoImposee' && !!o.auChoix?.length)
  || (o.op === 'damageArmour' && o.matiere !== undefined && o.localisation === undefined)
  || (o.op === 'effetsDeclenches' && o.effects.some((e) => flowPorteUneOp(e.flow, pousseeAuChoix)))
  || (estOpSurUnObjet(o) && o.cibleObjet !== undefined && o.cibleObjet.count === undefined);

/** Le choix d'une poussée `auChoixAChaqueFois` qui laisse la cible sur place. TOS 28 l.107 */
export const SUR_PLACE = 'surPlace';

/** `o`, le choix `cle` tranché. */
export function resoudreLeChoixDOp(o: OpAChoix, cle: string, cat: Catalogue = catalogueDuProcessus()): GameOp {
  if (estOpSurUnObjet(o)) {
    const { cibleObjet: _cibleObjet, ...sur } = o;
    return { ...sur, objet: cle };
  }
  if (o.op === 'effetsDeclenches') return { ...o, effects: o.effects.map((e) => ({ ...e, flow: reecrireLesOps(e.flow, (x) => (x.op === 'push' && x.direction === 'auChoix' ? { ...x, direction: cle as Dir8 } : x)) })) };
  if (o.op === 'push') return cle === SUR_PLACE ? { ...o, metres: 0, direction: undefined } : { ...o, direction: cle as Dir8 };
  if (o.op === 'meteoImposee') {
    const [axe, ...auChoix] = o.auChoix;
    return { ...o, meteo: { ...o.meteo, [axe]: { id: cle } }, auChoix: auChoix.length ? auChoix : undefined };
  }
  if (o.op === 'grantPsychTrait') return octroiTranche(o, cle, cat);
  if (o.op === 'aura') return { ...o, passive: o.passive.map((p) => (p.op === 'grantPsychTrait' && p.auChoix ? octroiTranche(p, cle, cat) as typeof p : p)) };
  if (o.op === 'perdreUnAcquis') return { ...o, ...designation(acquisDeLaCle(cle)) };
  if (o.op === 'objetPerdu') return { op: 'objetPerdu', tirage: 'designe', objet: cle, ...(o.aLaTire ? { aLaTire: true } : {}) };
  if (o.op === 'ecouler') return { ...o, objet: cle };
  if (o.op === 'damageArmour') return { ...o, localisation: cle as HitLocation };
  if (o.op === 'sortOuvert') {
    const { auChoix: _auChoix, ...ouvert } = o;
    return { ...ouvert, spell: { id: cle as Id<'spell'> } };
  }
  if (o.op === 'suspendreLObjet') {
    const [category, id] = cle.split('/');
    return category === 'spells' ? { op: o.op, spell: { id: id as Id<'spell'> } } : { op: o.op, origine: { id: id as Id<'trapping'> } };
  }
  if (o.op === 'poserDesQualites') {
    const { auChoix: _auChoix, ...pose } = o;
    const [id, valeur] = cle.split('/');
    return { ...pose, qualities: fabricationAtoutQuality(id, valeur === undefined ? 1 : Number(valeur), cat) };
  }
  if (o.op === 'augmentWeapon') {
    const { auChoix, ...enchant } = o;
    return { ...enchant, addQualities: [...(o.addQualities ?? []), ...auChoix.filter((id) => id === cle)] };
  }
  const { choix: _choix, ...octroi } = o;
  return { ...octroi, trait: { ...o.trait, arg: cle } };
}
