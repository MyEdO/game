/**
 * Les ops PASSIVES des objets portés ou tenus d'un porteur, par la fiche de l'objet ou par ses Qualités : SEULE lecture,
 * que partagent les collecteurs de modificateurs (`passiveMods`), de Talents (`talentsOctroyes`) et de Traits
 * (`synchroniserLesTraitsDesObjets`). ADE II 04 l.216-228
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refKey } from './careerSlots';
import type { OpPassive } from './ops';
import { qualitesEnVigueur } from './pieceDArmure';
import { passifsDeLaFiche, passifsDeLInstance, type ResolvedQuality } from './qualities/dispatch';
import type { EffectSource, ItemInstance } from './types';
import { isHeld } from './weaponLoad';

/** Ce que porte un porteur : ses objets, et les armes de son set actif, qui disent lesquels il tient (`isHeld`). */
export interface PorteurDObjets {
  items?: readonly ItemInstance[];
  weapons?: readonly { uid?: string }[];
}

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
    return objet.trappingId && ops.length && isHeld(c, objet)
      ? [{ objet, src: { kind: 'objet' as const, id: objet.trappingId }, ops: objet.spec === undefined ? ops : passifsDeLInstance(ops, { arg: objet.spec }) }] : [];
  });

/** La Qualité `q` de l'objet `it` agit-elle sur `c` : à qui l'a, au fourreau ou au sac compris (`agit: 'porteur'`), sinon
 *  à qui le porte ou le tient (`isHeld`). ADE II 04 l.171, l.212 */
export const qualiteAgitSur = (c: PorteurDObjets, it: ItemInstance, q: ResolvedQuality): boolean => q.data?.agit === 'porteur' || isHeld(c, it);

/** Les passifs des Qualités des objets de `c` qui agissent sur lui (`qualiteAgitSur`), chaque Qualité une fois par argument. LDB 60 l.54 ;
 *  CRB 084 l.47 ; ADE II 04 l.216 */
export function passifsDesQualitesPortees(c: PorteurDObjets, cat: Catalogue = catalogueDuProcessus()): PassifsDObjet[] {
  const vues = new Set<string>();
  return (c.items ?? []).flatMap((objet) => qualitesEnVigueur(c, objet, cat).filter((q) => qualiteAgitSur(c, objet, q)).flatMap((q) => {
    const cle = refKey(q.id, q.instance.arg);
    if (vues.has(cle)) return [];
    vues.add(cle);
    return q.data?.passive?.length ? [{ objet, src: { kind: 'qualite' as const, id: q.id }, ops: q.data.passive }] : [];
  }));
}

/** Les passifs de fiche et de Qualité des objets portés ou tenus de `c`. */
export const passifsDesObjetsPortes = (c: PorteurDObjets, cat: Catalogue = catalogueDuProcessus()): PassifsDObjet[] =>
  [...passifsDeFicheDesObjets(c), ...passifsDesQualitesPortees(c, cat)];
