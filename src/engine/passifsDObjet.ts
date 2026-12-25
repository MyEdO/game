/**
 * Les ops PASSIVES des objets portés ou tenus d'un porteur, par la fiche de l'objet ou par ses Qualités : SEULE lecture,
 * que partagent les collecteurs de modificateurs (`passiveMods`), de Talents (`talentsOctroyes`) et de Traits
 * (`synchroniserLesTraitsDesObjets`). ADE II 04 l.216-228
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refKey } from './careerSlots';
import type { OpPassive } from './ops';
import { donsRetenus, lecteurDeQualites, qualitesQuiServent, type PorteurDObjets } from './pieceDArmure';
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

/** Les passifs de fiche des objets portés ou tenus de `c`, un par objet du catalogue, leurs gabarits lus sur sa
 *  spécialisation. ADE II 04 l.468 */
export const passifsDeFicheDesObjets = (c: PorteurDObjets): PassifsDObjet[] =>
  (c.items ?? []).flatMap((objet) => {
    const ops = passifsDeLaFiche(objet);
    return objet.trappingId && ops.length && objetAgissant(c, objet)
      ? [{ objet, src: { kind: 'objet' as const, id: objet.trappingId }, ops: objet.spec === undefined ? ops : passifsDeLInstance(ops, { arg: objet.spec }) }] : [];
  });

/** Les ops passives que l'arme garde pour elle (`weaponPassiveOps`) : leur porteur n'en reçoit rien, hors ses
 *  propres PA ajoutés à ses coups (`plusPA`, DPG 34 l.125). */
const OPS_DE_L_ARME: ReadonlySet<OpPassive['op']> = new Set(['weaponRollMod', 'weaponDamageMod', 'armourPierce', 'critOnRoll', 'multiplieLesBlessures', 'parerLesTirs', 'confereDesQualites']);
const duPorteur = (op: OpPassive): boolean => !OPS_DE_L_ARME.has(op.op) || (op.op === 'weaponDamageMod' && op.plusPA !== undefined);

/** L'objet a-t-il une Qualité qui donne une op passive à son porteur ? */
const sertSonPorteur = lecteurDeQualites((q) => [...(q.passive ?? []), ...(q.selonLObjet ?? []).flatMap((c) => c.passive ?? [])].some(duPorteur));

/** Ce qui fait d'un don `don` de la Qualité `q` le même don qu'un autre : son écriture en donnée, et l'argument de l'instance. */
export const cleDuDonDeQualite = <D extends object>({ id, instance: { arg } }: ResolvedQuality, don: D): D | string =>
  (arg === undefined ? don : `${refKey(id, arg)}|${JSON.stringify(don)}`);

/** Les ops de PORTEUR des Qualités qui servent `c` par ses objets (`qualitesQuiServent`), chaque op d'une Qualité une fois par
 *  exemplaire de l'objet qui en porte le plus (`donsRetenus`). LDB 60 l.54 ; CRB 084 l.47 ; ADE II 04 l.212, l.216 ; DPG 33 l.19 */
export function passifsDesQualitesPortees(c: PorteurDObjets, cat: Catalogue = catalogueDuProcessus()): PassifsDObjet[] {
  const dons = (c.items ?? []).filter((objet) => sertSonPorteur(objet, cat)).map((objet) => qualitesQuiServent(c, objet, cat).flatMap((q) => q.passive.filter(duPorteur).map((op) => ({ objet, q, op }))));
  return donsRetenus(dons, ({ q, op }) => cleDuDonDeQualite(q, op)).flat()
    .map(({ objet, q, op }) => ({ objet, src: { kind: 'qualite', id: q.id }, ops: [op] }));
}

/** Les passifs de fiche et de Qualité des objets portés ou tenus de `c`. */
export const passifsDesObjetsPortes = (c: PorteurDObjets, cat: Catalogue = catalogueDuProcessus()): PassifsDObjet[] =>
  [...passifsDeFicheDesObjets(c), ...passifsDesQualitesPortees(c, cat)];
