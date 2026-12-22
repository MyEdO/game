/**
 * Les ops PASSIVES des objets portés ou tenus d'un porteur, par la fiche de l'objet ou par ses Qualités : SEULE lecture,
 * que partagent les collecteurs de modificateurs (`passiveMods`), de Talents (`talentsOctroyes`) et de Traits
 * (`synchroniserLesTraitsDesObjets`). ADE II 04 l.216-228
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { OpPassive } from './ops';
import { qualitesQuiServent, type PorteurDObjets } from './pieceDArmure';
import type { EffectSource, ItemInstance } from './types';
import { isHeld } from './weaponLoad';

/** Les ops passives d'une source d'un objet : `objet` est l'objet donneur, `src` sa fiche ou sa Qualité. */
export interface PassifsDObjet {
  objet: ItemInstance;
  src: EffectSource;
  ops: readonly OpPassive[];
}

/** Les passifs de fiche des objets portés ou tenus de `c`, un par objet du catalogue. */
export const passifsDeFicheDesObjets = (c: PorteurDObjets): PassifsDObjet[] =>
  (c.items ?? []).flatMap((objet) => (objet.trappingId && objet.passive?.length && isHeld(c, objet)
    ? [{ objet, src: { kind: 'objet' as const, id: objet.trappingId }, ops: objet.passive }] : []));

/** Les passifs des Qualités qui servent `c` par ses objets (`qualitesQuiServent`), chaque op d'une Qualité une fois.
 *  LDB 60 l.54 ; CRB 084 l.47 ; ADE II 04 l.212, l.216 */
export function passifsDesQualitesPortees(c: PorteurDObjets, cat: Catalogue = catalogueDuProcessus()): PassifsDObjet[] {
  const vues = new Set<OpPassive>();
  return (c.items ?? []).flatMap((objet) => qualitesQuiServent(c, objet, cat).flatMap(({ id, passive }) => {
    const ops = passive.filter((op) => !vues.has(op));
    ops.forEach((op) => vues.add(op));
    return ops.length ? [{ objet, src: { kind: 'qualite' as const, id }, ops }] : [];
  }));
}

/** Les passifs de fiche et de Qualité des objets portés ou tenus de `c`. */
export const passifsDesObjetsPortes = (c: PorteurDObjets, cat: Catalogue = catalogueDuProcessus()): PassifsDObjet[] =>
  [...passifsDeFicheDesObjets(c), ...passifsDesQualitesPortees(c, cat)];
