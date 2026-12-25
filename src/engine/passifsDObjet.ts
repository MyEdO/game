/**
 * Les ops PASSIVES des objets portés ou tenus d'un porteur, par la fiche de l'objet ou par ses Qualités : SEULE lecture,
 * que partagent les collecteurs de modificateurs (`passiveMods`), de Talents (`talentsOctroyes`) et de Traits
 * (`synchroniserLesTraitsDesObjets`). ADE II 04 l.216-228
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refKey } from './careerSlots';
import type { OpPassive } from './ops';
import { lecteurDeQualites, qualitesQuiServent, type PorteurDObjets } from './pieceDArmure';
import {
  passifsDeLaFiche,
  passifsDeLInstance,
  type ResolvedQuality,
} from './qualities/dispatch';
import type { EffectSource, ItemInstance } from './types';
import { isHeld } from './weaponLoad';

/** `it` agit-il sur son porteur : porté ou tenu, ou tenu en main principale quand sa fiche l'exige (`enMainPrincipale`).
 *  ADE II 04 l.442 */
export const objetAgissant = (c: PorteurDObjets, it: Pick<ItemInstance, 'uid' | 'equipped' | 'enMainPrincipale'>): boolean =>
  (it.enMainPrincipale ? (c.weapons ?? []).some((w) => w.uid === it.uid && w.hand === 'main') : isHeld(c, it));

/** Les ops passives d'une source d'un objet : `objet` est l'objet donneur, `src` sa fiche ou sa Qualité. */
export interface PassifsDObjet {
  objet: ItemInstance;
  src: EffectSource & { kind: 'objet' | 'qualite' };
  ops: readonly OpPassive[];
}

/** Les ops passives que l'arme garde pour elle (`weaponPassiveOps`) : leur porteur n'en reçoit rien. */
const OPS_DE_L_ARME: ReadonlySet<OpPassive['op']> = new Set(['weaponRollMod', 'weaponDamageMod', 'armourPierce', 'critOnRoll', 'multiplieLesBlessures', 'parerLesTirs']);
const duPorteur = (op: OpPassive): boolean => !OPS_DE_L_ARME.has(op.op);

/** Lit les ops que `retient` garde des fiches d'objet. */
const lecteurDesFiches = (retient: (op: OpPassive) => boolean) => (c: PorteurDObjets): PassifsDObjet[] =>
  (c.items ?? []).flatMap((objet) => {
    if (!objet.trappingId || !passifsDeLaFiche(objet).some(retient) || !objetAgissant(c, objet)) return [];
    const ops = passifsDeLaFiche(objet).filter(retient);
    return [{ objet, src: { kind: 'objet' as const, id: objet.trappingId }, ops: objet.spec === undefined ? ops : passifsDeLInstance(ops, { arg: objet.spec }) }];
  });

/** Lit les ops de PORTEUR que `retient` garde des Qualités qui servent un porteur par ses objets (`qualitesQuiServent`),
 *  chaque op d'une Qualité une fois par argument. LDB 60 l.54 ; CRB 084 l.47 ; ADE II 04 l.212, l.216 */
function lecteurDesQualites(retient: (op: OpPassive) => boolean): (c: PorteurDObjets, cat: Catalogue) => PassifsDObjet[] {
  const sert = (op: OpPassive): boolean => duPorteur(op) && retient(op);
  /** L'objet a-t-il une Qualité qui donne une de ces ops à son porteur ? */
  const sertSonPorteur = lecteurDeQualites((q) => [...(q.passive ?? []), ...(q.selonLObjet ?? []).flatMap((c) => c.passive ?? [])].some(sert));
  const cle = (op: OpPassive, { id, instance: { arg } }: ResolvedQuality) => (arg === undefined ? op : `${refKey(id, arg)}|${JSON.stringify(op)}`);
  return (c, cat) => {
    const vues = new Set<OpPassive | string>();
    return (c.items ?? []).filter((objet) => sertSonPorteur(objet, cat)).flatMap((objet) => qualitesQuiServent(c, objet, cat).flatMap((q) => {
      const ops = q.passive.filter((op) => sert(op) && !vues.has(cle(op, q)));
      ops.forEach((op) => vues.add(cle(op, q)));
      return ops.length ? [{ objet, src: { kind: 'qualite' as const, id: q.id }, ops }] : [];
    }));
  };
}

const toute = (): boolean => true;

/** Les passifs de fiche des objets portés ou tenus de `c`, un par objet du catalogue, leurs gabarits lus sur sa
 *  spécialisation. ADE II 04 l.468 */
export const passifsDeFicheDesObjets = lecteurDesFiches(toute);

/** Les ops de PORTEUR des Qualités qui servent `c` par ses objets (`lecteurDesQualites`). */
export const passifsDesQualitesPortees = lecteurDesQualites(toute);

/** Les passifs de fiche et de Qualité des objets portés ou tenus de `c`. */
export const passifsDesObjetsPortes = (c: PorteurDObjets, cat: Catalogue = catalogueDuProcessus()): PassifsDObjet[] =>
  [...passifsDeFicheDesObjets(c), ...passifsDesQualitesPortees(c, cat)];

const deTalent = (op: OpPassive): boolean => op.op === 'grantTalent' || op.op === 'suppressTalents';
const talentsDesFiches = lecteurDesFiches(deTalent);
const talentsDesQualites = lecteurDesQualites(deTalent);

/** De `passifsDesObjetsPortes`, ce qui octroie ou suspend un Talent. ADE II 04 l.228 ; ZI 13 l.907 */
export const talentsDesObjetsPortes = (c: PorteurDObjets, cat: Catalogue): PassifsDObjet[] =>
  [...talentsDesFiches(c), ...talentsDesQualites(c, cat)];
