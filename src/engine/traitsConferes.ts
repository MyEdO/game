/**
 * Les Traits que confère à un combattant ce qui les lui prête (`grantTrait` en passif) : un Talent qu'il possède, la fiche ou
 * la Qualité d'un objet porté ou tenu, une aura reçue, un passif tenu sous Condition. POSÉS dans `c.traits`, donc vus de tous leurs lecteurs, et
 * repris quand le donneur ne les prête plus. ADE II 21 l.480 ; Lustria 39 l.31 ; DPG 34 l.33 ;
 * LDB 48 l.593-601 ; VDM 51 l.21-34
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { grantTrait, removeGrantedTrait } from './grantedTraits';
import { groupesDe, groupMatch } from './groups';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { passifsDesObjetsPortes } from './passifsDObjet';
import type { TraitInstance } from './statEntry';
import { passifsRecus } from './suspension';
import { talentPassiveMods } from './talentsPossedes';
import { traitsConferes } from './traitOctroye';
import { sourceDuCodex, type Combatant, type EffectSource } from './types';

/** Ce qu'un Trait dit de lui-même, sans son donneur. */
const cleDuTrait = (t: TraitInstance): string => JSON.stringify([t.id, t.value ?? null, t.arg ?? null, t.count ?? null, t.range ?? null, t.sAjoute ?? null]);
/** Le Trait, son donneur et la source qu'il en tient. */
const cleDuDon = (t: TraitInstance): string => JSON.stringify([cleDuTrait(t), t.donneur, t.src?.kind, t.src?.id]);

/** Les passifs prêtés à `c`, chacun sous son donneur : ceux de ses Talents, de ses objets, puis ceux qu'on lui projette. */
const prets = (c: Combatant, cat: Catalogue): { donneur: string; src: EffectSource | undefined; op: OpPassive }[] => [
  ...talentPassiveMods(c, cat).map(({ op, src }) => ({ donneur: c.id, src: src && sourceDuCodex(src), op })),
  ...passifsDesObjetsPortes(c, cat).flatMap(({ objet, src, ops }) => ops.map((op) => ({ donneur: objet.uid, src, op }))),
  ...passifsRecus(c).map(({ op, src, de }) => ({ donneur: de ?? c.id, src: src && sourceDuCodex(src), op })),
];

/** Les Traits prêtés à `c`, sauf ceux qu'il a en propre à l'identique et ceux qu'un donneur précédent confère déjà ; ceux qui
 *  s'ajoutent (`sAjoute`) font un seul Trait par donneur et par source, leurs Indices sommés. PUR. */
function traitsPretes(c: Combatant, cat: Catalogue): TraitInstance[] {
  const enPropre = (c.traits ?? []).filter((t) => t.donneur === undefined);
  const vus = new Set(enPropre.filter((t) => t.src === undefined).map(cleDuTrait));
  const porteur = { ...c, traits: enPropre };
  const sommes = new Map<string, TraitInstance>();
  return prets(c, cat).flatMap(({ donneur, src, op }) => {
    if (op.op !== 'grantTrait') return [];
    if (op.onlyGroups && !op.onlyGroups.some((g) => groupMatch(g, groupesDe(porteur, cat), cat))) return [];
    return traitsConferes(op, porteur, src, cat).flatMap((t) => {
      if (t.sAjoute) {
        const don = JSON.stringify([donneur, src?.kind, src?.id, t.id, t.arg ?? null]);
        const somme = sommes.get(don);
        if (somme) {
          somme.value = (somme.value ?? 0) + (t.value ?? 0);
          return [];
        }
        const pose = { ...t, donneur };
        sommes.set(don, pose);
        return [pose];
      }
      const cle = cleDuTrait(t);
      if (vus.has(cle)) return [];
      vus.add(cle);
      return [{ ...t, donneur }];
    });
  });
}

/** Rapproche les Traits de `c` de ce qu'on lui prête : reprend ceux dont le donneur ne les confère plus, pose ceux qui
 *  manquent. Mute `c` ; rend vrai si un Trait a bougé. */
export function synchroniserLesTraitsConferes(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  const attendus = new Map(traitsPretes(c, cat).map((t) => [cleDuDon(t), t]));
  const repris = (c.traits ?? []).filter((t) => t.donneur !== undefined && !attendus.delete(cleDuDon(t)));
  for (const t of repris) removeGrantedTrait(c, t, cat);
  for (const t of attendus.values()) grantTrait(c, t, undefined, cat);
  return repris.length + attendus.size > 0;
}
