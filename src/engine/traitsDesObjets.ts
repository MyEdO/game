/**
 * Les Traits que confère un objet porté ou tenu (`grantTrait` en passif de sa fiche ou de sa Qualité) : POSÉS dans
 * `c.traits`, donc vus de tous leurs lecteurs, et repris quand l'objet se retire. ADE II 04 l.482 ; Lustria 39 l.31
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { grantTrait, removeGrantedTrait } from './grantedTraits';
import { groupesDe, groupMatch } from './groups';
import { passifsDesObjetsPortes } from './passifsDObjet';
import type { TraitInstance } from './statEntry';
import { tablesDuTirage, traitsOctroyes } from './traitOctroye';
import type { Combatant } from './types';

/** Ce qu'un Trait dit de lui-même, sans son donneur. */
const cleDuTrait = (t: TraitInstance): string => JSON.stringify([t.id, t.value ?? null, t.arg ?? null, t.count ?? null, t.range ?? null]);
/** Le Trait et son donneur : l'objet, et la source de l'objet (fiche ou Qualité). */
const cleDuDon = (t: TraitInstance): string => JSON.stringify([cleDuTrait(t), t.objet, t.src?.kind, t.src?.id]);

/** Les Traits que les objets portés ou tenus de `c` lui confèrent, sauf ceux qu'il a en propre à l'identique et ceux
 *  qu'un objet précédent confère déjà. PUR. */
function traitsConferesParLesObjets(c: Combatant, cat: Catalogue): TraitInstance[] {
  const horsObjets = (c.traits ?? []).filter((t) => t.objet === undefined);
  const vus = new Set(horsObjets.filter((t) => t.src === undefined).map(cleDuTrait));
  const porteur = { ...c, traits: horsObjets };
  return passifsDesObjetsPortes(c, cat).flatMap(({ objet, src, ops }) => ops.flatMap((op) => {
    if (op.op !== 'grantTrait') return [];
    if (op.onlyGroups && !op.onlyGroups.some((g) => groupMatch(g, groupesDe(porteur, cat), cat))) return [];
    if (tablesDuTirage(op).length) throw new Error(`« ${src.id} » : le Trait d'un objet porté ne tire pas sa Cible.`);
    return traitsOctroyes(op, { lanceur: porteur, porteur, cibles: [], src }, cat).flatMap((t) => {
      const cle = cleDuTrait(t);
      if (vus.has(cle)) return [];
      vus.add(cle);
      return [{ ...t, objet: objet.uid }];
    });
  }));
}

/** Rapproche les Traits de `c` de ce que confèrent ses objets portés ou tenus : reprend ceux dont l'objet n'y est plus,
 *  pose ceux qui manquent. Mute `c`. */
export function synchroniserLesTraitsDesObjets(c: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  const attendus = new Map(traitsConferesParLesObjets(c, cat).map((t) => [cleDuDon(t), t]));
  for (const t of (c.traits ?? []).filter((x) => x.objet !== undefined)) {
    if (!attendus.delete(cleDuDon(t))) removeGrantedTrait(c, t, cat);
  }
  for (const t of attendus.values()) grantTrait(c, t, undefined, cat);
}
